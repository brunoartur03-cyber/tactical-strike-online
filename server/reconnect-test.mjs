import test from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {WebSocket} from 'ws';

const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const port=48000+Math.floor(Math.random()*10000),base='http://127.0.0.1:'+port;
test('reconnect preserves lobby and match identity, inventory; expired or revoked tickets cannot return', {timeout:45000}, async()=>{
 const proc=spawn(process.execPath,['server/index.mjs'],{env:{...process.env,PORT:String(port),TSO_RESUME_WINDOW_MS:'2400',TSO_FIXED_SPAWN:'1'},stdio:'inherit'});
 const sockets=[];
 function open(){
  const ws=new WebSocket(base.replace('http','ws')+'/ws');sockets.push(ws);
  const q=[];ws.on('message',raw=>{q.push(JSON.parse(raw));if(q.length>1500)q.shift()});
  return {ws,send:m=>ws.send(JSON.stringify(m)),wait:async(pred,ms=8000)=>{const end=Date.now()+ms;while(Date.now()<end){const i=q.findIndex(pred);if(i>=0)return q.splice(i,1)[0];await sleep(15)}throw Error('WS message timeout: '+JSON.stringify(q.slice(-1)).slice(0,300))}};
 }
 try{
  for(let n=0;n<80;n++){try{if((await fetch(base+'/health')).ok)break;}catch{}await sleep(80);}
  const a=open(),b=open();const ah=await a.wait(m=>m.type==='hello');await b.wait(m=>m.type==='hello');
  a.send({type:'create',room:'Reconnect regression',name:'Azul',size:1,fill:false,public:false,wins:3});
  const aj=await a.wait(m=>m.type==='joined'),room=await a.wait(m=>m.type==='lobby');
  assert.equal(aj.id,ah.id);assert.match(aj.resumeTicket,/^[A-Za-z0-9_-]{43}$/);
  b.send({type:'join',code:room.code,name:'Vermelho'});
  const bj=await b.wait(m=>m.type==='joined');const both=await a.wait(m=>m.type==='lobby'&&m.members.length===2);
  assert.ok(!JSON.stringify(both).includes(bj.resumeTicket));assert.notEqual(aj.resumeTicket,bj.resumeTicket);
  a.send({type:'ready'});b.send({type:'ready'});
  await a.wait(m=>m.type==='lobby'&&m.members.every(p=>p.ready));
  b.ws.terminate();
  const detached=await a.wait(m=>m.type==='lobby'&&m.members.some(p=>p.id===bj.id&&p.connected===false));
  assert.equal(detached.members.find(p=>p.id===bj.id).ready,false);
  a.send({type:'start'});assert.match((await a.wait(m=>m.type==='error')).message,/prontos/);
  const c=open();await c.wait(m=>m.type==='hello');c.send({type:'resume',ticket:'a'.repeat(43)});
  await c.wait(m=>m.type==='resume_failed');
  c.send({type:'resume',ticket:bj.resumeTicket});assert.equal((await c.wait(m=>m.type==='resumed')).id,bj.id);
  const restored=await c.wait(m=>m.type==='lobby'&&m.members.every(p=>p.connected));
  assert.equal(restored.host,aj.id);assert.equal(restored.members.length,2);
  c.send({type:'ready'});await a.wait(m=>m.type==='lobby'&&m.members.every(p=>p.ready&&p.connected));
  a.send({type:'start'});await c.wait(m=>m.type==='state'&&m.phase==='buy');
  c.send({type:'buy',id:'smg'});
  const bought=await c.wait(m=>m.type==='state'&&m.players.find(p=>p.id===bj.id)?.slots[0]?.id==='smg');
  const before=bought.players.find(p=>p.id===bj.id);
  c.ws.terminate();
  await a.wait(m=>m.type==='lobby'&&m.members.some(p=>p.id===bj.id&&p.connected===false));
  const d=open();await d.wait(m=>m.type==='hello');d.send({type:'resume',ticket:bj.resumeTicket});
  assert.equal((await d.wait(m=>m.type==='resumed')).id,bj.id);
  const after=await d.wait(m=>m.type==='state'&&m.round===bought.round);
  assert.equal(after.players.length,2);assert.deepEqual(after.players.find(p=>p.id===bj.id),before);
  // A validated handover also works if the old connection has not detected the outage.
  const e=open();await e.wait(m=>m.type==='hello');e.send({type:'resume',ticket:bj.resumeTicket});
  assert.equal((await e.wait(m=>m.type==='resumed')).id,bj.id);
  await e.wait(m=>m.type==='state');await a.wait(m=>m.type==='lobby'&&m.members.every(p=>p.connected));
  // A live match keeps running while the connection is interrupted, without stale input.
  await e.wait(m=>m.type==='state'&&m.phase==='play',20000);
  for(let i=0;i<5;i++){e.send({type:'input',f:1,s:0,yaw:Math.PI,pitch:0});await sleep(50);}
  e.ws.terminate();
  await a.wait(m=>m.type==='lobby'&&m.members.some(p=>p.id===bj.id&&p.connected===false));
  const goneAt=Date.now();
  const stopped=await a.wait(m=>m.type==='state'&&m.serverTime>goneAt+350&&m.players.find(p=>p.id===bj.id)?.movement==='idle');
  const g=open();await g.wait(m=>m.type==='hello');g.send({type:'resume',ticket:bj.resumeTicket});
  assert.equal((await g.wait(m=>m.type==='resumed')).id,bj.id);
  const live=await g.wait(m=>m.type==='state'&&m.phase==='play');
  const stoppedPlayer=stopped.players.find(p=>p.id===bj.id),livePlayer=live.players.find(p=>p.id===bj.id);
  assert.equal(livePlayer.hp,stoppedPlayer.hp);assert.ok(Math.hypot(livePlayer.x-stoppedPlayer.x,livePlayer.z-stoppedPlayer.z)<.1);
  g.send({type:'leave'});await g.wait(m=>m.type==='left');
  g.send({type:'resume',ticket:bj.resumeTicket});await g.wait(m=>m.type==='resume_failed');
  // Last disconnected member's room stays briefly, then is removed and its ticket expires.
  a.ws.terminate();await sleep(2700);
  const f=open();await f.wait(m=>m.type==='hello');f.send({type:'resume',ticket:aj.resumeTicket});await f.wait(m=>m.type==='resume_failed');
  const health=await (await fetch(base+'/health')).json();assert.equal(health.rooms,0);
 }finally{for(const ws of sockets)ws.terminate();proc.kill();}
});
