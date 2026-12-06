import {saveStageArtifact} from '../../../lib/stage-artifact.js';
import {handoff} from '../../../lib/context.js';
import { defineTool } from 'eve/tools';
import { z } from 'zod';
import { generateAssets } from '../../../lib/assets.js';
import { getProjectDir, readArtifact, writeArtifact, withStageLock } from '../../../lib/store.js';
export default defineTool({
  description:'Generate Stage 3 assets from the persisted brief/storyboard. Resume pending video tasks safely. Live media requires configured keys, explicit conservative operation estimates and project budget.',
  inputSchema:z.object({projectId:z.string().min(1)}),
  toModelOutput:output=>({type:'json',value:handoff('assets',output)}),
  async execute({projectId}){return withStageLock(projectId,'assets',async()=>{
    const brief=await readArtifact<any>(projectId,'brief');
    const storyboard=await readArtifact<any>(projectId,'storyboard');
    const manifest=await generateAssets(brief,storyboard,getProjectDir(projectId),{offline:brief.mode==='offline'});
    const artifact=await saveStageArtifact(projectId,'assets',manifest);return artifact.value;
  });},
});
