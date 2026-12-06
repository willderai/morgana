export type FeatureBeat={id:string;featureIds:string[];from:number;durationInFrames:number;mechanism:string;title:string;claimIds:string[];sourceIds:string[]};
export const featureEase=(n:number)=>{const p=Math.max(0,Math.min(1,n));return p*p*(3-2*p);};
export const featureMix=(a:number,b:number,p:number)=>a+(b-a)*p;
export function featureBeatAt(frame:number,beats:FeatureBeat[]){return beats.find(b=>frame>=b.from&&frame<b.from+b.durationInFrames)??beats[beats.length-1];}
export const featureWindow=(t:number,from:number,to:number,ramp=.5)=>featureEase((t-from)/ramp)*(1-featureEase((t-(to-ramp))/ramp));
export function featureWorldState(frame:number,fps:number,beats:FeatureBeat[],revokedAtSeconds?:number,portrait=false){
 const t=frame/fps,beat=featureBeatAt(frame,beats),local=beat?(frame-beat.from)/fps:0,duration=(beat?.durationInFrames??fps*4)/fps;
 const phase=featureEase(local/Math.min(1,duration*.2)),action=featureEase((local-.8)/Math.max(1,duration-1.4));
 const revoke=beats.find(b=>b.id==='revoke'),revokedAt=revokedAtSeconds??(revoke?revoke.from/fps+1.14:36.14);
 const closed=featureEase((t-revokedAt)/.35),request=featureEase((t-(revokedAt-.30))/1.76);
 const poses:Record<string,number[]>={hook:[0,0,1.60,-.28],sources:[0,0,1.04,.16],store:[.20,-.03,1.40,-.25],discover:[0,0,1.14,.20],connect:[.35,0,1.10,-.18],scope:[.25,0,1.04,.22],audit:[.40,0,1.30,-.05],revoke:[.35,0,1.08,.18],lineage:[0,0,1.10,-.18],tools:[0,-.04,1.20,.05],cta:[0,-.10,1.05,-.20]};
 const index=beats.findIndex(b=>b.id===beat?.id),current=poses[beat?.id??'hook']??poses.hook,previous=poses[beats[Math.max(0,index-1)]?.id??'hook']??current,cameraBlend=featureEase(local/.75),pose=current.map((v,i)=>featureMix(previous[i],v,cameraBlend));
 const cores:Record<string,number[]>={hook:[0,0,.62],sources:portrait?[.95,.1,.25]:[0,.35,.25],store:portrait?[-1.2,.35,.22]:[.1,.35,.25],discover:[-.95,.70,.22],connect:[-1.05,.2,.24],scope:[-1.1,.15,.22],audit:[-1.2,.2,.22],revoke:[-1.35,.2,.23],lineage:[-1.35,.9,.20],tools:[-1.25,.70,.18],cta:portrait?[0,.2,.40]:[0,.75,.40]};
 const corePose=cores[beat?.id??'hook']??cores.hook,previousCore=cores[beats[Math.max(0,index-1)]?.id??'hook']??corePose,coreValues=corePose.map((v,i)=>featureMix(previousCore[i],v,cameraBlend));

 const cameraAccent=featureWindow(t,23,24.75,.65)+featureWindow(t,40,41.75,.65);
 const titleSpace=featureWindow(t,14,15.8,.35)+featureWindow(t,24,25.8,.35)+featureWindow(t,53,54.6,.35);
 coreValues[1]+=titleSpace*.45;
 const camera={yaw:pose[3]+.04*Math.sin(t*.35),zoom:pose[2]+.018*Math.sin(t*.28),x:pose[0]+.035*Math.sin(t*.22),y:pose[1]+.015*Math.cos(t*.18)};
 if(cameraAccent>0){camera.zoom*=1+cameraAccent*.32;camera.x=featureMix(camera.x,coreValues[0]*.22,cameraAccent);camera.y=featureMix(camera.y,coreValues[1]*.28,cameraAccent);
 // Both persistent identities constrain the close-up: no implied disappearance.
 const deliveredX=portrait?1.65:2.55;for(const x of [coreValues[0],deliveredX]){const xx=(x-camera.x)*Math.cos(camera.yaw),zz=(x-camera.x)*Math.sin(camera.yaw),unit=portrait?.185:.225;const limit=(.42*(portrait?1:16/9))/(Math.abs(xx)*unit/(1+zz*.10));camera.zoom=Math.min(camera.zoom,limit);}}
 return {t,beat,local,duration,phase,action,assembly:featureEase(t/2.6),core:{x:coreValues[0],y:coreValues[1],z:.05,size:coreValues[2]},coreAngle:t*.028+.035*Math.sin(t*.12),closed,newRequestX:featureMix(-1.65,.64,request),delivered:{x:portrait?1.65:2.55,y:portrait?1.45:.85,z:.1,size:.13,visible:featureEase((t-22)/1)},camera,sourceMerge:beat?.id==='sources'?action:frame>9*fps?1:0,versionUpdated:beat?.id==='store'?action:frame>14*fps?1:0};
}
export function featureProject(p:{x:number;y:number;z?:number},camera:{yaw:number;zoom:number;x:number;y:number},width:number,height:number){
 const z=p.z??0,x=p.x-camera.x,xx=x*Math.cos(camera.yaw)-z*Math.sin(camera.yaw),zz=x*Math.sin(camera.yaw)+z*Math.cos(camera.yaw),scale=(height>width?width*.185:height*.225)*camera.zoom,perspective=1/(1+zz*.10);
 return {x:width*.5+xx*scale*perspective,y:height*(height>width?.55:.50)+(p.y-camera.y)*scale*perspective-zz*scale*.18,scale:scale*perspective};
}
export function featurePresenceSpec(width:number,height:number,fps:number,beats:FeatureBeat[]){return {method:'Track persistent core plus delivered endpoint on every encoded frame; inspect abrupt patch jumps, not an automatic creative pass.',coreFrames:{from:Math.ceil(fps*2.6),to:Math.round(fps*60)-1},deliveredFrames:{from:24*fps,to:60*fps-1},anchors:Array.from({length:60*fps},(_,frame)=>{const s=featureWorldState(frame,fps,beats,undefined,height>width);return {frame,core:featureProject(s.core,s.camera,width,height),delivered:featureProject(s.delivered,s.camera,width,height)};})};}
