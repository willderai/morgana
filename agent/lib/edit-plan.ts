import {z} from 'zod';
export const editTracks=['aRoll','bRoll','effects','voice','music','text'] as const;
const crop=z.object({x:z.number().min(0).max(1),y:z.number().min(0).max(1),width:z.number().positive().max(1),height:z.number().positive().max(1)}).strict().refine(c=>c.x+c.width<=1.000001&&c.y+c.height<=1.000001,'Crop must stay inside its source');
const cue=z.object({id:z.string().min(1).max(80),sceneId:z.string().min(1).max(80),from:z.number().int().min(0),durationInFrames:z.number().int().positive(),treatment:z.string().min(1).max(60),assetId:z.string().max(120).optional(),text:z.string().max(240).optional(),crop:crop.optional(),cropVariants:z.object({landscape:crop,portrait:crop}).optional(),gain:z.number().finite().min(0).max(2).optional(),fadeInFrames:z.number().int().min(0).optional(),fadeOutFrames:z.number().int().min(0).optional()}).strict();
export const editPlanSchema=z.object({version:z.literal(1),visualMode:z.enum(['captured-proof','animated-concept']).optional(),fps:z.number().int().min(15).max(60),durationInFrames:z.number().int().positive(),tracks:z.object({aRoll:z.array(cue).max(40),bRoll:z.array(cue).max(40),effects:z.array(cue).max(60),voice:z.array(cue).max(10),music:z.array(cue).max(10),text:z.array(cue).max(40)}).strict()}).strict().superRefine((p,ctx)=>{
 const ids=new Set<string>();
 for(const track of editTracks)for(const c of p.tracks[track]){
  if(ids.has(c.id))ctx.addIssue({code:'custom',message:'Cue IDs must be unique across tracks'});ids.add(c.id);
  if(c.from+c.durationInFrames>p.durationInFrames)ctx.addIssue({code:'custom',message:`Cue ${c.id} exceeds master timeline`});
  if((c.fadeInFrames??0)+(c.fadeOutFrames??0)>c.durationInFrames)ctx.addIssue({code:'custom',message:`Cue ${c.id} fades exceed duration`});
 }
});
export type EditPlan=z.infer<typeof editPlanSchema>;
/** Structural synchronization gate; creative/readability approval still requires actual playback. */
export function validateEditPlan(plan:unknown,timeline:{fps:number;durationInFrames:number;scenes:{id:string;from:number;frames:number}[]},assets:{id:string;kind:string;source?:string}[]){
 const parsed=editPlanSchema.parse(plan);
 if(parsed.visualMode==='animated-concept'&&parsed.tracks.aRoll.some(c=>c.assetId||c.treatment!=='animated-product'))throw new Error('Animated concept A-roll must not render image or capture assets');
 if(parsed.visualMode==='animated-concept'&&parsed.tracks.bRoll.some(c=>c.assetId||c.treatment!=='continuous-world'))throw new Error('Animated concept B-roll must use the continuous world without media planes');
 if(parsed.fps!==timeline.fps||parsed.durationInFrames!==timeline.durationInFrames)throw new Error('Edit plan must match master frame rate and duration');
 const treatments:Record<string,string[]>={aRoll:['establish','focus','animated-product'],bRoll:['paper','dawn','mineral','triptych','abstract-video','continuous-world'],effects:['transition','knowledge-save','knowledge-retrieve','future-gate','continuous-actions'],voice:['scheduled-voice'],music:['speech-ducked-music','instrumental-score'],text:['title','chapter','label','cta']};
 for(const track of editTracks)for(const c of parsed.tracks[track]){
  if(!treatments[track].includes(c.treatment))throw new Error(`Cue ${c.id} has an unsupported ${track} treatment`);
  if(track==='text'&&!c.text?.trim())throw new Error(`Text cue ${c.id} has no copy`);
  const scene=timeline.scenes.find(s=>s.id===c.sceneId);
  if(c.sceneId!=='all'&&(!scene||c.from<scene.from||c.from+c.durationInFrames>scene.from+scene.frames))throw new Error(`Cue ${c.id} crosses its declared scene`);
  if(c.assetId&&!['narration','music'].includes(c.assetId)){
   const wanted=c.assetId.includes('{variant}')?['landscape','portrait'].map(v=>c.assetId!.replace('{variant}',v)):[c.assetId];
   if(wanted.some(id=>!assets.some(a=>a.id===id)))throw new Error(`Cue ${c.id} references missing accepted media`);
  }
 }
 for(const scene of timeline.scenes.filter(s=>['scope','audit','revoke'].includes(s.id))){
  if(parsed.visualMode==='animated-concept'){
   if(!parsed.tracks.aRoll.some(c=>c.sceneId===scene.id&&c.treatment==='animated-product'&&c.durationInFrames>=timeline.fps*1.5))throw new Error(`Scene ${scene.id} requires an animated product action`);
   continue;
  }
  const proof=parsed.tracks.aRoll.find(c=>c.sceneId===scene.id&&c.treatment==='establish'&&c.durationInFrames>=Math.ceil(1.5*timeline.fps));
  if(!proof)throw new Error(`Scene ${scene.id} requires a genuine proof hold of at least 1.5 seconds`);
  const wanted=proof.assetId?.includes('{variant}')?['landscape','portrait'].map(v=>proof.assetId!.replace('{variant}',v)):[proof.assetId];
  if(!proof.assetId||wanted.some(id=>!assets.some(a=>a.id===id&&a.kind==='image'&&['captured-site-asset','website-screenshot','research-capture'].includes(a.source??''))))throw new Error(`Scene ${scene.id} proof must use genuine accepted images`);
 }
 return parsed;
}

