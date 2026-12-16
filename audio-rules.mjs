// Procedural audio for the fictional game; no downloaded sound assets.
import {groundHeight,lineClear,isDynamic,findPath} from './dynamic-map.mjs';
export function surfaceAt(map,x,z){if(groundHeight(map,x,z)>.25)return 'metal';if(isDynamic(map)&&x>28&&x<36&&z>12&&z<16)return 'metal';if(z<12||z>56)return 'gravel';return 'concrete';}
export function acousticMix(map,listener,source,yaw,doors={}){
 const dx=source.x-listener.x,dz=source.z-listener.z,dy=(source.y??1.62)-(listener.y??1.62),d=Math.hypot(dx,dz,dy);
 const pan=Math.max(-1,Math.min(1,(dx*Math.cos(yaw)-dz*Math.sin(yaw))/Math.max(1,d)));
 const clear=lineClear(map,listener,source,doors);
 const indoor=isDynamic(map)&&((source.x>28&&source.x<36&&source.z>12&&source.z<16)||(source.x>12&&source.x<36&&source.z>12&&source.z<32));
 return {distance:d,pan,cutoff:clear?12500:1050,attenuation:(clear?1:.42)/(1+d*.10+d*d*.0018),wet:indoor?.22:.07};
}
export const soundProfiles=Object.freeze({
 pistol:[.17,115,.48,.025],smg:[.13,155,.40,.014],rifle:[.23,84,.64,.033],heavy:[.32,58,.72,.05],bot:[.20,98,.58,.03],hit:[.095,620,.15,.009],reload:[.23,340,.18,.075],pistol2:[.19,105,.52,.03],ak:[.23,80,.69,.04],scar:[.20,95,.62,.028],shotgun:[.30,62,.76,.055],sniper:[.32,55,.77,.06],vss:[.12,145,.31,.018],lumen:[.16,128,.44,.024],atlas:[.24,87,.62,.04],raptor:[.12,168,.34,.013],lynx:[.17,116,.47,.022],orion:[.20,102,.55,.027],falcon:[.29,64,.68,.047],bastion:[.24,73,.64,.038],breach:[.26,69,.69,.047],step:[.105,75,.17,.025],concrete:[.105,75,.17,.025],metal:[.16,280,.15,.042],gravel:[.14,105,.19,.035],burst:[.62,42,.7,.14],objective:[.24,520,.13,.08],ambient:[3.0,46,.025,.5]});
export function synthesize(id,sampleRate=22050){
 const [duration,freq,strength,decay]=soundProfiles[id]||soundProfiles.bot,n=Math.ceil(sampleRate*duration),out=new Float32Array(n);
 let seed=97+id.split('').reduce((s,c)=>s+c.charCodeAt(0),0),low=0;
 for(let i=0;i<n;i++){seed=(seed*1664525+1013904223)>>>0;const noise=seed/2147483648-1,t=i/sampleRate;low=low*.80+noise*.20;
 const ambient=id==='ambient',env=ambient?Math.sin(Math.PI*t/duration)**2:Math.min(1,(i+1)/12)*Math.exp(-t/Math.max(.012,decay));
 const pulse=id==='reload'?(Math.exp(-Math.abs(t-.035)*85)+Math.exp(-Math.abs(t-.15)*100)):id==='gravel'?.55+.45*Math.sin(t*440)**2:1;
 const harmonic=Math.sin(2*Math.PI*freq*t)*(id==='metal'?.45:ambient?.35:.22);
 out[i]=Math.max(-1,Math.min(1,env*pulse*strength*(noise*.45+low*.65+harmonic)));
 }return out;
}
// Bounded recent sound cues for game AI. No knowledge of the emitter's later position.
export function recordCue(list,actor,kind,now){
 if(!actor||!Number.isFinite(actor.x)||!Number.isFinite(actor.z))return;
 list.push({id:actor.id,team:actor.team,x:actor.x,z:actor.z,y:actor.y??1.62,kind,at:now});if(list.length>96)list.splice(0,list.length-96);
}
export function hearingCue(map,self,cues,level,now,doors={},individual=false){
 const max=12+level*3;let best=null,rank=Infinity;
 for(const c of cues){if(c.id===self.id||(!individual&&c.team===self.team)||now<c.at||now-c.at>1100)continue;
 const mix=acousticMix(map,self,c,self.yaw,doors),range=max*(c.kind==='step'?.48:1)*(mix.cutoff<2000?.48:1);
 if(mix.distance>range)continue;const score=mix.distance+(now-c.at)/300;if(score<rank){rank=score;best={x:c.x,z:c.z,at:c.at};}}
 return best;
}

export function heardMotion(map,self,brain,decision,cues,level,now,doors={},individual=false){
 if(decision.seen||brain.last)return decision;
 if(now>=(brain.hearAt||0)){brain.hearAt=now+250;const cue=hearingCue(map,self,cues,level,now,doors,individual);if(cue&&cue.at>(brain.heard?.at??-1)){brain.heard=cue;brain.hearPath=findPath(map,self,cue);}}
 const cue=brain.heard;if(!cue||now-cue.at>1600||Math.hypot(self.x-cue.x,self.z-cue.z)<1.2){brain.heard=null;return decision;}
 while(brain.hearPath?.length&&Math.hypot(brain.hearPath[0][0]-self.x,brain.hearPath[0][1]-self.z)<.65)brain.hearPath.shift();
 const q=brain.hearPath?.length?{x:brain.hearPath[0][0],z:brain.hearPath[0][1]}:cue,dx=q.x-self.x,dz=q.z-self.z,n=Math.hypot(dx,dz);if(n<.05)return decision;
 return {...decision,vx:dx/n*decision.profile.run*.75,vz:dz/n*decision.profile.run*.75,yaw:Math.atan2(-dx,-dz)};
}
