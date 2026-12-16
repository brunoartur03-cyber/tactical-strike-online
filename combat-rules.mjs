// Fictional game balance, shared by browser and multiplayer.
export const arsenal=Object.freeze([
{id:'pistol',fireMode:'semi',name:'Viper P9',kind:'Pistola',price:0,mag:12,reserve:60,damage:29,interval:235,reload:1050,recoil:.013,range:52,length:.32,color:0x49565d},
{id:'smg',fireMode:'auto',name:'Vector S',kind:'Submetralhadora',price:650,mag:30,reserve:120,damage:25,interval:85,reload:1350,recoil:.006,range:48,length:.5,color:0x395b62},
{id:'rifle',fireMode:'auto',name:'Sentinel R',kind:'Rifle',price:1350,mag:30,reserve:120,damage:38,interval:130,reload:1550,recoil:.010,range:85,length:.77,color:0x3d4d43},
{id:'heavy',fireMode:'bolt',name:'Titan H',kind:'Rifle pesado',price:2200,mag:8,reserve:32,damage:82,interval:1050,reload:1850,recoil:.018,range:90,length:.92,color:0x62605a}
,
{id:'pistol2',fireMode:'semi',name:'M1911',kind:'Pistola',price:450,mag:8,reserve:40,damage:43,interval:310,reload:1250,recoil:.016,range:48,length:.36,color:0x555555},
{id:'ak',fireMode:'auto',name:'AK-47',kind:'Rifle',price:1550,mag:30,reserve:120,damage:43,interval:120,reload:1650,recoil:.015,range:85,length:.82,color:0x665544},
{id:'scar',fireMode:'auto',name:'SCAR-L',kind:'Rifle',price:1750,mag:30,reserve:120,damage:40,interval:105,reload:1600,recoil:.009,range:82,length:.78,color:0x89765b},
{id:'shotgun',fireMode:'pump',name:'M870',kind:'Escopeta',price:950,mag:6,reserve:30,damage:82,interval:780,reload:1900,recoil:.025,range:22,length:.85,color:0x474747},
{id:'sniper',fireMode:'bolt',name:'M24',kind:'Precisão',price:2550,mag:5,reserve:25,damage:94,interval:1150,reload:2000,recoil:.025,range:110,length:1.05,color:0x4f5b49},
{id:'vss',fireMode:'auto',name:'VSS',kind:'Rifle compacto',price:1950,mag:20,reserve:80,damage:40,interval:95,reload:1500,recoil:.007,range:65,length:.75,color:0x55544b}
,
 {id:'lumen',name:'Lumen P12',kind:'Pistola',fireMode:'semi',price:600,mag:15,reserve:60,damage:32,interval:200,reload:1150,recoil:.010,range:48,length:.34,color:0x506e82,original:true},
 {id:'atlas',name:'Atlas P6',kind:'Pistola',fireMode:'semi',price:700,mag:6,reserve:36,damage:55,interval:420,reload:1450,recoil:.022,range:53,length:.40,color:0x88745c,original:true},
 {id:'raptor',name:'Raptor C9',kind:'Submetralhadora',fireMode:'auto',price:800,mag:24,reserve:120,damage:22,interval:72,reload:1250,recoil:.005,range:42,length:.48,color:0x3e6659,original:true},
 {id:'lynx',name:'Lynx C45',kind:'Submetralhadora',fireMode:'auto',price:1100,mag:28,reserve:112,damage:30,interval:110,reload:1500,recoil:.010,range:58,length:.59,color:0x645b79,original:true},
 {id:'orion',name:'Orion C',kind:'Rifle compacto',fireMode:'auto',price:1250,mag:25,reserve:100,damage:34,interval:110,reload:1450,recoil:.009,range:72,length:.67,color:0x5c6c48,original:true},
 {id:'falcon',name:'Falcon DMR',kind:'Precisão',fireMode:'semi',price:2100,mag:12,reserve:60,damage:63,interval:380,reload:1850,recoil:.018,range:100,length:.96,color:0x626e83,original:true},
 {id:'bastion',name:'Bastion LMG',kind:'Metralhadora leve',fireMode:'auto',price:2400,mag:60,reserve:120,damage:31,interval:105,reload:3000,recoil:.014,range:83,length:1.03,color:0x7b7156,original:true},
 {id:'breach',name:'Breach SG',kind:'Escopeta',fireMode:'semi',price:1450,mag:8,reserve:32,damage:65,interval:390,reload:2100,recoil:.023,range:24,length:.81,color:0x595c68,original:true}
].map(Object.freeze));
export const weaponCatalog=Object.freeze(Object.fromEntries(arsenal.map(w=>[w.id,w])));
export const weaponTable=Object.freeze(Object.fromEntries(arsenal.map(w=>[w.id,Object.freeze([w.price,w.mag,w.reserve,w.damage,w.interval,w.reload,w.range])])));
export const weaponSlot=id=>weaponCatalog[id]?.kind==='Pistola'?1:0;
export const fireModeName=id=>({auto:'Automática',semi:'Semiautomática',bolt:'Ferrolho',pump:'Ação manual'}[weaponCatalog[id]?.fireMode]||'Semiautomática');
export const allowsHeldFire=id=>weaponCatalog[id]?.fireMode==='auto';
export const botWeaponFor=(index,team=0,round=1)=>{const ids=['rifle','ak','scar','smg','shotgun','orion','lynx','raptor','falcon','bastion','breach','vss'];return ids[((index+team*5+Math.max(0,round-1)*2)%ids.length+ids.length)%ids.length];};
export const damageBase=Object.freeze(Object.fromEntries(arsenal.map(w=>[w.id,w.damage])));
const precision=new Set(['heavy','sniper']);
export const regionNames=Object.freeze({head:'CABEÇA',chest:'PEITO',abdomen:'ABDÔMEN',arms:'BRAÇOS',legs:'PERNAS'});
export function hitRegion(relativeHeight,offset=0,height=1.82){const y=relativeHeight/height;if(y>.80&&offset<.23)return 'head';if(y<.40)return 'legs';if(offset>.24)return 'arms';return y>.59?'chest':'abdomen';}
export function weaponDamage(id,region){const base=damageBase[id]??29;return Math.round(base*({head:precision.has(id)?2:1.8,chest:1,abdomen:.85,arms:.65,legs:.55}[region]??1));}
export function applyDamage(hp,armor,id,region,override){const raw=override??weaponDamage(id,region);const absorbed=region==='chest'||region==='abdomen'?Math.min(armor,Math.ceil(raw*.55)):0;return {hp:Math.max(0,hp-raw+absorbed),armor:armor-absorbed,damage:raw-absorbed};}
// Approximate shared game avatar dimensions, not a real-world ballistics model.
export function avatarHit(relativeHeight,lateral,height=1.82){if(relativeHeight<.04||relativeHeight>height)return null;const y=relativeHeight/height;if(y>.80&&lateral>.21)return null;if(y<.40&&lateral>.24)return null;if(y>=.40&&y<=.80&&lateral>.39)return null;return hitRegion(relativeHeight,lateral,height);}
