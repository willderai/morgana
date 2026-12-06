import {z} from 'zod';
export const brandActions=['context','atoms','connected','you','direct','agents','memory','access','trace','together','cta'] as const;
export const brandMotionPlanSchema=z.object({version:z.literal(1),shots:z.array(z.object({id:z.enum(brandActions),from:z.number().int().min(0),durationInFrames:z.number().int().positive(),title:z.string().min(1).max(160),detail:z.string().max(160),claimIds:z.array(z.string()).min(1),sourceIds:z.array(z.string()).min(1)}).strict()).min(7).max(11)}).strict();
export function validateBrandMotionPlan(input:unknown,timeline:{fps:number;durationInFrames:number;scenes:any[]}){
 const plan=brandMotionPlanSchema.parse(input);let from=0;const seen=new Set<string>();
 const same=(a:string[],b:string[])=>a.length===b.length&&new Set(a).size===a.length&&a.every(id=>b.includes(id));
 if(plan.shots.length!==timeline.scenes.length)throw Error('Brand motion shots must match storyboard scenes');
 for(const [i,shot]of plan.shots.entries()){
  const scene=timeline.scenes[i];if(seen.has(shot.id)||shot.from!==from||scene.id!==shot.id||scene.from!==from||scene.frames!==shot.durationInFrames||scene.kind!=='motion')throw Error('Brand motion must have unique contiguous implemented shots matching the storyboard');
  if(shot.title!==scene.headline||shot.detail!==(scene.actionText??'')||!same(shot.claimIds,scene.claimIds)||!same(shot.sourceIds,scene.sourceIds))throw Error('Brand motion copy and evidence must match the accepted storyboard');
  seen.add(shot.id);from+=shot.durationInFrames;
 }
 if(from!==timeline.durationInFrames||plan.shots.at(-1)?.id!=='cta'||plan.shots.at(-1)!.durationInFrames/timeline.fps<6)throw Error('Brand motion requires a complete timeline and six-second final CTA shot');
 return plan;
}
export function brandMotionLayerManifest(props:any){const all={from:0,durationInFrames:props.durationInFrames};return {
 aRoll:props.brandPlan.shots.map((s:any)=>({...s,source:{kind:'abstract-brand-metaphor',module:'video/brand-motion-world.ts'}})),
 bRoll:[{...all,source:{kind:'procedural-sculpture-and-studio-lighting',module:'video/brand-sculpture.ts'}}],
 effects:[{...all,source:{kind:'object-and-type-match-transitions',module:'video/brand-motion-film.ts'}}],
 text:props.brandPlan.shots.map((s:any)=>({...s,source:{kind:'authored-kinetic-typography',fonts:props.fonts}})),
 voice:[],music:[{...all,source:{kind:'accepted-score-and-effects-local-mix',file:props.music}}],
};}
