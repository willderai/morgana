import type {Brief} from './contracts.js';
const clip=(value:unknown,length=300)=>typeof value==='string'?value.slice(0,length):value;
export class ContextLimitError extends Error {readonly code='CONTEXT_LIMIT';constructor(message:string){super(message);this.name='ContextLimitError';}}
/** Limits text before provider submission; image token usage is separate and provider-dependent. */
export function boundedModelText(brief:Pick<Brief,'contextPolicy'>,payload:unknown) {
 const text=JSON.stringify(payload),limit=brief.contextPolicy?.maxPromptCharacters??24000;
 if(text.length>limit)throw new ContextLimitError(`Model context exceeds ${limit} characters; narrow the brief or explicitly revise contextPolicy before retrying`);
 return text;
}
export const modelOutputLimit=(brief:Pick<Brief,'contextPolicy'>)=>brief.contextPolicy?.maxOutputTokens??4096;
export function compactSources(sources:any[],excerptCharacters=1800) {
 return sources.map(source=>({id:source.id,url:source.url,title:source.title,screenshotPath:source.screenshotPath,text:source.text?.slice(0,excerptCharacters),excerptTruncated:source.text?.length>excerptCharacters,
  brandTokens:Array.isArray(source.brandTokens)?[...new Map(source.brandTokens.map((token:any)=>[JSON.stringify(token),token])).values()].slice(0,6).map((token:any)=>Object.fromEntries(Object.entries(token).map(([key,value])=>[key,clip(value,180)]))):source.brandTokens}));
}
export function compactResearch(research:any) {
 const replace=(value:any,field:string):any=>{
  if(!value||typeof value!=='object')return value;
  if(typeof value.text==='string' && Array.isArray(value.sourceIds) && typeof value.confidence==='string') {
   const claim=(research.claims??[]).find((candidate:any)=>candidate.field===field);
   return claim?{claimId:claim.id}:value;
  }
  if(Array.isArray(value))return value.map((child,index)=>replace(child,`${field}.${index}`));
  return Object.fromEntries(Object.entries(value).map(([key,child])=>[key,replace(child,`${field}.${key}`)]));
 };
 const sources=compactSources(research.sources??[],1200).map(({brandTokens,...source})=>source);
 return {mode:research.mode,fixture:research.fixture,product:replace(research.product,'product'),brand:replace(research.brand,'brand'),market:replace(research.market,'market'),claims:research.claims,sources};
}
/** Fixed, bounded handoff. Full artifacts remain in storage and tool code reads them directly. */
export function artifactSummary(artifact:string,value:any) {
 let summary:any;
 if(artifact==='research')summary={mode:value.mode,fixture:value.fixture,product:clip(value.product?.name),sources:(value.sources??[]).map((source:any)=>({id:source.id,title:clip(source.title,100)})).slice(0,8),claims:(value.claims??[]).slice(0,5).map((claim:any)=>({id:claim.id,status:claim.status,text:clip(claim.text,180)})),unknowns:(value.product?.unknowns??[]).slice(0,3).map((text:string)=>clip(text,150))};
 else if(artifact==='storyboard')summary={title:clip(value.title),evidenceMode:value.evidenceMode,sceneCount:value.scenes?.length,totalSeconds:value.scenes?.reduce((sum:number,scene:any)=>sum+scene.durationSeconds,0),scenes:(value.scenes??[]).slice(0,8).map((scene:any)=>({id:scene.id,kind:scene.kind,seconds:scene.durationSeconds,headline:clip(scene.headline,100)}))};
 else if(artifact==='assets')summary={status:value.status,assetCount:value.assets?.length,narration:Boolean(value.narrationPath),music:Boolean(value.musicPath),alignment:Boolean(value.alignment),unknowns:(value.unknowns??[]).slice(0,6).map((text:string)=>clip(text,200))};
 else if(artifact==='editing')summary={qaPassed:value.qa?.passed,exports:(value.exports??[]).slice(0,3).map((video:any)=>({width:video.width,height:video.height,seconds:video.durationSeconds,sha256:video.sha256})),defects:(value.qa?.defects??[]).slice(0,5)};
 else if(artifact==='review')summary={passed:value.passed,mode:value.mode,defects:(value.defects??[]).slice(0,5).map((defect:any)=>({severity:defect.severity,sceneId:clip(defect.sceneId,80),message:clip(defect.message,160)})),limitations:(value.limitations??[]).slice(0,3).map((text:string)=>clip(text,180))};
 else if(artifact==='brief')summary={productUrl:clip(value.productUrl,200),goal:clip(value.goal),mode:value.mode,videoType:value.videoType,durationSeconds:value.durationSeconds,maxProductionSpendUsd:value.maxProductionSpendUsd};
 else summary={status:value.status,stage:value.stage,reason:clip(value.reason??value.error),skipped:value.skipped};
 if(value.gate)summary.gate={passed:value.gate.passed,defects:(value.gate.defects??[]).slice(0,3).map((defect:any)=>({code:defect.code,owner:defect.owner,message:clip(defect.message,120)}))};
 if(JSON.stringify(summary).length>2000)return {artifact,status:value.status,gatePassed:value.gate?.passed,entryCount:value.scenes?.length??value.assets?.length??value.claims?.length,note:'Use a bounded artifact excerpt for details.'};
 return summary;
}
export function handoff(artifact:string,value:any,path?:string) {return {artifact,path,summary:artifactSummary(artifact,value),nextAction:'Pass only projectId and artifact references to the next owner; tools read full saved data.'};}
