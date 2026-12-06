import {campaignRevocationTime} from './campaign-layout.js';
import React from 'react';
import {AbsoluteFill,useCurrentFrame,useVideoConfig} from 'remotion';
import {worldState,projectPoint,quadraticPoint,mix,smooth,mixHex,worldTheme} from './motion-world-math.js';
const h=React.createElement;
const P={ivory:'#eee9dc',forest:'#152c22',bronze:'#a68a58',paper:'#f7f0df',line:'#8b9e8e'};
/** Continuous authored concept world. No raster/UI assets and no scene-local clocks. */
export function MotionWorld(props:any){
 const frame=useCurrentFrame(),{fps,width,height}=useVideoConfig(),revokedAt=Array.isArray(props.alignment?.words)&&props.alignment.words.some((w:any)=>w.start>=18&&w.end<=24&&String(w.text).toLowerCase().replace(/[^a-z]/g,'')==='access')?18+campaignRevocationTime(props.alignment.words,18,24):20.5,state=worldState(frame/fps,revokedAt),t=state.t;
 const showA=!props.soloLayer||props.soloLayer==='aRoll',showB=!props.soloLayer||props.soloLayer==='bRoll',showE=!props.soloLayer||props.soloLayer==='effects';
 const project=(x:number,y:number,z=0)=>projectPoint({x,y,z},state.camera,width,height);
 const polygon=(points:number[][])=>points.map(([x,y,z])=>{const p=project(x,y,z);return `${p.x},${p.y}`;}).join(' ');
 const path=(points:number[][])=>points.map(([x,y,z],i)=>{const p=project(x,y,z);return `${i?'L':'M'}${p.x} ${p.y}`;}).join(' ');
 const {atmosphere,background,foreground:ink}=worldTheme(t);
 function slab(key:string,x:number,y:number,z:number,opacity:number,assembly=1,small=false){
  const w=small?.28:.42,hh=small?.32:.54,depth=.09;
  const spread=(1-assembly)*.75,spin=(1-assembly)*.25;
  const center=project(x,y,z),shadow=project(x,y+hh+.08,z+.02);
  const corners=[[-w,-hh],[w,-hh],[w,hh],[-w,hh]];
  const face=corners.map(([a,b])=>[x+a,y+b,z]);
  const right=[[x+w,y-hh,z],[x+w,y+hh,z],[x+w+depth,y+hh,z+depth],[x+w+depth,y-hh,z+depth]];
  const lower=[[x-w,y+hh,z],[x+w,y+hh,z],[x+w+depth,y+hh,z+depth],[x-w+depth,y+hh,z+depth]];
  return h('g',{key,opacity},h('ellipse',{cx:shadow.x,cy:shadow.y,rx:center.scale*w*1.25,ry:center.scale*.045,fill:'url(#mw-shadow-soft)'}),
   h('polygon',{points:polygon(right),fill:'#715a36'}),h('polygon',{points:polygon(lower),fill:'#c3aa77'}),
   ...[0,1,2,3].map(i=>{const [cx,cy]=corners[i];return h('polygon',{key:`panel-${i}`,points:polygon([[x+(cx<0?-spread:spread),y+(cy<0?-spread:spread),z],[x+cx+(cx<0?-spread:spread),y+(cy<0?-spread:spread),z],[x+cx+(cx<0?-spread:spread),y+cy+(cy<0?-spread:spread),z],[x+(cx<0?-spread:spread),y+cy+(cy<0?-spread:spread),z]]),fill:i%2?P.paper:'#e0d5bd',stroke:P.bronze,strokeWidth:.8,opacity:.7+assembly*.3});}),
   h('polygon',{points:polygon(face),fill:'url(#mw-paper)',stroke:P.bronze,strokeWidth:1.5,opacity:assembly}),
   ...[0,1,2].map(i=>h('path',{key:`inscription-${i}`,d:path([[x-w*.6,y-hh*.40+i*hh*.32,z-.005],[x+w*.6,y-hh*.40+i*hh*.32,z-.005]]),stroke:P.bronze,strokeWidth:1.5,opacity:assembly*.7})),
   h('path',{d:path([[x-w,y-hh,z-.01],[x+w,y-hh,z-.01],[x+w,y+hh,z-.01]]),stroke:'#fff7db',fill:'none',strokeWidth:2,opacity:assembly*.65}));
 }
 function arch(key:string,x:number,y:number,z:number,opacity:number,label:string){
  const a=project(x-.62,y+.66,z),b=project(x+.62,y+.66,z),top=project(x,y-.90,z),leftSpring=project(x-.62,y-.28,z),rightSpring=project(x+.62,y-.28,z);
  const c1=project(x-.62,y-.28-.62*.5522848,z),c2=project(x-.62*.5522848,y-.90,z),c3=project(x+.62*.5522848,y-.90,z),c4=project(x+.62,y-.28-.62*.5522848,z);
  const d=`M${a.x} ${a.y} L${leftSpring.x} ${leftSpring.y} C${c1.x} ${c1.y},${c2.x} ${c2.y},${top.x} ${top.y} C${c3.x} ${c3.y},${c4.x} ${c4.y},${rightSpring.x} ${rightSpring.y} L${b.x} ${b.y}`;
  const center=project(x,y+.9,z);
  return h('g',{key,opacity},h('path',{d,fill:'none',stroke:'#071911',strokeWidth:top.scale*.08,opacity:.20,transform:'translate(10,15)'}),h('path',{d,fill:'none',stroke:P.bronze,strokeWidth:top.scale*.028,pathLength:1,strokeDasharray:1,strokeDashoffset:1-opacity}),h('path',{d,fill:'none',stroke:'#f1ddb0',strokeWidth:1,transform:'translate(-2,-2)',opacity:.65}),h('text',{x:center.x,y:Math.min(center.y,height*.77),textAnchor:'middle',fontFamily:'Arial, sans-serif',fontSize:Math.max(15,width*(height>width?.027:.015)),fill:ink,letterSpacing:1,opacity:1-smooth((t-24)/1)},label));
 }
 const origin=project(-.65,.12,.3),tool=project(1.55,.12,.3),curve={x:(origin.x+tool.x)/2,y:Math.min(origin.y,tool.y)-height*.12};
 const connection=`M${origin.x} ${origin.y} Q${curve.x} ${curve.y} ${tool.x} ${tool.y}`;
 const gate=project(state.gate.x,.10,.10),gateTop=project(state.gate.x,-.58,.10),gateBottom=project(state.gate.x,.69,.10);
 return h(AbsoluteFill,{style:{background}},
  h(AbsoluteFill,{style:{background:`radial-gradient(ellipse at ${25+t*1.1}% 18%,${mixHex('#fffaf0','#bba67a',atmosphere)}55,transparent 68%)`,opacity:.9}}),
  h('svg',{width,height,viewBox:`0 0 ${width} ${height}`,style:{position:'absolute',inset:0}},
   h('defs',null,h('radialGradient',{id:'mw-shadow-soft'},h('stop',{offset:'0%',stopColor:'#031a16',stopOpacity:.22}),h('stop',{offset:'100%',stopColor:'#031a16',stopOpacity:0})),h('linearGradient',{id:'mw-paper',x1:'0%',y1:'0%',x2:'100%',y2:'100%'},h('stop',{offset:'0%',stopColor:'#fff8e7'}),h('stop',{offset:'55%',stopColor:'#e0d2b5'}),h('stop',{offset:'100%',stopColor:'#b69e72'}))),
   showB?h('g',null,
   ...Array.from({length:11},(_,i)=>{const p=project((i-5)*.55,.85,.8);return h('path',{key:`floor-${i}`,d:path([[(i-5)*.55,.85,-1],[(i-5)*.55,.85,2]]),stroke:ink,strokeWidth:.5,opacity:.07});}),
   ...Array.from({length:7},(_,i)=>h('path',{key:`cross-${i}`,d:path([[-3,.85,i*.45-.8],[3,.85,i*.45-.8]]),stroke:ink,strokeWidth:.5,opacity:.07})),
   ...Array.from({length:5},(_,i)=>{const c=project(state.object.x,state.object.y,.2);return h('ellipse',{key:`blueprint-${i}`,cx:c.x,cy:c.y,rx:c.scale*(.65+i*.16),ry:c.scale*(.7+i*.16),fill:'none',stroke:P.bronze,strokeWidth:i===1?1.3:.55,strokeDasharray:i%2?'5 12':undefined,strokeDashoffset:-t*18,opacity:(1-smooth((t-3.5)/3))*(.28-i*.035),transform:`rotate(${t*3+i*17} ${c.x} ${c.y})`});})):null,
   showA?h('g',null,
   arch('memory',-.65,.08,.45,smooth((t-4.5)/2),'Shared memory'),
   arch('tool',1.55,.08,.45,smooth((t-10.5)/2),'Compatible MCP tool')):null,
   showE?h('g',null,
   h('path',{d:connection,fill:'none',stroke:P.bronze,strokeWidth:1.5,opacity:smooth((t-11)/1.5)*.65}),
   ...Array.from({length:7},(_,i)=>{const p=((t*.12+i*.14)%1)*(1-state.gate.closed*(1-(state.gate.x+.65)/2.20)),pt=quadraticPoint(origin,tool,curve,p);return h('circle',{key:`flow-${i}`,cx:pt.x,cy:pt.y,r:i===0?3:1.5,fill:'#e5d1a1',opacity:smooth((t-11)/1.5)*(1-state.gate.closed*.6)});})):null,
   showA?h('g',null,
   slab('original',state.object.x,state.object.y,state.object.z,1,state.assembly),
   slab('delivered',state.delivered.x,state.delivered.y,state.delivered.z,state.delivered.visible,1,true),
   h('g',{opacity:state.gate.closed},h('path',{d:`M${gateTop.x} ${gateTop.y} L${gateBottom.x} ${gateBottom.y}`,stroke:'#071811',strokeWidth:16,opacity:.18,transform:'translate(8,8)'}),h('path',{d:`M${gateTop.x} ${gateTop.y} L${gateBottom.x} ${gateBottom.y}`,stroke:P.bronze,strokeWidth:9}),h('path',{d:`M${gateTop.x-2} ${gateTop.y} L${gateBottom.x-2} ${gateBottom.y}`,stroke:'#ecdbb2',strokeWidth:2}),h('text',{x:gate.x,y:gateTop.y-20,textAnchor:'middle',fontFamily:'Arial, sans-serif',fontSize:Math.max(16,width*.018),fill:ink,opacity:1-smooth((t-24)/1)},'REFUSED')),
   slab('new-request',state.newRequest.x,state.newRequest.y,state.newRequest.z,state.newRequest.visible,1,true),
   h('g',{opacity:smooth((t-21)/1)*(1-smooth((t-24)/1))},h('text',{x:tool.x,y:tool.y-height*(height>width?.17:.23),textAnchor:'middle',fontFamily:'Arial, sans-serif',fontSize:Math.max(14,width*(height>width?.025:.014)),fill:ink},'Delivered context remains'))):null,
   showE?h('rect',{x:0,y:0,width:width*.13,height,fill:'#ffffff',opacity:.03,transform:`translate(${(-.2+t*.048)*width},0) rotate(15)`}):null),
  null);
}
