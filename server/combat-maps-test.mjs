import test from 'node:test';
import assert from 'node:assert/strict';
import {maps,walkFree,groundHeight,advance,chooseSpawnLayout,spawnPoint,findPath} from '../dynamic-map.mjs';
import {weaponDamage,applyDamage,avatarHit,damageBase} from '../combat-rules.mjs';
test('precision one hit headshot even with armor, body hit not lethal at full health',()=>{
 for(const id of ['heavy','sniper']){
  assert.equal(applyDamage(100,50,id,'head').hp,0);
  for(const r of ['chest','abdomen','arms','legs'])assert.ok(applyDamage(100,0,id,r).hp>0);
  assert.ok(damageBase[id]>damageBase.rifle);
 }
});
test('regional damage ordering, avatar bounds and armor',()=>{
 for(const id of Object.keys(damageBase)){
  const d=['head','chest','abdomen','arms','legs'].map(r=>weaponDamage(id,r));
  assert.ok(d.every((n,i)=>i===0||n<d[i-1]));
 }
 assert.equal(avatarHit(1.62,.05),'head');assert.equal(avatarHit(1.25,.05),'chest');assert.equal(avatarHit(.9,.05),'abdomen');assert.equal(avatarHit(1.15,.32),'arms');assert.equal(avatarHit(.5,.05),'legs');assert.equal(avatarHit(1.62,.32),null);
 assert.equal(applyDamage(100,50,'rifle','legs').armor,50);assert.ok(applyDamage(100,50,'rifle','chest').armor<50);
});
test('all 80 spawn positions free, teams separated, consecutive layouts differ',()=>{
 for(const map of Object.values(maps))for(let l=0;l<4;l++){
  const points=[0,1].map(t=>Array.from({length:5},(_,i)=>spawnPoint(map,l,t,i)));
  assert.equal(new Set(points.flat().map(p=>p.x+','+p.z)).size,10);
  for(const p of points.flat())assert.ok(walkFree(map,p.x,p.z));
  for(const a of points[0])for(const b of points[1])assert.ok(Math.hypot(a.x-b.x,a.z-b.z)>40);
  assert.notEqual(chooseSpawnLayout(l,()=>0),l);
 }
});
test('three elevated routes traverse in both directions',()=>{
 for(const [x,z,end,peak] of [[22,38,54,2.4],[34,18,58,1.8],[10,50,38,2.1]]){
  const p={x,z};let high=0;
  for(let i=0;i<160&&p.x<end;i++){advance(maps.terminal,p,.2,0);high=Math.max(high,groundHeight(maps.terminal,p.x,p.z));}
  assert.ok(p.x>=end-.1);assert.ok(Math.abs(high-peak)<.01);
  for(let i=0;i<160&&p.x>x;i++)advance(maps.terminal,p,-.2,0);
  assert.ok(p.x<=x+.1);
 }
});
