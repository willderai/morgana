import {test} from 'node:test';
import assert from 'node:assert/strict';
import {continuousLayerManifest} from '../agent/lib/continuous-manifest.js';
test('continuous provenance never reports accepted storyboard pictures as production planes',()=>{
 const tracks=continuousLayerManifest({durationInFrames:720,assets:[{id:'site-save-landscape',kind:'image',file:'proof.png',sha256:'image-hash'},{id:'brand-wordmark',kind:'image',sha256:'brand-hash',source:'public-site'},{id:'cut-accents',kind:'audio',file:'sfx.wav',sha256:'audio-hash'}],scenes:[{headline:'Save knowledge.'}],narration:'voice.wav',music:'music.mp3'});
 assert.ok(!JSON.stringify(tracks).includes('proof.png'));
 assert.equal(tracks.aRoll[0].source.kind,'procedural-vector');
 assert.equal(tracks.effects[1].source.file,'sfx.wav');
 assert.equal(tracks.text[0].source.brandSources[0].sha256,'brand-hash');
});
