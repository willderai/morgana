import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash,randomUUID} from 'node:crypto';
import {readFile,writeFile,rm} from 'node:fs/promises';
import path from 'node:path';
import {buildReviewPackage,escapeReviewHtml,safeReviewUrl} from '../agent/lib/review-package.js';
import {getProjectDir,writeArtifact} from '../agent/lib/store.js';
const hash=(data:string)=>createHash('sha256').update(data).digest('hex');
async function fixture() {
 const id=`review-test-${randomUUID()}`,dir=getProjectDir(id);
 await writeArtifact(id,'brief',{productUrl:'https://example.com/?token=secret',goal:'<script>alert(1)</script>',videoType:'demo',durationSeconds:2,fps:30,variants:[{width:640,height:360}],language:'en',maxProductionSpendUsd:0,mode:'offline'});
 await writeArtifact(id,'research',{mode:'offline',fixture:true,sources:[{id:'fixture-1',url:'https://user:password@example.com/?token=secret#key',title:'<img src=x onerror=alert(1)>',text:'Fixture evidence'}]});
 await writeArtifact(id,'storyboard',{title:'Fixture',audience:'Startups',promise:'A test',cta:'Try',evidenceMode:'fixture',brand:{primaryColor:'#fff',backgroundColor:'#000',textColor:'#fff',fontFamily:'Arial'},scenes:[{id:'s1',kind:'motion',durationSeconds:2,headline:'Hi',narration:'Script',visualDescription:'Text',claimIds:[],sourceIds:['fixture-1']}]});
 await writeArtifact(id,'assets',{assets:[],status:'complete'});
 await writeFile(path.join(dir,'video.mp4'),'fixture-mp4');
 await writeArtifact(id,'editing',{exports:[{path:path.join(dir,'video.mp4'),width:640,height:360,durationSeconds:2,sha256:hash('fixture-mp4')}],qa:{passed:true,checks:[{name:'duration',passed:true}],defects:[],limitations:['Technical checks only']}});
 await writeArtifact(id,'review',{passed:true,mode:'fixture',defects:[],limitations:['No live review']});
 return {id,dir};
}
test('escapes executable markup and strips URL credentials/query',()=>{assert.equal(escapeReviewHtml('<script>"&'),'&lt;script&gt;&quot;&amp;');assert.equal(safeReviewUrl('https://u:p@example.com/a?token=secret#private'),'https://example.com/a');assert.equal(safeReviewUrl('javascript:alert(1)'),undefined);});
test('creates an immutable self-contained fixture package with sanitized sources',async()=>{const {id,dir}=await fixture();try{const result=await buildReviewPackage(id);const html=await readFile(result.path,'utf8');assert.equal(result.mode,'fixture');assert.match(html,/OFFLINE FIXTURE/);assert.match(html,/&lt;script&gt;/);assert.doesNotMatch(html,/<script>|token=secret|user:password/);const media=html.match(/src="(video-[a-f0-9]+-640x360\.mp4)"/)![1];assert.equal(await readFile(path.join(result.directory,media),'utf8'),'fixture-mp4');await writeFile(path.join(dir,'video.mp4'),'new-render');assert.equal(await readFile(path.join(result.directory,media),'utf8'),'fixture-mp4');await assert.rejects(buildReviewPackage(id),/hash mismatch/);}finally{await rm(dir,{recursive:true,force:true});}});
test('rejects exporting media outside the project',async()=>{const {id,dir}=await fixture();const external=`/tmp/review-external-${randomUUID()}.mp4`;try{await writeFile(external,'fixture-mp4');await writeArtifact(id,'editing',{exports:[{path:external,width:640,height:360,durationSeconds:2,sha256:hash('fixture-mp4')}],qa:{passed:true,checks:[],defects:[]}});await writeArtifact(id,'review',{passed:true,defects:[],limitations:[]});await assert.rejects(buildReviewPackage(id),/inside this project/);}finally{await rm(dir,{recursive:true,force:true});await rm(external,{force:true});}});
test('blocked review can be previewed without manufacturing approval or changing limits',async()=>{
 const {id,dir}=await fixture();
 try {
  await rm(path.join(dir,'review.json'));await rm(path.join(dir,'review.json.meta'));
  await writeArtifact(id,'status',{status:'blocked',stage:'review',error:'Model context exceeds 24000 characters'});
  const before=await readFile(path.join(dir,'status.json'),'utf8');
  const snapshot=await buildReviewPackage(id),html=await readFile(snapshot.path,'utf8');
  assert.match(html,/Sample review: blocked/);assert.match(html,/No sampled review approval exists/);
  assert.match(html,/Model context exceeds 24000/);
  assert.equal(await readFile(path.join(dir,'status.json'),'utf8'),before);
  await assert.rejects(readFile(path.join(dir,'review.json')),{code:'ENOENT'});
 } finally {await rm(dir,{recursive:true,force:true});}
});
