import {test} from 'node:test';
import assert from 'node:assert/strict';
import {briefSchema} from '../agent/lib/contracts.js';
import {writeStoryboard} from '../agent/lib/script.js';
import {reviewExport} from '../agent/lib/review.js';
const brief=briefSchema.parse({productUrl:'https://example.com',goal:'Review test',durationSeconds:6,variants:[{width:640,height:360}],mode:'offline'});
const research={sources:[{id:'fixture-1'}]};
const exportQa={qa:{passed:true,defects:[]},exports:[{path:'/tmp/mocked-review.mp4',width:640,height:360}]};
test('failed technical QA blocks before any extraction or model request',async()=>{
 const board=await writeStoryboard(brief,research);let calls=0;
 const result=await reviewExport({...brief,mode:'live'},research,board,{qa:{passed:false,defects:['Bad dimensions']}},'/tmp',{
  run:async()=>{calls++;},generate:async()=>{calls++;return {output:{}};},
 });
 assert.equal(result.passed,false);assert.equal(calls,0);assert.match(result.limitations[0]!,/no model review/);
});
test('fresh review uses editing model and exported frames, then blocks major defects',async()=>{
 const board=await writeStoryboard(brief,research);const extracted:string[][]=[];let model:unknown;let images=0;
 const previous=process.env.CREW_EDITING_MODEL;process.env.CREW_EDITING_MODEL='google/test-editing-model';
 try {
  const result=await reviewExport({...brief,mode:'live'},research,board,exportQa,'/tmp',{
   run:async(_command,args)=>{extracted.push(args);},read:async()=>Buffer.from('mock frame'),
   generate:async request=>{model=request.model;const content=(request.messages![0] as any).content;images=content.filter((part:any)=>part.type==='image').length;return {output:{passed:true,defects:[{severity:'major',sceneId:board.scenes[0]!.id,category:'fact',message:'Unsupported copy',evidence:'Source does not support it'}],limitations:[]}};},
  });
  assert.equal(model,'google/test-editing-model');assert.equal(images,board.scenes.length);assert.equal(extracted.length,board.scenes.length);
  assert.ok(extracted.every(args=>args.includes('/tmp/mocked-review.mp4')));assert.equal(result.passed,false);
  assert.ok(result.limitations.some(limitation=>limitation.includes('other aspect ratios')));
 }finally{if(previous===undefined)delete process.env.CREW_EDITING_MODEL;else process.env.CREW_EDITING_MODEL=previous;}
});
test('malformed or unknown-scene review results cannot mark an export passed',async()=>{
 const board=await writeStoryboard(brief,research);
 const services={run:async()=>{},read:async()=>Buffer.from('mock frame')};
 await assert.rejects(reviewExport({...brief,mode:'live'},research,board,exportQa,'/tmp',{...services,generate:async()=>({output:{passed:true}})}));
 await assert.rejects(reviewExport({...brief,mode:'live'},research,board,exportQa,'/tmp',{...services,generate:async()=>({output:{passed:true,defects:[{severity:'minor',sceneId:'invented-scene',category:'edit',message:'Something',evidence:'Something'}],limitations:[]}})}),/unknown scene/);
});
test('OpenRouter visual review bounds Gemini reasoning while retaining structured output and no automatic retry',async()=>{
 const board=await writeStoryboard(brief,research);const previous=process.env.VIDEO_STUDIO_AI_PROVIDER;process.env.VIDEO_STUDIO_AI_PROVIDER='openrouter';
 try {
  await reviewExport({...brief,mode:'live'},research,board,exportQa,'/tmp',{
   run:async()=>{},read:async()=>Buffer.from('mock frame'),generate:async request=>{
    assert.deepEqual(request.providerOptions,{openrouter:{reasoning:{effort:'low'}}});
    assert.equal(request.maxRetries,0);assert.equal(request.maxOutputTokens,4096);assert.ok(request.output);
    return {output:{passed:true,defects:[],limitations:[]}};
   },
  });
 } finally {if(previous===undefined)delete process.env.VIDEO_STUDIO_AI_PROVIDER;else process.env.VIDEO_STUDIO_AI_PROVIDER=previous;}
});
test('temporal samples include complete timed narration context instead of demanding whole sentences in a single frame',async()=>{
 const liveBrief={...brief,mode:'live' as const,durationSeconds:12};
 const board=await writeStoryboard({...liveBrief,mode:'offline'},research);
 board.scenes[0]!.narration='Scoped revocable database access for agents.';board.scenes[1]!.narration='The platform is free during beta.';
 const words=[{text:'Scoped',start:.1,end:.3},{text:'revocable',start:.4,end:.7},{text:'database',start:.8,end:1},{text:'access',start:1.1,end:1.3},{text:'for',start:1.4,end:1.5},{text:'agents.',start:1.6,end:1.9},{text:'The',start:4.94,end:5.02},{text:'platform',start:5.04,end:5.44},{text:'is',start:5.48,end:5.64},{text:'free',start:5.68,end:5.82},{text:'during',start:5.9,end:6.14},{text:'beta.',start:6.18,end:6.44}];
 const timestamps:number[]=[];
 await reviewExport(liveBrief,research,board,exportQa,'/tmp',{
  readReviewContext:async()=>({assets:{alignment:{words}},timeline:{fps:30,narrationSchedule:[{}],scenes:board.scenes.map((s,i)=>({...s,from:i*180,frames:180}))}}),
  run:async(_command,args)=>{timestamps.push(Number(args[args.indexOf('-ss')+1]));},read:async()=>Buffer.from('mock'),generate:async request=>{
   const content=(request.messages![0] as any).content,payload=JSON.parse(content[0].text),samples=content.filter((p:any)=>p.type==='text').slice(1).map((p:any)=>JSON.parse(p.text));
   assert.equal(payload.completeCaptionTranscript,'Scoped revocable database access for agents. The platform is free during beta.');
   assert.ok(samples.some((s:any)=>s.sceneId===board.scenes[1]!.id&&s.expectedCaption==='beta.'));
   assert.ok(samples.filter((s:any)=>s.sceneId===board.scenes[1]!.id).every((s:any)=>s.timestampSeconds>=6&&s.timestampSeconds<8));
   assert.match(payload.instruction,/preposition or sentence fragment is not a defect/);
   return {output:{passed:true,defects:[],limitations:[]}};
  },
 });
 assert.ok(timestamps.length<=6);assert.ok(timestamps.every(t=>t<8));
});
test('malformed temporal context fails before model request and large storyboards are bounded',async()=>{
 const board=await writeStoryboard(brief,research);let calls=0;
 await assert.rejects(reviewExport({...brief,mode:'live'},research,board,exportQa,'/tmp',{readReviewContext:async()=>({assets:{},timeline:{}}),generate:async()=>{calls++;return {output:{}};}}),/Invalid review timeline/);
 assert.equal(calls,0);
 const many={...board,scenes:Array.from({length:25},(_,i)=>({...board.scenes[0]!,id:`scene-${i}`}))};
 await assert.rejects(reviewExport({...brief,mode:'live'},research,many,exportQa,'/tmp'),/at most 24 scenes/);
});
test('large uncited dossier and provider logs are omitted while cited evidence and caption timing survive',async()=>{
 const board=await writeStoryboard(brief,research);board.scenes[0]!.claimIds=['supported'];board.scenes[0]!.sourceIds=['primary'];
 const oversized={mode:'live',sources:[{id:'primary',url:'https://example.com',title:'Product',text:'Scoped access and refused requests are recorded.'},{id:'unused',text:'unrelated'.repeat(15000)}],claims:[{id:'supported',text:'Refused requests are recorded.',status:'observed',sourceIds:['primary']},{id:'unused',text:'UNUSED CLAIM'.repeat(15000),status:'unknown',sourceIds:[]}],brand:{logs:'x'.repeat(100000)},market:{logs:'x'.repeat(100000)},providerLogs:'x'.repeat(100000)};
 const words=[{text:'Read',start:.2,end:.5},{text:'refused.',start:.6,end:.9}];
 await reviewExport({...brief,mode:'live'},oversized,{...board,modelUsage:{logs:'x'.repeat(100000)}} as any,exportQa,'/tmp',{
  readReviewContext:async()=>({timeline:{fps:30,scenes:board.scenes},assets:{alignment:{words}}}),run:async()=>{},read:async()=>Buffer.from('frame'),generate:async request=>{
   const text=((request.messages![0] as any).content[0]).text;assert.ok(text.length<24000);const payload=JSON.parse(text);
   assert.deepEqual(payload.research.claims.map((c:any)=>c.id),['supported']);assert.equal(payload.research.claims[0].text,'Refused requests are recorded.');assert.deepEqual(payload.research.sources.map((s:any)=>s.id),['primary']);assert.match(payload.research.sources[0].text,/Scoped access/);
   assert.equal(payload.completeCaptionTranscript,'Read refused.');assert.deepEqual(payload.captionTiming,words);assert.ok(payload.research.limitations.length);assert.equal(payload.storyboard.modelUsage,undefined);assert.match(payload.instruction,/title takeovers/);
   return {output:{passed:true,defects:[],limitations:[]}};
  },
 });
});
test('complete review text includes frame metadata and system text in the pre-provider context gate',async()=>{
 const board=await writeStoryboard(brief,research);let initial=0,system=0;
 const services={run:async()=>{},read:async()=>Buffer.from('mock'),readReviewContext:async()=>null};
 await reviewExport({...brief,mode:'live',contextPolicy:{maxPromptCharacters:24000}},research,board,exportQa,'/tmp',{...services,generate:async request=>{
  initial=(request.messages![0] as any).content[0].text.length;system=String(request.system).length;
  return {output:{passed:true,defects:[],limitations:['mock']}};
 }});
 let submitted=false;
 await assert.rejects(reviewExport({...brief,mode:'live',contextPolicy:{maxPromptCharacters:initial+system+5}},research,board,exportQa,'/tmp',{...services,generate:async()=>{submitted=true;return {output:{}};}}),/Complete review text/);
 assert.equal(submitted,false);
});

