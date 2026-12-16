import test from 'node:test';
import assert from 'node:assert/strict';
import pg from 'pg';
import {createCloud,createStore,matchRecords,schema,databasePoolOptions} from './cloud.mjs';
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

test('configured API validates session and origin, rejects forged progression and uses OAuth state and PKCE',{skip:!process.env.TEST_DATABASE_URL},async()=>{
 const pool=new pg.Pool({connectionString:process.env.TEST_DATABASE_URL}),store=createStore(pool),origin='https://beta.example.test',cloud=createCloud({DATABASE_URL:process.env.TEST_DATABASE_URL,GOOGLE_CLIENT_ID:'fixture-client',GOOGLE_CLIENT_SECRET:'fixture-secret',TSO_PUBLIC_ORIGIN:origin});
 let user;try{await store.init();user='test:'+crypto.randomUUID();const session=await store.createSession(user);
 async function request(path,method='GET',requestOrigin=origin,input={},cookies='tso_session='+session){let status,headers={},content='';const req={method,headers:{origin:requestOrigin,cookie:cookies},async *[Symbol.asyncIterator](){yield JSON.stringify(input);}};const res={setHeader(k,v){headers[k]=v;},writeHead(s,h){status=s;Object.assign(headers,h);},end(v=''){content=v;}};assert.equal(await cloud.route(req,res,new URL(origin+'/api/cloud/'+path)),true);return {status,headers,body:content?JSON.parse(content):null};}
 let status;for(let i=0;i<100;i++){status=await request('status');if(status.body.enabled)break;await new Promise(r=>setTimeout(r,50));}
 assert.ok(status.body.enabled);assert.ok(status.body.authenticated);assert.equal(status.body.profile.xp,0);
 assert.equal((await request('rename','POST','https://evil.example',{name:'forged'})).status,403);
 assert.equal((await request('award','POST',origin,{xp:999999})).status,404);
 assert.equal((await request('equip','POST',origin,{id:'skin-aurora',xp:999999,tokens:99999})).body.ok,false);
 assert.equal((await store.profile(user)).xp,0);
 const login=await request('login');assert.equal(login.status,303);const u=new URL(login.headers.Location);assert.equal(u.hostname,'accounts.google.com');assert.equal(u.searchParams.get('code_challenge_method'),'S256');assert.ok(u.searchParams.get('state'));assert.ok(login.headers['Set-Cookie'][0].includes('HttpOnly; Secure; SameSite=Lax'));assert.ok(!login.headers.Location.includes('fixture-secret'));
 const invalid=await request('callback?code=fake&state=wrong');assert.equal(invalid.status,303);assert.equal(invalid.headers.Location,'/?cloud=error');
 assert.equal((await request('logout','POST')).status,200);assert.equal((await request('status')).body.authenticated,false);
 }finally{await cloud.close();if(user)await pool.query('DELETE FROM tso_players WHERE id=$1',[user]);await pool.end();}
});

test('private schema rejects invalid identifiers and does not fall back to public',async()=>{
 assert.throws(()=>createStore({},'tso";drop schema public'),/Invalid database schema/);
 const calls=[],pool={query:async q=>{calls.push(q);return {rows:[]};}};
 await createStore(pool,'tso').init();
 assert.ok(calls[0].includes('"tso".tso_players'));assert.ok(!calls[0].includes('CREATE TABLE'));
});
test('private Postgres schema works while OAuth is deliberately disabled',{skip:!process.env.TEST_DATABASE_URL},async()=>{
 const pool=new pg.Pool({connectionString:process.env.TEST_DATABASE_URL}),name='test_'+crypto.randomUUID().replaceAll('-','');
 let cloud;
 try{
  const db=await pool.connect();try{await db.query('BEGIN');await db.query('CREATE SCHEMA '+name);await db.query('SET LOCAL search_path TO '+name+', pg_catalog');await db.query(schema);await db.query('COMMIT');}catch(e){await db.query('ROLLBACK');throw e;}finally{db.release();}
  const store=createStore(pool,name);await store.init();const token=await store.createSession('fixture:private');assert.equal(await store.authenticate(token),'fixture:private');assert.ok((await store.credit('fixture:private',fixture)).applied);assert.equal((await store.profile('fixture:private')).matches,1);
  cloud=createCloud({DATABASE_URL:process.env.TEST_DATABASE_URL,TSO_DB_SCHEMA:name});
  async function request(path){let status,result;const res={writeHead(s){status=s;},end(v){result=JSON.parse(v);}};await cloud.route({method:'GET',headers:{cookie:'tso_session='+token}},res,new URL('https://beta.example/api/cloud/'+path));return {status,result};}
  let response;for(let i=0;i<100;i++){response=await request('status');if(response.result.databaseReady)break;await new Promise(r=>setTimeout(r,50));}
  assert.deepEqual(response.result,{enabled:false,databaseReady:true,oauthConfigured:false,authenticated:false,profile:null});
  assert.equal((await request('login')).status,503);assert.equal(await cloud.account({headers:{cookie:'tso_session='+token}}),null);
 }finally{if(cloud)await cloud.close();await pool.query('DROP SCHEMA IF EXISTS '+name+' CASCADE');await pool.end();}
});

test('custom CA is scoped to PostgreSQL and TLS verification stays enabled',()=>{
 const url='postgresql://fixture:fixture@sample.test:5432/postgres?sslmode=verify-full';
 const opts=databasePoolOptions({DATABASE_URL:url,TSO_DB_CA_PEM:'fixture-ca'});
 assert.equal(new URL(opts.connectionString).searchParams.has('sslmode'),false);
 assert.deepEqual(opts.ssl,{ca:'fixture-ca',rejectUnauthorized:true});
 assert.equal(databasePoolOptions({DATABASE_URL:url}).connectionString,url);
});