/** Authored five-scene template. All tracks share absolute master frames. */
export function createWillderEditPlan(scenes:{id:string;from:number;frames:number;headline:string}[],fps:number):EditPlan {
 if(scenes.map(s=>s.id).join(',')!=='hook,scope,audit,revoke,cta')throw new Error('Layered Willder template requires hook,scope,audit,revoke,cta');
 const durationInFrames=scenes.reduce((n,s)=>Math.max(n,s.from+s.frames),0);
 const tracks:EditPlan['tracks']={aRoll:[],bRoll:[],effects:[],voice:[],music:[],text:[]};
 const sec=(n:number)=>Math.round(n*fps);
 for(const [index,s] of scenes.entries()){
  if(s.frames<sec(6))throw new Error('Layered template requires scenes at least six seconds');
  const hero=s.id==='hook'||s.id==='cta';
  tracks.bRoll.push({id:`plate-${s.id}`,sceneId:s.id,from:s.from,durationInFrames:s.frames,treatment:s.id==='hook'?'triptych':s.id==='scope'?'paper':s.id==='audit'?'dawn':s.id==='revoke'?'mineral':'dawn',...(hero?{assetId:`renaissance-art-${s.id}`}:{})});
  if(!hero){
   const step=s.id==='scope'?'save':s.id==='audit'?'connect':'control';
   tracks.aRoll.push({id:`proof-${s.id}`,sceneId:s.id,from:s.from,durationInFrames:sec(2),treatment:'establish',assetId:`site-${step}-{variant}`});
   tracks.aRoll.push({id:`focus-${s.id}`,sceneId:s.id,from:s.from+sec(2),durationInFrames:sec(1.5),treatment:'focus',assetId:`site-${step}-{variant}`,cropVariants:{landscape:{x:.5,y:.2,width:.5,height:.67},portrait:{x:0,y:s.id==='revoke'?.50:.38,width:1,height:s.id==='revoke'?.50:.62}}});
   tracks.bRoll.push({id:`footage-${s.id}`,sceneId:s.id,from:s.from+sec(3.5),durationInFrames:s.frames-sec(3.5),treatment:'abstract-video',assetId:s.id});
   tracks.effects.push({id:`action-${s.id}`,sceneId:s.id,from:s.from+sec(3.5),durationInFrames:s.frames-sec(3.5),treatment:s.id==='scope'?'knowledge-save':s.id==='audit'?'knowledge-retrieve':'future-gate'});
   tracks.text.push({id:`chapter-${s.id}`,sceneId:s.id,from:s.from,durationInFrames:sec(3.5),treatment:'chapter',text:`0${index} / ${step==='save'?'Save knowledge':step==='connect'?'Connect your AI':'Control access'}`});
  }else tracks.text.push({id:`title-${s.id}`,sceneId:s.id,from:s.from+sec(.5),durationInFrames:s.frames-sec(.8),treatment:s.id==='cta'?'cta':'title',text:s.headline,fadeInFrames:sec(.35),fadeOutFrames:sec(.35)});
  if(index>0)tracks.effects.push({id:`bridge-${s.id}`,sceneId:'all',from:s.from-sec(.25),durationInFrames:sec(.5),treatment:'transition'});
 }
 tracks.voice.push({id:'voice-master',sceneId:'all',from:0,durationInFrames,treatment:'scheduled-voice',assetId:'narration',gain:1.413});
 tracks.music.push({id:'music-master',sceneId:'all',from:0,durationInFrames,treatment:'speech-ducked-music',assetId:'music',gain:.2512,fadeInFrames:sec(.5),fadeOutFrames:sec(1)});
 return editPlanSchema.parse({version:1,fps,durationInFrames,tracks});
}

/** Continuous authored concept: images remain research/storyboard references only. */
export function createContinuousEditPlan(scenes:{id:string;from:number;frames:number;headline:string}[],fps:number):EditPlan{
 if(scenes.some((s,i)=>s.frames!==6*fps||s.from!==i*6*fps))throw new Error('Continuous template requires five six-second scenes');
 const previous=createWillderEditPlan(scenes,fps),durationInFrames=previous.durationInFrames;
 return editPlanSchema.parse({version:1,visualMode:'animated-concept',fps,durationInFrames,tracks:{
  aRoll:scenes.map(s=>({id:'continuous-'+s.id,sceneId:s.id,from:s.from,durationInFrames:s.frames,treatment:'animated-product'})),
  bRoll:[{id:'continuous-world',sceneId:'all',from:0,durationInFrames,treatment:'continuous-world'}],
  effects:[{id:'continuous-actions',sceneId:'all',from:0,durationInFrames,treatment:'continuous-actions'}],
  voice:previous.tracks.voice,music:previous.tracks.music,text:scenes.map(s=>({id:'motion-title-'+s.id,sceneId:s.id,from:s.from,durationInFrames:s.frames,treatment:s.id==='cta'?'cta':s.id==='hook'?'title':'chapter',text:s.headline}))
 }});
}
