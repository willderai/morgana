import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm,readFile,stat,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {createHash} from 'node:crypto';
import {selectStageReviewItems,prepareStageReviewMedia} from '../agent/lib/stage-review-media.js';
const run=promisify(execFile);
test('stage selection is bounded, labels planning honestly, and includes procedural-only audio',()=>{
 assert.equal(selectStageReviewItems('research',{sources:Array.from({length:9},(_,i)=>({id:`s${i}`,screenshotPath:`${i}.png`}))}).length,6);
 const board=selectStageReviewItems('script',{scenes:[{id:'one',headline:'Headline',narration:'Words',actionText:'Move context',visualDescription:'Notes'}]})[0]!;
 assert.match(board.label,/PLANNING BOARD/);assert.match(board.board!,/Move context/);assert.match(board.board!,/Words/);
 assert.deepEqual(selectStageReviewItems('assets',{assets:[],musicPath:'music.wav'}).map(x=>[x.kind,x.path]),[['audio','music.wav']]);
 assert.equal(selectStageReviewItems('assets',{assets:Array.from({length:20},(_,i)=>({id:i,path:'p',kind:'video'}))}).reduce((n,i)=>n+i.seconds,0),60);
});
test('missing actual media and hash mismatch fail without invented evidence',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'crew-review-media-'));try{
 await assert.rejects(prepareStageReviewMedia({projectDir:dir,stage:'research',brief:{},inputs:{},result:{sources:[]}}),/No actual media/);
 await assert.rejects(prepareStageReviewMedia({projectDir:dir,stage:'assets',brief:{},inputs:{},result:{assets:[{id:'missing',kind:'video',path:'absent.mp4'}]}}),/ENOENT/);
 }finally{await rm(dir,{recursive:true,force:true});}
});
test('real ffmpeg editing proxy preserves full duration/audio, source hash, minimum dimensions and cache identity',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'crew-review-proxy-'));try{
 const source=join(dir,'source.mp4');await run('ffmpeg',['-v','error','-f','lavfi','-i','color=c=blue:s=640x360:r=24','-f','lavfi','-i','sine=frequency=440:sample_rate=48000','-t','1','-c:v','libx264','-pix_fmt','yuv420p','-c:a','aac',source]);
 const sha256=createHash('sha256').update(await readFile(source)).digest('hex');const args={projectDir:dir,stage:'editing' as const,brief:{},inputs:{},result:{exports:[{path:source,width:640,height:360,durationSeconds:1,sha256}]}};
 const first=await prepareStageReviewMedia(args);assert.match(first[0]!.description,new RegExp(sha256));assert.equal(first[0]!.durationSeconds,1);
 const before=(await stat(first[0]!.videoPath!)).mtimeMs;const cached=await prepareStageReviewMedia(args);assert.deepEqual(cached,first);assert.equal((await stat(cached[0]!.videoPath!)).mtimeMs,before);
 const probe=JSON.parse((await run('ffprobe',['-v','error','-show_streams','-of','json',first[0]!.videoPath!])).stdout);assert.ok(probe.streams.some((x:any)=>x.codec_type==='audio'));assert.ok(probe.streams.some((x:any)=>x.width>=360&&x.height>=360));
 assert.equal(createHash('sha256').update(await readFile(source)).digest('hex'),sha256);
 await assert.rejects(prepareStageReviewMedia({...args,result:{exports:[{...args.result.exports[0],sha256:'wrong'}]}}),/SHA256/);
 const audio=join(dir,'tone.wav');await run('ffmpeg',['-v','error','-f','lavfi','-i','sine=frequency=880:sample_rate=48000','-t','1',audio]);await assert.rejects(prepareStageReviewMedia({projectDir:dir,stage:'assets',brief:{},inputs:{},result:{assets:[{id:'tone',kind:'audio',path:audio,sha256:'wrong'}]}}),/Asset SHA256/);const reel=await prepareStageReviewMedia({projectDir:dir,stage:'assets',brief:{},inputs:{},result:{assets:[],musicPath:audio}});assert.equal(reel[0]!.durationSeconds,1);assert.match(reel[0]!.limitations.join(' '),/Procedural production animation is not executed/);
 }finally{await rm(dir,{recursive:true,force:true});}
});
test('real local planning board reel is explicitly not production motion and can be reused as source screenshot evidence',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'crew-planning-proof-'));try{
 const media=await prepareStageReviewMedia({projectDir:dir,stage:'script',brief:{audioMode:'music-only'},inputs:{},result:{scenes:[{id:'human',headline:'People decide. '.repeat(40),narration:'Planning words '.repeat(150),actionText:'Launch Friday → Monday '.repeat(40),visualDescription:'Illustrative synthetic decision; next-call delivery. '.repeat(80)}]}});
 assert.equal(media[0]!.durationSeconds,2);assert.match(media[0]!.description,/PLANNING BOARD/);assert.match(media[0]!.limitations.join(' '),/not proposed production timing/);
 const {readdir}=await import('node:fs/promises');const dirs=await readdir(join(dir,'review-media'));const screenshot=join(dir,'review-media',dirs[0]!,'board-0.png');
 const research=await prepareStageReviewMedia({projectDir:dir,stage:'research',brief:{},inputs:{},result:{sources:[{id:'primary',screenshotPath:screenshot}]}});assert.match(research[0]!.description,/SOURCE primary/);assert.match(research[0]!.limitations.join(' '),/no market truth/);
 }finally{await rm(dir,{recursive:true,force:true});}
});
test('multiple full variants use one sequential reel with exact original-hash clock mapping and reject excessive duration',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'crew-multi-review-'));try{
 const exports=[];for(const [i,size,fps,hz] of [[0,'640x360',24,440],[1,'360x640',30,880]]){
 const source=join(dir,`source-${i}.mp4`);await run('ffmpeg',['-v','error','-f','lavfi','-i',`color=c=${i?'red':'blue'}:s=${size}:r=${fps}`,'-f','lavfi','-i',`sine=frequency=${hz}:sample_rate=48000`,'-t','1','-c:v','libx264','-pix_fmt','yuv420p','-c:a','aac',source]);const [width,height]=String(size).split('x').map(Number);exports.push({path:source,width,height,durationSeconds:1,sha256:createHash('sha256').update(await readFile(source)).digest('hex')});}
 assert.equal(selectStageReviewItems('editing',{exports}).length,2);
 const args={projectDir:dir,stage:'editing' as const,brief:{},inputs:{},result:{exports}};const media=await prepareStageReviewMedia(args);assert.equal(media.length,1);assert.equal(media[0]!.durationSeconds,2);
 const mapping=JSON.parse(media[0]!.description.split('EXACT_MAPPING=')[1]!);assert.deepEqual(mapping.map((m:any)=>[m.variant,m.reelStartSeconds,m.reelEndSeconds,m.sourceSha256]),[['640x360',0,1,exports[0]!.sha256],['360x640',1,2,exports[1]!.sha256]]);
 const info=JSON.parse((await run('ffprobe',['-v','error','-show_format','-show_streams','-of','json',media[0]!.videoPath!])).stdout);assert.ok(Math.abs(Number(info.format.duration)-2)<.1);assert.ok(info.streams.some((s:any)=>s.codec_type==='audio'));assert.deepEqual(await prepareStageReviewMedia(args),media);
 await assert.rejects(prepareStageReviewMedia({...args,result:{exports:exports.map(e=>({...e,durationSeconds:361}))}}),/exceeds 720/);
 }finally{await rm(dir,{recursive:true,force:true});}
});
test('planning excerpts remain bounded while hidden full-scene changes invalidate evidence identity',()=>{
 const a={id:'one',headline:'h'.repeat(300),narration:'n'.repeat(2000),actionText:'a'.repeat(500),visualDescription:'v'.repeat(3000)};
 const first=selectStageReviewItems('script',{scenes:[a]})[0]!;const second=selectStageReviewItems('script',{scenes:[{...a,visualDescription:a.visualDescription+' changed'}]})[0]!;
 assert.ok(first.board!.length<1100);assert.match(first.board!,/\[excerpt\]/);assert.equal(first.board,second.board);assert.notEqual(first.fullInputHash,second.fullInputHash);
});
test('authored full asset proof binds the submitted reel to every original asset and font',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'crew-asset-proof-'));try{
  const proof=join(dir,'proof.mp4'),font=join(dir,'font.woff2');
  await run('ffmpeg',['-v','error','-f','lavfi','-i','color=c=green:s=640x640:r=24','-f','lavfi','-i','sine=frequency=440:sample_rate=48000','-t','1','-c:v','libx264','-pix_fmt','yuv420p','-c:a','aac',proof]);
  await writeFile(font,'test font bytes');const digest=(b:Buffer)=>createHash('sha256').update(b).digest('hex'),videoHash=digest(await readFile(proof)),fontHash=digest(await readFile(font));
  const args={projectDir:dir,stage:'assets' as const,brief:{},inputs:{},result:{assets:[{id:'music-proof',kind:'video',path:proof,sha256:videoHash}],fonts:{manrope:{path:font,sha256:fontHash}},reviewEvidence:{path:proof,sha256:videoHash,description:'Actual full audio and font asset proof; not final composition.',limitations:['Test fixture only'],sourceHashes:{'music-proof':videoHash,manrope:fontHash}}}};
  const media=await prepareStageReviewMedia(args);assert.equal(media[0]!.videoPath,proof);assert.equal(media[0]!.durationSeconds,1);
  await writeFile(font,'changed font');await assert.rejects(prepareStageReviewMedia(args),/source mismatch: manrope/);
  await writeFile(font,'test font bytes');args.result.reviewEvidence.sha256='0'.repeat(64);await assert.rejects(prepareStageReviewMedia(args),/hash\/size mismatch/);
 }finally{await rm(dir,{recursive:true,force:true});}
});
test('animated script evidence binds the exact storyboard and complete encoded planning timeline',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'crew-script-animation-'));try{
  const path=join(dir,'planning.mp4');
  await run('ffmpeg',['-v','error','-f','lavfi','-i','testsrc2=s=640x360:r=24','-f','lavfi','-i','sine=frequency=220:sample_rate=48000','-t','2','-c:v','libx264','-pix_fmt','yuv420p','-c:a','aac',path]);
  const digest=(x:Buffer|string)=>createHash('sha256').update(x).digest('hex');
  const plan={scenes:[{id:'delivery',durationSeconds:2,headline:'Context arrives',actionText:'Request → selected context → delivered copy',visualDescription:'One persistent knowledge object moves to the requesting agent.'}],audioMode:'music-only'};
  const planningEvidence={path,sha256:digest(await readFile(path)),storyboardSha256:digest(JSON.stringify(plan))};
  const args={projectDir:dir,stage:'script' as const,brief:{durationSeconds:2,fps:24},inputs:{},result:{...plan,planningEvidence}};
  const media=await prepareStageReviewMedia(args);
  assert.equal(media.length,1);assert.equal(media[0]!.videoPath,path);assert.ok(Math.abs(media[0]!.durationSeconds!-2)<1/24);
  assert.match(media[0]!.description,/complete planned narrative/);assert.match(media[0]!.limitations.join(' '),/not authenticated/);
  assert.deepEqual(await prepareStageReviewMedia(args),media);
  await assert.rejects(prepareStageReviewMedia({...args,result:{...args.result,scenes:[{...plan.scenes[0],actionText:'A different outcome'}]}}),/does not bind the current plan/);
  await assert.rejects(prepareStageReviewMedia({...args,brief:{durationSeconds:3,fps:24}}),/complete bounded timeline/);
  const original=await readFile(path);await writeFile(path,Buffer.concat([original,Buffer.from('tampered')]));
  await assert.rejects(prepareStageReviewMedia(args),/media changed/);
 }finally{await rm(dir,{recursive:true,force:true});}
});
