// Local, unranked progression. Never used to determine combat stats or online ranking.
const MAX=1000000000;
const count=(v,max=MAX)=>Math.min(max,Math.max(0,Number.isFinite(v)?Math.floor(v):0));
const cleanName=v=>typeof v==='string'?v.trim().replace(/[\x00-\x1f\x7f]/g,'').slice(0,24)||'Operador':'Operador';
const dateKey=now=>new Date(now).toISOString().slice(0,10);
const modeIds=['competitive','tdm','ffa','gun','domination','hardpoint','ctf','search'];
export const ranks=['Recruta','Soldado','Operador','Especialista','Veterano','Elite','Lendário'];
export const badges=[{id:'first',name:'Primeira missão',check:p=>p.matches>=1},{id:'ten',name:'Experiente',check:p=>p.matches>=10},{id:'wins',name:'Vitorioso',check:p=>p.wins>=5},{id:'kills',name:'Precisão em combate',check:p=>p.kills>=100},{id:'versatile',name:'Versátil',check:p=>Object.keys(p.modes).length>=5}];
const MAX_XP=1000000000000;
export function xpForNext(level){return Math.min(5000,500+50*(Math.max(1,Math.floor(level)||1)-1));}
export function xpForLevel(level){const n=Math.max(0,Math.floor(level)-1),a=Math.min(n,90);return a*500+25*a*(a-1)+Math.max(0,n-a)*5000;}
export function levelFor(xp){xp=count(xp,MAX_XP);let lo=1,hi=2+Math.floor(xp/500);while(lo<hi){const mid=Math.ceil((lo+hi)/2);if(xpForLevel(mid)<=xp)lo=mid;else hi=mid-1;}const level=lo;return {level,rank:ranks[Math.min(ranks.length-1,Math.floor((level-1)/5))],progress:xp-xpForLevel(level),next:xpForNext(level)};}
export const cosmetics=Object.freeze([
{id:'default',kind:'frame',name:'Padrão',color:'#38515f',level:1,price:0},
{id:'bronze',kind:'frame',name:'Bronze',color:'#bf8b58',level:2,price:100},
{id:'ocean',kind:'frame',name:'Oceano',color:'#4cc3ef',level:5,price:250},
{id:'emerald',kind:'frame',name:'Esmeralda',color:'#42dc9e',level:10,price:400},
{id:'gold',kind:'frame',name:'Ouro',color:'#e6bb58',level:20,price:700},
{id:'legend',kind:'frame',name:'Lendário',color:'#c69aff',level:31,price:1200},
{id:'rookie',kind:'title',name:'Recruta em ação',level:1,price:0},
{id:'explorer',kind:'title',name:'Explorador',badge:'first',level:1,price:0},
{id:'victor',kind:'title',name:'Vitorioso',badge:'wins',level:1,price:0},
{id:'veteran',kind:'title',name:'Veterano de campo',badge:'ten',level:1,price:0},
{id:'versatile',kind:'title',name:'Multimissão',badge:'versatile',level:1,price:0},
{id:'marksman',kind:'title',name:'Centurião',badge:'kills',level:1,price:0},
{id:'none',kind:'charm',name:'Sem pingente',level:1,price:0},
{id:'tag',kind:'charm',name:'Identificação bronze',color:'#bd8553',level:3,price:150},
{id:'aqua',kind:'charm',name:'Cristal azul',color:'#56d8ef',level:8,price:350},
{id:'sun',kind:'charm',name:'Insígnia dourada',color:'#f2ca62',level:15,price:600},
{id:'violet',kind:'charm',name:'Cristal lendário',color:'#b78bff',level:30,price:1000},
{id:'skin-default',kind:'skin',name:'Original',level:1,price:0,rarity:'Padrão'},
{id:'skin-steel',kind:'skin',name:'Aço polar',color:'#9fb8c8',level:2,price:120,rarity:'Comum'},
{id:'skin-forest',kind:'skin',name:'Floresta',color:'#547e61',level:4,price:220,rarity:'Comum'},
{id:'skin-ocean',kind:'skin',name:'Oceano profundo',color:'#287cbf',level:7,price:400,rarity:'Rara'},
{id:'skin-ember',kind:'skin',name:'Brasa',color:'#c35838',level:12,price:650,rarity:'Épica'},
{id:'skin-nebula',kind:'skin',name:'Nebulosa',color:'#9156d5',level:20,price:950,rarity:'Épica'},
{id:'skin-aurora',kind:'skin',name:'Aurora dourada',color:'#dfb45b',level:30,price:1500,rarity:'Lendária'},
...modeIds.map((mode,i)=>({id:'master-'+mode,kind:'title',name:['Mestre de rodadas','Mestre de equipes','Competidor solo','Mestre do arsenal','Dominador','Guardião de pontos','Porta-bandeira','Especialista de objetivos'][i],level:1,price:0,mastery:mode}))
]);
const defaultEquip={frame:'default',title:'rookie',charm:'none',skin:'skin-default'};
export function eligible(p,c){return !!c&&levelFor(p.xp).level>=c.level&&(!c.badge||badges.find(b=>b.id===c.badge)?.check(p))&&(!c.mastery||masteryFor(p,c.mastery).tier>=3);}
export function redeemCosmetic(raw,id){const p=normalizeProfile(raw),c=cosmetics.find(c=>c.id===id);if(!eligible(p,c))return {profile:p,ok:false,reason:'Requisito não atingido'};if(!p.owned.includes(id)){if(p.tokens<c.price)return {profile:p,ok:false,reason:'Fichas insuficientes'};p.tokens-=c.price;p.owned.push(id);}p.equipped[c.kind]=id;return {profile:p,ok:true};}

