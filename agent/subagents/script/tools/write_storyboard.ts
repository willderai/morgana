import {saveStageArtifact} from '../../../lib/stage-artifact.js';
import {handoff} from '../../../lib/context.js';
import { defineTool } from 'eve/tools';
import { z } from 'zod';
import { readArtifact, writeArtifact, withStageLock } from '../../../lib/store.js';
import { briefSchema } from '../../../lib/contracts.js';
import { writeStoryboard } from '../../../lib/script.js';
export default defineTool({
  description:'Write a source-backed script/storyboard from the saved brief and research. Offline projects produce labeled fixture storyboards.',
  inputSchema:z.object({projectId:z.string()}),
  toModelOutput:(output:any)=>({type:'json',value:handoff('storyboard',output.storyboard,output.path)}),
  async execute({projectId}) {return withStageLock(projectId,'storyboard',async()=>{
    const brief = briefSchema.parse(await readArtifact(projectId,'brief'));
    const research = await readArtifact(projectId,'research');
    const storyboard = await writeStoryboard(brief,research,{offline:brief.mode==='offline'});
    const artifact = await saveStageArtifact(projectId,'script',storyboard);
    return {storyboard:artifact.value,path:artifact.path,sha256:artifact.sha256};
  });},
});
