import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {readFile,writeFile,stat} from 'node:fs/promises';
import {createHash} from 'node:crypto';
const exec=promisify(execFile);
/** A bounded transport derivative of the final mux, retaining its complete soundtrack/timeline. */
export async function prepareReviewProxy(source:string,target:string,durationSeconds:number,sourceSha256:string){
 await exec('ffmpeg',['-y','-v','error','-i',source,'-map','0:v:0','-map','0:a:0','-vf',"scale='min(960,iw)':-2",'-c:v','libx264','-preset','fast','-crf','30','-c:a','aac','-b:a','96k','-movflags','+faststart',target],{timeout:120000,maxBuffer:1024*1024});
 const info=await stat(target);if(info.size>8*1024*1024||!info.size)throw new Error('Audiovisual proxy exceeds 8MB transport bound');
 const probe=JSON.parse((await exec('ffprobe',['-v','error','-show_streams','-show_format','-of','json',target])).stdout);
 if(Math.abs(Number(probe.format.duration)-durationSeconds)>.1||!probe.streams.some((s:any)=>s.codec_type==='audio'))throw new Error('Audiovisual proxy lost duration or audio');
 const bytes=await readFile(target),sha256=createHash('sha256').update(bytes).digest('hex');
 const evidence={path:target,sourceSha256,sha256,bytes:bytes.length,durationSeconds:Number(probe.format.duration),method:'Complete final mux re-encoded at width<=960px CRF30, same frame rate, full AAC96k soundtrack. Source file unchanged.',limitations:['Lower transport resolution and additional audio compression; use source export for detailed image/audio quality judgments.']};
 await writeFile(target+'.json',JSON.stringify(evidence,null,2));return {bytes,evidence};
}
