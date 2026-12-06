import React from 'react';
import {AbsoluteFill, Audio, Composition, Img, OffthreadVideo, Sequence, interpolate, registerRoot, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {shotLayout,alignedCaption,musicVolume} from './layout.js';
const h = React.createElement;
const Shot = ({scene, media, brand, alignment, offline}: any) => {
  const frame = useCurrentFrame(); const {width, height, fps} = useVideoConfig();
  const {portrait,headlineBox,mediaBox,captionBox,headlineFont,captionFont}=shotLayout(width,height,scene.headline);
  const time = (scene.from + frame) / fps;
  const words = alignment?.words;
  const active = Array.isArray(words) ? alignedCaption(words,time) : '';
  const caption = offline ? `Script preview: ${scene.narration || ''}` : (active || (!words ? scene.narration : ''));
  const progress=frame/Math.max(1,scene.frames-1);
  const camera={transform:`translateX(${(progress-.5)*.8}%) scale(${1.01+progress*.015})`};
  const opacity = interpolate(frame, [0, Math.max(1, fps * .3)], [0, 1], {extrapolateRight:'clamp'});
  return h(AbsoluteFill, {style:{background:brand.backgroundColor || '#10121c', color:brand.textColor || '#ffffff', fontFamily:'Arial, Helvetica, sans-serif', padding:Math.round(width*.07), justifyContent:'center', opacity}},
    media ? (media.kind === 'video' ? h(OffthreadVideo, {src:staticFile(media.file), muted:true, style:{position:'absolute',...mediaBox,objectFit:'contain'}}) : h('div',{style:{position:'absolute',...mediaBox,overflow:'hidden'}},h(Img, {src:staticFile(media.file), style:{width:'100%',height:'100%',objectFit:scene.kind==='ui'?'cover':'contain',objectPosition:scene.kind==='ui'?(portrait?'20% 40%':'center 40%'):'center',...camera}}))) : null,
    h('div',{style:{position:'absolute',...headlineBox,top:media?headlineBox.top:height*.30,fontSize:headlineFont,fontWeight:700,lineHeight:1.1,overflowWrap:'break-word',borderLeft:`6px solid ${brand.primaryColor || '#a3a1ff'}`,paddingLeft:width*.025}},scene.headline),
    offline ? h('div',{style:{position:'absolute',right:'7%',top:portrait?'18%':'24%',fontSize:Math.max(12,Math.round(width*.025)),fontWeight:600,color:'#c4b5fd',letterSpacing:1}},'OFFLINE PIPELINE TEST') : null,
    caption ? h('div',{style:{position:'absolute',...captionBox,fontSize:captionFont,lineHeight:1.3,textAlign:'center',background:'#000b',padding:'8px 12px',boxSizing:'border-box',borderRadius:12,display:'flex',alignItems:'center',justifyContent:'center'}},caption) : null);
};
const Video = (props:any) => h(AbsoluteFill, null,
  ...props.scenes.map((scene:any)=>h(Sequence,{key:scene.id,from:scene.from,durationInFrames:scene.frames},h(Shot,{scene,media:props.assets.find((a:any)=>a.sceneId===scene.id && ['image','video'].includes(a.kind)),brand:props.brand,alignment:props.alignment,offline:props.offline}))),
  props.narration ? h(Audio,{src:staticFile(props.narration)}) : null,
  props.music ? h(Audio,{src:staticFile(props.music),loop:true,volume:(frame:number)=>musicVolume(frame,props.fps,props.durationInFrames)}) : null);
const Root = () => h(Composition,{id:'VideoStudio',component:Video,durationInFrames:60,fps:30,width:1280,height:720,defaultProps:{scenes:[],assets:[],brand:{}},calculateMetadata:({props}:any)=>({durationInFrames:props.durationInFrames,fps:props.fps,width:props.width,height:props.height})});
registerRoot(Root);