test('continuous review retains phrase evidence and adds adjacent joins within the 24-image budget',async()=>{
 const fixture=await writeStoryboard(brief,research);
 const scenes=['hook','scope','audit','revoke','cta'].map(id=>({...fixture.scenes[0]!,id,durationSeconds:6,narration:'First. Second. Third.'}));
 const board={...fixture,renderStyle:'continuous' as const,editPlan:{visualMode:'animated-concept'} as any,scenes};
 const words=scenes.flatMap((_,i)=>['First.','Second.','Third.'].map((text,j)=>({text,start:i*6+j*1.5+.1,end:i*6+j*1.5+.5})));
 const result=await reviewExport({...brief,mode:'live',durationSeconds:30},research,board,exportQa,'/tmp',{
  readReviewContext:async()=>({timeline:{fps:24,scenes},assets:{alignment:{words}}}),run:async()=>{},read:async()=>Buffer.from('frame'),generate:async request=>{
   const content=(request.messages![0] as any).content,payload=JSON.parse(content[0].text),metadata=content.filter((p:any)=>p.type==='text').slice(1).map((p:any)=>JSON.parse(p.text));
   assert.equal(content.filter((p:any)=>p.type==='image').length,24);
   assert.ok(metadata.some((m:any)=>m.timestampSeconds===24.166667));
   assert.ok(metadata.some((m:any)=>m.timestampSeconds===5.958333));
   assert.ok(metadata.some((m:any)=>m.timestampSeconds===6));
   assert.equal(payload.completeCaptionTranscript,words.map(w=>w.text).join(' '));
   assert.equal(payload.storyboard.visualMode,'animated-concept');
   assert.deepEqual(payload.creativeGuidance.references,[]);
   assert.match(String(request.system),/nonadjacent samples do not establish an abrupt cut/);
   return {output:{passed:true,defects:[],limitations:['Mocked review only']}};
  }
 });
 assert.ok('sampledFrames' in result);assert.equal(result.sampledFrames.length,24);
 assert.ok(result.limitations.some(l=>l.includes('adjacent chapter-boundary')));
});

