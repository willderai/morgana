import { access, readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { briefSchema, type Brief } from './contracts.js';
import { createProject, getProjectDir, readArtifact, writeArtifact, withStageLock, withProjectLock } from './store.js';
import { checkCapabilities } from './doctor.js';
import { researchWebsite } from './research.js';
import { writeStoryboard } from './script.js';
import { generateAssets } from './assets.js';
import { editVideo } from './editing.js';
import { reviewExport } from './review.js';
import {saveStageArtifact,evaluateStageGate,QualityGateError} from './stage-artifact.js';
import {LoopLimitError} from './loop-policy.js';
import {ContextLimitError} from './context.js';
import {assertReviewerReady,ReviewerRequiredError,requiresTwelveLabs} from './reviewer-policy.js';
import {validateStageGate} from './quality-gates.js';
import {productionResult,productionReviewInputs} from './production-review.js';
import {finalTwelveLabsReview} from './production-review.js';
import {syncProjectToCloud} from './cloud-store.js';

export const stages=['research','script','assets','editing','review'] as const;
export type Stage=typeof stages[number];
export type PipelineServices={
  research:(brief:Brief,dir:string,options:{offline:boolean})=>Promise<any>;
  script:(brief:Brief,research:any,options:{offline:boolean})=>Promise<any>;
  assets:(brief:Brief,storyboard:any,dir:string,options:{offline:boolean})=>Promise<any>;
  editing:(brief:Brief,storyboard:any,assets:any,dir:string,options:{offline:boolean})=>Promise<any>;
  review:(brief:Brief,research:any,storyboard:any,editing:any,dir:string)=>Promise<any>;
  capabilities:typeof checkCapabilities;
  cloud:(dir:string)=>Promise<unknown>;
};
const defaultServices:PipelineServices={research:researchWebsite,script:writeStoryboard,assets:generateAssets,editing:editVideo,review:reviewExport,capabilities:checkCapabilities,cloud:syncProjectToCloud};
const artifactFor=(stage:Stage)=>stage==='script'?'storyboard':stage;
async function cloudCheckpoint(projectId:string,services:PipelineServices) {
  if(process.env.VIDEO_STUDIO_CLOUD_CHECKPOINTS!=='1')return undefined;
  return withProjectLock(projectId,()=>services.cloud(getProjectDir(projectId)));
}
async function checkpointOrBlock(projectId:string,stage:Stage|'complete',services:PipelineServices) {
  try{return {cloud:await cloudCheckpoint(projectId,services)};}
  catch(error){
    const result={projectId,status:'blocked' as const,stage,code:'CLOUD_CHECKPOINT',reason:error instanceof Error?error.message:'Cloud checkpoint failed',note:'Accepted local artifacts are retained. Retry storage with resume; completed production stages are reused.'};
    await withProjectLock(projectId,()=>writeArtifact(projectId,'status',result));return result;
  }
}

export async function runStage(projectId:string,stage:Stage,overrides:Partial<PipelineServices>={}) {
  if(!stages.includes(stage))throw new Error('Unknown production stage');
  try {return await withStageLock(projectId,artifactFor(stage),async()=>{
    const brief=briefSchema.parse(await readArtifact(projectId,'brief'));
    const dir=getProjectDir(projectId),services={...defaultServices,...overrides};
    await writeArtifact(projectId,'status',{status:'running',stage,mode:brief.mode});
    try {
      let result:any;
      const options={offline:brief.mode==='offline'};
      if(stage==='research')result=await services.research(brief,dir,options);
      if(stage==='script')result=await services.script(brief,await readArtifact(projectId,'research'),options);
      if(stage==='assets')result=await services.assets(brief,await readArtifact(projectId,'storyboard'),dir,options);
      if(stage==='editing')result=await services.editing(brief,await readArtifact(projectId,'storyboard'),await readArtifact(projectId,'assets'),dir,options);
      if(stage==='review')result=requiresTwelveLabs(brief)?finalTwelveLabsReview(await readArtifact(projectId,'editing')):await services.review(brief,await readArtifact(projectId,'research'),await readArtifact(projectId,'storyboard'),await readArtifact(projectId,'editing'),dir);
      const artifact=await saveStageArtifact(projectId,stage,result);
      result=artifact.value;
      const blocked=result?.status==='blocked'||(stage==='review'&&!result.passed);
      await writeArtifact(projectId,'status',{status:blocked?'blocked':'stage-complete',stage,mode:brief.mode,artifact:artifact.path});
      return {projectId,stage,status:blocked?'blocked':'complete',artifact:artifact.path,result};
    }catch(error){
      const message=error instanceof Error?error.message:'Stage failed';
      await writeArtifact(projectId,'status',{status:'failed',stage,mode:brief.mode,error:message});
      throw error;
    }
  });}catch(error){
    if(error instanceof LoopLimitError||error instanceof QualityGateError||error instanceof ContextLimitError||error instanceof ReviewerRequiredError)return {projectId,stage,status:'blocked' as const,reason:error.message,code:error.code};
    throw error;
  }
}
async function reusable(projectId:string,stage:Stage) {
  try {
    const result:any=await readArtifact(projectId,artifactFor(stage));
    if(result?.status==='blocked'||(stage==='review'&&!result.passed))return false;
    if(!(await evaluateStageGate(projectId,stage,result)).passed)return false;
    if(stage==='assets')for(const asset of result.assets ?? []) {
      await access(asset.path);
      if(asset.sha256) {
        const bytes=await readFile(asset.path);
        if(createHash('sha256').update(bytes).digest('hex')!==asset.sha256)throw new Error(`Accepted asset ${asset.id} failed its integrity check; restore or reconcile it before resuming`);
      }
    }
    if(stage==='editing')for(const file of result.exports ?? []) {
      const bytes=await readFile(file.path);
      if(createHash('sha256').update(bytes).digest('hex')!==file.sha256)return false;
    }
    return true;
  }catch(error){
    if((error as NodeJS.ErrnoException).code==='ENOENT')return false;
    // Corrupt/stale artifact metadata should be reported, not silently accepted or recharged.
    throw error;
  }
}
export async function resumePipeline(projectId:string,overrides:Partial<PipelineServices>={}) {
  const brief=briefSchema.parse(await readArtifact(projectId,'brief'));
  const project={projectId,projectDir:getProjectDir(projectId),brief};
  const services={...defaultServices,...overrides};
  try {assertReviewerReady(brief);}catch(error){if(error instanceof ReviewerRequiredError)return {...project,status:'blocked',stage:'research',code:error.code,reason:error.message,skipped:[] as Stage[]};throw error;}
  const initialCheckpoint=await checkpointOrBlock(projectId,'research',services);
  if('status' in initialCheckpoint)return {...project,...initialCheckpoint,skipped:[] as Stage[]};
  if(brief.mode==='live' && !await reusable(projectId,'research')) {
    const capabilities=await services.capabilities();
    if(!capabilities.researchReady||!capabilities.scriptReady){
      const result={...project,status:'blocked',stage:'research',capabilities,skipped:[] as Stage[],reason:'Configure Browserless and the selected AI router before live research. No paid media requests submitted.'};
      await withProjectLock(projectId,()=>writeArtifact(projectId,'status',result));return result;
    }
  }
  const skipped:Stage[]=[];
  for(const stage of stages){
    if(await reusable(projectId,stage)){skipped.push(stage);continue;}
    if(requiresTwelveLabs(brief)){
      try {const current:any=await readArtifact(projectId,artifactFor(stage));if(current.stageReviewBlocked||validateStageGate(stage,brief,await productionReviewInputs(projectId,stage),productionResult(current)).passed)return {...project,status:'blocked',stage,code:'REVIEW_REQUIRED',reason:'Required review is missing, stale or failed. Review the retained output with review-stage, inspect findings, and explicitly repair only the affected stage; resume will not regenerate it automatically.',reviewFindings:current.stageReviews,reviewError:current.stageReviewError,skipped};}
      catch(error){if((error as NodeJS.ErrnoException).code!=='ENOENT')throw error;}
    }
    const outcome=await runStage(projectId,stage,overrides);
    const checkpoint=await checkpointOrBlock(projectId,stage,services);
    if('status' in checkpoint)return {...project,...checkpoint,skipped};
    if(outcome.status==='blocked')return {...project,...outcome,skipped};
  }
  const completed=await withProjectLock(projectId,async()=>{
  const editing:any=await readArtifact(projectId,'editing');
  const review=await readArtifact(projectId,'review');
  const result={projectId,projectDir:project.projectDir,status:brief.mode==='offline'?'fixture-complete':'review-required',exports:editing.exports,review,skipped,
    note:brief.mode==='offline'?'Offline fixture; no actual product claims or provider calls.':requiresTwelveLabs(brief)?'TwelveLabs stage and final video reviews passed; publication and rights sign-off remain separate.':'Sampled visual review passed; full-motion/audio and rights sign-off required before delivery.'};
  await writeArtifact(projectId,'status',result);return result;
  });
  const finalCheckpoint=await checkpointOrBlock(projectId,'complete',services);
  if('status' in finalCheckpoint)return {...project,...finalCheckpoint,skipped};
  return {...completed,...finalCheckpoint};
}
export async function runPipeline(input:unknown,overrides:Partial<PipelineServices>={}) {
  const project=await createProject(input,{allowHumanOnlyFields:true});// only the crew CLI calls this
  return resumePipeline(project.projectId,overrides);
}
