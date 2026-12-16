import pg from 'pg';
import {randomBytes,createHash,timingSafeEqual} from 'node:crypto';
import {newProfile,normalizeProfile,awardMatch,redeemCosmetic,outcomeFor} from '../progression.mjs';
const hash=s=>createHash('sha256').update(s).digest('hex');
const token=()=>randomBytes(32).toString('base64url');
const safeEqual=(a,b)=>typeof a==='string'&&typeof b==='string'&&a.length===b.length&&timingSafeEqual(Buffer.from(a),Buffer.from(b));
export const schema=`
CREATE TABLE IF NOT EXISTS tso_players (id text PRIMARY KEY, profile jsonb NOT NULL, updated_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE IF NOT EXISTS tso_sessions (token_hash text PRIMARY KEY, player_id text NOT NULL REFERENCES tso_players(id) ON DELETE CASCADE, expires_at timestamptz NOT NULL);
CREATE TABLE IF NOT EXISTS tso_match_rewards (player_id text NOT NULL REFERENCES tso_players(id) ON DELETE CASCADE, match_id text NOT NULL, created_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(player_id,match_id));
`;
export function createStore(pool,schemaName=''){
 if(schemaName&&!/^[a-z_][a-z0-9_]{0,62}$/.test(schemaName))throw Error('Invalid database schema');
 const sql=text=>schemaName?text.replace(/\btso_(players|sessions|match_rewards)\b/g,name=>'"'+schemaName+'".'+name):text;
 // Hosted private schemas must already be provisioned and access-controlled.
 const init=()=>pool.query(schemaName?sql('SELECT 1 FROM tso_players LIMIT 0; SELECT 1 FROM tso_sessions LIMIT 0; SELECT 1 FROM tso_match_rewards LIMIT 0;'):schema);
 async function createSession(id){const t=token();await pool.query(sql('INSERT INTO tso_players(id,profile) VALUES($1,$2) ON CONFLICT DO NOTHING'),[id,JSON.stringify(newProfile())]);await pool.query(sql('DELETE FROM tso_sessions WHERE expires_at<=now()'));await pool.query(sql("INSERT INTO tso_sessions(token_hash,player_id,expires_at) VALUES($1,$2,now()+interval '7 days')"),[hash(t),id]);return t;}
 async function authenticate(t){if(typeof t!=='string'||! /^[A-Za-z0-9_-]{43}$/.test(t))return null;const r=await pool.query(sql('SELECT player_id FROM tso_sessions WHERE token_hash=$1 AND expires_at>now()'),[hash(t)]);return r.rows[0]?.player_id||null;}
 const logout=t=>typeof t==='string'?pool.query(sql('DELETE FROM tso_sessions WHERE token_hash=$1'),[hash(t)]):Promise.resolve();
 async function profile(id){const r=await pool.query(sql('SELECT profile FROM tso_players WHERE id=$1'),[id]);return r.rows[0]?normalizeProfile(r.rows[0].profile):null;}
 async function transaction(id,fn){const db=await pool.connect();try{await db.query('BEGIN');const row=await db.query(sql('SELECT profile FROM tso_players WHERE id=$1 FOR UPDATE'),[id]);if(!row.rows.length)throw Error('Account unavailable');const result=await fn(db,normalizeProfile(row.rows[0].profile));if(result.profile)await db.query(sql('UPDATE tso_players SET profile=$2,updated_at=now() WHERE id=$1'),[id,JSON.stringify(result.profile)]);await db.query('COMMIT');return result;}catch(e){await db.query('ROLLBACK');throw e;}finally{db.release();}}
 const credit=(id,m)=>transaction(id,async(db,p)=>{const inserted=await db.query(sql('INSERT INTO tso_match_rewards(player_id,match_id) VALUES($1,$2) ON CONFLICT DO NOTHING RETURNING match_id'),[id,m.id]);if(!inserted.rowCount)return {applied:false,profile:p};const result=awardMatch(p,m);if(!result.applied)throw Error('Invalid match');return result;});
 const equip=(id,item)=>transaction(id,async(_db,p)=>redeemCosmetic(p,item));
 const rename=(id,name)=>transaction(id,async(_db,p)=>({profile:normalizeProfile({...p,name})}));
 return {init,createSession,authenticate,logout,profile,credit,equip,rename};
}
const cookie=(name,value,maxAge)=>name+'='+value+'; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age='+maxAge;
function readCookie(req,name){const v=(req.headers.cookie||'').split(';').map(s=>s.trim()).find(s=>s.startsWith(name+'='));return v?.slice(name.length+1)||'';}
function json(res,status,body){res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});res.end(JSON.stringify(body));}
function redirect(res,location,cookies=[]){res.writeHead(303,{Location:location,'Set-Cookie':cookies,'Cache-Control':'no-store','Referrer-Policy':'no-referrer'});res.end();}
async function body(req){let data='';for await(const chunk of req){data+=chunk;if(data.length>4096)throw Error('Payload too large');}return JSON.parse(data||'{}');}
export function matchRecords(r){if(r.phase!=='finished'||!r.matchId)return [];const seen=new Set();return [...r.members.values()].flatMap(c=>{const p=r.players.find(p=>p.id===c.id);if(!c.account||!p||p.bot||p.disconnected||seen.has(c.account))return [];seen.add(c.account);return [{account:c.account,client:c,match:{id:r.matchId,mode:r.config.mode||'competitive',outcome:outcomeFor(r.config.mode,r.modeResult,r.wins,p.team,p.id),online:true,kills:p.kills,deaths:p.deaths,assists:p.assists}}];});}
export function databasePoolOptions(env){
 let connectionString=env.DATABASE_URL,ssl;
 if(env.TSO_DB_CA_PEM){
  const url=new URL(connectionString);
  for(const key of ['sslmode','sslrootcert','sslcert','sslkey','ssl','uselibpqcompat'])url.searchParams.delete(key);
  connectionString=url.toString();
  ssl={ca:env.TSO_DB_CA_PEM,rejectUnauthorized:true};
 }
 return {connectionString,...(ssl?{ssl}:{}),max:5,connectionTimeoutMillis:5000,statement_timeout:8000};
}
export function createCloud(env=process.env){
 const origin=env.TSO_PUBLIC_ORIGIN||'https://tactical-strike-online-beta.onrender.com',redirectUri=origin+'/api/cloud/callback';
 const oauthConfigured=!!(env.GOOGLE_CLIENT_ID&&env.GOOGLE_CLIENT_SECRET);
 const pool=env.DATABASE_URL?new pg.Pool(databasePoolOptions(env)):null;
 const store=pool?createStore(pool,env.TSO_DB_SCHEMA||''):null;let ready=false,initPending=false;
 if(pool)pool.on('error',()=>{ready=false;});
 async function initialize(){if(!store||initPending||ready)return;initPending=true;try{await store.init();ready=true;console.info('Cloud database ready');}catch(e){const code=typeof e?.code==='string'&&/^[A-Z0-9_]{1,40}$/.test(e.code)?e.code:'UNKNOWN';console.warn('Cloud database unavailable:',code);}finally{initPending=false;}}
 let initTimer=null;if(store){void initialize();initTimer=setInterval(initialize,30000);initTimer.unref();}
 async function account(req){if(!ready||!oauthConfigured)return null;return store.authenticate(readCookie(req,'tso_session')).catch(()=>null);}
 async function route(req,res,url){
  if(!url.pathname.startsWith('/api/cloud/'))return false;
  const path=url.pathname.slice(11);
  try{
   if(path==='status'&&req.method==='GET'){const id=await account(req);return json(res,200,{enabled:ready&&oauthConfigured,databaseReady:ready,oauthConfigured,authenticated:!!id,profile:id?await store.profile(id):null}),true;}
   if(!ready||!oauthConfigured){json(res,503,{error:'Conta em nuvem ainda indisponível'});return true;}
   if(path==='login'&&req.method==='GET'){
    const state=token(),verifier=token(),challenge=createHash('sha256').update(verifier).digest('base64url');
    const q=new URLSearchParams({client_id:env.GOOGLE_CLIENT_ID,redirect_uri:redirectUri,response_type:'code',scope:'openid',state,code_challenge:challenge,code_challenge_method:'S256'});
    redirect(res,'https://accounts.google.com/o/oauth2/v2/auth?'+q,[cookie('tso_oauth',state+'.'+verifier,600)]);return true;
   }
   if(path==='callback'&&req.method==='GET'){
    const [state,verifier]=readCookie(req,'tso_oauth').split('.'),code=url.searchParams.get('code');
    if(!state||!verifier||!code||!safeEqual(state,url.searchParams.get('state')))throw Error('OAuth state');
    const response=await fetch('https://oauth2.googleapis.com/token',{method:'POST',body:new URLSearchParams({code,client_id:env.GOOGLE_CLIENT_ID,client_secret:env.GOOGLE_CLIENT_SECRET,redirect_uri:redirectUri,grant_type:'authorization_code',code_verifier:verifier}),signal:AbortSignal.timeout(10000)});
    if(!response.ok)throw Error('OAuth exchange');const access=(await response.json()).access_token;if(!access)throw Error('OAuth token');
    const info=await fetch('https://openidconnect.googleapis.com/v1/userinfo',{headers:{Authorization:'Bearer '+access},signal:AbortSignal.timeout(10000)});if(!info.ok)throw Error('OAuth userinfo');
    const user=await info.json();if(typeof user.sub!=='string'||!user.sub||user.sub.length>200)throw Error('OAuth subject');
    const session=await store.createSession('google:'+user.sub);await store.logout(readCookie(req,'tso_session'));redirect(res,'/?cloud=ok',[cookie('tso_oauth','',0),cookie('tso_session',session,604800)]);return true;
   }
   if(req.method!=='POST'||req.headers.origin!==origin){json(res,403,{error:'Solicitação inválida'});return true;}
   const id=await account(req);if(!id){json(res,401,{error:'Entre na conta'});return true;}
   if(path==='logout'){await store.logout(readCookie(req,'tso_session'));res.setHeader('Set-Cookie',cookie('tso_session','',0));json(res,200,{ok:true});return true;}
   if(!['equip','rename'].includes(path)){json(res,404,{error:'Operação indisponível'});return true;}
   const input=await body(req);const result=path==='equip'?await store.equip(id,input.id):await store.rename(id,input.name);json(res,200,result);return true;
  }catch{if(path==='callback'){redirect(res,'/?cloud=error',[cookie('tso_oauth','',0)]);}else json(res,503,{error:'Conta temporariamente indisponível'});return true;}
 }
 const pending=new Map();let flushing=false;
 async function flush(){if(!ready||flushing||!pending.size)return;flushing=true;try{for(const [key,rec] of pending){try{const a=await store.credit(rec.account,rec.match);pending.delete(key);rec.send(rec.client.ws,{type:'cloud_reward',applied:!!a.applied,earned:a.earned||0,tokens:a.tokens||0,levels:a.levels||0,seasonPoints:a.seasonPoints||0,medals:a.medals||[],events:a.events||[],unlocks:a.unlocks||[]});}catch{console.warn('Cloud match settlement pending');break;}}}finally{flushing=false;}}
 const retryTimer=store?setInterval(()=>void flush(),5000):null;retryTimer?.unref();
 async function settle(r,send){if(!store||r.cloudSettled)return;r.cloudSettled=true;for(const rec of matchRecords(r))pending.set(rec.account+':'+rec.match.id,{...rec,send});await flush();}
 async function close(){clearInterval(initTimer);clearInterval(retryTimer);if(pool)await pool.end();}
 return {route,account,settle,origin,close};
}
