import React from 'react';
import {AbsoluteFill,Composition,registerRoot} from 'remotion';
import {FeatureWorld} from './feature-world.js';
import {FeatureFontLoader} from './feature-fonts.js';
import {FeatureType} from './feature-type.js';
import {VoiceLayer,MusicLayer,EffectsLayer} from './renaissance-layers.js';
const h=React.createElement;
export function FeatureFilm(props:any){return h(AbsoluteFill,null,h(FeatureFontLoader,{fonts:props.fonts}),h(FeatureWorld,props),(!props.soloLayer||props.soloLayer==='text')?h(FeatureType,props):null,(!props.soloLayer||props.soloLayer==='voice')?h(VoiceLayer,props):null,(!props.soloLayer||props.soloLayer==='music')?h(MusicLayer,props):null,(!props.soloLayer||props.soloLayer==='effects')?h(EffectsLayer,{...props,editPlan:{...props.editPlan,tracks:{...props.editPlan?.tracks,effects:[]}}}):null);}
registerRoot(()=>h(Composition,{id:'VideoStudio',component:FeatureFilm,width:1280,height:720,fps:24,durationInFrames:1440,defaultProps:{assets:[],featurePlan:{version:1,beats:[]}},calculateMetadata:({props}:any)=>({durationInFrames:props.durationInFrames,fps:props.fps,width:props.width,height:props.height})}));
