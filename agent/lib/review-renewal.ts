import {readFile,writeFile,mkdir} from 'node:fs/promises';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {z} from 'zod';
import {extraTwelveLabsReviewAllowance} from './review-allowance.js';
const stages=['research','script','assets','editing'] as const;
const hash=z.string().regex(/^[a-f0-9]{64}$/);
const attemptsSchema=z.object({version:z.literal(1),attempts:z.array(z.object({inputHash:hash,stage:z.enum(stages),seconds:z.number().finite().positive().max(720),timestamp:z.iso.datetime(),status:z.enum(['reserved','completed','failed']),error:z.string().max(800).optional()}).strict()).max(16)}).strict();
const recordSchema=z.object({version:z.literal(1),projectDir:z.string(),userInstruction:z.string().trim().min(1).max(4000),reason:z.string().trim().min(1).max(2000),grantedAt:z.iso.datetime(),attemptCount:z.number().int().min(1).max(8),attemptPrefixSha256:hash,extraCalls:z.literal(8),extraSeconds:z.literal(600),extraPerStage:z.object({research:z.literal(2),script:z.literal(2),assets:z.literal(2),editing:z.literal(2)}).strict(),sha256:hash}).strict();
const ledgerSchema=z.object({version:z.literal(1),grants:z.array(recordSchema).length(1)}).strict();
function canonical(v:any):any{return Array.isArray(v)?v.map(canonical):v&&typeof v==='object'?Object.fromEntries(Object.keys(v).sort().map(k=>[k,canonical(v[k])])):v;}
const sha=(v:any)=>createHash('sha256').update(JSON.stringify(canonical(v))).digest('hex');
const location=(d:string)=>path.join(path.resolve(d),'reviews','twelvelabs','renewals.json');
async function attempts(d:string){return attemptsSchema.parse(JSON.parse(await readFile(path.join(path.resolve(d),'reviews','twelvelabs','attempts.json'),'utf8'))).attempts;}
export interface ReviewRenewalBudget{extraCalls:number;extraSeconds:number;extraPerStage:Record<typeof stages[number],number>}
const zero=():ReviewRenewalBudget=>({extraCalls:0,extraSeconds:0,extraPerStage:{research:0,script:0,assets:0,editing:0}});
/** Operator only, under project/reviewer lock; never invoked automatically by model output. */
export async function grantTwelveLabsReviewRenewal(projectDir:string,approval:{userInstruction:string;reason:string},now=Date.now()){
 if(!Number.isFinite(now))throw Error('Invalid renewal time');
 const prior=await attempts(projectDir);
 if(prior.length<1||prior.length>8)throw Error('Renewal requires an existing original review ledger of at most eight calls');
 if(prior.some(a=>a.status==='reserved'))throw Error('Pending reserved reviews must settle before renewal');
 const record={version:1 as const,projectDir:path.resolve(projectDir),userInstruction:approval?.userInstruction,reason:approval?.reason,grantedAt:new Date(now).toISOString(),attemptCount:prior.length,attemptPrefixSha256:sha(prior),extraCalls:8 as const,extraSeconds:600 as const,extraPerStage:{research:2 as const,script:2 as const,assets:2 as const,editing:2 as const}};
 const grant=recordSchema.parse({...record,sha256:sha(record)});
 // Validate before hashing/writing; trimmed approval must not silently change its signed content.
 const {sha256,...validated}=grant;grant.sha256=sha(validated);
 await mkdir(path.dirname(location(projectDir)),{recursive:true});
 await writeFile(location(projectDir),JSON.stringify({version:1,grants:[grant]},null,2)+'\n',{flag:'wx',mode:0o600});
 return grant;
}
/** Existing attempt prefix is immutable; legitimate later calls append without resetting counters. */
export async function readTwelveLabsReviewRenewal(projectDir:string):Promise<ReviewRenewalBudget>{
 let raw:string;try{raw=await readFile(location(projectDir),'utf8');}catch(e:any){if(e.code==='ENOENT')return zero();throw e;}
 const ledger=ledgerSchema.parse(JSON.parse(raw)),grant=ledger.grants[0],{sha256,...record}=grant;
 if(grant.projectDir!==path.resolve(projectDir)||sha(record)!==sha256)throw Error('Review renewal project or hash mismatch');
 const current=await attempts(projectDir);
 if(current.length<grant.attemptCount||sha(current.slice(0,grant.attemptCount))!==grant.attemptPrefixSha256)throw Error('Review renewal original attempt prefix changed or reset');
 const budget={extraCalls:grant.extraCalls,extraSeconds:grant.extraSeconds,extraPerStage:{...grant.extraPerStage}} as ReviewRenewalBudget;
 let allocationRaw:string;try{allocationRaw=await readFile(allocationLocation(projectDir),'utf8');}catch(e:any){if(e.code==='ENOENT')return budget;throw e;}
 const allocation=allocationSchema.parse(JSON.parse(allocationRaw)),{sha256:allocationSha,...allocationRecord}=allocation;
 if(allocation.projectDir!==path.resolve(projectDir)||allocation.renewalSha256!==grant.sha256||sha(allocationRecord)!==allocationSha)throw Error('Review allocation project, renewal or hash mismatch');
 if(current.length<allocation.attemptCount||sha(current.slice(0,allocation.attemptCount))!==allocation.attemptPrefixSha256)throw Error('Review allocation original attempt prefix changed or reset');
 budget.extraPerStage.research=1;budget.extraPerStage.script=3;return budget;
}

