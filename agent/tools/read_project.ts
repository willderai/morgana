import { defineTool } from 'eve/tools';
import { z } from 'zod';
import {getProjectDir,readArtifact} from '../lib/store.js';
import {handoff} from '../lib/context.js';
import path from 'node:path';
export default defineTool({description:'Read a compact saved-artifact summary or bounded JSON excerpt. Full artifacts stay in storage; request excerpts only when needed.',inputSchema:z.object({projectId:z.string(),artifact:z.enum(['brief','research','storyboard','assets','editing','review','status']),view:z.enum(['summary','excerpt']).default('summary'),offset:z.number().int().min(0).max(1000000).default(0),characters:z.number().int().min(1).max(2000).default(1500)}),execute:async({projectId,artifact,view,offset,characters})=>{
 const value=await readArtifact(projectId,artifact),file=path.join(getProjectDir(projectId),`${artifact}.json`);
 if(view==='summary')return {...handoff(artifact,value,file),projectId};
 const data=JSON.stringify(value,null,2);return {projectId,artifact,path:file,offset,totalCharacters:data.length,excerpt:data.slice(offset,offset+characters),nextOffset:offset+characters<data.length?offset+characters:null};
}});
