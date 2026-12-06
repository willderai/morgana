import {test} from 'node:test';
import assert from 'node:assert/strict';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {mkdtemp,rm} from 'node:fs/promises';
import {masterFeatureAudio} from '../agent/lib/audio-master.js';
const exec=promisify(execFile);
test('audio mastering removes an overlong audio tail without altering video packets',async()=>{
 const dir=await mkdtemp('/tmp/video-studio-audio-duration-'),file=dir+'/test.mp4';
 try{
  await exec('ffmpeg',['-y','-v','error','-f','lavfi','-i','color=c=0x23483f:s=240x240:r=24:d=4','-f','lavfi','-i','sine=frequency=440:sample_rate=48000:duration=4.1','-c:v','libx264','-pix_fmt','yuv420p','-c:a','aac',file]);
  const probe=async()=>JSON.parse((await exec('ffprobe',['-v','error','-show_streams','-show_format','-of','json',file])).stdout);
  const videoHash=async()=> (await exec('ffmpeg',['-v','error','-i',file,'-map','0:v:0','-c','copy','-f','hash','-hash','sha256','-'])).stdout;
  assert.ok(Number((await probe()).format.duration)>4.08);
  const before=await videoHash(),result=await masterFeatureAudio(file,4),after=await probe();
  assert.equal(await videoHash(),before);
  assert.equal(Number(after.streams.find((s:any)=>s.codec_type==='video').nb_frames),96);
  assert.ok(Math.abs(Number(after.format.duration)-4)<1/24);
  assert.ok(Number(after.streams.find((s:any)=>s.codec_type==='audio').duration)<=4.001);
  assert.equal(result.passed,true);
 }finally{await rm(dir,{recursive:true,force:true});}
});
