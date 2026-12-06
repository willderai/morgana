import test from 'node:test';
import assert from 'node:assert/strict';
import {checkOpenRouter} from '../agent/lib/openrouter-check.js';
const catalog=[{id:'google/gemini-3.8-flash',architecture:{output_modalities:['text']}},{id:'google/gemini-3.1-pro-preview',architecture:{output_modalities:['text']}},{id:'google/gemini-nano-banana-2.1'},{id:'bytedance/seedance-2.5'},{id:'elevenlabs/eleven-multilingual-v2'}];
test('metadata probe authenticates with GET only and excludes returned account details',async()=>{
 const calls:string[]=[];
 const fetcher=(async(url:any,init:any)=>{calls.push(String(url));assert.equal(init.method,'GET');assert.equal(init.headers.Authorization,'Bearer private-key');assert.equal(init.redirect,'error');return new Response(JSON.stringify({data:String(url).endsWith('/auth/key')?{label:'private-label',limit:100}:catalog}));}) as typeof fetch;
 const result=await checkOpenRouter({env:{OPENROUTER_API_KEY:'private-key'},fetch:fetcher});
 assert.equal(result.ready,true);assert.equal(result.paidRequestsSubmitted,0);assert.equal(calls.length,5);
 assert.ok(!JSON.stringify(result).includes('private-'));assert.equal(result.voiceIdConfigured,false);
});
test('anonymous probe does not claim authenticated readiness or request key endpoint',async()=>{
 const fetcher=(async(url:any,init:any)=>{assert.ok(!String(url).endsWith('/auth/key'));assert.deepEqual(init.headers,{});return new Response(JSON.stringify({data:catalog}));}) as typeof fetch;
 const result=await checkOpenRouter({env:{},fetch:fetcher});assert.equal(result.authentication.status,'missing-key');assert.equal(result.ready,false);assert.ok(result.models.every(m=>m.available));
});
test('failed catalogs, absent models and rejected key are reported without response or error contents',async()=>{
 const fetcher=(async(url:any)=>{
  if(String(url).endsWith('/auth/key'))return new Response('private-error',{status:401});
  if(String(url).includes('/videos/models'))throw new Error('private-network-error');
  return new Response(JSON.stringify({data:[]}));
 }) as typeof fetch;
 const result=await checkOpenRouter({env:{OPENROUTER_API_KEY:'private-key'},fetch:fetcher});
 assert.equal(result.authentication.status,'rejected');assert.equal(result.models.find(m=>m.role==='video')?.available,null);assert.equal(result.models.find(m=>m.role==='image')?.available,false);assert.equal(result.ready,false);assert.ok(!JSON.stringify(result).includes('private-'));
});
