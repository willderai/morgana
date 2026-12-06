import React from 'react';
import {OffthreadVideo,Sequence,staticFile,useCurrentFrame,useVideoConfig} from 'remotion';
const h=React.createElement;
const ease=(n:number)=>{const p=Math.max(0,Math.min(1,n));return p*p*(3-2*p);};
export type ExplainerUiProps={assets:any[];time?:number;width?:number;height?:number};
/** Recorded public landing-demo tab response. No authenticated execution is implied. */
export function ExplainerUi(props:ExplainerUiProps){
 const frame=useCurrentFrame(),config=useVideoConfig(),width=props.width??config.width,height=props.height??config.height,t=props.time??frame/config.fps,portrait=height>width,unit=Math.min(width,height)/720;
 if(t<6||t>=12)return null;
 const id='routing-ui-'+(portrait?'portrait':'landscape'),asset=props.assets.find(a=>a.id===id&&a.kind==='video');
 if(!asset)throw new Error(`ExplainerUi requires accepted captured video ${id}`);
 const file=asset.file??asset.url;if(!file)throw new Error(`ExplainerUi ${id} must be staged in the render public directory`);
 const src=/^(https?:|data:|blob:)/.test(file)?file:staticFile(file),local=t-6,zoom=1+.035*ease((local-.9)/2.2)*(1-ease((local-4.5)/1.5));
 const sourceWidth=portrait?696:1128,sourceHeight=portrait?420:430,availableWidth=width*(portrait?.84:.88),availableHeight=height*.48,fit=Math.min(availableWidth/sourceWidth,availableHeight/sourceHeight),planeWidth=sourceWidth*fit,planeHeight=sourceHeight*fit,left=(width-planeWidth)/2,top=portrait?height*.37:height*.32;
 const opacity=Math.min(ease(local/.20),ease((6-local)/.20));
 return h('div',{style:{position:'absolute',left,top,width:planeWidth,height:planeHeight,opacity}},h('div',{style:{position:'absolute',left:0,right:0,top:-32*unit,textAlign:'center',fontFamily:'CrewManrope, sans-serif',fontWeight:400,fontSize:15*unit,color:'#c9fcfc'}},'Public website demonstration'),h('div',{style:{position:'absolute',inset:0,overflow:'hidden',borderRadius:12*unit,border:`${unit}px solid #c9fcfc66`,boxSizing:'border-box',background:'#001914'}},h(Sequence,{from:Math.round(6*config.fps),durationInFrames:Math.round(6*config.fps),layout:'none'},h(OffthreadVideo,{src,muted:true,style:{width:'100%',height:'100%',objectFit:'contain',transform:`scale(${zoom})`,transformOrigin:'20% 15%'}}))));
}
