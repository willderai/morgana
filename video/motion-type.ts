import {WillderLogo} from './willder-logo.js';
import React from 'react';
import {AbsoluteFill,useCurrentFrame,useVideoConfig} from 'remotion';
import {alignedCaption} from './layout.js';
const h=React.createElement;
const clamp=(x:number)=>Math.max(0,Math.min(1,x));
const smooth=(x:number)=>{const t=clamp(x);return t*t*(3-2*t);};
// Exact paths from accepted public Willder logo.svg; monochrome presentation only.
const markPaths=["M233.94,286.03c20.79-13.86,33.29-37.19,33.29-62.18V114.33l92.38-25.47l18.08-31.82\n\t\t\t\tL277.25,0L164.19,64.52", "M543.96,164.19H281.85V173l40.6,60.94c13.86,20.79,37.19,33.29,62.18,33.29h109.53\n\t\t\t\tl25.47,92.38l31.82,18.08l57.04-100.43L543.96,164.19z", "M438.85,279.61l-64.3,42.84c-20.8,13.86-33.29,37.19-33.29,62.18v109.53l-92.38,25.47\n\t\t\t\tl-18.08,31.82l100.43,57.04l113.06-64.52V279.61H438.85z", "M327.19,436.33l-41.16-61.78c-13.86-20.79-37.19-33.29-62.18-33.29H114.33l-25.47-92.38\n\t\t\t\tl-31.82-18.08L0,331.24L64.52,444.3h262.67V436.33z", "M277.25,0L164.19,64.52v262.95h7.54l62.2-41.44c20.79-13.86,33.29-37.19,33.29-62.18\n\t\t\t\tV114.33l92.38-25.47l18.08-31.82L277.25,0z"];
export function MotionBrandMark({size=48,color='#eee9dc'}:{size?:number;color?:string}){return h('svg',{width:size,height:size,viewBox:'0 0 608.49 608.49','aria-label':'Willder'},...markPaths.map((d,i)=>h('path',{key:i,d,fill:color})));}
export type MotionTypeProps={scenes?:Array<{id:string;headline:string}>;alignment?:{words?:any[]};timeSeconds?:number;showCaptions?:boolean;showConceptLabel?:boolean};
function revealWords(text:string,t:number,font:number,center:boolean,secondary=false){return h('div',{style:{fontFamily:secondary?'Arial,sans-serif':'Georgia,serif',fontSize:font,lineHeight:1.05,letterSpacing:secondary?'.01em':'-.035em',textAlign:center?'center':'left'}},...text.split(' ').map((word,i)=>{const p=smooth((t-i*.1)/.32);return h('span',{key:i,style:{display:'inline-block',overflow:'hidden',verticalAlign:'bottom',marginRight:font*.22}},h('span',{style:{display:'inline-block',transform:`translateY(${(1-p)*112}%)`,opacity:p}},word));}));}
/** Sparse native type overlay. World supplies continuous motion beneath this layer. */
export function MotionType(props:MotionTypeProps){
 const frame=useCurrentFrame(),{fps,width,height}=useVideoConfig(),time=props.timeSeconds??frame/fps,portrait=height>width;
 // Fixed readable foreground over local lighting avoids zero contrast at atmosphere midpoint.
 const ivory=time<5?'#152c22':'#eee9dc';const caption=alignedCaption(props.alignment?.words??[],time);
 const chapter=time<6?0:time<12?1:time<18?2:time<24?3:4;
 // MotionFilm validates five six-second scenes; canonical storyboard order owns copy.
 const fallbackTitles=['A new age of working together.','Save knowledge.','Connect your AI.','Control access.','Build what comes next.'];
 const titles=fallbackTitles.map((fallback,i)=>props.scenes?.[i]?.headline?.trim()||fallback);
 const start=[.15,6,12,18,24][chapter];const local=time-start;
 const fadeIn=smooth(local/.45);const fadeOut=chapter===0?1-smooth((time-4.2)/.8):chapter<4?1-smooth((local-5.45)/.45):1;
 const center=chapter===0||chapter===4;
 const workflow=chapter>=1&&chapter<=3;
 const baseFont=chapter===0?(portrait?58:72):workflow?(portrait?34:36):(portrait?52:62);
 const headline=h('div',{style:{position:'absolute',left:width*.08,width:width*.84,top:height*(chapter===0?.08:chapter===4?.16:.10),color:ivory,opacity:fadeIn*fadeOut,transform:`translateY(${(1-smooth(local/.55))*18}px) scale(${1+(chapter===0?-.025*smooth((time-2.8)/1.3):0)})`,transformOrigin:'center',pointerEvents:'none'}},revealWords(titles[chapter],local,baseFont,center,workflow));
 const cta=chapter===4?h('div',{style:{position:'absolute',top:height*.35,left:width*.08,width:width*.84,textAlign:'center',opacity:smooth((local-.55)/.55),color:ivory}},h(WillderLogo,{background:'dark',width:portrait?290:340,height:100,role:'img','aria-label':'Willder'}),h('div',{style:{fontFamily:'Arial,sans-serif',fontSize:portrait?25:28,letterSpacing:'.08em',marginTop:14}},'willder.ai')):null;
 const concept=props.showConceptLabel!==false&&time>=6&&time<8.8?h('div',{style:{position:'absolute',top:height*.27,left:width*.08,color:ivory,opacity:.7,fontSize:portrait?16:18,fontFamily:'Arial,sans-serif'}},'Product concept animation'):null;
 const captions=props.showCaptions!==false&&caption?h('div',{style:{position:'absolute',left:width*.08,width:width*.84,top:height*.84,minHeight:height*.075,color:ivory,fontFamily:'Arial,sans-serif',fontSize:portrait?27:29,lineHeight:1.3,textAlign:'center',textShadow:time<5?'0 1px 4px #eee9dc':'0 2px 8px #101c16',background:time<5?'transparent':'radial-gradient(ellipse at center,rgba(16,28,22,.9) 0%,rgba(16,28,22,.72) 60%,transparent 100%)',padding:'10px 12px',boxSizing:'border-box'}},caption):null;
 // Lighting follows global time; chapter changes never reset the world exposure.
 const entryShade=smooth((time-5)/.8)*(1-smooth((time-6)/2));
 const ctaShade=smooth((time-24)/1.2);
 const lighting=h(React.Fragment,null,
  h('div',{style:{position:'absolute',inset:0,background:`linear-gradient(to bottom,rgba(16,28,22,.94) 0%,rgba(16,28,22,.91) ${portrait?29:35}%,transparent ${portrait?45:53}%)`,opacity:entryShade}}),
  h('div',{style:{position:'absolute',inset:0,background:'linear-gradient(to bottom,rgba(16,28,22,.94) 0%,rgba(16,28,22,.88) 52%,rgba(16,28,22,.35) 74%,transparent 100%)',opacity:ctaShade}}));
 return h(AbsoluteFill,{style:{pointerEvents:'none'}},lighting,headline,concept,cta,captions);
}
