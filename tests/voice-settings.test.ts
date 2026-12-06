import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {runMedia,type VoiceSettings} from '../agent/lib/providers/media.js';
async function scratch(work:(dir:string)=>Promise<void>){const dir=await mkdtemp(join(tmpdir(),'crew-voice-settings-'));try{await work(dir);}finally{await rm(dir,{recursive:true,force:true});}}
const voice={provider:'elevenlabs',kind:'voice',model:'eleven_multilingual_v2',voiceId:'test-voice',prompt:'Build what comes next.'} as const;
const settings={stability:.35,similarity_boost:.75,style:.15,use_speaker_boost:true,speed:1.06};
const env={ELEVENLABS_API_KEY:'test'};
test('native ElevenLabs voice settings are sent and explicit delivery revision reserves a new take',()=>scratch(async dir=>{
 const bodies:any[]=[];const http=(async(_url:any,init:any)=>{bodies.push(JSON.parse(init.body));return new Response('ID3voice');}) as typeof fetch;
 const options={budgetUsd:3,estimateUsd:1,env,fetch:http};const plain=await runMedia(voice,dir,options);const revised=await runMedia({...voice,voiceSettings:settings},dir,options);
 assert.notEqual(plain.path,revised.path);assert.deepEqual(bodies[1].voice_settings,settings);assert.equal(bodies.length,2);
 const reorder={speed:1.06,use_speaker_boost:true,style:.15,similarity_boost:.75,stability:.35};const cached=await runMedia({...voice,voiceSettings:reorder,model:'different-model'},dir,{...options,budgetUsd:0,env:{}});assert.equal(cached.path,revised.path);assert.equal(bodies.length,2);
}));
test('invalid voice settings and non-native route settings reject before reservation or POST',()=>scratch(async dir=>{
 let calls=0;const options={budgetUsd:3,estimateUsd:1,env,fetch:(async()=>{calls++;return new Response('ID3voice');}) as typeof fetch};
 for(const invalid of [{stability:-.1},{similarity_boost:1.1},{style:NaN},{speed:.69},{speed:1.21},{speed:Infinity},{use_speaker_boost:'yes'},{unsupported:1}])await assert.rejects(runMedia({...voice,voiceSettings:invalid as VoiceSettings},dir,options),/voice setting|must be boolean/);
 await assert.rejects(runMedia({...voice,provider:'openrouter',model:'elevenlabs/eleven-multilingual-v2',voiceSettings:settings},dir,options),/direct ElevenLabs/);
 await assert.rejects(runMedia({...voice,kind:'music',voiceSettings:settings,durationSeconds:30},dir,options),/direct ElevenLabs/);
 assert.equal(calls,0);await assert.rejects(readFile(join(dir,'media-ledger.json')),{code:'ENOENT'});
}));
test('default voice requests still reuse accepted take after model/provider selection change',()=>scratch(async dir=>{
 let calls=0;const options={budgetUsd:1,estimateUsd:1,env,fetch:(async()=>{calls++;return new Response('ID3voice');}) as typeof fetch};const original=await runMedia(voice,dir,options);const cached=await runMedia({...voice,provider:'openrouter',model:'elevenlabs/eleven-multilingual-v2'},dir,{...options,budgetUsd:0,env:{}});assert.equal(cached.path,original.path);assert.equal(calls,1);
}));
