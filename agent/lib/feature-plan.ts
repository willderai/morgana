import {z} from 'zod';
import {editPlanSchema,type EditPlan} from './edit-plan.js';

export const featureBeatSeconds=[['hook',4],['sources',5],['store',5],['discover',5],['connect',5],['scope',6],['audit',5],['revoke',6],['lineage',6],['tools',6],['cta',7]] as const;
const color=z.string().regex(/^#[0-9a-f]{6}$/i);
export const featurePlanSchema=z.object({
 version:z.literal(1),
 beats:z.array(z.object({id:z.string(),featureIds:z.array(z.string()).min(1),from:z.number().int().min(0),durationInFrames:z.number().int().positive(),mechanism:z.string().min(1),title:z.string().min(1),claimIds:z.array(z.string()).min(1),sourceIds:z.array(z.string()).min(1),shortlabels:z.array(z.string()).optional()}).strict()).length(11),
 palette:z.object({ink:color,forest:color,ice:color,sunset:color,marble:color}).strict(),
}).strict();
export type FeaturePlan=z.infer<typeof featurePlanSchema>;
export function validateFeaturePlan(input:unknown,timeline:{fps:number;durationInFrames:number;scenes:{id:string;from:number;frames:number;kind?:string;headline?:string;claimIds?:string[];sourceIds?:string[]}[]}){
 const plan=featurePlanSchema.parse(input);
 if(timeline.durationInFrames!==60*timeline.fps||timeline.scenes.length!==11)throw new Error('Feature film requires the authored 60-second, eleven-beat timeline');
 let cursor=0;
 for(const [i,[id,seconds]] of featureBeatSeconds.entries()){
  const beat=plan.beats[i],scene=timeline.scenes[i];
  if(beat.id!==id||scene.id!==id||beat.from!==cursor||scene.from!==cursor||beat.durationInFrames!==seconds*timeline.fps||scene.frames!==beat.durationInFrames||scene.kind!=='motion')throw new Error(`Feature beat ${id} does not match its implemented mechanism and timing`);
  const same=(a:string[],b:string[]=[])=>new Set(a).size===new Set(b).size&&a.every(v=>b.includes(v));
  if(beat.title!==scene.headline||!same(beat.claimIds,scene.claimIds)||!same(beat.sourceIds,scene.sourceIds))throw new Error(`Feature beat ${id} must use its scene copy and cited evidence`);
  cursor+=beat.durationInFrames;
 }
 return plan;
}
export function createFeatureEditPlan(scenes:{id:string;from:number;frames:number;headline:string}[],fps:number):EditPlan{
 const durationInFrames=scenes.reduce((n,s)=>Math.max(n,s.from+s.frames),0);
 return editPlanSchema.parse({version:1,visualMode:'animated-concept',fps,durationInFrames,tracks:{
  aRoll:scenes.map(s=>({id:`feature-${s.id}`,sceneId:s.id,from:s.from,durationInFrames:s.frames,treatment:'animated-product'})),
  bRoll:[{id:'feature-world',sceneId:'all',from:0,durationInFrames,treatment:'continuous-world'}],
  effects:[{id:'feature-actions',sceneId:'all',from:0,durationInFrames,treatment:'continuous-actions'}],
  voice:[{id:'voice-master',sceneId:'all',from:0,durationInFrames,treatment:'scheduled-voice',assetId:'narration',gain:1.413}],
  music:[{id:'music-master',sceneId:'all',from:0,durationInFrames,treatment:'speech-ducked-music',assetId:'music',gain:.3,fadeInFrames:12,fadeOutFrames:36}],
  text:scenes.map(s=>({id:`feature-type-${s.id}`,sceneId:s.id,from:s.from,durationInFrames:s.frames,treatment:s.id==='hook'?'title':s.id==='cta'?'cta':'chapter',text:s.headline})),
 }});
}
export function featureLayerManifest(props:any){
 const common={from:0,durationInFrames:props.durationInFrames};
 return {
  aRoll:props.featurePlan.beats.map((b:any)=>({...b,source:{kind:'procedural-vector',module:'video/feature-world.ts',evidenceMode:'source-supported-concept'}})),
  bRoll:[{...common,source:{kind:'procedural-vector',module:'video/feature-world.ts'}}],
  effects:[{...common,source:{kind:'procedural-vector',module:'video/feature-world.ts'}},...props.assets.filter((a:any)=>a.id==='cut-accents').map((a:any)=>({...common,source:{kind:'local-audio',file:a.file,sha256:a.sha256}}))],
  text:[{...common,source:{kind:'authored-text-and-inline-brand-vector',module:'video/feature-type.ts',fonts:props.fonts,brandSources:props.assets.filter((a:any)=>['brand-mark','brand-wordmark'].includes(a.id)).map((a:any)=>({id:a.id,sha256:a.sha256})),copy:props.scenes.map((s:any)=>s.headline)}}],
  voice:[{...common,source:{kind:'scene-scheduled-narration',file:props.narration}}],
  music:[{...common,speechGainRatio:.354,source:{kind:'locally-restructured-accepted-score',file:props.music}}],
 };
}
