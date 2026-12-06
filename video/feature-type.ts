import {WillderLogo} from './willder-logo.js';
import React from 'react';
import {AbsoluteFill,useCurrentFrame,useVideoConfig} from 'remotion';
import {alignedCaption} from './layout.js';
import {type FeatureFonts} from './feature-fonts.js';
const h=React.createElement;
const smooth=(x:number)=>{const t=Math.max(0,Math.min(1,x));return t*t*(3-2*t);};
export type FeatureBeat={id:string;featureIds:string[];from:number;durationInFrames:number;mechanism:string;title:string;claimIds:string[];sourceIds:string[]};
export type FeatureTypeProps={fonts:FeatureFonts;alignment?:{words?:any[]};featurePlan:{version:1;beats:FeatureBeat[];palette:{ink:string;forest:string;ice:string;sunset:string;marble:string}}};
export function FeatureType(props:FeatureTypeProps){
 const frame=useCurrentFrame(),{fps,width,height}=useVideoConfig(),portrait=height>width,unit=Math.min(width,height)/720;
 const beat=props.featurePlan.beats.find(b=>frame>=b.from&&frame<b.from+b.durationInFrames);
 const palette=props.featurePlan.palette,caption=alignedCaption(props.alignment?.words??[],frame/fps);
 if(!beat)return null;
 const local=(frame-beat.from)/fps,duration=beat.durationInFrames/fps,display=beat.id==='hook'||beat.id==='cta';
 const compact=smooth((local-.7)/.6);
 const font=(display?(portrait?50:64):(portrait?44:52)*(1-compact)+(portrait?34:36)*compact)*unit,opacity=smooth(local/.3)*(1-smooth((local-duration+.35)/.35));
 const words=beat.title.split(/\s+/);
 // Selected editorial punctuation only; every other frame retains its authored layout.
 const takeoverRanges:Record<string,[number,number,number]>={hook:[0,1.8,3],discover:[14,14.9,15.8],scope:[24,24.9,25.8],cta:[53,53.7,54.6]};
 const range=takeoverRanges[beat.id],absolute=frame/fps;
 const takeover=range&&absolute>=range[0]&&absolute<range[2]?1-smooth((absolute-range[1])/(range[2]-range[1])):0;
 const originalTop=height*(display?.08:.095+.015*compact);
 const titleTop=originalTop+(height*(portrait?.29:.30)-originalTop)*takeover;
 const heroFont=(display?(portrait?67:102):(portrait?62:86))*unit;
 const titleFont=font+(heroFont-font)*takeover;
 const align=display?'center':'left';
 const movingBody=!display&&takeover>0;
 const titleLeft=movingBody?width*(.08+.42*takeover):width*.08;
 const titleWidth=movingBody?'max-content':width*.84;

 const title=h('div',{style:{position:'absolute',left:titleLeft,width:titleWidth,maxWidth:width*.84,top:titleTop,fontFamily:display?'CrewFraunces':'CrewManrope',fontWeight:600,fontSize:titleFont,lineHeight:1.1,letterSpacing:display?'-.025em':'.01em',textAlign:align,color:palette.marble,opacity,transform:`translateX(${movingBody?-50*takeover:0}%) translateY(${(1-smooth(local/.45))*14*unit}px)`,textShadow:`0 ${2*unit}px ${8*unit}px #001914`}},...words.map((word,i)=>{const p=smooth((local-i*.075)/.3);return h('span',{key:i,style:{display:'inline-block',overflow:'hidden',verticalAlign:'bottom',marginRight:titleFont*.22}},h('span',{style:{display:'inline-block',transform:`translateY(${(1-p)*108}%)`,opacity:p}},word));}));
 const brand=beat.id==='cta'?h('div',{style:{position:'absolute',left:width*.08,width:width*.84,top:height*.32,textAlign:'center',opacity:smooth((local-.35)/.5)*(1-takeover),color:palette.marble}},h(WillderLogo,{background:'dark',width:(portrait?290:340)*unit,height:100*unit,role:'img','aria-label':'Willder'}),h('div',{style:{fontFamily:'CrewManrope',fontWeight:600,fontSize:(portrait?25:28)*unit,letterSpacing:'.04em',marginTop:12*unit}},'willder.ai')):null;
 const captions=caption?h('div',{style:{position:'absolute',top:height*.84,left:width*.08,width:width*.84,padding:`${10*unit}px ${14*unit}px`,boxSizing:'border-box',fontFamily:'CrewManrope',fontWeight:400,fontSize:(portrait?26:28)*unit,lineHeight:1.3,color:palette.marble,textAlign:'center',textShadow:`0 ${2*unit}px ${6*unit}px #001914`,background:'radial-gradient(ellipse at center,rgba(0,25,20,.88),transparent 100%)'}},caption):null;
 return h(AbsoluteFill,{style:{pointerEvents:'none'}},title,brand,captions);
}
