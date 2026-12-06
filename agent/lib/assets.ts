import { mkdir, writeFile, copyFile, access, readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { join, extname } from 'node:path';
import { runMedia, type MediaRequest } from './providers/media.js';
import {textProvider} from './text-router.js';

export type Asset = {id:string;sceneId:string;kind:'image'|'video'|'audio';path:string;source:string;provider?:string;model?:string;reservedUsd?:number;sha256?:string;provenance?:unknown};
export type AssetManifest = {assets:Asset[];narrationPath?:string;musicPath?:string;alignment?:unknown;status:'complete'|'blocked';unknowns?:string[]};
const escape=(s:string)=>s.replace(/[<>&"']/g,c=>({'<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;',"'":'&apos;'}[c]!));
function silence(seconds:number){
  const samples=Math.ceil(seconds*24000),buffer=Buffer.alloc(44+samples*2);
  buffer.write('RIFF',0);buffer.writeUInt32LE(36+samples*2,4);buffer.write('WAVEfmt ',8);buffer.writeUInt32LE(16,16);buffer.writeUInt16LE(1,20);buffer.writeUInt16LE(1,22);buffer.writeUInt32LE(24000,24);buffer.writeUInt32LE(48000,28);buffer.writeUInt16LE(2,32);buffer.writeUInt16LE(16,34);buffer.write('data',36);buffer.writeUInt32LE(samples*2,40);return buffer;
}

/** Stage 3: exact UI sources are copied, motion remains deterministic, paid assets reserve budget before submission. */
export async function generateAssets(brief:any, storyboard:any, projectDir:string, options:{offline?:boolean}={}):Promise<AssetManifest>{
  const dir=join(projectDir,'media');await mkdir(dir,{recursive:true});
  const assets:Asset[]=[],unknowns:string[]=[];
  const openrouter=textProvider()==='openrouter';
  const scenes=storyboard.scenes??[];
  let narrationPath:string|undefined,musicPath:string|undefined,alignment:unknown;
  const media=async(request:MediaRequest,id:string,sceneId:string,kind:Asset['kind'])=>{
    try{
      const estimate=Number(process.env[`VIDEO_STUDIO_${request.kind.toUpperCase()}_MAX_COST_USD`]);
      const result=await runMedia(request,dir,{budgetUsd:Number(brief.maxProductionSpendUsd??0),estimateUsd:estimate});
      if(result.path)assets.push({id,sceneId,kind,path:result.path,source:'generated',provider:result.request.provider,model:result.request.model,reservedUsd:result.reservedUsd,sha256:result.sha256,provenance:{request:result.request,taskId:result.taskId,costBasis:'conservative reservation, not measured billing'}});
      return result;
    }catch(error){unknowns.push(`${id}: ${error instanceof Error?error.message:String(error)}`);return undefined;}
  };
  for(const scene of scenes){
    const id=String(scene.id);
    if(!/^[a-zA-Z0-9_-]+$/.test(id)){unknowns.push('Unsafe scene ID');continue;}
    const sourcePath=scene.sourcePath??scene.assetPath;
    if(scene.kind==='ui'&&sourcePath){
      try{await access(sourcePath);const path=join(dir,`${id}${extname(sourcePath)}`);await copyFile(sourcePath,path);assets.push({id,sceneId:id,kind:extname(path)==='.mp4'||extname(path)==='.webm'?'video':'image',path,source:'research-capture',provenance:{sourcePath,sourceIds:scene.sourceIds}});}catch{unknowns.push(`${id}: UI source capture missing`);}continue;
    }
    if(scene.kind==='ui'&&!options.offline){unknowns.push(`${id}: exact UI sourcePath required; UI cannot be generated`);continue;}
    if(options.offline||scene.kind==='motion'){
      const path=join(dir,`${id}.svg`);
      const token=(value:unknown,fallback:string)=>typeof value==='string'&&/^#[0-9a-f]{6}$/i.test(value)?value:fallback;
      const color=token(storyboard.brand?.primaryColor,'#7c5cff'),background=token(storyboard.brand?.backgroundColor,'#12131a'),text=token(storyboard.brand?.textColor,'#ffffff');
      const font=['sans-serif','serif','monospace'].includes(storyboard.brand?.fontFamily)?storyboard.brand.fontFamily:'sans-serif';
      await writeFile(path,`<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="720" viewBox="0 0 1280 720"><rect width="1280" height="720" fill="${background}"/><circle cx="1100" cy="140" r="260" fill="${color}" opacity="0.18"/><rect x="80" y="115" width="80" height="8" rx="4" fill="${color}"/><text x="80" y="240" fill="${text}" font-family="${font}" font-size="52">${escape(String(scene.headline??'Product story').slice(0,42))}</text><text x="80" y="610" fill="#aaa" font-family="${font}" font-size="20">${options.offline?'OFFLINE FIXTURE · synthetic artwork':'Brand motion plate'}</text></svg>`);
      assets.push({id,sceneId:id,kind:'image',path,source:options.offline?'offline-fixture':'deterministic-motion',provenance:{fixture:!!options.offline,visualDescription:scene.visualDescription}});
    }else if(scene.kind==='image'){
      await media({provider:openrouter?'openrouter':'google',kind:'image',model:openrouter?(process.env.OPENROUTER_IMAGE_MODEL?.trim()||'google/gemini-nano-banana-2.1'):(process.env.NANO_BANANA_MODEL?.trim()||'gemini-nano-banana-2.1'),prompt:String(scene.visualDescription)},id,id,'image');
    }else if(scene.kind==='generated_video'){
      const seconds=Number(scene.durationSeconds);
      if(!Number.isFinite(seconds)||seconds<4||seconds>30){unknowns.push(`${id}: Seedance duration must be between 4 and 30 seconds`);continue;}
      const model=openrouter?(process.env.OPENROUTER_VIDEO_MODEL?.trim()||'bytedance/seedance-2.5'):(process.env.SEEDANCE_MODEL?.trim()||'seedance2_5');
      const resolution=(process.env.OPENROUTER_VIDEO_RESOLUTION?.trim()||(model==='x-ai/grok-imagine-video-1.5-lite'?'480p':'720p')) as MediaRequest['resolution'];
      await media({provider:openrouter?'openrouter':'runway',kind:'video',model,prompt:String(scene.visualDescription),durationSeconds:seconds,...(openrouter?{resolution}:{})},id,id,'video');
    }else unknowns.push(`${id}: unsupported scene kind`);
  }
  const narration=scenes.map((s:any)=>s.narration??'').filter(Boolean).join(' ');
  const duration=scenes.reduce((n:number,s:any)=>n+Number(s.durationSeconds??0),0);
  if(options.offline){
    narrationPath=join(dir,'fixture-silence.wav');await writeFile(narrationPath,silence(Math.max(1,duration)));
    assets.push({id:'narration',sceneId:'all',kind:'audio',path:narrationPath,source:'offline-fixture',provenance:{fixture:true,description:'Silent WAV timing fixture; not synthesized speech'}});
    let cursor=0;alignment={words:scenes.flatMap((s:any)=>{const words=String(s.narration??'').split(/\s+/).filter(Boolean),step=Number(s.durationSeconds)/Math.max(1,words.length);const result=words.map((text:string,i:number)=>({text,start:cursor+i*step,end:cursor+(i+1)*step}));cursor+=Number(s.durationSeconds);return result;}),source:'offline-fixture'};
  }else{
    if(narration){
      const routedVoice=openrouter&&brief.voiceSettings===undefined;
      const result=await media({provider:routedVoice?'openrouter':'elevenlabs',kind:'voice',model:routedVoice?(process.env.OPENROUTER_VOICE_MODEL?.trim()||'elevenlabs/eleven-multilingual-v2'):(process.env.ELEVENLABS_VOICE_MODEL?.trim()||'eleven_multilingual_v2'),voiceId:routedVoice?(process.env.OPENROUTER_VOICE_ID?.trim()||process.env.ELEVENLABS_VOICE_ID):process.env.ELEVENLABS_VOICE_ID,prompt:narration,...(brief.voiceSettings!==undefined?{voiceSettings:brief.voiceSettings}:{})},'narration','all','audio');
      narrationPath=result?.path;
      if(narrationPath){const aligned=await media({provider:'elevenlabs',kind:'alignment',model:'forced-alignment',prompt:narration,audioPath:narrationPath},'alignment','all','audio');alignment=aligned?.result;const i=assets.findIndex(a=>a.id==='alignment');if(i>=0)assets.splice(i,1);}
    }
    if(brief.music!==false){const musicResult=await media({provider:'elevenlabs',kind:'music',model:process.env.ELEVENLABS_MUSIC_MODEL?.trim()||'music_v2_5',prompt:brief.musicPrompt??'Subtle instrumental technology product background; no vocals',durationSeconds:Math.max(3,duration)},'music','all','audio');musicPath=musicResult?.path;}
  }
  for(const asset of assets){if(!asset.sha256)asset.sha256=createHash('sha256').update(await readFile(asset.path)).digest('hex');}
  return {assets,narrationPath,musicPath,alignment,status:unknowns.length?'blocked':'complete',...(unknowns.length?{unknowns}:{})};
}
