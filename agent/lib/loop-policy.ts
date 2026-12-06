import { createHash, randomUUID } from 'node:crypto';
import { readFile, rename, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
export const loopStages=['research','script','assets','editing','review'] as const;
export type LoopStage=typeof loopStages[number];
export type LoopPolicy={maxStageAttempts?:Partial<Record<LoopStage,number>>;maxTotalInvocations?:number;maxElapsedMinutes?:number};
export const defaultLoopPolicy={maxStageAttempts:{research:2,script:2,assets:12,editing:3,review:2},maxTotalInvocations:21,maxElapsedMinutes:20};
export type LoopControl={version:1;firstStartedAt:string;totalInvocations:number;attempts:Record<LoopStage,number>};
export class LoopLimitError extends Error {
  readonly code='LOOP_LIMIT';
  constructor(readonly stage:LoopStage,readonly reason:'stage'|'total'|'elapsed'|'state',message:string){super(message);this.name='LoopLimitError';}
}
function limits(policy:LoopPolicy){
 const result={maxStageAttempts:{...defaultLoopPolicy.maxStageAttempts,...policy.maxStageAttempts},maxTotalInvocations:policy.maxTotalInvocations??21,maxElapsedMinutes:policy.maxElapsedMinutes??20};
 if(Object.values(result.maxStageAttempts).some(v=>!Number.isInteger(v)||v<1)||!Number.isInteger(result.maxTotalInvocations)||result.maxTotalInvocations<1||!Number.isFinite(result.maxElapsedMinutes)||result.maxElapsedMinutes<=0)throw new Error('Invalid project loop policy');
 return result;
}

type BudgetGrant={stage:LoopStage;authorization:string;reason:string;grantedAt:string;previousHash:string|null;sha256:string};
function stateValid(state:LoopControl){return Boolean(state&&typeof state==='object'&&state.version===1&&Number.isFinite(Date.parse(state.firstStartedAt))&&Number.isInteger(state.totalInvocations)&&state.totalInvocations>=0&&state.attempts&&!loopStages.some(key=>!Number.isInteger(state.attempts[key])||state.attempts[key]<0)&&loopStages.reduce((sum,key)=>sum+state.attempts[key],0)===state.totalInvocations);}
const grantHash=(value:unknown)=>createHash('sha256').update(JSON.stringify(value)).digest('hex');
async function readGrants(projectDir:string,stage:LoopStage):Promise<BudgetGrant[]>{
 let ledger:any;try{ledger=JSON.parse(await readFile(path.join(projectDir,'loop-budget-amendments.json'),'utf8'));}catch(error){if((error as NodeJS.ErrnoException).code==='ENOENT')return [];throw new LoopLimitError(stage,'state','Budget amendment ledger cannot be read');}
 if(!ledger||ledger.version!==1||Object.keys(ledger).sort().join(',')!=='grants,version'||!Array.isArray(ledger.grants)||ledger.grants.length>loopStages.length)throw new LoopLimitError(stage,'state','Invalid budget amendment ledger');
 const seen=new Set<string>();let previousHash:string|null=null;
 for(const g of ledger.grants){if(!g||Object.keys(g).sort().join(',')!=='authorization,grantedAt,previousHash,reason,sha256,stage'||!loopStages.includes(g.stage)||seen.has(g.stage)||typeof g.authorization!=='string'||!g.authorization.trim()||g.authorization.length>4000||typeof g.reason!=='string'||!g.reason.trim()||g.reason.length>2000||!Number.isFinite(Date.parse(g.grantedAt))||g.previousHash!==previousHash)throw new LoopLimitError(stage,'state','Invalid budget amendment grant');const {sha256,...record}=g;if(sha256!==grantHash(record))throw new LoopLimitError(stage,'state','Budget amendment hash mismatch');seen.add(g.stage);previousHash=sha256;}
 return ledger.grants;
}
/** Explicit operator action only; caller holds project lock and supplies the actual user approval. Never auto-grant. */
export async function grantExtraStageAttempt(projectDir:string,stage:LoopStage,approval:{authorization:string;reason:string},now=Date.now()):Promise<BudgetGrant>{
 if(!loopStages.includes(stage)||typeof approval?.authorization!=='string'||!approval.authorization.trim()||approval.authorization.length>4000||typeof approval.reason!=='string'||!approval.reason.trim()||approval.reason.length>2000||!Number.isFinite(now))throw new Error('Explicit bounded authorization and reason required');
 let state:LoopControl;try{state=JSON.parse(await readFile(path.join(projectDir,'loop-control.json'),'utf8'));}catch{throw new LoopLimitError(stage,'state','Existing loop state required for budget amendment');}if(!stateValid(state))throw new LoopLimitError(stage,'state','Existing loop state invalid');
 const grants=await readGrants(projectDir,stage);if(grants.some(g=>g.stage===stage))throw new LoopLimitError(stage,'stage','Only one extra attempt may be granted per stage');
 const record={stage,authorization:approval.authorization,reason:approval.reason,grantedAt:new Date(now).toISOString(),previousHash:grants.at(-1)?.sha256??null};const grant={...record,sha256:grantHash(record)};
 const file=path.join(projectDir,'loop-budget-amendments.json'),temporary=file+'.'+randomUUID()+'.tmp';try{await writeFile(temporary,JSON.stringify({version:1,grants:[...grants,grant]},null,2)+'\n',{mode:0o600});await rename(temporary,file);}finally{await rm(temporary,{force:true});}return grant;
}

/** Caller must hold the project lock. Reservations count even if work fails or returns blocked. */
export async function reserveStageInvocation(projectDir:string,stage:LoopStage,policy:LoopPolicy={},now=Date.now()):Promise<LoopControl>{
 if(!loopStages.includes(stage)||!Number.isFinite(now))throw new Error('Invalid stage or clock');
 const maximum=limits(policy);const grants=await readGrants(projectDir,stage);maximum.maxStageAttempts[stage]+=grants.some(g=>g.stage===stage)?1:0;const file=path.join(projectDir,'loop-control.json');let state:LoopControl;
 try {state=JSON.parse(await readFile(file,'utf8'));}
 catch(error){if((error as NodeJS.ErrnoException).code==='ENOENT')state={version:1,firstStartedAt:new Date(now).toISOString(),totalInvocations:0,attempts:{research:0,script:0,assets:0,editing:0,review:0}};else throw new LoopLimitError(stage,'state','Loop state cannot be read; inspect loop-control.json before retrying');}
 if(!state||typeof state!=='object'||state.version!==1||!Number.isFinite(Date.parse(state.firstStartedAt))||!Number.isInteger(state.totalInvocations)||state.totalInvocations<0||!state.attempts||loopStages.some(key=>!Number.isInteger(state.attempts[key])||state.attempts[key]<0)||loopStages.reduce((sum,key)=>sum+state.attempts[key],0)!==state.totalInvocations)throw new LoopLimitError(stage,'state','Loop state is invalid; inspect loop-control.json before retrying');
 const help='Review saved outputs and production constraints; explicitly increase the brief loopPolicy if more work is justified. Brief revisions do not reset counts.';
 if(now-Date.parse(state.firstStartedAt)>=maximum.maxElapsedMinutes*60_000)throw new LoopLimitError(stage,'elapsed',`Project elapsed window of ${maximum.maxElapsedMinutes} minutes exhausted. ${help}`);
 if(state.totalInvocations>=maximum.maxTotalInvocations)throw new LoopLimitError(stage,'total',`Project invocation limit ${maximum.maxTotalInvocations} exhausted. ${help}`);
 if(state.attempts[stage]>=maximum.maxStageAttempts[stage])throw new LoopLimitError(stage,'stage',`${stage} attempt limit ${maximum.maxStageAttempts[stage]} exhausted. ${help}`);
 state.totalInvocations++;state.attempts[stage]++;
 const temporary=`${file}.${randomUUID()}.tmp`;
 try{await writeFile(temporary,JSON.stringify(state,null,2)+'\n',{mode:0o600});await rename(temporary,file);}finally{await rm(temporary,{force:true});}
 return state;
}
