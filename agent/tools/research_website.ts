import {saveStageArtifact} from '../lib/stage-artifact.js';
import {handoff} from '../lib/context.js';
import { defineTool } from 'eve/tools';
import { z } from 'zod';
import { researchWebsite } from '../lib/research.js';
import { briefSchema } from '../lib/contracts.js';
import { getProjectDir, readArtifact, writeArtifact, withStageLock } from '../lib/store.js';
export default defineTool({
 description:'Stage 1: research saved product brief using Browserless, Playwright and Gemini. Offline projects create labeled fixtures.',
 inputSchema:z.object({projectId:z.string()}),
 toModelOutput:(output:any)=>({type:'json',value:{projectId:output.projectId,...handoff('research',output.research,output.artifact.path)}}),
 async execute({projectId}) {return withStageLock(projectId,'research',async()=>{ const brief=briefSchema.parse(await readArtifact(projectId,'brief'));const research=await researchWebsite(brief,getProjectDir(projectId));const artifact=await saveStageArtifact(projectId,'research',research);return {projectId,artifact,research:artifact.value}; });}
});
