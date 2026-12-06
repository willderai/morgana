import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {writeFile} from 'node:fs/promises';

const exec=promisify(execFile);
const sampleRate=48000,channels=2,frameBytes=4;
export type NarrationSegment={start:number;end:number;target:number;rate?:number};

/** Decode finite segments, then place samples in a fixed-size timeline. No unbounded apad/amix. */
export async function scheduleNarrationAudio(source:string,target:string,segments:NarrationSegment[],durationSeconds:number){
 if(!Number.isFinite(durationSeconds)||durationSeconds<=0||durationSeconds>300||!segments.length||segments.length>100)throw new Error('Invalid bounded narration timeline');
 const sampleCount=Math.round(durationSeconds*sampleRate),pcm=Buffer.alloc(sampleCount*frameBytes);
 const decoded=[];
 for(const [index,segment] of segments.entries()){
  const rate=segment.rate??1,duration=(segment.end-segment.start)/rate;
  if(![segment.start,segment.end,segment.target,rate].every(Number.isFinite)||segment.start<0||segment.end<=segment.start||segment.target<0||rate<1||rate>1.15||segment.target+duration>durationSeconds+.001)throw new Error(`Invalid narration segment ${index}`);
  const boundedSeconds=duration+.08;
  const {stdout}=await exec('ffmpeg',['-v','error','-i',source,'-vn','-af',`atrim=start=${segment.start}:end=${segment.end},asetpts=PTS-STARTPTS,atempo=${rate},aresample=${sampleRate},asetpts=N/SR/TB`,'-t',String(boundedSeconds),'-ar',String(sampleRate),'-ac',String(channels),'-c:a','pcm_s16le','-f','s16le','pipe:1'],{encoding:'buffer',timeout:30000,maxBuffer:Math.ceil((boundedSeconds+.1)*sampleRate*frameBytes)});
  if(!stdout.length||stdout.length%frameBytes)throw new Error(`Narration segment ${index} has invalid PCM`);
  const actualSamples=stdout.length/frameBytes,expectedSamples=Math.round(duration*sampleRate);
  // atempo works in windows; tiny sample-count differences are expected, seconds of loss are not.
  if(Math.abs(actualSamples-expectedSamples)>sampleRate*.08)throw new Error(`Narration segment ${index} duration drift`);
  const offset=Math.round(segment.target*sampleRate)*frameBytes,limit=Math.min(stdout.length,pcm.length-offset);
  for(let byte=0;byte<limit;byte+=2){const value=pcm.readInt16LE(offset+byte)+stdout.readInt16LE(byte);if(value>32767||value< -32768)throw new Error('Overlapping narration clips would clip');pcm.writeInt16LE(value,offset+byte);}
  decoded.push({index,targetSeconds:segment.target,expectedSamples,actualSamples});
 }
 const header=Buffer.alloc(44);header.write('RIFF',0);header.writeUInt32LE(36+pcm.length,4);header.write('WAVEfmt ',8);header.writeUInt32LE(16,16);header.writeUInt16LE(1,20);header.writeUInt16LE(channels,22);header.writeUInt32LE(sampleRate,24);header.writeUInt32LE(sampleRate*frameBytes,28);header.writeUInt16LE(frameBytes,32);header.writeUInt16LE(16,34);header.write('data',36);header.writeUInt32LE(pcm.length,40);
 await writeFile(target,Buffer.concat([header,pcm]));
 return {sampleRate,channels,sampleCount,durationSeconds:sampleCount/sampleRate,bytes:44+pcm.length,segments:decoded};
}
