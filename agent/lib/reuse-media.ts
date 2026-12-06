import {readFile,mkdir,realpath,writeFile,rename,rm} from 'node:fs/promises';
import path from 'node:path';
import {tmpdir} from 'node:os';
import {createHash,randomUUID} from 'node:crypto';
import {getProjectDir} from './store.js';
import type {Asset} from './assets.js';
const sha=(bytes:Buffer|string)=>createHash('sha256').update(bytes).digest('hex');
const contained=(root:string,file:string)=>file.startsWith(root+path.sep);
function signature(bytes:Buffer,kind:string,extension:string){
 if(kind==='video')return bytes.length>=12&&bytes.toString('ascii',4,8)==='ftyp'&&extension==='.mp4';
 if(kind==='voice'||kind==='music')return bytes.length>=3&&(bytes.toString('ascii',0,3)==='ID3'||(bytes[0]===255&&(bytes[1]!&224)===224))&&extension==='.mp3';
 if(kind==='image')return extension==='.png'?bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])):extension==='.jpg'||extension==='.jpeg'?bytes[0]===255&&bytes[1]===216&&bytes[2]===255:extension==='.webp'&&bytes.toString('ascii',0,4)==='RIFF'&&bytes.toString('ascii',8,12)==='WEBP';
 return false;
}
/** Caller owns the target stage lock and persists the final manifest through saveStageArtifact. No source writes or provider calls. */
export async function reuseMedia(sourceProjectId:string,targetProjectId:string,operationId:string,identity:{id:string;sceneId:string}):Promise<Asset>{
 if(!/^[a-f0-9]{64}$/.test(operationId))throw new Error('Invalid source operation ID');
 if(!/^[a-zA-Z0-9_-]{1,80}$/.test(identity.id)||!/^[a-zA-Z0-9_-]{1,80}$/.test(identity.sceneId))throw new Error('Invalid reused asset identity');
 if(sourceProjectId===targetProjectId)throw new Error('Media reuse requires distinct source and target projects');
 const source=getProjectDir(sourceProjectId),target=getProjectDir(targetProjectId);
 const sourceRoot=await realpath(source);
 const ledger=JSON.parse(await readFile(path.join(sourceRoot,'media','media-ledger.json'),'utf8'));
 const operation=ledger[operationId];
 if(!operation||operation.status!=='complete'||!operation.request||sha(JSON.stringify(operation.request))!==operationId)throw new Error('Source media operation is not a completed valid receipt');
 if(!/^[a-f0-9]{64}$/.test(operation.sha256)||typeof operation.path!=='string'||!Number.isFinite(operation.reservedUsd)||operation.reservedUsd<0)throw new Error('Source media receipt lacks accepted output integrity/accounting');
 const sourcePath=await realpath(operation.path);if(!contained(sourceRoot,sourcePath))throw new Error('Source media path escapes its project');
 const bytes=await readFile(sourcePath);if(sha(bytes)!==operation.sha256)throw new Error('Source accepted media hash mismatch');
 const extension=path.extname(sourcePath).toLowerCase();if(!signature(bytes,operation.request.kind,extension))throw new Error('Source media has invalid container signature');
 const kind:Asset['kind']=operation.request.kind==='image'?'image':operation.request.kind==='video'?'video':'audio';
 await mkdir(target,{recursive:true});const targetRoot=await realpath(target);
 const scratchRoots=await Promise.all(['/tmp',tmpdir()].map(p=>realpath(p)));
 if(!scratchRoots.some(root=>contained(root,targetRoot)))throw new Error('Reused media outputs must stay in temporary storage');
 const media=path.join(path.resolve(target),'media');await mkdir(media,{recursive:true});if(!contained(targetRoot,await realpath(media)))throw new Error('Target media directory escapes its project');
 const destination=path.join(media,`reused-${operationId}-${operation.sha256}${extension}`);
 const receiptPath=path.join(media,`reuse-${identity.id}-${identity.sceneId}.json`);
 const asset:Asset={...identity,kind,path:destination,source:'reused-accepted-media',provider:operation.request.provider,model:operation.request.model,reservedUsd:0,sha256:operation.sha256,provenance:{sourceProjectId,operationId,sourceSha256:operation.sha256,originalReservedUsd:operation.reservedUsd,accounting:'Original reservation belongs to source project; reused media incurs no new generation charge'}};
 const serialized=JSON.stringify(asset,null,2)+'\n';
 const existing=await readFile(receiptPath,'utf8').catch(error=>{if(error.code==='ENOENT')return undefined;throw error;});
 if(existing!==undefined&&existing!==serialized)throw new Error('Target reuse identity already has a different durable receipt');
 const original=await readFile(destination).catch(error=>{if(error.code==='ENOENT')return undefined;throw error;});
 if(original&&sha(original)!==operation.sha256)throw new Error('Previously copied reused media was modified');
 if(!original){const temporary=`${destination}.${randomUUID()}.tmp`;try{await writeFile(temporary,bytes,{mode:0o600});if(sha(await readFile(temporary))!==operation.sha256)throw new Error('Copied media integrity failed');await rename(temporary,destination);}finally{await rm(temporary,{force:true});}}
 if(existing===undefined){const temporary=`${receiptPath}.${randomUUID()}.tmp`;try{await writeFile(temporary,serialized,{mode:0o600});await rename(temporary,receiptPath);}finally{await rm(temporary,{force:true});}}
 return asset;
}
export const reuseAcceptedMedia=reuseMedia;
