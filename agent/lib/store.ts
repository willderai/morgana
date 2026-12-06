import { createHash, randomUUID } from 'node:crypto';
import { mkdir, readFile, rename, writeFile, rm, open } from 'node:fs/promises';
import path from 'node:path';
import { resolveOutputRoot } from './output-root.js';
import { briefSchema, type Brief } from './contracts.js';
import {assertReviewerReady,requiresTwelveLabs} from './reviewer-policy.js';
import { reserveStageInvocation, loopStages, type LoopStage, type LoopPolicy } from './loop-policy.js';

const artifactOrder = ['brief','research','storyboard','assets','editing','review'] as const;
const artifactNames = new Set<string>([...artifactOrder,'status']);
const dependencies: Record<string,string[]> = {
  brief:[],research:['brief'],storyboard:['brief','research'],assets:['brief','storyboard'],
  editing:['brief','storyboard','assets'],review:['brief','research','storyboard','editing'],status:[],
};
const digest=(data:string)=>createHash('sha256').update(data).digest('hex');
export function getProjectDir(projectId: string): string {
  if (!/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,79}$/.test(projectId)) throw new Error('Invalid project ID');
  // Every stage writes through here: resolve symlinks and refuse roots outside /tmp or inside the source tree.
  return resolveOutputRoot(path.join(process.env.VIDEO_STUDIO_WORKSPACE || '/tmp/video_studio', projectId));
}
function artifactPath(projectId: string, name: string) {
  if (!artifactNames.has(name)) throw new Error('Unknown artifact name');
  return path.join(getProjectDir(projectId), `${name}.json`);
}
async function atomicWrite(file:string,data:string) {
  const temporary=`${file}.${randomUUID()}.tmp`;
  try {await writeFile(temporary,data,{mode:0o600});await rename(temporary,file);}
  finally {await rm(temporary,{force:true});}
}
async function optionalRead(file:string) {
  try{return await readFile(file,'utf8');}catch(error){if((error as NodeJS.ErrnoException).code==='ENOENT')return undefined;throw error;}
}

/** Only one stage can modify a local project at a time. Crash-stale locks require operator inspection. */
export async function withProjectLock<T>(projectId:string,work:()=>Promise<T>):Promise<T> {
  const dir=getProjectDir(projectId);await mkdir(dir,{recursive:true});
  const lockPath=path.join(dir,'project.lock');
  const lock=await open(lockPath,'wx',0o600).catch(()=>{throw new Error('Project is busy or has a crash-stale lock; inspect project.lock before retrying');});
  try {await lock.writeFile(JSON.stringify({pid:process.pid,startedAt:new Date().toISOString()}));return await work();}
  finally {await lock.close();await rm(lockPath,{force:true});}
}
export async function invalidateArtifacts(projectId:string,name:string,includeSelf=false) {
  const index=artifactOrder.indexOf(name as typeof artifactOrder[number]);
  if(index<0)throw new Error('Cannot invalidate an unknown artifact');
  for(const artifact of artifactOrder.slice(index+(includeSelf?0:1))) {
    const file=artifactPath(projectId,artifact),data=await optionalRead(file);
    if(data) {
      const history=path.join(getProjectDir(projectId),'history');await mkdir(history,{recursive:true});
      await atomicWrite(path.join(history,`${artifact}-${digest(data)}.json`),data);
    }
    await rm(file,{force:true});await rm(`${file}.meta`,{force:true});
  }
}
export async function withStageLock<T>(projectId:string,artifact:string,work:()=>Promise<T>):Promise<T> {
  return withProjectLock(projectId,async()=>{
    const stage=artifact==='storyboard'?'script':artifact;
    if(!loopStages.includes(stage as LoopStage))throw new Error('Unknown production stage');
    const brief=await readArtifact<Brief & {loopPolicy?:LoopPolicy}>(projectId,'brief');
    assertReviewerReady(brief);
    try {await reserveStageInvocation(getProjectDir(projectId),stage as LoopStage,brief.loopPolicy);}
    catch(error){
      await writeArtifact(projectId,'status',{status:'blocked',stage,code:(error as any)?.code??'LOOP_POLICY',error:error instanceof Error?error.message:'Loop policy denied work',acceptedArtifactsRetained:true});
      throw error;
    }
    await invalidateArtifacts(projectId,artifact,true);
    await writeArtifact(projectId,'status',{status:'running',stage});
    try {
      const result=await work();
      const saved:any=await readArtifact(projectId,artifact);
      const blocked=saved?.status==='blocked'||(artifact==='review'&&!saved.passed);
      const latest=await readArtifact<any>(projectId,'status');
      await writeArtifact(projectId,'status',{...latest,status:blocked?'blocked':'stage-complete',stage});
      return result;
    }catch(error){
      await writeArtifact(projectId,'status',{status:['QUALITY_GATE','CONTEXT_LIMIT'].includes((error as any)?.code)?'blocked':'failed',stage,error:error instanceof Error?error.message:'Stage failed'});
      throw error;
    }
  });
}

