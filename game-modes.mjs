import {spawnPoint,spawnLayouts,walkFree,groundHeight,findPath} from './dynamic-map.mjs';
export const gameModes=Object.freeze({
 competitive:{name:'Eliminação competitiva',seconds:120,target:7,teams:true,respawn:false},
 tdm:{name:'Mata-mata em equipe',seconds:300,target:25,teams:true,respawn:true},
 ffa:{name:'Todos contra todos',seconds:300,target:15,teams:false,respawn:true},
 gun:{name:'Jogo de armas',seconds:300,target:18,teams:false,respawn:true},
 domination:{name:'Dominação',seconds:300,target:150,teams:true,respawn:true},
 hardpoint:{name:'Ponto estratégico',seconds:300,target:100,teams:true,respawn:true},
 ctf:{name:'Captura de bandeira',seconds:300,target:3,teams:true,respawn:true},
 search:{name:'Buscar e destruir',seconds:120,target:7,teams:true,respawn:false}
});
export const modeId=v=>typeof v==='string'&&Object.hasOwn(gameModes,v)?v:'competitive';
export const gunSequence=Object.freeze(['pistol','lumen','pistol2','atlas','raptor','smg','lynx','shotgun','breach','orion','rifle','ak','scar','vss','bastion','falcon','heavy','sniper']);
export const gunAt=k=>gunSequence[Math.min(gunSequence.length-1,Math.max(0,Math.floor(k)||0))];
export const individual=mode=>!gameModes[modeId(mode)].teams;
export const continuous=mode=>gameModes[modeId(mode)].respawn;
export const hostile=(mode,a,b)=>a.id!==b.id&&(individual(mode)||a.team!==b.team);
export function teamScores(players){return [0,1].map(t=>players.filter(p=>p.team===t).reduce((sum,p)=>sum+(p.kills||0),0));}
export function resultFor(mode,players,seconds){
 const rule=gameModes[modeId(mode)];if(!rule.respawn||objectiveMode(mode))return null;
 if(rule.teams){const scores=teamScores(players);if(Math.max(...scores)<rule.target&&seconds>0)return null;return {team:scores[0]===scores[1]?null:scores[0]>scores[1]?0:1,scores};}
 const ranked=[...players].sort((a,b)=>(b.kills||0)-(a.kills||0));
 if(!ranked.length||((ranked[0].kills||0)<rule.target&&seconds>0))return null;
 const tied=ranked.length>1&&(ranked[0].kills||0)===(ranked[1].kills||0);
 return {winner:tied?null:ranked[0].id,name:tied?'Empate':ranked[0].name,scores:[ranked[0].kills||0,ranked[1]?.kills||0]};
}
export function respawnPoint(map,mode,team,actors,self,random=Math.random,opened={}){
 const options=[];for(let l=0;l<spawnLayouts.length;l++)for(let i=0;i<5;i++){const p=spawnPoint(map,l,team,i);if(!walkFree(map,p.x,p.z,.34,opened))continue;
 const live=actors.filter(a=>a.id!==self.id&&a.hp>0),near=live.reduce((d,a)=>Math.min(d,Math.hypot(p.x-a.x,p.z-a.z)),Infinity);
 if(near<1.5)continue;const enemies=live.filter(a=>hostile(mode,self,a)),distance=enemies.reduce((d,a)=>Math.min(d,Math.hypot(p.x-a.x,p.z-a.z)),90);
 options.push({p,value:distance+random()*4});}
 options.sort((a,b)=>b.value-a.value);return options[0]?.p||spawnPoint(map,0,team,0);
}

