import test from 'node:test';
import assert from 'node:assert/strict';
import {isPrivateAddress,validatePublicUrl,researchWebsite} from '../agent/lib/research.js';
test('rejects private IPv4 and IPv6 targets and credential URLs',async()=>{
 for(const ip of ['127.0.0.1','10.1.2.3','172.31.0.2','192.168.1.1','169.254.169.254','::1','fc00::1','::ffff:127.0.0.1']) assert.equal(isPrivateAddress(ip),true,ip);
 for(const url of ['http://localhost','http://127.0.0.1','http://[::1]','file:///etc/passwd','https://user:pass@example.com','https://example.com:3000'])await assert.rejects(validatePublicUrl(url));
});
test('rejects DNS names that resolve to private addresses',async()=>{
 const resolver:any=async()=>[{address:'10.0.0.2',family:4}]; await assert.rejects(validatePublicUrl('https://public-looking.example',resolver));
 const publicResolver:any=async()=>[{address:'192.0.2.10',family:4}];assert.equal((await validatePublicUrl('https://example.com/#x',publicResolver)).toString(),'https://example.com/');
});
test('offline dossier never claims live website observations',async()=>{
 const result=await researchWebsite({productUrl:'https://example.com',mode:'offline'},'/tmp/video-studio-research-test');assert.equal(result.fixture,true);assert.equal(result.mode,'offline');assert.match(result.sources[0].text,/OFFLINE FIXTURE/);assert.ok(result.product.unknowns.length);assert.equal(result.sources[0].screenshotPath,undefined);
});
test('claim collection preserves source IDs and uncertainty',async()=>{
 const {collectClaims}=await import('../agent/lib/research.js');
 const claims=collectClaims({product:{summary:{text:'Site says faster workflows',sourceIds:['source-1'],confidence:'inferred'}}});
 assert.equal(claims.length,1);assert.equal(claims[0].id,'claim-1');assert.equal(claims[0].status,'inferred');assert.deepEqual(claims[0].sourceIds,['source-1']);
});
test('Browserless endpoint rejects insecure transport and does not require token output',async()=>{
 const {browserlessEndpoint}=await import('../agent/lib/research.js');
 assert.throws(()=>browserlessEndpoint({BROWSERLESS_WS_ENDPOINT:'ws://example.com?token=test'}),/secure wss/);
 assert.throws(()=>browserlessEndpoint({BROWSERLESS_WS_ENDPOINT:'wss://example.com'}),/TOKEN/);
 assert.equal(browserlessEndpoint({BROWSERLESS_TOKEN:'test-value'}).hostname,'production-sfo.browserless.io');
});
test('analysis requires valid sources for observed and inferred claims',async()=>{
 const {validateResearchClaims}=await import('../agent/lib/research.js');
 const analysis=(confidence:string,sourceIds:string[])=>({summary:{text:'Claim',confidence,sourceIds}});
 assert.throws(()=>validateResearchClaims(analysis('observed',[]),[{id:'s1'}]),/lacks source/);
 assert.throws(()=>validateResearchClaims(analysis('inferred',['missing']),[{id:'s1'}]),/unknown source/);
 assert.doesNotThrow(()=>validateResearchClaims(analysis('unknown',[]),[{id:'s1'}]));
 assert.doesNotThrow(()=>validateResearchClaims(analysis('observed',['s1']),[{id:'s1'}]));
});
