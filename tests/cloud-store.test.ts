import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,writeFile,readFile,rm,readdir} from 'node:fs/promises';
import path from 'node:path';
import {tmpdir} from 'node:os';
import {createHash} from 'node:crypto';
import {GetObjectCommand,PutObjectCommand} from '@aws-sdk/client-s3';
import {syncProjectToCloud,restoreProjectFromCloud,type CloudClient,type CloudOptions} from '../agent/lib/cloud-store.js';
import {runMedia} from '../agent/lib/providers/media.js';
import {readArtifact} from '../agent/lib/store.js';
const hash=(data:Buffer|string)=>createHash('sha256').update(data).digest('hex');
class MemoryCloud implements CloudClient {
 objects=new Map<string,Buffer>();puts:string[]=[];failAt=Infinity;
 async send(command:any){const key=command.input.Key;if(command instanceof PutObjectCommand){assert.equal(command.input.IfNoneMatch,'*');assert.equal(command.input.ACL,undefined);this.puts.push(key);if(this.puts.length===this.failAt)throw new Error('interrupted upload');if(this.objects.has(key))throw Object.assign(new Error('already exists'),{$metadata:{httpStatusCode:412}});this.objects.set(key,Buffer.from(command.input.Body as Uint8Array));return {};}
 assert.ok(command instanceof GetObjectCommand);const body=this.objects.get(key);if(!body)throw new Error('missing object');return {Body:{transformToByteArray:async()=>body}};
 }
}
async function scratch(work:(root:string)=>Promise<void>){const root=await mkdtemp(path.join('/tmp','crew-cloud-'));try{await work(root);}finally{await rm(root,{recursive:true,force:true});}}
async function fixture(root:string){
 const dir=path.join(root,'origin','crew-cloud');await mkdir(path.join(dir,'sources'),{recursive:true});await mkdir(path.join(dir,'media'),{recursive:true});await mkdir(path.join(dir,'history'),{recursive:true});
 const brief=JSON.stringify({mode:'offline',productUrl:'https://example.com'},null,2)+'\n';const research=JSON.stringify({sources:[{screenshotPath:path.join(dir,'sources','capture.png')}]},null,2)+'\n';
 await writeFile(path.join(dir,'brief.json'),brief);await writeFile(path.join(dir,'brief.json.meta'),JSON.stringify({sha256:hash(brief),inputs:{},createdAt:'2026-10-08'}));
 await writeFile(path.join(dir,'research.json'),research);await writeFile(path.join(dir,'research.json.meta'),JSON.stringify({sha256:hash(research),inputs:{brief:hash(brief)},createdAt:'2026-10-08'}));
 await writeFile(path.join(dir,'history',`research-${hash(research)}.json`),research);await writeFile(path.join(dir,'sources','capture.png'),'capture');await writeFile(path.join(dir,'loop-control.json'),'{}');
 await writeFile(path.join(dir,'.env'),'secret');await writeFile(path.join(dir,'project.lock'),'lock');await mkdir(path.join(dir,'bundle'));await writeFile(path.join(dir,'bundle','big.js'),'skip');
 return dir;
}
const options=(client:MemoryCloud):CloudOptions=>({client,bucket:'private-test',prefix:'studio'});
test('private sync uploads blobs before immutable manifest and excludes credentials/locks/build caches',()=>scratch(async root=>{
 const dir=await fixture(root),client=new MemoryCloud(),result=await syncProjectToCloud(dir,options(client));const manifest=JSON.parse(client.objects.get(result.manifestKey)!.toString());
 assert.equal(client.puts.at(-1),result.manifestKey);assert.ok(manifest.files.some((f:any)=>f.path==='loop-control.json'));assert.ok(manifest.files.some((f:any)=>f.path.startsWith('history/')));assert.ok(!manifest.files.some((f:any)=>f.path==='.env'||f.path.endsWith('.lock')||f.path.startsWith('bundle/')));
}));
test('interrupted upload cannot publish a usable snapshot manifest',()=>scratch(async root=>{
 const dir=await fixture(root),client=new MemoryCloud();client.failAt=2;await assert.rejects(syncProjectToCloud(dir,options(client)),/interrupted upload/);assert.ok([...client.objects.keys()].every(k=>!k.includes('/manifests/')));
}));
test('restore verifies hashes, relocates source paths, rehashes histories and stage metadata',()=>scratch(async root=>{
 const dir=await fixture(root),client=new MemoryCloud(),synced=await syncProjectToCloud(dir,options(client));const destination=path.join(root,'restored','crew-cloud');await restoreProjectFromCloud(destination,synced.manifestKey,options(client));
 const previous=process.env.VIDEO_STUDIO_WORKSPACE;process.env.VIDEO_STUDIO_WORKSPACE=path.dirname(destination);
 try{const research=await readArtifact<any>('crew-cloud','research');assert.equal(research.sources[0].screenshotPath,path.join(destination,'sources','capture.png'));}finally{if(previous===undefined)delete process.env.VIDEO_STUDIO_WORKSPACE;else process.env.VIDEO_STUDIO_WORKSPACE=previous;}
 for(const file of await readdir(path.join(destination,'history'))){const content=await readFile(path.join(destination,'history',file));assert.equal(file,`research-${hash(content)}.json`);}
 assert.equal(await readFile(path.join(destination,'sources','capture.png'),'utf8'),'capture');
}));
test('corrupt cloud blobs leave destination empty',()=>scratch(async root=>{
 const dir=await fixture(root),client=new MemoryCloud(),synced=await syncProjectToCloud(dir,options(client));const key=[...client.objects.keys()].find(k=>k.includes('/blobs/'))!;client.objects.set(key,Buffer.from('corrupt'));
 const destination=path.join(root,'restored','crew-cloud');await assert.rejects(restoreProjectFromCloud(destination,synced.manifestKey,options(client)),/integrity mismatch/);assert.deepEqual(await readdir(destination),[]);
}));
test('manifest traversal is rejected before any local file publication',()=>scratch(async root=>{
 const dir=await fixture(root),client=new MemoryCloud(),synced=await syncProjectToCloud(dir,options(client));const manifest=JSON.parse(client.objects.get(synced.manifestKey)!.toString());manifest.files[0].path='../escape';const body=Buffer.from(JSON.stringify(manifest)),key=`studio/crew-cloud/manifests/${hash(body)}.json`;client.objects.set(key,body);
 await assert.rejects(restoreProjectFromCloud(path.join(root,'restored','crew-cloud'),key,options(client)),/Unsafe snapshot/);
}));
test('restored cached operations retain outputs and rekey path-dependent requests without replacement charges',()=>scratch(async root=>{
 const dir=await fixture(root),client=new MemoryCloud();const audioPath=path.join(dir,'media','voice.mp3');await writeFile(audioPath,'ID3test');
 const request={provider:'elevenlabs',kind:'alignment',model:'forced-alignment',prompt:'hello',audioPath} as const;const outputPath=path.join(dir,'media','alignment.json'),result={words:[{text:'hello',start:0,end:1}]};const output=Buffer.from(JSON.stringify(result));await writeFile(outputPath,output);
 await writeFile(path.join(dir,'media','media-ledger.json'),JSON.stringify({[hash(JSON.stringify(request))]:{request,status:'complete',reservedUsd:1,path:outputPath,sha256:hash(output),result}}));
 const synced=await syncProjectToCloud(dir,options(client)),destination=path.join(root,'restored','crew-cloud');await restoreProjectFromCloud(destination,synced.manifestKey,options(client));
 let calls=0;const cached=await runMedia({...request,audioPath:path.join(destination,'media','voice.mp3')},path.join(destination,'media'),{budgetUsd:0,estimateUsd:0,env:{},fetch:(async()=>{calls++;throw new Error('must not call');}) as typeof fetch});
 assert.equal(calls,0);assert.deepEqual(cached.result,result);assert.equal(cached.path,path.join(destination,'media','alignment.json'));
}));
test('pending and ambiguous media jobs survive restore with reservations intact',()=>scratch(async root=>{
 const dir=await fixture(root),client=new MemoryCloud();const request={provider:'runway',kind:'video',model:'seedance2_5',prompt:'clouds',durationSeconds:6};
 const ambiguous={...request,prompt:'uncertain'};
 await writeFile(path.join(dir,'media','media-ledger.json'),JSON.stringify({[hash(JSON.stringify(request))]:{request,status:'pending',taskId:'existing-job',reservedUsd:1},[hash(JSON.stringify(ambiguous))]:{request:ambiguous,status:'ambiguous',reservedUsd:1}}));
 const snapshot=await syncProjectToCloud(dir,options(client)),destination=path.join(root,'restored','crew-cloud');await restoreProjectFromCloud(destination,snapshot.manifestKey,options(client));
 let posts=0,polls=0;const fetchMock=(async(url:any,init:any)=>{if(init?.method==='POST')posts++;polls++;assert.ok(String(url).endsWith('/existing-job'));return Response.json({status:'RUNNING'});}) as typeof fetch;
 await assert.rejects(runMedia(request as any,path.join(destination,'media'),{budgetUsd:2,estimateUsd:1,env:{RUNWAY_API_KEY:'test'},fetch:fetchMock}),/RUNNING/);
 await assert.rejects(runMedia(ambiguous as any,path.join(destination,'media'),{budgetUsd:2,estimateUsd:1,env:{},fetch:fetchMock}),/ambiguous submission/);
 assert.equal(posts,0);assert.equal(polls,1);const ledger=JSON.parse(await readFile(path.join(destination,'media','media-ledger.json'),'utf8'));assert.equal(Object.values<any>(ledger).reduce((sum,op)=>sum+op.reservedUsd,0),2);
}));
test('tampered artifact metadata is rejected even when cloud object hashes match',()=>scratch(async root=>{
 const dir=await fixture(root),client=new MemoryCloud();await writeFile(path.join(dir,'research.json.meta'),JSON.stringify({sha256:'a'.repeat(64),inputs:{brief:'b'.repeat(64)}}));
 const snapshot=await syncProjectToCloud(dir,options(client)),destination=path.join(root,'restored','crew-cloud');await assert.rejects(restoreProjectFromCloud(destination,snapshot.manifestKey,options(client)),/metadata invalid/);assert.deepEqual(await readdir(destination),[]);
}));
test('restore refuses tampered accepted media even when uploaded cloud blob hashes are valid',()=>scratch(async root=>{
 const dir=await fixture(root),client=new MemoryCloud();const mediaPath=path.join(dir,'media','voice.mp3'),accepted=Buffer.from('ID3accepted');
 const request={provider:'elevenlabs',kind:'voice',model:'test',voiceId:'test',prompt:'hello'};
 await writeFile(mediaPath,'ID3tampered');await writeFile(path.join(dir,'media','media-ledger.json'),JSON.stringify({[hash(JSON.stringify(request))]:{request,status:'complete',reservedUsd:1,path:mediaPath,sha256:hash(accepted)}}));
 const snapshot=await syncProjectToCloud(dir,options(client)),destination=path.join(root,'restored','crew-cloud');
 await assert.rejects(restoreProjectFromCloud(destination,snapshot.manifestKey,options(client)),/Accepted media hash mismatch/);assert.deepEqual(await readdir(destination),[]);
}));
test('restore verifies accepted assets manifest hashes before relocating metadata',()=>scratch(async root=>{
 const dir=await fixture(root),client=new MemoryCloud(),mediaPath=path.join(dir,'media','image.png');await writeFile(mediaPath,'tampered-image');
 const data=JSON.stringify({assets:[{id:'image',sceneId:'scene',kind:'image',path:mediaPath,sha256:hash('accepted-image')}]},null,2)+'\n';
 // Minimal valid dependency chain so the failure specifically concerns the accepted media receipt.
 const brief=await readFile(path.join(dir,'brief.json')),research=await readFile(path.join(dir,'research.json'));
 const storyboard=JSON.stringify({scenes:[]},null,2)+'\n';await writeFile(path.join(dir,'storyboard.json'),storyboard);await writeFile(path.join(dir,'storyboard.json.meta'),JSON.stringify({sha256:hash(storyboard),inputs:{brief:hash(brief),research:hash(research)}}));
 await writeFile(path.join(dir,'assets.json'),data);await writeFile(path.join(dir,'assets.json.meta'),JSON.stringify({sha256:hash(data),inputs:{brief:hash(brief),storyboard:hash(storyboard)}}));
 const snapshot=await syncProjectToCloud(dir,options(client)),destination=path.join(root,'restored','crew-cloud');await assert.rejects(restoreProjectFromCloud(destination,snapshot.manifestKey,options(client)),/Accepted media hash mismatch/);assert.deepEqual(await readdir(destination),[]);
}));
