import {test} from 'node:test';
import assert from 'node:assert/strict';
import {describeConfiguration} from '../agent/lib/doctor.js';
import {resolveRenderBrowser} from '../agent/lib/render-runtime.js';

test('plain Browserless endpoint is not treated as an authenticated connection',()=>{
 const config=describeConfiguration({AI_GATEWAY_API_KEY:'test',BROWSERLESS_WS_ENDPOINT:'wss://production-sfo.browserless.io'});
 assert.equal(config.researchReady,false);assert.ok(config.missing.research.includes('Browserless token and valid wss endpoint'));
});
test('signed endpoint config works without disclosing its token',()=>{
 const config=describeConfiguration({AI_GATEWAY_API_KEY:'secret-gateway',BROWSERLESS_WS_ENDPOINT:'wss://production-sfo.browserless.io?token=secret-token'});
 assert.equal(config.researchReady,true);const output=JSON.stringify(config);assert.ok(!output.includes('secret-token'));assert.ok(!output.includes('secret-gateway'));
});
test('unsafe endpoint, blank keys and missing voice id remain unready',()=>{
 const config=describeConfiguration({BROWSERLESS_WS_ENDPOINT:'https://example.com?token=test',AI_GATEWAY_API_KEY:'  ',ELEVENLABS_API_KEY:'test'});
 assert.equal(config.endpointValid,false);assert.equal(config.scriptReady,false);assert.equal(config.audioReady,false);assert.ok(config.missing.voice.includes('ELEVENLABS_VOICE_ID'));
});
test('doctor reports only positive finite media cost estimates',()=>{
 const config=describeConfiguration({VIDEO_STUDIO_IMAGE_MAX_COST_USD:'0.25',VIDEO_STUDIO_VIDEO_MAX_COST_USD:'Infinity',VIDEO_STUDIO_VOICE_MAX_COST_USD:'-1',VIDEO_STUDIO_MUSIC_MAX_COST_USD:''});
 assert.equal(config.estimates.image,true);assert.equal(config.estimates.video,false);assert.equal(config.estimates.voice,false);assert.equal(config.estimates.music,false);
});
test('browser selection prefers configured executable and fails visibly on invalid override',async()=>{
 assert.equal(await resolveRenderBrowser({REMOTION_BROWSER_EXECUTABLE:'/test/chrome'},'darwin',async()=>{}),'/test/chrome');
 await assert.rejects(resolveRenderBrowser({REMOTION_BROWSER_EXECUTABLE:'/missing'},'darwin',async()=>{throw new Error('missing');}),/executable browser/);
 assert.equal(await resolveRenderBrowser({},'darwin',async()=>{}),'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome');
 assert.equal(await resolveRenderBrowser({},'linux',async()=>{}),undefined);
});
test('cloud readiness reports configuration without echoing access credentials',()=>{
 const env={VIDEO_STUDIO_S3_ENDPOINT:'https://account.r2.cloudflarestorage.com',VIDEO_STUDIO_S3_BUCKET:'private-projects',VIDEO_STUDIO_S3_ACCESS_KEY_ID:'secret-access',VIDEO_STUDIO_S3_SECRET_ACCESS_KEY:'secret-cloud-key'};
 const configured=describeConfiguration(env);assert.equal(configured.cloudReady,true);assert.ok(!JSON.stringify(configured).includes('secret-'));
 assert.equal(describeConfiguration({...env,VIDEO_STUDIO_S3_SECRET_ACCESS_KEY:''}).cloudReady,false);
 assert.equal(describeConfiguration({...env,VIDEO_STUDIO_S3_ENDPOINT:'http://insecure.example'}).cloudReady,false);
});
test('OpenRouter selection uses only its key for models/images/video and still separates music/alignment',()=>{
 const config=describeConfiguration({VIDEO_STUDIO_AI_PROVIDER:'openrouter',OPENROUTER_API_KEY:'secret-router',BROWSERLESS_TOKEN:'secret-browser',OPENROUTER_VOICE_ID:'narrator'});
 assert.equal(config.researchReady,true);assert.equal(config.scriptReady,true);assert.equal(config.imageReady,true);assert.equal(config.videoReady,true);assert.equal(config.audioReady,true);
 assert.equal(config.musicReady,false);assert.equal(config.alignmentReady,false);assert.deepEqual(config.missing.alignment,['ELEVENLABS_API_KEY']);
 assert.ok(!JSON.stringify(config).includes('secret-router'));
 const missing=describeConfiguration({VIDEO_STUDIO_AI_PROVIDER:'openrouter',AI_GATEWAY_API_KEY:'gateway',GOOGLE_API_KEY:'google',RUNWAY_API_KEY:'runway',VERCEL_OIDC_TOKEN:'oidc'});
 assert.equal(missing.scriptReady,false);assert.equal(missing.imageReady,false);assert.equal(missing.videoReady,false);assert.ok(missing.missing.research.includes('OPENROUTER_API_KEY'));
});
test('invalid provider fails closed and Gateway OIDC readiness matches model configuration',()=>{
 assert.equal(describeConfiguration({VIDEO_STUDIO_AI_PROVIDER:'typo',AI_GATEWAY_API_KEY:'test'}).providerValid,false);
 assert.equal(describeConfiguration({VIDEO_STUDIO_AI_PROVIDER:'typo',AI_GATEWAY_API_KEY:'test'}).scriptReady,false);
 assert.equal(describeConfiguration({VERCEL_OIDC_TOKEN:'oidc',BROWSERLESS_TOKEN:'browser'}).researchReady,true);
});