test('feature-film review adds the real exported MP4 and audio rubric to one bounded request',async()=>{
 const {mkdtemp,readFile,rm}=await import('node:fs/promises');const {tmpdir}=await import('node:os');const {join}=await import('node:path');
 const {execFile}=await import('node:child_process');const {promisify}=await import('node:util');const {createHash}=await import('node:crypto');
 const dir=await mkdtemp(join(tmpdir(),'crew-review-video-'));const file=join(dir,'actual.mp4');
 try{
  await promisify(execFile)('ffmpeg',['-v','error','-y','-f','lavfi','-i','color=c=black:s=16x16:r=1:d=60','-f','lavfi','-i','anullsrc=r=48000:cl=mono','-t','60','-c:v','libx264','-c:a','aac','-movflags','+faststart',file]);
  const bytes=await readFile(file),fixture=await writeStoryboard(brief,research),board={...fixture,renderStyle:'feature-film' as const,scenes:[{...fixture.scenes[0]!,id:'hook',durationSeconds:30},{...fixture.scenes[0]!,id:'cta',durationSeconds:30}]};let calls=0;
  const live={...brief,mode:'live' as const,durationSeconds:60,contextPolicy:{maxPromptCharacters:32000,maxOutputTokens:5000}};
  const editing={...exportQa,exports:[{path:file,width:640,height:360,durationSeconds:60,sha256:createHash('sha256').update(bytes).digest('hex')}]};
  const services={run:async()=>{},read:async()=>Buffer.from('sample frame'),readReviewContext:async()=>null};
  const result=await reviewExport(live,research,board,editing,dir,{...services,generate:async request=>{
   calls++;const content=(request.messages![0] as any).content,files=content.filter((p:any)=>p.type==='file');assert.equal(files.length,1);assert.deepEqual(files[0].data,bytes);assert.equal(files[0].mediaType,'video/mp4');
   assert.ok(content.some((p:any)=>p.type==='image'));const text=content.filter((p:any)=>p.type==='text').map((p:any)=>p.text).join('\n');assert.match(text,/speech intelligibility against music/);assert.match(text,/not human listening/);assert.match(text,/about1fps/);assert.ok(text.length+String(request.system).length<=32000);assert.equal(request.maxRetries,0);assert.equal(request.maxOutputTokens,5000);
   return {output:{passed:true,defects:[],limitations:['Model heard the supplied silent fixture; no speech to assess.']}};
  }});
  assert.equal(calls,1);assert.ok('audiovisual' in result);assert.equal(result.audiovisual.bytes,bytes.length);assert.ok(result.limitations.some(l=>l.includes('miss subsecond')));
  let submitted=false;
  await assert.rejects(reviewExport(live,research,board,{...editing,exports:[{...editing.exports[0],sha256:'0'.repeat(64)}]},dir,{...services,generate:async()=>{submitted=true;return {output:{}};}}),/hash mismatch/);assert.equal(submitted,false);
  await assert.rejects(reviewExport(live,research,board,{...editing,exports:[{...editing.exports[0],durationSeconds:59}]},dir,{...services,generate:async()=>{submitted=true;return {output:{}};}}),/duration differs/);
 }finally{await rm(dir,{recursive:true,force:true});}
});