export function newProfile(){return {version:3,name:'Operador',xp:0,tokens:0,owned:Object.values(defaultEquip),equipped:{...defaultEquip},matches:0,wins:0,draws:0,kills:0,deaths:0,assists:0,modes:{},modeWins:{},masteryClaimed:[],weekly:{week:'',matches:0,wins:0,kills:0,modes:[],claimed:[]},history:[],recentIds:[],daily:{day:'',matches:0,wins:0,kills:0,claimed:[]}};}
export function normalizeProfile(raw){
 const p=newProfile();if(!raw||typeof raw!=='object')return p;p.name=cleanName(raw.name);
 for(const k of ['matches','wins','draws','kills','deaths','assists'])p[k]=count(raw[k]);if(raw.version===2||raw.version===3){p.xp=count(raw.xp,MAX_XP);p.tokens=count(raw.tokens);}else{const old=count(raw.xp),l=1+Math.floor(old/500);p.xp=xpForLevel(l)+Math.floor((old%500)/500*xpForNext(l));p.tokens=count((l-1)*100);}p.wins=Math.min(p.wins,p.matches);p.draws=Math.min(p.draws,p.matches-p.wins);
 for(const m of modeIds)if(count(raw.modes?.[m]))p.modes[m]=count(raw.modes[m]);
 p.history=Array.isArray(raw.history)?raw.history.slice(0,20).filter(h=>h&&modeIds.includes(h.mode)&&['win','loss','draw'].includes(h.outcome)).map(h=>({mode:h.mode,outcome:h.outcome,online:!!h.online,kills:count(h.kills,1000),deaths:count(h.deaths,1000),assists:count(h.assists,1000),xp:count(h.xp,5000),at:typeof h.at==='string'?h.at.slice(0,30):''})):[];
 p.recentIds=Array.isArray(raw.recentIds)?raw.recentIds.filter(x=>typeof x==='string'&&x.length<=100).slice(0,100):[];
 if(raw.daily&&/^\d{4}-\d{2}-\d{2}$/.test(raw.daily.day)){p.daily={day:raw.daily.day,matches:count(raw.daily.matches),wins:count(raw.daily.wins),kills:count(raw.daily.kills),claimed:Array.isArray(raw.daily.claimed)?raw.daily.claimed.filter(x=>['play','victory','elims'].includes(x)):[]};}
 for(const m of modeIds)if(count(raw.modeWins?.[m]))p.modeWins[m]=Math.min(p.modes[m]||0,count(raw.modeWins[m]));
 p.masteryClaimed=Array.isArray(raw.masteryClaimed)?[...new Set(raw.masteryClaimed.filter(x=>typeof x==='string'&&modeIds.some(m=>[1,2,3].some(t=>x===m+'-'+t))))]:[];
 if(raw.weekly&&/^\d{4}-\d{2}-\d{2}$/.test(raw.weekly.week)){p.weekly={week:raw.weekly.week,matches:count(raw.weekly.matches),wins:count(raw.weekly.wins),kills:count(raw.weekly.kills),modes:Array.isArray(raw.weekly.modes)?[...new Set(raw.weekly.modes.filter(m=>modeIds.includes(m)))]:[],claimed:Array.isArray(raw.weekly.claimed)?[...new Set(raw.weekly.claimed.filter(x=>weeklyMissions.some(q=>q.id===x)))]:[]};}
 const owned=Array.isArray(raw.owned)?raw.owned:[];for(const c of cosmetics)if(eligible(p,c)&&(c.price===0||owned.includes(c.id))&&!p.owned.includes(c.id))p.owned.push(c.id);for(const kind of Object.keys(defaultEquip)){const c=cosmetics.find(c=>c.id===raw.equipped?.[kind]&&c.kind===kind);if(c&&p.owned.includes(c.id))p.equipped[kind]=c.id;}return p;
}
export function dailyFor(p,now=Date.now()){const day=dateKey(now);return p.daily.day===day?{...p.daily,claimed:[...p.daily.claimed]}:{day,matches:0,wins:0,kills:0,claimed:[]};}
export const missions=[{id:'play',name:'Conclua 3 partidas',key:'matches',goal:3,xp:100},{id:'victory',name:'Vença 2 partidas',key:'wins',goal:2,xp:100},{id:'elims',name:'Some 15 eliminações',key:'kills',goal:15,xp:150}];
export function weekKey(now=Date.now()){const d=new Date(now);d.setUTCHours(0,0,0,0);d.setUTCDate(d.getUTCDate()-(d.getUTCDay()+6)%7);return dateKey(d.getTime());}
export function weeklyFor(p,now=Date.now()){const week=weekKey(now);return p.weekly?.week===week?{...p.weekly,modes:[...p.weekly.modes],claimed:[...p.weekly.claimed]}:{week,matches:0,wins:0,kills:0,modes:[],claimed:[]};}
export const weeklyMissions=[{id:'weekly-play',name:'Conclua 12 partidas',key:'matches',goal:12,xp:500,tokens:150},{id:'weekly-win',name:'Vença 5 partidas',key:'wins',goal:5,xp:400,tokens:150},{id:'weekly-kills',name:'Some 75 eliminações',key:'kills',goal:75,xp:600,tokens:200},{id:'weekly-variety',name:'Jogue 4 modos diferentes',key:'modes',goal:4,xp:350,tokens:100}];
export function missionValue(w,q){return q.key==='modes'?w.modes.length:w[q.key]||0;}
export const masteryGoals=[5,15,30];
export function masteryFor(p,mode){const matches=p.modes[mode]||0,tier=masteryGoals.filter(n=>matches>=n).length;return {matches,tier,next:masteryGoals[tier]??30,wins:p.modeWins?.[mode]||0};}
export function awardMatch(raw,m,now=Date.now()){
 const p=normalizeProfile(raw);if(!m||typeof m.id!=='string'||!m.id||m.id.length>100||p.recentIds.includes(m.id)||!modeIds.includes(m.mode)||!['win','loss','draw'].includes(m.outcome))return {profile:p,earned:0,applied:false};
 const kills=count(m.kills,1000),deaths=count(m.deaths,1000),assists=count(m.assists,1000);let earned=50+Math.min(200,kills*8)+Math.min(100,assists*4)+(m.outcome==='win'?80:m.outcome==='draw'?25:0);
 p.matches++;p.wins+=Number(m.outcome==='win');p.draws+=Number(m.outcome==='draw');p.kills+=kills;p.deaths+=deaths;p.assists+=assists;p.modes[m.mode]=(p.modes[m.mode]||0)+1;if(m.outcome==='win')p.modeWins[m.mode]=(p.modeWins[m.mode]||0)+1;
 const oldLevel=levelFor(p.xp).level;let tokens=20+(m.outcome==='win'?15:0);p.daily=dailyFor(p,now);p.daily.matches++;p.daily.wins+=Number(m.outcome==='win');p.daily.kills+=kills;
 for(const q of missions)if(p.daily[q.key]>=q.goal&&!p.daily.claimed.includes(q.id)){p.daily.claimed.push(q.id);earned+=q.xp;tokens+=50;}
 p.weekly=weeklyFor(p,now);p.weekly.matches++;p.weekly.wins+=Number(m.outcome==='win');p.weekly.kills+=kills;if(!p.weekly.modes.includes(m.mode))p.weekly.modes.push(m.mode);
 for(const q of weeklyMissions)if(missionValue(p.weekly,q)>=q.goal&&!p.weekly.claimed.includes(q.id)){p.weekly.claimed.push(q.id);earned+=q.xp;tokens+=q.tokens;}
 for(let i=0;i<masteryGoals.length;i++){const id=m.mode+'-'+(i+1);if(p.modes[m.mode]>=masteryGoals[i]&&!p.masteryClaimed.includes(id)){p.masteryClaimed.push(id);earned+=[150,350,750][i];tokens+=[75,150,300][i];}}
 p.xp=count(p.xp+earned,MAX_XP);const newLevel=levelFor(p.xp).level;tokens+=(newLevel-oldLevel)*100;p.tokens=count(p.tokens+tokens);p.recentIds=[m.id,...p.recentIds].slice(0,100);p.history=[{mode:m.mode,outcome:m.outcome,online:!!m.online,kills,deaths,assists,xp:earned,at:new Date(now).toISOString()},...p.history].slice(0,20);return {profile:normalizeProfile(p),earned,tokens,levels:newLevel-oldLevel,applied:true};
}
export function outcomeFor(mode,result,wins,team,id){if(mode==='ffa'||mode==='gun')return result?.winner==null?'draw':result.winner===id?'win':'loss';if(result&&Object.hasOwn(result,'team'))return result.team==null?'draw':result.team===team?'win':'loss';return wins[0]===wins[1]?'draw':(wins[0]>wins[1]?0:1)===team?'win':'loss';}
