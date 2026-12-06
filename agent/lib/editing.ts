import {validateBrandMotionPlan,brandMotionLayerManifest} from './brand-motion-plan.js';
import {validateMotionPromoPlan,motionPromoLayerManifest} from './motion-promo-plan.js';
import fs from 'node:fs';
import {resolveOutputRoot} from './output-root.js';
import {mkdir, readFile, writeFile, copyFile, access} from 'node:fs/promises';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {layerSourceManifest} from '../../video/renaissance-layers.js';
import {continuousLayerManifest} from './continuous-manifest.js';
import {inspectContinuousObjects,inspectFeatureObjects} from './motion-qa.js';
import {validateFeaturePlan,featureLayerManifest} from './feature-plan.js';
import {validatePremiumPlan,validatePromoPlan,premiumLayerManifest} from './premium-plan.js';
import {masterFeatureAudio} from './audio-master.js';
import {validateEditPlan} from './edit-plan.js';
import {resolveRenderBrowser} from './render-runtime.js';
import {scheduleNarrationAudio} from './narration-audio.js';
const exec = promisify(execFile);
export function buildTimeline(brief:any, storyboard:any) {
  const fps = brief.fps ?? 30;
  if (!Number.isInteger(fps) || fps < 1 || fps > 60) throw new Error('fps must be an integer from 1 to 60');
  if (!Array.isArray(storyboard.scenes) || !storyboard.scenes.length) throw new Error('Storyboard requires scenes');
  let from=0,elapsed=0; const ids = new Set();
  const scenes=storyboard.scenes.map((s:any)=>{
    if (!s.id || ids.has(s.id) || !s.headline || s.headline.length > 160 || typeof s.durationSeconds !== 'number' || !Number.isFinite(s.durationSeconds) || s.durationSeconds<=0) throw new Error('Each scene requires a unique id, headline up to 160 characters and positive duration');
    ids.add(s.id); elapsed+=s.durationSeconds; const end=Math.round(elapsed*fps),frames=end-from;
    if(frames<1)throw new Error('Each scene must occupy at least one frame');
    const result={...s,from,frames}; from=end; return result;
  });
  if (brief.durationSeconds && Math.abs(from/fps-brief.durationSeconds)>1/fps) throw new Error('Storyboard duration does not match brief');
  const variants=brief.variants ?? [{width:1280,height:720}];
  if (!variants.length || variants.some((v:any)=>!Number.isInteger(v.width)||!Number.isInteger(v.height)||v.width<240||v.height<240||v.width>3840||v.height>3840||v.width%2||v.height%2)) throw new Error('Variants require even dimensions from 240 to 3840');
  return {fps,durationInFrames:from,durationSeconds:from/fps,scenes,variants,brand:storyboard.brand??{}};
}
export function alignSceneNarration(scenes:any[],alignment:any,fps:number,options:{maxSpeechRate?:number;endPaddingSeconds?:number;edgePadding?:boolean}={}) {
  const maxRate=options.maxSpeechRate??1,padding=options.endPaddingSeconds??0;
  if(!Number.isFinite(maxRate)||maxRate<1||maxRate>1.15||!Number.isFinite(padding)||padding<0||padding>.5)throw new Error('Invalid bounded narration pacing options');
  const normalize=(value:string)=>value.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]/gu,'');
  const words=alignment?.words;
  if(!Array.isArray(words)||!words.length)throw new Error('Scene narration requires aligned words');
  const expected=scenes.map(scene=>normalize(String(scene.narration??''))).join('');
  if(words.map((word:any)=>normalize(String(word.text??''))).join('')!==expected)throw new Error('Alignment transcript does not match storyboard narration');
  let cursor=0;const segments:any[]=[],shifted:any[]=[];
  for(const scene of scenes){
    const expectedScene=normalize(String(scene.narration??''));
    if(!expectedScene)continue;
    const group:any[]=[];let text='';
    while(cursor<words.length && text.length<expectedScene.length){const word=words[cursor++];group.push(word);text+=normalize(String(word.text??''));}
    if(text!==expectedScene)throw new Error(`Alignment crosses narration scene ${scene.id}; revise transcript boundaries`);
    const wordStart=Number(group[0].start),wordEnd=Number(group.at(-1).end);
    const start=options.edgePadding?Math.max(0,wordStart-.025,Number(words[cursor-group.length-1]?.end??0)):wordStart;
    const end=options.edgePadding?Math.min(wordEnd+.06,Number(words[cursor]?.start??Infinity)):wordEnd;
    if(!Number.isFinite(start)||!Number.isFinite(end)||start<0||end<=start||group.some((word:any,index:number)=>!Number.isFinite(word.start)||!Number.isFinite(word.end)||word.end<word.start||(index>0&&word.start<group[index-1].start)))throw new Error('Invalid narration scene alignment');
    const offset=scene.narrationOffsetSeconds??0,window=scene.narrationWindowSeconds??scene.frames/fps-offset;
    if(!Number.isFinite(offset)||offset<0||!Number.isFinite(window)||window<=0||offset+window>scene.frames/fps+1e-8)throw new Error(`Invalid authored narration window for ${scene.id}`);
    const sourceDuration=end-start,available=window-padding;
    const rate=Math.max(1,sourceDuration/available),duration=sourceDuration/rate;
    if(available<=0||rate>maxRate+1e-8)throw new Error(`Narration overruns scene ${scene.id}; revise script or timing`);
    const target=scene.from/fps+offset;
    segments.push({sceneId:scene.id,start,end,target,duration,...(rate>1?{rate}:{})});
    shifted.push(...group.map((word:any)=>({...word,start:target+(word.start-start)/rate,end:target+(word.end-start)/rate})));
  }
  return {segments,alignment:{...alignment,words:shifted,source:'scene-scheduled-from-provider-alignment'}};
}
export {resolveOutputRoot};
export async function editVideo(brief:any, storyboard:any, assetPack:any, projectDir:string, options:{offline?:boolean}={}) {
  const outputDir=resolveOutputRoot(projectDir);
  if (assetPack.status === 'blocked') throw new Error('Asset generation is blocked; resolve asset unknowns before editing');
  const timeline=buildTimeline(brief,storyboard);
  const renderStyle=storyboard.renderStyle||process.env.VIDEO_STUDIO_RENDER_STYLE?.trim()||'standard';
  const renderEntries:Record<string,string>={standard:'video/index.ts',campaign:'video/campaign.ts',renaissance:'video/renaissance.ts',continuous:'video/motion-film.ts','feature-film':'video/feature-film.ts','premium-film':'video/premium-film.ts','promo-film':'video/promo-film.ts','hype-film':'video/hype-film.ts','motion-promo':'video/motion-promo-film.ts','brand-motion':'video/brand-motion-film.ts'};
  if(!Object.hasOwn(renderEntries,renderStyle))throw new Error('Unsupported render style: use standard, campaign, renaissance, continuous, feature-film, premium-film, promo-film, hype-film or motion-promo');
  const assets=assetPack.assets??[];
  if(storyboard.audioMode==='music-only'&&(assetPack.narrationPath||assetPack.alignment?.words?.length||storyboard.scenes.some((s:any)=>s.narration?.trim())))throw new Error('Music-only film contains an unexpected voice track');
  const editPlan=storyboard.editPlan?validateEditPlan(storyboard.editPlan,timeline,assets):undefined;
  if(editPlan?.visualMode==='animated-concept'&&!['continuous','feature-film','premium-film','promo-film','hype-film','motion-promo','brand-motion','new-film'].includes(renderStyle))throw new Error('Animated-concept plan requires a continuous, feature-film or premium-film renderer; legacy renderers may select reference images');
  const newFilm=renderStyle==='new-film';
  if(newFilm&&(storyboard.audioMode!=='music-only'||editPlan?.visualMode!=='animated-concept'||timeline.durationSeconds!==60))throw Error('New film requires music-only 60-second authored concept plan');
  const brandPlan=renderStyle==='brand-motion'?validateBrandMotionPlan(storyboard.brandPlan,timeline):undefined;
  if(brandPlan&&(storyboard.audioMode!=='music-only'||editPlan?.visualMode!=='animated-concept'))throw Error('Brand motion requires music-only and an authored concept plan');
  const motionPlan=renderStyle==='motion-promo'?validateMotionPromoPlan(storyboard.motionPlan,timeline):undefined;
  if(motionPlan&&(storyboard.audioMode!=='music-only'||editPlan?.visualMode!=='animated-concept'))throw Error('Motion promo requires music-only and an authored animated concept plan');
  const featurePlan=renderStyle==='feature-film'?validateFeaturePlan(storyboard.featurePlan,timeline):undefined;
  const premiumPlan=renderStyle==='premium-film'?validatePremiumPlan(storyboard.premiumPlan,timeline):['promo-film','hype-film'].includes(renderStyle)?validatePromoPlan(storyboard.premiumPlan,timeline):undefined;
  if(renderStyle==='premium-film'&&(![3,4,5].includes(storyboard.revision)||editPlan?.visualMode!=='animated-concept'))throw new Error('Premium film requires revision3–5 and an animated-concept edit plan');
  if(featurePlan&&editPlan?.visualMode!=='animated-concept')throw new Error('Feature film requires an animated-concept edit plan');
  if(renderStyle==='continuous' && (editPlan?.visualMode!=='animated-concept'||timeline.durationInFrames!==30*timeline.fps||timeline.scenes.map((s:any)=>s.id).join(',')!=='hook,scope,audit,revoke,cta'||timeline.scenes.some((s:any,i:number)=>s.from!==i*6*timeline.fps||s.frames!==6*timeline.fps||s.kind!=='motion')))throw new Error('Continuous template requires animated-concept plan and five six-second motion scenes: hook,scope,audit,revoke,cta');
  const publicDir=path.join(outputDir,'render-inputs'); await mkdir(publicDir,{recursive:true});
  const prepared=[];
  async function stage(file:string,index:string,expectedHash?:string) {
    await access(file); const name=`${index}${path.extname(file)}`,target=path.join(publicDir,name); await copyFile(file,target);
    if(expectedHash && createHash('sha256').update(await readFile(target)).digest('hex')!==expectedHash)throw new Error(`Asset integrity mismatch for ${index}; restore accepted media before editing`);
    return name;
  }
  let fonts:Record<string,string>|undefined;
  if(featurePlan||premiumPlan||motionPlan||brandPlan||newFilm){
    fonts={};
    for(const family of ['fraunces','manrope']){
      const font=assetPack.fonts?.[family];
      if(!font?.path||!/^[a-f0-9]{64}$/.test(font.sha256??''))throw new Error(`Feature film requires verified ${family} font`);
      fonts[family]=await stage(font.path,`font-${family}`,font.sha256);
    }
  }
  for (const [index,asset] of assets.entries()) {
    if (!asset.path || !['image','video','audio'].includes(asset.kind)) throw new Error(`Invalid asset ${asset.id}`);
    if (asset.sceneId && !(asset.sceneId==='all' && asset.kind==='audio') && !timeline.scenes.some((s:any)=>s.id===asset.sceneId)) throw new Error(`Unknown scene for ${asset.id}`);
    prepared.push({...asset,file:await stage(asset.path,`asset-${index}`,asset.sha256)});
  }
  let narration=assetPack.narrationPath?await stage(assetPack.narrationPath,'narration',assets.find((asset:any)=>asset.path===assetPack.narrationPath)?.sha256):null;
  const music=assetPack.musicPath?await stage(assetPack.musicPath,'music',assets.find((asset:any)=>asset.path===assetPack.musicPath)?.sha256):null;
  if (assetPack.narrationPath) {
    const {stdout}=await exec('ffprobe',['-v','error','-show_format','-of','json',assetPack.narrationPath]);
    const narrationDuration=Number(JSON.parse(stdout).format?.duration);
    if (!Number.isFinite(narrationDuration) || narrationDuration>timeline.durationSeconds+0.25) throw new Error('Narration overruns the locked storyboard; revise script or timings before editing');
  }
  const alignedWords=assetPack.alignment?.words;
  if (Array.isArray(alignedWords) && alignedWords.some((w:any)=>!Number.isFinite(w.start)||!Number.isFinite(w.end)||w.start<0||w.end<w.start||w.end>timeline.durationSeconds+0.25)) throw new Error('Caption alignment falls outside the locked timeline');

  let renderAlignment=assetPack.alignment;
  let narrationSchedule:any[]|undefined;
  if(narration && !options.offline && Array.isArray(alignedWords) && alignedWords.length){
    const scheduled=alignSceneNarration(timeline.scenes,assetPack.alignment,timeline.fps,(featurePlan||premiumPlan)?{maxSpeechRate:1.15,endPaddingSeconds:.16,edgePadding:true}:{});
    narrationSchedule=scheduled.segments;renderAlignment=scheduled.alignment;
    if(scheduled.segments.length){
      // Decode accepted staged audio, trim by observed word times and insert scene-start silence.
      // Provider media and receipts remain untouched; this is a local editing derivative.
      const scheduledName='narration-scheduled.wav';
      const measured=await scheduleNarrationAudio(path.join(publicDir,narration),path.join(publicDir,scheduledName),scheduled.segments,timeline.durationSeconds);
      await writeFile(path.join(outputDir,'narration-schedule-qa.json'),JSON.stringify(measured,null,2));
      narration=scheduledName;
    }
  }

  // Motion-only scenes are intentional; product/generated shots must have actual visual inputs.
  for (const scene of timeline.scenes) if (['ui','generated_video','product','capture','video','image','generated'].includes(scene.kind) && !prepared.some(a=>a.sceneId===scene.id && ['image','video'].includes(a.kind))) throw new Error(`Missing visual input for scene ${scene.id}`);
  const timelinePath=path.join(outputDir,'timeline.json'); await writeFile(timelinePath,JSON.stringify({...timeline,renderStyle,audioMode:storyboard.audioMode,editPlan,featurePlan,premiumPlan,motionPlan,brandPlan,revision:storyboard.revision,fonts,assets:prepared,narrationSchedule,captionMode:storyboard.audioMode==='music-only'?'authored titles; no speech captions':options.offline?'offline script preview':assetPack.alignment?.words?'aligned words':'scene-level narration subtitles'},null,2));
  const {bundle}=await import('@remotion/bundler'); const {selectComposition,renderMedia}=await import('@remotion/renderer');
  const serveUrl=await bundle({entryPoint:path.resolve(process.env.VIDEO_STUDIO_PROJECT_ROOT || process.cwd(),renderEntries[renderStyle]),outDir:path.join(outputDir,'bundle'),publicDir,webpackOverride:config=>({...config,resolve:{...config.resolve,extensionAlias:{...config.resolve?.extensionAlias,'.js':['.ts','.tsx','.js']}}})});
  const exports=[]; const checks=[]; const defects=[]; const layerManifests=[];
  // Hardware SVG compositing produced intermittent missing objects on the local GPU.
  // Use the verified software path for this continuous template and still inspect encoding.
  // This 2D composition showed intermittent tiled frames with SwiftShader on local Chrome.
  // ANGLE and PNG capture passed the encoded-frame reproduction before the full rerender.
  const chromiumOptions=newFilm?{gl:'angle' as const}:['continuous','feature-film','premium-film','promo-film','hype-film','motion-promo','brand-motion'].includes(renderStyle)?{gl:'swangle' as const}:undefined;
  const concurrency=newFilm?4:['continuous','feature-film','premium-film','promo-film','hype-film','motion-promo','brand-motion','new-film'].includes(renderStyle)?1:2;
  for (const variant of timeline.variants) {
    const inputProps={...timeline,...variant,renderStyle,audioMode:storyboard.audioMode,editPlan,featurePlan,premiumPlan,motionPlan,brandPlan,revision:storyboard.revision,fonts,assets:prepared,narration,music,alignment:renderAlignment,offline:options.offline??false};
    if(editPlan)layerManifests.push({width:variant.width,height:variant.height,tracks:newFilm?{...editPlan.tracks,implementation:'video/willder-new-film.ts',note:'Authored concept motion with exact canonical brand assets'}:brandPlan?brandMotionLayerManifest(inputProps):motionPlan?motionPromoLayerManifest(inputProps):premiumPlan?premiumLayerManifest(inputProps):featurePlan?featureLayerManifest(inputProps):renderStyle==='continuous'?continuousLayerManifest(inputProps):layerSourceManifest(inputProps)});
    const browserExecutable=await resolveRenderBrowser();
    const composition=await selectComposition({serveUrl,id:'VideoStudio',inputProps,browserExecutable,chromiumOptions});
    const outputLocation=path.join(outputDir,`video-${variant.width}x${variant.height}.mp4`);
    let renderProgress=-1;
    await renderMedia({composition,serveUrl,codec:'h264',outputLocation,inputProps,concurrency,browserExecutable,chromiumOptions,...(newFilm?{disableSharedMemoryCapture:true,imageFormat:'png' as const}:{}),...((premiumPlan||motionPlan||brandPlan||newFilm)?{crf:18}:{}),onProgress:p=>{const step=Math.floor(p.progress*10);if(step>renderProgress){renderProgress=step;console.info(`Render ${variant.width}x${variant.height}: ${step*10}%`);}}});
    if((featurePlan||premiumPlan||motionPlan||brandPlan||newFilm)&&!options.offline&&(narration||music)){
      const master=await masterFeatureAudio(outputLocation,timeline.durationSeconds);
      checks.push({name:'measured feature audio master',path:outputLocation,...master});
      if(!master.passed)defects.push({severity:'critical',message:'Feature audio master falls outside its measured loudness or true-peak bounds',path:outputLocation});
    }
    const {stdout}=await exec('ffprobe',['-v','error','-show_streams','-show_format','-of','json',outputLocation]);
    const probe=JSON.parse(stdout); const video=probe.streams.find((s:any)=>s.codec_type==='video'); const duration=Number(probe.format.duration);
    const passed=video?.width===variant.width && video?.height===variant.height && Math.abs(duration-timeline.durationSeconds)<=2/timeline.fps;
    checks.push({name:'export dimensions and duration',path:outputLocation,passed,actual:{width:video?.width,height:video?.height,durationSeconds:duration}});
    if (!passed) defects.push({severity:'critical',message:'Export dimensions or duration mismatch',path:outputLocation});
    if ((narration || music) && !probe.streams.some((s:any)=>s.codec_type==='audio')) defects.push({severity:'critical',message:'Expected audio stream missing',path:outputLocation});
    try {
      await exec('ffmpeg',['-v','error','-xerror','-i',outputLocation,'-f','null','-'],{timeout:120000,maxBuffer:1024*1024});
      checks.push({name:'full export decode',path:outputLocation,passed:true});
    }catch{
      checks.push({name:'full export decode',path:outputLocation,passed:false});
      defects.push({severity:'critical',message:'Export failed full-stream decode',path:outputLocation});
    }

    if(renderStyle==='continuous'){
      const motion=await inspectContinuousObjects(outputLocation,variant.width,variant.height,timeline.fps,timeline.durationInFrames);
      checks.push({name:'encoded continuous object stability',path:outputLocation,...motion});
      if(!motion.passed)defects.push({severity:'critical',message:'Encoded continuous objects flicker or disappear; inspect flagged frames before delivery',path:outputLocation});
    }
    if(featurePlan){
      const motion=await inspectFeatureObjects(outputLocation,variant.width,variant.height,timeline.fps,timeline.durationInFrames,featurePlan.beats);
      checks.push({name:'encoded feature object stability',path:outputLocation,...motion});
      if(!motion.passed)defects.push({severity:'critical',message:'Encoded feature objects flicker or disappear; inspect flagged frames before delivery',path:outputLocation});
    }
    exports.push({path:outputLocation,width:variant.width,height:variant.height,durationSeconds:duration,sha256:createHash('sha256').update(await readFile(outputLocation)).digest('hex')});
  }
  const qa={passed:defects.length===0,checks,defects,limitations:['Technical QA only. Factual accuracy, brand fidelity, music rights and visual readability require independent review.',...(storyboard.audioMode==='music-only'?['Music-only promotional cut uses authored titles and no narration.']:assetPack.alignment?.words ? [] : ['Captions use scene-level narration, not forced-alignment word timing.']),...(options.offline ? ['Offline captions are explicitly marked script preview.'] : [])]};
  const layerManifestPath=editPlan?path.join(outputDir,'layer-manifest.json'):undefined;
  if(layerManifestPath)await writeFile(layerManifestPath,JSON.stringify({fps:timeline.fps,durationInFrames:timeline.durationInFrames,variants:layerManifests},null,2));
  const manifestPath=path.join(outputDir,'edit-manifest.json'); const result={exports,timelinePath,renderStyle,renderRuntime:{concurrency,chromiumOptions,...(newFilm?{disableSharedMemoryCapture:true,imageFormat:'png'}:{})},qa,manifestPath,layerManifestPath,offline:options.offline??false};
  await writeFile(manifestPath,JSON.stringify(result,null,2));
  if (!qa.passed) throw new Error(`Editing QA blocked delivery: ${JSON.stringify(defects)}`);
  return result;
}
