import { S3Client, PutObjectCommand, GetObjectCommand } from '@aws-sdk/client-s3';
import { createHash, randomUUID } from 'node:crypto';
import { mkdir, readdir, lstat, readFile, writeFile, rename, rm, mkdtemp } from 'node:fs/promises';
import path from 'node:path';

export type CloudClient = {send(command:any):Promise<any>};
export type CloudOptions = {client?:CloudClient;env?:NodeJS.ProcessEnv;bucket?:string;prefix?:string};
type FileEntry={path:string;sha256:string;size:number;key:string};
export type CloudManifest={version:1;projectId:string;sourceRoot:string;createdAt:string;files:FileEntry[]};
const hash=(bytes:Buffer|string)=>createHash('sha256').update(bytes).digest('hex');
const stages=['brief','research','storyboard','assets','editing','review'];
const deps:Record<string,string[]>={brief:[],research:['brief'],storyboard:['brief','research'],assets:['brief','storyboard'],editing:['brief','storyboard','assets'],review:['brief','research','storyboard','editing']};
function safeRelative(value:string){
  if(!value||path.posix.isAbsolute(value)||value.includes('\\')||value.split('/').some(p=>!p||p==='.'||p==='..')||/[\x00-\x1f]/.test(value))throw new Error('Unsafe snapshot relative path');
  return value;
}
function excluded(value:string){return value.split('/').some(p=>p.startsWith('.')||['bundle','render-inputs','node_modules','temp','tmp'].includes(p)||/\.(lock|tmp|pem|key)$/i.test(p));}
function configuration(options:CloudOptions){
  const env=options.env??process.env,bucket=options.bucket??env.VIDEO_STUDIO_S3_BUCKET;
  const prefix=options.prefix??env.VIDEO_STUDIO_S3_PREFIX??'video_studio';safeRelative(prefix);
  if(!bucket?.trim())throw new Error('VIDEO_STUDIO_S3_BUCKET required');
  if(options.client)return {client:options.client,bucket,prefix};
  const endpoint=env.VIDEO_STUDIO_S3_ENDPOINT,accessKeyId=env.VIDEO_STUDIO_S3_ACCESS_KEY_ID,secretAccessKey=env.VIDEO_STUDIO_S3_SECRET_ACCESS_KEY;
  if(!endpoint||!accessKeyId||!secretAccessKey)throw new Error('S3 endpoint and explicit access credentials required');
  const url=new URL(endpoint);if(url.protocol!=='https:'||url.username||url.password)throw new Error('S3 endpoint must use credential-free HTTPS');
  const client=new S3Client({endpoint,region:'auto',credentials:{accessKeyId,secretAccessKey},forcePathStyle:true,maxAttempts:1});
  return {client:client as CloudClient,bucket,prefix};
}
async function bytes(client:CloudClient,bucket:string,key:string){
  const response=await client.send(new GetObjectCommand({Bucket:bucket,Key:key}));
  if(!response.Body)throw new Error('Cloud object has no body');
  return Buffer.from(await response.Body.transformToByteArray());
}
async function putImmutable(client:CloudClient,bucket:string,key:string,body:Buffer){
  try{await client.send(new PutObjectCommand({Bucket:bucket,Key:key,Body:body,IfNoneMatch:'*',ContentType:'application/octet-stream'}));}
  catch(error){
    if((error as any)?.$metadata?.httpStatusCode!==412)throw error;
    if(hash(await bytes(client,bucket,key))!==hash(body))throw new Error('Existing content-addressed cloud object failed integrity verification');
  }
}
async function inventory(dir:string,relative=''):Promise<string[]>{
  const files:string[]=[];
  for(const name of (await readdir(path.join(dir,relative))).sort()){
    const file=relative?`${relative}/${name}`:name;if(excluded(file))continue;safeRelative(file);
    const stat=await lstat(path.join(dir,file));if(stat.isSymbolicLink())throw new Error('Snapshot cannot include symbolic links');
    if(stat.isDirectory())files.push(...await inventory(dir,file));else if(stat.isFile())files.push(file);else throw new Error('Snapshot supports regular files only');
  }
  return files;
}
function projectId(dir:string){const id=path.basename(dir);if(!/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,79}$/.test(id))throw new Error('Invalid cloud project ID');return id;}

