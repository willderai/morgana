import {copyFile, mkdir, readFile, realpath, rename, rm, writeFile} from 'node:fs/promises';
import path from 'node:path';
import {createHash, randomUUID} from 'node:crypto';
import {z} from 'zod';
import {briefSchema,storyboardSchema} from './contracts.js';
import {getProjectDir,readArtifact,withProjectLock} from './store.js';
const text=z.string();
const researchSchema=z.object({mode:z.enum(['offline','live']),fixture:z.boolean().optional(),sources:z.array(z.object({id:text,url:text,title:text,text:text})),claims:z.array(z.object({id:text,text:text,sourceIds:z.array(text),status:text})).optional()});
const defectSchema=z.object({severity:text,message:text,sceneId:text.optional(),category:text.optional(),evidence:text.optional()});
const qaSchema=z.object({passed:z.boolean(),checks:z.array(z.object({name:text,passed:z.boolean(),actual:z.unknown().optional()})).default([]),defects:z.array(defectSchema).default([]),limitations:z.array(text).default([])});
const editingSchema=z.object({exports:z.array(z.object({path:text,width:z.number().int().positive(),height:z.number().int().positive(),durationSeconds:z.number().positive(),sha256:z.string().regex(/^[a-f0-9]{64}$/)})).min(1),qa:qaSchema});
const reviewSchema=z.object({passed:z.boolean(),mode:text.optional(),defects:z.array(defectSchema).default([]),limitations:z.array(text).default([])});
export const escapeReviewHtml=(value:unknown)=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!));
/** URLs are references only. Remove credentials, query strings and fragments to avoid credential disclosure. */
export function safeReviewUrl(value:string):string|undefined {
 try {const url=new URL(value);if(!['https:','http:'].includes(url.protocol))return undefined;url.username='';url.password='';url.search='';url.hash='';return url.toString();}catch{return undefined;}
}
const e=escapeReviewHtml;
const list=(items:string[])=>items.length?`<ul>${items.map(item=>`<li>${e(item)}</li>`).join('')}</ul>`:'<p>None recorded.</p>';
const outcome=(title:string,result:z.infer<typeof qaSchema>|z.infer<typeof reviewSchema>)=>`<section><h2>${e(title)}: ${result.passed?'passed':'blocked'}</h2>${'checks' in result?list(result.checks.map(c=>`${c.passed?'PASS':'FAIL'} — ${c.name}`)):''}<h3>Defects</h3>${list(result.defects.map(d=>`${d.severity}${d.sceneId?` / ${d.sceneId}`:''}: ${d.message}${d.evidence?` — ${d.evidence}`:''}`))}<h3>Limitations</h3>${list(result.limitations)}</section>`;
/** Completed local exports only; a blocked review remains explicitly unapproved in the snapshot. */
export async function buildReviewPackage(projectId:string):Promise<{path:string;directory:string;exports:number;mode:'fixture'|'live'}> {
 return withProjectLock(projectId,async()=>{
  const brief=briefSchema.parse(await readArtifact(projectId,'brief'));
  const storyboard=storyboardSchema.parse(await readArtifact(projectId,'storyboard'));
  const research=researchSchema.parse(await readArtifact(projectId,'research'));
  const editing=editingSchema.parse(await readArtifact(projectId,'editing'));
  let review:z.infer<typeof reviewSchema>;
  try {review=reviewSchema.parse(await readArtifact(projectId,'review'));}
  catch(error) {
   if((error as NodeJS.ErrnoException).code!=='ENOENT')throw error;
   const status:any=await readArtifact(projectId,'status');
   if(status.status!=='blocked'||status.stage!=='review')throw error;
   review={passed:false,mode:'not-completed',defects:[],limitations:[
    `Automated review did not complete: ${status.reason??status.error??status.code??'blocked'}`,
    'Preview only. No sampled review approval exists for these exports. Project limits and provider receipts are unchanged.'
   ]};
  }
  const projectDir=await realpath(getProjectDir(projectId));
  const packagesDir=path.join(projectDir,'review-packages');await mkdir(packagesDir,{recursive:true});
  const temporary=path.join(projectDir,`human-review-${randomUUID()}`);await mkdir(temporary,{recursive:true});
  try {
   const players=[];
   for(const video of editing.exports) {
    const source=await realpath(video.path);
    const relative=path.relative(projectDir,source);
    if(relative.startsWith('..'+path.sep)||relative==='..'||path.isAbsolute(relative)||path.extname(source).toLowerCase()!=='.mp4')throw new Error('Review exports must be MP4 files inside this project');
    const name=`video-${video.sha256}-${video.width}x${video.height}.mp4`;
    const target=path.join(temporary,name);await copyFile(source,target);
    if(createHash('sha256').update(await readFile(target)).digest('hex')!==video.sha256)throw new Error('Export hash mismatch; rerender before review');
    players.push(`<article><h3>${video.height>video.width?'Portrait':'Landscape'} · ${video.width} × ${video.height} · ${video.durationSeconds}s</h3><video controls preload="metadata" src="${name}">Open ${e(name)} in a video player.</video><p><a href="${name}" download>Download MP4</a></p><small>SHA-256 ${video.sha256}</small></article>`);
   }
   const fixture=brief.mode==='offline'||research.fixture===true||storyboard.evidenceMode==='fixture';
   const mode=fixture?'fixture':'live';
   const sources=research.sources.map(source=>{const url=safeReviewUrl(source.url);return `<article id="source-${e(source.id)}"><h3>${e(source.id)} — ${e(source.title)}</h3>${url?`<p><a href="${e(url)}" rel="noreferrer noopener">${e(url)}</a></p>`:'<p>Source URL omitted because it is not HTTP(S).</p>'}<p class="source">${e(source.text.slice(0,4000))}</p></article>`;}).join('');
   const scenes=storyboard.scenes.map(scene=>`<tr><td>${e(scene.id)}<br>${scene.durationSeconds}s · ${e(scene.kind)}</td><td><strong>${e(scene.headline)}</strong><p>${e(scene.narration)}</p></td><td>${e(scene.visualDescription)}</td><td>${e(scene.claimIds.join(', ')||'No factual claim IDs')}<br>${e(scene.sourceIds.join(', ')||'No source IDs')}</td></tr>`).join('');
   const url=safeReviewUrl(brief.productUrl);
   const html=`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; media-src 'self' file:; img-src 'none'; script-src 'none'; connect-src 'none'; base-uri 'none'; form-action 'none'"><title>video_studio human review</title><style>body{font:16px/1.6 system-ui,sans-serif;background:#f5f6fa;color:#172033;margin:0;padding:32px;max-width:1200px;margin:auto}h1,h2,h3{line-height:1.2}section,article{background:white;padding:24px;margin:20px 0;border-radius:12px}article{border:1px solid #d9dfeb}video{width:100%;max-height:640px;background:#10121c}table{border-collapse:collapse;width:100%}td,th{border:1px solid #d9dfeb;padding:12px;text-align:left;vertical-align:top}p,.source,td{overflow-wrap:anywhere;white-space:pre-wrap}small{overflow-wrap:anywhere}a{color:#4338ca}.label{padding:16px;border:2px solid #6366f1;background:#eef2ff}.players{display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:20px}@media(max-width:600px){body{padding:12px}section,article{padding:12px}.table{overflow:auto}table{min-width:700px}}</style></head><body><h1>video_studio human review</h1><p class="label"><strong>${fixture?'OFFLINE FIXTURE — fictional demonstration':'LIVE — observed website research and generated production'}</strong><br>${fixture?'This package does not establish real product behavior, pricing, generated speech, or provider access.':'First-party website statements and inferred positioning require human verification.'} Technical or sampled review passing does not replace full playback and audible speech review.</p><section><h2>Brief</h2><p><strong>Goal:</strong> ${e(brief.goal)}</p><p><strong>Audience:</strong> ${e(brief.audience||'Not specified')}</p><p><strong>Type:</strong> ${e(brief.videoType)} · <strong>Duration:</strong> ${brief.durationSeconds}s · <strong>Language:</strong> ${e(brief.language)}</p><p><strong>Product:</strong> ${url?`<a href="${e(url)}" rel="noreferrer noopener">${e(url)}</a>`:'URL omitted'}</p><p><strong>CTA:</strong> ${e(brief.cta||storyboard.cta)}</p></section><section><h2>Exports</h2><div class="players">${players.join('')}</div></section><section><h2>Storyboard: ${e(storyboard.title)}</h2><p>${e(storyboard.promise)}</p><div class="table"><table><thead><tr><th>Scene</th><th>Copy and script</th><th>Visual direction</th><th>Factual references</th></tr></thead><tbody>${scenes}</tbody></table></div></section>${outcome('Technical export QA',editing.qa)}${outcome('Sample review',review)}<section><h2>Factual claim references</h2>${list((research.claims??[]).map(c=>`${c.id} [${c.status}]: ${c.text} — sources: ${c.sourceIds.join(', ')}`))}</section><section><h2>Source evidence</h2><p>Source excerpts are capped at 4,000 characters. URL credentials and query strings are removed. No remote resources load automatically.</p>${sources}</section><section><h2>Human review checklist</h2>${list(['Play every variant from beginning to end. Check timing, cropping, typography and motion.','Listen to speech and music; verify intelligibility, pronunciation, mix and rights.','Compare factual copy to original source references and product behavior.','Check claims, pricing, CTA and audience fit before publishing.'])}</section></body></html>`;
   await writeFile(path.join(temporary,'index.html'),html,{mode:0o600});
   const snapshotHash=createHash('sha256').update(html).digest('hex');
   const destination=path.join(packagesDir,snapshotHash);
   try {await rename(temporary,destination);}catch(error){
    if(!['ENOTEMPTY','EEXIST'].includes((error as NodeJS.ErrnoException).code||''))throw error;
    if(await readFile(path.join(destination,'index.html'),'utf8')!==html)throw new Error('Existing review snapshot was modified');
    for(const video of editing.exports) {
     const name=`video-${video.sha256}-${video.width}x${video.height}.mp4`;
     if(createHash('sha256').update(await readFile(path.join(destination,name))).digest('hex')!==video.sha256)throw new Error('Existing review snapshot media was modified');
    }
   }
   return {path:path.join(destination,'index.html'),directory:destination,exports:players.length,mode};
  } finally {await rm(temporary,{recursive:true,force:true});}
 });
}
