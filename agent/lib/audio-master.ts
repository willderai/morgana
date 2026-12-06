import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {rename} from 'node:fs/promises';
const exec=promisify(execFile);
const target='I=-16:TP=-2:LRA=9';
function measurement(stderr:string){
 const matches=stderr.match(/\{\s*"input_i"[\s\S]*?\}/g);
 const result=JSON.parse(matches?.at(-1)??'{}');
 for(const key of ['input_i','input_tp','input_lra','input_thresh','target_offset'])if(!Number.isFinite(Number(result[key])))throw new Error('Audio master requires finite measured audio, not silence or an unreadable report');
 return result;
}
async function measure(file:string){const {stderr}=await exec('ffmpeg',['-hide_banner','-nostdin','-i',file,'-vn','-af',`loudnorm=${target}:print_format=json`,'-f','null','-'],{timeout:120000,maxBuffer:1024*1024});return measurement(stderr);}
/** Preserve the render, master its audio, then measure the actual AAC export again. */
export async function masterFeatureAudio(file:string,durationSeconds:number){
 if(!Number.isFinite(durationSeconds)||durationSeconds<=0)throw new Error('Audio master requires a positive locked duration');
 const before=await measure(file),output=file.replace(/\.mp4$/,'.master.mp4'),original=file.replace(/\.mp4$/,'.unmastered.mp4');
 const filter=`loudnorm=${target}:measured_I=${before.input_i}:measured_TP=${before.input_tp}:measured_LRA=${before.input_lra}:measured_thresh=${before.input_thresh}:offset=${before.target_offset}:linear=true:print_format=json`;
 await exec('ffmpeg',['-y','-hide_banner','-nostdin','-i',file,'-map','0:v:0','-map','0:a:0','-c:v','copy','-af',filter,'-ar','48000','-c:a','aac','-b:a','192k','-t',String(durationSeconds),'-movflags','+faststart',output],{timeout:120000,maxBuffer:1024*1024});
 const after=await measure(output);
 await rename(file,original);await rename(output,file);
 return {passed:Number(after.input_i)>=-18&&Number(after.input_i)<=-14&&Number(after.input_tp)<=-1,integratedLufs:Number(after.input_i),truePeakDbtp:Number(after.input_tp),loudnessRange:Number(after.input_lra),target:{integratedLufs:-16,truePeakDbtp:-2},durationSeconds,before,unmasteredPath:original,method:'Two-pass FFmpeg loudnorm, bounded to the locked timeline, followed by measurement of the encoded AAC output; video stream copied unchanged',limitation:'Signal measurements do not establish pronunciation, intelligibility or listening approval.'};
}
