import {test} from 'node:test';import assert from 'node:assert/strict';
import {editPlanSchema,validateEditPlan} from '../agent/lib/edit-plan.js';
const base=()=>({version:1,fps:24,durationInFrames:144,tracks:{aRoll:[{id:'proof',sceneId:'scope',from:0,durationInFrames:48,treatment:'establish',assetId:'site-{variant}'}],bRoll:[],effects:[],voice:[],music:[],text:[]}});
const timeline={fps:24,durationInFrames:144,scenes:[{id:'scope',from:0,frames:144}]};const assets=[{id:'site-landscape',kind:'image',source:'captured-site-asset'},{id:'site-portrait',kind:'image',source:'captured-site-asset'}];
test('layer plan refuses cues past master, mismatched rate, cross-scene timing and missing responsive media',()=>{
 const p=base();p.tracks.aRoll[0].from=120;assert.throws(()=>editPlanSchema.parse(p),/exceeds/);
 assert.throws(()=>validateEditPlan(base(),{...timeline,fps:30},assets),/frame rate/);
 assert.throws(()=>validateEditPlan(base(),{...timeline,scenes:[{id:'scope',from:24,frames:120}]},assets),/crosses/);
 assert.throws(()=>validateEditPlan(base(),timeline,assets.slice(0,1)),/missing/);
});
test('proof cannot shrink below readable hold, use audio or crop outside original pixels',()=>{
 const p=base();p.tracks.aRoll[0].durationInFrames=24;assert.throws(()=>validateEditPlan(p,timeline,assets),/proof hold/);
 assert.throws(()=>validateEditPlan(base(),timeline,assets.map(a=>({...a,kind:'audio'}))),/images/);
 const q:any=base();q.tracks.aRoll[0].crop={x:.8,y:0,width:.4,height:1};assert.throws(()=>editPlanSchema.parse(q),/Crop/);
});

test('generated imagery and unknown treatments cannot silently substitute for product proof',()=>{
 assert.throws(()=>validateEditPlan(base(),timeline,assets.map(a=>({...a,source:'generated'}))),/genuine/);
 const p=base();p.tracks.aRoll[0].treatment='imagined-ui';assert.throws(()=>validateEditPlan(p,timeline,assets),/unsupported/);
});

test('explicit animated concepts remove capture holds without allowing image A-roll',()=>{
 const p:any=base();p.visualMode='animated-concept';p.tracks.aRoll=[{id:'action',sceneId:'scope',from:0,durationInFrames:144,treatment:'animated-product'}];
 assert.equal(validateEditPlan(p,timeline,[]).visualMode,'animated-concept');
 p.tracks.aRoll[0].assetId='site-landscape';assert.throws(()=>validateEditPlan(p,timeline,assets),/must not render/);
});
