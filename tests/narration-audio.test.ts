import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {scheduleNarrationAudio} from '../agent/lib/narration-audio.js';
import {alignSceneNarration} from '../agent/lib/editing.js';
const exec=promisify(execFile);
test('fractional tempo and delayed final sentence produce a finite exact timeline with a silent dramatic pause',async()=>{
 const dir=await mkdtemp('/tmp/crew-narration-bounded-');
 try{
  await exec('ffmpeg',['-v','error','-f','lavfi','-i','sine=frequency=420:sample_rate=44100:duration=2',dir+'/source.wav']);
  const qa=await scheduleNarrationAudio(dir+'/source.wav',dir+'/scheduled.wav',[{start:0,end:.8,target:.2,rate:1.1099221789883267},{start:.9,end:1.9,target:2}],3.2);
  const bytes=await readFile(dir+'/scheduled.wav');assert.equal(bytes.length,44+3.2*48000*4);assert.equal(qa.durationSeconds,3.2);
  const sample=(t:number)=>bytes.subarray(44+Math.round(t*48000)*4,44+Math.round((t+.05)*48000)*4);
  assert.ok(sample(.3).some(v=>v!==0));assert.ok(sample(1.3).every(v=>v===0));assert.ok(sample(2.3).some(v=>v!==0));assert.ok(sample(3.1).every(v=>v===0));
  const probe=JSON.parse((await exec('ffprobe',['-v','error','-show_format','-of','json',dir+'/scheduled.wav'])).stdout);assert.equal(Number(probe.format.duration),3.2);
  await assert.rejects(scheduleNarrationAudio(dir+'/source.wav',dir+'/bad.wav',[{start:0,end:1,target:3}],3.2),/Invalid narration segment/);
 }finally{await rm(dir,{recursive:true,force:true});}
});
test('authored pause shifts both speech and captions; invalid end windows fail before decoding',()=>{
 const scenes=[{id:'reveal',narration:'Your crew',from:28*24,frames:10*24,narrationOffsetSeconds:2.15,narrationWindowSeconds:7.2}];
 const alignment={words:[{text:'Your',start:.1,end:1},{text:'crew',start:1.05,end:2}]};
 const result=alignSceneNarration(scenes,alignment,24,{maxSpeechRate:1.15,endPaddingSeconds:.16});
 assert.equal(result.segments[0].target,30.15);assert.equal(result.alignment.words[0].start,30.15);
 assert.throws(()=>alignSceneNarration([{...scenes[0],narrationWindowSeconds:8}],alignment,24),/Invalid authored narration window/);
});
