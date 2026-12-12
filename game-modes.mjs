import {spawnPoint,spawnLayouts,walkFree} from './dynamic-map.mjs';
export const gameModes=Object.freeze({
 competitive:{name:'Eliminação competitiva',seconds:120,target:7,teams:true,respawn:false},
 tdm:{name:'Mata-mata em equipe',seconds:300,target:25,teams:true,respawn:true},
 ffa:{name:'Todos contra todos',seconds:300,target:15,teams:false,respawn:true},
 gun:{name:'Jogo de armas',seconds:300,target:10,teams:false,respawn:true}
});
export const modeId=v=>typeof v==='string'&&Object.hasOwn(gameModes,v)?v:'competitive';
export const gunSequence=Object.freeze(['pistol','pistol2','smg','shotgun','rifle','ak','scar','vss','heavy','sniper']);
export const gunAt=k=>gunSequence[Math.min(gunSequence.length-1,Math.max(0,Math.floor(k)||0))];
export const individual=mode=>!gameModes[modeId(mode)].teams;
export const continuous=mode=>gameModes[modeId(mode)].respawn;
export const hostile=(mode,a,b)=>a.id!==b.id&&(individual(mode)||a.team!==b.team);
export function teamScores(players){return [0,1].map(t=>players.filter(p=>p.team===t).reduce((sum,p)=>sum+(p.kills||0),0));}
export function resultFor(mode,players,seconds){
 const rule=gameModes[modeId(mode)];if(!rule.respawn)return null;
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
