import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
const short=(value:unknown,n:number)=>typeof value==='string'?value.slice(0,n):'';
async function readJson(path:string,optional=false):Promise<any>{
 let text:string;
 try{text=await readFile(path,'utf8');}catch(error:any){if(optional&&error.code==='ENOENT')return undefined;throw new Error(`Creative guidance could not read ${path}: ${error.message}`);}
 try{return JSON.parse(text);}catch{throw new Error(`Creative guidance invalid JSON: ${path}`);}
}
/** Curated craft context only. Reference claims never become product evidence. */
export async function creativeGuidance(brief:{mode?:string;videoType?:string;visualMode?:string},root=process.env.VIDEO_STUDIO_PROJECT_ROOT||process.cwd()):Promise<any>{
 if(brief.mode==='offline')return undefined;
 const policy=await readJson(resolve(root,'config/creative-principles.json'));
 const viewer=await readJson(resolve(root,'config/viewer-review-rubric.json'),true);
 const library=await readJson(resolve(root,'config/reference-library.json'),true);
 const result:any={kind:'creative-authoring-guidance',scope:brief.videoType,epistemicRule:'Reference observations concern craft only. Psychological effects are hypotheses. Reference product claims are never evidence about this product. Sampled review cannot certify motion or audio.',requirements:(policy.requirements??[]).slice(0,8).map((r:any)=>({id:short(r.id,24),check:short(r.check,120)})),shotGrammar:{storage:short(policy.shotGrammar?.storage,80),fields:(policy.shotGrammar?.requiredFields??[]).slice(0,10).map((v:any)=>short(v,24)),beatFields:(policy.shotGrammar?.beatFields??[]).slice(0,10).map((v:any)=>short(v,24))},references:[]};
 // Non-trimmable direct-provider policy. Keep story meaning ahead of optional reference detail.
 result.fundamentals={
  audienceAndGoal:'Choose one audience, recognizable job/pain and intended goal. Do not make a feature inventory the story.',
  causalStory:'Recognizable pain → visible before/action/after → useful benefit/payoff → curiosity CTA. The product must enable the change; preserve human direction.',
  objectMeaning:'Give people, agents and context stable distinct identities. Keep the same object through cause and result; generic ornament cannot substitute for proof.',
  soundAndMotion:'Develop composition around focal actions. Let music tension/release land on the meaningful outcome, never an arbitrary label.',
  openingProof:'Inspect a short opening animatic with its audio before full render. Technical checks and model scores do not establish viewer impact.',
  policyPurpose:short(viewer?.fundamentalsBeforeFullRender?.purpose??'Creative authoring policy; no automated perceptual validation claim.',95),
 };
 const allReferences=Array.isArray(library)?library:library?.references??library?.items??[];
 if(brief.visualMode==='animated-concept'){
  result.visualMode='animated-concept';
  const proof=result.requirements.find((r:any)=>r.id==='proof');
  if(proof)proof.check='Images are evidence/storyboard references only. Show source-supported moving concepts, labelled as conceptual animation.';
 }
 const selected=Array.isArray(library?.selectedReferenceIds)?library.selectedReferenceIds:[];
 const references=[...selected.map((id:string)=>allReferences.find((ref:any)=>ref.id===id)).filter(Boolean),...allReferences.filter((ref:any)=>!selected.includes(ref.id))];
 result.firstPrinciples=(library?.firstPrinciples??[]).slice(0,2).map((p:any)=>({principle:short(p.principle,35),decision:short(p.decision,80)}));
 result.psychologicalApplications=(library?.psychologicalPrinciples??[]).slice(0,2).map((p:any)=>({id:short(p.id,35),hypothesis:short(p.applicationHypothesis,80),limit:short(p.limit,80)}));
 for(const ref of references){
  if(result.references.length>=3)break;
  const coverage=ref.inspectedCoverage;
  const observed=typeof coverage==='string'?/observed|inspected/i.test(coverage)&&!/unobserved|not inspected|not observed/i.test(coverage):coverage?.status==='observed'||coverage?.observed===true;
  if(!observed)continue;
  result.references.push({id:short(ref.id,60),inspectedCoverage:typeof coverage==='string'?short(coverage,60):{status:'observed',timeRange:short(coverage.timeRange,40)},techniques:(ref.techniques??ref.observedTechniques??[]).slice(0,2).map((t:any)=>typeof t==='string'?{observation:short(t,100)}:{observation:short(t.observation??t.observedTechnique??t.technique,100),hypothesis:short(t.hypothesis??t.inferredPurpose,60)})});
 }
 // Fundamentals are never removed. Optional reference context yields before structural proof guarantees.
 const priority=['proof','continuity','caption','coverage'];
 result.requirements.sort((a:any,b:any)=>(priority.includes(a.id)?priority.indexOf(a.id):4)-(priority.includes(b.id)?priority.indexOf(b.id):4));
 while(JSON.stringify(result).length>3500&&result.psychologicalApplications.length)result.psychologicalApplications.pop();
 while(JSON.stringify(result).length>3500&&result.firstPrinciples.length)result.firstPrinciples.pop();
 while(JSON.stringify(result).length>3500&&result.references.length>1)result.references.pop();
 while(JSON.stringify(result).length>3500&&result.requirements.length>4)result.requirements.pop();
 if(JSON.stringify(result).length>3500)result.shotGrammar.storage='Structured beat plan in visualDescription; authored intent only.';
 if(JSON.stringify(result).length>3500)result.shotGrammar.beatFields=result.shotGrammar.beatFields.slice(0,5);
 if(JSON.stringify(result).length>3500&&result.references.length){result.references[0].techniques=result.references[0].techniques.slice(0,1);}
 if(JSON.stringify(result).length>3500)result.shotGrammar.fields=result.shotGrammar.fields.slice(0,5);
 if(JSON.stringify(result).length>3500)throw new Error('Creative guidance exceeds 3500 characters');
 return result;
}
