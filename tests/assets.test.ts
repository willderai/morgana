import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { runMedia } from '../agent/lib/providers/media.js';
import { generateAssets } from '../agent/lib/assets.js';
const request={provider:'runway',model:'seedance2_5',kind:'video',prompt:'Clouds above a city',durationSeconds:6} as const;
const png=Buffer.from([137,80,78,71,13,10,26,10,0]);
const audio=Buffer.from('ID3mock-audio');
const video=Buffer.from([0,0,0,20,102,116,121,112,105,115,111,109]);
const env={RUNWAYML_API_SECRET:'test',GEMINI_API_KEY:'test',ELEVENLABS_API_KEY:'test'};
async function scratch(fn:(dir:string)=>Promise<void>){const dir=await mkdtemp(join(tmpdir(),'crew-assets-'));try{await fn(dir);}finally{await rm(dir,{recursive:true,force:true});}}

test('Seedance POST shape and durable task ID prevent resubmission after pending poll',()=>scratch(async dir=>{
 let posts=0,polls=0;
 const http=(async(url:any,init:any)=>{
   if(init?.method==='POST'){posts++;assert.equal(JSON.parse(init.body).model,'seedance2_5');assert.equal(JSON.parse(init.body).duration,6);assert.equal(init.headers['X-Runway-Version'],'2024-11-06');return Response.json({id:'job123'});}
   if(String(url).includes('/tasks/')){polls++;assert.ok(String(url).endsWith('/job123'));return Response.json({status:polls===1?'RUNNING':'SUCCEEDED',output:['https://example.com/asset.mp4']});}
   return new Response(video);
 }) as typeof fetch;
 const opts={budgetUsd:2,estimateUsd:1,env:{RUNWAY_API_KEY:'test'},fetch:http};
 await assert.rejects(runMedia(request,dir,opts),/RUNNING/);
 const result=await runMedia(request,dir,opts);assert.equal(posts,1);assert.equal(result.taskId,'job123');assert.deepEqual(await readFile(result.path!),video);
 await runMedia(request,dir,opts);assert.equal(polls,2);
}));
test('ambiguous request never resubmits and reservation survives',()=>scratch(async dir=>{
 let calls=0;const http=(async()=>{calls++;throw new Error('network lost');}) as typeof fetch;
 const opts={budgetUsd:2,estimateUsd:1,env,fetch:http};
 await assert.rejects(runMedia(request,dir,opts),/network lost/);
 await assert.rejects(runMedia(request,dir,opts),/ambiguous submission/);assert.equal(calls,1);
 const ledger=JSON.parse(await readFile(join(dir,'media-ledger.json'),'utf8'));assert.equal(Object.values<any>(ledger)[0].reservedUsd,1);
}));
test('zero budget blocks before any paid call',()=>scratch(async dir=>{
 let calls=0;const http=(async()=>{calls++;return Response.json({});}) as typeof fetch;
 await assert.rejects(runMedia(request,dir,{budgetUsd:0,estimateUsd:1,env,fetch:http}),/budget exceeded/);assert.equal(calls,0);
}));
test('Google image request and completed operation reuse',()=>scratch(async dir=>{
 let calls=0;const http=(async(url:any,init:any)=>{calls++;assert.ok(String(url).includes('/gemini-nano-banana-2.1:generateContent'));assert.deepEqual(JSON.parse(init.body).generationConfig.responseModalities,['TEXT','IMAGE']);return Response.json({candidates:[{content:{parts:[{inlineData:{mimeType:'image/png',data:png.toString('base64')}}]}}]});}) as typeof fetch;
 const image={provider:'google',kind:'image',model:'gemini-nano-banana-2.1',prompt:'a tree'} as const;
 const opts={budgetUsd:1,estimateUsd:.5,env:{GOOGLE_API_KEY:'test'},fetch:http};await runMedia(image,dir,opts);await runMedia(image,dir,opts);assert.equal(calls,1);
}));
test('ElevenLabs voice/music/alignment REST body shapes',()=>scratch(async dir=>{
 const http=(async(url:any,init:any)=>{if(String(url).includes('text-to-speech')){assert.deepEqual(JSON.parse(init.body),{text:'hello',model_id:'eleven_multilingual_v2'});return new Response(audio);}if(String(url).includes('forced-alignment')){assert.ok(init.body instanceof FormData);assert.equal(init.body.get('text'),'hello');assert.equal(init.headers['Content-Type'],undefined);return Response.json({words:[{text:'hello',start:0,end:1}]});}const body=JSON.parse(init.body);assert.equal(body.music_length_ms,6000);assert.equal(body.force_instrumental,true);return new Response(audio);}) as typeof fetch;
 const opts={budgetUsd:5,estimateUsd:1,env,fetch:http};const voiceResult=await runMedia({provider:'elevenlabs',kind:'voice',model:'eleven_multilingual_v2',voiceId:'voice1',prompt:'hello'},dir,opts);
 await runMedia({provider:'elevenlabs',kind:'alignment',model:'forced-alignment',prompt:'hello',audioPath:voiceResult.path},dir,opts);
 await runMedia({provider:'elevenlabs',kind:'music',model:'music_v2_5',prompt:'calm',durationSeconds:6},dir,opts);
}));
test('offline fixture assets have valid SVG and WAV, explicitly labeled',()=>scratch(async dir=>{
 const result=await generateAssets({}, {brand:{primaryColor:'#abcdef',backgroundColor:'#123456',textColor:'#fedcba',fontFamily:'serif'},scenes:[{id:'intro',kind:'image',durationSeconds:6,headline:'Product',narration:'Hello product'}]},dir,{offline:true});
 assert.match(await readFile(result.assets[0].path,'utf8'),/#abcdef/);assert.match(await readFile(result.assets[0].path,'utf8'),/#123456/);assert.equal(result.status,'complete');assert.equal(result.assets[0].source,'offline-fixture');assert.match(await readFile(result.assets[0].path,'utf8'),/OFFLINE FIXTURE/);assert.equal((await readFile(result.narrationPath!)).toString('ascii',0,4),'RIFF');
}));
test('terminal Seedance failure is recorded and never polled or submitted again',()=>scratch(async dir=>{
 let posts=0,polls=0;
 const http=(async(_url:any,init:any)=>{if(init?.method==='POST'){posts++;return Response.json({id:'failed-job'});}polls++;return Response.json({status:'FAILED'});}) as typeof fetch;
 const opts={budgetUsd:2,estimateUsd:1,env,fetch:http};
 await assert.rejects(runMedia(request,dir,opts),/terminal: FAILED/);
 await assert.rejects(runMedia(request,dir,opts),/terminal/);
 assert.equal(posts,1);assert.equal(polls,1);
}));
test('missing completed asset fails without a replacement POST',()=>scratch(async dir=>{
 let posts=0;const http=(async()=>{posts++;return Response.json({candidates:[{content:{parts:[{inlineData:{mimeType:'image/png',data:png.toString('base64')}}]}}]});}) as typeof fetch;
 const image={provider:'google',kind:'image',model:'gemini-nano-banana-2.1',prompt:'tree'} as const;
 const opts={budgetUsd:2,estimateUsd:1,env,fetch:http};const result=await runMedia(image,dir,opts);await rm(result.path!);
 await assert.rejects(runMedia(image,dir,opts),{code:'ENOENT'});assert.equal(posts,1);
}));
test('empty primary credential falls back to the configured alias',()=>scratch(async dir=>{
 let credential='';const http=(async(_url:any,init:any)=>{credential=init.headers['x-goog-api-key'];return Response.json({candidates:[{content:{parts:[{inlineData:{mimeType:'image/png',data:png.toString('base64')}}]}}]});}) as typeof fetch;
 await runMedia({provider:'google',kind:'image',model:'gemini-nano-banana-2.1',prompt:'tree'},dir,{budgetUsd:2,estimateUsd:1,env:{GEMINI_API_KEY:'',GOOGLE_API_KEY:'alias-value'},fetch:http});assert.equal(credential,'alias-value');
}));

test('HTTP provider rejection retains reservation and blocks duplicate POST',()=>scratch(async dir=>{
 let calls=0;const opts={budgetUsd:2,estimateUsd:1,env,fetch:(async()=>{calls++;return new Response('rejected',{status:429});}) as typeof fetch};
 await assert.rejects(runMedia(request,dir,opts),/HTTP 429/);
 await assert.rejects(runMedia(request,dir,opts),/ambiguous submission/);assert.equal(calls,1);
}));
test('malformed task ID never enters pending state or resubmits',()=>scratch(async dir=>{
 let calls=0;const opts={budgetUsd:2,estimateUsd:1,env,fetch:(async()=>{calls++;return Response.json({id:{unexpected:'object'}});}) as typeof fetch};
 await assert.rejects(runMedia(request,dir,opts),/missing task ID/);
 await assert.rejects(runMedia(request,dir,opts),/ambiguous submission/);assert.equal(calls,1);
}));
test('invalid generated image data never becomes a completed output',()=>scratch(async dir=>{
 const image={provider:'google',kind:'image',model:'test-model',prompt:'tree'} as const;
 for(const data of ['invalid!','aHRtbA==']){
   const child=join(dir,data==='invalid!'?'base64':'signature');let calls=0;
   const opts={budgetUsd:2,estimateUsd:1,env,fetch:(async()=>{calls++;return Response.json({candidates:[{content:{parts:[{inlineData:{mimeType:'image/png',data}}]}}]});}) as typeof fetch};
   await assert.rejects(runMedia(image,child,opts),/Invalid/);
   await assert.rejects(runMedia(image,child,opts),/ambiguous submission/);assert.equal(calls,1);
 }
}));
test('HTML and empty audio responses fail closed without a second charge',()=>scratch(async dir=>{
 for(const bytes of ['', '<html>upstream error</html>']){
   const child=join(dir,bytes?'html':'empty');let calls=0;
   const voice={provider:'elevenlabs',kind:'voice',model:'test-model',voiceId:'test-voice',prompt:'hello'} as const;
   const opts={budgetUsd:2,estimateUsd:1,env,fetch:(async()=>{calls++;return new Response(bytes);}) as typeof fetch};
   await assert.rejects(runMedia(voice,child,opts),/Invalid voice/);
   await assert.rejects(runMedia(voice,child,opts),/ambiguous submission/);assert.equal(calls,1);
 }
}));
test('malformed forced alignment timing is not accepted',()=>scratch(async dir=>{
 const voice=await runMedia({provider:'elevenlabs',kind:'voice',model:'test',voiceId:'test',prompt:'hello'},dir,{budgetUsd:3,estimateUsd:1,env,fetch:(async()=>new Response(audio)) as typeof fetch});
 const alignment={provider:'elevenlabs',kind:'alignment',model:'forced-alignment',prompt:'hello',audioPath:voice.path} as const;
 const opts={budgetUsd:3,estimateUsd:1,env,fetch:(async()=>Response.json({words:[{text:'hello',start:2,end:1}]})) as typeof fetch};
 await assert.rejects(runMedia(alignment,dir,opts),/Invalid forced alignment/);
 await assert.rejects(runMedia(alignment,dir,opts),/index=0.*start=2.*end=1/);
}));
test('missing alignment input does not reserve budget or call provider',()=>scratch(async dir=>{
 let calls=0;const opts={budgetUsd:1,estimateUsd:1,env,fetch:(async()=>{calls++;return Response.json({});}) as typeof fetch};
 await assert.rejects(runMedia({provider:'elevenlabs',kind:'alignment',model:'forced-alignment',prompt:'hello',audioPath:join(dir,'missing.mp3')},dir,opts),{code:'ENOENT'});
 await assert.rejects(readFile(join(dir,'media-ledger.json')),{code:'ENOENT'});assert.equal(calls,0);
}));
test('interrupted download and invalid video resume the existing task',()=>scratch(async dir=>{
 let posts=0,downloads=0;
 const opts={budgetUsd:2,estimateUsd:1,env,fetch:(async(url:any,init:any)=>{
   if(init?.method==='POST'){posts++;return Response.json({id:'download-job'});}
   if(String(url).includes('/tasks/'))return Response.json({status:'SUCCEEDED',output:['https://example.com/output.mp4']});
   downloads++;if(downloads===1)throw new Error('download interrupted');return new Response(downloads===2?'HTML':video);
 }) as typeof fetch};
 await assert.rejects(runMedia(request,dir,opts),/download interrupted/);
 await assert.rejects(runMedia(request,dir,opts),/Invalid video/);
 const complete=await runMedia(request,dir,opts);assert.equal(posts,1);assert.equal(complete.taskId,'download-job');assert.match(complete.sha256!,/^[a-f0-9]{64}$/);
}));
test('completed output hash detects mutation despite valid container signature',()=>scratch(async dir=>{
 const image={provider:'google',kind:'image',model:'test',prompt:'tree'} as const;let calls=0;
 const opts={budgetUsd:2,estimateUsd:1,env,fetch:(async()=>{calls++;return Response.json({candidates:[{content:{parts:[{inlineData:{mimeType:'image/png',data:png.toString('base64')}}]}}]});}) as typeof fetch};
 const complete=await runMedia(image,dir,opts);
 const {writeFile}=await import('node:fs/promises');await writeFile(complete.path!,Buffer.concat([png,Buffer.from('tampered')]));
 await assert.rejects(runMedia(image,dir,opts),/hash mismatch/);assert.equal(calls,1);
}));
test('an interrupted operation lock never triggers an automatic replacement submission',()=>scratch(async dir=>{
 const {writeFile}=await import('node:fs/promises');await writeFile(join(dir,'media-ledger.lock'),'interrupted');let calls=0;
 await assert.rejects(runMedia(request,dir,{budgetUsd:2,estimateUsd:1,env,fetch:(async()=>{calls++;return Response.json({});}) as typeof fetch}),/ledger busy/);assert.equal(calls,0);
 assert.equal(await readFile(join(dir,'media-ledger.lock'),'utf8'),'interrupted');
}));
