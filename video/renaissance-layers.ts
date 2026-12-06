import React from 'react';
import {AbsoluteFill,Audio,Img,Loop,OffthreadVideo,Sequence,staticFile,useCurrentFrame,useVideoConfig} from 'remotion';
import {alignedCaption} from './layout.js';
import {fitSourceCrop,renaissanceTriptych,renaissanceBrandRegions,knowledgePathPoint} from './renaissance-layout.js';
import {campaignSiteAsset,campaignRevocationTime} from './campaign-layout.js';
const h=React.createElement;
export const renaissancePalette={ivory:'#eee9dc',ink:'#15251d',bronze:'#a18a63'};
export type RenaissanceSoloLayer='aRoll'|'bRoll'|'effects'|'voice'|'music'|'text';
export function layerEnabled(solo:RenaissanceSoloLayer|undefined,name:RenaissanceSoloLayer){return !solo||solo===name;}
export function cueOpacity(frame:number,cue:any){const fi=cue.fadeInFrames??0,fo=cue.fadeOutFrames??0;return Math.min(fi?Math.min(1,frame/fi):1,fo?Math.min(1,(cue.durationInFrames-frame)/fo):1);}
export function musicSpeechGain(words:any[],seconds:number,fps:number,gain:number,duckDepth=.5){
 const speech=Math.max(0,...words.map((w:any)=>Math.max(0,Math.min(1,(seconds-(w.start-.12-4/fps))/(4/fps),((w.end+.12+10/fps)-seconds)/(10/fps)))));
 return gain*(1-duckDepth*speech);
}
export function cueCrop(crop:any){if(!crop)return {x:0,y:0,width:1,height:1};return crop;}
export function findAsset(props:any,cue:any,portrait:boolean){const variant=String(cue.assetId??'').replace('{variant}',portrait?'portrait':'landscape');return props.assets.find((a:any)=>a.id===variant)||props.assets.find((a:any)=>a.id===cue.assetId&&(!portrait||a.provenance?.variant==='portrait'))||campaignSiteAsset(props.assets,cue.sceneId,portrait)||props.assets.find((a:any)=>a.id===cue.assetId);}
function track(props:any,name:string,component:any){return (props.editPlan?.tracks?.[name]??[]).map((cue:any)=>h(Sequence,{key:cue.id,from:cue.from,durationInFrames:cue.durationInFrames},h(component,{props,cue})));}
export function PaperTexture(){return h('svg',{width:'100%',height:'100%',style:{position:'absolute',inset:0,opacity:.035,pointerEvents:'none'}},h('filter',{id:'renaissance-paper'},h('feTurbulence',{type:'fractalNoise',baseFrequency:.75,numOctaves:3,seed:7})),h('rect',{width:'100%',height:'100%',filter:'url(#renaissance-paper)'}));}
function Proof({props,cue}:any){const frame=useCurrentFrame(),{width,height}=useVideoConfig(),portrait=height>width,asset=findAsset(props,cue,portrait);if(!asset)return null;
 const crop=cue.treatment==='focus'?cueCrop(cue.cropVariants?.[portrait?'portrait':'landscape']??cue.crop):cueCrop(null);
 const dimensions=asset.provenance?.dimensions??{width:asset.width,height:asset.height};
 const padding=width*.015,availableWidth=width*.87-padding*2,planeHeight=height*(portrait?.62:.60),availableHeight=planeHeight-padding*2;
 const fitted=fitSourceCrop(dimensions.width,dimensions.height,availableWidth,availableHeight,crop);
 return h(AbsoluteFill,{style:{opacity:cueOpacity(frame,cue)}},h('div',{style:{position:'absolute',left:width*.065,right:width*.065,top:height*(portrait?.16:.18),height:planeHeight,padding,boxSizing:'border-box',background:'#15251d',boxShadow:'0 25px 60px #0003'}},
 h('div',{style:{position:'absolute',left:(width*.87-fitted.width)/2,top:(planeHeight-fitted.height)/2,width:fitted.width,height:fitted.height,overflow:'hidden'}},h(Img,{src:staticFile(asset.file),style:{position:'absolute',width:fitted.imageWidth,height:fitted.imageHeight,left:fitted.left,top:fitted.top}})),
 h('div',{style:{position:'absolute',bottom:-height*.035,left:0,right:0,textAlign:'center',fontFamily:'Arial, sans-serif',fontSize:Math.max(12,width*.014),color:renaissancePalette.bronze}},'Actual Willder website')));
}
export function ARollLayer(props:any){return h(AbsoluteFill,null,...track(props,'aRoll',Proof));}
function Atmosphere({props,cue}:any){const f=useCurrentFrame(),{width,height,fps}=useVideoConfig(),t=f/fps,asset=props.assets.find((a:any)=>a.id===cue.assetId),P=renaissancePalette;
 const material=cue.treatment==='abstract-video'?P.ink:cue.treatment==='mineral'?'linear-gradient(130deg,#18231d,#504536,#19271e)':['dawn','triptych'].includes(cue.treatment)?'linear-gradient(180deg,#0d281f,#6a8060 45%,#cfb780 61%,#132b21 68%)':P.ivory;
 const panels=renaissanceTriptych(t);
 return h(AbsoluteFill,{style:{background:material,opacity:cueOpacity(f,cue)}},asset?.kind==='video'?h(AbsoluteFill,{style:{opacity:cue.treatment==='abstract-video'?.40:.55,transform:`scale(${1.02+t*.006})`}},h(Loop,{durationInFrames:Math.max(1,Math.round(fps*Number(asset.durationSeconds??4))),children:h(OffthreadVideo,{src:staticFile(asset.file),muted:true,style:{width:'100%',height:'100%',objectFit:'cover'}})})):asset?.kind==='image'?h(Img,{src:staticFile(asset.file),style:{width:'100%',height:'100%',objectFit:'cover',opacity:cue.treatment==='paper'?.2:.5,transform:`scale(${1.02+t*.006})`}}):null,
 cue.treatment==='abstract-video'?h(AbsoluteFill,{style:{background:'linear-gradient(180deg,#15251dbb 0%,#15251d35 45%,#15251dbb 100%)'}}):null,
 cue.treatment==='triptych'?h(AbsoluteFill,null,
 h('div',{style:{position:'absolute',left:0,top:0,bottom:0,width:`${panels.left*100}%`,background:'#d9c698',overflow:'hidden'}},asset?.kind==='image'?h(Img,{src:staticFile(asset.file),style:{width:'100%',height:'100%',objectFit:'cover',opacity:.6,filter:'sepia(.5)'}}):null),
 h('div',{style:{position:'absolute',left:`${panels.left*100}%`,top:0,bottom:0,width:`${panels.center*100}%`,background:'linear-gradient(180deg,#0d281f,#6a8060 45%,#cfb780 61%,#132b21 68%)'}}),
 h('div',{style:{position:'absolute',right:0,top:0,bottom:0,width:`${panels.right*100}%`,background:'repeating-linear-gradient(155deg,#14261d 0px,#14261d 45px,#756346 47px,#28372a 64px)'}})):null,
 cue.treatment==='mineral'?h('div',{style:{position:'absolute',inset:0}},...Array.from({length:8},(_,i)=>h('div',{key:i,style:{position:'absolute',left:'-20%',right:'-20%',top:`${i*14}%`,height:15+i*4,transform:`rotate(-22deg) translateX(${t*4}px)`,background:'#a18a6328'}}))):null,h(PaperTexture));
}
export function BRollLayer(props:any){return h(AbsoluteFill,null,...track(props,'bRoll',Atmosphere));}
function Action({props,cue}:any){const f=useCurrentFrame(),{width,height,fps}=useVideoConfig(),t=f/fps,P=renaissancePalette;
 if(cue.treatment==='transition'){const p=f/Math.max(1,cue.durationInFrames-1),cover=Math.sin(p*Math.PI);return h(AbsoluteFill,{style:{background:P.ink,clipPath:`inset(${(1-cover)*100}% 0 0 0 round ${width*.35}px ${width*.35}px 0 0)`}});}
 const save=cue.treatment==='knowledge-save',retrieve=cue.treatment==='knowledge-retrieve',gateAction=cue.treatment==='future-gate';if(!save&&!retrieve&&!gateAction)return null;
 const scene=props.scenes.find((s:any)=>s.id===cue.sceneId),sceneStart=(scene?.from??cue.from)/fps,sceneEnd=((scene?.from??cue.from)+(scene?.frames??cue.durationInFrames))/fps;
 const closed=gateAction&&(cue.from+f)/fps>=sceneStart+campaignRevocationTime(props.alignment?.words??[],sceneStart,sceneEnd);
 const dark=(props.editPlan.tracks.bRoll??[]).some((c:any)=>(cue.from+f)>=c.from&&(cue.from+f)<c.from+c.durationInFrames&&['dawn','triptych','mineral','abstract-video'].includes(c.treatment)),color=dark?P.ivory:P.ink;
 const x0=width*.19,x1=width*.81,gate=width*.60,y=height*.48,p=Math.min(1,f/Math.max(1,cue.durationInFrames*.70)),end=closed?gate:x1;
 const packet=knowledgePathPoint(x0,end,y,height*.09,p);
 const text=(s:string,x:number,yy:number,size=width*(height>width?.034:.025))=>h('text',{x,y:yy,textAnchor:'middle',fill:color,fontFamily:'Arial, sans-serif',fontSize:size},s);
 const token=(x:number,yy:number,key:string,opacity=1)=>h('rect',{key,x:x-8,y:yy-8,width:16,height:16,rx:3,fill:P.bronze,stroke:color,opacity});
 return h(AbsoluteFill,{style:{opacity:cueOpacity(f,cue)}},h('svg',{width,height},h('path',{d:`M${x0} ${y} Q${(x0+end)/2} ${y-height*.09} ${end} ${y}`,fill:'none',stroke:P.bronze,strokeWidth:3}),token(packet.x,packet.y,'travelling'),
 text(save?'Your knowledge':retrieve?'Shared memory':'New request',x0,y-height*.12),text(save?'Shared memory':retrieve?'Your AI tools':'Delivered context',x1,y-height*.12),
 ...(!gateAction?[0,1,2].map(i=>token((save?x1:x0)+(i-1)*22,y+height*.075,`memory-${i}`,save?Math.max(.2,p):1)):[token(x1,y-height*.20,'retained')]),
 closed?h('path',{d:`M${gate} ${y-45} L${gate} ${y+45}`,stroke:color,strokeWidth:5}):null,
 gateAction?text(closed?'Refused':'Access permitted',gate,y+height*.085):text(save?'Saved for your crew':'Compatible MCP tool',width*.5,y+height*.20),
 gateAction?text('Previously delivered context remains',width*.5,y+height*.25,width*(height>width?.027:.018)):null,
 text('Conceptual illustration',width*.5,height*.77,width*(height>width?.021:.013))));
}
export function EffectsLayer(props:any){const fx=props.assets.find((a:any)=>a.id==='cut-accents'&&a.kind==='audio');return h(AbsoluteFill,null,...track(props,'effects',Action),fx?h(Audio,{src:staticFile(fx.file),volume:.28}):null);}
function TypeCue({cue,props}:any){const f=useCurrentFrame(),{width,height}=useVideoConfig(),portrait=height>width,P=renaissancePalette,global=cue.from+f;
 const dark=(props.editPlan.tracks.bRoll??[]).some((c:any)=>global>=c.from&&global<c.from+c.durationInFrames&&['dawn','triptych','mineral','abstract-video'].includes(c.treatment));
 const big=['title','cta'].includes(cue.treatment);return h('div',{style:{position:'absolute',left:width*.075,right:width*.075,top:big?height*.30:renaissanceBrandRegions(width,height).chapterTop,fontFamily:big?'Georgia, Times New Roman, serif':'Arial, sans-serif',fontSize:width*(big?(portrait?.095:.075):(portrait?.047:.028)),lineHeight:1.1,letterSpacing:big?'-.03em':'.06em',color:dark?P.ivory:P.ink,opacity:cueOpacity(f,cue),transform:`translateY(${(1-cueOpacity(f,cue))*12}px)`,textAlign:cue.treatment==='cta'?'center':'left'}},cue.text);}
