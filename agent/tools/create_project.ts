import { defineTool } from 'eve/tools';
import { briefSchema } from '../lib/contracts.js';
import { createProject } from '../lib/store.js';
export default defineTool({description:'Create a production project with a validated brief and local artifact directory.',inputSchema:briefSchema,execute:async(input)=>createProject(input)});
