import {test} from 'node:test';import assert from 'node:assert/strict';
import {renaissanceLayout,renaissanceBeat} from '../video/renaissance-layout.js';
test('genuine proof planes and captions occupy separate safe regions in both formats',()=>{for(const [w,h] of [[1280,720],[720,1280]]){const l=renaissanceLayout(w,h);assert.ok(l.margin>=w*.06);assert.ok(l.planeTop+l.planeHeight<l.captionTop);assert.ok(l.captionTop+l.captionHeight<h);assert.ok(l.bodyFont>=20);}});
test('architectural reveal holds genuine evidence before causal resolution',()=>{assert.equal(renaissanceBeat(0).reveal,0);assert.equal(renaissanceBeat(2).reveal,1);assert.equal(renaissanceBeat(2).resolve,0);assert.equal(renaissanceBeat(5).resolve,1);});

import {renaissanceTriptych,renaissanceWipe} from '../video/renaissance-layout.js';
test('opening panels expand center continuously and ink bridges both scene boundaries',()=>{
 const a=renaissanceTriptych(0),b=renaissanceTriptych(1.2),c=renaissanceTriptych(2.2);
 assert.ok(a.left>a.right);assert.ok(b.center>a.center);assert.equal(c.center,1);assert.equal(c.left,0);assert.equal(c.right,0);
 assert.equal(renaissanceWipe(0,6),1);assert.equal(renaissanceWipe(3,6),0);assert.ok(Math.abs(renaissanceWipe(6,6)-1)<1e-9);
});

import {layerEnabled,cueOpacity,musicSpeechGain} from '../video/renaissance-layers.js';
test('solo tracks isolate media and music ducks smoothly around scheduled speech',()=>{
 for(const layer of ['aRoll','bRoll','effects','voice','music','text'] as const){assert.equal(layerEnabled(layer,layer),true);assert.equal(layerEnabled(layer,layer==='voice'?'music':'voice'),false);}
 const words=[{start:2,end:3}];assert.equal(musicSpeechGain(words,2.5,24,.14),.07);assert.equal(musicSpeechGain(words,4,24,.14),.14);
 const onset=musicSpeechGain(words,1.8,24,.14);assert.ok(onset>.07&&onset<.14);
 const release=musicSpeechGain(words,3.3,24,.14);assert.ok(release>.07&&release<.14);
 assert.equal(cueOpacity(0,{durationInFrames:100,fadeInFrames:12}),0);assert.equal(cueOpacity(50,{durationInFrames:100,fadeInFrames:12,fadeOutFrames:24}),1);
});

import {fitSourceCrop} from '../video/renaissance-layout.js';
test('exact focus crop preserves intrinsic aspect and normalized pixel region despite letterboxing',()=>{
 const f=fitSourceCrop(2076,546,1075,400,{x:.5,y:.2,width:.5,height:.67});
 assert.ok(Math.abs(f.width/f.height-(1038/(546*.67)))<1e-9);
 assert.ok(f.width<=1075&&f.height<=400);assert.equal(f.left,-f.imageWidth*.5);assert.ok(Math.abs(f.top+f.imageHeight*.2)<1e-9);
 const p=fitSourceCrop(616,546,600,700,{x:0,y:.38,width:1,height:.62});assert.ok(Math.abs(p.left)<1e-9);assert.ok(p.height<700);assert.equal(p.width,600);
});

import {renaissanceBrandRegions,knowledgePathPoint} from '../video/renaissance-layout.js';
import {layerSourceManifest} from '../video/renaissance-layers.js';
test('brand and chapter reservations clear each other and leave proof region visible',()=>{for(const [w,h] of [[1280,720],[720,1280]]){const r=renaissanceBrandRegions(w,h);assert.ok(r.markTop+r.markSize<r.chapterTop);assert.ok(r.chapterTop+r.chapterFont*1.1<r.proofTop);}});
test('blocked request follows exact curve and rests on gate rather than passing delivered context',()=>{const start=243,gate=768,y=345,bend=64;assert.deepEqual(knowledgePathPoint(start,gate,y,bend,0),{x:start,y});assert.deepEqual(knowledgePathPoint(start,gate,y,bend,1),{x:gate,y});const mid=knowledgePathPoint(start,gate,y,bend,.5);assert.equal(mid.y,y-bend/2);assert.ok(mid.x<gate);assert.equal(knowledgePathPoint(start,gate,y,bend,2).x,gate);});
test('source manifest names all six tracks and resolves actual portrait proof and full effects bed',()=>{const assets=[{id:'site-save-portrait',sceneId:'scope',kind:'image',source:'captured-site-asset',file:'portrait.png',sha256:'proofhash'},{id:'cut-accents',kind:'audio',file:'fx.wav'}];const tracks:any={aRoll:[{id:'proof',sceneId:'scope',assetId:'site-save-{variant}',from:144,durationInFrames:48}],bRoll:[],effects:[],voice:[{id:'v'}],music:[{id:'m'}],text:[]};const m=layerSourceManifest({height:1280,width:720,assets,editPlan:{tracks},narration:'scheduled.wav',music:'accepted.mp3',durationInFrames:720});assert.deepEqual(Object.keys(m),['aRoll','bRoll','effects','voice','music','text']);assert.equal(m.aRoll[0].source.assetId,'site-save-portrait');assert.equal(m.voice[0].source.file,'scheduled.wav');assert.equal(m.effects[0].treatment,'accepted-full-bed-audio');});
test('music gain never exceeds selected bed gain and preserves speech duck across overlapping words',()=>{const words=[{start:2,end:2.5},{start:2.45,end:3}];for(let f=0;f<120;f++){const gain=musicSpeechGain(words,f/24,24,.2512);assert.ok(gain>=.1256&&gain<=.2512);}assert.equal(musicSpeechGain(words,2.48,24,.2512),.1256);});
