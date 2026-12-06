import test from 'node:test';
import assert from 'node:assert/strict';
import {featureBeatSeconds,validateFeaturePlan,createFeatureEditPlan} from '../agent/lib/feature-plan.js';
function fixture(){
 let cursor=0;const fps=24;
 const scenes=featureBeatSeconds.map(([id,seconds])=>{const scene={id,from:cursor,frames:seconds*fps,kind:'motion',headline:`Show ${id}`,claimIds:[`claim-${id}`],sourceIds:[`source-${id}`]};cursor+=scene.frames;return scene;});
 const timeline={fps,durationInFrames:cursor,scenes};
 const plan={version:1 as const,palette:{ink:'#001914',forest:'#23483f',ice:'#c9fcfc',sunset:'#f59b76',marble:'#efefe9'},beats:scenes.map(s=>({id:String(s.id),featureIds:[`feature-${s.id}`],from:s.from,durationInFrames:s.frames,mechanism:s.id,title:s.headline,claimIds:s.claimIds,sourceIds:s.sourceIds}))};
 return {plan,timeline};
}
test('feature template accepts eleven contiguous authored beats covering sixty seconds',()=>{
 const {plan,timeline}=fixture();assert.equal(timeline.durationInFrames,1440);assert.deepEqual(validateFeaturePlan(plan,timeline),plan);
});
test('feature template rejects wrong timing, beat identity and non-motion scene',()=>{
 for(const mutate of [(x:ReturnType<typeof fixture>)=>x.plan.beats[3].from++, (x:ReturnType<typeof fixture>)=>x.plan.beats[5].durationInFrames--,(x:ReturnType<typeof fixture>)=>x.plan.beats[8].id='unsupported',(x:ReturnType<typeof fixture>)=>x.timeline.scenes[1].kind='image',(x:ReturnType<typeof fixture>)=>x.timeline.durationInFrames=1439]){
 const x=fixture();mutate(x);assert.throws(()=>validateFeaturePlan(x.plan,x.timeline),/Feature/);
 }
});
test('feature template rejects stale visible copy and unmatched claim/source references',()=>{
 for(const mutate of [(x:ReturnType<typeof fixture>)=>x.plan.beats[2].title='Old rejected copy',(x:ReturnType<typeof fixture>)=>x.plan.beats[6].claimIds=['unknown-claim'],(x:ReturnType<typeof fixture>)=>x.plan.beats[9].sourceIds=['old-source']]){
 const x=fixture();mutate(x);assert.throws(()=>validateFeaturePlan(x.plan,x.timeline),/scene copy and cited evidence/);
 }
});
test('feature evidence cannot silently omit an additional scene claim or source',()=>{
 for(const field of ['claimIds','sourceIds'] as const){const x=fixture();x.timeline.scenes[6][field]=[...x.timeline.scenes[6][field],`required-${field}`];assert.throws(()=>validateFeaturePlan(x.plan,x.timeline),/scene copy and cited evidence/);}
});
test('feature edit plan has independent visual tracks with no still/image asset selection',()=>{
 const {timeline}=fixture();const plan=createFeatureEditPlan(timeline.scenes,24);
 assert.equal(plan.visualMode,'animated-concept');assert.equal(plan.durationInFrames,1440);assert.equal(plan.tracks.aRoll.length,11);assert.equal(plan.tracks.text.length,11);
 for(const name of ['aRoll','bRoll','effects','text'] as const)for(const cue of plan.tracks[name])assert.equal(cue.assetId,undefined,`${name} cannot select a still image asset`);
 assert.equal(plan.tracks.voice[0].assetId,'narration');assert.equal(plan.tracks.music[0].assetId,'music');
});
