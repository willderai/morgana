import {researchWebsite} from '../agent/lib/research.js';
import {writeStoryboard} from '../agent/lib/script.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile, writeFile, rm, readdir } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { createProject, readArtifact, writeArtifact, withProjectLock } from '../agent/lib/store.js';
import { resumePipeline, runStage, type PipelineServices } from '../agent/lib/pipeline.js';
const brief={productUrl:'https://example.com',goal:'Test mocked stage control',durationSeconds:6,variants:[{width:640,height:360}],mode:'offline'};
async function project(work:(p:Awaited<ReturnType<typeof createProject>>)=>Promise<void>) {
 const p=await createProject(brief);try{await work(p);}finally{await rm(p.projectDir,{recursive:true,force:true});}
}
function mockServices(calls:string[]):Partial<PipelineServices> {
 return {
  research:async(b,dir)=>{calls.push('research');return researchWebsite(b,dir,{offline:true});},
  script:async(b,r)=>{calls.push('script');return {...await writeStoryboard(b,r),revision:1};},
  assets:async(_b,_s,dir)=>{calls.push('assets');const file=path.join(dir,'mock-narration.wav');const bytes=Buffer.from('mock audio bytes, not decoded audio');await writeFile(file,bytes);return {status:'complete',assets:[{id:'narration',sceneId:'all',kind:'audio',path:file,source:'offline-fixture',sha256:createHash('sha256').update(bytes).digest('hex')}],narrationPath:file,alignment:{words:[{text:'Mock',start:0,end:1}],source:'offline-fixture'}};},
  editing:async(b,_s,_a,dir)=>{calls.push('editing');const file=path.join(dir,'mock-export.mp4');const bytes=Buffer.from('mock bytes, not rendered video');await writeFile(file,bytes);return {qa:{passed:true,defects:[],checks:[{name:'Mock test only',passed:true}]},exports:[{path:file,width:b.variants[0]!.width,height:b.variants[0]!.height,durationSeconds:b.durationSeconds,sha256:createHash('sha256').update(bytes).digest('hex')}]};},
  review:async()=>{calls.push('review');return {passed:true,mode:'fixture',defects:[],limitations:['Mock test, not media review']};},
 };
}
test('resume skips completed stages and does not invoke providers again',()=>project(async p=>{
 const calls:string[]=[];const services=mockServices(calls);
 assert.equal((await resumePipeline(p.projectId,services)).status,'fixture-complete');
 assert.deepEqual(calls,['research','script','assets','editing','review']);calls.length=0;
 const resumed=await resumePipeline(p.projectId,services);
 assert.deepEqual(calls,[]);assert.equal(resumed.skipped.length,5);
}));
test('changing a storyboard invalidates later outputs and retains previous revision',()=>project(async p=>{
 const calls:string[]=[];const services=mockServices(calls);await resumePipeline(p.projectId,services);calls.length=0;
 await writeArtifact(p.projectId,'storyboard',{...await readArtifact<any>(p.projectId,'storyboard'),revision:2});
 await assert.rejects(readArtifact(p.projectId,'editing'),{code:'ENOENT'});
 assert.equal((await readArtifact<any>(p.projectId,'status')).status,'invalidated');
 const history=await readdir(path.join(p.projectDir,'history'));assert.ok(history.filter(x=>x.startsWith('storyboard-')).length>=2);
 await resumePipeline(p.projectId,services);assert.deepEqual(calls,['assets','editing','review']);
}));
test('blocked asset jobs stop the pipeline and resume without rewriting research/script',()=>project(async p=>{
 const calls:string[]=[];let polls=0;const base=mockServices(calls);const services={...base,assets:async(b:any,s:any,dir:string)=>{if(++polls===1){calls.push('assets');return {status:'blocked',unknowns:['pending task'],assets:[]};}return base.assets!(b,s,dir,{offline:true});}};
 assert.equal((await resumePipeline(p.projectId,services)).status,'blocked');assert.deepEqual(calls,['research','script','assets']);calls.length=0;
 assert.equal((await resumePipeline(p.projectId,services)).status,'fixture-complete');assert.deepEqual(calls,['assets','editing','review']);
}));
test('failed explicit rerun cannot leave an old export marked current',()=>project(async p=>{
 const calls:string[]=[];const services=mockServices(calls);await resumePipeline(p.projectId,services);
 await assert.rejects(runStage(p.projectId,'editing',{...services,editing:async()=>{throw new Error('render failed');}}),/render failed/);
 await assert.rejects(readArtifact(p.projectId,'editing'),{code:'ENOENT'});
 assert.equal((await readArtifact<any>(p.projectId,'status')).status,'failed');
 calls.length=0;await resumePipeline(p.projectId,services);assert.deepEqual(calls,['editing','review']);
}));
test('tampered export is rendered again and its review is rerun',()=>project(async p=>{
 const calls:string[]=[];const services=mockServices(calls);await resumePipeline(p.projectId,services);calls.length=0;
 await writeFile(path.join(p.projectDir,'mock-export.mp4'),'corrupted');await resumePipeline(p.projectId,services);
 assert.deepEqual(calls,['editing','review']);
}));
test('artifact tampering fails before any stage is executed',()=>project(async p=>{
 const calls:string[]=[];const services=mockServices(calls);await resumePipeline(p.projectId,services);calls.length=0;
 await writeFile(path.join(p.projectDir,'storyboard.json'),'{}');
 await assert.rejects(resumePipeline(p.projectId,services),/modified outside/);assert.deepEqual(calls,[]);
}));
test('concurrent project changes are blocked while a stage holds its lock',()=>project(async p=>{
 let release!:()=>void;let entered!:()=>void;const entry=new Promise<void>(r=>entered=r),gate=new Promise<void>(r=>release=r);
 const running=withProjectLock(p.projectId,async()=>{entered();await gate;});await entry;
 try {await assert.rejects(runStage(p.projectId,'research',mockServices([])),/Project is busy/);}finally{release();await running;}
}));
test('live capability failure stops before stage calls and preserves a resumable project',async()=>{
 const p=await createProject({...brief,mode:'live'},{allowHumanOnlyFields:true});const calls:string[]=[];
 try{
  const result=await resumePipeline(p.projectId,{...mockServices(calls),capabilities:async()=>({researchReady:false,scriptReady:false} as any)});
  assert.equal(result.status,'blocked');assert.equal(result.projectId,p.projectId);assert.deepEqual(calls,[]);
 }finally{await rm(p.projectDir,{recursive:true,force:true});}
});
test('invalid brief revision leaves completed artifacts intact',()=>project(async p=>{
 const {reviseProjectBrief}=await import('../agent/lib/store.js');const calls:string[]=[];await resumePipeline(p.projectId,mockServices(calls));
 await assert.rejects(reviseProjectBrief(p.projectId,{...p.brief,maxProductionSpendUsd:-1}));
 assert.equal((await readArtifact<any>(p.projectId,'status')).status,'fixture-complete');
 assert.ok(await readArtifact(p.projectId,'editing'));
}));
test('agent path cannot raise maxProductionSpendUsd; the human path can',()=>project(async p=>{
 const {reviseProjectBrief}=await import('../agent/lib/store.js');
 const raised={...p.brief,maxProductionSpendUsd:p.brief.maxProductionSpendUsd+5};
 await assert.rejects(reviseProjectBrief(p.projectId,raised),/only be raised by a person/);
 assert.equal((await readArtifact<any>(p.projectId,'brief')).maxProductionSpendUsd,p.brief.maxProductionSpendUsd);
 await reviseProjectBrief(p.projectId,{...p.brief,goal:'Same budget'});
 await reviseProjectBrief(p.projectId,raised,{allowHumanOnlyFields:true});
 assert.equal((await readArtifact<any>(p.projectId,'brief')).maxProductionSpendUsd,raised.maxProductionSpendUsd);
 await reviseProjectBrief(p.projectId,p.brief);
}));
test('explicit validated brief update repairs an accidentally edited brief',()=>project(async p=>{
 const {reviseProjectBrief}=await import('../agent/lib/store.js');
 await writeFile(path.join(p.projectDir,'brief.json'),'{}');
 await assert.rejects(readArtifact(p.projectId,'brief'),/modified outside/);
 await reviseProjectBrief(p.projectId,p.brief);
 assert.deepEqual(await readArtifact(p.projectId,'brief'),p.brief);
 const calls:string[]=[];assert.equal((await resumePipeline(p.projectId,mockServices(calls))).status,'fixture-complete');assert.equal(calls.length,5);
}));
test('missing integrity metadata cannot turn tampered stage data into reusable output',()=>project(async p=>{
 const calls:string[]=[];const services=mockServices(calls);await resumePipeline(p.projectId,services);calls.length=0;
 await rm(path.join(p.projectDir,'storyboard.json.meta'));
 await writeFile(path.join(p.projectDir,'storyboard.json'),'{"scenes":[],"revision":"tampered"}');
 await assert.rejects(resumePipeline(p.projectId,services),/no integrity metadata/);assert.deepEqual(calls,[]);
}));
test('metadata cannot inject cyclic or missing dependency checks',()=>project(async p=>{
 const file=path.join(p.projectDir,'brief.json.meta');const original=JSON.parse(await readFile(file,'utf8'));
 await writeFile(file,JSON.stringify({...original,inputs:{brief:original.sha256}}));
 await assert.rejects(readArtifact(p.projectId,'brief'),/invalid integrity metadata/);
}));
test('accepted asset corruption stops resume without invoking another provider',()=>project(async p=>{
 const calls:string[]=[];const file=path.join(p.projectDir,'accepted.svg');const bytes=Buffer.from('<svg/>');await writeFile(file,bytes);
 const base=mockServices(calls);const services={...base,script:async(b:any,r:any)=>{const board:any=await base.script!(b,r,{offline:true});for(const scene of board.scenes)scene.narration='';return board;},assets:async()=>{calls.push('assets');return {status:'complete',assets:[{id:'accepted',sceneId:'scene-1',kind:'image',source:'offline-fixture',path:file,sha256:createHash('sha256').update(bytes).digest('hex')}]};}};
 await resumePipeline(p.projectId,services);calls.length=0;await writeFile(file,'<svg>changed</svg>');
 await assert.rejects(resumePipeline(p.projectId,services),/Accepted asset accepted failed/);assert.deepEqual(calls,[]);
}));
test('quality gate prevents an asserted complete manifest from reaching editing',()=>project(async p=>{
 const calls:string[]=[];const result=await resumePipeline(p.projectId,{...mockServices(calls),assets:async()=>{calls.push('assets');return {status:'complete',assets:[]};}});
 assert.equal(result.status,'blocked');assert.deepEqual(calls,['research','script','assets']);
 const manifest:any=await readArtifact(p.projectId,'assets');assert.equal(manifest.gate.passed,false);assert.equal(manifest.status,'blocked');
 assert.equal((await readArtifact<any>(p.projectId,'status')).status,'blocked');
}));
test('loop cap blocks before work and preserves the last accepted artifact',()=>project(async p=>{
 const {reviseProjectBrief}=await import('../agent/lib/store.js');await reviseProjectBrief(p.projectId,{...p.brief,loopPolicy:{maxStageAttempts:{research:1}}});
 const calls:string[]=[];const services=mockServices(calls);await runStage(p.projectId,'research',services);
 const previous=await readArtifact(p.projectId,'research');const denied=await runStage(p.projectId,'research',services);
 assert.equal(denied.status,'blocked');assert.equal((denied as any).code,'LOOP_LIMIT');assert.deepEqual(calls,['research']);assert.deepEqual(await readArtifact(p.projectId,'research'),previous);
}));
test('required cloud checkpoints stop before production and resume committed stages after storage recovery',()=>project(async p=>{
 const previous=process.env.VIDEO_STUDIO_CLOUD_CHECKPOINTS;process.env.VIDEO_STUDIO_CLOUD_CHECKPOINTS='1';
 try {
  const calls:string[]=[];let snapshots=0,failAt=1;
  const services={...mockServices(calls),cloud:async()=>{snapshots++;if(snapshots===failAt)throw new Error('Mock storage unavailable');return {manifestKey:'mock-immutable-manifest'};}};
  assert.equal((await resumePipeline(p.projectId,services)).status,'blocked');assert.deepEqual(calls,[]);
  failAt=5;const stopped=await resumePipeline(p.projectId,services);assert.equal(stopped.status,'blocked');assert.deepEqual(calls,['research','script','assets']);
  assert.equal((await readArtifact<any>(p.projectId,'assets')).gate.passed,true);calls.length=0;failAt=-1;
  const recovered=await resumePipeline(p.projectId,services);assert.equal(recovered.status,'fixture-complete');assert.deepEqual(calls,['editing','review']);
  const control=JSON.parse(await readFile(path.join(p.projectDir,'loop-control.json'),'utf8'));assert.equal(control.totalInvocations,5);
 }finally{if(previous===undefined)delete process.env.VIDEO_STUDIO_CLOUD_CHECKPOINTS;else process.env.VIDEO_STUDIO_CLOUD_CHECKPOINTS=previous;}
}));
