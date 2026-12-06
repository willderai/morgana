import {test} from 'node:test';
import assert from 'node:assert/strict';
import {buildTimeline,editVideo} from '../agent/lib/editing.js';
import {mkdtemp,writeFile,rm,symlink,readdir} from 'node:fs/promises';
import {existsSync} from 'node:fs';
import {homedir} from 'node:os';
import {createHash} from 'node:crypto';
import path from 'node:path';
const scenes=[{id:'intro',kind:'motion',headline:'Hello',durationSeconds:1.2},{id:'end',kind:'motion',headline:'Try it',durationSeconds:.8}];
test('timeline quantizes contiguous scenes and respects brief duration',()=>{const t=buildTimeline({durationSeconds:2,fps:30}, {scenes});assert.equal(t.scenes[1].from,36);assert.equal(t.durationInFrames,60);});
test('rejects impossible delivery dimensions and mismatched duration',()=>{assert.throws(()=>buildTimeline({variants:[{width:241,height:720}]},{scenes}),/even/);assert.throws(()=>buildTimeline({durationSeconds:4},{scenes}),/duration/);});
test('missing product media blocks before rendering',async()=>{await assert.rejects(editVideo({}, {scenes:[{id:'product',kind:'product',headline:'Product',durationSeconds:1}]},{assets:[]},'/tmp/video-studio-missing-test'),/Missing visual/);});
test('outputs cannot enter source tree',async()=>{
 await assert.rejects(editVideo({}, {scenes},{assets:[]},process.cwd()),/under \/tmp/);
 await assert.rejects(editVideo({}, {scenes},{assets:[]},path.join(process.cwd(),'nested-output')),/under \/tmp/);
 await assert.rejects(editVideo({}, {scenes},{assets:[]},path.join(homedir(),'video-studio-outside-tmp')),/under \/tmp/);
});
test('a symlink under /tmp cannot redirect outputs outside /tmp',async()=>{
 const dir=await mkdtemp('/tmp/video-studio-symlink-'),target=await mkdtemp(path.join(homedir(),'.video-studio-symlink-target-'));
 try {
  await symlink(target,path.join(dir,'link'));
  await assert.rejects(editVideo({durationSeconds:2},{scenes},{assets:[]},path.join(dir,'link','project')),/under \/tmp/);
  assert.deepEqual(await readdir(target),[]);
  assert.equal(existsSync(path.join(target,'project')),false);
 }finally{await rm(dir,{recursive:true,force:true});await rm(target,{recursive:true,force:true});}
});
test('unsupported persisted render style stops before media staging or browser work',async()=>{
 await assert.rejects(editVideo({durationSeconds:2},{scenes,renderStyle:'unknown'},{assets:[]},'/tmp/video-studio-style-test'),/Unsupported render style/);
});
test('continuous template refuses an incompatible storyboard before staging or browser work',async()=>{
 await assert.rejects(editVideo({durationSeconds:2},{scenes,renderStyle:'continuous'},{assets:[]},'/tmp/video-studio-continuous-invalid'),/five six-second motion scenes/);
});
test('fractional scene timing uses cumulative boundaries without duration drift',()=>{
 const scenes=Array.from({length:30},(_,i)=>({id:`scene-${i}`,kind:'motion',headline:'Scene',durationSeconds:.17}));
 const timeline=buildTimeline({fps:30,durationSeconds:5.1},{scenes});assert.equal(timeline.durationInFrames,153);assert.equal(timeline.scenes.at(-1).from+timeline.scenes.at(-1).frames,153);
});
test('scenes shorter than a frame are rejected instead of lengthening the video',()=>{
 assert.throws(()=>buildTimeline({fps:30},{scenes:[{id:'tiny',kind:'motion',headline:'Tiny',durationSeconds:.001}]}),/at least one frame/);
});
test('direct editing rejects modified accepted media before rendering',async()=>{
 const dir=await mkdtemp('/tmp/video-studio-integrity-edit-'),file=path.join(dir,'accepted.svg');
 try {
  const bytes=Buffer.from('<svg/>'),sha256=createHash('sha256').update(bytes).digest('hex');
  await writeFile(file,'<svg>tampered</svg>');
  await assert.rejects(editVideo({durationSeconds:2},{scenes},{assets:[{id:'accepted',sceneId:'intro',kind:'image',path:file,sha256}]},dir),/Asset integrity mismatch/);
 }finally{await rm(dir,{recursive:true,force:true});}
});

