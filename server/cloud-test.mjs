import test from 'node:test';
import assert from 'node:assert/strict';
import pg from 'pg';
import {createCloud,createStore,matchRecords} from './cloud.mjs';
const fixture={id:'fixture-match',mode:'tdm',outcome:'win',online:true,kills:5,deaths:2,assists:2};
test('only authenticated participating humans receive server-created match records',()=>{
 const c={id:'a',account:'google:alice'},guest={id:'b'},bot={id:'c',account:'google:fake'};
 const r={phase:'finished',matchId:'server-uuid',config:{mode:'tdm'},wins:[0,0],modeResult:{team:0},members:new Map([['a',c],['b',guest],['c',bot]]),players:[{id:'a',team:0,kills:5,deaths:2,assists:2},{id:'b',team:1},{id:'c',team:1,bot:true}]};
 const records=matchRecords(r);assert.equal(records.length,1);assert.equal(records[0].account,'google:alice');assert.equal(records[0].match.id,'server-uuid');assert.equal(records[0].match.outcome,'win');r.phase='play';assert.deepEqual(matchRecords(r),[]);
});
test('cloud disabled without credentials, no session or award bypass',async()=>{
 const cloud=createCloud({});assert.equal(await cloud.account({headers:{}}),null);
 const request={method:'POST',headers:{origin:cloud.origin}};let status,payload;const res={writeHead(s){status=s;},end(v){payload=JSON.parse(v);}};
 assert.equal(await cloud.route(request,res,new URL('https://example.test/api/cloud/equip')),true);assert.equal(status,503);assert.ok(payload.error);
});
test('Postgres persists profiles, isolates users, and serializes duplicate credits and purchases',{skip:!process.env.TEST_DATABASE_URL},async()=>{
 const pool=new pg.Pool({connectionString:process.env.TEST_DATABASE_URL});const store=createStore(pool);
 try{await store.init();const a='test:'+crypto.randomUUID(),b='test:'+crypto.randomUUID(),ta=await store.createSession(a),tb=await store.createSession(b);assert.equal(await store.authenticate(ta),a);assert.equal(await store.authenticate(tb),b);assert.equal(await store.authenticate('fake'),null);assert.equal((await store.profile(a)).xp,0);
 const result=await Promise.all([store.credit(a,fixture),store.credit(a,fixture)]);assert.equal(result.filter(x=>x.applied).length,1);assert.equal((await store.profile(a)).matches,1);assert.equal((await store.profile(b)).matches,0);
 await store.rename(a,'Teste');assert.equal((await store.profile(a)).name,'Teste');assert.equal((await store.equip(a,'skin-aurora')).ok,false);
 const second=await store.credit(a,{...fixture,id:'another'});assert.ok(second.applied);assert.equal((await store.profile(a)).matches,2);
 await store.logout(ta);assert.equal(await store.authenticate(ta),null);assert.equal(await store.authenticate(tb),b);
 const newToken=await store.createSession(a);assert.equal(await store.authenticate(newToken),a);assert.equal((await store.profile(a)).matches,2);
 await pool.query('DELETE FROM tso_players WHERE id=ANY($1)',[[a,b]]);
 }finally{await pool.end();}
});