test('non-feature styles never load or attach a video file',async()=>{
 const board=await writeStoryboard(brief,research);let videoReads=0;
 await reviewExport({...brief,mode:'live'},research,board,exportQa,'/tmp',{
  run:async()=>{},read:async()=>Buffer.from('frame'),readReviewContext:async()=>null,readVideo:async()=>{videoReads++;throw new Error('must not read');},generate:async request=>{
   assert.equal((request.messages![0] as any).content.filter((p:any)=>p.type==='file').length,0);assert.match(String(request.system),/Current film audio mode: narrated/);assert.doesNotMatch(String(request.system),/music-only/);return {output:{passed:true,defects:[],limitations:[]}};
  },
});assert.equal(videoReads,0);
});

test('music-only review preserves authored action copy and does not imply missing speech metadata',async()=>{
 const fixture=await writeStoryboard(brief,research);
 const board={...fixture,renderStyle:'promo-film' as const,audioMode:'music-only' as const,scenes:[{...fixture.scenes[0]!,id:'hook',durationSeconds:6,narration:'',actionText:'Delivered context stays.'}]};
 await reviewExport({...brief,mode:'live'},research,board,{...exportQa,exports:[{...exportQa.exports[0],durationSeconds:6}]},'/tmp',{
  run:async()=>{},read:async()=>Buffer.from('frame'),readVideo:async()=>Buffer.from('mock video'),readReviewContext:async()=>({timeline:{fps:24,scenes:board.scenes},assets:{}}),generate:async request=>{
   const content=(request.messages![0] as any).content,payload=JSON.parse(content[0].text);
   assert.equal(payload.storyboard.audioMode,'music-only');assert.equal(payload.storyboard.scenes[0].actionText,'Delivered context stays.');assert.equal(payload.completeCaptionTranscript,null);
   const metadata=content.filter((p:any)=>p.type==='text'&&p.text.startsWith('{"sceneId"')).map((p:any)=>JSON.parse(p.text));assert.ok(metadata.length>0);assert.ok(metadata.every((m:any)=>m.captionMode==='authored titles; no speech captions'));
   assert.match(String(request.system),/music-only intentionally omits narration/);
   return {output:{passed:true,defects:[],limitations:['Payload test; no actual audio review.']}};
  },
 });
});

test('oversized or empty audiovisual files fail before loading their bytes',async()=>{
 const {readReviewVideo}=await import('../agent/lib/review.js');const {mkdtemp,open,rm}=await import('node:fs/promises');const {join}=await import('node:path');const {tmpdir}=await import('node:os');const dir=await mkdtemp(join(tmpdir(),'crew-review-size-'));
 try{const file=join(dir,'large.mp4'),handle=await open(file,'w');await handle.truncate(50*1024*1024+1);await handle.close();await assert.rejects(readReviewVideo(file),/at most 50MB/);const empty=await open(join(dir,'empty.mp4'),'w');await empty.close();await assert.rejects(readReviewVideo(join(dir,'empty.mp4')),/nonempty/);}finally{await rm(dir,{recursive:true,force:true});}
});
