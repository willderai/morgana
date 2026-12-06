import {readFile,writeFile,mkdir} from 'node:fs/promises';import path from 'node:path';import {createHash} from 'node:crypto';
export type AllowanceStage='research'|'script'|'assets'|'editing';
const stages=['research','script','assets','editing'];const sha=(v:string)=>createHash('sha256').update(v).digest('hex');
export interface ReviewAllowance {version:1;projectDir:string;stage:AllowanceStage;extraSubmissions:1;userInstruction:string;reason:string;grantedAt:string;attemptLedgerSha256:string;attemptCount:number;attemptPrefixSha256:string;sha256:string}
function location(projectDir:string,stage:AllowanceStage){if(!stages.includes(stage))throw Error('Invalid review allowance stage');return path.join(path.resolve(projectDir),'reviews','twelvelabs','allowances',stage+'.json');}

function canonical(value:any):any {if(Array.isArray(value))return value.map(canonical);if(value&&typeof value==='object')return Object.fromEntries(Object.keys(value).sort().map(k=>[k,canonical(value[k])]));return value;}
const prefixHash=(attempts:any[])=>sha(JSON.stringify(canonical(attempts)));
async function loadLedger(projectDir:string){
 const ledgerText=await readFile(path.join(path.resolve(projectDir),'reviews','twelvelabs','attempts.json'),'utf8');let ledger:any;try{ledger=JSON.parse(ledgerText);}catch{throw Error('Invalid review attempt ledger');}
 if(!ledger||Object.keys(ledger).sort().join(',')!=='attempts,version'||ledger.version!==1||!Array.isArray(ledger.attempts)||ledger.attempts.length>16||ledger.attempts.some((a:any)=>!a||!['inputHash,seconds,stage,status,timestamp','error,inputHash,seconds,stage,status,timestamp'].includes(Object.keys(a).sort().join(','))||!stages.includes(a.stage)||!['reserved','completed','failed'].includes(a.status)||!Number.isFinite(a.seconds)||a.seconds<=0||a.seconds>720||!Number.isFinite(Date.parse(a.timestamp))||!/^([a-f0-9]{64})$/.test(a.inputHash)||(a.error!==undefined&&(typeof a.error!=='string'||a.error.length>800))))throw Error('Invalid review attempt ledger');return {ledger,ledgerText};
}

/** Returns one extra stage submission only. Caller still enforces exact-input nonretry, eight calls and 720s. */
export async function extraTwelveLabsReviewAllowance(projectDir:string,stage:AllowanceStage):Promise<0|1>{
 let grant:any;try{grant=JSON.parse(await readFile(location(projectDir,stage),'utf8'));}catch(error){if((error as NodeJS.ErrnoException).code==='ENOENT')return 0;throw Error('Review allowance cannot be read; no allowance accepted');}
 const fields='attemptCount,attemptLedgerSha256,attemptPrefixSha256,extraSubmissions,grantedAt,projectDir,reason,sha256,stage,userInstruction,version';
 if(!grant||Object.keys(grant).sort().join(',')!==fields||grant.version!==1||grant.projectDir!==path.resolve(projectDir)||grant.stage!==stage||grant.extraSubmissions!==1||typeof grant.userInstruction!=='string'||!grant.userInstruction.trim()||grant.userInstruction.length>4000||typeof grant.reason!=='string'||!grant.reason.trim()||grant.reason.length>2000||!Number.isFinite(Date.parse(grant.grantedAt))||!/^([a-f0-9]{64})$/.test(grant.attemptLedgerSha256)||!/^([a-f0-9]{64})$/.test(grant.attemptPrefixSha256)||!Number.isInteger(grant.attemptCount)||grant.attemptCount<2||grant.attemptCount>8)throw Error('Invalid review allowance; no allowance accepted');
 const {sha256,...record}=grant;if(sha256!==sha(JSON.stringify(record)))throw Error('Review allowance hash mismatch');const {ledger}=await loadLedger(projectDir);if(ledger.attempts.length<grant.attemptCount||prefixHash(ledger.attempts.slice(0,grant.attemptCount))!==grant.attemptPrefixSha256)throw Error('Review allowance original attempt prefix changed or reset');return 1;
}
/** Deliberate operator action; caller holds project lock. Never call automatically or from reviewer output. */
export async function grantExtraTwelveLabsReview(projectDir:string,stage:AllowanceStage,approval:{userInstruction:string;reason:string},now=Date.now()):Promise<ReviewAllowance>{
 const file=location(projectDir,stage);if(typeof approval?.userInstruction!=='string'||!approval.userInstruction.trim()||approval.userInstruction.length>4000||typeof approval.reason!=='string'||!approval.reason.trim()||approval.reason.length>2000||!Number.isFinite(now))throw Error('Explicit bounded userInstruction and reason required');
 const {ledger,ledgerText}=await loadLedger(projectDir);if(ledger.attempts.some((a:any)=>a.status==='reserved'))throw Error('Pending review attempts must settle before a grant');
 if(ledger.attempts.filter((a:any)=>a.stage===stage).length!==2)throw Error('One extra review requires exactly two existing stage attempts');
 if(ledger.attempts.length>=8||ledger.attempts.reduce((sum:number,a:any)=>sum+a.seconds,0)>=720)throw Error('Global review limit remains exhausted; no stage allowance granted');
 const record={version:1 as const,projectDir:path.resolve(projectDir),stage,extraSubmissions:1 as const,userInstruction:approval.userInstruction,reason:approval.reason,grantedAt:new Date(now).toISOString(),attemptLedgerSha256:sha(ledgerText),attemptCount:ledger.attempts.length,attemptPrefixSha256:prefixHash(ledger.attempts)};const grant={...record,sha256:sha(JSON.stringify(record))};await mkdir(path.dirname(file),{recursive:true});
 // Exclusive immutable record: no replacement, reset, recursive extension or amended prior grant.
 await writeFile(file,JSON.stringify(grant,null,2)+'\n',{flag:'wx',mode:0o600});return grant;
}
