import {ARollLayer,BRollLayer,EffectsLayer,VoiceLayer,MusicLayer,TextLayer,layerEnabled} from './renaissance-layers.js';
import React from 'react';
import {AbsoluteFill,Audio,Composition,Img,Loop,OffthreadVideo,Sequence,interpolate,registerRoot,staticFile,useCurrentFrame,useVideoConfig} from 'remotion';
import {alignedCaption,musicVolume} from './layout.js';
import {campaignSiteAsset,campaignRevocationTime} from './campaign-layout.js';
import {renaissanceLayout,renaissanceBeat,renaissanceTriptych,renaissanceWipe} from './renaissance-layout.js';
const h=React.createElement,ivory='#eee9dc',ink='#15251d',bronze='#a18a63';
function Texture(){return h('svg',{width:'100%',height:'100%',style:{position:'absolute',inset:0,opacity:.055,pointerEvents:'none'}},h('filter',{id:'paper'},h('feTurbulence',{type:'fractalNoise',baseFrequency:.75,numOctaves:3,seed:7})),h('rect',{width:'100%',height:'100%',filter:'url(#paper)'}));}
function Causal({id,t,width,height,font,revokedAt}:any){
 const a=width*.18,b=width*.82,y=height*.66,gate=width*.60,p=Math.min(1,Math.max(0,(t-3.8)/1.7));
 const text=(s:string,x:number,yy:number)=>h('text',{x,y:yy,textAnchor:'middle',fill:ink,fontFamily:'Arial, sans-serif',fontSize:font*.85},s);
 const revoke=id==='revoke',closed=revoke&&t>=revokedAt;
 const end=closed?gate:b;
 return h('svg',{width,height,style:{position:'absolute',inset:0}},h('path',{d:`M${a} ${y} Q${width*.5} ${y-height*.06} ${end} ${y}`,fill:'none',stroke:bronze,strokeWidth:2}),h('circle',{cx:Math.min(a+(b-a)*p,end),cy:y-height*.03*Math.sin(p*Math.PI),r:5,fill:ink}),
  text(id==='scope'?'Your knowledge':id==='audit'?'Shared memory':'Future read',a,y-height*.075),text(id==='scope'?'Shared memory':id==='audit'?'Your AI tools':closed?'Refused':'Permitted',b,y-height*.075),
  ...(!revoke?[0,1,2].map(i=>h('circle',{key:i,cx:(id==='scope'?b:a)+(i-1)*10,cy:y+16,r:3,fill:bronze,opacity:id==='scope'?Math.max(.2,p):1})):[]),
  closed?h('path',{d:`M${gate} ${y-25} L${gate} ${y+25}`,stroke:ink,strokeWidth:4}):null,
  revoke?h('circle',{cx:b,cy:y-height*.14,r:5,fill:bronze}):null,
  text(revoke?'Previously delivered context remains':id==='audit'?'Compatible MCP tool':'Saved for your crew',width*.5,y+height*.07),
  h('text',{x:width*.5,y:y+height*.11,textAnchor:'middle',fill:bronze,fontFamily:'Arial, sans-serif',fontSize:font*.55},'Conceptual illustration'));
}
function Scene({scene,assets,alignment}:any){
 const frame=useCurrentFrame(),{width,height,fps}=useVideoConfig(),t=frame/fps,l=renaissanceLayout(width,height),beat=renaissanceBeat(t);
 const panels=renaissanceTriptych(t),wipe=renaissanceWipe(t,scene.frames/fps);
 const hero=['hook','cta'].includes(scene.id),site=campaignSiteAsset(assets,scene.id,l.portrait);
 const art=assets.find((a:any)=>a.sceneId===scene.id&&a.kind==='image'&&a.source==='museum-open-access')||assets.find((a:any)=>a.kind==='image'&&a.source==='museum-open-access');
 const clip=assets.find((a:any)=>a.sceneId===scene.id&&a.kind==='video')||assets.find((a:any)=>a.kind==='video');
 const mark=assets.find((a:any)=>a.id==='brand-mark'&&a.kind==='image'),wordmark=assets.find((a:any)=>a.id==='brand-wordmark'&&a.kind==='image');
 const caption=Array.isArray(alignment?.words)?alignedCaption(alignment.words,(scene.from+frame)/fps):scene.narration;
 const fade=interpolate(frame,[scene.frames-fps*.45,scene.frames],[1,0],{extrapolateLeft:'clamp'});
 const title=String(scene.headline),revokedAt=campaignRevocationTime(alignment?.words??[],scene.from/fps,(scene.from+scene.frames)/fps);
 const archRadius=width*(l.portrait?.46:.22);
 return h(AbsoluteFill,{style:{background:hero?ink:ivory,color:hero?ivory:ink,fontFamily:'Arial, sans-serif'}},
  hero&&art?h(AbsoluteFill,{style:{opacity:.70,transform:`scale(${1.02+t*.006}) translateY(${-t*.3}px)`}},h(Img,{src:staticFile(art.file),style:{width:'100%',height:'100%',objectFit:'cover'}})):null,
  hero&&!art&&clip?h(AbsoluteFill,{style:{opacity:.48,filter:'sepia(.5) saturate(.6)'}},h(Loop,{durationInFrames:Math.round(fps*Number(clip.durationSeconds??4)),children:h(OffthreadVideo,{src:staticFile(clip.file),muted:true,style:{width:'100%',height:'100%',objectFit:'cover'}})})):null,
  hero?h(AbsoluteFill,{style:{background:'linear-gradient(110deg,#10241ade 0%,#10241a25 50%,#10241a80 100%)'}}):null,
  h('div',{style:{position:'absolute',inset:0,background:hero?'radial-gradient(ellipse at 75% 15%,#ddc28a35,transparent 60%)':'radial-gradient(ellipse at 80% 0%,#ffffffcc,transparent 65%)'}}),
  scene.id==='hook'?h(AbsoluteFill,null,
   h('div',{style:{position:'absolute',left:0,top:0,bottom:0,width:`${panels.left*100}%`,overflow:'hidden',background:'#d9c698'}},art?h(Img,{src:staticFile(art.file),style:{width:'100%',height:'100%',objectFit:'cover',opacity:.7,filter:'sepia(.45)'}}):null),
   h('div',{style:{position:'absolute',left:`${panels.left*100}%`,top:0,bottom:0,width:`${panels.center*100}%`,background:'linear-gradient(180deg,#0b201c 0%,#355148 33%,#a99f73 54%,#cbb280 59%,#243b2c 66%,#10231a 100%)'}},h('div',{style:{position:'absolute',left:'-20%',right:'-20%',top:'63%',height:'80%',borderRadius:'50%',background:'#10231a',transform:`translateY(${-t*2}px)`,boxShadow:'0 -4px 32px #d4bb8150'}})),
   h('div',{style:{position:'absolute',right:0,top:0,bottom:0,width:`${panels.right*100}%`,overflow:'hidden',background:'linear-gradient(135deg,#17231d,#473f32 58%,#0b1913)'}},...Array.from({length:9},(_,i)=>h('div',{key:i,style:{position:'absolute',left:'-40%',right:'-40%',top:`${18+i*9}%`,height:8+i*3,background:i%2?'#73604755':'#a58a5b33',transform:`rotate(-22deg) translateX(${t*(i%2?3:-3)}px)`}})))):null,
  h(Texture),
  mark?h(Img,{src:staticFile(mark.file),style:{position:'absolute',left:l.margin,top:height*.045,width:width*.045,height:width*.045,objectFit:'contain',filter:hero?'brightness(0) invert(1)':'none'}}):null,
  h('div',{style:{position:'absolute',left:l.margin,right:l.margin,top:hero?height*.29:l.titleTop,fontFamily:'Georgia, Times New Roman, serif',fontSize:hero?width*(l.portrait?.105:.073):l.titleFont,lineHeight:1.08,letterSpacing:'-.03em',opacity:scene.id==='hook'?Math.max(0,Math.min(1,(t-.6)/.7)):beat.reveal,transform:`translateY(${(1-beat.reveal)*20}px)`}},title),
  !hero&&site?h('div',{style:{position:'absolute',left:l.margin,right:l.margin,top:l.planeTop,height:l.planeHeight,overflow:'hidden',borderRadius:4,clipPath:`inset(${(1-beat.reveal)*100}% 0 0 0 round ${(1-beat.reveal)*archRadius}px)`,opacity:1-beat.resolve,background:ink,boxShadow:'0 22px 45px #15251d20',transform:`perspective(${width*3}px) rotateY(${scene.id==='scope'?-2:scene.id==='audit'?2:0}deg)`}},h(Img,{src:staticFile(site.file),style:{width:'100%',height:'100%',objectFit:'contain'}}),h('div',{style:{position:'absolute',bottom:0,left:0,right:0,textAlign:'center',padding:7,background:'#15251dee',color:ivory,fontSize:l.bodyFont*.56}},'Actual Willder website')):null,
  !hero?h('div',{style:{position:'absolute',inset:0,opacity:site?beat.resolve:beat.reveal}},h(Causal,{id:scene.id,t,width,height,font:l.bodyFont,revokedAt})):null,
  h('div',{style:{position:'absolute',top:height*.26,left:`${-20+t*30}%`,width:width*.10,height:height*.5,background:'linear-gradient(90deg,transparent,#ffffff55,transparent)',transform:'rotate(20deg)',opacity:beat.light*.4,pointerEvents:'none'}}),
  scene.id==='cta'?h('div',{style:{position:'absolute',left:l.margin,right:l.margin,top:height*.55,textAlign:'center'}},wordmark?h(Img,{src:staticFile(wordmark.file),style:{width:'65%',height:height*.10,objectFit:'contain',filter:'brightness(0) invert(1)'}}):h('span',{style:{fontFamily:'Georgia, serif',fontSize:width*.1}},'Willder'),h('div',{style:{marginTop:18,fontSize:l.bodyFont,letterSpacing:3}},'willder.ai')):null,
  caption?h('div',{style:{position:'absolute',left:l.margin,right:l.margin,top:l.captionTop,height:l.captionHeight,display:'flex',alignItems:'center',justifyContent:'center',textAlign:'center',fontSize:l.bodyFont,lineHeight:1.35,color:hero?ivory:ink,background:hero?'#15251d99':'#eee9dccc',padding:'0 12px',boxSizing:'border-box'}},caption):null,
  h(AbsoluteFill,{style:{background:ink,clipPath:`inset(${(1-wipe)*100}% 0 0 0 round ${width*.35}px ${width*.35}px 0 0)`,pointerEvents:'none'}}));
}
const LegacyFilm=(props:any)=>h(AbsoluteFill,null,...props.scenes.map((s:any)=>h(Sequence,{key:s.id,from:s.from,durationInFrames:s.frames},h(Scene,{scene:s,assets:props.assets,alignment:props.alignment}))),props.assets.find((a:any)=>a.id==='cut-accents'&&a.kind==='audio')?h(Audio,{src:staticFile(props.assets.find((a:any)=>a.id==='cut-accents'&&a.kind==='audio').file),volume:.28}):null,props.narration?h(Audio,{src:staticFile(props.narration)}):null,props.music?h(Audio,{src:staticFile(props.music),loop:true,volume:(frame:number)=>musicVolume(frame,props.fps,props.durationInFrames)}):null);
export const Film=(props:any)=>props.editPlan?h(LayeredFilm,props):h(LegacyFilm,props);
function LayeredFilm(props:any){const frame=useCurrentFrame(),dark=props.editPlan.tracks.bRoll.some((cue:any)=>frame>=cue.from&&frame<cue.from+cue.durationInFrames&&['dawn','triptych','mineral','abstract-video'].includes(cue.treatment));return h(AbsoluteFill,{style:{background:dark?ink:ivory}},
 layerEnabled(props.soloLayer,'bRoll')?h(BRollLayer,props):null,
 layerEnabled(props.soloLayer,'aRoll')?h(ARollLayer,props):null,
 layerEnabled(props.soloLayer,'effects')?h(EffectsLayer,props):null,
 layerEnabled(props.soloLayer,'text')?h(TextLayer,props):null,
 layerEnabled(props.soloLayer,'voice')?h(VoiceLayer,props):null,
 layerEnabled(props.soloLayer,'music')?h(MusicLayer,props):null);}
registerRoot(()=>h(Composition,{id:'VideoStudio',component:Film,durationInFrames:900,fps:30,width:1280,height:720,defaultProps:{scenes:[],assets:[]},calculateMetadata:({props}:any)=>({durationInFrames:props.durationInFrames,fps:props.fps,width:props.width,height:props.height})}));
