import {WillderLogo} from './willder-logo.js';
import React from 'react';
import {AbsoluteFill,useCurrentFrame,useVideoConfig} from 'remotion';
import {premiumCaption} from './premium-caption.js';
const h=React.createElement;
const ease=(x:number)=>{const p=Math.max(0,Math.min(1,x));return p*p*(3-2*p);};
const keystones:Record<string,string>={routing:'01 / ROUTING',correctness:'02 / CORRECTNESS',connectors:'03 / CONNECTORS',access:'04 / ACCESS',coordination:'05 / COORDINATION',visibility:'06 / VISIBILITY'};
export function PremiumType(props:any){
 const f=useCurrentFrame(),{width:w,height:hh,fps}=useVideoConfig(),t=f/fps,portrait=hh>w,u=Math.min(w,hh)/720;
 const beat=props.premiumPlan.beats.find((b:any)=>f>=b.from&&f<b.from+b.durationInFrames);if(!beat)return null;
 const local=(f-beat.from)/fps,end=beat.durationInFrames/fps,P=props.premiumPlan.palette;
 const hero=beat.id==='hook'||beat.id==='cta',enter=ease(local/.55),leave=1-ease((local-end+.28)/.28);
 const font=(hero?(portrait?63:80):(portrait?51:59))*u;
 const caption=premiumCaption(props.alignment?.words??[],t);
 const title=beat.title;
 return h(AbsoluteFill,{style:{pointerEvents:'none',color:P.marble}},
  h('div',{style:{position:'absolute',left:'8%',right:'8%',top:hh*(hero?.075:.067),textAlign:hero?'center':'left',fontFamily:'CrewManrope',fontSize:12*u,fontWeight:600,letterSpacing:'.19em',color:hero?P.ice:P.sunset,opacity:enter*leave}},hero?(beat.id==='hook'?'A NEW WAY TO WORK TOGETHER':'WILLDER / SHARED MEMORY'):keystones[beat.id]),
  h('div',{style:{position:'absolute',left:'8%',width:'84%',top:hh*(hero?.135:.115),fontFamily:hero?'CrewFraunces':'CrewManrope',fontSize:font,lineHeight:1.05,fontWeight:600,letterSpacing:hero?'-.035em':'-.04em',textAlign:hero?'center':'left',opacity:leave}},...title.split(' ').map((word:string,i:number)=>{const p=ease((local-i*.045)/.42);return h('span',{key:i,style:{display:'inline-block',marginRight:'.22em',overflow:'hidden',verticalAlign:'bottom'}},h('span',{style:{display:'inline-block',transform:`translateY(${(1-p)*110}%)`,opacity:p}},word));})),
  beat.id==='cta'?h('div',{style:{position:'absolute',top:hh*.36,left:'12%',width:'76%',textAlign:'center',opacity:ease((local-.9)/.8)}},h(WillderLogo,{background:'dark',width:(portrait?380:420)*u,height:118*u,'aria-label':'Willder'}),h('div',{style:{fontFamily:'CrewManrope',fontSize:22*u,letterSpacing:'.03em',marginTop:15*u}},'willder.ai')):null,
  caption?h('div',{style:{position:'absolute',left:'9%',width:'82%',top:hh*.865,textAlign:'center',fontFamily:'CrewManrope',fontWeight:500,fontSize:(portrait?20:21)*u,lineHeight:1.32,color:P.marble,textShadow:`0 2px 10px ${P.ink}`,opacity:.9}},caption):null,
 );
}
