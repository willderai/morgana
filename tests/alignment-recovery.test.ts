import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,writeFile,readFile,rm} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {createHash} from 'node:crypto';
import {runMedia} from '../agent/lib/providers/media.js';
async function scratch(work:(dir:string)=>Promise<void>){const dir=await mkdtemp(join(tmpdir(),'crew-alignment-'));try{await work(dir);}finally{await rm(dir,{recursive:true,force:true});}}
async function fixture(dir:string){const audioPath=join(dir,'voice.mp3');await writeFile(audioPath,'ID3test');return {provider:'elevenlabs',kind:'alignment',model:'forced-alignment',prompt:'hello world',audioPath} as const;}
const env={ELEVENLABS_API_KEY:'test'};
test('successful raw alignment response persists before validation and only whitespace tokens are normalized',()=>scratch(async dir=>{
 const request=await fixture(dir);const raw={words:[{text:' ',start:null,end:null},{text:'hello',start:0,end:1},{text:'\n',start:'invalid',end:null},{text:'world',start:1,end:2}],loss:.1};let calls=0;
 const options={budgetUsd:1,estimateUsd:.5,env,fetch:(async()=>{calls++;return Response.json(raw);}) as typeof fetch};const result=await runMedia(request,dir,options);
 assert.deepEqual((result.result as any).words,[raw.words[1],raw.words[3]]);
 const op=Object.values<any>(JSON.parse(await readFile(join(dir,'media-ledger.json'),'utf8')))[0];assert.deepEqual(op.rawResult,raw);assert.equal(op.status,'complete');await runMedia(request,dir,{...options,env:{},budgetUsd:0});assert.equal(calls,1);
}));
test('non-whitespace bad timing is preserved and revalidated without another POST',()=>scratch(async dir=>{
 const request=await fixture(dir);const raw={words:[{text:'hello',start:'zero',end:1}]};let calls=0;
 const options={budgetUsd:1,estimateUsd:.5,env,fetch:(async()=>{calls++;return Response.json(raw);}) as typeof fetch};
 await assert.rejects(runMedia(request,dir,options),/index=0.*startType=string.*start="zero".*end=1/);
 const op=Object.values<any>(JSON.parse(await readFile(join(dir,'media-ledger.json'),'utf8')))[0];assert.deepEqual(op.rawResult,raw);assert.equal(op.status,'received');
 await assert.rejects(runMedia(request,dir,{...options,env:{},budgetUsd:0}),/index=0/);assert.equal(calls,1);
}));
test('deliberate replacement of old lost response reserves again and preserves attempt audit',()=>scratch(async dir=>{
 const request=await fixture(dir),key=createHash('sha256').update(JSON.stringify(request)).digest('hex');await writeFile(join(dir,'media-ledger.json'),JSON.stringify({[key]:{request,reservedUsd:.5,status:'ambiguous'}}));
 let calls=0;const options={budgetUsd:1,estimateUsd:.5,env,fetch:(async()=>{calls++;return Response.json({words:[{text:'hello',start:0,end:1},{text:'world',start:1,end:2}]});}) as typeof fetch};
 await assert.rejects(runMedia(request,dir,options),/ambiguous submission/);assert.equal(calls,0);
 const result=await runMedia(request,dir,{...options,retryRejectedResponse:{reason:'Known HTTP 200 locally rejected; response lost by old validator',evidence:'Trial log confirms HTTP 200 and local validation failure'}});assert.equal(calls,1);assert.equal(result.reservedUsd,1);
 const ledger=JSON.parse(await readFile(join(dir,'media-ledger.json'),'utf8'));assert.equal(ledger[key].attempts[0].reservedUsd,.5);assert.equal(ledger[key].attempts[0].status,'ambiguous');assert.match(ledger[key].attempts[0].evidence,/HTTP 200/);
 await runMedia(request,dir,options);assert.equal(calls,1);
}));
test('explicit replacement cannot exceed budget and does not alter original reservation',()=>scratch(async dir=>{
 const request=await fixture(dir),key=createHash('sha256').update(JSON.stringify(request)).digest('hex');await writeFile(join(dir,'media-ledger.json'),JSON.stringify({[key]:{request,reservedUsd:.5,status:'ambiguous'}}));let calls=0;
 await assert.rejects(runMedia(request,dir,{budgetUsd:.75,estimateUsd:.5,env,retryRejectedResponse:{reason:'known rejected response',evidence:'HTTP 200'},fetch:(async()=>{calls++;throw new Error('no');}) as typeof fetch}),/budget exceeded/);assert.equal(calls,0);assert.equal(JSON.parse(await readFile(join(dir,'media-ledger.json'),'utf8'))[key].reservedUsd,.5);
}));
