// Shared movement state for the local game and authoritative multiplayer.
import {advance,groundHeight,walkFree,gridSolid,structures,doors,isDynamic} from './dynamic-map.mjs';
export const createMotion=()=>({vx:0,vz:0,jumpY:0,jumpV:0,eye:1.62,slide:0,cooldown:0,heldCrouch:false,vault:null,mode:'idle'});
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const intersects=(b,x,z,r=.34)=>Math.abs(x-b.x)<b.w/2+r&&Math.abs(z-b.z)<b.d/2+r;
export function planVault(map,p,dx,dz,opened={}){
 if(!isDynamic(map)||!walkFree(map,p.x,p.z,.34,opened))return null;
 const len=Math.hypot(dx,dz);if(len<.1)return null;dx/=len;dz/=len;
 const base=groundHeight(map,p.x,p.z);if(base>.05)return null;
 const obstacles=[...structures,...doors];let target=null;
 for(let d=.1;d<=4.01;d+=.1){
  const x=p.x+dx*d,z=p.z+dz*d;
  if(Math.abs(groundHeight(map,x,z)-base)>.05||![-.34,.34].every(a=>[-.34,.34].every(b=>!gridSolid(map,x+a,z+b))))return null;
  const hit=obstacles.filter(b=>intersects(b,x,z)&&b.y<2.5);
  if(hit.length){
   if(hit.length!==1||hit[0].kind!=='cover'||hit[0].h>1.25||hit[0].y!==0)return null;
   if(!target){if(d>1.05)return null;target=hit[0];}else if(hit[0]!==target)return null;
  }else if(target&&walkFree(map,x,z,.34,opened))return {x0:p.x,z0:p.z,x1:x,z1:z,h:target.h+.15,t:0,duration:.72};
 }
 return null;
}
export function updateMotion(map,p,m,input,yaw,dt,opened={}){
 dt=clamp(dt,0,.1);m.cooldown=Math.max(0,m.cooldown-dt);
 const f=clamp(Number(input.f)||0,-1,1),s=clamp(Number(input.s)||0,-1,1),mag=Math.max(1,Math.hypot(f,s));
 const dx=(-Math.sin(yaw)*f+Math.cos(yaw)*s)/mag,dz=(-Math.cos(yaw)*f-Math.sin(yaw)*s)/mag;
 const moving=Math.hypot(dx,dz)>.12,crouch=!!input.crouch;
 const edge=crouch&&!m.heldCrouch;m.heldCrouch=crouch;
 if(!m.vault&&!m.jumpY&&!m.jumpV&&!m.slide&&m.cooldown===0&&edge&&input.sprint&&!input.aim&&f>.45){
  m.slide=.65;m.cooldown=1.5;m.vx=dx*10.5;m.vz=dz*10.5;
 }
 if(input.jump&&!m.vault&&!m.slide&&!m.jumpY&&!m.jumpV&&!crouch){
  m.vault=moving&&f>.2?planVault(map,p,dx,dz,opened):null;
  if(m.vault){m.vx=m.vz=0;}else m.jumpV=5;
 }
 if(m.vault){
  const v=m.vault;v.t=Math.min(1,v.t+dt/v.duration);
  const progress=clamp((v.t-.18)/.64,0,1),lift=Math.min(1,v.t/.18,(1-v.t)/.18);
  p.x=v.x0+(v.x1-v.x0)*progress;p.z=v.z0+(v.z1-v.z0)*progress;m.jumpY=v.h*Math.max(0,lift);
  m.eye=1.62;m.mode='vault';
  if(v.t>=1){m.vault=null;m.jumpY=0;m.mode='idle';m.cooldown=Math.max(m.cooldown,.3);}
 }else{
  const ox=p.x,oz=p.z;
  if(m.slide>0){m.slide=Math.max(0,m.slide-dt);const decay=Math.exp(-dt*1.7);m.vx*=decay;m.vz*=decay;m.mode='slide';}
  else{const speed=crouch?3.1:input.aim?3.7:input.sprint?8.8:6.1,k=1-Math.exp(-dt*20);m.vx+=(dx*speed-m.vx)*k;m.vz+=(dz*speed-m.vz)*k;m.mode=moving?(crouch?'crouch':input.sprint&&!input.aim?'sprint':'walk'):'idle';}
  advance(map,p,m.vx*dt,m.vz*dt,.34,opened);
  if(Math.abs(p.x-ox)<.001)m.vx=0;if(Math.abs(p.z-oz)<.001)m.vz=0;
  if(m.mode==='slide'&&Math.hypot(p.x-ox,p.z-oz)<.001){m.slide=0;m.mode='crouch';}
  if(m.jumpY||m.jumpV){m.jumpY=Math.max(0,m.jumpY+m.jumpV*dt);m.jumpV-=14*dt;if(!m.jumpY)m.jumpV=0;else m.mode='jump';}
  const eye=m.mode==='slide'?.83:crouch?1.08:1.62;m.eye+=(eye-m.eye)*(1-Math.exp(-dt*17));
 }
 p.y=groundHeight(map,p.x,p.z)+m.eye+m.jumpY;return m;
}
