import React from 'react';
import {AbsoluteFill,Audio,Composition,registerRoot,staticFile} from 'remotion';
import {MotionWorld} from './motion-world.js';
import {MotionType} from './motion-type.js';
import {VoiceLayer,MusicLayer,layerEnabled} from './renaissance-layers.js';
const h=React.createElement;
/** One continuously evaluated world, with independent synchronized type/audio tracks. */
export function MotionFilm(props:any){
 const fx=props.assets.find((a:any)=>a.id==='cut-accents'&&a.kind==='audio');
 const visual=!props.soloLayer||['aRoll','bRoll','effects'].includes(props.soloLayer);
 return h(AbsoluteFill,{style:{background:'#152c22'}},
  visual?h(MotionWorld,props):null,
  layerEnabled(props.soloLayer,'text')?h(MotionType,props):null,
  layerEnabled(props.soloLayer,'voice')?h(VoiceLayer,props):null,
  layerEnabled(props.soloLayer,'music')?h(MusicLayer,props):null,
  fx&&layerEnabled(props.soloLayer,'effects')?h(Audio,{src:staticFile(fx.file),volume:.28}):null);
}
registerRoot(()=>h(Composition,{id:'VideoStudio',component:MotionFilm,durationInFrames:720,fps:24,width:1280,height:720,defaultProps:{scenes:[],assets:[]},calculateMetadata:({props}:any)=>({durationInFrames:props.durationInFrames,fps:props.fps,width:props.width,height:props.height})}));
