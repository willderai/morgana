import {spawn} from 'node:child_process';
import {worldState,projectPoint} from '../../video/motion-world-math.js';
import {featureWorldState,featureProject,type FeatureBeat} from '../../video/feature-world-math.js';
export type ObjectSample={frame:number;original:number;delivered:number};
/** This authored world keeps both paper objects visible after their assembly/delivery. */
export function motionDiscontinuities(samples:ObjectSample[],fps:number){
 const events:{object:string;frame:number;timestampSeconds:number;before:number;after:number}[]=[];
 for(const [object,start] of [['original',4.5],['delivered',17]] as const){
  for(let i=1;i<samples.length;i++){
   if(samples[i].frame<Math.ceil(start*fps))continue;
   const before=samples[i-1][object],after=samples[i][object];
   if(Math.abs(after-before)>35)events.push({object,frame:samples[i].frame,timestampSeconds:samples[i].frame/fps,before,after});
  }
 }
 return events;
}
/** Inspect the encoded movie, not Remotion stills: Chromium SVG compositing can differ. */
export async function inspectContinuousObjects(file:string,width:number,height:number,fps:number,expectedFrames:number){
 return inspectTrackedObjects(file,width,height,fps,expectedFrames,frame=>{
  const state=worldState(frame/fps);
  return {original:projectPoint(state.object,state.camera,width,height),delivered:projectPoint(state.delivered,state.camera,width,height)};
 },samples=>motionDiscontinuities(samples,fps),'continuous');
}
export async function inspectFeatureObjects(file:string,width:number,height:number,fps:number,expectedFrames:number,beats:FeatureBeat[]){
 return inspectTrackedObjects(file,width,height,fps,expectedFrames,frame=>{
  const state=featureWorldState(frame,fps,beats,undefined,height>width);
  return {original:featureProject(state.core,state.camera,width,height),delivered:featureProject(state.delivered,state.camera,width,height)};
 },samples=>featureDiscontinuities(samples,fps),'feature',{original:Math.ceil(2.6*fps),delivered:24*fps});
}
/** The delivered endpoint is intentionally outside the opening close-up before it exists. */
export function featureDiscontinuities(samples:ObjectSample[],fps:number){
  const events:any[]=[];
  for(const [object,start,threshold] of [['original',2.6,18],['delivered',24,45]] as const)for(let i=1;i<samples.length;i++){
   const before=samples[i-1][object],after=samples[i][object];
   if(samples[i-1].frame>=Math.ceil(start*fps)&&Math.abs(after-before)>threshold)events.push({object,frame:samples[i].frame,timestampSeconds:samples[i].frame/fps,before,after});
  }
  return events;
}
async function inspectTrackedObjects(file:string,width:number,height:number,fps:number,expectedFrames:number,anchors:(frame:number)=>{original:{x:number;y:number};delivered:{x:number;y:number}},detect:(samples:ObjectSample[])=>any[],template:string,startFrames={original:0,delivered:0}){
 const w=Math.ceil(width/4),h=Math.ceil(height/4),frameBytes=w*h*3;
 const process=spawn('ffmpeg',['-v','error','-i',file,'-vf',`scale=${w}:${h},format=rgb24`,'-f','rawvideo','-'],{stdio:['ignore','pipe','pipe']});
 let stderr='';process.stderr.on('data',data=>{stderr=(stderr+String(data)).slice(-4096);});
 const completion=new Promise<void>((resolve,reject)=>{process.once('error',reject);process.once('close',code=>code===0?resolve():reject(new Error(`Continuous motion decode failed: ${stderr}`)));});
 // Attach a rejection handler immediately while stdout is being consumed.
 void completion.catch(()=>{});
 const samples:ObjectSample[]=[];let pending=Buffer.alloc(0),frame=0;
 for await(const chunk of process.stdout){
  pending=Buffer.concat([pending,chunk]);
  while(pending.length>=frameBytes){
   const rgb=pending.subarray(0,frameBytes),points=anchors(frame);
   const mean=(point:{x:number;y:number})=>{
    const x=Math.round(point.x*w/width),y=Math.round(point.y*h/height);
    let sum=0,count=0;
    for(let yy=Math.max(0,y-2);yy<Math.min(h,y+3);yy++)for(let xx=Math.max(0,x-2);xx<Math.min(w,x+3);xx++){const i=(yy*w+xx)*3;sum+=rgb[i]+rgb[i+1]+rgb[i+2];count+=3;}
    if(!count)throw new Error('Continuous hero object left the decoded frame');
    return sum/count;
   };
   samples.push({frame,original:frame>=startFrames.original?mean(points.original):0,delivered:frame>=startFrames.delivered?mean(points.delivered):0});frame++;pending=pending.subarray(frameBytes);
  }
 }
 await completion;
 if(pending.length||frame!==expectedFrames)throw new Error('Continuous motion QA decoded an unexpected frame count');
 const events=detect(samples);
 return {passed:events.length===0,decodedFrames:frame,events,method:`Every encoded frame: track 5×5 RGB patches at projected original/delivered object centers at quarter resolution using ${template} world geometry. Flag abrupt ${template==='feature'?'>18/255 original or >45/255 delivered':'>35/255'} intensity changes after assembly/delivery.`,limitation:'Template-specific flicker check; does not certify creative quality, all object pixels, or audible playback.'};
}