export const objectiveMode=m=>['domination','hardpoint','ctf','search'].includes(m);
export const modeDescription=m=>({domination:'Capture A, B e C. Cada região controlada gera pontos.',hardpoint:'Controle uma região que muda a cada 30 segundos.',ctf:'Capture a bandeira rival e retorne à sua base com a sua bandeira em casa.',search:'Ative ou desative o dispositivo virtual permanecendo na área indicada. Equipes alternam funções a cada rodada.'}[m]||'');
const objCandidates=[[18,10],[58,10],[10,34],[66,34],[18,58],[58,58],[30,34],[46,42],[38,26],[38,46],[22,34],[54,34]];
export function createObjective(map,mode,round=1,layout=0){
 if(!objectiveMode(mode))return null;
 const points=objCandidates.filter(([x,z])=>walkFree(map,x,z)&&groundHeight(map,x,z)<.05).map(([x,z])=>({x,z}));
 const nearest=(x,z)=>[...points].sort((a,b)=>Math.hypot(a.x-x,a.z-z)-Math.hypot(b.x-x,b.z-z))[0];
 const zone=(p,id)=>({...p,id,owner:-1,progress:0,capturing:-1,contested:false});
 const zones=[zone(nearest(10,34),'A'),zone(nearest(38,34),'B'),zone(nearest(66,34),'C')];
 const bases=[0,1].map(t=>{const p=spawnPoint(map,layout,t,0);return {x:p.x,z:p.z,id:t?'VERMELHA':'AZUL',carrier:null};});
 return {mode,scores:[0,0],zones,points,active:0,elapsed:0,clock:0,bases,attacker:(round-1)%2,site:zone(nearest(38,34),'OBJ'),stage:'idle',progress:0,remaining:0,winner:null,done:false};
}
const objNear=(a,b,r=3.2)=>a&&b&&Math.hypot(a.x-b.x,a.z-b.z)<=r;
const objInside=(map,a,b,r=3.2)=>objNear(a,b,r)&&Math.abs((a.feet??(groundHeight(map,a.x,a.z)+(a.jumpY||0)))-groundHeight(map,b.x,b.z))<1.2;
function occupants(map,actors,z){return [0,1].map(t=>actors.some(a=>a.team===t&&a.hp>0&&objInside(map,a,z)));}
function zoneTick(map,z,actors,dt,capture){
 const [a,b]=occupants(map,actors,z);z.contested=a&&b;const team=a===b?-1:a?0:1;
 if(team<0||team===z.owner){z.progress=Math.max(0,z.progress-dt);if(!z.progress)z.capturing=-1;return;}
 if(z.capturing!==team){z.capturing=team;z.progress=0;}
 z.progress+=dt;if(z.progress>=capture){z.owner=team;z.capturing=-1;z.progress=0;}
}
export function tickObjective(map,o,actors,dt,seconds){
 if(!o||o.done)return null;dt=Math.max(0,Math.min(.25,dt));o.elapsed+=dt;const alive=actors.filter(a=>a.hp>0);
 if(o.mode==='domination'){
  for(const z of o.zones)zoneTick(map,z,alive,dt,2);
  o.clock+=dt;while(o.clock>=1){o.clock--;for(const z of o.zones)if(z.owner>=0&&!z.contested)o.scores[z.owner]++;}
 }else if(o.mode==='hardpoint'){
  const next=Math.floor(o.elapsed/30)%o.zones.length;if(next!==o.active){o.active=next;o.clock=0;}
  const z=o.zones[o.active];const [a,b]=occupants(map,alive,z);z.contested=a&&b;z.owner=a===b?-1:a?0:1;
  if(z.owner<0||o.scoringTeam!==z.owner)o.clock=0;o.scoringTeam=z.owner;if(z.owner>=0){o.clock+=dt;while(o.clock>=1){o.clock--;o.scores[z.owner]++;}}
 }else if(o.mode==='ctf'){
  for(let t=0;t<2;t++){const flag=o.bases[t];if(flag.carrier&&!alive.some(a=>a.id===flag.carrier))flag.carrier=null;if(!flag.carrier){const a=alive.find(a=>a.team!==t&&objInside(map,a,flag,2));if(a)flag.carrier=a.id;}}
  for(let t=0;t<2;t++){const enemy=o.bases[1-t],own=o.bases[t],a=alive.find(a=>a.id===enemy.carrier);if(a&&a.team===t&&!own.carrier&&objInside(map,a,own,2)){o.scores[t]++;enemy.carrier=null;}}
 }else if(o.mode==='search'){
  const [a,b]=occupants(map,alive,o.site),presence=[a,b],attack=o.attacker,defend=1-attack;
  if(o.stage==='idle'){o.progress=presence[attack]&&!presence[defend]?o.progress+dt:0;if(o.progress>=3){o.stage='active';o.progress=0;o.remaining=25;}}
  else{o.remaining=Math.max(0,o.remaining-dt);o.progress=presence[defend]&&!presence[attack]?o.progress+dt:0;if(o.progress>=5){o.done=true;o.winner=defend;}else if(o.remaining<=0){o.done=true;o.winner=attack;}}
  if(!o.done){if(o.stage==='idle'&&(!alive.some(a=>a.team===attack)||seconds<=0)){o.done=true;o.winner=defend;}else if(!alive.some(a=>a.team===defend)){o.done=true;o.winner=attack;}}
  return o.done?{team:o.winner,scores:[0,0]}:null;
 }
 if(Math.max(...o.scores)>=gameModes[o.mode].target||seconds<=0){o.done=true;o.winner=o.scores[0]===o.scores[1]?null:o.scores[0]>o.scores[1]?0:1;return {team:o.winner,scores:[...o.scores]};}return null;
}
export function objectiveGoal(o,actor,index=0){
 if(!o||o.done)return null;
 if(o.mode==='search')return o.site;
 if(o.mode==='hardpoint')return o.zones[o.active];
 if(o.mode==='domination'){const targets=o.zones.filter(z=>z.owner!==actor.team||z.contested);return (targets.length?targets:o.zones)[index%(targets.length||o.zones.length)];}
 if(o.mode==='ctf')return o.bases[1-actor.team].carrier===actor.id?o.bases[actor.team]:o.bases[1-actor.team];
 return null;
}
export function objectiveMotion(map,o,actor,brain,decision,now,index=0){
 const g=objectiveGoal(o,actor,index),carrying=o?.mode==='ctf'&&o.bases[1-actor.team].carrier===actor.id;if(!g||(decision.seen&&!carrying))return decision;
 if(objNear(actor,g,o.mode==='ctf'?1.2:2)){return {...decision,vx:0,vz:0};}
 const key=g.x+','+g.z;if(brain.objKey!==key||now>=(brain.objNext||0)||!brain.objPath?.length){brain.objKey=key;brain.objNext=now+900;brain.objPath=findPath(map,actor,g);}
 while(brain.objPath?.length&&Math.hypot(brain.objPath[0][0]-actor.x,brain.objPath[0][1]-actor.z)<.65)brain.objPath.shift();
 const q=brain.objPath?.length?{x:brain.objPath[0][0],z:brain.objPath[0][1]}:g,dx=q.x-actor.x,dz=q.z-actor.z,n=Math.hypot(dx,dz);if(n<.05)return decision;
 return {...decision,vx:dx/n*decision.profile.run,vz:dz/n*decision.profile.run,yaw:Math.atan2(-dx,-dz)};
}
export function objectiveMarkers(o,actors=[]){
 if(!o)return [];if(o.mode==='domination')return o.zones;if(o.mode==='hardpoint')return [o.zones[o.active]];if(o.mode==='search')return [o.site];
 return o.bases.map((b,t)=>{const a=actors.find(a=>a.id===b.carrier&&a.hp>0);return {...b,x:a?.x??b.x,z:a?.z??b.z,owner:t};});
}
