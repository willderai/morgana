import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {readFile,writeFile,mkdir,stat,rename,rm,copyFile} from 'node:fs/promises';
import {join,resolve,isAbsolute} from 'node:path';
import {createHash,randomUUID} from 'node:crypto';
import {resolveRenderBrowser} from './render-runtime.js';
const run=promisify(execFile);
export type ReviewMedia={videoPath?:string;images?:{path:string;name:string}[];description:string;limitations:string[];durationSeconds?:number};
type Args={projectDir:string;stage:'research'|'script'|'assets'|'editing';brief:any;inputs:any;result:any};
type Item={path?:string;kind:'image'|'video'|'audio'|'board';label:string;seconds:number;board?:string;fullInputHash?:string};
const excerpt=(x:unknown,n:number)=>{const s=String(x??'');return s.length>n?s.slice(0,n)+' [excerpt]':s;};
const hash=(x:Buffer|string)=>createHash('sha256').update(x).digest('hex');
const escape=(s:unknown)=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!));
/** Deterministic bounded selection. Selected missing paths must fail rather than become fabricated proof. */
export function selectStageReviewItems(stage:Args['stage'],result:any):Item[]{
 if(stage==='research'){
  const captures:Item[]=(result.sources??[]).filter((s:any)=>s.screenshotPath).slice(0,6).map((s:any)=>({path:s.screenshotPath,kind:'image',label:`SOURCE ${s.id}`,seconds:2}));
  const unknowns=[...new Set([...(result.unknowns??[]),...(result.product?.unknowns??[])].filter(v=>typeof v==='string'))];
  // Declared evidence limits are review metadata, never a substitute for a source capture.
  if(captures.length&&unknowns.length)captures.push({kind:'board',seconds:4,label:'RESEARCH SCOPE / DECLARED UNKNOWNS',fullInputHash:hash(JSON.stringify(unknowns)),board:unknowns.slice(0,4).map(v=>excerpt(v,180)).join('\n\n')});
  return captures;
 }
 if(stage==='script'){
  let from=0;return (result.scenes??[]).slice(0,30).map((s:any)=>{
   const duration=Number(s.durationSeconds),start=from;from+=Number.isFinite(duration)?duration:0;
   const timing=Number.isFinite(duration)?`PLANNED FILM TIME ${start.toFixed(2)}–${from.toFixed(2)}s (${duration}s). Inspection slot: 2s; not motion execution.`:undefined;
   return {kind:'board',seconds:2,label:`PLANNING BOARD ${excerpt(s.id,80)}`,fullInputHash:hash(JSON.stringify(s)),board:[timing,`Headline: ${excerpt(s.headline,160)}`,`Narration: ${excerpt(s.narration||'(music-only / none)',260)}`,`Action: ${excerpt(s.actionText??s.action,160)}`,`Visual notes: ${excerpt(s.visualDescription,400)}`].filter(Boolean).join('\n')};
  });
 }
 if(stage==='assets'){
  const all=[...(result.assets??[])];
  for(const [id,p] of [['narration',result.narrationPath],['music',result.musicPath]])if(p&&!all.some((a:any)=>a.path===p))all.push({id,path:p,kind:'audio'});
  return all.filter((a:any)=>['image','video','audio'].includes(a.kind)).slice(0,12).map((a:any)=>({path:a.path??a.file,kind:a.kind,label:`ASSET ${a.id} (${a.kind})`,seconds:a.kind==='image'?2:5}));
 }
 return (result.exports??[]).map((e:any)=>({path:e.path,kind:'video',label:`FINAL ${e.width}x${e.height}`,seconds:Number(e.durationSeconds)}));
}
async function probe(p:string){return JSON.parse((await run('ffprobe',['-v','error','-show_streams','-show_format','-of','json',p],{timeout:30000,maxBuffer:1024*1024})).stdout);}
async function boards(items:Item[],dir:string){
 if(!items.length)return;
 const {chromium}=await import('playwright-core');const browser=await chromium.launch({executablePath:await resolveRenderBrowser(),headless:true});
 try{const page=await browser.newPage({viewport:{width:960,height:960}});await page.route('**/*',r=>r.abort());
 for(let i=0;i<items.length;i++){const item=items[i]!;
 await page.setViewportSize({width:640,height:640});await page.setContent(`<html><style>body{margin:0;background:transparent}div{position:absolute;top:12px;left:12px;background:#081e18;color:white;font:20px Arial;padding:8px;max-width:600px;overflow-wrap:anywhere}</style><div>${escape(item.label)}</div></html>`);await page.screenshot({path:join(dir,`label-${i}.png`),omitBackground:true});
 if(item.kind!=='board')continue;await page.setViewportSize({width:960,height:960});
 await page.setContent(`<html><style>body{margin:0;background:#081e18;color:#eef3ed;font:26px Arial;padding:42px;box-sizing:border-box}h1{font-size:32px;color:#b5edf4;margin:0 0 25px}pre{font:23px Arial;white-space:pre-wrap;overflow-wrap:anywhere;line-height:1.35}footer{position:absolute;bottom:25px;font:19px Arial;color:#ffc49a}</style><h1>${escape(item.label)}</h1><pre>${escape(item.board)}</pre><footer>${item.label.startsWith('RESEARCH SCOPE')?'Review metadata — evidence limits, not independent product proof.':'SCRIPT: planned timing only. Motion and audio execution reviewed at EDITING.'}</footer></html>`);
 const overflow=await page.evaluate(()=>document.documentElement.scrollHeight>960||(document.querySelector('pre')?.getBoundingClientRect().bottom??0)>890);if(overflow)throw new Error(`Planning board ${item.label} exceeds readable proof viewport; shorten notes`);
 item.path=join(dir,`board-${i}.png`);await page.screenshot({path:item.path});}
 }finally{await browser.close();}
}
async function clip(item:Item,target:string,dir:string,index:number,full=false,longSide=640){
 const audio=item.kind==='audio';const still=item.kind==='image'||item.kind==='board';const info=still?null:await probe(item.path!);const seconds=full?Number(info.format.duration):Math.min(item.seconds,info?Number(info.format.duration):item.seconds);
 if(!Number.isFinite(seconds)||seconds<=0)throw new Error(`Invalid duration: ${item.label}`);
 const hasAudio=info?.streams.some((s:any)=>s.codec_type==='audio');if(full&&!hasAudio)throw new Error('Final export has no encoded audio; review cannot invent soundtrack');if(audio&&!hasAudio)throw new Error(`Audio asset has no audio: ${item.label}`);
 const vf=full&&longSide===1280?'scale=1280:1280:force_original_aspect_ratio=decrease:force_divisible_by=2,pad=max(iw\\,360):max(ih\\,360):(ow-iw)/2:(oh-ih)/2:color=0x081e18,setsar=1':'scale=640:640:force_original_aspect_ratio=decrease,pad=640:640:(ow-iw)/2:(oh-ih)/2:color=0x081e18,setsar=1';
 const args=['-v','error','-y'];
 if(audio)args.push('-f','lavfi','-i','color=c=0x081e18:s=640x640:r=24','-i',item.path!);
 else{if(still)args.push('-loop','1');args.push('-i',item.path!);if(!hasAudio)args.push('-f','lavfi','-i','anullsrc=r=48000:cl=stereo');}
 if(!full){const labelIndex=audio||!hasAudio?2:1;args.push('-loop','1','-i',join(dir,`label-${index}.png`),'-filter_complex',`[0:v]${vf}[base];[base][${labelIndex}:v]overlay=0:0[v]`);}else args.push('-vf',vf);
 args.push('-map',full?'0:v:0':'[v]','-map',audio||!hasAudio?'1:a:0':'0:a:0','-t',String(seconds),'-c:v','libx264','-preset','fast','-pix_fmt','yuv420p','-crf','28','-c:a','aac','-b:a','96k','-ar','48000','-ac','2');if(!full)args.push('-r','24');args.push('-movflags','+faststart',target);
 await run('ffmpeg',args,{timeout:180000,maxBuffer:1024*1024});return seconds;
}
export async function prepareStageReviewMedia({projectDir,stage,brief,inputs,result}:Args):Promise<ReviewMedia[]>{
 if(stage==='script'&&result.planningEvidence){
  const {planningEvidence:proof,...plan}=result;
  if(!proof||proof.storyboardSha256!==hash(JSON.stringify(plan))||typeof proof.path!=='string'||! /^[a-f0-9]{64}$/.test(proof.sha256??''))throw Error('Animated storyboard evidence does not bind the current plan');
  const bytes=await readFile(proof.path);
  if(bytes.length>22_000_000||hash(bytes)!==proof.sha256)throw Error('Animated storyboard media changed');
  const metadata=await probe(proof.path),duration=Number(metadata.format.duration),video=metadata.streams.find((s:any)=>s.codec_type==='video');
  if(!video||video.width<360||video.height<360||!Number.isFinite(duration)||duration<=0||!Number.isFinite(brief.durationSeconds)||!Number.isFinite(brief.fps)||brief.fps<=0||!metadata.streams.some((s:any)=>s.codec_type==='audio')||Math.abs(duration-brief.durationSeconds)>1/brief.fps)throw Error('Animated storyboard requires the complete bounded timeline with audio');
  return [{videoPath:proof.path,durationSeconds:duration,description:'Animated storyboard preview of the complete planned narrative, type, causal actions, transition choreography and selected instrumental music. This is script-planning evidence; final export acceptance is separately reviewed at EDITING.',limitations:['Illustrative agent workflow, not authenticated product execution.','Planning preview does not establish final export quality, measured audio mastering or audience response.']}];
 }
 // An authored asset proof can retain full music dynamics and show the actual font
 // specimens. It must bind every declared asset/font; it cannot replace a missing asset.
 if(stage==='assets'&&result.reviewEvidence){
  const proof=result.reviewEvidence;
  if(typeof proof.path!=='string'||!/^[a-f0-9]{64}$/.test(proof.sha256??'')||typeof proof.description!=='string'||proof.description.length>2000||!Array.isArray(proof.limitations)||proof.limitations.length>20||proof.limitations.some((x:any)=>typeof x!=='string'||x.length>500))throw Error('Invalid authored asset review evidence');
  const required=[...(result.assets??[]).map((a:any)=>({id:a.id,...a})),...Object.entries(result.fonts??{}).map(([id,value])=>({...(value as any),id}))];
  if(!required.length||!proof.sourceHashes||typeof proof.sourceHashes!=='object')throw Error('Asset proof needs source bindings');
  for(const asset of required)if(proof.sourceHashes[asset.id]!==asset.sha256||hash(await readFile(asset.path))!==asset.sha256)throw Error(`Asset proof source mismatch: ${asset.id}`);
  const videoPath=isAbsolute(proof.path)?proof.path:resolve(projectDir,proof.path),bytes=await readFile(videoPath);
  if(bytes.length>22_000_000||hash(bytes)!==proof.sha256)throw Error('Asset proof media hash/size mismatch');
  const metadata=await probe(videoPath),duration=Number(metadata.format.duration),video=metadata.streams.find((s:any)=>s.codec_type==='video');
  if(!video||video.width<360||video.height<360||!Number.isFinite(duration)||duration<1||duration>120||!metadata.streams.some((s:any)=>s.codec_type==='audio'))throw Error('Asset proof requires bounded video with encoded audio');
  return [{videoPath,description:proof.description,limitations:proof.limitations,durationSeconds:duration}];
 }
 const items=selectStageReviewItems(stage,result);if(!items.length)throw new Error(`No actual media available for ${stage} review`);
 const sources=[];for(const item of items){if(item.kind==='board'){sources.push({label:item.label,board:item.board,fullInputHash:item.fullInputHash});continue;}if(!item.path)throw new Error(`Missing media path: ${item.label}`);item.path=isAbsolute(item.path)?item.path:resolve(projectDir,item.path);const bytes=await readFile(item.path);if(!bytes.length)throw new Error(`Empty media: ${item.label}`);const sha256=hash(bytes);if(stage==='editing'||stage==='assets'){const entries=stage==='editing'?(result.exports??[]):(result.assets??[]);const expected=entries.find((e:any)=>(e.path??e.file)&&resolve(projectDir,e.path??e.file)===item.path)?.sha256;if(expected&&expected!==sha256)throw new Error(`${stage==='editing'?'Final export':'Asset'} SHA256 disagrees with ${stage} evidence`);}sources.push({path:item.path,sha256,label:item.label});}
 const key=hash(JSON.stringify({version:stage==='editing'?4:3,stage,sources,durations:items.map(i=>i.seconds),brief:{audioMode:brief.audioMode},planning:stage==='script'?inputs?.research?.mode:undefined}));const parent=join(projectDir,'review-media');await mkdir(parent,{recursive:true});const dest=join(parent,key),manifest=join(dest,'manifest.json');
 try{const cached=JSON.parse(await readFile(manifest,'utf8'));for(const m of cached.media){await stat(m.videoPath);if(hash(await readFile(m.videoPath))!==m.sha256)throw new Error('Review cache hash mismatch');}return cached.media.map(({sha256,...m}:any)=>m);}catch(e:any){if(e.code!=='ENOENT')throw e;}
 const temp=join(parent,`.${key}-${randomUUID()}`);await mkdir(temp);try{
 if(stage!=='editing')await boards(items,temp);const media:ReviewMedia[]=[];
 if(stage==='editing'){
 const declaredTotal=items.reduce((n,i)=>n+i.seconds,0);if(!Number.isFinite(declaredTotal)||declaredTotal>720)throw new Error('Editing review total duration exceeds 720 seconds');
 const segments:ReviewMedia[]=[];const mapping=[];let offset=0;
 for(let i=0;i<items.length;i++){const target=join(temp,`export-${i}.mp4`),single=items.length===1,source=items[i]!.path!,metadata=await probe(source),video=metadata.streams.find((v:any)=>v.codec_type==='video'),sourceAudio=metadata.streams.some((v:any)=>v.codec_type==='audio');if(!sourceAudio)throw new Error('Final export has no encoded audio; review cannot invent soundtrack');const exact=single&&source.toLowerCase().endsWith('.mp4')&&(await stat(source)).size<=22_000_000&&video?.width>=360&&video?.height>=360;let duration:number,transport:string;if(exact){duration=Number(metadata.format.duration);if(!Number.isFinite(duration)||duration<=0)throw Error('Invalid final export duration');await copyFile(source,target);if(hash(await readFile(target))!==(sources[i] as any).sha256)throw Error('Exact-source review copy SHA mismatch');transport='exact';}else{duration=await clip(items[i]!,target,temp,i,true,single?1280:640);transport=single?'1280':'640';if((await stat(target)).size>22_000_000&&single){duration=await clip(items[i]!,target,temp,i,true,640);transport='640';}}if(Math.abs(duration-items[i]!.seconds)>.1)throw new Error('Final export duration disagrees with editing evidence');const sha256=(sources[i] as any).sha256;
 mapping.push({variant:items[i]!.label.replace('FINAL ',''),sourcePath:items[i]!.path,sourceSha256:sha256,reelStartSeconds:offset,reelEndSeconds:offset+duration,exportStartSeconds:0,exportEndSeconds:duration});offset+=duration;
 segments.push({videoPath:target,description:`Complete encoded final export ${transport==='exact'?'EXACT SOURCE BYTES':transport+'px long-side transport proxy'}; original SHA256 ${sha256}`,durationSeconds:duration,limitations:transport==='exact'?['Review receives a byte-identical immutable copy of the complete source MP4 including its original audio; model temporal sampling remains provider-dependent.']:[`Full timeline and audio retained; ${transport==='1280'?'1280px long-side (minimum360px other dimension)':'640px padded fallback'} transport derivative re-encodes image/audio. Exact typography, loudness and frame timing require original-export checks.`]});}
 if(offset>720)throw new Error('Editing review total duration exceeds 720 seconds');
 if(segments.length===1)media.push(segments[0]!);else{
 const target=join(temp,'combined-exports.mp4');const args=['-v','error','-y'];for(const segment of segments)args.push('-i',segment.videoPath!);
 const filters=segments.map((segment,i)=>`[${i}:v]trim=duration=${segment.durationSeconds},setpts=PTS-STARTPTS[v${i}];[${i}:a]apad,atrim=duration=${segment.durationSeconds},asetpts=PTS-STARTPTS[a${i}]`).join(';')+';'+segments.map((_,i)=>`[v${i}][a${i}]`).join('')+`concat=n=${segments.length}:v=1:a=1[v][a]`;
 args.push('-filter_complex',filters,'-map','[v]','-map','[a]','-fps_mode','vfr','-c:v','libx264','-preset','fast','-crf','28','-pix_fmt','yuv420p','-c:a','aac','-b:a','96k','-ar','48000','-ac','2','-movflags','+faststart',target);
 await run('ffmpeg',args,{timeout:180000,maxBuffer:1024*1024});const actual=Number((await probe(target)).format.duration);if(Math.abs(actual-offset)>.1)throw new Error('Combined editing reel lost complete variant timelines');
 media.push({videoPath:target,durationSeconds:offset,description:`Sequential complete final variants. Timecodes use the REEL clock. Map to original export time by subtracting reelStartSeconds; ranges are start-inclusive/end-exclusive. EXACT_MAPPING=${JSON.stringify(mapping)}`,limitations:['All variant timelines and audio are concatenated in declared export order, not sampled or silently truncated.','Proxy variants are padded to 640x640 and re-encoded; boundaries may include codec-level audio padding. Source exports remain authoritative for precise frame/audio measurements.','This is one combined review request; findings must identify variant and mapped original-export timestamp.']});
 }
 }else{
 const clips=[];let duration=0;for(let i=0;i<items.length;i++){const target=join(temp,`clip-${i}.mp4`);duration+=await clip(items[i]!,target,temp,i);clips.push(target);}
 if(duration>60.1)throw new Error('Stage evidence reel exceeds 60 seconds');const list=join(temp,'concat.txt');await writeFile(list,clips.map(p=>`file '${p.replace(/'/g,"'\\''")}'`).join('\n'));const target=join(temp,'reel.mp4');await run('ffmpeg',['-v','error','-y','-f','concat','-safe','0','-i',list,'-c','copy','-movflags','+faststart',target],{timeout:120000,maxBuffer:1024*1024});
 const limitations=stage==='research'?['Selected source screenshots only; no market truth, unseen pages, interactions or audio established.']:stage==='script'?['PLANNING BOARDS only; fixed two-second editorial inspection slots are not proposed production timing or evidence of motion execution.','Long scene lists are sampled to first 30 boards. Each displayed section is a labelled bounded excerpt (headline160, narration260, action160, visual400 characters); complete notes must remain in textual review context. Cache binds complete scene inputs, not only displayed excerpts.']:['Representative assets only: first 12 entries; stills held two seconds, video/audio clips at most five seconds. Unselected assets and complete temporal quality are not reviewed.','Procedural production animation is not executed by this reel. Audio slates preserve selected audio samples, not final mixed soundtrack.'];
 media.push({videoPath:target,description:`${stage.toUpperCase()} local proof reel: ${items.map(i=>i.label).join(', ')}`,limitations,durationSeconds:duration});}
 const stored=[];for(const m of media){const p=m.videoPath!;if((await stat(p)).size>22_000_000)throw new Error('Review media exceeds 22MB raw transport cap');const data=await probe(p);const v=data.streams.find((s:any)=>s.codec_type==='video');if(!v||v.width<360||v.height<360)throw new Error('Review media below minimum dimensions');stored.push({...m,videoPath:join(dest,p.slice(temp.length+1)),sha256:hash(await readFile(p))});}
 await writeFile(join(temp,'manifest.json'),JSON.stringify({stage,sources,media:stored},null,2));await rename(temp,dest);return stored.map(({sha256,...m})=>m);
 }catch(e){await rm(temp,{recursive:true,force:true});throw e;}
}
