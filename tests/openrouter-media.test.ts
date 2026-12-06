import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {runMedia} from '../agent/lib/providers/media.js';
import {generateAssets} from '../agent/lib/assets.js';
const png=Buffer.from([137,80,78,71,13,10,26,10,0]),mp3=Buffer.from('ID3audio'),mp4=Buffer.from([0,0,0,20,102,116,121,112,105,115,111,109]);
const env={OPENROUTER_API_KEY:'test-token'};
async function scratch(work:(dir:string)=>Promise<void>){const dir=await mkdtemp(join(tmpdir(),'crew-openrouter-'));try{await work(dir);}finally{await rm(dir,{recursive:true,force:true});}}
const video={provider:'openrouter',kind:'video',model:'bytedance/seedance-2.5',prompt:'clouds',durationSeconds:6} as const;
test('OpenRouter images use dedicated API and validate reusable image receipt',()=>scratch(async dir=>{
 let calls=0;const http=(async(url:any,init:any)=>{calls++;assert.equal(url,'https://openrouter.ai/api/v1/images');assert.equal(init.headers.Authorization,'Bearer test-token');assert.deepEqual(JSON.parse(init.body),{model:'google/gemini-nano-banana-2.1',prompt:'tree'});return Response.json({data:[{b64_json:png.toString('base64')}]});}) as typeof fetch;
 const request={provider:'openrouter',kind:'image',model:'google/gemini-nano-banana-2.1',prompt:'tree'} as const,options={budgetUsd:1,estimateUsd:.5,env,fetch:http};
 const result=await runMedia(request,dir,options);await runMedia(request,dir,options);assert.deepEqual(await readFile(result.path!),png);assert.equal(result.request.provider,'openrouter');assert.equal(calls,1);
}));
test('OpenRouter ElevenLabs speech uses raw MP3 endpoint and explicit voice',()=>scratch(async dir=>{
 const http=(async(url:any,init:any)=>{assert.equal(url,'https://openrouter.ai/api/v1/audio/speech');assert.deepEqual(JSON.parse(init.body),{model:'elevenlabs/eleven-multilingual-v2',input:'hello',voice:'voice-1',response_format:'mp3'});return new Response(mp3);}) as typeof fetch;
 const result=await runMedia({provider:'openrouter',kind:'voice',model:'elevenlabs/eleven-multilingual-v2',voiceId:'voice-1',prompt:'hello'},dir,{budgetUsd:1,estimateUsd:1,env,fetch:http});assert.deepEqual(await readFile(result.path!),mp3);
}));
test('OpenRouter Seedance resumes task and authenticates only canonical same-origin content endpoint',()=>scratch(async dir=>{
 let posts=0,polls=0,downloads=0;const http=(async(url:any,init:any)=>{
   assert.equal(init.headers.Authorization,'Bearer test-token');
   if(init.method==='POST'){posts++;assert.equal(url,'https://openrouter.ai/api/v1/videos');assert.deepEqual(JSON.parse(init.body),{model:'bytedance/seedance-2.5',prompt:'clouds',aspect_ratio:'16:9',resolution:'720p',duration:6,generate_audio:false});return Response.json({id:'job-1',polling_url:'https://malicious.example/steal',status:'pending'});}
   assert.equal(init.redirect,'error');
   if(String(url).endsWith('/content?index=0')){downloads++;assert.equal(url,'https://openrouter.ai/api/v1/videos/job-1/content?index=0');return new Response(mp4);}
   assert.equal(url,'https://openrouter.ai/api/v1/videos/job-1');polls++;return Response.json({status:polls===1?'in_progress':'completed',unsigned_urls:['https://malicious.example/steal']});
 }) as typeof fetch;const options={budgetUsd:2,estimateUsd:1,env,fetch:http};
 await assert.rejects(runMedia(video,dir,options),/in_progress/);const result=await runMedia(video,dir,options);assert.equal(posts,1);assert.equal(downloads,1);assert.equal(result.taskId,'job-1');assert.deepEqual(await readFile(result.path!),mp4);
}));
test('OpenRouter terminal expired jobs cannot resubmit after provider switch',()=>scratch(async dir=>{
 let calls=0;const http=(async(_url:any,init:any)=>{calls++;return Response.json(init.method==='POST'?{id:'expired-job'}:{status:'expired'});}) as typeof fetch,options={budgetUsd:3,estimateUsd:1,env,fetch:http};
 await assert.rejects(runMedia(video,dir,options),/terminal: expired/);
 await assert.rejects(runMedia({...video,provider:'runway',model:'seedance2_5'},dir,options),/terminal/);assert.equal(calls,2);
}));
test('pending route remains pinned if provider/model env selections change',()=>scratch(async dir=>{
 let posts=0;const http=(async(url:any,init:any)=>{assert.ok(String(url).startsWith('https://openrouter.ai/'));if(init.method==='POST'){posts++;return Response.json({id:'existing-job'});}return Response.json({status:'pending'});}) as typeof fetch,options={budgetUsd:3,estimateUsd:1,env,fetch:http};
 await assert.rejects(runMedia(video,dir,options),/pending/);await assert.rejects(runMedia({...video,provider:'runway',model:'seedance2_5'},dir,options),/pending/);assert.equal(posts,1);
}));
test('ambiguous OpenRouter requests never retry through another provider and zero budget avoids POST',()=>scratch(async dir=>{
 let calls=0;const http=(async()=>{calls++;throw new Error('connection lost');}) as typeof fetch,options={budgetUsd:2,estimateUsd:1,env,fetch:http};
 await assert.rejects(runMedia(video,dir,{...options,budgetUsd:0}),/budget exceeded/);assert.equal(calls,0);
 await assert.rejects(runMedia(video,dir,options),/connection lost/);await assert.rejects(runMedia({...video,provider:'runway',model:'seedance2_5'},dir,options),/ambiguous submission/);assert.equal(calls,1);
}));
test('OpenRouter malformed image and voice responses retain ambiguous receipts',()=>scratch(async dir=>{
 const http=(async()=>Response.json({data:[{b64_json:'invalid!'}]})) as typeof fetch;
 const image={provider:'openrouter',kind:'image',model:'test',prompt:'tree'} as const,options={budgetUsd:2,estimateUsd:1,env,fetch:http};await assert.rejects(runMedia(image,dir,options),/Invalid provider image base64/);await assert.rejects(runMedia(image,dir,options),/ambiguous/);
 const voice={provider:'openrouter',kind:'voice',model:'test',prompt:'hello',voiceId:'voice'} as const;await assert.rejects(runMedia(voice,dir,{...options,fetch:(async()=>new Response('<html>bad</html>')) as typeof fetch}),/Invalid voice/);
}));
test('OpenRouter does not accept unsupported music or forced alignment routes',()=>scratch(async dir=>{
 let calls=0;const options={budgetUsd:2,estimateUsd:1,env,fetch:(async()=>{calls++;return Response.json({});}) as typeof fetch};
 await assert.rejects(runMedia({provider:'openrouter',kind:'music',model:'test',prompt:'music',durationSeconds:6},dir,options),/Unsupported provider/);assert.equal(calls,0);
}));
test('asset generation routes image/voice via OpenRouter while keeping alignment/music direct',()=>scratch(async dir=>{
 const names=['VIDEO_STUDIO_AI_PROVIDER','OPENROUTER_API_KEY','OPENROUTER_VOICE_ID','VIDEO_STUDIO_IMAGE_MAX_COST_USD','VIDEO_STUDIO_VOICE_MAX_COST_USD','VIDEO_STUDIO_ALIGNMENT_MAX_COST_USD','VIDEO_STUDIO_MUSIC_MAX_COST_USD','ELEVENLABS_API_KEY'];
 const previous=Object.fromEntries(names.map(k=>[k,process.env[k]])),originalFetch=globalThis.fetch;const urls:string[]=[];
 try{
   for(const name of names)process.env[name]=name==='VIDEO_STUDIO_AI_PROVIDER'?'openrouter':name.endsWith('_MAX_COST_USD')?'1':'test';
   globalThis.fetch=(async(url:any)=>{urls.push(String(url));if(String(url).endsWith('/images'))return Response.json({data:[{b64_json:png.toString('base64')}]});if(String(url).includes('/forced-alignment'))return Response.json({words:[{text:'hello',start:0,end:1}]});return new Response(mp3);}) as typeof fetch;
   const result=await generateAssets({maxProductionSpendUsd:5},{scenes:[{id:'one',kind:'image',durationSeconds:6,narration:'hello',visualDescription:'tree'}]},dir);
   assert.equal(result.status,'complete');assert.equal(result.assets.find(a=>a.id==='one')?.provider,'openrouter');assert.equal(result.assets.find(a=>a.id==='narration')?.model,'elevenlabs/eleven-multilingual-v2');assert.ok(urls.includes('https://api.elevenlabs.io/v1/forced-alignment'));assert.ok(urls.some(u=>u.startsWith('https://api.elevenlabs.io/v1/music')));
 }finally{globalThis.fetch=originalFetch;for(const name of names){if(previous[name]===undefined)delete process.env[name];else process.env[name]=previous[name];}}
}));
test('completed accepted media is reused after provider/model selection switch',()=>scratch(async dir=>{
 let calls=0;const http=(async()=>{calls++;return Response.json({data:[{b64_json:png.toString('base64')}]});}) as typeof fetch;
 const request={provider:'openrouter',kind:'image',model:'google/gemini-nano-banana-2.1',prompt:'tree'} as const;
 const options={budgetUsd:1,estimateUsd:1,env,fetch:http};const first=await runMedia(request,dir,options);
 const reused=await runMedia({...request,provider:'google',model:'gemini-nano-banana-2.1'},dir,{...options,env:{},budgetUsd:0});assert.equal(calls,1);assert.equal(reused.path,first.path);assert.equal(reused.request.provider,'openrouter');
}));
test('fractional video duration is rejected before reservation or HTTP submission',()=>scratch(async dir=>{
 let calls=0;await assert.rejects(runMedia({...video,durationSeconds:6.5},dir,{budgetUsd:2,estimateUsd:1,env,fetch:(async()=>{calls++;return Response.json({id:'bad'});}) as typeof fetch}),/integer between 4 and 30/);assert.equal(calls,0);
 await assert.rejects(readFile(join(dir,'media-ledger.json')),{code:'ENOENT'});
}));
test('image MIME omitted by OpenRouter is inferred for supported JPEG/WebP raster bytes',()=>scratch(async dir=>{
 const jpeg=Buffer.from([255,216,255,224]),webp=Buffer.from('RIFF1234WEBPtest');
 for(const [name,bytes] of [['jpeg',jpeg],['webp',webp]] as const){
   const result=await runMedia({provider:'openrouter',kind:'image',model:'test',prompt:name},dir,{budgetUsd:2,estimateUsd:1,env,fetch:(async()=>Response.json({data:[{b64_json:bytes.toString('base64')}]})) as typeof fetch});
   assert.ok(result.path!.endsWith(name==='jpeg'?'.jpg':'.webp'));assert.deepEqual(await readFile(result.path!),bytes);
 }
}));
test('Grok Lite draft submits480p and records resolution in its receipt',()=>scratch(async dir=>{
 let submitted:any;const request={...video,model:'x-ai/grok-imagine-video-1.5-lite',resolution:'480p'} as const;
 const options={budgetUsd:1,estimateUsd:.2,env,fetch:(async(_url:any,init:any)=>{if(init.method==='POST'){submitted=JSON.parse(init.body);return Response.json({id:'draft'});}return Response.json({status:'pending'});}) as typeof fetch};
 await assert.rejects(runMedia(request,dir,options),/pending/);assert.equal(submitted.resolution,'480p');assert.equal(submitted.model,'x-ai/grok-imagine-video-1.5-lite');const ledger=JSON.parse(await readFile(join(dir,'media-ledger.json'),'utf8'));assert.equal(Object.values<any>(ledger)[0].request.resolution,'480p');
}));
test('Grok Lite rejects duration above15seconds before submission or reservation',()=>scratch(async dir=>{
 let calls=0;await assert.rejects(runMedia({...video,model:'x-ai/grok-imagine-video-1.5-lite',durationSeconds:16,resolution:'480p'},dir,{budgetUsd:1,estimateUsd:.2,env,fetch:(async()=>{calls++;return Response.json({});}) as typeof fetch}),/4 and 15/);assert.equal(calls,0);await assert.rejects(readFile(join(dir,'media-ledger.json')),{code:'ENOENT'});
}));
test('legacy video receipt without resolution is reused after cheaper draft settings change',()=>scratch(async dir=>{
 const {createHash}=await import('node:crypto'),{writeFile}=await import('node:fs/promises');const key=createHash('sha256').update(JSON.stringify(video)).digest('hex');await writeFile(join(dir,'media-ledger.json'),JSON.stringify({[key]:{request:video,status:'pending',taskId:'legacy',reservedUsd:1}}));let posts=0;
 await assert.rejects(runMedia({...video,model:'x-ai/grok-imagine-video-1.5-lite',resolution:'480p'},dir,{budgetUsd:1,estimateUsd:.2,env,fetch:(async(url:any,init:any)=>{if(init.method==='POST')posts++;assert.ok(String(url).endsWith('/legacy'));return Response.json({status:'pending'});}) as typeof fetch}),/pending/);assert.equal(posts,0);
}));
