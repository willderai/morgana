import {test} from 'node:test';
import assert from 'node:assert/strict';
import {campaignLayout,campaignPhase} from '../video/campaign-layout.js';
test('campaign regions remain separate with legible captions on both delivery formats',()=>{for(const [w,h] of [[1280,720],[720,1280]]){const l=campaignLayout(w,h);assert.ok(l.headlineTop+l.headlineHeight<l.visualTop);assert.ok(l.visualTop+l.visualHeight<l.captionTop);assert.ok(l.captionTop+l.captionHeight<h);assert.ok(l.bodyFont>=23);}});
test('revocation illustration changes only at its midpoint without suggesting a measured latency',()=>{assert.equal(campaignPhase('revoke',.499),'permitted');assert.equal(campaignPhase('revoke',.5),'revoked');assert.equal(campaignPhase('scope',.8),'scope');});

import {campaignRevocationTime} from '../video/campaign-layout.js';
test('revocation closes at aligned access phrase end before the next refused-call narration',()=>{
 const words=[{text:'access',start:8,end:8.5},{text:'Revoke',start:18,end:18.3},{text:'access.',start:18.4,end:18.96},{text:'The',start:19.56,end:19.7},{text:'next',start:19.7,end:20},{text:'call',start:20,end:20.3},{text:'is',start:20.3,end:20.4},{text:'refused.',start:20.4,end:20.76}];
 const trigger=campaignRevocationTime(words,18,24);assert.ok(Math.abs(trigger-.96)<1e-8);assert.ok(trigger<words[3].start-18);assert.equal(campaignRevocationTime([],18,24),1.2);
});

import {campaignSiteAsset,campaignSitePhase} from '../video/campaign-layout.js';
test('site plane rejects generated images and transitions capture to labelled mechanism',()=>{
 const assets=[{sceneId:'scope',kind:'image',source:'generated',file:'fake.png'},{sceneId:'scope',kind:'image',source:'captured-site-asset',file:'real.png'}];
 assert.equal(campaignSiteAsset(assets,'scope')?.file,'real.png');assert.equal(campaignSiteAsset(assets,'audit'),undefined);
 assert.equal(campaignSitePhase(2).reveal,1);assert.equal(campaignSitePhase(2).mechanism,0);
 assert.equal(campaignSitePhase(4).reveal,0);assert.equal(campaignSitePhase(4).mechanism,1);
 assert.ok(campaignSitePhase(3.5).reveal>0&&campaignSitePhase(3.5).mechanism>0);
});

test('responsive site capture selection prefers matching accepted variant',()=>{
 const images=[{id:'save',sceneId:'scope',kind:'image',source:'captured-site-asset'},{id:'save-portrait',sceneId:'scope',kind:'image',source:'captured-site-asset'}];
 assert.equal(campaignSiteAsset(images,'scope',true)?.id,'save-portrait');assert.equal(campaignSiteAsset(images,'scope',false)?.id,'save');
});
