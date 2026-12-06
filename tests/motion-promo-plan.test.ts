import test from 'node:test';import assert from 'node:assert/strict';
import {motionPromoBeats,validateMotionPromoPlan} from '../agent/lib/motion-promo-plan.js';
function fixture(){let from=0;const scenes=motionPromoBeats.map(([id,seconds])=>{const scene={id,from,frames:seconds*24,kind:'motion',headline:id,actionText:'detail',claimIds:['claim'],sourceIds:['source']};from+=scene.frames;return scene;});return {timeline:{fps:24,durationInFrames:1440,scenes},plan:{version:1,shots:scenes.map(s=>({id:s.id,from:s.from,durationInFrames:s.frames,action:s.id,title:s.headline,detail:s.actionText,claimIds:s.claimIds,sourceIds:s.sourceIds}))}};}
test('continuous promotional plan retains accepted timing, copy and claim links',()=>{const {plan,timeline}=fixture();assert.equal(validateMotionPromoPlan(plan,timeline).shots.length,8);});
test('plan rejects timing drift, unsupported actions and detached proof copy before rendering',()=>{
 for(const mutate of [(p:any)=>p.shots[1].from++,(p:any)=>p.shots[2].action='access',(p:any)=>p.shots[3].title='Different claim',(p:any)=>p.shots[4].claimIds=['other'],(p:any)=>p.shots[5].detail='Access guarantees']){const {plan,timeline}=fixture();mutate(plan);assert.throws(()=>validateMotionPromoPlan(plan,timeline));}
});
