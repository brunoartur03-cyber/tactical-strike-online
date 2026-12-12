import test from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const port=43000+Math.floor(Math.random()*10000),base='http://127.0.0.1:'+port;
async function until(fn,ms=10000){const end=Date.now()+ms;while(Date.now()<end){const v=fn();if(v)return v;await sleep(30);}throw Error('Timeout waiting for server state');}
function client(){const ws=new WebSocket(base.replace('http','ws')+'/ws');const c={ws,state:null,lobby:null,id:null,events:[],send:m=>ws.send(JSON.stringify(m))};ws.addEventListener('message',e=>{const m=JSON.parse(e.data);if(m.type==='hello')c.id=m.id;if(m.type==='state')c.state=m;if(m.type==='lobby')c.lobby=m;c.events.push(m);if(c.events.length>500)c.events.shift();});return c;}
const player=(c,id=c.id)=>c.state?.players.find(p=>p.id===id);
const input=(c,options={})=>c.send({type:'input',f:0,s:0,yaw:player(c)?.yaw??0,pitch:0,...options});
async function go(c,x,z){const end=Date.now()+22000;while(Date.now()<end){const p=player(c),dx=x-p.x,dz=z-p.z,d=Math.hypot(dx,dz);if(d<.55){input(c);await sleep(100);return;}input(c,{yaw:Math.atan2(-dx,-dz),f:Math.min(1,d/2),sprint:d>3});await sleep(60);}throw Error('Movement timeout '+JSON.stringify(player(c)));}
async function attack(c,id){const end=Date.now()+6000;while(Date.now()<end){const p=player(c),v=player(c,id);if(v.hp<=0){input(c);return;}input(c,{yaw:Math.atan2(p.x-v.x,p.z-v.z),pitch:Math.atan2(v.y-p.y,Math.hypot(v.x-p.x,v.z-p.z)),fire:true});await sleep(90);}throw Error('Combat timeout');}
test('complete round: economy, slot limits, combat, drops, pickup, retention', {timeout:110000},async()=>{const child=spawn(process.execPath,['server/index.mjs'],{env:{...process.env,PORT:String(port),TSO_FIXED_SPAWN:'1'},stdio:'inherit'});const clients=[];try{
for(let i=0;i<100;i++){try{if((await fetch(base+'/health')).ok)break;}catch{}await sleep(100);}
const [a,b,c,d]=Array.from({length:4},()=>client());clients.push(a,b,c,d);await until(()=>clients.every(x=>x.id));
a.send({type:'create',name:'Azul A',room:'CI rodada isolada',size:2,public:true,fill:false,ally:1,enemy:1,wins:3});const l=await until(()=>a.lobby);b.send({type:'list'});await until(()=>b.events.some(m=>m.type==='rooms'&&m.rooms.some(r=>r.code===l.code)));
for(const [x,name] of [[b,'Vermelho B'],[c,'Azul C'],[d,'Vermelho D']]){x.send({type:'join',name,code:l.code});await until(()=>x.lobby?.members.some(p=>p.id===x.id));}
await until(()=>a.lobby.members.length===4);for(const x of clients)x.send({type:'ready'});await until(()=>a.lobby.members.every(p=>p.ready));a.send({type:'start'});await until(()=>clients.every(x=>x.state?.phase==='buy'));
a.send({type:'buy',id:'heavy'});await sleep(150);assert.equal(player(a).cash,800);assert.equal(player(a).slots[0],null);
a.send({type:'buy',id:'smg'});b.send({type:'buy',id:'pistol2'});c.send({type:'armor'});await until(()=>player(c)?.armor===50);assert.equal(player(c).cash,450);c.send({type:'armor'});c.send({type:'ping',t:12345});await until(()=>c.events.some(m=>m.type==='pong'&&m.t===12345));assert.equal(player(c).cash,450);await until(()=>player(a)?.slots[0]?.id==='smg'&&player(b)?.slots[1]?.id==='pistol2');assert.equal(player(a).cash,150);assert.equal(player(b).cash,350);assert.equal(player(a).slots.filter(Boolean).length,2);
a.send({type:'swap',slot:1});await until(()=>player(a).active===1);a.send({type:'swap',slot:0});await until(()=>player(a).active===0);
console.log('PASS: public room discovery, economy, unaffordable purchase rejected, two slots and swap');
await until(()=>a.state.phase==='play',22000);
input(a,{fire:true,hp:999,cash:99999});await until(()=>player(a).slots[0].ammo<30);input(a);assert.equal(player(a).cash,150);assert.equal(player(a).hp,100);
a.send({type:'reload'});await until(()=>player(a).slots[0].ammo===30,5000);assert.ok(player(a).slots[0].reserve<120);
console.log('PASS: server-authoritative firing, reload and ignores injected health/cash');
await go(a,70,6);await go(a,70,59);await attack(a,b.id);await until(()=>player(a,b.id).hp===0);assert.equal(a.state.phase,'play');const drop=await until(()=>a.state.drops.find(x=>x.item.id==='pistol2'));assert.equal(player(a).kills,1);
await go(a,drop.x,drop.z);a.send({type:'pickup'});await until(()=>player(a).slots[1]?.id==='pistol2');assert.equal(player(a).slots.filter(Boolean).length,2);assert.ok(a.state.drops.some(x=>x.item.id==='pistol'));
a.send({type:'swap',slot:0});await until(()=>player(a).active===0);
console.log('PASS: elimination, weapon dropped, pickup, replaced pistol dropped and two-slot limit preserved');
await attack(a,d.id);await until(()=>a.state.phase==='result');assert.deepEqual(a.state.wins,[1,0]);assert.equal(player(a).kills,2);
await until(()=>a.state.round===2&&a.state.phase==='buy',10000);
assert.equal(player(a).slots[0].id,'smg');assert.equal(player(a).slots[1].id,'pistol2');assert.equal(player(a).slots[0].ammo,30);assert.equal(player(a).hp,100);assert.equal(player(c).armor,50);assert.equal(player(b).slots[0],null);assert.equal(player(b).slots[1].id,'pistol');assert.equal(a.state.drops.length,0);
console.log('PASS: round victory, scoreboard, survivors retain weapons, defeated reset, ammo replenished');
}finally{for(const c of clients)c.ws.close();child.kill();}});