export async function writeArtifact(projectId: string, name: string, content: unknown) {
  const file = artifactPath(projectId, name);
  const serialized=JSON.stringify(content,null,2);
  if(serialized===undefined)throw new Error('Artifact content must be JSON-serializable');
  const data = serialized + '\n';
  await mkdir(getProjectDir(projectId), { recursive: true });
  const previous=await optionalRead(file);
  const inputs:Record<string,string>={};
  for(const dependency of dependencies[name] ?? []) {
    await readArtifact(projectId,dependency);
    inputs[dependency]=digest((await readFile(artifactPath(projectId,dependency),'utf8')));
  }
  // Preserve every authored revision by content hash; ledger/media files stay available for reconciliation.
  if(name!=='status') {
    const history=path.join(getProjectDir(projectId),'history');await mkdir(history,{recursive:true});
    await atomicWrite(path.join(history,`${name}-${digest(data)}.json`),data);
  }
  await atomicWrite(file,data);
  if(name!=='status') await atomicWrite(`${file}.meta`,JSON.stringify({sha256:digest(data),inputs,createdAt:new Date().toISOString()}));
  if(previous!==data && name!=='status') {
    await invalidateArtifacts(projectId,name);
    await atomicWrite(artifactPath(projectId,'status'),JSON.stringify({status:'invalidated',changedArtifact:name,mode:(content as any)?.mode}));
  }
  return { path: file, sha256: digest(data) };
}
export async function readArtifact<T = unknown>(projectId: string, name: string): Promise<T> {
  const file=artifactPath(projectId,name);
  const data=await readFile(file,'utf8');
  const metadata=await optionalRead(`${file}.meta`);
  if(name!=='status' && !metadata)throw new Error(`Artifact ${name} has no integrity metadata; restore its metadata or explicitly rerun its stage`);
  if(name!=='status') {
    let meta:any;
    try {meta=JSON.parse(metadata!);}catch{throw new Error(`Artifact ${name} has invalid integrity metadata`);}
    const expectedDependencies=dependencies[name] ?? [];
    if(!meta || typeof meta!=='object' || !/^[a-f0-9]{64}$/.test(meta.sha256) || !meta.inputs || typeof meta.inputs!=='object' || Array.isArray(meta.inputs)
      || Object.keys(meta.inputs).length!==expectedDependencies.length
      || expectedDependencies.some(dependency=>!/^[a-f0-9]{64}$/.test(meta.inputs[dependency]))) {
      throw new Error(`Artifact ${name} has invalid integrity metadata`);
    }
    if(meta.sha256!==digest(data))throw new Error(`Artifact ${name} was modified outside the store; save it through the stage tool before continuing`);
    for(const [dependency,expected] of Object.entries(meta.inputs as Record<string,string>)) {
      await readArtifact(projectId,dependency);
      const current=await optionalRead(artifactPath(projectId,dependency));
      if(!current||digest(current)!==expected)throw new Error(`Artifact ${name} is stale after ${dependency} changed; rerun its stage`);
    }
  }
  return JSON.parse(data) as T;
}
/** Spend and live mode are human-only: the agent tool calls this without options, `crew` passes allowHumanOnlyFields. */
export async function createProject(input: unknown, options:{allowHumanOnlyFields?:boolean}={}): Promise<{ projectId:string; projectDir:string; brief:Brief }> {
  const brief = briefSchema.parse(input);
  if(!options.allowHumanOnlyFields){
    if(brief.maxProductionSpendUsd>0)throw new Error('maxProductionSpendUsd can only be set by a person with the `crew` CLI');
    if(brief.mode==='live')throw new Error('live mode can only be set by a person with the `crew` CLI');
  }
  if(brief.mode==='live'&&!brief.reviewer)brief.reviewer=requiresTwelveLabs(brief)?'twelvelabs':'gemini';
  const projectId = `crew-${randomUUID()}`;
  await writeArtifact(projectId, 'brief', brief);
  await writeArtifact(projectId, 'status', {stage:'research',status:'ready',mode:brief.mode});
  return {projectId,projectDir:getProjectDir(projectId),brief};
}

export async function reviseProjectBrief(projectId:string,input:unknown,options:{allowHumanOnlyFields?:boolean}={}) {
  const brief=briefSchema.parse(input);
  return withProjectLock(projectId,async()=>{
    const raw=await readFile(artifactPath(projectId,'brief'),'utf8');
    let previousBudget=0,previousMode:string='offline';// an unreadable brief fails closed: no raise and no live switch without a person
    try{const old=briefSchema.parse(JSON.parse(raw));previousBudget=old.maxProductionSpendUsd;previousMode=old.mode;}catch{}
    if(!options.allowHumanOnlyFields){
      if(brief.maxProductionSpendUsd>previousBudget)throw new Error('maxProductionSpendUsd can only be raised by a person with `crew update-brief`');
      if(brief.mode==='live'&&previousMode!=='live')throw new Error('live mode can only be set by a person with `crew update-brief`');
    }
    const artifact=await writeArtifact(projectId,'brief',brief);
    return {projectId,brief,...artifact};
  });
}
