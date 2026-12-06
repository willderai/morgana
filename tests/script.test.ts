import test from 'node:test';
import assert from 'node:assert/strict';
import {briefSchema} from '../agent/lib/contracts.js';
import {validateStoryboard,writeStoryboard} from '../agent/lib/script.js';
const brief=briefSchema.parse({productUrl:'https://example.com',goal:'Test',durationSeconds:10,variants:[{width:640,height:360}],mode:'live'});
const research={mode:'live',sources:[{id:'s1',screenshotPath:'/tmp/captured.png'}],claims:[{id:'c1',status:'observed',sourceIds:['s1'],text:'Product exists'}]};
function board(){return {title:'Demo',audience:'Teams',promise:'Explore product',cta:'Explore',evidenceMode:'observed',brand:{primaryColor:'#fff',backgroundColor:'#000',textColor:'#fff',fontFamily:'sans-serif'},scenes:[{id:'one',kind:'ui',durationSeconds:10,headline:'Explore product',narration:'Explore product',visualDescription:'Captured UI',claimIds:['c1'],sourceIds:['s1'],sourcePath:'/etc/passwd'}]};}
test('validator derives UI path from captured sources and removes non-UI paths',()=>{
 assert.equal(validateStoryboard(brief,research,board()).scenes[0].sourcePath,'/tmp/captured.png');
 const input=board();input.scenes[0].kind='motion';assert.equal(validateStoryboard(brief,research,input).scenes[0].sourcePath,undefined);
});
test('live storyboard rejects fixture data and missing or inferred claim evidence',()=>{
 assert.throws(()=>validateStoryboard(brief,{...research,fixture:true},board()),/fixture/);
 for(const claims of [[{id:'c1',status:'observed',sourceIds:[]}],[{id:'c1',status:'observed',sourceIds:['missing']}],[{id:'c1',status:'inferred',sourceIds:['s1']}]])assert.throws(()=>validateStoryboard(brief,{...research,claims},board()));
 const input=board();input.scenes[0].claimIds=[];assert.throws(()=>validateStoryboard(brief,research,input),/supporting observed/);
});
test('offline formats vary story structure without making product claims',async()=>{
 const titles=new Set<string>();
 for(const videoType of ['demo','explainer','walkthrough','motion','ad'] as const){
 const result=await writeStoryboard({...brief,mode:'offline',videoType},{mode:'offline',fixture:true,sources:[{id:'fixture-1'}]});
 titles.add(result.title);assert.equal(result.evidenceMode,'fixture');assert.equal(result.scenes.reduce((sum,s)=>sum+s.durationSeconds,0),10);assert.ok(result.scenes.every(scene=>scene.visualDescription.includes('Offline fixture') && !scene.claimIds.length));
 }assert.equal(titles.size,5);
});
test('storyboard requires actual hex colors rather than CSS expressions or color prose',()=>{
 for(const color of ['purple','rgb(80, 40, 120)','var(--brand)','url(https://example.com)','']){const input=board();input.brand.primaryColor=color;assert.throws(()=>validateStoryboard(brief,research,input),/literal/);}
 const input=board();input.brand.primaryColor='#AB12ef';assert.equal(validateStoryboard(brief,research,input).brand.primaryColor,'#AB12ef');
});
test('provider schema uses supported structural types while local schema still enforces constraints',async()=>{
 const {storyboardProviderSchema}=await import('../agent/lib/script.js');const {z}=await import('zod');
 const json=z.toJSONSchema(storyboardProviderSchema);const forbidden=new Set(['pattern','minLength','maxLength','exclusiveMinimum','minItems','maxItems']);
 const walk=(value:any):void=>{if(!value||typeof value!=='object')return;for(const [key,child]of Object.entries(value)){assert.equal(forbidden.has(key),false,key);walk(child);}};walk(json);
 assert.equal('sourcePath' in (json as any).properties.scenes.items.properties,false);
 for(const mutate of [(input:any)=>input.scenes[0].durationSeconds=0,(input:any)=>input.scenes[0].id='invalid id',(input:any)=>input.scenes[0].headline='x'.repeat(161)]){
 const input=board();mutate(input);const providerParsed=storyboardProviderSchema.parse(input);assert.throws(()=>validateStoryboard(brief,research,providerParsed));
 }
});
