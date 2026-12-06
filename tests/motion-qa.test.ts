import {test} from 'node:test';
import assert from 'node:assert/strict';
import {motionDiscontinuities,featureDiscontinuities} from '../agent/lib/motion-qa.js';
test('encoded object monitor flags one-frame loss and persistent loss after delivery',()=>{
 const rows=Array.from({length:720},(_,frame)=>({frame,original:200,delivered:190}));
 rows[509].original=50;for(let frame=583;frame<720;frame++)rows[frame].delivered=45;
 const events=motionDiscontinuities(rows,24);
 assert.ok(events.some(e=>e.object==='original'&&e.frame===509));
 assert.ok(events.some(e=>e.object==='original'&&e.frame===510));
 assert.ok(events.some(e=>e.object==='delivered'&&e.frame===583));
});
test('intentional assembly and gradual lighting changes do not count as encoded flicker',()=>{
 const rows=Array.from({length:720},(_,frame)=>({frame,original:frame<100?0:200-frame*.1,delivered:frame<400?0:190-frame*.1}));
 assert.deepEqual(motionDiscontinuities(rows,24),[]);
});
test('feature monitor ignores inactive endpoints but catches disappearance of the matte core',()=>{
 const rows=Array.from({length:1440},(_,frame)=>({frame,original:frame<63?0:50,delivered:frame<576?0:180}));
 assert.deepEqual(featureDiscontinuities(rows,24),[]);
 rows[700].original=20;rows[800].delivered=25;
 const events=featureDiscontinuities(rows,24);
 assert.deepEqual(events.map(event=>[event.object,event.frame]),[['original',700],['original',701],['delivered',800],['delivered',801]]);
});
