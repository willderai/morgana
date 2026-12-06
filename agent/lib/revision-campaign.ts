import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import type {Brief} from './contracts.js';
export const revisionNumbers=[3,4,5] as const;
export function revisionBrief(input:Brief,revision:number):Brief{
 if(!revisionNumbers.includes(revision as any))throw new Error('Revision campaign permits only V3,V4,V5');
 return {...input,variants:revision===5?[{width:1920,height:1080},{width:1080,height:1920}]:[{width:1280,height:720}],contextPolicy:{maxPromptCharacters:32000,maxOutputTokens:5000},loopPolicy:{maxStageAttempts:{research:1,script:1,assets:1,editing:1,review:1},maxTotalInvocations:5,maxElapsedMinutes:120}};
}
export function narrationIdentity(scenes:any[]):string{return scenes.map(s=>String(s.narration??'')).join(' ').normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();}
export function assertRevisionPeer(peer:any,exports:any[]){
 if(!peer||typeof peer.passed!=='boolean'||!Array.isArray(peer.defects)||!Array.isArray(peer.limitations)||!Array.isArray(peer.exports)||peer.exports.length!==exports.length)throw new Error('Peer review requires verdict, defects, limitations and every current export hash');
 for(const video of exports)if(!peer.exports.some((p:any)=>p.sha256===video.sha256&&p.width===video.width&&p.height===video.height))throw new Error('Peer review export hash/dimensions mismatch');
 if(peer.passed&&peer.defects.some((d:any)=>d.severity==='critical'||d.severity==='major'))throw new Error('Peer review cannot pass with critical or major defects');
 return {...peer,mode:'saved-peer-review',limitations:[...peer.limitations,'Saved peer review is not automatic publication approval.']};
}
export async function checkedBytes(file:string,expected?:string){const bytes=await readFile(file),sha256=createHash('sha256').update(bytes).digest('hex');if(expected&&sha256!==expected)throw new Error(`Integrity mismatch: ${file}`);return {bytes,sha256};}
