import {OffthreadVideo,Sequence,staticFile,useVideoConfig} from 'remotion';
import React from 'react';
const h=React.createElement;const ease=(x:number)=>{const t=Math.max(0,Math.min(1,x));return t*t*(3-2*t);};
const transitions=[{at:0,clear:2.3,kind:'silk'},{at:7,clear:7.8,kind:'water'},{at:13,clear:13.8,kind:'light'},{at:20,clear:20.9,kind:'silk'},{at:28,clear:30.24,kind:'silk'},{at:38,clear:38.8,kind:'light'},{at:46,clear:46.85,kind:'water'},{at:53,clear:53.8,kind:'light'}] as const;
/** One authored state drives both material cover and incoming content mask. */
export function hypeForegroundState(time:number){
 const e=transitions.find(e=>time>=Math.max(0,e.at-.45)&&time<e.clear+.25);
 if(!e)return {at:0,clear:0,cover:0,reveal:1,kind:'none',clipPath:'inset(0% 0% 0% 0%)'};
 const hold=e.at===28?30:e.at===0?1.3:e.at+.12;
 const cover=time<e.at?ease((time-e.at+.45)/.45):1-ease((time-hold)/(e.clear-hold));
 const reveal=time<e.at?1:1-cover;
 const clipPath=e.kind==='light'?`inset(0% ${cover*100}% 0% 0%)`:`inset(0% 0% ${cover*100}% 0%)`;
 return {at:e.at,clear:e.clear,cover,reveal,kind:e.kind,clipPath};
}
export function HypeForeground({time,width,height,palette:P,assets=[]}:{time:number;width:number;height:number;palette:any;assets?:any[]}){
 const {fps}=useVideoConfig(),s=hypeForegroundState(time);if(s.cover<=0)return null;const portrait=height>width,id=(s.kind==='water'?'hero-water':'hero-silk')+(portrait?'-portrait':''),texture=assets.find(a=>a.id===id&&a.kind==='video'),file=texture?.file??texture?.url;const video=file&&s.kind!=='light'?/^(https?:|data:|blob:)/.test(file)?file:staticFile(file):undefined;
 const top=height*.08,bottom=height*.80,span=bottom-top,edge=top+span*(1-s.cover),u=Math.min(width,height)/720;
 const surface=s.kind==='light'?'url(#hype-front-light)':s.kind==='water'?'url(#hype-front-water)':'url(#hype-front-silk)';
 const wave=(y:number,phase:number)=>`M-30 ${y} C${width*.18} ${y-36*u*Math.sin(phase)} ${width*.32} ${y+25*u} ${width*.5} ${y-12*u} S${width*.82} ${y-28*u*Math.cos(phase)} ${width+30} ${y+6*u}`;
 const outline=wave(edge,time*1.6)+` L${width+30} ${bottom} L-30 ${bottom} Z`;
 const geometry=h('svg',{width,height,style:{position:'absolute',inset:0,pointerEvents:'none'},'aria-hidden':true},h('defs',null,
 h('linearGradient',{id:'hype-front-silk',x1:'0%',y1:'0%',x2:'100%',y2:'35%'},h('stop',{offset:'0%',stopColor:P.ink}),h('stop',{offset:'35%',stopColor:P.forest}),h('stop',{offset:'52%',stopColor:'#416b60'}),h('stop',{offset:'67%',stopColor:P.ink}),h('stop',{offset:'100%',stopColor:P.forest})),
 h('linearGradient',{id:'hype-front-water',x1:'0%',y1:'0%',x2:'0%',y2:'100%'},h('stop',{offset:'0%',stopColor:P.ice}),h('stop',{offset:'8%',stopColor:'#4c938e'}),h('stop',{offset:'35%',stopColor:P.forest}),h('stop',{offset:'100%',stopColor:P.ink})),
 h('linearGradient',{id:'hype-front-light',x1:'0%',y1:'0%',x2:'100%',y2:'0%'},h('stop',{offset:'0%',stopColor:P.ink}),h('stop',{offset:'70%',stopColor:P.forest}),h('stop',{offset:'96%',stopColor:P.sunset}),h('stop',{offset:'100%',stopColor:P.marble})),
 h('clipPath',{id:'hype-front-clip'},h('path',{d:outline}))),
 s.kind==='light'?h('g',null,h('rect',{x:width*(1-s.cover),y:top,width:width*s.cover,height:span,fill:surface}),h('rect',{x:width*(1-s.cover)-2*u,y:top,width:3*u,height:span,fill:P.sunset})):h('g',null,h('path',{d:outline,fill:surface}),h('g',{clipPath:'url(#hype-front-clip)'},...Array.from({length:s.kind==='silk'?24:10},(_,i)=>h('path',{key:i,d:wave(edge+i*(s.kind==='silk'?16:28)*u,time*1.2+i*.48),fill:'none',stroke:i%3===0?P.ice:P.ink,strokeWidth:(s.kind==='silk'?11:4)*u,opacity:i%3===0?.09:.22}))),h('path',{d:wave(edge,time*1.6),fill:'none',stroke:s.kind==='water'?P.ice:P.sunset,strokeWidth:(s.kind==='water'?4:1.5)*u,opacity:.75})));
 return h(React.Fragment,null,geometry,video?h('div',{style:{position:'absolute',inset:0,overflow:'hidden',clipPath:`polygon(0% ${edge/height*100}%,100% ${(edge+6*u)/height*100}%,100% 80%,0% 80%)`,opacity:.90}},h(Sequence,{from:Math.round(Math.max(0,s.at-.45)*fps),durationInFrames:Math.ceil((s.clear-Math.max(0,s.at-.45)+.3)*fps),layout:'none'},h(OffthreadVideo,{src:video,muted:true,style:{position:'absolute',inset:0,width:'100%',height:'100%',objectFit:'cover',transform:'scale(1.6)',objectPosition:'20% 20%'}})),h('div',{style:{position:'absolute',inset:0,background:`linear-gradient(180deg,${P.ink}22,transparent 45%,${P.ink}88)`}})):null,video?h('svg',{width,height,style:{position:'absolute',inset:0}},h('path',{d:wave(edge,time*1.6),fill:'none',stroke:s.kind==='water'?P.ice:P.sunset,strokeWidth:(s.kind==='water'?4:2)*u,opacity:.8})):null);
}