const allocationSchema=z.object({version:z.literal(1),projectDir:z.string(),userInstruction:z.string().trim().min(1).max(4000),reason:z.string().trim().min(1).max(2000),grantedAt:z.iso.datetime(),renewalSha256:hash,attemptCount:z.number().int().min(1).max(15),attemptPrefixSha256:hash,from:z.literal('research'),to:z.literal('script'),calls:z.literal(1),sha256:hash}).strict();
const allocationLocation=(d:string)=>path.join(path.dirname(location(d)),'allocation-amendment.json');
/** One fixed reallocation only; total calls and seconds are never increased. Operator holds lock. */
export async function grantTwelveLabsReviewReallocation(projectDir:string,approval:{userInstruction:string;reason:string},now=Date.now()){
 if(!Number.isFinite(now))throw Error('Invalid allocation time');
 const budget=await readTwelveLabsReviewRenewal(projectDir);
 if(budget.extraCalls!==8)throw Error('A valid renewal is required before reallocation');
 const prior=await attempts(projectDir);
 if(prior.some(a=>a.status==='reserved'))throw Error('Pending reserved reviews must settle before reallocation');
 // Original two research calls + renewed one remaining after this transfer.
 if(prior.filter(a=>a.stage==='research').length>3)throw Error('No unused research review slot remains');
 if(prior.length>=16)throw Error('Total review calls exhausted');
 const scriptCap=4+await extraTwelveLabsReviewAllowance(projectDir,'script');
 if(prior.filter(a=>a.stage==='script').length!==scriptCap)throw Error('Reallocation requires script reviews at their existing cap');
 const renewal=ledgerSchema.parse(JSON.parse(await readFile(location(projectDir),'utf8'))).grants[0];
 const record={version:1 as const,projectDir:path.resolve(projectDir),userInstruction:approval?.userInstruction,reason:approval?.reason,grantedAt:new Date(now).toISOString(),renewalSha256:renewal.sha256,attemptCount:prior.length,attemptPrefixSha256:sha(prior),from:'research' as const,to:'script' as const,calls:1 as const};
 const grant=allocationSchema.parse({...record,sha256:sha(record)});const {sha256,...valid}=grant;grant.sha256=sha(valid);
 await writeFile(allocationLocation(projectDir),JSON.stringify(grant,null,2)+'\n',{flag:'wx',mode:0o600});return grant;
}