export function TextLayer(props:any){const frame=useCurrentFrame(),{width,height,fps}=useVideoConfig(),P=renaissancePalette,dark=(props.editPlan.tracks.bRoll??[]).some((c:any)=>frame>=c.from&&frame<c.from+c.durationInFrames&&['dawn','triptych','mineral','abstract-video'].includes(c.treatment));
 const mark=props.assets.find((a:any)=>a.id==='brand-mark'&&a.kind==='image'),wordmark=props.assets.find((a:any)=>a.id==='brand-wordmark'&&a.kind==='image'),caption=alignedCaption(props.alignment?.words??[],frame/fps),cta=props.editPlan.tracks.text.some((c:any)=>c.treatment==='cta'&&frame>=c.from&&frame<c.from+c.durationInFrames);
 return h(AbsoluteFill,null,...track(props,'text',TypeCue),mark?h(Img,{src:staticFile(mark.file),style:{position:'absolute',left:width*.075,top:renaissanceBrandRegions(width,height).markTop,width:renaissanceBrandRegions(width,height).markSize,height:renaissanceBrandRegions(width,height).markSize,objectFit:'contain',filter:dark?'brightness(0) invert(1)':'brightness(0)'}}):null,
 cta?h('div',{style:{position:'absolute',left:width*.15,right:width*.15,top:height*.56,textAlign:'center',color:dark?P.ivory:P.ink,fontSize:width*.026}},wordmark?h(Img,{src:staticFile(wordmark.file),style:{width:'70%',height:height*.09,objectFit:'contain',filter:dark?'brightness(0) invert(1)':'brightness(0)'}}):null,h('div',{style:{marginTop:16,letterSpacing:3}},'willder.ai')):null,
 caption?h('div',{style:{position:'absolute',left:width*.075,right:width*.075,top:height*.84,height:height*.10,display:'flex',alignItems:'center',justifyContent:'center',padding:'0 14px',boxSizing:'border-box',textAlign:'center',fontFamily:'Arial, sans-serif',fontSize:Math.max(22,width*(height>width?.034:.022)),lineHeight:1.3,color:dark?P.ivory:P.ink,background:dark?'#15251daa':'#eee9dcdd'}},caption):null);
}
function Sound({props,cue,music}:any){const {fps}=useVideoConfig(),path=cue.assetId==='narration'?props.narration:cue.assetId==='music'?props.music:props.assets.find((a:any)=>a.id===cue.assetId)?.file;if(!path)return null;
 return h(Audio,{src:staticFile(path),loop:music,volume:(frame:number)=>{const global=(cue.from+frame)/fps,gain=cue.gain??(music?.14:1);return cueOpacity(frame,cue)*(music?musicSpeechGain(props.alignment?.words??[],global,fps,gain,props.featurePlan?.version===1?.646:.5):gain);}});
}
export function VoiceLayer(props:any){return h(React.Fragment,null,...track(props,'voice',(p:any)=>h(Sound,{...p,music:false})));}
export function MusicLayer(props:any){return h(React.Fragment,null,...track(props,'music',(p:any)=>h(Sound,{...p,music:true})));}

/** Explicit per-layer source selection for root-owned manifests; no provider payloads. */
export function layerSourceManifest(props:any){
 const portrait=props.height>props.width;
 const selection=(asset:any)=>asset?{assetId:asset.id,file:asset.file,sha256:asset.sha256,source:asset.source}:undefined;
 const tracks:any={};
 for(const name of ['aRoll','bRoll','effects','voice','music','text'])tracks[name]=(props.editPlan?.tracks?.[name]??[]).map((cue:any)=>({cueId:cue.id,from:cue.from,durationInFrames:cue.durationInFrames,treatment:cue.treatment,source:name==='aRoll'?selection(findAsset(props,cue,portrait)):name==='voice'?{file:props.narration,kind:'scene-scheduled-narration'}:name==='music'?{file:props.music,kind:'accepted-music'}:name==='text'?{kind:'authored-text',text:cue.text}:selection(props.assets.find((a:any)=>a.id===cue.assetId))??{kind:'deterministic-graphics'}}));
 const bed=props.assets.find((a:any)=>a.id==='cut-accents'&&a.kind==='audio');if(bed)tracks.effects.push({treatment:'accepted-full-bed-audio',from:0,durationInFrames:props.durationInFrames,source:selection(bed)});
 return tracks;
}
