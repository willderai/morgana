import {test} from 'node:test';
import assert from 'node:assert/strict';
import {rm,access} from 'node:fs/promises';
import path from 'node:path';
import {createProject,readArtifact,writeArtifact} from '../agent/lib/store.js';
import {runStage,resumePipeline} from '../agent/lib/pipeline.js';
import {requiresTwelveLabs,assertReviewerReady} from '../agent/lib/reviewer-policy.js';
import {describeConfiguration} from '../agent/lib/doctor.js';
import {researchWebsite} from '../agent/lib/research.js';

test('persisted required reviewer cannot silently fall back when environment routing changes',()=>{
  assert.equal(requiresTwelveLabs({mode:'live',reviewer:'twelvelabs'},{VIDEO_STUDIO_REVIEWER:'gemini'}),true);
  assert.throws(()=>assertReviewerReady({mode:'live',reviewer:'twelvelabs'},{}),/TWELVELABS_API_KEY/);
  assert.doesNotThrow(()=>assertReviewerReady({mode:'offline',reviewer:'twelvelabs'},{}));
  const configuration=describeConfiguration({VIDEO_STUDIO_REVIEWER:'twelvelabs',TWELVELABS_API_KEY:'do-not-print'});
  assert.equal(configuration.reviewerReady,true);
  assert.ok(!JSON.stringify(configuration).includes('do-not-print'));
});
test('enabling a required reviewer retains valid producer output without regenerating it',async()=>{
  const previous=process.env.TWELVELABS_API_KEY;process.env.TWELVELABS_API_KEY='mock-not-submitted';
  const p=await createProject({productUrl:'https://example.com',goal:'Review migration test',mode:'live',reviewer:'twelvelabs',durationSeconds:6,variants:[{width:640,height:360}]},{allowHumanOnlyFields:true});
  try {
    const fixture:any=await researchWebsite(p.brief,p.projectDir,{offline:true});
    const source=fixture.sources[0];
    const candidate={...fixture,mode:'live',fixture:false,claims:[{id:'test-claim',text:'Test-only observation',status:'observed',sourceIds:[source.id]}]};
    await writeArtifact(p.projectId,'research',candidate);
    let calls=0;
    const result=await resumePipeline(p.projectId,{capabilities:async()=>({researchReady:true,scriptReady:true} as any),research:async()=>{calls++;throw Error('Must not regenerate');}});
    assert.equal(result.status,'blocked');assert.equal((result as any).code,'REVIEW_REQUIRED');assert.equal(calls,0);
    assert.deepEqual(await readArtifact(p.projectId,'research'),candidate);
    await assert.rejects(access(path.join(p.projectDir,'loop-control.json')),{code:'ENOENT'});
  }finally{if(previous===undefined)delete process.env.TWELVELABS_API_KEY;else process.env.TWELVELABS_API_KEY=previous;await rm(p.projectDir,{recursive:true,force:true});}
});
test('required reviewer preflight stops direct stages and resume before billing or invalidation',async()=>{
  const previous=process.env.TWELVELABS_API_KEY;delete process.env.TWELVELABS_API_KEY;
  const p=await createProject({productUrl:'https://example.com',goal:'Preflight',mode:'live',reviewer:'twelvelabs',durationSeconds:6,variants:[{width:640,height:360}]},{allowHumanOnlyFields:true});
  let calls=0;
  try {
    const override={research:async()=>{calls++;throw new Error('Must not run');}};
    const direct=await runStage(p.projectId,'research',override);
    assert.equal(direct.status,'blocked');assert.equal((direct as any).code,'REVIEW_REQUIRED');
    assert.equal((await resumePipeline(p.projectId,override)).status,'blocked');
    assert.equal(calls,0);assert.equal((await readArtifact<any>(p.projectId,'brief')).reviewer,'twelvelabs');
    await assert.rejects(access(path.join(p.projectDir,'loop-control.json')),{code:'ENOENT'});
  }finally {if(previous===undefined)delete process.env.TWELVELABS_API_KEY;else process.env.TWELVELABS_API_KEY=previous;await rm(p.projectDir,{recursive:true,force:true});}
});
