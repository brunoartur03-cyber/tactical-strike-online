// Shared fictional bot behavior, independent of rendering and network transport.
import {findPath,walkFree,stepFree,lineClear} from './dynamic-map.mjs';
export const aiProfiles=Object.freeze([
{name:'Recruta',reaction:700,accuracy:.25,damage:12,run:3.5,combat:2.7,think:420,pause:850,vision:19,fov:95,memory:1100},
{name:'Operador',reaction:390,accuracy:.46,damage:20,run:4.7,combat:3.35,think:260,pause:550,vision:24,fov:115,memory:2200},
{name:'Veterano',reaction:250,accuracy:.60,damage:26,run:5.2,combat:3.6,think:190,pause:430,vision:28,fov:135,memory:3200},
{name:'Elite',reaction:170,accuracy:.71,damage:30,run:5.65,combat:4,think:145,pause:350,vision:31,fov:150,memory:4200},
{name:'Lendário',reaction:110,accuracy:.80,damage:34,run:6,combat:4.3,think:110,pause:280,vision:34,fov:165,memory:5200}]);
const roles=['explorador','equilibrado','guardiao'];
export function createBrain(index=0){return {role:roles[index%3],target:null,last:null,lastAt:-Infinity,readyAt:0,scanAt:0,path:[],repathAt:0,patrol:null,patrolIndex:index,side:index%2?1:-1,sideAt:0,state:'explorar',stuck:0,seen:false};}
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const direction=(a,b)=>Math.atan2(a.x-b.x,a.z-b.z);
export function perceives(map,self,other,profile,doors={}){
 const d=distance(self,other);if(d>profile.vision||other.hp<=0)return false;
 const a=direction(self,other)-self.yaw;
 if(d>2.8&&Math.cos(a)<Math.cos(profile.fov*Math.PI/360))return false;
 return lineClear(map,self,other,doors);
}
const points=[[18,10],[58,10],[10,34],[66,34],[18,58],[58,58],[30,34],[46,42],[38,26],[38,46],[38,38],[46,18],[24,50]];
function patrolGoal(map,self,b,doors){
 for(let i=0;i<points.length;i++){
  const [x,z]=points[(b.patrolIndex++*5+(self.team||0)*3)%points.length],q={x,z};
  if(distance(self,q)>5&&walkFree(map,x,z,.34,doors)&&findPath(map,self,q).length)return q;
 }
 return null;
}
function route(map,self,b,goal,now,doors){
 if(!goal)return [0,0];
 if(!b.path.length||now>=b.repathAt){b.path=findPath(map,self,goal);b.repathAt=now+900;}
 while(b.path.length&&Math.hypot(b.path[0][0]-self.x,b.path[0][1]-self.z)<.65)b.path.shift();
 const q=b.path.length?{x:b.path[0][0],z:b.path[0][1]}:goal;
 return [q.x-self.x,q.z-self.z];
}
export function decideBot(map,self,actors,b,level,now,doors={},random=Math.random){
 const profile=aiProfiles[level]||aiProfiles[1];
 const enemies=actors.filter(a=>a.team!==self.team&&a.hp>0);
 let target=enemies.find(a=>a.id===b.target),seen=target&&perceives(map,self,target,profile,doors);
 if(now>=b.scanAt){
  const visible=enemies.filter(a=>perceives(map,self,a,profile,doors)).sort((a,c)=>distance(self,a)-distance(self,c));
  if(!seen&&visible.length){target=visible[0];seen=true;}
  b.scanAt=now+profile.think;
 }
 if(seen){
  if(!b.seen||b.target!==target.id)b.readyAt=now+profile.reaction+random()*90;
  b.target=target.id;b.last={x:target.x,z:target.z};b.lastAt=now;b.path=[];b.seen=true;
 }else{
  b.seen=false;
  if(!target||now-b.lastAt>profile.memory){b.target=null;b.last=null;target=null;}
 }
 let vx=0,vz=0;
 if(seen){
  b.state='confronto';const d=Math.max(.01,distance(self,target)),dx=target.x-self.x,dz=target.z-self.z;
  const ideal=b.role==='explorador'?8:b.role==='guardiao'?15:11;
  if(now>=b.sideAt){b.side=random()<.5?-1:1;b.sideAt=now+650+random()*650;}
  const approach=d>ideal+3?.85:d<ideal-3?-.45:0,side=level===0?.16:.35+level*.08;
  vx=dx/d*approach-dz/d*b.side*side;vz=dz/d*approach+dx/d*b.side*side;
  if(!stepFree(map,self.x,self.z,self.x+vx*.5,self.z+vz*.5,.34,doors)){vx=dx/d*approach;vz=dz/d*approach;}
 }else if(b.last&&distance(self,b.last)>1.1){
  b.state='procurar';[vx,vz]=route(map,self,b,b.last,now,doors);
 }else{
  if(b.last){b.last=null;b.target=null;b.path=[];}
  b.state='explorar';if(!b.patrol||distance(self,b.patrol)<1.1){b.patrol=patrolGoal(map,self,b,doors);b.path=[];}
  [vx,vz]=route(map,self,b,b.patrol,now,doors);
 }
 // Mild separation, not telepathic target sharing.
 for(const a of actors){if(a.id===self.id||a.hp<=0)continue;const dx=self.x-a.x,dz=self.z-a.z,d=Math.hypot(dx,dz);if(d>.001&&d<1.2){vx+=dx/d*(1.2-d)*1.4;vz+=dz/d*(1.2-d)*1.4;}}
 const n=Math.hypot(vx,vz),speed=seen?profile.combat:profile.run*(b.role==='guardiao'?.82:1);
 if(n>.05){vx=vx/n*speed;vz=vz/n*speed;}else{vx=0;vz=0;}
 return {vx,vz,target:seen?target:null,seen:!!seen,ready:!!seen&&now>=b.readyAt,yaw:seen?direction(self,target):n>.05?Math.atan2(-vx,-vz):self.yaw,profile,state:b.state};
}
export function reportProgress(b,attempted,traveled,dt){b.stuck=attempted&&traveled<.015?b.stuck+dt:0;if(b.stuck>.55){b.stuck=0;b.path=[];b.repathAt=0;b.patrol=null;b.side*=-1;b.sideAt=0;}}
