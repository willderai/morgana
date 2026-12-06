import React from 'react';
import {AbsoluteFill,Audio,Composition,OffthreadVideo,Sequence,registerRoot,staticFile,useCurrentFrame,useVideoConfig} from 'remotion';
import {PremiumWorld} from './premium-world.js';
import {PremiumWorldV4} from './premium-world-v4.js';
import {PremiumType} from './premium-type.js';
import {PremiumTypeV5} from './premium-type-v5.js';
import {PremiumAtmosphereV5} from './premium-atmosphere-v5.js';
import {ExplainerUi} from './explainer-ui.js';
import {FeatureFontLoader} from './feature-fonts.js';
import {VoiceLayer,musicSpeechGain} from './renaissance-layers.js';
const h=React.createElement;
export function PremiumFilm(props:any){
 const f=useCurrentFrame(),{width,height,fps}=useVideoConfig(),time=f/fps,beat=props.premiumPlan.beats.find((b:any)=>f>=b.from&&f<b.from+b.durationInFrames);
 const fx=props.assets?.find((a:any)=>a.id==='cut-accents');
 const smooth=(x:number)=>{const p=Math.max(0,Math.min(1,x));return p*p*(3-2*p);};
 const musicGain=(frame:number)=>{const t=frame/fps,fade=Math.min(1,t/.7,(60-t)/(props.revision===5?1.15:2.6)),dip=smooth((t-29.7)/.35)*(1-smooth((t-30.65)/.55)),breath=props.revision>=4?1-.78*dip:(t>31.8&&t<33.2?.23:1),lift=props.revision>=4?1+.16*smooth((t-50.5)/1.1):1;return Math.max(0,fade)*breath*lift*musicSpeechGain(props.alignment?.words??[],t,fps,props.revision===5?.45:.34,.68);};
 const local=beat?(f-beat.from)/fps:0,remaining=beat?(beat.from+beat.durationInFrames-f)/fps:1;
 const exposure=props.revision===5?smooth(local/(time<6?2.5:.48))*smooth(remaining/.32):1;
 const ui=props.revision===5&&time>=6&&time<12&&props.assets?.some((a:any)=>a.id==='routing-ui-landscape');
 const materialId=props.revision===5?(time<6?'hero-silk':time>=51&&time<54?'hero-light':null):null;
 const material=materialId?(props.assets?.find((a:any)=>a.id===materialId+(height>width?'-portrait':''))??props.assets?.find((a:any)=>a.id===materialId)):null;
 const materialStart=time<6?0:51,materialLength=time<6?6:3,materialLocal=time-materialStart;
 const world=h(props.revision>=4?PremiumWorldV4:PremiumWorld,{revision:props.revision,beatId:beat?.id??'hook',localTime:local,time,portrait:height>width,width,height,palette:props.premiumPlan.palette});
 return h(AbsoluteFill,{style:{background:props.premiumPlan.palette.ink}},h(FeatureFontLoader,{fonts:props.fonts}),
  props.revision===5?h('div',{style:{position:'absolute',inset:0,opacity:ui||material?0:exposure,transform:`scale(${1+(1-smooth(local/1.5))*.055})`}},world):world,
  material?h('div',{style:{position:'absolute',inset:0,opacity:smooth(materialLocal/.35)*smooth((materialLength-materialLocal)/.4)}},h(Sequence,{from:materialStart*fps,durationInFrames:materialLength*fps},h(OffthreadVideo,{src:staticFile(material.file),startFrom:materialStart===51?3*fps:0,muted:true,style:{width:'100%',height:'100%',objectFit:'cover'}})),h(AbsoluteFill,{style:{background:'linear-gradient(180deg,#001914bb,transparent 55%,#001914bb)'}})):null,
  ui?h(ExplainerUi,{assets:props.assets,time,width,height}):null,
  props.revision===5&&!material&&!ui?h(PremiumAtmosphereV5,{time,width,height,portrait:height>width,palette:props.premiumPlan.palette}):null,
  h(props.revision===5?PremiumTypeV5:PremiumType,props),h(VoiceLayer,props),
  props.music?h(Audio,{src:staticFile(props.music),volume:musicGain}):null,
  fx?h(Audio,{src:staticFile(fx.file),volume:props.revision>=4?.75:.28}):null);
}
registerRoot(()=>h(Composition,{id:'VideoStudio',component:PremiumFilm,width:1280,height:720,fps:24,durationInFrames:1440,defaultProps:{assets:[],revision:3,premiumPlan:{version:1,beats:[],palette:{ink:'#001914',forest:'#23483f',ice:'#c9fcfc',sunset:'#f59b76',marble:'#efefe9'}}},calculateMetadata:({props}:any)=>({durationInFrames:props.durationInFrames,fps:props.fps,width:props.width,height:props.height})}));
