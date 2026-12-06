import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {briefSchema} from '../agent/lib/contracts.js';
import {generateAssets} from '../agent/lib/assets.js';
const settings={stability:.35,similarity_boost:.75,style:.15,use_speaker_boost:true,speed:1.06};
const base={productUrl:'https://example.com',goal:'Explain',variants:[{width:1280,height:720}]};
test('brief retains typed voice controls and rejects invalid bounds/types',()=>{
 assert.deepEqual(briefSchema.parse({...base,voiceSettings:settings}).voiceSettings,settings);
 for(const bad of [{speed:.69},{speed:1.21},{stability:-.1},{similarity_boost:1.1},{style:Infinity},{use_speaker_boost:'true'},{unknown:1}])assert.equal(briefSchema.safeParse({...base,voiceSettings:bad}).success,false);
 assert.equal(briefSchema.safeParse({...base,voiceSettings:{speed:.7,stability:0,similarity_boost:1,style:1}}).success,true);
});
test('explicit settings route normal asset stage to direct ElevenLabs without fallback',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'crew-voice-brief-'));
 const keys=['VIDEO_STUDIO_AI_PROVIDER','OPENROUTER_API_KEY','ELEVENLABS_API_KEY','ELEVENLABS_VOICE_ID','ELEVENLABS_VOICE_MODEL','VIDEO_STUDIO_VOICE_MAX_COST_USD','VIDEO_STUDIO_ALIGNMENT_MAX_COST_USD'];
 const previous=Object.fromEntries(keys.map(k=>[k,process.env[k]]));const oldFetch=globalThis.fetch;let calls=0;
 try{
 Object.assign(process.env,{VIDEO_STUDIO_AI_PROVIDER:'openrouter',OPENROUTER_API_KEY:'mock-router',ELEVENLABS_API_KEY:'mock-direct',ELEVENLABS_VOICE_ID:'direct-voice',ELEVENLABS_VOICE_MODEL:'eleven_multilingual_v2',VIDEO_STUDIO_VOICE_MAX_COST_USD:'.1',VIDEO_STUDIO_ALIGNMENT_MAX_COST_USD:'.05'});
 globalThis.fetch=(async(url,init)=>{calls++;assert.ok(String(url).startsWith('https://api.elevenlabs.io/'));if(String(url).includes('/text-to-speech/')){assert.ok(String(url).includes('/direct-voice'));assert.deepEqual(JSON.parse(String(init?.body)),{text:'Hello',model_id:'eleven_multilingual_v2',voice_settings:settings});return new Response(Buffer.from('ID3mock-audio'));}return Response.json({words:[{text:'Hello',start:0,end:1}]});}) as typeof fetch;
 const storyboard={scenes:[{id:'intro',kind:'motion',headline:'Hello',narration:'Hello',durationSeconds:3}]};
 const result=await generateAssets({music:false,maxProductionSpendUsd:1,voiceSettings:settings},storyboard,dir);
 assert.equal(result.status,'complete');assert.equal(calls,2);assert.equal(result.assets.find(a=>a.id==='narration')?.provider,'elevenlabs');
 delete process.env.ELEVENLABS_API_KEY;
 const blocked=await generateAssets({music:false,maxProductionSpendUsd:1,voiceSettings:settings},storyboard,join(dir,'missing'));
 assert.equal(blocked.status,'blocked');assert.equal(calls,2);assert.match(blocked.unknowns!.join(' '),/Missing elevenlabs API credential/);
 }finally{globalThis.fetch=oldFetch;for(const k of keys){if(previous[k]===undefined)delete process.env[k];else process.env[k]=previous[k];}await rm(dir,{recursive:true,force:true});}
});
