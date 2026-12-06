import {defineTool} from 'eve/tools';
import {z} from 'zod';
import {reviewExistingStage} from '../lib/production-review.js';
export default defineTool({
  description:'Ask TwelveLabs to review existing research, storyboard, assets or encoded edits. Saves hash-bound reports with strict persisted limits; does not regenerate media or alter a historical acceptance gate. Unchanged completed reviews reuse their cache.',
  inputSchema:z.object({projectId:z.string(),stage:z.enum(['research','script','assets','editing'])}),
  execute:({projectId,stage})=>reviewExistingStage(projectId,stage),
  toModelOutput:output=>({type:'json',value:{projectId:output.projectId,stage:output.stage,status:output.status,note:output.note,reviews:output.receipts.map(r=>({passed:r.passed,path:r.reportPath,scores:r.dimensions.map(d=>({criterion:d.id,score:d.score})),findings:r.findings.slice(0,8).map(f=>({severity:f.severity,layer:f.layer,description:f.description.slice(0,400),repair:f.repair.slice(0,400),startSeconds:f.startSeconds,endSeconds:f.endSeconds})),moreFindings:r.findings.length>8}))}}),
});
