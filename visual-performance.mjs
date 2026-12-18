// Presentation only: no game rules, input, simulation or network state.
export const renderScales=Object.freeze([1,.91,.82,.73,.64]);
export function createRenderGovernor(){
 let step=0,bad=0,good=0,start=null,count=0,last=null,idleDeltas=[],refresh=60;
 let lastActive=false,lastCap=null,lastEnabled=null,idleSamples=0;
 const clear=()=>{start=null;count=0;bad=good=0;};
 const snapshot=()=>({scale:renderScales[step],pressure:step,refresh});
 return {
  reset(){step=0;clear();last=null;lastActive=false;lastCap=null;lastEnabled=null;return snapshot();},
  suspend(){clear();last=null;lastActive=false;},
  observe(now,{active=false,rendered=false,cap=60,enabled=true}={}){
   if(!Number.isFinite(now))return snapshot();
   const gap=last===null?0:now-last;last=now;
   if(gap<0||gap>350){clear();lastActive=active;return snapshot();}
   if(!active&&gap>=4&&gap<=55){
    idleSamples++;idleDeltas.push(gap);if(idleDeltas.length>90)idleDeltas.shift();
    if(idleDeltas.length>=24&&idleSamples%12===0){
     const sorted=[...idleDeltas].sort((a,b)=>a-b),median=sorted[Math.floor(sorted.length/2)];
     const hz=1000/median;
     refresh=hz>=105?120:hz>=80?90:hz>=48?60:30;
    }
   }
   if(enabled!==lastEnabled||cap!==lastCap||active!==lastActive){clear();lastEnabled=enabled;lastCap=cap;lastActive=active;}
   if(!enabled){step=0;return snapshot();}
   if(!active)return snapshot();
   if(start===null){start=now;count=0;return snapshot();}
   if(rendered)count++;
   const elapsed=now-start;
   if(elapsed>=1800){
    const target=Math.min(refresh,cap>0?cap:refresh),fps=count*1000/elapsed;
    if(fps<target*.82){bad++;good=0;if(bad>=2){step=Math.min(renderScales.length-1,step+1);bad=0;}}
    else if(fps>=target*.96){good++;bad=0;if(good>=4){step=Math.max(0,step-1);good=0;}}
    else bad=good=0;
    start=now;count=0;
   }
   return snapshot();
  }
 };
}
const levels=['low','medium','high','ultra'];
export function visualLevel(quality,pressure=0){
 const base=Math.max(0,levels.indexOf(quality));
 return levels[Math.max(0,base-(pressure>=4?2:pressure>=2?1:0))];
}
export function animationInterval(distanceSq,{mobile=false,visible=true,pressure=0}={}){
 if(!visible)return .12;
 if(distanceSq>900)return .10;
 if(distanceSq>324)return mobile||pressure>=2?.065:.033;
 if(distanceSq>144)return mobile||pressure>=3?.033:0;
 return mobile&&pressure>=3?.033:0;
}
export function remoteGait(movement,distance,speed){
 if(movement==='idle'&&distance<.055)return {kind:'idle',rate:1};
 if(distance<.025&&speed<.15)return {kind:'idle',rate:1};
 const kind=movement==='sprint'||movement==='slide'?'run':'walk';
 const base=kind==='run'?7:3.5;
 return {kind,rate:Math.max(.55,Math.min(1.45,speed/base))};
}
export function shadowInterval(quality,pressure=0,mobile=false){
 if(quality==='low'||quality==='medium')return Infinity;
 return (mobile?50:quality==='ultra'?33:50)*(1+Math.floor(pressure/2));
}
