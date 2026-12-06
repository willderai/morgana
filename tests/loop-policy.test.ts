import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {reserveStageInvocation,LoopLimitError} from '../agent/lib/loop-policy.js';
import {createProject,getProjectDir,readArtifact,writeArtifact,withStageLock,reviseProjectBrief} from '../agent/lib/store.js';
const input={productUrl:'https://example.com',goal:'Test',variants:[{width:640,height:360}],mode:'offline'};
test('persistent per-stage and total reservations include failures',async()=>{
 const dir=await mkdtemp(path.join(tmpdir(),'crew-loop-'));try{
 await reserveStageInvocation(dir,'research',{},1000);await reserveStageInvocation(dir,'research',{},1001);
 await assert.rejects(reserveStageInvocation(dir,'research',{},1002),(e:any)=>e instanceof LoopLimitError&&e.reason==='stage');
 const saved=JSON.parse(await readFile(path.join(dir,'loop-control.json'),'utf8'));assert.equal(saved.attempts.research,2);
 await assert.rejects(reserveStageInvocation(dir,'script',{maxTotalInvocations:2},1003),(e:any)=>e.reason==='total');
 }finally{await rm(dir,{recursive:true,force:true});}
});
test('elapsed project window starts on first reservation',async()=>{
 const dir=await mkdtemp(path.join(tmpdir(),'crew-loop-'));try{
 await reserveStageInvocation(dir,'research',{},1000);
 await assert.rejects(reserveStageInvocation(dir,'script',{},1000+20*60_000),(e:any)=>e.reason==='elapsed');
 assert.equal(JSON.parse(await readFile(path.join(dir,'loop-control.json'),'utf8')).totalInvocations,1);
 }finally{await rm(dir,{recursive:true,force:true});}
});
test('denied stage retains outputs and brief revision cannot reset counters',async()=>{
 const project=await createProject(input);const id=project.projectId;let called=0;
 try{
 for(let i=0;i<2;i++)await withStageLock(id,'research',async()=>{called++;await writeArtifact(id,'research',{iteration:i});});
 await assert.rejects(withStageLock(id,'research',async()=>{called++;}),LoopLimitError);
 assert.equal(called,2);assert.deepEqual(await readArtifact(id,'research'),{iteration:1});
 assert.equal((await readArtifact<any>(id,'status')).status,'blocked');
 assert.equal((await readArtifact<any>(id,'status')).acceptedArtifactsRetained,true);
 await reviseProjectBrief(id,{...input,goal:'Revised test'});
 await assert.rejects(withStageLock(id,'research',async()=>{called++;}),LoopLimitError);
 assert.equal(called,2);assert.equal(JSON.parse(await readFile(path.join(getProjectDir(id),'loop-control.json'),'utf8')).attempts.research,2);
 }finally{await rm(getProjectDir(id),{recursive:true,force:true});}
});
test('failed and blocked work both consume attempts',async()=>{
 const project=await createProject(input);const id=project.projectId;
 try{
 await assert.rejects(withStageLock(id,'research',async()=>{throw new Error('Failure');}),/Failure/);
 await withStageLock(id,'research',async()=>{await writeArtifact(id,'research',{status:'blocked'});});
 await assert.rejects(withStageLock(id,'research',async()=>{}),LoopLimitError);
 assert.equal(JSON.parse(await readFile(path.join(getProjectDir(id),'loop-control.json'),'utf8')).totalInvocations,2);
 }finally{await rm(getProjectDir(id),{recursive:true,force:true});}
});
