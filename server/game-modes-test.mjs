import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import * as map from '../dynamic-map.mjs';
import * as combat from '../combat-rules.mjs';
import * as motion from '../movement-rules.mjs';
import * as ai from '../bot-intelligence.mjs';
import * as modes from '../game-modes.mjs';
import * as audio from '../audio-rules.mjs';
const {gameModes,modeId,hostile,individual,continuous,gunAt,gunSequence,teamScores,resultFor,respawnPoint}=modes;
test('mode defaults and independent competition rules',()=>{
 assert.equal(modeId('invalid'),'competitive');assert.equal(continuous('competitive'),false);assert.equal(continuous('tdm'),true);
 const a={id:'a',team:0},b={id:'b',team:0};assert.equal(hostile('tdm',a,b),false);assert.equal(hostile('ffa',a,b),true);assert.equal(hostile('gun',a,a),false);
});
test('team and individual score limits, tie and timeout',()=>{
 const players=[{id:'a',name:'A',team:0,kills:15},{id:'b',name:'B',team:0,kills:10},{id:'c',name:'C',team:1,kills:7}];
 assert.deepEqual(teamScores(players),[25,7]);assert.equal(resultFor('tdm',players,30).team,0);
 assert.equal(resultFor('ffa',players,30).winner,'a');assert.equal(resultFor('gun',players,30).winner,'a');
 assert.equal(resultFor('competitive',players,0),null);
 players[0].kills=7;players[1].kills=7;assert.equal(resultFor('ffa',players,30),null);assert.equal(resultFor('ffa',players,0).winner,null);
});
test('gun sequence consists of 10 distinct valid game weapons',()=>{
 assert.equal(new Set(gunSequence).size,10);for(let i=0;i<10;i++)assert.equal(gunAt(i),gunSequence[i]);assert.equal(gunAt(10),gunSequence[9]);
});
test('respawns avoid occupied points and map collisions on both maps',()=>{
 for(const m of Object.values(map.maps))for(const mode of ['tdm','ffa','gun']){const actors=[{id:'a',team:0,hp:0,x:6,z:6},{id:'b',team:1,hp:100,x:70,z:62},{id:'c',team:0,hp:100,x:6,z:6}];
 const p=respawnPoint(m,mode,0,actors,actors[0],()=>.5);assert.ok(map.walkFree(m,p.x,p.z));assert.ok(Math.hypot(p.x-6,p.z-6)>1.5);assert.ok(Math.hypot(p.x-70,p.z-62)>1.5);}
});
const source=await readFile(new URL('./index.mjs',import.meta.url),'utf8');
const body=source.slice(source.indexOf('const mapId='),source.indexOf('const server=http.createServer'));
const deps={...map,...combat,...motion,...ai,...modes,...audio};
const S=new Function(...Object.keys(deps),'WebSocket','randomUUID','process',body+';return {fighter,kill,hurt,simulate,state,botCount,capacity,respawn,startRound};')(...Object.values(deps),{OPEN:1},()=>String(Math.random()),{env:{TSO_FIXED_SPAWN:'1'}});
function room(mode){const players=[0,1].map((t)=>S.fighter({id:'p'+t,name:'P'+t},t,0,null,map.terminal));return {players,phase:'play',until:Date.now()+300000,config:{mode,map:'terminal',ally:1,enemy:1,wins:7,size:5,blueSize:2,redSize:4,fill:true,botMode:'custom',blueBots:1,redBots:3},doors:{},members:new Map(),drops:[],utilities:[],round:1,wins:[0,0]};}
test('server: asymmetric capacity, score, death and timed respawn',()=>{
 const r=room('tdm'),[a,b]=r.players;assert.equal(S.capacity(r,0),2);assert.equal(S.capacity(r,1),4);assert.equal(S.botCount(r,0),1);assert.equal(S.botCount(r,1),3);
 S.kill(r,b,a);assert.equal(b.hp,0);assert.equal(a.kills,1);assert.equal(r.drops.length,0);
 const now=b.respawnAt;S.simulate(r,now-1,.033);assert.equal(b.hp,0);S.simulate(r,now,.033);assert.equal(b.hp,100);assert.ok(b.shieldUntil>now);assert.deepEqual(S.state(r,now).wins,[1,0]);
});
test('server: individual mode permits same-group eliminations and advances gun',()=>{
 const r=room('gun'),[a,b]=r.players;b.team=0;S.hurt(r,b,a,200,'head','pistol');assert.equal(b.hp,0);assert.equal(a.kills,1);assert.equal(a.slots[a.active].id,gunAt(1));
 a.kills=9;b.hp=100;b.shieldUntil=0;S.kill(r,b,a);S.simulate(r,Date.now(),.033);assert.equal(r.phase,'finished');assert.equal(r.modeResult.winner,a.id);
});
