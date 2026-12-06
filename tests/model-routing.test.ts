import test from 'node:test';
import assert from 'node:assert/strict';
import {textProvider,textModelId,resolveTextModel,assertTextCredentials,defaultTextModels} from '../agent/lib/text-router.js';
test('Gateway default preserves every role model and explicit overrides',()=>{
 assert.equal(textProvider({}),'gateway');
 for(const role of ['research','script','assets','editing'] as const)assert.equal(textModelId(role,{}),defaultTextModels[role]);
 assert.equal(textModelId('research',{CREW_RESEARCH_MODEL:' custom/native-id '}),'custom/native-id');
 assert.equal(resolveTextModel('script',{AI_GATEWAY_API_KEY:'mock-only'}).modelId,defaultTextModels.script);
});
test('OpenRouter selects native provider without changing selected model IDs',()=>{
 for(const role of ['research','script','assets','editing'] as const){
 const model=resolveTextModel(role,{VIDEO_STUDIO_AI_PROVIDER:'openrouter',OPENROUTER_API_KEY:'mock-only'});
 assert.equal(model.modelId,defaultTextModels[role]);assert.match(model.provider,/openrouter/);
 }
 const overridden=resolveTextModel('script',{VIDEO_STUDIO_AI_PROVIDER:'openrouter',OPENROUTER_API_KEY:'mock-only',CREW_SCRIPT_MODEL:'google/custom-model'});assert.equal(overridden.modelId,'google/custom-model');
});
test('selected provider requires its own credentials and rejects unknown routes',()=>{
 assert.throws(()=>assertTextCredentials({VIDEO_STUDIO_AI_PROVIDER:'openrouter',AI_GATEWAY_API_KEY:'mock'}),/OPENROUTER_API_KEY/);
 assert.throws(()=>assertTextCredentials({VIDEO_STUDIO_AI_PROVIDER:'gateway',OPENROUTER_API_KEY:'mock'}),/AI_GATEWAY_API_KEY/);
 assert.doesNotThrow(()=>assertTextCredentials({VERCEL_OIDC_TOKEN:'mock'}));
 assert.throws(()=>textProvider({VIDEO_STUDIO_AI_PROVIDER:'other'}),/must be/);
});
test('official OpenRouter SDK forwards structured schema, output cap and provider usage',async()=>{
 const {generateText,Output}=await import('ai');const {z}=await import('zod');let calls=0;let body:any;
 const mockFetch:typeof fetch=async (_url,init)=>{
 calls++;body=JSON.parse(String(init?.body));
 return new Response(JSON.stringify({id:'mock-generation',object:'chat.completion',created:1,model:'google/mock-model',choices:[{index:0,message:{role:'assistant',content:'{"answer":"supported"}'},finish_reason:'stop'}],usage:{prompt_tokens:11,completion_tokens:5,total_tokens:16}}),{status:200,headers:{'content-type':'application/json'}});
 };
 const result=await generateText({model:resolveTextModel('research',{VIDEO_STUDIO_AI_PROVIDER:'openrouter',OPENROUTER_API_KEY:'mock-only',CREW_RESEARCH_MODEL:'google/mock-model'},{fetch:mockFetch}),output:Output.object({schema:z.object({answer:z.string()})}),prompt:'Return a supported answer',maxOutputTokens:64,maxRetries:0});
 assert.equal(calls,1);assert.equal(body.model,'google/mock-model');assert.equal(body.response_format.type,'json_schema');assert.ok(body.response_format.json_schema.schema.properties.answer);assert.equal(body.max_tokens,64);assert.deepEqual(result.output,{answer:'supported'});assert.equal(result.usage.inputTokens,11);assert.equal(result.usage.outputTokens,5);
});
test('OpenRouter transport failure is not retried when maxRetries is zero',async()=>{
 const {generateText}=await import('ai');let calls=0;
 const mockFetch:typeof fetch=async()=>{calls++;return new Response(JSON.stringify({error:{message:'Mock unavailable',code:503}}),{status:503,headers:{'content-type':'application/json'}});};
 await assert.rejects(generateText({model:resolveTextModel('research',{VIDEO_STUDIO_AI_PROVIDER:'openrouter',OPENROUTER_API_KEY:'mock-only'},{fetch:mockFetch}),prompt:'test',maxRetries:0}));assert.equal(calls,1);
});
