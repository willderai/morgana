import {readArtifact,getProjectDir,withProjectLock} from './store.js';
import {prepareStageReviewMedia} from './stage-review-media.js';
import {reviewStage,verifyStageReview} from './stage-review.js';
import {assertReviewerReady} from './reviewer-policy.js';
export type ProductionStage='research'|'script'|'assets'|'editing';
export function productionResult(value:any) {
  const {gate,stageReviews,stageReviewBlocked,stageReviewError,productionStatus,...result}=value;
  if(stageReviewBlocked){if(productionStatus===null)delete result.status;else result.status=productionStatus;}
  return result;
}
export async function productionReviewInputs(projectId:string,stage:ProductionStage|'review') {
  const inputs:any={};
  if(stage!=='research')inputs.research=await readArtifact(projectId,'research');
  if(['assets','editing','review'].includes(stage))inputs.storyboard=await readArtifact(projectId,'storyboard');
  if(['editing','review'].includes(stage))inputs.assets=await readArtifact(projectId,'assets');
  if(stage==='review')inputs.editing=await readArtifact(projectId,'editing');
  return inputs;
}
async function requests(projectId:string,stage:ProductionStage,brief:any,inputs:any,value:any) {
  const result=productionResult(value),projectDir=getProjectDir(projectId);
  const media=await prepareStageReviewMedia({projectDir,stage,brief,inputs,result});
  if(!media.length)throw new Error('TwelveLabs review has no media evidence');
  return media.map(item=>({projectDir,stage,brief,inputs,result,media:item}));
}
export async function reviewProductionOutput(projectId:string,stage:ProductionStage,brief:any,inputs:any,result:any) {
  assertReviewerReady({...brief,mode:'live',reviewer:'twelvelabs'});
  const receipts=[];
  // Sequential calls keep reservations and reports reviewable if any variant fails.
  for(const request of await requests(projectId,stage,brief,inputs,result))receipts.push(await reviewStage(request));
  return receipts;
}
export async function verifyProductionReviews(projectId:string,stage:ProductionStage,brief:any,inputs:any,result:any) {
  if(result.stageReviewError||(!Array.isArray(result.stageReviews)||!result.stageReviews.length))return false;
  const expected=await requests(projectId,stage,brief,inputs,result);
  if(expected.length!==result.stageReviews.length)return false;
  for(let i=0;i<expected.length;i++)if(!await verifyStageReview(expected[i]!,result.stageReviews[i])||!result.stageReviews[i].passed)return false;
  return true;
}
/** Review an existing artifact without resetting its production loop or rewriting its acceptance gate. */
export async function reviewExistingStage(projectId:string,stage:ProductionStage) {
  return withProjectLock(projectId,async()=>{
    const brief=await readArtifact<any>(projectId,'brief');
    const result=await readArtifact<any>(projectId,stage==='script'?'storyboard':stage);
    const receipts=await reviewProductionOutput(projectId,stage,brief,await productionReviewInputs(projectId,stage),result);
    return {projectId,stage,status:receipts.every(r=>r.passed)?'reviewed':'blocked',receipts,note:'Independent review receipts saved. Existing production artifacts and acceptance gates are unchanged.'};
  });
}
export function finalTwelveLabsReview(editing:any) {
  const receipts=editing.stageReviews??[];
  return {provider:'twelvelabs',mode:'live',passed:receipts.length>0&&receipts.every((r:any)=>r.passed),stageReviews:receipts,
    defects:receipts.flatMap((r:any)=>(r.findings??[]).map((f:any)=>({severity:f.severity,category:'edit',message:`${f.description} Evidence: ${f.evidence} Repair: ${f.repair}`,startSeconds:f.startSeconds,endSeconds:f.endSeconds}))),
    limitations:[...new Set<string>(['Model judgment does not establish exact frame timing, rights or factual truth; deterministic checks and source evidence remain required.',...receipts.flatMap((r:any)=>r.limitations??[])])],
  };
}
