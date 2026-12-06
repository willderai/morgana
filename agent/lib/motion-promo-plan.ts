import {z} from 'zod';
export const motionPromoBeats=[['hook',5],['connect',8],['agents',8],['human',9],['coordinate',8],['access',9],['visibility',7],['cta',6]] as const;
export const motionPromoPlanSchema=z.object({version:z.literal(1),visualTreatment:z.literal('v6-cinematic').optional(),shots:z.array(z.object({id:z.string(),from:z.number().int().min(0),durationInFrames:z.number().int().positive(),action:z.enum(['hook','connect','agents','human','coordinate','access','visibility','cta']),title:z.string().min(1).max(160),detail:z.string().max(160),claimIds:z.array(z.string()).min(1),sourceIds:z.array(z.string()).min(1)}).strict()).length(8)}).strict();
export type MotionPromoPlan=z.infer<typeof motionPromoPlanSchema>;
/** Explicit authored template, not a promise that arbitrary prose becomes motion. */
export function validateMotionPromoPlan(input:unknown,timeline:{fps:number;durationInFrames:number;scenes:any[]}){
 const plan=motionPromoPlanSchema.parse(input);
 if(timeline.durationInFrames!==60*timeline.fps||timeline.scenes.length!==8)throw Error('Motion promo requires the authored60-second continuous workflow');
 const same=(a:string[],b:string[])=>a.length===b.length&&new Set(a).size===a.length&&a.every(v=>b.includes(v));let from=0;
 for(const [i,[id,seconds]] of motionPromoBeats.entries()){
  const shot=plan.shots[i],scene=timeline.scenes[i];
  if(shot.id!==id||shot.action!==id||scene.id!==id||shot.from!==from||scene.from!==from||shot.durationInFrames!==seconds*timeline.fps||scene.frames!==shot.durationInFrames||scene.kind!=='motion')throw Error(`Motion promo ${id} differs from implemented workflow timing`);
  if(shot.title!==scene.headline||shot.detail!==(scene.actionText??'')||!same(shot.claimIds,scene.claimIds)||!same(shot.sourceIds,scene.sourceIds))throw Error(`Motion promo ${id} copy/evidence differs from accepted storyboard`);
  from+=shot.durationInFrames;
 }
 return plan;
}
export function motionPromoLayerManifest(props:any){
 const all={from:0,durationInFrames:props.durationInFrames};
 return {
  aRoll:props.motionPlan.shots.map((shot:any)=>({...shot,source:{kind:'persistent-procedural-product-concept',module:'video/motion-promo-world.ts'}})),
  bRoll:[{...all,source:{kind:'camera-depth-lighting',module:'video/motion-promo-math.ts'}}],
  effects:[{...all,source:{kind:'object-matched-motion',module:'video/motion-promo-world.ts'}},...props.assets.filter((a:any)=>a.id==='cut-accents').map((a:any)=>({...all,source:{kind:'original-local-sound-design',file:a.file,sha256:a.sha256}}))],
  text:props.motionPlan.shots.map((shot:any)=>({...shot,source:{kind:'shot-specific-authored-typography',module:'video/motion-promo-film.ts',fonts:props.fonts}})),
  voice:[],music:[{...all,source:{kind:'accepted-score-local-rearrangement',file:props.music}}],
 };
}