import {shotLayout,alignedCaption,musicVolume} from '../video/layout.js';
test('UI shots reserve separate headline, screenshot and caption regions in both variants',()=>{
 for(const [width,height] of [[960,540],[540,960]]) {
  const layout=shotLayout(width,height,'Shared memory for agents that cross team lines. Give every agent the context it needs.');
  assert.ok(layout.headlineBox.top+layout.headlineBox.height<layout.mediaBox.top);
  assert.ok(layout.mediaBox.top+layout.mediaBox.height<layout.captionBox.top);
  assert.ok(layout.headlineFont>=14);assert.ok(layout.captionFont>=18);
 }
});
test('aligned captions retain readable phrases across tiny word gaps and clear at speech end',()=>{
 const words=[{text:'Shared',start:0,end:.25},{text:'memory',start:.3,end:.7},{text:'for',start:.75,end:.9},{text:'agents.',start:.95,end:1.4},{text:'Try',start:2,end:2.3},{text:'Willder.',start:2.35,end:2.7}];
 assert.equal(alignedCaption(words,.28),'Shared memory for agents.');
 assert.equal(alignedCaption(words,1.6),'');assert.equal(alignedCaption(words,2.2),'Try Willder.');
});
test('music bed fades in and reaches silence at final frame instead of abruptly cutting',()=>{
 assert.equal(musicVolume(0,24,288),0);assert.equal(musicVolume(100,24,288),.12);assert.equal(musicVolume(287,24,288),0);assert.ok(musicVolume(280,24,288)<.12);
});

import {alignSceneNarration} from '../agent/lib/editing.js';
test('bounded pacing shifts audio and word times together, rejects excessive compression',()=>{
 const scenes=[{id:'one',narration:'Hello team',from:120,frames:120}];
 const alignment={words:[{text:'Hello',start:1,end:3},{text:'team',start:3,end:6.4}]};
 assert.throws(()=>alignSceneNarration(scenes,alignment,24),/overruns/);
 const result=alignSceneNarration(scenes,alignment,24,{maxSpeechRate:1.15,endPaddingSeconds:.16});
 assert.ok(result.segments[0].rate>1&&result.segments[0].rate<1.15);
 assert.equal(result.alignment.words[0].start,5);
 assert.ok(Math.abs(result.alignment.words.at(-1).end-9.84)<.00001);
 assert.throws(()=>alignSceneNarration(scenes,{words:[{text:'Hello',start:0,end:2},{text:'team',start:2,end:7}]},24,{maxSpeechRate:1.15}),/overruns/);
});
test('feature narration keeps small attack/tail handles without including neighboring speech',()=>{
 const scenes=[{id:'one',narration:'Hello',from:0,frames:72},{id:'two',narration:'Team',from:72,frames:72}];
 const r=alignSceneNarration(scenes,{words:[{text:'Hello',start:.1,end:1},{text:'Team',start:1.02,end:2}]},24,{edgePadding:true});
 assert.ok(Math.abs(r.segments[0].start-.075)<1e-8);assert.equal(r.segments[0].end,1.02);
 assert.equal(r.segments[1].start,1);assert.equal(r.segments[1].end,2.06);
 assert.ok(r.alignment.words[0].start>0);assert.ok(r.alignment.words[1].start>3);
});
test('provider voice segments move second sentence to the locked second scene and shift its captions',()=>{
 const first='Willder site states it offers scoped revocable database access for AI agents';
 const second='The platform is free during beta';
 const scenes=[{id:'one',narration:first,from:0,frames:144},{id:'two',narration:second,from:144,frames:144}];
 const firstWords=first.split(' ').map((text,i)=>({text,start:.12+i*.36,end:i===11?4.48:.3+i*.36}));
 const secondWords=second.split(' ').map((text,i)=>({text,start:4.94+i*.25,end:5.1+i*.25}));
 const result=alignSceneNarration(scenes,{words:[...firstWords,...secondWords]},24);
 assert.equal(result.segments[1].start,4.94);assert.equal(result.segments[1].target,6);
 assert.equal(result.alignment.words[12].start,6);assert.ok(result.alignment.words.at(-1).end<12);
 assert.equal(result.segments[0].end,4.48);
});
test('scene scheduling refuses missing transcript words and speech that cannot fit the locked scene',()=>{
 const scenes=[{id:'one',narration:'Hello team',from:0,frames:24}];
 assert.throws(()=>alignSceneNarration(scenes,{words:[{text:'Hello',start:0,end:.2}]},24),/transcript/);
 assert.throws(()=>alignSceneNarration(scenes,{words:[{text:'Hello',start:0,end:.2},{text:'team',start:.3,end:2}]},24),/overruns scene/);
});
test('normalized transcript scheduling accepts provider tokenization differences without losing scene boundaries',()=>{
 const result=alignSceneNarration([{id:'one',narration:"Willder's cross-team memory.",from:0,frames:144},{id:'two',narration:'Start free.',from:144,frames:144}],{words:[{text:'Willder',start:0,end:.3},{text:"'s",start:.3,end:.4},{text:'cross',start:.5,end:.7},{text:'team',start:.7,end:.9},{text:'memory.',start:1,end:1.3},{text:'Start',start:1.5,end:1.7},{text:'free.',start:1.8,end:2}]},24);
 assert.equal(result.segments[0].end,1.3);assert.equal(result.segments[1].target,6);assert.equal(result.alignment.words[5].start,6);
});
