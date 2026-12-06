import {defineTool} from 'eve/tools';
import {z} from 'zod';
import {getProjectDir,withProjectLock} from '../lib/store.js';
import {restoreProjectFromCloud} from '../lib/cloud-store.js';
export default defineTool({description:'Restore a verified private project snapshot into an empty local workspace. Preserves pending/ambiguous media operations; refuses to overwrite existing project data.',inputSchema:z.object({projectId:z.string(),manifestKey:z.string()}),execute:({projectId,manifestKey})=>withProjectLock(projectId,()=>restoreProjectFromCloud(getProjectDir(projectId),manifestKey))});
