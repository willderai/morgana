import {saveStageArtifact} from '../../../lib/stage-artifact.js';
import {handoff} from '../../../lib/context.js';
import { defineTool } from 'eve/tools';
import { z } from 'zod';
import { briefSchema, storyboardSchema } from '../../../lib/contracts.js';
import { getProjectDir, readArtifact, writeArtifact, withStageLock } from '../../../lib/store.js';
import { reviewExport } from '../../../lib/review.js';
export default defineTool({description:'Review actual exported scene frames against research evidence and storyboard; explicitly returns sampled-review limitations.',toModelOutput:(output:any)=>({type:'json',value:handoff('review',output.review,output.path)}),inputSchema:z.object({projectId:z.string()}),async execute({projectId}){return withStageLock(projectId,'review',async()=>{
 const brief=briefSchema.parse(await readArtifact(projectId,'brief'));
 const research=await readArtifact(projectId,'research');
 const storyboard=storyboardSchema.parse(await readArtifact(projectId,'storyboard'));
 const editing=await readArtifact(projectId,'editing');
 const review=await reviewExport(brief,research,storyboard,editing,getProjectDir(projectId));
 const artifact=await saveStageArtifact(projectId,'review',review);
 return {review:artifact.value,path:artifact.path,sha256:artifact.sha256};
});}});
