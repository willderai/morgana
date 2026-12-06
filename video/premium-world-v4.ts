import React from 'react';
import {FeatureConnectorIcon} from './feature-icons.js';

const h=React.createElement;
const clamp=(n:number)=>Math.max(0,Math.min(1,n));
const ease=(n:number)=>{const p=clamp(n);return p*p*(3-2*p);};
const mix=(a:number,b:number,p:number)=>a+(b-a)*p;
const phase=(t:number,a:number,b:number)=>ease((t-a)/(b-a));
type V={x:number;y:number;z:number};
type Palette={ink:string;forest:string;ice:string;sunset:string;marble:string};
export type PremiumWorldProps={version?:3|4|5;revision?:3|4|5;beatId:string;localTime:number;time:number;portrait:boolean;width:number;height:number;palette:Palette;actionTimes?:{revoke?:number;expiry?:number;overlap?:number;staleSource?:number;staleWrite?:number}};
/** A shared physical context token, retained copies and an access shutter. Concept illustration, not application UI. */
export function PremiumWorldV4({time:t,portrait,width:w,height:hh,palette:P,actionTimes,revision:version}:PremiumWorldProps){
 // Defaults are observed scheduled voice cues in /tmp/video-studio-v5-aligned-schedule.json.
 const revokeAt=actionTimes?.revoke??30.305,expiryAt=actionTimes?.expiry??28.825,overlapAt=actionTimes?.overlap??37.786,staleAt=actionTimes?.staleSource??48.005,staleWriteAt=actionTimes?.staleWrite??15.4;
 const unit=Math.min(w,hh)/720,spread=portrait?.78:1.22;
 // Camera targets interpolate on the global clock, never reset at a chapter cut.
 const poses=[{t:0,yaw:-.48,pitch:.18,zoom:1.12,x:-.25,y:0},{t:6,yaw:-.25,pitch:.12,zoom:.94,x:0,y:0},{t:12,yaw:.36,pitch:.22,zoom:1.20,x:0,y:0},{t:18,yaw:.62,pitch:.24,zoom:1.08,x:0,y:0},{t:26,yaw:.22,pitch:.14,zoom:.90,x:0,y:0},{t:35,yaw:-.18,pitch:.17,zoom:1.04,x:.1,y:0},{t:43,yaw:.18,pitch:.22,zoom:1.06,x:0,y:0},{t:51,yaw:.52,pitch:.22,zoom:.94,x:0,y:0},{t:60,yaw:.28,pitch:.20,zoom:.68,x:0,y:.12}];
 const next=poses.findIndex(p=>p.t>t),i=next<0?poses.length-2:Math.max(0,next-1),a=poses[i],b=poses[i+1],p=ease((t-a.t)/(b.t-a.t));
 const dolly=(from:number,to:number)=>phase(t,from,from+.65)*(1-phase(t,to-.8,to));
 const emphasis=dolly(11.4,17.8)+dolly(25.5,30.5)+dolly(42.5,47.5);
 const camera={yaw:mix(a.yaw,b.yaw,p)+emphasis*.16,pitch:mix(a.pitch,b.pitch,p),zoom:mix(a.zoom,b.zoom,p)*(1+emphasis*.18),x:mix(a.x,b.x,p),y:mix(a.y,b.y,p)};
 const project=({x,y,z}:V)=>{x-=camera.x;y-=camera.y;const xx=x*Math.cos(camera.yaw)-z*Math.sin(camera.yaw),zz=x*Math.sin(camera.yaw)+z*Math.cos(camera.yaw),yy=y*Math.cos(camera.pitch)-zz*Math.sin(camera.pitch),depth=zz*Math.cos(camera.pitch)+y*Math.sin(camera.pitch),f=5.5/(5.5+depth),scale=(portrait?w*.25:hh*.25)*camera.zoom;return {x:w*.5+xx*scale*f,y:hh*.50+yy*scale*f,scale:scale*f,depth};};
 const point=(x:number,y:number,z:number)=>project({x,y,z});
 const poly=(vertices:number[][])=>vertices.map(([x,y,z])=>{const q=point(x,y,z);return `${q.x},${q.y}`;}).join(' ');
 const edge=(a:V,b:V,color=P.ice,opacity=.35)=>{const x=project(a),y=project(b);return h('path',{d:`M${x.x},${x.y}L${y.x},${y.y}`,stroke:color,strokeWidth:1.1*unit,opacity,fill:'none'});};
 function block(key:string,x:number,y:number,z:number,sx:number,sy:number,sz:number,color:string,accent=false){
  const v=[[x-sx/2,y-sy/2,z-sz/2],[x+sx/2,y-sy/2,z-sz/2],[x+sx/2,y+sy/2,z-sz/2],[x-sx/2,y+sy/2,z-sz/2],[x-sx/2,y-sy/2,z+sz/2],[x+sx/2,y-sy/2,z+sz/2],[x+sx/2,y+sy/2,z+sz/2],[x-sx/2,y+sy/2,z+sz/2]];
  const side=camera.yaw>=0?[v[0],v[4],v[7],v[3]]:[v[1],v[5],v[6],v[2]],edgeColor=accent?P.sunset:P.ice;
  const shadow=v.slice(0,4).map(([xx,,zz])=>[xx+.025,y+sy/2+.022,zz+.025]);
  return h('g',{key},h('polygon',{points:poly(shadow),fill:P.ink,opacity:.30}),h('polygon',{points:poly(side),fill:'url(#premium-side)',stroke:edgeColor,strokeOpacity:.18,strokeWidth:.6*unit}),h('polygon',{points:poly([v[0],v[1],v[5],v[4]]),fill:accent?'url(#premium-gold-top)':'url(#premium-top)',stroke:edgeColor,strokeOpacity:.30,strokeWidth:.6*unit}),h('polygon',{points:poly([v[0],v[1],v[2],v[3]]),fill:accent?'url(#premium-gold)':color===P.ice?'url(#premium-glass)':'url(#premium-plate)',stroke:edgeColor,strokeOpacity:.35,strokeWidth:.8*unit}),edge({x:x-sx/2+.015,y:y-sy/2+.012,z:z-sz/2-.001},{x:x+sx/2-.015,y:y-sy/2+.012,z:z-sz/2-.001},P.ice,.70));
 }
 const label=(words:string,x:number,y:number,z:number,color=P.marble,size=18)=>{const q=point(x,y,z);return h('text',{x:q.x,y:words==='v1'||words==='v2'?q.y:words.startsWith('Agent')?hh*.735:hh*.785,textAnchor:'middle',fontFamily:'CrewManrope, sans-serif',fontSize:size*unit,fontWeight:600,fill:color},words);};
 const token=(key:string,x:number,y:number,z:number,size=.16,color=P.sunset)=>block(key,x,y,z,size,size,.10,color,true);
 const agent=(key:string,x:number,y:number,z:number,ordinal:number)=>h('g',{key},block(key+'body',x,y,z,.58,.72,.22,'url(#premium-plate)'),block(key+'crown',x,y-.36,z-.02,.60,.045,.26,P.ice),label(`Agent ${ordinal}`,x,y+.56,z,P.ice,18));
 const two=phase(t,1.8,4),memory=phase(t,5.6,8),showShared=phase(t,16.8,19),deliver=phase(t,21,24),gateReveal=phase(t,25.5,28),close=phase(t,revokeAt,revokeAt+.795),handoff=phase(t,43,46),payoff=phase(t,51,57);
 const left={x:-spread,y:.28,z:.25},right={x:spread,y:.28,z:.35};
 // The memory spine is a materially continuous stack. Knowledge layers assemble once and persist.
 const spineY=mix(.10,.24,payoff),spineScale=mix(1,.72,payoff)*(1-.50*phase(t,25,27))*(1+.38*phase(t,11,13)*(1-phase(t,17,19))),spine=memory>0?h('g',{opacity:memory},...Array.from({length:5},(_,j)=>{const assemble=phase(t,6+j*.14,8.2+j*.08),offset=(1-assemble)*(j%2?-1:1)*1.3;return block('memory'+j,offset,spineY+(j-2)*.13*spineScale,.0,.62*spineScale,.10*spineScale,.62*spineScale,'url(#premium-plate)',j===2);}),block('memory-cap',0,spineY-.40*spineScale,.0,.64*spineScale,.065,.64*spineScale,P.ice),token('retained-context',0,spineY-.10,-.34,.20*spineScale)):null;
 const arrival=t<6?h('g',null,agent('first',left.x,left.y,left.z,1),h('g',{opacity:two},agent('second',right.x,right.y,right.z,2)),...Array.from({length:3},(_,j)=>{const reset=phase(t,6.2+j*.6,7.8+j*.6),x=mix(left.x,right.x,phase(t,2.6,5.5)),y=mix(-.55,.02,phase(t,j*.35,1.5+j*.35))+reset*.55;return h('g',{key:j,opacity:1-reset},token('fragment'+j,x+(j-1)*.23,y,-.30,.16));}),t>6?label('Context rebuilt. Again.',0,1.12,0,P.sunset,20):null):null;
 const recipients=t>=18?h('g',null,h('g',{opacity:showShared*(1-payoff*.55)},agent('connected-first',left.x,left.y,left.z,1),agent('connected-second',right.x,right.y,right.z,2)),...[-1,1].map((side,j)=>{const target=side*spread;const progress=phase(t,19+j*.4,22+j*.4);return h('g',{key:j},edge({x:0,y:spineY,z:0},{x:target,y:.28,z:.35},j===0?P.ice:P.sunset,.26),token('delivered'+j,mix(0,target,progress),mix(spineY,.17,progress),-.06,.17,P.ice));})):null;
 const routing=t>=6&&t<12?h('g',null,agent('routed-agent',spread,.28,.35,2),...Array.from({length:3},(_,j)=>{const progress=phase(t,6.4+j*.3,8.8+j*.3);return token('routed-context'+j,mix(-.9,spread,progress),mix(-.55+j*.18,.16+j*.15,progress),-.16,.13,j===1?P.sunset:P.ice);}),label('Relevant context. At the start.',0,1.12,0,P.ice,portrait?17:20)):null;
 const correctness=t>=12&&t<18?h('g',null,block('old-revision',-spread,-.25,.1,.45,.55,.10,P.forest),block('new-revision',spread,-.25,.1,.45,.55,.10,'url(#premium-plate)'),label('v1',-spread,-.25,.03,P.ice,24),label('v2',spread,-.25,.03,P.ice,24),token('revision-notice',mix(-spread,spread,phase(t,13.2,15.5)),-.63,-.18,.14),label(t<staleWriteAt?'v1 → v2 · revision visible':version===5?'Version changed · review this write':'stale_write · version mismatch signaled',0,1.18,0,P.sunset,portrait?16:20)):null;
 const coordination=t>=35&&t<43?h('g',null,block('handoff-note',mix(-spread,spread,phase(t,35.6,39.1)),-.40,-.20,.48,.32,.06,'url(#premium-plate)'),token('next-call-change',mix(0,spread,phase(t,39.4,41.4)),.20,-.12,.15),label(t<overlapAt?'Task note → handoff':t<39.5?'Overlap warning · coordinate the work':'Next call receives the change',0,1.15,0,P.ice,portrait?17:20)):null;
 const overlap=t>=overlapAt&&t<39.5?h('g',null,block('overlap-warning',0,-.70,-.25,.68,.24,.07,P.sunset,true),(()=>{const q=point(0,-.68,-.30);return h('text',{x:q.x,y:q.y,textAnchor:'middle',fontFamily:'CrewManrope, sans-serif',fontSize:15*unit,fontWeight:600,fill:P.ink},'OVERLAP');})()):null;
 const sourceNames=['GitHub','Google Drive','Slack','Figma','PostHog'];
 const sources=t>=18&&t<26?h('g',null,...sourceNames.map((name,j)=>{const x=(j-2)*(portrait?.38:.49),y=-.63,z=.30,q=point(x,y,z),into=phase(t,18.5+j*.14,20+j*.14);return h('g',{key:name},h(FeatureConnectorIcon,{name,x:q.x,y:q.y,size:46*unit,palette:P}),edge({x,y:y+.12,z},{x:0,y:spineY-.4,z:0},P.ice,.18),token('source-'+j,mix(x,0,into),mix(y+.15,spineY-.35,into),mix(z,0,into),.09,P.ice));})):null;
 const gateX=portrait?.35:.50,gateY=.26,gateZ=-.30,opening=mix(.42,.055,close);
 const gate=t>=26&&t<35?h('g',{opacity:gateReveal},block('gate-top',gateX,gateY-.49,gateZ,.12,.14,.55,P.forest),block('gate-base',gateX,gateY+.49,gateZ,.12,.14,.55,P.forest),block('gate-back',gateX,gateY,gateZ+.28,.12,.92,.06,P.forest),block('shutter-top',gateX,gateY-(opening+.48)/2,gateZ,.12,.48-opening,.50,P.sunset,true),block('shutter-bottom',gateX,gateY+(opening+.48)/2,gateZ,.12,.48-opening,.50,P.sunset,true),token('request-allowed',t<revokeAt-.3?mix(-.38,spread,phase(t,26.5,28.2)):mix(-.38,gateX-.20,phase(t,revokeAt-.1,revokeAt+.795)),gateY,gateZ,.12,P.ice),token('request-refused',mix(-.55,gateX-.22,phase(t,29.2,30.3)),gateY+(version===5?.44:.68),gateZ,.12,P.sunset),t<revokeAt?label(t<28.1?'Selected scope · allowed':t<expiryAt?'Outside scope · refused':'Expiry stops future requests',0,1.15,0,P.ice,20):label('Next read stops. Delivered context stays.',0,1.18,0,P.ice,portrait?16:20)):null;
 const receipt=t>=43&&t<51?h('g',null,block('receipt',-.65,.65,-.25,1.30,.38,.045,P.forest),...['Agent 1 · read · allowed','Agent 2 · read · refused'].map((row,j)=>{const q=point(-.65,.61+j*.13,-.29);return h('text',{key:row,x:q.x,y:q.y,textAnchor:'middle',fontFamily:'CrewManrope, sans-serif',fontWeight:600,fontSize:(portrait?12:15)*unit,fill:j?P.sunset:P.ice},row);})):null;
 const revision=t>=43&&t<51?h('g',null,block('revision-before',-.36,-.62,-.10,.40,.31,.07,P.forest),block('revision-after',.38,-.62,-.10,.40,.31,.07,'url(#premium-plate)',t>=staleAt),edge({x:-.12,y:-.62,z:-.10},{x:.12,y:-.62,z:-.10},P.sunset,.8),token('revision-transfer',mix(-.36,.38,handoff),-.62,-.17,.12),label(t<staleAt?'Actor / action / scope · linked source revision':'Source revision changed · stale context signaled',0,1.16,0,P.ice,portrait?17:20)):null;

 const auditScene=t>=43&&t<51;
 const panelW=w*(portrait?.80:.60),panelX=(w-panelW)/2,panelY=hh*(portrait?.35:.31),rowH=(portrait?60:52)*unit,panelH=rowH*3.45;
 const sx=(text:string,x:number,y:number,color=P.ice,size=18,anchor='start')=>h('text',{x,y,fill:color,fontFamily:'CrewManrope',fontSize:size*unit,fontWeight:600,textAnchor:anchor},text);
 const auditPanel=auditScene?h('g',null,
  h('g',{opacity:.09},spine,recipients),
  h('g',{opacity:phase(t,43,43.45),transform:`translate(0,${(1-phase(t,43,43.55))*35*unit})`},
   h('rect',{x:panelX,y:panelY,width:panelW,height:panelH,rx:14*unit,fill:P.ink,stroke:P.forest,strokeWidth:1.5*unit}),
   sx('ILLUSTRATED ACCESS LOG',panelX+24*unit,panelY+31*unit,P.marble,12),
   ...[0,1].map(i=>h('g',{key:i,opacity:phase(t,43.45+i*.45,43.9+i*.45)},
    h('rect',{x:panelX+16*unit,y:panelY+rowH*(.95+i),width:panelW-32*unit,height:rowH*.78,rx:7*unit,fill:i?P.sunset:P.forest,opacity:i?.13:.7}),
    sx(`Agent ${i+1}`,panelX+27*unit,panelY+rowH*(1.45+i),P.marble,portrait?16:19),
    sx('read',panelX+panelW*.43,panelY+rowH*(1.45+i),P.ice,portrait?15:18),
    sx(i?'REFUSED':'ALLOWED',panelX+panelW-26*unit,panelY+rowH*(1.45+i),i?P.sunset:P.ice,portrait?15:17,'end'))),
   sx('Scope / Project A',panelX+24*unit,panelY+panelH-17*unit,P.ice,portrait?13:15)),
  h('g',{opacity:phase(t,45.4,46.1)},sx(t>=staleAt?'SOURCE CHANGED · REVIEW':'SOURCE LINKED · VERSION HISTORY',w*.5,panelY+panelH+42*unit,t>=staleAt?P.sunset:P.ice,portrait?14:17,'middle')),
  t>=staleAt?sx('Stored fact remains unchanged',w*.5,panelY+panelH+69*unit,P.marble,portrait?13:15,'middle'):null):null;
 return h('div',{style:{position:'absolute',inset:0,background:P.ink}},h('div',{style:{position:'absolute',inset:0,background:`radial-gradient(ellipse at ${mix(22,74,phase(t,12,43))}% ${mix(48,62,payoff)}%,${P.forest},${P.ink} 73%)`}}),h('svg',{width:w,height:hh,style:{position:'absolute',inset:0}},h('defs',null,...[['premium-side',P.ink,P.forest],['premium-top',P.forest,'#648c80'],['premium-glass',P.forest,'#91bdb6'],['premium-gold',P.forest,P.sunset],['premium-gold-top',P.sunset,P.marble]].map(([id,a,b])=>h('linearGradient',{id,key:id,x1:'0%',y1:'0%',x2:'100%',y2:'100%'},h('stop',{offset:'0%',stopColor:a}),h('stop',{offset:'100%',stopColor:b}))),h('linearGradient',{id:'premium-plate',x1:'0%',y1:'0%',x2:'100%',y2:'100%'},h('stop',{offset:'0%',stopColor:P.forest}),h('stop',{offset:'40%',stopColor:P.ink}),h('stop',{offset:'100%',stopColor:P.forest}))),h('g',{opacity:1-phase(t,version===5?52.7:53.5,version===5?53.7:55)},auditScene?auditPanel:h('g',null,arrival,spine,routing,correctness,sources,recipients,gate,coordination,overlap,receipt,revision))));
}
