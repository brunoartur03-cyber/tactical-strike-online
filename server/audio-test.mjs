import test from 'node:test';
import assert from 'node:assert/strict';
import {maps} from '../dynamic-map.mjs';
import {surfaceAt,acousticMix,synthesize,soundProfiles,recordCue,hearingCue,heardMotion} from '../audio-rules.mjs';
import {createAudioEngine} from '../audio-engine.mjs';
const map=maps.terminal,actor=(x,z,id='a',team=0)=>({x,z,y:1.62,id,team,yaw:0});
test('game surfaces and attenuation, stereo direction and obstruction',()=>{
 assert.equal(surfaceAt(map,38,38),'metal');assert.equal(surfaceAt(map,6,6),'gravel');assert.equal(surfaceAt(map,10,22),'concrete');
 const open=acousticMix(map,actor(6,6),actor(14,6),0),blocked=acousticMix(map,actor(10,14),actor(18,14),0);
 assert.ok(open.pan>.9);assert.ok(blocked.cutoff<open.cutoff);assert.ok(blocked.attenuation<open.attenuation);
 assert.ok(acousticMix(map,actor(6,6),actor(10,6),0).attenuation>open.attenuation);
});
test('all generated sounds are bounded, deterministic and non-silent',()=>{for(const id of Object.keys(soundProfiles)){const data=synthesize(id,8000);assert.equal(data.length,Math.ceil(soundProfiles[id][0]*8000));assert.ok(data.every(n=>Number.isFinite(n)&&Math.abs(n)<=1));assert.ok(data.some(n=>Math.abs(n)>.001));assert.deepEqual(data,synthesize(id,8000));}});
test('hearing cues expire, ignore allies, preserve event position and have bounded memory',()=>{
 const list=[],self=actor(6,6),enemy=actor(14,6,'b',1);recordCue(list,enemy,'shot',100);enemy.x=60;
 assert.deepEqual(hearingCue(map,self,list,2,200),{x:14,z:6,at:100});assert.equal(hearingCue(map,self,list,2,1300),null);
 const friendly=[];recordCue(friendly,actor(8,6,'c',0),'shot',100);assert.equal(hearingCue(map,self,friendly,4,200),null);
 assert.ok(hearingCue(map,self,friendly,4,200,{},true));for(let i=0;i<150;i++)recordCue(list,enemy,'step',i);assert.equal(list.length,96);
 const decision={seen:false,profile:{run:4},vx:0,vz:0,yaw:0};const b={};assert.ok(heardMotion(map,self,b,decision,[{id:'b',team:1,x:14,z:6,y:1.62,kind:'shot',at:100}],2,200).vx>0);
 assert.equal(heardMotion(map,self,b,decision,[],2,1900),decision);
});
function fakeContext(){const nodes=[];function n(){const x={gain:{value:0},frequency:{value:0},threshold:{value:0},ratio:{value:0},playbackRate:{value:1},positionX:{value:0},positionY:{value:0},positionZ:{value:0},connect(){},disconnect(){this.disconnected=true;},start(){},stop(){this.stopped=true;}};nodes.push(x);return x;}return {nodes,state:'running',sampleRate:8000,destination:n(),createGain:n,createDynamicsCompressor:n,createConvolver:n,createBufferSource:n,createBiquadFilter:n,createPanner:n,createBuffer(ch,len){const a=Array.from({length:ch},()=>new Float32Array(len));return {getChannelData:i=>a[i]};}};}
test('audio engine limits concurrent voices, releases ended nodes and stops ambience',()=>{const ctx=fakeContext(),e=createAudioEngine(ctx);const opts={map,listener:actor(6,6),source:actor(14,6),yaw:0};for(let i=0;i<24;i++)assert.equal(e.play('rifle',opts),true);assert.equal(e.play('rifle',opts),false);assert.equal(e.voiceCount(),24);for(const n of ctx.nodes)if(n.onended)n.onended();assert.equal(e.voiceCount(),0);e.setAmbient(true);e.setPrefs({ambient:false,spatial:false});assert.ok(ctx.nodes.some(n=>n.stopped));assert.equal(e.play('step',opts),true);});
