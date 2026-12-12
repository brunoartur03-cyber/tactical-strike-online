import test from 'node:test';
import assert from 'node:assert/strict';
import {terminal as map,maintenance,groundHeight,gridSolid,walkFree,advance,lineClear,findPath,doorState} from '../dynamic-map.mjs';
const open={'gate-west':true,'gate-east':true};
test('terminal dimensions, legacy walls, spawn connectivity, maintenance unchanged',()=>{
 assert.ok(map.every(r=>r.length===19));assert.ok(gridSolid(map,14,14));assert.ok(!gridSolid(maintenance,14,14));
 assert.ok(findPath(map,{x:6,z:6},{x:70,z:62}).length);assert.equal(groundHeight(maintenance,38,38),0);
 for(const p of [{x:6,z:6},{x:10,z:6},{x:6,z:10},{x:10,z:10},{x:14,z:10},{x:70,z:62},{x:66,z:62},{x:70,z:58},{x:66,z:54},{x:62,z:62}])assert.ok(walkFree(map,p.x,p.z));
});
test('container gates and walls: automatic opening, hysteresis and closed collisions',()=>{
 assert.ok(!walkFree(map,28.12,14));assert.ok(walkFree(map,28.12,14,.34,open));assert.ok(!walkFree(map,32,12.12,.34,open));assert.ok(walkFree(map,32,14,.34,open));
 const a=doorState(map,[{x:26,z:14,hp:100}]);assert.ok(a['gate-west']);assert.ok(!a['gate-east']);
 assert.ok(doorState(map,[{x:25,z:14,hp:100}],a)['gate-west']);assert.ok(!doorState(map,[{x:25,z:14,hp:100}])['gate-west']);assert.ok(!doorState(map,[{x:26,z:14,hp:0}],a)['gate-west']);
});
test('raised walkway, continuous ramp, stairs and no side climb',()=>{
 const p={x:22,z:38};let highest=0;for(let i=0;i<160;i++){advance(map,p,.2,0,.34,open);highest=Math.max(highest,groundHeight(map,p.x,p.z));}
 assert.ok(p.x>53);assert.equal(highest,2.4);assert.equal(groundHeight(map,p.x,p.z),0);
 for(let i=0;i<160;i++)advance(map,p,-.2,0,.34,open);assert.ok(p.x<23);
 const side={x:38,z:34};for(let i=0;i<30;i++)advance(map,side,0,.2);assert.ok(side.z<36);
 assert.ok(findPath(map,{x:22,z:38},{x:38,z:38}).length);
});
test('cover collision and 3D line of sight',()=>{
 assert.ok(!walkFree(map,22,22));assert.ok(!lineClear(map,{x:20,z:22,y:.5},{x:24,z:22,y:.5}));assert.ok(lineClear(map,{x:20,z:22,y:1.62},{x:24,z:22,y:1.62}));
 assert.ok(!lineClear(map,{x:26,z:14,y:1.62},{x:30,z:14,y:1.62}));assert.ok(lineClear(map,{x:26,z:14,y:1.62},{x:30,z:14,y:1.62},open));
});
