import {defineTool} from 'eve/tools';
import {z} from 'zod';
import {buildReviewPackage} from '../../../lib/review-package.js';
export default defineTool({
 description:'Create a self-contained local HTML review snapshot with verified MP4 copies, storyboard, sources and QA. This does not approve publishing.',
 inputSchema:z.object({projectId:z.string()}),
 async execute({projectId}){return buildReviewPackage(projectId);},
});
