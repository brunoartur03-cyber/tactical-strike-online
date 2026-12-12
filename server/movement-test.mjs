import test from 'node:test';
import assert from 'node:assert/strict';
import {maps,walkFree,groundHeight} from '../dynamic-map.mjs';
import {createMotion,updateMotion,planVault} from '../movement-rules.mjs';
const map=maps.terminal, east=-Math.PI/2;
test('slide requires sprint, crouch edge and forward movement; cooldown prevents spam',()=>{
 const p={x:6,z:6,y:1.62},m=createMotion(),dt=1/60;
 updateMotion(map,p,m,{f:1,crouch:true},east,dt);assert.notEqual(m.mode,'slide');
 updateMotion(map,p,m,{f:1,sprint:true},east,dt);
 updateMotion(map,p,m,{f:1,sprint:true,crouch:true},east,dt);assert.equal(m.mode,'slide');
 const x=p.x;for(let i=0;i<20;i++)updateMotion(map,p,m,{f:1,sprint:true,crouch:true},east,dt);
 assert.ok(p.x-x>2);assert.ok(m.eye<1.08);assert.ok(m.cooldown>0);
 for(let i=0;i<25;i++)updateMotion(map,p,m,{f:1,sprint:true,crouch:true},east,dt);
 assert.notEqual(m.mode,'slide');
 updateMotion(map,p,m,{f:1,sprint:true},east,dt);updateMotion(map,p,m,{f:1,sprint:true,crouch:true},east,dt);assert.notEqual(m.mode,'slide');
});
test('slide never crosses a solid wall',()=>{
 const p={x:10,z:14,y:1.62},m=createMotion();for(let i=0;i<60;i++){updateMotion(map,p,m,{f:1,sprint:true,crouch:true},east,1/60);assert.ok(walkFree(map,p.x,p.z));}
 assert.ok(p.x<12);assert.ok(m.slide===0);
});
test('vault traverses only a low cover and returns to ground; no wall or high cover vault',()=>{
 const p={x:20.2,z:22,y:1.62},m=createMotion();const v=planVault(map,p,1,0);assert.ok(v);assert.ok(v.x1>23.39);
 assert.equal(planVault(map,{x:11,z:14},1,0),null);
 assert.equal(planVault(map,{x:56.1,z:46},1,0),null);
 let peak=0;for(let i=0;i<60;i++){updateMotion(map,p,m,{f:i===0?1:0,jump:i===0},east,1/60);peak=Math.max(peak,m.jumpY);}
 assert.ok(peak>1);assert.ok(p.x>23.39);assert.ok(walkFree(map,p.x,p.z));assert.equal(m.jumpY,0);assert.equal(m.vault,null);assert.equal(p.y,1.62);
});
test('jump and crouch use consistent floor elevation and stop on release',()=>{
 const p={x:38,z:38,y:4.02},m=createMotion();let highest=0;
 for(let i=0;i<90;i++){updateMotion(map,p,m,{jump:i===0},east,1/60);highest=Math.max(highest,p.y);}
 assert.ok(highest>4.5);assert.equal(m.jumpY,0);assert.ok(Math.abs(p.y-4.02)<.001);
 for(let i=0;i<50;i++)updateMotion(map,p,m,{crouch:true},east,1/60);
 assert.ok(Math.abs(p.y-(groundHeight(map,p.x,p.z)+1.08))<.01);
});
