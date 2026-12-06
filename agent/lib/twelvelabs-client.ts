import {readFile,stat} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
const run=promisify(execFile),MAX_REQUEST=30_000_000;
export interface TwelveLabsInput {videoPath?:string;images?:{path:string;name:string}[];prompt:string;responseSchema:Record<string,unknown>;maxOutputTokens?:number;model?:'pegasus1.6'|'pegasus1.5'}
export interface MediaProbe {width:number;height:number;durationSeconds?:number}
export interface TwelveLabsDeps {env?:Record<string,string|undefined>;fetch?:typeof fetch;probe?:(path:string)=>Promise<MediaProbe>}
const hash=(bytes:Buffer|string)=>createHash('sha256').update(bytes).digest('hex');
async function probe(path:string):Promise<MediaProbe>{
 try {const {stdout}=await run('ffprobe',['-v','error','-show_streams','-show_format','-of','json',path],{timeout:15000,maxBuffer:1000000});const value=JSON.parse(stdout),v=value.streams?.find((s:any)=>s.codec_type==='video');return {width:v?.width,height:v?.height,durationSeconds:Number(value.format?.duration??v?.duration)};}catch{throw new Error('TwelveLabs local media probe failed');}
}
function mime(b:Buffer,video:boolean){
 if(video){if(b.length>=12&&b.toString('ascii',4,8)==='ftyp')return 'video/mp4';if(b.subarray(0,4).equals(Buffer.from([0x1a,0x45,0xdf,0xa3])))return 'video/webm';throw new Error('TwelveLabs unsupported video signature');}
 if(b.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])))return 'image/png';if(b[0]===255&&b[1]===216&&b[2]===255)return 'image/jpeg';if(b.toString('ascii',0,4)==='RIFF'&&b.toString('ascii',8,12)==='WEBP')return 'image/webp';if(/^GIF8[79]a/.test(b.toString('ascii',0,6)))return 'image/gif';if(b.toString('ascii',0,2)==='BM')return 'image/bmp';throw new Error('TwelveLabs unsupported image signature');
}
/** One synchronous request. No retry: callers must durably reserve/record the attempt. */
export async function analyzeTwelveLabs(input:TwelveLabsInput,deps:TwelveLabsDeps={}){
 const key=(deps.env??process.env).TWELVELABS_API_KEY;if(!key?.trim())throw new Error('TWELVELABS_API_KEY is required');
 const video=Boolean(input.videoPath),images=input.images??[],model=input.model??'pegasus1.6',tokens=input.maxOutputTokens??4096;
 if(video===Boolean(images.length)||images.length>20)throw new Error('TwelveLabs requires one video or 1–20 images');
 if(!input.prompt?.trim()||input.prompt.length>64000||!input.responseSchema||typeof input.responseSchema!=='object'||Array.isArray(input.responseSchema))throw new Error('TwelveLabs invalid prompt or response schema');
 if(!Number.isInteger(tokens)||tokens<512||tokens>4096)throw new Error('TwelveLabs maxOutputTokens must be 512–4096');
 if(!['pegasus1.6','pegasus1.5'].includes(model)||(!video&&model!=='pegasus1.6'))throw new Error('TwelveLabs invalid model for media');
 const names=images.map(x=>x.name);if(names.some(n=>!/^\w+$/.test(n))||new Set(names).size!==names.length)throw new Error('TwelveLabs image names must be unique letters/digits/underscores');
 const refs=[...input.prompt.matchAll(/<@([^>]+)>/g)].map(x=>x[1]);if(!video&&refs.length&&(refs.some(n=>!names.includes(n))||names.some(n=>!refs.includes(n))))throw new Error('TwelveLabs prompt must reference every image or none');
 const evidence:{path:string;name?:string;sha256:string;mime:string;bytes:number}[]=[],sources:any[]=[];let total=0;
 for(const item of video?[{path:input.videoPath!}]:images){
  const info=await stat(item.path);if(!info.isFile()||!info.size||info.size>(video?22_000_000:20_000_000))throw new Error('TwelveLabs media exceeds local size bounds');total+=Math.ceil(info.size/3)*4;if(total>MAX_REQUEST)throw new Error('TwelveLabs encoded request exceeds 30MB');
  const bytes=await readFile(item.path);if(bytes.length!==info.size)throw new Error('TwelveLabs media changed during preflight');const type=mime(bytes,video),meta=await(deps.probe??probe)(item.path);
  if(!Number.isInteger(meta.width)||!Number.isInteger(meta.height)||meta.width<=0||meta.height<=0)throw new Error('TwelveLabs invalid media dimensions');
  if(video){const ratio=meta.width/meta.height;if(meta.width<360||meta.height<360||meta.width>5184||meta.height>5184||Math.min(meta.width,meta.height)>2160||ratio<1/2.4||ratio>2.4||!Number.isFinite(meta.durationSeconds)||meta.durationSeconds!<1||meta.durationSeconds!>3600)throw new Error('TwelveLabs video outside duration/resolution bounds');}
  else if(meta.width*meta.height>16_777_216)throw new Error('TwelveLabs image exceeds pixel bounds');
  evidence.push({path:item.path,...('name'in item?{name:item.name}:{}),sha256:hash(bytes),mime:type,bytes:bytes.length});sources.push(video?{type:'base64_string',base64_string:bytes.toString('base64')}:{name:(item as {name:string}).name,base64_string:bytes.toString('base64')});
 }
 const body=JSON.stringify({model_name:model,...(video?{video:sources[0]}:{image:sources}),prompt:input.prompt,temperature:0,stream:false,max_tokens:tokens,response_format:{type:'json_schema',json_schema:input.responseSchema}});if(Buffer.byteLength(body)>MAX_REQUEST)throw new Error('TwelveLabs encoded request exceeds 30MB');
 let response:Response;try{response=await(deps.fetch??fetch)('https://api.twelvelabs.io/v1.3/analyze',{method:'POST',headers:{'x-api-key':key,'Content-Type':'application/json'},body,redirect:'error',signal:AbortSignal.timeout(180000)});}catch{throw new Error('TwelveLabs request failed or timed out; not retried');}
 if(!response.ok)throw new Error(`TwelveLabs API HTTP ${response.status}; not retried`);
 let envelope:any;try{const reader=response.body?.getReader();if(!reader)throw Error();let chunks:Uint8Array[]=[],size=0;while(true){const part=await reader.read();if(part.done)break;size+=part.value.length;if(size>2_000_000){await reader.cancel();throw Error();}chunks.push(part.value);}envelope=JSON.parse(Buffer.concat(chunks).toString('utf8'));}catch{throw new Error('TwelveLabs malformed or oversized response');}
 if(envelope?.finish_reason!=='stop'||typeof envelope?.data!=='string'||typeof envelope?.id!=='string'||!envelope.id||envelope.error)throw new Error('TwelveLabs incomplete or malformed analysis response');
 let data:unknown;try{data=JSON.parse(envelope.data);}catch{throw new Error('TwelveLabs analysis was not valid JSON');}if(data===null||typeof data!=='object')throw new Error('TwelveLabs analysis must be JSON object or array');
 if(envelope.usage!==undefined&&(typeof envelope.usage!=='object'||envelope.usage===null||Object.values(envelope.usage).some(v=>typeof v!=='number'||!Number.isFinite(v)||v<0)))throw new Error('TwelveLabs malformed usage');
 return {data,requestId:envelope.id as string,model,usage:envelope.usage as Record<string,number>|undefined,evidence:{media:evidence,requestSha256:hash(body)}};
}
