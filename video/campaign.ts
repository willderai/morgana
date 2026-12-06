import React from 'react';
import {AbsoluteFill,Audio,Composition,Img,Loop,OffthreadVideo,Sequence,interpolate,registerRoot,staticFile,useCurrentFrame,useVideoConfig} from 'remotion';
import {alignedCaption,musicVolume} from './layout.js';
import {campaignLayout,campaignPhase,campaignRevocationTime,campaignSiteAsset,campaignSitePhase} from './campaign-layout.js';
const h=React.createElement;
const mint='#bff5df',cream='#f3f0e7',green='#031a16';
const defaults:Record<string,string>={hook:'Who can read what?',scope:'Context with boundaries.',audit:'Reads. Refusals. Recorded.',revoke:'Take control back.',cta:'Build your crew.'};
function Network({frame,fps,width,height,id}:any){
 const t=frame/fps,portrait=height>width;
 const center={x:width*.50,y:height*.55};
 const nodes=Array.from({length:10},(_,i)=>{
  const angle=i*Math.PI*2/10+t*.055,radiusX=width*(portrait?.40:.43),radiusY=height*(portrait?.19:.30);
  return {x:center.x+Math.cos(angle)*radiusX+Math.sin(t*.7+i)*width*.014,y:center.y+Math.sin(angle)*radiusY+Math.cos(t*.5+i)*height*.012};
 });
 const revoked=id==='revoke'&&t>=3;
 return h('svg',{width,height,viewBox:`0 0 ${width} ${height}`,style:{position:'absolute',inset:0,opacity:.78}},
  h('defs',null,h('filter',{id:'bloom'},h('feGaussianBlur',{stdDeviation:4})),h('radialGradient',{id:'pulse'},h('stop',{offset:'0%',stopColor:mint,stopOpacity:.38}),h('stop',{offset:'100%',stopColor:mint,stopOpacity:0}))),
  h('circle',{cx:center.x,cy:center.y,r:width*(.18+.018*Math.sin(t*1.5)),fill:'url(#pulse)'}),
  ...nodes.flatMap((node,i)=>{
   const active=!revoked||i>4;
   const ignite=Math.max(0,Math.min(1,(t-i*.08)*2));
   const controlX=(node.x+center.x)/2+Math.sin(i)*width*.10,controlY=(node.y+center.y)/2+Math.cos(i)*height*.09;
   const p=(t*(.17+(i%3)*.03)+i*.13)%1;
   const x=(1-p)*(1-p)*center.x+2*(1-p)*p*controlX+p*p*node.x;
   const y=(1-p)*(1-p)*center.y+2*(1-p)*p*controlY+p*p*node.y;
   const d=`M${center.x},${center.y} Q${controlX},${controlY} ${node.x},${node.y}`;
   return [h('path',{key:`line-${i}`,d,fill:'none',stroke:mint,strokeWidth:1,opacity:active?.24:.055}),h('path',{key:`trail-${i}`,d,fill:'none',stroke:mint,strokeWidth:2,strokeDasharray:'12 130',strokeDashoffset:-t*45-i*20,opacity:active?.35:0}),h('circle',{key:`glow-${i}`,cx:x,cy:y,r:8,fill:mint,filter:'url(#bloom)',opacity:active?.7:0}),h('circle',{key:`signal-${i}`,cx:x,cy:y,r:2.3,fill:cream,opacity:active?1:0}),h('circle',{key:`node-${i}`,cx:node.x,cy:node.y,r:4+(i%2),fill:green,stroke:mint,strokeWidth:1.2,opacity:(active?.8:.18)*ignite})];
  }),
  ...Array.from({length:18},(_,i)=>h('circle',{key:`dust-${i}`,cx:((i*.071+t*.003)%1)*width,cy:((i*.173-t*.008+10)%1)*height,r:i%3?1:2,fill:mint,opacity:.13+(i%4)*.04})),
  h('circle',{cx:center.x,cy:center.y,r:12+Math.sin(t*2)*2,fill:green,stroke:mint,strokeWidth:1.5}));
}
function Mechanism({id,t,width,height,bodyFont,revokedAt,hybrid}:any){
 const x0=width*.15,x1=width*.85,gate=width*.58;
 const text=(value:string,x:number,y:number,color=mint,size=bodyFont)=>h('text',{x,y,fill:color,fontFamily:'Arial, Helvetica, sans-serif',fontSize:size,textAnchor:'middle'},value);
 const rail=(y:number,allowed:boolean,key:string)=>{
  const p=(t*.3)%1,stop=allowed?x1:gate;
  const px=Math.min(x0+(x1-x0)*p,stop);
  return h('g',{key},h('path',{d:`M${x0} ${y} C${x0+(stop-x0)*.28} ${y-height*.03},${x0+(stop-x0)*.72} ${y+height*.03},${stop} ${y}`,fill:'none',stroke:allowed?mint:'#dbbca2',strokeWidth:2,opacity:.35}),h('circle',{cx:px,cy:y,r:7,fill:allowed?mint:'#dbbca2',filter:'url(#bloom)'}),h('circle',{cx:px,cy:y,r:3,fill:cream}),!allowed?h('path',{d:`M${gate-8} ${y-12} L${gate+8} ${y+12} M${gate+8} ${y-12} L${gate-8} ${y+12}`,stroke:'#dbbca2',strokeWidth:2}):h('circle',{cx:x1,cy:y,r:9+4*Math.sin(t*2),fill:'none',stroke:mint,opacity:.6}));
 };
 if(hybrid&&(id==='scope'||id==='audit')){
  const saving=id==='scope',y=height*.56,p=Math.min(1,Math.max(0,(t-3.8)/1.5));
  return h('svg',{width,height,style:{position:'absolute',inset:0}},
   h('defs',null,h('filter',{id:'bloom'},h('feGaussianBlur',{stdDeviation:4}))),
   h('path',{d:`M${x0} ${y} Q${width*.5} ${y-height*.07} ${x1} ${y}`,fill:'none',stroke:mint,strokeWidth:2,opacity:.5}),
   h('circle',{cx:x0+(x1-x0)*p,cy:y-height*.035*Math.sin(p*Math.PI),r:7,fill:mint,filter:'url(#bloom)'}),
   ...[0,1,2].map(i=>h('circle',{key:i,cx:(saving?x1:x0)+(i-1)*12,cy:y+18,r:4,fill:mint,opacity:saving?Math.max(.15,p):.8})),
   text(saving?'Your knowledge':'Shared memory',x0,height*.47,cream,bodyFont*.83),
   text(saving?'Shared memory':'Your AI tools',x1,height*.47,cream,bodyFont*.83),
   text(saving?'Saved for your crew':'Compatible MCP tool',width*.5,height*.67,mint,bodyFont*.8));
 }
 if(id==='scope')return h('svg',{width,height,style:{position:'absolute',inset:0}},h('defs',null,h('filter',{id:'bloom'},h('feGaussianBlur',{stdDeviation:4}))),rail(height*.48,true,'grant'),rail(height*.61,false,'outside'),text('Granted scope',width*.5,height*.435),text('Outside scope · blocked',width*.5,height*.565,'#dbbca2'),text('Agent',x0,height*.70,cream,bodyFont*.75),text('Context',x1,height*.70,cream,bodyFont*.75));
 if(id==='audit')return h('svg',{width,height,style:{position:'absolute',inset:0}},h('defs',null,h('filter',{id:'bloom'},h('feGaussianBlur',{stdDeviation:4}))),rail(height*.51,true,'allowed'),rail(height*.65,false,'refused'),h('g',{opacity:Math.min(1,t/1.1)},text('ALLOWED · RECORDED',width*.5,height*.465,mint,bodyFont*1.12)),h('g',{opacity:Math.max(0,Math.min(1,(t-1.7)/1.1))},text('REFUSED · RECORDED',width*.5,height*.605,'#dbbca2',bodyFont*1.12)));
 const revoked=t>=revokedAt;
 if(id==='revoke')return h('svg',{width,height,style:{position:'absolute',inset:0}},h('defs',null,h('filter',{id:'bloom'},h('feGaussianBlur',{stdDeviation:4}))),rail(height*.58,!revoked,'new-read'),h('path',{d:`M${gate} ${height*.51} L${gate} ${height*.65}`,stroke:revoked?'#dbbca2':mint,strokeWidth:revoked?7:1,opacity:revoked?1:.25}),text(revoked?'NEW READ REFUSED':'ACCESS PERMITTED',width*.5,height*.485,revoked?'#dbbca2':mint,bodyFont*1.08),h('circle',{cx:x1,cy:height*.40,r:7,fill:mint,opacity:.65}),text('Previously delivered context remains',width*.5,height*.72,'#cadbd2',bodyFont*.75));
 return null;
}
function Scene({scene,media,assets,alignment}:any){
 const frame=useCurrentFrame(),{width,height,fps}=useVideoConfig();
 const site=campaignSiteAsset(assets,scene.id,height>width);
 const brandMark=assets.find((a:any)=>a.kind==='image'&&a.source==='brand-site-asset'&&a.id==='brand-mark');
 const brandWordmark=assets.find((a:any)=>a.kind==='image'&&a.source==='brand-site-asset'&&a.id==='brand-wordmark');
 const l=campaignLayout(width,height),t=frame/fps,progress=frame/Math.max(1,scene.frames-1),phase=campaignPhase(scene.id,progress);
 const enter=interpolate(frame,[0,fps*.55],[0,1],{extrapolateRight:'clamp'});
 const exit=interpolate(frame,[scene.frames-fps*.35,scene.frames],[1,0],{extrapolateLeft:'clamp'});
 const caption=Array.isArray(alignment?.words)?alignedCaption(alignment.words,(scene.from+frame)/fps):scene.narration;
 const headline:String=String(scene.headline||defaults[scene.id]||defaults.hook);
 const words=String(headline).split(/\s+/);
 const settle=interpolate(frame,[fps*(site?.3:1.9),fps*(site?.85:2.65)],[0,1],{extrapolateLeft:'clamp',extrapolateRight:'clamp'});
 const takeover=scene.id!=='cta';
 const titleTop=takeover?(height*.30+(l.headlineTop-height*.30)*settle):l.headlineTop;
 const titleFont=takeover?(width*(l.portrait?.10:.068)+(l.headlineFont-width*(l.portrait?.10:.068))*settle):l.headlineFont;
 const sitePhase=campaignSitePhase(t);
 const mechanismReveal=site?sitePhase.mechanism:interpolate(frame,[fps*2.0,fps*2.75],[0,1],{extrapolateLeft:'clamp',extrapolateRight:'clamp'});
 const cameraScale=scene.id==='hook'?1.02+Math.min(t/2.6,1)*.16:scene.id==='scope'?1.16-Math.min(t/3,1)*.12:scene.id==='audit'?1.03+Math.min(t/4,1)*.07:scene.id==='revoke'?1.03+Math.min(t/1.2,1)*.12:1.2-Math.min(t/4,1)*.18;
 const cameraX=scene.id==='scope'?(-1+Math.min(t/3,1))*2:scene.id==='audit'?Math.min(t/4,1)*1.5:0;
 const clipSeconds=Number(media?.durationSeconds??media?.provenance?.request?.durationSeconds??4);
 const revokedAt=campaignRevocationTime(alignment?.words??[],scene.from/fps,(scene.from+scene.frames)/fps);
 const conceptual=['scope','audit','revoke'].includes(scene.id);
 const secondary=scene.id==='hook'?'Shared context. Clear boundaries.':scene.id==='cta'?'willder.ai':'';
 return h(AbsoluteFill,{style:{background:green,color:cream,fontFamily:'Arial, Helvetica, sans-serif',opacity:exit}},
  media?.kind==='video'?h(AbsoluteFill,{style:{opacity:.85,transform:`scale(${cameraScale}) translateX(${cameraX}%)`}},h(Loop,{durationInFrames:Math.max(1,Math.round(fps*clipSeconds)),children:h(OffthreadVideo,{src:staticFile(media.file),muted:true,style:{width:'100%',height:'100%',objectFit:'cover'}})})):null,
  h(AbsoluteFill,{style:{background:'linear-gradient(180deg,#031a16dd 0%,#031a1630 45%,#031a16ee 100%)'}}),
  site?h('div',{style:{position:'absolute',left:0,right:0,top:height*(l.portrait?.29:.25),height:height*(l.portrait?.48:.54),overflow:'hidden',opacity:sitePhase.reveal,clipPath:`inset(0 ${sitePhase.wipe*100}% 0 0)`,transform:`perspective(${width*2}px) rotateY(${(1-sitePhase.reveal)*-6}deg) translateX(${(1-sitePhase.reveal)*width*.035}px)`,background:'#061c18'}},
   h(Img,{src:staticFile(site.file),style:{width:'100%',height:'100%',objectFit:'contain',transform:`scale(${1+Math.min(Math.max(t-1.1,0)/2.1,1)*(l.portrait?.04:.025)})`,transformOrigin:'50% 50%'}}),
   h('div',{style:{position:'absolute',bottom:0,left:0,right:0,padding:'10px',background:'#031a16db',color:cream,fontSize:Math.max(13,l.bodyFont*.6),textAlign:'center',letterSpacing:1}},'Actual Willder website'),
   h('div',{style:{position:'absolute',top:0,bottom:0,right:0,width:3,background:mint,boxShadow:'0 0 25px #bff5df'}})):null,
  site&&sitePhase.wipe>0&&sitePhase.wipe<1?h('div',{style:{position:'absolute',top:height*(l.portrait?.29:.25),height:height*(l.portrait?.48:.54),left:`${(1-sitePhase.wipe)*100}%`,width:Math.max(3,width*.008),background:mint,boxShadow:'0 0 40px #bff5df',opacity:Math.sin(sitePhase.wipe*Math.PI)}}):null,
  ['hook','cta'].includes(scene.id)?h('div',{style:{position:'absolute',inset:0,transform:`scale(${scene.id==='hook'?1+Math.min(t/3,1)*.16:1.18-Math.min(t/4,1)*.28})`,transformOrigin:'50% 55%'}},h(Network,{frame,fps,width,height,id:scene.id})):h('div',{style:{position:'absolute',inset:0,opacity:mechanismReveal,transform:`translateY(${-height*.04+(1-mechanismReveal)*16}px) scale(${1.10+(1-mechanismReveal)*.10})`,transformOrigin:'50% 57%'}},h(Mechanism,{id:scene.id,t,width,height,bodyFont:l.bodyFont,revokedAt,hybrid:Boolean(site)})),
  h('div',{style:{position:'absolute',left:l.margin,top:height*.045,fontSize:Math.max(16,width*.019),letterSpacing:2,fontWeight:700}},brandMark?h(Img,{src:staticFile(brandMark.file),style:{width:Math.max(26,width*.032),height:Math.max(26,width*.032),objectFit:'contain'}}):'Willder'),
  h('div',{style:{position:'absolute',right:l.margin,top:height*.053,display:'flex',gap:9}},...Array.from({length:5},(_,i)=>h('div',{key:i,style:{width:l.portrait?14:24,height:3,background:i<=['hook','scope','audit','revoke','cta'].indexOf(scene.id)?mint:'#bff5df33'}}))),
  h('div',{style:{position:'absolute',left:l.margin,right:l.margin,top:titleTop,fontFamily:'Georgia, Times New Roman, serif',fontSize:titleFont,lineHeight:1.10,fontWeight:400,maxHeight:height*.32,overflowWrap:'break-word',textShadow:'0 3px 26px #0008'}},
   ...words.map((word,i)=>{const reveal=interpolate(frame,[i*fps*.065,i*fps*.065+fps*.3],[0,1],{extrapolateLeft:'clamp',extrapolateRight:'clamp'});return h('span',{key:i,style:{display:'inline-block',marginRight:'.23em',opacity:reveal,transform:`translateY(${(1-reveal)*15}px)`,filter:`blur(${(1-reveal)*5}px)`}},word);})),
  secondary?h('div',{style:{position:'absolute',left:l.margin,right:l.margin,top:height*.67,fontSize:l.bodyFont*1.12,color:mint,textAlign:'center',letterSpacing:scene.id==='cta'?3:0,opacity:enter,transform:`translateY(${(1-enter)*8}px)`,textShadow:'0 2px 14px #000'}},secondary):null,
  conceptual?h('div',{style:{position:'absolute',left:l.margin,right:l.margin,top:height*.735,fontSize:Math.max(12,l.bodyFont*.58),letterSpacing:1.6,color:'#c6ddd3',textAlign:'center',opacity:.68*mechanismReveal}},'Conceptual illustration'):null,
  scene.id==='cta'?h('div',{style:{position:'absolute',left:l.margin,right:l.margin,top:height*.43,fontFamily:'Georgia, serif',fontSize:width*(l.portrait?.14:.10),textAlign:'center',color:cream,opacity:enter}},brandWordmark?h(Img,{src:staticFile(brandWordmark.file),style:{width:'75%',height:height*.13,objectFit:'contain'}}):'Willder'):null,
  scene.id==='cta'?h('div',{style:{position:'absolute',left:l.margin,right:l.margin,top:height*.73,textAlign:'center',fontSize:l.bodyFont*1.05,color:cream,opacity:enter}},'Start free during beta'):null,
  caption?h('div',{style:{position:'absolute',left:l.margin,right:l.margin,top:l.captionTop,minHeight:l.captionHeight,boxSizing:'border-box',padding:'12px 20px',display:'flex',alignItems:'center',justifyContent:'center',fontSize:Math.max(22,width*(l.portrait?.036:.023)),lineHeight:1.35,textAlign:'center',background:'#031a16bd',borderRadius:14,color:cream,textShadow:'0 2px 8px #000'}},caption):null,
  h('div',{style:{position:'absolute',bottom:0,left:0,height:2,width:`${progress*100}%`,background:mint,opacity:.35}}));
}
const Campaign=(props:any)=>h(AbsoluteFill,null,
 ...props.scenes.map((scene:any)=>h(Sequence,{key:scene.id,from:scene.from,durationInFrames:scene.frames},h(Scene,{scene,alignment:props.alignment,assets:props.assets,media:props.assets.find((a:any)=>a.sceneId===scene.id&&a.kind==='video')||props.assets.find((a:any)=>a.kind==='video')}))),
 props.assets.find((asset:any)=>asset.id==='cut-accents'&&asset.kind==='audio')?h(Audio,{src:staticFile(props.assets.find((asset:any)=>asset.id==='cut-accents'&&asset.kind==='audio').file),volume:.28}):null,
 props.narration?h(Audio,{src:staticFile(props.narration)}):null,
 props.music?h(Audio,{src:staticFile(props.music),loop:true,volume:(frame:number)=>musicVolume(frame,props.fps,props.durationInFrames)}):null);
const Root=()=>h(Composition,{id:'VideoStudio',component:Campaign,durationInFrames:900,fps:30,width:1280,height:720,defaultProps:{scenes:[],assets:[],brand:{}},calculateMetadata:({props}:any)=>({durationInFrames:props.durationInFrames,fps:props.fps,width:props.width,height:props.height})});
registerRoot(Root);
