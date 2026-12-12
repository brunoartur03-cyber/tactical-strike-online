// Fictional game balance, shared by browser and multiplayer.
export const damageBase=Object.freeze({pistol:29,pistol2:43,smg:25,rifle:38,heavy:82,ak:43,scar:40,shotgun:82,sniper:94,vss:40});
const precision=new Set(['heavy','sniper']);
export const regionNames=Object.freeze({head:'CABEÇA',chest:'PEITO',abdomen:'ABDÔMEN',arms:'BRAÇOS',legs:'PERNAS'});
export function hitRegion(relativeHeight,offset=0,height=1.82){const y=relativeHeight/height;if(y>.80&&offset<.23)return 'head';if(y<.40)return 'legs';if(offset>.24)return 'arms';return y>.59?'chest':'abdomen';}
export function weaponDamage(id,region){const base=damageBase[id]??29;return Math.round(base*({head:precision.has(id)?2:1.8,chest:1,abdomen:.85,arms:.65,legs:.55}[region]??1));}
export function applyDamage(hp,armor,id,region,override){const raw=override??weaponDamage(id,region);const absorbed=region==='chest'||region==='abdomen'?Math.min(armor,Math.ceil(raw*.55)):0;return {hp:Math.max(0,hp-raw+absorbed),armor:armor-absorbed,damage:raw-absorbed};}
// Approximate shared game avatar dimensions, not a real-world ballistics model.
export function avatarHit(relativeHeight,lateral,height=1.82){if(relativeHeight<.04||relativeHeight>height)return null;const y=relativeHeight/height;if(y>.80&&lateral>.21)return null;if(y<.40&&lateral>.24)return null;if(y>=.40&&y<=.80&&lateral>.39)return null;return hitRegion(relativeHeight,lateral,height);}
