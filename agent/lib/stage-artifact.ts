import {readArtifact,writeArtifact,getProjectDir} from './store.js';
import {readScriptReviewOverride} from './script-review-override.js';
import {validateStageGate,type GateStage,type GateResult} from './quality-gates.js';
import {requiresTwelveLabs} from './reviewer-policy.js';
import {productionResult,productionReviewInputs,reviewProductionOutput,verifyProductionReviews} from './production-review.js';
export class QualityGateError extends Error {
 readonly code='QUALITY_GATE';
 constructor(readonly stage:GateStage,readonly gate:GateResult){super(gate.defects.map(defect=>defect.message).join('; '));this.name='QualityGateError';}
}
/** Every production entry point enforces both structural acceptance and the configured reviewer. */
export async function evaluateStageGate(projectId:string,stage:GateStage,result:any) {
 const brief=await readArtifact<any>(projectId,'brief'),inputs=await productionReviewInputs(projectId,stage);
 const gate=validateStageGate(stage,brief,inputs,productionResult(result));
 if(requiresTwelveLabs(brief)){
  let verified=false,scriptOverride=false;
  try {
   const override=stage==='script'?await readScriptReviewOverride(getProjectDir(projectId),{brief,inputs,result:productionResult(result)}):undefined;
   scriptOverride=Boolean(override&&JSON.stringify(result.reviewOverride)===JSON.stringify(override));
   verified=stage==='review'
    ?result.provider==='twelvelabs'&&JSON.stringify(result.stageReviews)===JSON.stringify(inputs.editing.stageReviews)&&await verifyProductionReviews(projectId,'editing',brief,await productionReviewInputs(projectId,'editing'),inputs.editing)
    :scriptOverride||await verifyProductionReviews(projectId,stage,brief,inputs,result);
  }catch{verified=false;}
  if(!verified){
   gate.passed=false;
   gate.defects.push({code:'twelvelabs-review',owner:stage,message:result.stageReviewError||'TwelveLabs review must pass for the current media and evidence. Inspect the saved review findings before repairing this stage.'});
   for(const receipt of (Array.isArray(result.stageReviews)?result.stageReviews:[]).slice(0,3)){
    for(const finding of (Array.isArray(receipt.findings)?receipt.findings:[]).filter((f:any)=>f.severity!=='minor'||f.code==='missing-evidence').slice(0,4))
     gate.defects.push({code:'twelvelabs-finding',owner:stage,message:`${String(finding.layer).slice(0,80)}: ${String(finding.description).slice(0,400)} Repair: ${String(finding.repair).slice(0,400)} Report: ${receipt.reportPath}`});
    for(const dimension of (Array.isArray(receipt.dimensions)?receipt.dimensions:[]).filter((d:any)=>d.score<4).slice(0,4))
     gate.defects.push({code:'twelvelabs-score',owner:stage,message:`${String(dimension.id).slice(0,80)} scored ${dimension.score}/5: ${String(dimension.evidence).slice(0,400)}`});
   }
  }
  gate.doneCondition+=scriptOverride?' User-authorized script-review exception applies to this exact plan and dependencies. Prior provider reports remain unaccepted; structural and source-evidence checks remain required.':' Required TwelveLabs review passes for the exact current evidence; no major/critical defects and every required criterion scores at least 4/5.';
 }
 return gate;
}
export async function saveStageArtifact(projectId:string,stage:GateStage,result:any) {
 const brief=await readArtifact<any>(projectId,'brief');
 let reviewed={...result};
 if(requiresTwelveLabs(brief)&&stage!=='review'){
  const inputs=await productionReviewInputs(projectId,stage);
  if(validateStageGate(stage,brief,inputs,productionResult(result)).passed){
   try {
    const override=stage==='script'?await readScriptReviewOverride(getProjectDir(projectId),{brief,inputs,result:productionResult(result)}):undefined;
    reviewed=override?{...productionResult(result),reviewOverride:override}:{...productionResult(result),stageReviews:await reviewProductionOutput(projectId,stage,brief,inputs,result)};
   }
   catch(error){reviewed={...productionResult(result),stageReviewError:error instanceof Error?error.message:'TwelveLabs review failed'};}
  }
 }
 const gate=await evaluateStageGate(projectId,stage,reviewed);
 const value={...reviewed,gate,...(!gate.passed?{status:'blocked',...(requiresTwelveLabs(brief)?{stageReviewBlocked:true,productionStatus:reviewed.status??null}:{})}:{})};
 const artifact=await writeArtifact(projectId,stage==='script'?'storyboard':stage,value);
 if(!gate.passed && result?.status!=='blocked' && !(stage==='review'&&result?.passed===false))throw new QualityGateError(stage,gate);
 return {...artifact,value};
}
