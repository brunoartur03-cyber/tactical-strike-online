// Local, unranked progression. Never used to determine combat stats or online ranking.
const MAX=1000000000;
const count=(v,max=MAX)=>Math.min(max,Math.max(0,Number.isFinite(v)?Math.floor(v):0));
const cleanName=v=>typeof v==='string'?v.trim().replace(/[\x00-\x1f\x7f]/g,'').slice(0,24)||'Operador':'Operador';
const dateKey=now=>new Date(now).toISOString().slice(0,10);
const modeIds=['competitive','tdm','ffa','gun','domination','hardpoint','ctf','search'];
export const ranks=['Recruta','Soldado','Operador','Especialista','Veterano','Elite','Lendário'];
export const badges=[{id:'first',name:'Primeira missão',check:p=>p.matches>=1},{id:'ten',name:'Experiente',check:p=>p.matches>=10},{id:'wins',name:'Vitorioso',check:p=>p.wins>=5},{id:'kills',name:'Precisão em combate',check:p=>p.kills>=100},{id:'versatile',name:'Versátil',check:p=>Object.keys(p.modes).length>=5}];
export function levelFor(xp){const level=1+Math.floor(count(xp)/500);return {level,rank:ranks[Math.min(ranks.length-1,Math.floor((level-1)/5))],progress:count(xp)%500,next:500};}
export function newProfile(){return {version:1,name:'Operador',xp:0,matches:0,wins:0,draws:0,kills:0,deaths:0,assists:0,modes:{},history:[],recentIds:[],daily:{day:'',matches:0,wins:0,kills:0,claimed:[]}};}
export function normalizeProfile(raw){
 const p=newProfile();if(!raw||typeof raw!=='object')return p;p.name=cleanName(raw.name);
 for(const k of ['xp','matches','wins','draws','kills','deaths','assists'])p[k]=count(raw[k]);p.wins=Math.min(p.wins,p.matches);p.draws=Math.min(p.draws,p.matches-p.wins);
 for(const m of modeIds)if(count(raw.modes?.[m]))p.modes[m]=count(raw.modes[m]);
 p.history=Array.isArray(raw.history)?raw.history.slice(0,20).filter(h=>h&&modeIds.includes(h.mode)&&['win','loss','draw'].includes(h.outcome)).map(h=>({mode:h.mode,outcome:h.outcome,online:!!h.online,kills:count(h.kills,1000),deaths:count(h.deaths,1000),assists:count(h.assists,1000),xp:count(h.xp,5000),at:typeof h.at==='string'?h.at.slice(0,30):''})):[];
 p.recentIds=Array.isArray(raw.recentIds)?raw.recentIds.filter(x=>typeof x==='string'&&x.length<=100).slice(0,100):[];
 if(raw.daily&&/^\d{4}-\d{2}-\d{2}$/.test(raw.daily.day)){p.daily={day:raw.daily.day,matches:count(raw.daily.matches),wins:count(raw.daily.wins),kills:count(raw.daily.kills),claimed:Array.isArray(raw.daily.claimed)?raw.daily.claimed.filter(x=>['play','victory','elims'].includes(x)):[]};}return p;
}
export function dailyFor(p,now=Date.now()){const day=dateKey(now);return p.daily.day===day?{...p.daily,claimed:[...p.daily.claimed]}:{day,matches:0,wins:0,kills:0,claimed:[]};}
export const missions=[{id:'play',name:'Conclua 3 partidas',key:'matches',goal:3,xp:100},{id:'victory',name:'Vença 2 partidas',key:'wins',goal:2,xp:100},{id:'elims',name:'Some 15 eliminações',key:'kills',goal:15,xp:150}];
export function awardMatch(raw,m,now=Date.now()){
 const p=normalizeProfile(raw);if(!m||typeof m.id!=='string'||!m.id||m.id.length>100||p.recentIds.includes(m.id)||!modeIds.includes(m.mode)||!['win','loss','draw'].includes(m.outcome))return {profile:p,earned:0,applied:false};
 const kills=count(m.kills,1000),deaths=count(m.deaths,1000),assists=count(m.assists,1000);let earned=50+Math.min(200,kills*8)+Math.min(100,assists*4)+(m.outcome==='win'?80:m.outcome==='draw'?25:0);
 p.matches++;p.wins+=Number(m.outcome==='win');p.draws+=Number(m.outcome==='draw');p.kills+=kills;p.deaths+=deaths;p.assists+=assists;p.modes[m.mode]=(p.modes[m.mode]||0)+1;
 p.daily=dailyFor(p,now);p.daily.matches++;p.daily.wins+=Number(m.outcome==='win');p.daily.kills+=kills;
 for(const q of missions)if(p.daily[q.key]>=q.goal&&!p.daily.claimed.includes(q.id)){p.daily.claimed.push(q.id);earned+=q.xp;}
 p.xp=count(p.xp+earned);p.recentIds=[m.id,...p.recentIds].slice(0,100);p.history=[{mode:m.mode,outcome:m.outcome,online:!!m.online,kills,deaths,assists,xp:earned,at:new Date(now).toISOString()},...p.history].slice(0,20);return {profile:p,earned,applied:true};
}
export function outcomeFor(mode,result,wins,team,id){if(mode==='ffa'||mode==='gun')return result?.winner==null?'draw':result.winner===id?'win':'loss';if(result&&Object.hasOwn(result,'team'))return result.team==null?'draw':result.team===team?'win':'loss';return wins[0]===wins[1]?'draw':(wins[0]>wins[1]?0:1)===team?'win':'loss';}
