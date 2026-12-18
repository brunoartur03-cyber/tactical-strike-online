import test from 'node:test';
import assert from 'node:assert/strict';
import {createRenderGovernor,renderScales,visualLevel,animationInterval,remoteGait,shadowInterval} from '../visual-performance.mjs';
function advance(g,from,seconds,hz,{active=true,enabled=true,cap=60,renderEvery=1}={}){
 let r;for(let i=0;i<Math.ceil(seconds*hz);i++)r=g.observe(from+i*1000/hz,{active,enabled,cap,rendered:i%renderEvery===0});return r;
}
test('30 FPS cap and stable 30 Hz device retain full resolution',()=>{
 const a=createRenderGovernor();advance(a,0,2,60,{active:false});assert.equal(advance(a,2000,18,60,{cap:30,renderEvery:2}).scale,1);
 const b=createRenderGovernor();advance(b,0,2,30,{active:false});const r=advance(b,2000,18,30);assert.equal(r.refresh,30);assert.equal(r.scale,1);
});
test('sustained pressure lowers resolution progressively; recovery has hysteresis',()=>{
 const g=createRenderGovernor();advance(g,0,2,60,{active:false});
 const r=advance(g,2000,22,60,{renderEvery:2});assert.equal(r.scale,renderScales.at(-1));assert.equal(r.pressure,4);
 assert.equal(advance(g,24000,2,60).scale,renderScales.at(-1));
 assert.ok(advance(g,26000,12,60).scale>renderScales.at(-1));
 assert.equal(advance(g,38000,38,60).scale,1);
});
test('background gaps, menu throttling and disabling adaptation do not reduce quality',()=>{
 const g=createRenderGovernor();advance(g,0,2,60,{active:false});advance(g,2000,1,60,{renderEvery:2});
 g.suspend();assert.equal(advance(g,30000,2,60,{renderEvery:2}).scale,1);
 assert.equal(advance(g,32000,20,60,{active:false,renderEvery:60}).scale,1);
 advance(g,52000,12,60,{renderEvery:2});assert.equal(advance(g,64000,1,60,{enabled:false}).scale,1);
});
test('visual load is reduced only under pressure, animations prioritize visible avatars',()=>{
 assert.equal(visualLevel('ultra',0),'ultra');assert.equal(visualLevel('ultra',4),'medium');assert.equal(visualLevel('low',4),'low');
 assert.equal(animationInterval(10,{mobile:true,visible:true,pressure:0}),0);
 assert.ok(animationInterval(500,{mobile:true})>animationInterval(10,{mobile:true}));
 assert.ok(animationInterval(10,{visible:false})>animationInterval(10,{visible:true}));
 assert.equal(shadowInterval('medium'),Infinity);assert.ok(shadowInterval('ultra',4,true)>shadowInterval('ultra',0,false));
});
test('remote avatars distinguish walk, sprint and idle and bound animation rate',()=>{
 assert.equal(remoteGait('walk',.3,3).kind,'walk');assert.equal(remoteGait('sprint',.3,8).kind,'run');
 assert.equal(remoteGait('idle',.01,0).kind,'idle');assert.equal(remoteGait('walk',1,100).rate,1.45);
});
