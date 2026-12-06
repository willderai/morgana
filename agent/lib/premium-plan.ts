import {z} from 'zod';
export const premiumBeatSeconds=[['hook',6],['routing',6],['correctness',6],['connectors',8],['access',9],['coordination',8],['visibility',8],['cta',9]] as const;
const color=z.string().regex(/^#[0-9a-f]{6}$/i);
export const premiumPlanSchema=z.object({
 version:z.literal(1),
 beats:z.array(z.object({id:z.string(),from:z.number().int().min(0),durationInFrames:z.number().int().positive(),title:z.string().min(1).max(100),kicker:z.string().max(60).optional(),proof:z.string().max(150).optional(),claimIds:z.array(z.string()).min(1),sourceIds:z.array(z.string()).min(1)}).strict()).length(8),
 palette:z.object({ink:color,forest:color,ice:color,sunset:color,marble:color}).strict(),
}).strict();
export type PremiumPlan=z.infer<typeof premiumPlanSchema>;
export function validatePremiumPlan(input:unknown,timeline:{fps:number;durationInFrames:number;scenes:any[]}){
 const plan=premiumPlanSchema.parse(input);
 if(timeline.durationInFrames!==60*timeline.fps||timeline.scenes.length!==8)throw new Error('Premium film requires its authored60-second eight-beat timeline');
 let cursor=0;
 for(const [i,[id,seconds]] of premiumBeatSeconds.entries()){
  const b=plan.beats[i],s=timeline.scenes[i];
  if(b.id!==id||s.id!==id||b.from!==cursor||s.from!==cursor||b.durationInFrames!==seconds*timeline.fps||s.frames!==b.durationInFrames||s.kind!=='motion')throw new Error(`Premium beat ${id} differs from implemented timing`);
  const same=(a:string[],b:string[])=>new Set(a).size===new Set(b).size&&a.every(v=>b.includes(v));
  if(b.title!==s.headline||!same(b.claimIds,s.claimIds)||!same(b.sourceIds,s.sourceIds))throw new Error(`Premium beat ${id} must retain its scene copy and evidence`);
  cursor+=b.durationInFrames;
 }
 return plan;
}
/** Promo is a separately authored story, with its own 60–90s pacing and the same sourced keystones. */
export function validatePromoPlan(input:unknown,timeline:{fps:number;durationInFrames:number;scenes:any[]}){
 const plan=premiumPlanSchema.parse(input),duration=timeline.durationInFrames/timeline.fps;
 if(duration<60||duration>90||timeline.scenes.length!==8)throw new Error('Promo requires eight authored beats over 60–90 seconds');
 let cursor=0;
 for(const [i,[id]] of premiumBeatSeconds.entries()){
  const b=plan.beats[i],s=timeline.scenes[i];
  const same=(a:string[],b:string[])=>new Set(a).size===new Set(b).size&&a.every(v=>b.includes(v));
  if(b.id!==id||s.id!==id||b.from!==cursor||s.from!==cursor||b.durationInFrames!==s.frames||b.title!==s.headline||!same(b.claimIds,s.claimIds)||!same(b.sourceIds,s.sourceIds))throw new Error(`Promo beat ${id} differs from its authored source-backed timeline`);
  cursor+=s.frames;
 }
 if(cursor!==timeline.durationInFrames)throw new Error('Promo timeline has an unaccounted gap');
 return plan;
}
export function premiumLayerManifest(props:any){
 const all={from:0,durationInFrames:props.durationInFrames};
 const bespoke=['promo-film','hype-film'].includes(props.renderStyle);
 const world=bespoke?`video/${props.renderStyle}.ts`:props.revision>=4?'video/premium-world-v4.ts':'video/premium-world.ts';
 return {
  aRoll:props.premiumPlan.beats.map((b:any)=>({...b,source:{kind:'procedural-product-concept',module:world}})),
  bRoll:[{...all,source:{kind:'procedural-light-and-camera',module:world}},...props.assets.filter((a:any)=>a.kind==='video').map((a:any)=>({sceneId:a.sceneId,source:{kind:a.source==='public-website-recording'?'actual-public-demo':'generated-material-footage',file:a.file,sha256:a.sha256,provenance:a.provenance}}))],
  effects:[{...all,source:{kind:!bespoke&&props.revision===5?'procedural-silk-water-shadow-reveals':'causal-match-transitions',module:!bespoke&&props.revision===5?'video/premium-atmosphere-v5.ts':world}},...props.assets.filter((a:any)=>a.id==='cut-accents').map((a:any)=>({...all,source:{kind:'local-sound-design',file:a.file,sha256:a.sha256}}))],
  text:[{...all,source:{kind:'authored-typography',module:bespoke?`video/${props.renderStyle==='hype-film'?'hype':'promo'}-type.ts`:props.revision===5?'video/premium-type-v5.ts':'video/premium-type.ts',fonts:props.fonts,revision:props.revision}}],
  voice:props.narration?[{...all,source:{kind:'scene-scheduled-narration',file:props.narration}}]:[],
  music:[{...all,source:{kind:'accepted-score-with-authored-dynamics',file:props.music}}],
 };
}
