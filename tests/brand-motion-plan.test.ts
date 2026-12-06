import test from 'node:test';
import assert from 'node:assert/strict';
import {brandActions,validateBrandMotionPlan} from '../agent/lib/brand-motion-plan.js';
function fixture(){
 let from=0;const durations=[3,5,5,3,6,7,6,7,6,6,6];
 const scenes=brandActions.map((id,i)=>{const s={id,from,frames:durations[i]*24,kind:'motion',headline:id,actionText:'Supported detail',claimIds:['observed-claim'],sourceIds:['captured-source']};from+=s.frames;return s;});
 return {timeline:{fps:24,durationInFrames:1440,scenes},plan:{version:1,shots:scenes.map(s=>({id:s.id,from:s.from,durationInFrames:s.frames,title:s.headline,detail:s.actionText,claimIds:s.claimIds,sourceIds:s.sourceIds}))}};
}
test('brand film retains the full timeline, supported copy, and final curiosity CTA',()=>{const {plan,timeline}=fixture();assert.equal(validateBrandMotionPlan(plan,timeline).shots.at(-1)?.id,'cta');});
test('brand film cannot render unsupported choreography, changed claims, or timing gaps',()=>{
 for(const mutate of [(p:any)=>p.shots[1].from++,(p:any)=>p.shots[2].id='dashboard',(p:any)=>p.shots[3].title='Unsupported promise',(p:any)=>p.shots[4].sourceIds=['other-source'],(p:any)=>p.shots[5].claimIds=[]]){const {plan,timeline}=fixture();mutate(plan);assert.throws(()=>validateBrandMotionPlan(plan,timeline));}
});
test('CTA must have six seconds even when a shorter overall plan otherwise matches',()=>{const {plan,timeline}=fixture();plan.shots.at(-1)!.durationInFrames=120;timeline.scenes.at(-1)!.frames=120;timeline.durationInFrames-=24;assert.throws(()=>validateBrandMotionPlan(plan,timeline),/six-second/);});
