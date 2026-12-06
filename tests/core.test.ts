import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rm, mkdtemp, symlink, readdir } from 'node:fs/promises';
import { homedir } from 'node:os';
import path from 'node:path';
import { briefSchema } from '../agent/lib/contracts.js';
import { createProject, getProjectDir, readArtifact, writeArtifact } from '../agent/lib/store.js';
import { validateStoryboard, writeStoryboard } from '../agent/lib/script.js';
const brief=briefSchema.parse({productUrl:'https://example.com',goal:'Pipeline proof',durationSeconds:6,variants:[{width:640,height:360}],mode:'offline'});
test('Project storage rejects traversal and preserves saved brief',async()=>{
 assert.throws(()=>getProjectDir('../secret'));
 const p=await createProject(brief);
 try {assert.deepEqual(await readArtifact(p.projectId,'brief'),brief);await assert.rejects(()=>writeArtifact(p.projectId,'../file',{}));}finally{await rm(p.projectDir,{recursive:true,force:true});}
});
test('Storyboarding rejects unsupported source and claim references',async()=>{
 const research={sources:[{id:'fixture-1'}]};
 const board=await writeStoryboard(brief,research);
 board.scenes[0]!.sourceIds=['invented'];
 assert.throws(()=>validateStoryboard(brief,research,board),/Unknown evidence/);
 board.scenes[0]!.sourceIds=[];board.scenes[0]!.claimIds=['invented'];
 assert.throws(()=>validateStoryboard(brief,research,board),/Unknown claim/);
});
test('Brief rejects odd render dimensions and negative budgets',()=>{
 assert.throws(()=>briefSchema.parse({...brief,variants:[{width:641,height:360}]}));
 assert.throws(()=>briefSchema.parse({...brief,maxProductionSpendUsd:-1}));
});
test('Unknown evidence cannot support a storyboard claim',async()=>{
 const research={sources:[{id:'fixture-1'}],claims:[{id:'claim-1',status:'unknown'}]};
 const board=await writeStoryboard(brief,research);board.scenes[0]!.claimIds=['claim-1'];
 assert.throws(()=>validateStoryboard(brief,research,board),/Unknown evidence/);
});
test('Live copy requires observed cited claims and their sources',async()=>{
 const research={sources:[{id:'fixture-1'}],claims:[{id:'claim-1',status:'inferred',sourceIds:['fixture-1']}]};
 const board=await writeStoryboard(brief,research);board.evidenceMode='observed';
 const live={...brief,mode:'live' as const};
 assert.throws(()=>validateStoryboard(live,research,board),/Live scenes require/);
 for(const scene of board.scenes)scene.claimIds=['claim-1'];
 assert.throws(()=>validateStoryboard(live,research,board),/inferred claim/);
 research.claims[0]!.status='observed';board.scenes[0]!.sourceIds=[];
 assert.throws(()=>validateStoryboard(live,research,board),/claim source/);
});

test('agent-path createProject refuses spend and live mode; human path allows them',async()=>{
 await assert.rejects(createProject({...brief,maxProductionSpendUsd:5}),/only be set by a person/);
 await assert.rejects(createProject({...brief,mode:'live'}),/live mode can only be set by a person/);
 const p=await createProject({...brief,maxProductionSpendUsd:5,mode:'live'},{allowHumanOnlyFields:true});
 try{assert.equal(p.brief.maxProductionSpendUsd,5);assert.equal(p.brief.mode,'live');}finally{await rm(p.projectDir,{recursive:true,force:true});}
});
test('every stage output root goes through the realpath guard: symlinked workspace is refused',async()=>{
 const dir=await mkdtemp('/tmp/video-studio-ws-'),target=await mkdtemp(path.join(homedir(),'.video-studio-ws-target-')),previous=process.env.VIDEO_STUDIO_WORKSPACE;
 try{
  await symlink(target,path.join(dir,'link'));process.env.VIDEO_STUDIO_WORKSPACE=path.join(dir,'link');
  assert.throws(()=>getProjectDir('proj-a'),/under \/tmp/);
  await assert.rejects(createProject(brief),/under \/tmp/);
  await assert.rejects(writeArtifact('proj-a','brief',brief),/under \/tmp/);
  assert.deepEqual(await readdir(target),[]);
 }finally{if(previous===undefined)delete process.env.VIDEO_STUDIO_WORKSPACE;else process.env.VIDEO_STUDIO_WORKSPACE=previous;await rm(dir,{recursive:true,force:true});await rm(target,{recursive:true,force:true});}
});
test('update_project_brief cannot switch an offline project to live mode',async()=>{
 const {default:tool}=await import('../agent/tools/update_project_brief.js');
 const p=await createProject(brief);
 try{
  const {reviseProjectBrief}=await import('../agent/lib/store.js');
  const live={...brief,mode:'live' as const,reviewer:'gemini' as const};
  await assert.rejects(()=>reviseProjectBrief(p.projectId,live),/live mode can only be set by a person/);
  await assert.rejects(()=>(tool as any).execute({projectId:p.projectId,brief:live}),/live mode can only be set by a person/);
  assert.equal((await readArtifact<any>(p.projectId,'brief')).mode,'offline');
  assert.equal((await reviseProjectBrief(p.projectId,live,{allowHumanOnlyFields:true})).brief.mode,'live');
  assert.equal((await reviseProjectBrief(p.projectId,{...live,goal:'Edited'})).brief.mode,'live');// already live: agent may edit other fields
 }finally{await rm(p.projectDir,{recursive:true,force:true});}
});
test('An unreadable old brief fails closed for live mode',async()=>{
 const {reviseProjectBrief}=await import('../agent/lib/store.js');
 const {writeFile}=await import('node:fs/promises');
 const p=await createProject(brief);
 try{
  await writeFile(path.join(p.projectDir,'brief.json'),'not json');
  await assert.rejects(()=>reviseProjectBrief(p.projectId,{...brief,mode:'live',reviewer:'gemini'}),/live mode can only be set by a person/);
 }finally{await rm(p.projectDir,{recursive:true,force:true});}
});
