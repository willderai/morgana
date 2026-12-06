import { readFile } from 'node:fs/promises';
import { checkCapabilities } from '../agent/lib/doctor.js';
import { runPipeline, runStage, resumePipeline } from '../agent/lib/pipeline.js';
import {readArtifact,reviseProjectBrief,withProjectLock,getProjectDir} from '../agent/lib/store.js';
import { buildReviewPackage } from '../agent/lib/review-package.js';
import {syncProjectToCloud,restoreProjectFromCloud} from '../agent/lib/cloud-store.js';
import {checkOpenRouter} from '../agent/lib/openrouter-check.js';
import {reviewExistingStage} from '../agent/lib/production-review.js';
const [command,...args]=process.argv.slice(2);
try {
  let result:unknown;
  if(command==='doctor')result=await checkCapabilities();
  else if(command==='openrouter-check')result=await checkOpenRouter();
  else if(command==='run'){
    if(!args[0])throw new Error('Usage: crew run <brief.json>');
    result=await runPipeline(JSON.parse(await readFile(args[0],'utf8')));
  }else if(command==='stage'){
    if(!args[0]||!['research','script','assets','editing','review'].includes(args[1]??''))throw new Error('Usage: crew stage <projectId> <research|script|assets|editing|review>');
    result=await runStage(args[0],args[1] as any);
  }else if(command==='review-stage'){
    if(!args[0]||!['research','script','assets','editing'].includes(args[1]??''))throw new Error('Usage: crew review-stage <projectId> <research|script|assets|editing>');
    result=await reviewExistingStage(args[0],args[1] as any);
  }else if(command==='update-brief'){
    if(!args[0]||!args[1])throw new Error('Usage: crew update-brief <projectId> <brief.json>');
    result=await reviseProjectBrief(args[0],JSON.parse(await readFile(args[1],'utf8')),{allowHumanOnlyFields:true});
  }else if(command==='resume'){
    if(!args[0])throw new Error('Usage: crew resume <projectId>');
    result=await resumePipeline(args[0]);
  }else if(command==='review-package'){
    if(!args[0])throw new Error('Usage: crew review-package <projectId>');
    result=await buildReviewPackage(args[0]);
  }else if(command==='cloud-sync'){
    if(!args[0])throw new Error('Usage: crew cloud-sync <projectId>');
    result=await withProjectLock(args[0],()=>syncProjectToCloud(getProjectDir(args[0])));
  }else if(command==='cloud-restore'){
    if(!args[0]||!args[1])throw new Error('Usage: crew cloud-restore <projectId> <manifestKey>');
    result=await withProjectLock(args[0],()=>restoreProjectFromCloud(getProjectDir(args[0]),args[1]));
  }else if(command==='status')result=await readArtifact(args[0]??'','status');
  else throw new Error('Usage: npm run crew -- doctor|openrouter-check|review-stage <projectId> <stage>|run <brief.json>|stage <projectId> <stage>|resume <projectId>|review-package <projectId>|cloud-sync <projectId>|cloud-restore <projectId> <manifestKey>|update-brief <projectId> <brief.json>|status <projectId>');
  process.stdout.write(JSON.stringify(result,null,2)+'\n');
  if((result as any)?.status==='blocked')process.exitCode=2;
}catch(error){const blocked=['LOOP_LIMIT','QUALITY_GATE','CONTEXT_LIMIT','REVIEW_REQUIRED'].includes((error as any)?.code);process.stderr.write(JSON.stringify({status:blocked?'blocked':'failed',code:(error as any)?.code,error:error instanceof Error?error.message:'Unknown error'})+'\n');process.exitCode=blocked?2:1;}
