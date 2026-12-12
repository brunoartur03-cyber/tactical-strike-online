// Dynamic Maps beta. Shared by renderer and authoritative simulation.
const oldTerminal=["###################","#.................#","#.................#","#..##..##..###....#","#..#....#.........#","#..............#..#","#..#......#....#..#","#..##..##.#....#..#","#...........#.....#","#.................#","#..........##..##.#","#...###....#....#.#","#.................#","#.......#..#......#","#.......#..##..##.#","#.................#","###################"];
const openings=new Set(["4,3","7,3","8,3","8,4","7,7","8,7","10,7","12,10","11,11","11,13","12,14"]);
export const terminal=Object.freeze(oldTerminal.map((row,z)=>[...row].map((c,x)=>openings.has(x+","+z)?".":c).join("")));
export const maintenance=Object.freeze(["###################","#.................#","#.................#","#...###.....###...#","#.................#","#....###...###....#","#....#.......#....#","#..#...#.......#..#","#..#...#...#...#..#","#..#.......#...#..#","#....#.......#....#","#....###...###....#","#.................#","#...###.....###...#","#.................#","#.................#","###################"]);
export const maps=Object.freeze({terminal,maintenance});
export const floorSections=Object.freeze([
{x0:24,x1:32,z0:36,z1:40,h0:0,h1:2.4},{x0:32,x1:44,z0:36,z1:40,h0:2.4,h1:2.4},...Array.from({length:8},(_,i)=>({x0:44+i,x1:45+i,z0:36,z1:40,h0:(7-i)*.3,h1:(7-i)*.3})),
{x0:36,x1:42,z0:16,z1:20,h0:0,h1:1.8},{x0:42,x1:50,z0:16,z1:20,h0:1.8,h1:1.8},...Array.from({length:6},(_,i)=>({x0:50+i,x1:51+i,z0:16,z1:20,h0:(5-i)*.3,h1:(5-i)*.3})),
{x0:12,x1:19,z0:48,z1:52,h0:0,h1:2.1},{x0:19,x1:29,z0:48,z1:52,h0:2.1,h1:2.1},...Array.from({length:7},(_,i)=>({x0:29+i,x1:30+i,z0:48,z1:52,h0:(6-i)*.3,h1:(6-i)*.3}))
]);
export const structures=Object.freeze([
 {id:"container-n",x:32,z:12.12,w:8,d:.24,y:0,h:2.9,kind:"container"},
 {id:"container-s",x:32,z:15.88,w:8,d:.24,y:0,h:2.9,kind:"container"},
 {id:"container-roof",x:32,z:14,w:8,d:4,y:2.85,h:.15,kind:"roof"},
 {id:"cover-a",x:22,z:22,w:2.1,d:2.1,y:0,h:.95,kind:"cover"},
 {id:"cover-b",x:58,z:46,w:2.2,d:2.2,y:0,h:1.65,kind:"cover"},
 {id:"cover-c",x:46,z:26,w:2.1,d:1.6,y:0,h:1.25,kind:"cover"},
 {id:"pallet-n",x:38,z:22,w:1.6,d:1.6,y:0,h:.75,kind:"cover"},
 {id:"pallet-s",x:54,z:54,w:1.8,d:1.5,y:0,h:1.05,kind:"cover"},
 {id:"rail-n",x:38,z:36.12,w:12,d:.24,y:2.4,h:.9,kind:"rail"},
 {id:"rail-s",x:38,z:39.88,w:12,d:.24,y:2.4,h:.9,kind:"rail"},
 ...[{x:46,z:16.12,w:8,y:1.8},{x:46,z:19.88,w:8,y:1.8},{x:24,z:48.12,w:10,y:2.1},{x:24,z:51.88,w:10,y:2.1}].map((v,i)=>({...v,id:"new-rail-"+i,d:.24,h:.9,kind:"rail"}))
]);
export const doors=Object.freeze([{id:"gate-west",x:28.12,z:14,w:.24,d:3.5,y:0,h:2.8},{id:"gate-east",x:35.88,z:14,w:.24,d:3.5,y:0,h:2.8}]);
export const isDynamic=map=>map===terminal;
export function groundHeight(map,x,z){if(!isDynamic(map))return 0;const q=floorSections.find(q=>x>=q.x0&&x<q.x1&&z>=q.z0&&z<q.z1);return q?q.h0+(q.h1-q.h0)*(x-q.x0)/(q.x1-q.x0):0;}
export function gridSolid(map,x,z){return map[Math.floor(z/4)]?.[Math.floor(x/4)]!=='.';}
function inBox(b,x,z,r=0){return Math.abs(x-b.x)<b.w/2+r&&Math.abs(z-b.z)<b.d/2+r;}
function boxes(map,opened){return isDynamic(map)?[...structures,...doors.filter(d=>!opened?.[d.id])]:[];}
export function walkFree(map,x,z,r=.34,opened={},base=groundHeight(map,x,z)){if(![-r,r].every(a=>[-r,r].every(b=>!gridSolid(map,x+a,z+b))))return false;if(!isDynamic(map))return true;return !boxes(map,opened).some(b=>b.kind!=="roof"&&base<b.y+b.h-.05&&base+1.7>b.y&&inBox(b,x,z,r));}
export function stepFree(map,x,z,nx,nz,r=.34,opened={}){const h=groundHeight(map,x,z),nh=groundHeight(map,nx,nz);if(Math.abs(nh-h)>.38)return false;return walkFree(map,nx,nz,r,opened,nh);}
export function advance(map,p,dx,dz,r=.34,opened={}){const n=Math.max(1,Math.ceil(Math.max(Math.abs(dx),Math.abs(dz))/.2));for(let i=0;i<n;i++){if(stepFree(map,p.x,p.z,p.x+dx/n,p.z,r,opened))p.x+=dx/n;if(stepFree(map,p.x,p.z,p.x,p.z+dz/n,r,opened))p.z+=dz/n;}return p;}
export function lineClear(map,a,b,opened={}){const d=Math.hypot(b.x-a.x,b.z-a.z),n=Math.max(1,Math.ceil(d/.14)),ay=a.y??groundHeight(map,a.x,a.z)+1.62,by=b.y??groundHeight(map,b.x,b.z)+1.62,bs=boxes(map,opened);for(let i=1;i<n;i++){const f=i/n,x=a.x+(b.x-a.x)*f,z=a.z+(b.z-a.z)*f,y=ay+(by-ay)*f;if(gridSolid(map,x,z)||y<groundHeight(map,x,z)-.02||bs.some(v=>inBox(v,x,z)&&y>=v.y&&y<=v.y+v.h))return false;}return true;}
export function doorState(map,players,previous={}){if(!isDynamic(map))return {};return Object.fromEntries(doors.map(d=>[d.id,players.some(p=>p.hp!==0&&Math.hypot(p.x-d.x,p.z-d.z)<(previous[d.id]?3.5:2.7))]));}
const navCache=new WeakMap();
function navigation(map){if(navCache.has(map))return navCache.get(map);const w=map[0].length,h=map.length,open=Object.fromEntries(doors.map(d=>[d.id,true])),nodes=new Map();for(let z=0;z<h;z++)for(let x=0;x<w;x++){const X=x*4+2,Z=z*4+2;if(walkFree(map,X,Z,.34,open))nodes.set(z*w+x,[]);}for(const [id,edges] of nodes){const x=id%w,z=Math.floor(id/w),X=x*4+2,Z=z*4+2;for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]]){const nx=x+dx,nz=z+dz,k=nz*w+nx;if(nx<0||nx>=w||!nodes.has(k))continue;let ok=true;for(let i=1;i<=20;i++)if(!stepFree(map,X+dx*(i-1)*.2,Z+dz*(i-1)*.2,X+dx*i*.2,Z+dz*i*.2,.34,open)){ok=false;break;}if(ok)edges.push(k);}}const v={w,nodes};navCache.set(map,v);return v;}
export function findPath(map,a,b){const {w,nodes}=navigation(map);const nearest=p=>{const id=Math.floor(p.z/4)*w+Math.floor(p.x/4);if(nodes.has(id))return id;let best=null,dist=Infinity;for(const k of nodes.keys()){const d=Math.hypot(k%w*4+2-p.x,Math.floor(k/w)*4+2-p.z);if(d<dist){dist=d;best=k;}}return best;};const start=nearest(a),end=nearest(b);if(start===null||end===null)return [];const q=[start],prev=new Map([[start,null]]);for(let i=0;i<q.length;i++){const id=q[i];if(id===end){const result=[];for(let k=id;prev.get(k)!==null;k=prev.get(k))result.push([k%w*4+2,Math.floor(k/w)*4+2]);return result.reverse();}for(const k of nodes.get(id)||[])if(!prev.has(k)){prev.set(k,id);q.push(k);}}return [];}

// Team spawn clusters: retain separation and avoid overlap; shared local and online.
const nw=[[6,6],[10,6],[6,10],[10,10],[14,10]],se=[[70,62],[66,62],[70,58],[66,54],[62,62]],ne=[[70,6],[66,6],[70,10],[66,10],[62,6]],sw=[[6,62],[10,62],[6,58],[10,58],[14,62]];
export const spawnLayouts=Object.freeze([[nw,se],[ne,sw],[sw,ne],[se,nw]]);
export function chooseSpawnLayout(previous=-1,random=Math.random){const choices=spawnLayouts.map((_,i)=>i).filter(i=>i!==previous);return choices[Math.min(choices.length-1,Math.floor(random()*choices.length))];}
export function spawnPoint(map,layout,team,index){const [x,z]=spawnLayouts[layout]?.[team]?.[index]||spawnLayouts[0][team][index];return {x,z,y:groundHeight(map,x,z)+1.62,yaw:layout===0?(team?0:Math.PI):Math.atan2(x-38,z-34)};}
