import {test} from 'node:test';import assert from 'node:assert/strict';import {combineReviews} from '../agent/lib/combined-review.js';
test('combined creative review retains both reviewers and cannot turn either rejection into a pass',()=>{
 const peer={passed:false,criteria:Array.from({length:7},(_,id)=>({id})),defects:[{severity:'major',message:'Unclear scope'}],limitations:['Sampled frames']},model={passed:true,defects:[{severity:'minor',message:'Music inference'}],limitations:['Model audio only']};
 const result=combineReviews(peer,model);assert.equal(result.passed,false);assert.equal(result.criteria.length,7);assert.equal(result.defects.length,2);assert.equal(result.limitations.length,2);
 assert.equal(combineReviews({...peer,passed:true,defects:[]},{...model,passed:false}).passed,false);
});
