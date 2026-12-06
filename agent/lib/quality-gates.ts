import {briefSchema, type Brief} from './contracts.js';
import {validateStoryboard} from './script.js';
export type GateStage='research'|'script'|'assets'|'editing'|'review';
export type GateDefect={code:string;message:string;owner:GateStage};
export type GateInputs={research?:unknown;storyboard?:unknown;assets?:unknown;editing?:unknown};
export type GateResult={passed:boolean;defects:GateDefect[];doneCondition:string;reviewRequired:boolean};
const object=(value:unknown):Record<string,any>=>value && typeof value==='object' && !Array.isArray(value)?value as Record<string,any>:{};
const array=(value:unknown):any[]=>Array.isArray(value)?value:[];
const nonempty=(value:unknown):value is string=>typeof value==='string'&&value.trim().length>0;
const hash=(value:unknown)=>typeof value==='string'&&/^[a-f0-9]{64}$/.test(value);
const conditions:Record<GateStage,string>={
 research:'Captured sources and classified source-backed observations, inferences and unknowns support a usable product/brand dossier. Website statements remain first-party evidence, not independently verified outcomes.',
 script:'Validated scenes match duration, use valid evidence references and provide executable visual direction. Live factual copy uses observed claims only.',
 assets:'Required scene media, narration alignment and requested music are complete and provenance/hash recorded; exact product UI comes from captures.',
 editing:'Technical QA passes and every requested variant has the expected dimensions, timeline duration and export hash. Human factual, motion and audio review remain separate.',
 review:'Sample review passes with zero critical or major defects and technical QA passes. Live full playback, audible speech, rights and publication approval still require human review.',
};
/** Deterministic structural acceptance, not a browser/model verifier or publishing approval. */
export function validateStageGate(stage:GateStage, inputBrief:unknown, inputs:GateInputs, result:unknown):GateResult {
 const defects:GateDefect[]=[];
 const fail=(code:string,message:string,owner:GateStage=stage)=>defects.push({code,message,owner});
 const parsed=briefSchema.safeParse(inputBrief);
 if(!parsed.success)return {passed:false,defects:[{code:'invalid-brief',message:parsed.error.message,owner:stage}],doneCondition:conditions[stage],reviewRequired:true};
 const brief:Brief=parsed.data,fixture=brief.mode==='offline';
 const record=object(result),research=object(inputs.research),storyboard=object(inputs.storyboard);
 const doneCondition=fixture?`OFFLINE FIXTURE ONLY: ${conditions[stage]} Synthetic artwork and silent timing tracks demonstrate plumbing; no real product, generated speech or live account verification is established.`:conditions[stage];
 if(stage==='research'){
  const sources=array(record.sources),claims=array(record.claims),sourceIds=new Set(sources.map(s=>s?.id));
  if(!sources.length || sources.some(s=>!nonempty(s?.id)||!nonempty(s?.url)||!nonempty(s?.text)))fail('research-sources','Research needs at least one identified source with URL and evidence text.');
  if(sourceIds.size!==sources.length)fail('research-source-ids','Source IDs must be unique.');
  if(fixture){if(record.mode!=='offline'||record.fixture!==true)fail('research-fixture-label','Offline research must declare mode=offline and fixture=true.');}
  else {
   if(record.mode!=='live'||record.fixture===true)fail('research-live-label','Live research cannot use offline fixtures.');
   if(!claims.length||!claims.some(c=>c?.status==='observed'))fail('research-observed-claims','Live research needs at least one source-backed observed claim; inferences alone cannot support factual copy.');
  }
  const claimIds=new Set();
  for(const claim of claims){
   if(!nonempty(claim?.id)||claimIds.has(claim.id)||!nonempty(claim?.text)||!['observed','inferred','unknown'].includes(claim?.status)){fail('research-claim-classification','Claims require unique IDs, text and observed/inferred/unknown classification.');continue;}
   claimIds.add(claim.id);
   if(!Array.isArray(claim.sourceIds)||claim.sourceIds.some((id:unknown)=>!sourceIds.has(id))||(claim.status!=='unknown'&&!claim.sourceIds.length))fail('research-claim-sources',`Claim ${claim.id} lacks valid source references.`);
  }
  const product=object(record.product),brand=object(record.brand),market=object(record.market);
  if(!nonempty(product.name)||!nonempty(object(product.summary).text)||!Array.isArray(product.features)||!Array.isArray(product.pricing)||!Array.isArray(product.unknowns))fail('research-product-dossier','Product dossier needs a name, summary, feature list, pricing disposition and explicit unknowns list.');
  if(!Array.isArray(market.unknowns))fail('research-market-unknowns','Market uncertainties must have an explicit unknowns list.');
  if(!array(brand.motionGuidelines).some(nonempty)&&(!array(brand.typography).length||!array(brand.colors).length))fail('research-brand-usable','Brand needs typography and color evidence or explicit motion guidelines for a usable fallback.');
  // Validate nested observation labels without inventing facts absent from the browser evidence.
  const visit=(value:any):void=>{
   if(!value||typeof value!=='object')return;
   if(typeof value.text==='string'&&'confidence' in value){
    if(!['observed','inferred','unknown'].includes(value.confidence)||!Array.isArray(value.sourceIds)||value.sourceIds.some((id:unknown)=>!sourceIds.has(id))||(value.confidence!=='unknown'&&!value.sourceIds.length))fail('research-observation-classification','Dossier observations must distinguish observed/inferred/unknown and cite captured sources when supported.');
   }
   for(const child of Object.values(value))visit(child);
  };visit(product);visit(brand);visit(market);
 } else if(stage==='script'){
  if(!inputs.research)fail('script-research','Script gate requires accepted research.');
  else try {const validated=validateStoryboard(brief,research,result);if(Object.values(validated.brand).some(value=>!nonempty(value)))fail('script-brand-tokens','Storyboard brand tokens must be usable nonempty strings.');if(fixture&&validated.evidenceMode!=='fixture')fail('script-fixture-label','Offline storyboard must label evidenceMode=fixture.');}
  catch(error){fail('script-validation',error instanceof Error?error.message:'Storyboard validation failed.');}
 } else if(stage==='assets'){
  if(!array(storyboard.scenes).length)fail('assets-storyboard','Asset gate requires a storyboard with scenes.');
  if(record.status!=='complete')fail('assets-incomplete','Asset manifest must be complete before editing.');
  if(array(record.unknowns).length)fail('assets-unresolved','Resolve asset generation failures before editing.');
  const assets=array(record.assets),ids=new Set();
  for(const asset of assets){
   if(!nonempty(asset?.id)||ids.has(asset.id)||!nonempty(asset?.path)||!['image','video','audio'].includes(asset?.kind)||!nonempty(asset?.source)||!hash(asset?.sha256))fail('assets-provenance','Each asset needs a unique ID, media kind, local path, provenance source and SHA-256.');
   ids.add(asset?.id);
   if(!fixture&&asset?.source==='offline-fixture')fail('assets-live-fixture','Live production cannot use fixture media.');
  }
  for(const scene of array(storyboard.scenes)){
   if(!['ui','image','generated_video'].includes(scene?.kind))continue;
   const matching=assets.filter(a=>a.sceneId===scene.id&&['image','video'].includes(a.kind));
   if(!matching.length)fail('assets-required-shot',`Scene ${scene.id} has no required visual media.`);
   else if(!fixture&&scene.kind==='ui'&&!matching.some(a=>a.source==='research-capture'))fail('assets-exact-ui',`UI scene ${scene.id} must use an actual research capture.`);
   else if(!fixture&&scene.kind==='generated_video'&&!matching.some(a=>a.kind==='video'))fail('assets-generated-video',`Generated video scene ${scene.id} requires video, not a still stand-in.`);
  }
  const hasNarration=array(storyboard.scenes).some(s=>nonempty(s?.narration));
  if(storyboard.audioMode==='music-only'&&(hasNarration||record.narrationPath||array(object(record.alignment).words).length||assets.some(a=>a.id==='narration')))fail('assets-music-only','Music-only promotional film must not carry a narration stem or speech alignment.');
  const audio=(file:unknown)=>nonempty(file)&&assets.some(a=>a.path===file&&a.kind==='audio');
  if(hasNarration){
   if(!audio(record.narrationPath))fail('assets-narration','Nonempty script narration requires an accepted audio asset.');
   const words=array(object(record.alignment).words);
   if(!words.length||words.some(w=>!nonempty(w?.text)||!Number.isFinite(w?.start)||!Number.isFinite(w?.end)||w.start<0||w.end<w.start||w.end>brief.durationSeconds+.25))fail('assets-alignment','Narration requires usable word alignment within the locked timeline.');
   if(!fixture&&object(record.alignment).source==='offline-fixture')fail('assets-live-alignment','Live narration cannot use synthetic fixture alignment.');
  }
  if(!fixture&&brief.music&&!audio(record.musicPath))fail('assets-music','Music requested by the brief requires an accepted music audio asset.');
  if(['feature-film','premium-film','promo-film','hype-film','motion-promo','brand-motion','new-film'].includes(storyboard.renderStyle))for(const family of ['fraunces','manrope']){
   const font=object(object(record.fonts)[family]);
   if(!nonempty(font.path)||!hash(font.sha256)||!nonempty(font.sourceUrl))fail('assets-font',`Feature film requires source and integrity evidence for ${family}.`);
  }
 } else if(stage==='editing'){
  const qa=object(record.qa),exports=array(record.exports),requested=brief.variants;
  if(!array(storyboard.scenes).length||object(inputs.assets).status!=='complete')fail('editing-inputs','Editing requires a storyboard and complete asset manifest.');
  if(qa.passed!==true||array(qa.defects).some(d=>d?.severity==='critical'||d?.severity==='major')||array(qa.checks).some(c=>c?.passed!==true||!nonempty(c?.name)))fail('editing-qa','Technical QA must pass without failed checks or critical/major defects.');
  if(!array(qa.checks).length)fail('editing-qa-evidence','Technical QA requires recorded checks, not only a passed flag.');
  if(exports.length!==requested.length)fail('editing-variant-count','Export count must match the requested variants.');
  const remaining=[...exports];
  for(const variant of requested){
   const index=remaining.findIndex(v=>v?.width===variant.width&&v?.height===variant.height);
   if(index<0){fail('editing-variant-dimensions',`Missing ${variant.width}x${variant.height} export.`);continue;}
   const video=remaining.splice(index,1)[0];
   if(!nonempty(video.path)||!hash(video.sha256)||!Number.isFinite(video.durationSeconds)||Math.abs(video.durationSeconds-brief.durationSeconds)>2/brief.fps)fail('editing-export-integrity',`Export ${variant.width}x${variant.height} needs a path, SHA-256 and matching duration.`);
  }
 } else if(stage==='review'){
  if(object(object(inputs.editing).qa).passed!==true)fail('review-editing-qa','Sample review cannot accept failed technical QA.');
  if(record.passed!==true)fail('review-failed','Review must explicitly pass.');
  for(const defect of array(record.defects))if(['critical','major'].includes(defect?.severity)){
   const owners:Record<string,GateStage>={fact:'research',creative:'script',asset:'assets',edit:'editing'};
   fail('review-repair',`${defect.sceneId?`Scene ${defect.sceneId}: `:''}${defect.message||'Review defect requires repair.'}`,owners[defect.category]||'review');
  }
  if(!Array.isArray(record.defects)||record.defects.some((d:any)=>!['critical','major','minor'].includes(d?.severity)||d.severity==='critical'||d.severity==='major'))fail('review-defects','Review requires an explicit defect list with zero critical/major defects.');
  if(!Array.isArray(record.limitations)||!record.limitations.some(nonempty))fail('review-limitations','Review must explicitly record sampling and verification limitations.');
  if(fixture&&record.mode!=='fixture')fail('review-fixture-label','Offline review must declare mode=fixture.');
  if(!fixture&&record.mode==='fixture')fail('review-live-fixture','Live review cannot accept fixture-only review.');
 }
 return {passed:defects.length===0,defects,doneCondition,reviewRequired:!fixture||stage!=='review'};
}
