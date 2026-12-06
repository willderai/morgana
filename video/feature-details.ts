import React from 'react';
const h=React.createElement;
const clamp=(n:number)=>Math.max(0,Math.min(1,n));
const ease=(n:number)=>{const p=clamp(n);return p*p*(3-2*p);};
export function featureToolSlot(words:Array<{text:string;start:number;end:number}>,timeSeconds:number,from=47,to=53){
 if(!words.length){const index=Math.min(3,Math.max(0,Math.floor((timeSeconds-from)/1.5))),start=from+index*1.5,end=start+1.5,progress=clamp((timeSeconds-start)/1.5);return {index,start,end,progress,actionSeconds:progress*1.5};}
 if(!Number.isFinite(timeSeconds)||words.some(w=>!Number.isFinite(w.start)||!Number.isFinite(w.end)||w.end<w.start))throw new Error('Tools action word times must be finite and ordered');
 const starts=['read','send','correct','reuse'].map(cue=>words.find(w=>w.start>=from&&w.start<to&&w.text.toLowerCase().replace(/[^a-z]/g,'')===cue)?.start);
 if(starts.some(v=>v===undefined))throw new Error('Tools actions require scheduled Read/Send/Correct/Reuse word cues');
 const times=starts as number[];
 if(times.some((v,i)=>i>0&&v<=times[i-1]))throw new Error('Tools action cues must be chronological');
 const index=times.reduce((chosen,v,i)=>timeSeconds>=v?i:chosen,0),start=times[index],end=times[index+1]??to;
 const progress=clamp((timeSeconds-start)/(end-start));
 return {index,start,end,progress,actionSeconds:progress*1.5};
}
export function featureStoreSlot(words:Array<{text:string;start:number;end:number}>,timeSeconds:number){
 if(!words.length){const index=timeSeconds<10.5?0:timeSeconds<12?1:2,start=[9,10.5,12][index],end=[10.5,12,14][index];return {index,progress:clamp((timeSeconds-start)/(end-start))};}
 if(!Number.isFinite(timeSeconds)||words.some(w=>!Number.isFinite(w.start)||!Number.isFinite(w.end)||w.end<w.start))throw new Error('Store action word times must be finite and ordered');
 const starts=['save','conventions','update'].map(cue=>words.find(w=>w.start>=9&&w.start<14&&w.text.toLowerCase().replace(/[^a-z]/g,'')===cue)?.start);
 if(starts.some(v=>v===undefined))throw new Error('Store actions require scheduled Save/Conventions/Update word cues');
 const times=starts as number[];
 if(times.some((v,i)=>i>0&&v<=times[i-1]))throw new Error('Store action cues must be chronological');
 const index=times.reduce((chosen,v,i)=>timeSeconds>=v?i:chosen,0),start=times[index],end=times[index+1]??14;
 return {index,progress:clamp((timeSeconds-start)/(end-start))};
}
/** Authored, distinct concept actions; labels describe evidence-supported capabilities. */
export function renderFeatureDetail(ctx:any):React.ReactNode|undefined{
 const {id,local,portrait,P,project,line,arc,text,token,s}=ctx;
 if(!['store','lineage','tools'].includes(id))return undefined;
 const font=portrait?21:24;
 const label=(value:string,x:number,y:number,color=P.ice,size=font)=>text(value,x,y,color,size);
 const path=(a:number[],b:number[],color=P.ice,width=2)=>h('path',{d:line(a,b),fill:'none',stroke:color,strokeWidth:width});
 function box(key:string,x:number,y:number,w:number,hh:number,color=P.forest,stroke=P.ice){const a=project(x-w/2,y-hh/2),b=project(x+w/2,y+hh/2);return h('rect',{key,x:Math.min(a.x,b.x),y:Math.min(a.y,b.y),width:Math.abs(b.x-a.x),height:Math.abs(b.y-a.y),rx:5,fill:color,stroke,strokeWidth:2});}
 function lines(x:number,y:number,count:number,len=.8,color=P.ice){return Array.from({length:count},(_,i)=>path([x-len/2,y+i*.19],[x+len/2,y+i*.19],color,2));}
 if(id==='store'){
  const slot=featureStoreSlot(ctx.alignmentWords??[],ctx.timeSeconds??s.t);
  if(slot.index<2){const convention=slot.index===1,p=ease(slot.progress/.63),x=-1.35+(s.core.x+1.35)*p,y=-.35+(s.core.y+.35)*p;
   return h('g',null,path([-1.35,-.35],[s.core.x,s.core.y]),token('rule-incoming',x,y,convention?P.sunset:P.ice,.20),label(convention?'Convention retained':'Decision retained',0,-.95),label('Reusable shared context',0,1.16));}
  const t=slot.progress*2,selected=t>=.40,updated=t>=1.05,x=portrait?.45:.85;
  return h('g',null,box('contact',x,0,1.80,1.30),label('Example contact',x,-.91),label('Sam · operations',x,-.25,P.marble),label(updated?'Role: team lead':'Role: team member',x,.18,updated?P.sunset:P.ice,21),
   path([x-.65,.45],[x-.65+1.3*ease(t/.40),.45],P.sunset,3),
   label(!selected?'Search contact':!updated?'Read selected record':'Update confirmed',portrait?0:-.85,1.10,P.sunset),
   token('contact-selection',-1.25+Math.min(1,t/.40)*.35,-.12,P.sunset,.09));
 }
 if(id==='lineage'){
  const stage=Math.min(2,Math.floor(local/1.65)),xs=portrait?[-.75,.75]:[-1.45,1.45];
  const yOld=portrait?-.45:-.12,yNew=portrait?-.45:-.12;
  return h('g',null,box('old',xs[0],yOld,1.0,portrait?.95:.80,stage?P.forest:P.ink),box('current',xs[1],yNew,1.0,portrait?.95:.80,P.forest,stage?P.ice:P.forest),
   label('Prior',xs[0],yOld-.74,P.marble),label('Current',xs[1],yNew-.74),...lines(xs[0],yOld-.18,3,.62,P.marble),
   ...(stage?lines(xs[1],yNew-.18,3,.62):[]),
   stage?path([xs[0]+.55,yOld],[xs[1]-.55,yNew],P.sunset,3):null,
   stage>=1?label('Version updated · change recorded',0,portrait?.45:.56,P.sunset,21):label('Read stored version',0,portrait?.45:.56,P.ice,21),
   path([0,.58],[0,.73],P.ice),box('source',0,.90,1.9,.35,P.forest,stage>=2?P.sunset:P.ice),
   label(stage>=2?'Source changed: stale':'Linked source revision',0,.96,stage>=2?P.sunset:P.ice,21),
   stage>=2?label('Fact stays unchanged',0,1.25,P.marble,21):null);
 }
 const slot=featureToolSlot(ctx.alignmentWords??[],ctx.timeSeconds??s.t),index=slot.index,t=slot.actionSeconds,p=ease(t/.8),x=portrait?.12:.45;
 if(index===0){const hh=.25+.95*p;return h('g',null,box('brief',x,0,1.90,hh),...lines(x,-hh/2+.18,Math.max(1,Math.floor(p*4)),1.25),label('Read an existing brief',0,-.95),label('Brief opened',0,1.0,P.sunset));}
 if(index===1){const sent=t>.65,tx=x+(sent?.9*p:0);return h('g',null,
  sent?box('receipt',x,0,1.7,.7):box('feedback',tx,0,1.25,.70),
  sent?label('Received privately',x,.06,P.ice,21):h('g',null,path([tx-.6,-.33],[tx,0],P.ice),path([tx,0],[tx+.6,-.33],P.ice)),
  label('Private feedback',0,-.95),label(sent?'Confirmation received':'Send to Willder',0,1.0,P.sunset));}
 if(index===2){const retired=t>.55,corrected=t>1.05;return h('g',null,box('app-record',x,0,1.8,1.1,P.forest,retired?P.sunset:P.ice),...lines(x,-.28,3,1.20,retired?P.sunset:P.ice),
  retired?path([x-.65,-.30],[x+.65,.30],P.sunset,3):null,
  corrected?token('queued-correction',x+.80,.6,P.ice,.13):null,
  label('Authorized app controls',0,-.95),label(corrected?'Correction queued':retired?'Old fact retired':'Select recorded fact',0,1.16,P.sunset,21));}
 const receipt=t>.70;
 return h('g',null,box('read-result',x,0,1.9,receipt?.45:1.15),...(receipt?[]:lines(x,-.32,4,1.22)),
  receipt?label('Unchanged',x,.06,P.ice,23):null,
  label('Repeat the same read',0,-.95),label(receipt?'Short revision receipt':'Full answer + revision',0,1.05,P.sunset,21));
}
