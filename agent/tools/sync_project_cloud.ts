import {defineTool} from 'eve/tools';
import {z} from 'zod';
import {getProjectDir,withProjectLock} from '../lib/store.js';
import {syncProjectToCloud} from '../lib/cloud-store.js';
export default defineTool({description:'Save a private immutable project snapshot to configured S3/R2 storage, preserving media receipts and loop state. Does not publish a video.',inputSchema:z.object({projectId:z.string()}),execute:({projectId})=>withProjectLock(projectId,()=>syncProjectToCloud(getProjectDir(projectId)))});
