import test from 'node:test';
import assert from 'node:assert/strict';
import {maps,advance,groundHeight,walkFree} from '../dynamic-map.mjs';
import {aiProfiles,createBrain,perceives,decideBot,reportProgress} from '../bot-intelligence.mjs';
const map=maps.terminal;
const self={id:'a',team:0,hp:100,x:6,z:6,y:1.62,yaw:-Math.PI/2};
const enemy={id:'b',team:1,hp:100,x:14,z:6,y:1.62,yaw:0};
test('vision rejects walls, rear targets and targets outside range',()=>{
 assert.ok(perceives(map,self,enemy,aiProfiles[0]));
 assert.equal(perceives(map,{...self,yaw:Math.PI/2},enemy,aiProfiles[4]),false);
 assert.equal(perceives(map,{...self,x:10,z:14},{...enemy,x:18,z:14},aiProfiles[4]),false);
 assert.equal(perceives(map,self,{...enemy,x:50},aiProfiles[4]),false);
});
test('memory stores last visible point, never tracks hidden position; reaction and expiry',()=>{
 const b=createBrain(),actors=[self,enemy],rnd=()=>0;
 const d=decideBot(map,self,actors,b,1,0,{},rnd);assert.ok(d.seen);assert.equal(d.ready,false);
 assert.equal(decideBot(map,self,actors,b,1,400,{},rnd).ready,true);
 const hidden={...enemy,x:30,z:14};
 const searching=decideBot(map,self,[{...self,yaw:Math.PI/2},hidden],b,1,500,{},rnd);
 assert.equal(searching.seen,false);assert.equal(searching.target,null);assert.deepEqual(b.last,{x:14,z:6});assert.equal(b.state,'procurar');
 decideBot(map,{...self,yaw:Math.PI/2},[hidden],b,1,3000,{},rnd);assert.equal(b.last,null);assert.equal(b.state,'explorar');
});
test('profiles differ in reaction, vision and memory; three personalities',()=>{
 assert.equal(new Set([0,1,2,3,4].map(i=>createBrain(i).role)).size,3);
 for(let i=1;i<5;i++){assert.ok(aiProfiles[i].reaction<aiProfiles[i-1].reaction);assert.ok(aiProfiles[i].vision>aiProfiles[i-1].vision);assert.ok(aiProfiles[i].memory>aiProfiles[i-1].memory);}
});
test('bots patrol both maps with collision and recover when stuck',()=>{
 for(const m of Object.values(maps)){
  const p={...self},b=createBrain();let traveled=0;
  for(let i=0;i<240;i++){const d=decideBot(m,p,[p],b,2,i*33,{},()=>.5),x=p.x,z=p.z;advance(m,p,d.vx*.033,d.vz*.033);p.y=groundHeight(m,p.x,p.z)+1.62;p.yaw=d.yaw;const moved=Math.hypot(x-p.x,z-p.z);traveled+=moved;reportProgress(b,Math.hypot(d.vx,d.vz)>.05,moved,.033);assert.ok(walkFree(m,p.x,p.z));}
  assert.ok(traveled>8);
  for(let i=0;i<20;i++)reportProgress(b,true,0,.04);assert.equal(b.patrol,null);assert.equal(b.path.length,0);
 }
});
