import { defineTool } from 'eve/tools';
import { z } from 'zod';
import { checkCapabilities } from '../lib/doctor.js';
export default defineTool({description:'Report configured provider capability and local media binaries without exposing secrets.',inputSchema:z.object({}),execute:()=>checkCapabilities()});
