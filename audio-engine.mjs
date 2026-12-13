import {synthesize,soundProfiles,acousticMix,surfaceAt} from './audio-rules.mjs';
// A single bounded Web Audio graph. Stereo fallback when a 3D panner is unavailable.
export function createAudioEngine(ctx){
 const master=ctx.createGain(),limiter=ctx.createDynamicsCompressor(),wet=ctx.createGain(),buffers=new Map(),voices=new Set();
 limiter.threshold.value=-12;limiter.ratio.value=5;master.connect(limiter);limiter.connect(ctx.destination);wet.gain.value=.35;
 if(ctx.createConvolver){
  const reverb=ctx.createConvolver(),impulse=ctx.createBuffer(2,Math.ceil(ctx.sampleRate*.42),ctx.sampleRate);
  let seed=83;for(let c=0;c<2;c++){const data=impulse.getChannelData(c);for(let i=0;i<data.length;i++){seed=(seed*1664525+1013904223)>>>0;data[i]=(seed/2147483648-1)*Math.pow(1-i/data.length,3)*.15;}}
  reverb.buffer=impulse;wet.connect(reverb);reverb.connect(master);
 }else wet.connect(master);
 function buffer(id){if(!buffers.has(id)){const data=synthesize(id,ctx.sampleRate),b=ctx.createBuffer(1,data.length,ctx.sampleRate);b.getChannelData(0).set(data);buffers.set(id,b);}return buffers.get(id);}
 let ambient=null,ambientGain=null,ambientOn=true,spatialOn=true;
 function setPrefs({ambient:amb=true,spatial=true}={}){ambientOn=amb;spatialOn=spatial;if(!ambientOn)setAmbient(false);}
 function setAmbient(active){
  active=active&&ambientOn&&ctx.state==='running';
  if(active&&!ambient){ambient=ctx.createBufferSource();ambientGain=ctx.createGain();ambient.buffer=buffer('ambient');ambient.loop=true;ambientGain.gain.value=.55;ambient.connect(ambientGain);ambientGain.connect(master);ambient.start();}
  else if(!active&&ambient){try{ambient.stop();}catch{}ambient.disconnect();ambientGain.disconnect();ambient=null;ambientGain=null;}
 }
 function play(id,{map,listener,source,yaw=0,doors={},volume=1}={}){
  if(ctx.state!=='running'||voices.size>=24||!Object.hasOwn(soundProfiles,id))return false;
  const mix=map&&listener&&source?acousticMix(map,listener,source,yaw,doors):{distance:0,pan:0,cutoff:12500,attenuation:1,wet:.06};
  if(mix.distance>65)return false;
  const node=ctx.createBufferSource(),gain=ctx.createGain(),filter=ctx.createBiquadFilter(),send=ctx.createGain(),nodes=[node,gain,filter,send];
  node.buffer=buffer(id);if(['step','metal','gravel','concrete'].includes(id))node.playbackRate.value=.88+Math.random()*.24;
  filter.type='lowpass';filter.frequency.value=mix.cutoff;gain.gain.value=volume*mix.attenuation;send.gain.value=mix.wet;
  node.connect(filter);filter.connect(gain);let end=gain;
  if(spatialOn&&source&&listener&&ctx.createPanner){
   const p=ctx.createPanner(),dx=source.x-listener.x,dz=source.z-listener.z;
   p.panningModel='HRTF';p.distanceModel='inverse';p.rolloffFactor=0;
   const x=dx*Math.cos(yaw)-dz*Math.sin(yaw),z=dx*Math.sin(yaw)+dz*Math.cos(yaw),y=(source.y??1.62)-(listener.y??1.62);
   if(p.positionX){p.positionX.value=x;p.positionY.value=y;p.positionZ.value=z;}else p.setPosition(x,y,z);
   gain.connect(p);nodes.push(p);end=p;
  }else if(spatialOn&&source&&ctx.createStereoPanner){const p=ctx.createStereoPanner();p.pan.value=mix.pan;gain.connect(p);nodes.push(p);end=p;}
  end.connect(master);end.connect(send);send.connect(wet);voices.add(node);
  node.onended=()=>{voices.delete(node);for(const n of nodes)n.disconnect();};node.start();return true;
 }
 return {master,play,setPrefs,setAmbient,voiceCount:()=>voices.size};
}
