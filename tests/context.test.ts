import {test} from 'node:test';
import assert from 'node:assert/strict';
import {artifactSummary,boundedModelText,compactResearch,compactSources,ContextLimitError,modelOutputLimit} from '../agent/lib/context.js';
test('bounded model text rejects oversize payload before provider submission',()=>{
 let submitted=false;
 assert.throws(()=>{boundedModelText({contextPolicy:{maxPromptCharacters:2000}},{text:'x'.repeat(3000)});submitted=true;},ContextLimitError);
 assert.equal(submitted,false);assert.equal(modelOutputLimit({}),4096);
});
test('compact research keeps canonical facts and references while omitting duplicate raw evidence',()=>{
 const observation={text:'Fact',sourceIds:['source-1'],confidence:'observed'};
 const research={mode:'live',fixture:false,product:{summary:observation},claims:[{id:'claim-1',field:'product.summary',text:'Fact',status:'observed',sourceIds:['source-1']}],sources:[{id:'source-1',text:'x'.repeat(10000),screenshotPath:'/tmp/source.png',brandTokens:Array(150).fill({fontFamily:'Inter'})}]};
 const compact=compactResearch(research);
 assert.deepEqual(compact.product.summary,{claimId:'claim-1'});assert.deepEqual(compact.claims,research.claims);
 assert.equal(compact.sources[0]!.text.length,1200);assert.equal(compact.sources[0]!.screenshotPath,'/tmp/source.png');
 assert.equal('brandTokens' in compact.sources[0]!,false);assert.equal(compact.sources[0]!.excerptTruncated,true);
 const capture=compactSources(research.sources);assert.equal((capture[0]!.brandTokens as any[]).length,1);
});
test('handoff summary stays bounded for huge artifacts and exposes blocking owners',()=>{
 const value={status:'blocked',assets:Array(500).fill({}),unknowns:Array(100).fill('x'.repeat(10000)),gate:{passed:false,defects:[{code:'missing',owner:'assets',message:'Missing voice'}]}};
 const summary=artifactSummary('assets',value);assert.ok(JSON.stringify(summary).length<=2000);
 assert.equal(summary.status,'blocked');assert.equal(summary.gate.defects[0].owner,'assets');
 assert.ok(!JSON.stringify(summary).includes('x'.repeat(201)));
});
