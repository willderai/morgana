import test from 'node:test';
import assert from 'node:assert/strict';
import {featureToolSlot,featureStoreSlot} from '../video/feature-details.js';
const words=[{text:'Read',start:47,end:47.2},{text:'Send',start:47.9,end:48.1},{text:'Correct',start:49.05,end:49.3},{text:'Reuse',start:50.3,end:50.6}];
test('tools action matches scheduled phrase instead of fixed scene quarters',()=>{
 assert.equal(featureToolSlot(words,49.2).index,2);assert.equal(featureToolSlot(words,50.7).index,3);
 assert.equal(featureToolSlot(words,47.89).index,0);assert.equal(featureToolSlot(words,47.9).index,1);
});
test('each actual utterance slot completes and holds outcome before next cue',()=>{
 for(let i=0;i<4;i++){const end=words[i+1]?.start??53;const result=featureToolSlot(words,end-.001);assert.equal(result.index,i);assert.ok(result.actionSeconds>1.49);assert.ok(result.progress<=1);}
 assert.equal(featureToolSlot(words,46.9).progress,0);assert.equal(featureToolSlot(words,53).progress,1);
});
test('missing or nonchronological action cues cannot silently use inaccurate timing',()=>{
 assert.throws(()=>featureToolSlot(words.slice(1),49),/scheduled/);
 assert.throws(()=>featureToolSlot(words.map(w=>w.text==='Send'?{...w,start:49.9,end:50.1}:w),49),/chronological/);
});

test('empty fixture alignment has authored fallback but invalid production times block',()=>{assert.equal(featureToolSlot([],50.7).index,2);assert.throws(()=>featureToolSlot([{...words[0],start:NaN},...words.slice(1)],49),/finite/);});

const storeWords=[{text:'Save',start:9.22,end:9.42},{text:'conventions.',start:10.06,end:10.64},{text:'Update',start:11.28,end:11.56}];
test('store changes exactly at actual convention and contact utterance cues',()=>{
 assert.equal(featureStoreSlot(storeWords,10.05).index,0);
 assert.equal(featureStoreSlot(storeWords,10.06).index,1);
 assert.equal(featureStoreSlot(storeWords,11.28).index,2);
 assert.ok(featureStoreSlot(storeWords,13.99).progress>.99);
});
test('store production alignment cannot silently fall back when cues are absent or reordered',()=>{
 assert.throws(()=>featureStoreSlot(storeWords.slice(1),11.5),/scheduled/);
 assert.throws(()=>featureStoreSlot(storeWords.map(w=>w.text==='Update'?{...w,start:9.8,end:10}:w),11.5),/chronological/);
 assert.equal(featureStoreSlot([],12).index,2);
});
