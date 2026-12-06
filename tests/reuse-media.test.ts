import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,writeFile,readFile,rm,readdir} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {reuseMedia} from '../agent/lib/reuse-media.js';
const sha=(data:Buffer|string)=>createHash('sha256').update(data).digest('hex');
const video=Buffer.from([0,0,0,20,102,116,121,112,105,115,111,109]);
async function fixture(work:(root:string,id:string,operation:any)=>Promise<void>){const root=await mkdtemp(path.join('/tmp','crew-reuse-')),previous=process.env.VIDEO_STUDIO_WORKSPACE;process.env.VIDEO_STUDIO_WORKSPACE=root;
 try{const dir=path.join(root,'source','media');await mkdir(dir,{recursive:true});const request={provider:'openrouter',kind:'video',model:'x-ai/grok-imagine-video-1.5-lite',prompt:'abstract hook',durationSeconds:6,resolution:'480p'},id=sha(JSON.stringify(request)),file=path.join(dir,'video.mp4');await writeFile(file,video);const operation={request,status:'complete',reservedUsd:.2,sha256:sha(video),path:file};await writeFile(path.join(dir,'media-ledger.json'),JSON.stringify({[id]:operation}));await work(root,id,operation);}finally{if(previous===undefined)delete process.env.VIDEO_STUDIO_WORKSPACE;else process.env.VIDEO_STUDIO_WORKSPACE=previous;await rm(root,{recursive:true,force:true});}}
test('reuses accepted bytes with zero new reservation and durable provenance, without mutating source',()=>fixture(async(root,id)=>{
 const ledger=await readFile(path.join(root,'source','media','media-ledger.json'));
 const asset=await reuseMedia('source','target',id,{id:'hook',sceneId:'hook'});assert.equal(asset.kind,'video');assert.equal(asset.reservedUsd,0);assert.equal(asset.provider,'openrouter');assert.equal((asset.provenance as any).originalReservedUsd,.2);assert.deepEqual(await readFile(asset.path),video);
 assert.deepEqual(await readFile(path.join(root,'source','media','media-ledger.json')),ledger);assert.deepEqual((await readdir(path.join(root,'source','media'))).sort(),['media-ledger.json','video.mp4']);
 assert.deepEqual(JSON.parse(await readFile(path.join(path.dirname(asset.path),'reuse-hook-hook.json'),'utf8')),asset);assert.deepEqual(await reuseMedia('source','target',id,{id:'hook',sceneId:'hook'}),asset);
}));
test('tampered accepted media cannot be borrowed',()=>fixture(async(_root,id,operation)=>{
 await writeFile(operation.path,'tampered');await assert.rejects(reuseMedia('source','target',id,{id:'hook',sceneId:'hook'}),/hash mismatch/);
}));
test('pending and forged source receipts are rejected',()=>fixture(async(root,id,operation)=>{
 const ledger=path.join(root,'source','media','media-ledger.json');await writeFile(ledger,JSON.stringify({[id]:{...operation,status:'pending'}}));await assert.rejects(reuseMedia('source','target',id,{id:'hook',sceneId:'hook'}),/completed valid receipt/);
 await writeFile(ledger,JSON.stringify({[id]:{...operation,request:{...operation.request,prompt:'changed'}}}));await assert.rejects(reuseMedia('source','target',id,{id:'hook',sceneId:'hook'}),/completed valid receipt/);
}));
test('hash-valid invalid container and unsafe IDs are rejected',()=>fixture(async(root,id,operation)=>{
 await writeFile(operation.path,'not a movie');await writeFile(path.join(root,'source','media','media-ledger.json'),JSON.stringify({[id]:{...operation,sha256:sha('not a movie')}}));await assert.rejects(reuseMedia('source','target',id,{id:'hook',sceneId:'hook'}),/container signature/);await assert.rejects(reuseMedia('source','target',id,{id:'../escape',sceneId:'hook'}),/asset identity/);
}));