/** Caller holds the local project lock. Private object snapshots are not a mounted filesystem or distributed lock. */
export async function syncProjectToCloud(projectDir:string,options:CloudOptions={}){
  const dir=path.resolve(projectDir),id=projectId(dir),{client,bucket,prefix}=configuration(options);
  if((await lstat(dir)).isSymbolicLink())throw new Error('Snapshot root cannot be a symbolic link');
  const names=await inventory(dir);if(!names.includes('brief.json'))throw new Error('Project brief is required for cloud sync');
  const files:FileEntry[]=[];
  for(const file of names){const body=await readFile(path.join(dir,file)),sha256=hash(body),key=`${prefix}/${id}/blobs/${sha256}`;
    await putImmutable(client,bucket,key,body);files.push({path:file,sha256,size:body.length,key});}
  // A caller bypassing the local lock cannot publish a changed snapshot accidentally.
  if(JSON.stringify(names)!==JSON.stringify(await inventory(dir)))throw new Error('Project changed during cloud snapshot');
  for(const file of files)if(hash(await readFile(path.join(dir,file.path)))!==file.sha256)throw new Error('Project changed during cloud snapshot');
  const manifest:CloudManifest={version:1,projectId:id,sourceRoot:dir,createdAt:new Date().toISOString(),files};
  const body=Buffer.from(JSON.stringify(manifest)),sha256=hash(body),manifestKey=`${prefix}/${id}/manifests/${sha256}.json`;
  // Commit marker LAST: interrupted blob uploads have no usable manifest.
  try{await putImmutable(client,bucket,manifestKey,body);}
  catch(error){throw new Error(`Cloud manifest commit failed or is ambiguous; verify ${manifestKey} before retrying`,{cause:error});}
  return {projectId:id,bucket,manifestKey,sha256,fileCount:files.length};
}
function relocate(value:any,source:string,destination:string):any{
  if(typeof value==='string'&&(value===source||value.startsWith(`${source}/`)))return destination+value.slice(source.length);
  if(Array.isArray(value))return value.map(v=>relocate(v,source,destination));
  if(value&&typeof value==='object')return Object.fromEntries(Object.entries(value).map(([k,v])=>[k,relocate(v,source,destination)]));
  return value;
}
function jsonFile(file:string){return file.endsWith('.json')||file.endsWith('.json.meta');}
/** Caller holds a local project lock; restore only accepts an empty project, apart from that lock. */
export async function restoreProjectFromCloud(projectDir:string,manifestKey:string,options:CloudOptions={}){
  const dir=path.resolve(projectDir),id=projectId(dir),{client,bucket,prefix}=configuration(options);
  const expected=`${prefix}/${id}/manifests/`;
  if(!manifestKey.startsWith(expected)||!/^[a-f0-9]{64}\.json$/.test(manifestKey.slice(expected.length)))throw new Error('Invalid immutable manifest key for this project');
  const body=await bytes(client,bucket,manifestKey);if(`${hash(body)}.json`!==manifestKey.slice(expected.length))throw new Error('Cloud manifest hash mismatch');
  const manifest=JSON.parse(body.toString('utf8')) as CloudManifest;
  if(manifest.version!==1||manifest.projectId!==id||typeof manifest.sourceRoot!=='string'||!path.isAbsolute(manifest.sourceRoot)||path.basename(manifest.sourceRoot)!==id||!Array.isArray(manifest.files)||!manifest.files.length)throw new Error('Invalid cloud manifest');
  const unique=new Set<string>();
  for(const file of manifest.files){safeRelative(file.path);if(excluded(file.path)||unique.has(file.path)||!/^[a-f0-9]{64}$/.test(file.sha256)||!Number.isSafeInteger(file.size)||file.size<0||file.key!==`${prefix}/${id}/blobs/${file.sha256}`)throw new Error('Invalid snapshot file entry');unique.add(file.path);}
  if(!unique.has('brief.json'))throw new Error('Cloud snapshot has no brief');
  await mkdir(dir,{recursive:true});if((await lstat(dir)).isSymbolicLink())throw new Error('Restore destination cannot be a symbolic link');
  if((await readdir(dir)).some(name=>name!=='project.lock'))throw new Error('Restore requires an empty local project');
  const staging=await mkdtemp(path.join(path.dirname(dir),`.${id}-restore-`));
  try{
    for(const file of manifest.files){const data=await bytes(client,bucket,file.key);if(data.length!==file.size||hash(data)!==file.sha256)throw new Error(`Cloud blob integrity mismatch: ${file.path}`);await mkdir(path.dirname(path.join(staging,file.path)),{recursive:true});await writeFile(path.join(staging,file.path),data,{mode:0o600});}
    // Verify original current-stage hashes and dependencies BEFORE relocating anything.
    for(const stage of stages){if(!unique.has(`${stage}.json`))continue;
      const data=await readFile(path.join(staging,`${stage}.json`));
      if(!unique.has(`${stage}.json.meta`))throw new Error(`Snapshot ${stage} metadata missing`);
      const meta=JSON.parse(await readFile(path.join(staging,`${stage}.json.meta`),'utf8'));
      if(meta.sha256!==hash(data)||!meta.inputs||Object.keys(meta.inputs).length!==deps[stage]!.length)throw new Error(`Snapshot ${stage} metadata invalid`);
      for(const dep of deps[stage]!)if(!unique.has(`${dep}.json`)||meta.inputs[dep]!==hash(await readFile(path.join(staging,`${dep}.json`))))throw new Error(`Snapshot ${stage} dependency invalid`);
    }
    // Cloud hashes prove transport integrity, while accepted-output receipts prove the bytes approved by production.
    const originalEntries=new Map(manifest.files.map(file=>[file.path,file]));
    const verifyReceipt=(absolutePath:unknown,sha256:unknown)=>{
      if(typeof absolutePath!=='string'||!absolutePath.startsWith(`${manifest.sourceRoot}/`))throw new Error('Accepted media receipt has no project-local output');
      const relative=absolutePath.slice(manifest.sourceRoot.length+1);safeRelative(relative);
      const file=originalEntries.get(relative);
      if(!file||typeof sha256!=='string'||!/^[a-f0-9]{64}$/.test(sha256)||file.sha256!==sha256)throw new Error('Accepted media hash mismatch in snapshot');
    };
    for(const file of manifest.files){
      if(file.path.endsWith('/media-ledger.json')||file.path==='media-ledger.json'){
        const ledger=JSON.parse(await readFile(path.join(staging,file.path),'utf8'));
        for(const op of Object.values(ledger) as any[]){if(op?.status==='complete')verifyReceipt(op.path,op.sha256);}
      }
    }
    if(unique.has('assets.json')){
      const assets=JSON.parse(await readFile(path.join(staging,'assets.json'),'utf8'));
      for(const asset of assets.assets??[]){if(asset.sha256!==undefined)verifyReceipt(asset.path,asset.sha256);}
    }
    const relocated=new Map<string,Buffer>();
    for(const file of manifest.files){if(!jsonFile(file.path))continue;
      const data=relocate(JSON.parse(await readFile(path.join(staging,file.path),'utf8')),manifest.sourceRoot,dir);
      if(file.path.endsWith('/media-ledger.json')||file.path==='media-ledger.json'){
        const operations:Record<string,unknown>={};for(const op of Object.values(data) as any[]){if(!op?.request)throw new Error('Invalid restored media operation');const key=hash(JSON.stringify(op.request));if(operations[key])throw new Error('Restored media operation collision');operations[key]=op;}
        relocated.set(file.path,Buffer.from(JSON.stringify(operations,null,2)));
      }else relocated.set(file.path,Buffer.from(JSON.stringify(data,null,2)+(stages.some(s=>file.path===`${s}.json`)?'\n':'')));
    }
    for(const [file,buffer] of relocated){if(file.endsWith('/media-ledger.json')||file==='media-ledger.json'){
      const ledger=JSON.parse(buffer.toString());
      for(const op of Object.values(ledger) as any[]){if(op.status==='complete'&&typeof op.path==='string'&&op.path.startsWith(`${dir}/`)){
        const relative=path.relative(dir,op.path).split(path.sep).join('/');safeRelative(relative);
        if(!unique.has(relative))throw new Error('Completed media output missing from snapshot');
        op.sha256=hash(relocated.get(relative)??await readFile(path.join(staging,relative)));
      }}
      relocated.set(file,Buffer.from(JSON.stringify(ledger,null,2)));
    }}
    for(const stage of stages){if(!relocated.has(`${stage}.json`))continue;
      const meta=JSON.parse(relocated.get(`${stage}.json.meta`)!.toString());meta.sha256=hash(relocated.get(`${stage}.json`)!);meta.inputs=Object.fromEntries(deps[stage]!.map(dep=>[dep,hash(relocated.get(`${dep}.json`)!)]));
      relocated.set(`${stage}.json.meta`,Buffer.from(JSON.stringify(meta)));
    }
    for(const [file,data] of relocated){await writeFile(path.join(staging,file),data,{mode:0o600});
      const match=/^history\/([a-z]+)-([a-f0-9]{64})\.json$/.exec(file);if(match){const target=`history/${match[1]}-${hash(data)}.json`;if(target!==file)await rename(path.join(staging,file),path.join(staging,target));}}
    // Publish only after the whole snapshot is downloaded, verified, and rehydrated.
    if((await readdir(dir)).some(name=>name!=='project.lock'))throw new Error('Restore destination changed during download');
    const published:string[]=[];
    try{for(const name of await readdir(staging)){await rename(path.join(staging,name),path.join(dir,name));published.push(name);}}
    catch(error){for(const name of published)await rm(path.join(dir,name),{recursive:true,force:true});throw error;}
    return {projectId:id,bucket,manifestKey,sha256:hash(body),fileCount:manifest.files.length,projectDir:dir};
  }finally{await rm(staging,{recursive:true,force:true});}
}
