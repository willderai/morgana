import {test} from 'node:test';import assert from 'node:assert/strict';
import {mkdtemp,readFile,rm} from 'node:fs/promises';import {execFile} from 'node:child_process';import {promisify} from 'node:util';import {createHash} from 'node:crypto';
import {prepareReviewProxy} from '../agent/lib/review-proxy.js';
test('review proxy retains complete mux duration and audible track with source integrity evidence',async()=>{
 const dir=await mkdtemp('/tmp/crew-av-proxy-'),exec=promisify(execFile);
 try{
  const source=dir+'/source.mp4';await exec('ffmpeg',['-v','error','-f','lavfi','-i','testsrc2=size=1280x720:rate=24:duration=1.25','-f','lavfi','-i','sine=frequency=440:duration=1.25','-c:v','libx264','-c:a','aac','-shortest',source]);
  const sha=createHash('sha256').update(await readFile(source)).digest('hex'),result=await prepareReviewProxy(source,dir+'/proxy.mp4',1.25,sha);
  assert.equal(result.evidence.sourceSha256,sha);assert.equal(result.evidence.durationSeconds,1.25);assert.ok(result.bytes.length<8*1024*1024);
  assert.equal(createHash('sha256').update(await readFile(source)).digest('hex'),sha);
  const {stdout}=await exec('ffmpeg',['-v','error','-i',dir+'/proxy.mp4','-vn','-f','s16le','-ac','1','pipe:1'],{encoding:'buffer',maxBuffer:1024*1024});assert.ok(stdout.some(v=>v!==0));
 }finally{await rm(dir,{recursive:true,force:true});}
});
