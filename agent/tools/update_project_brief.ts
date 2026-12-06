import {defineTool} from 'eve/tools';
import {z} from 'zod';
import {briefSchema} from '../lib/contracts.js';
import {reviseProjectBrief} from '../lib/store.js';
export default defineTool({
 description:'Save an explicitly requested brief revision. Changed inputs invalidate later stage artifacts while preserving their history and media ledger. The tool rejects any increase of maxProductionSpendUsd and any switch to live mode; only a person can do either with `crew update-brief`.',
 inputSchema:z.object({projectId:z.string(),brief:briefSchema}),
 execute:({projectId,brief})=>reviseProjectBrief(projectId,brief),
});
