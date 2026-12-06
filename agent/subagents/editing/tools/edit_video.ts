import {saveStageArtifact} from '../../../lib/stage-artifact.js';
import {handoff} from '../../../lib/context.js';
import {defineTool} from 'eve/tools';
import {z} from 'zod';
import {editVideo} from '../../../lib/editing.js';
import {getProjectDir,readArtifact,writeArtifact,withStageLock} from '../../../lib/store.js';
import {briefSchema,storyboardSchema} from '../../../lib/contracts.js';
export default defineTool({description:'Render stored storyboard and assets into real MP4 variants using Remotion and verify exports with ffprobe. Returns technical QA; independent content review remains required.',toModelOutput:output=>({type:'json',value:handoff('editing',output)}),inputSchema:z.object({projectId:z.string()}),async execute({projectId}) {return withStageLock(projectId,'editing',async()=>{
 const brief=briefSchema.parse(await readArtifact(projectId,'brief'));
 const storyboard=storyboardSchema.parse(await readArtifact(projectId,'storyboard'));
 const assets=await readArtifact(projectId,'assets');
 const result=await editVideo(brief,storyboard,assets,getProjectDir(projectId),{offline:brief.mode==='offline'});
 const artifact=await saveStageArtifact(projectId,'editing',result);return artifact.value;
});}});
