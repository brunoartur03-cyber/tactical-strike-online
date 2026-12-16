import {chromium} from 'playwright';
import assert from 'node:assert/strict';
const base=process.env.TEST_BASE_URL||'http://127.0.0.1:3000';
const browser=await chromium.launch({headless:true,args:['--enable-webgl','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage']});
try{
 const c=await browser.newContext({viewport:{width:844,height:390},isMobile:true,hasTouch:true,deviceScaleFactor:1});
 await c.addInitScript(()=>{localStorage.setItem('tso-quality-v081','low');localStorage.setItem('tso-display-v083',JSON.stringify({fps:30,adaptiveResolution:true}));});
 const p=await c.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(90000);
 await p.goto(base,{waitUntil:'domcontentloaded'});await p.waitForFunction(()=>!document.querySelector('#trainingOpen').disabled,null,{timeout:90000});
 await p.locator('#trainingOpen').tap();await p.locator('#store').waitFor({state:'visible'});
 assert.equal(await p.locator('#shopitems [data-weapon-preview]').count(),18);
 const originalIds=['lumen','atlas','raptor','lynx','orion','falcon','bastion','breach'];
 await p.waitForFunction(ids=>ids.every(id=>{const img=document.querySelector('[data-weapon-preview="'+id+'"] img');return img?.complete&&img.naturalWidth>0;}),originalIds,{timeout:90000});
 console.log('PASS all 8 original preview models and 18 shop entries');
 await p.selectOption('#shopFilter','Precisão');assert.equal(await p.locator('#shopitems [data-weapon-preview]').count(),3);
 await p.locator('[data-weapon-preview="sniper"]').locator('..').getByRole('button',{name:'TESTAR'}).tap();await p.locator('#next').tap();await p.locator('#touch.active').waitFor();assert.match(await p.locator('#weaponname').textContent(),/M24.*FERROLHO/);
 const session=await c.newCDPSession(p);
 const fire=async(ms)=>{const box=await p.locator('#tfire').boundingBox(),x=box.x+box.width/2,y=box.y+box.height/2;await session.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});await p.waitForTimeout(ms);await session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});};
 const ammo=async()=>Number(await p.locator('#ammo').textContent());
 const shots0=await ammo();await fire(1700);assert.equal(await ammo(),shots0-1,'manual-action weapon must fire once when held');await fire(150);assert.equal(await ammo(),shots0-2,'second trigger after cadence fires one shot');
 console.log('PASS mobile bolt-action: one shot per press including prolonged hold');
 await p.locator('#tpause').tap();await p.locator('#trainingArsenal').tap();await p.selectOption('#shopFilter','Submetralhadoras');await p.locator('[data-weapon-preview="raptor"]').locator('..').getByRole('button',{name:'TESTAR'}).tap();await p.locator('#next').tap();await p.locator('#touch.active').waitFor();
 assert.match(await p.locator('#weaponname').textContent(),/RAPTOR.*AUTOMÁTICA/);await p.waitForTimeout(200);const before=await ammo();await fire(850);assert.ok(await ammo()<before-1,'automatic should fire repeatedly');
 assert.deepEqual(errors,[]);console.log('PASS new automatic weapon, training filters and no page errors');
}finally{await browser.close();}
