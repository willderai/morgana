import {WillderLogo} from './willder-logo.js';
import React from 'react';
import {AbsoluteFill,useCurrentFrame,useVideoConfig} from 'remotion';
import {premiumCaption} from './premium-caption.js';
const h=React.createElement;
const ease=(x:number)=>{const p=Math.max(0,Math.min(1,x));return p*p*(3-2*p);};
const names:Record<string,string>={routing:'01 / ROUTING',correctness:'02 / CORRECTNESS',connectors:'03 / CONNECTORS',access:'04 / ACCESS',coordination:'05 / COORDINATION',visibility:'06 / VISIBILITY'};
export function PremiumTypeV5(props:any){
 const f=useCurrentFrame(),{width:w,height:hh,fps}=useVideoConfig(),t=f/fps,portrait=hh>w,u=Math.min(w,hh)/720;
 const beat=props.premiumPlan.beats.find((b:any)=>f>=b.from&&f<b.from+b.durationInFrames);if(!beat)return null;
 const local=(f-beat.from)/fps,end=beat.durationInFrames/fps,P=props.premiumPlan.palette,hook=beat.id==='hook',cta=beat.id==='cta',hero=hook||cta;
 const enter=ease(local/.55),leave=1-ease((local-end+.36)/.36),settle=hero?0:ease((local-1.6)/.85),caption=premiumCaption(props.alignment?.words??[],t);
 const logo=(size:number)=>h(WillderLogo,{background:'dark',width:size*u,height:size*.2814*u,'aria-label':'Willder'});
 const titleLines=hook?['One agent remembers.','A crew needs more.']:cta?['Build what comes next.']:beat.id==='access'?['Shared context.','Clear boundaries.']:[beat.title];
 const titleSize=(hero?(portrait?58:73):(portrait?49:57))*u*(1-settle*.10);
 return h(AbsoluteFill,{style:{pointerEvents:'none',color:P.marble}},
  hook?h('div',{style:{position:'absolute',left:0,width:'100%',top:hh*.042,textAlign:'center',opacity:ease(t/.8)}},logo(137)):
  !cta?h('div',{style:{position:'absolute',right:'8%',top:hh*.043,opacity:.72}},logo(112)):null,
  !hero?h('div',{style:{position:'absolute',left:'8%',top:hh*.069,fontFamily:'CrewManrope',fontSize:12*u,fontWeight:600,letterSpacing:'.15em',color:P.sunset,opacity:enter*leave}},names[beat.id]):null,
  h('div',{style:{position:'absolute',left:'8%',width:'84%',top:hh*(hero?.143:.117),fontFamily:hero?'CrewFraunces':'CrewManrope',fontSize:titleSize,lineHeight:1.04,fontWeight:600,letterSpacing:'-.04em',textAlign:hero?'center':'left',opacity:leave,transform:`translateY(${-settle*5*u}px)`}},...titleLines.map((line:string,j:number)=>h('div',{key:j,style:{overflow:'hidden',paddingBottom:'.06em'}},h('div',{style:{transform:`translateY(${(1-ease((local-j*.16)/.65))*115}%)`,opacity:ease((local-j*.16)/.65)}},line)))),
  cta?h('div',{style:{position:'absolute',top:hh*.39,left:'8%',width:'84%',textAlign:'center',opacity:ease((local-3)/.8),transform:`translateY(${(1-ease((local-3)/.8))*18*u}px)`}},logo(portrait?395:440),h('div',{style:{fontFamily:'CrewManrope',fontWeight:600,fontSize:24*u,marginTop:22*u}},'willder.ai'),h('div',{style:{display:'inline-block',fontFamily:'CrewManrope',fontSize:18*u,marginTop:20*u,padding:`${13*u}px ${23*u}px`,border:`${u}px solid ${P.forest}`,borderRadius:32*u,color:P.ice}},'Start free during beta  →')):null,
  caption?h('div',{style:{position:'absolute',left:'9%',width:'82%',top:hh*.865,textAlign:'center',fontFamily:'CrewManrope',fontWeight:500,fontSize:(portrait?20:21)*u,lineHeight:1.32,color:P.marble,textShadow:`0 2px 10px ${P.ink}`,opacity:.92}},caption):null);
}
