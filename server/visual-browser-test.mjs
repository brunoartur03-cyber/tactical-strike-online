import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
const base=process.env.TEST_BASE_URL||'http://127.0.0.1:3000';
await mkdir('test-results',{recursive:true});
const browser=await chromium.launch({headless:true,args:['--enable-webgl','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage']});
try {
 for(const mobile of [false,true]){
  const ctx=await browser.newContext({viewport:mobile?{width:844,height:390}:{width:1280,height:720},deviceScaleFactor:1,isMobile:mobile,hasTouch:mobile});
  await ctx.addInitScript(()=>{localStorage.setItem('tso-quality-v081','low');localStorage.setItem('tso-display-v083',JSON.stringify({fps:30,showFps:true,adaptiveResolution:true}));});
  const p=await ctx.newPage(),errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  if(mobile)await p.route('https://raw.githubusercontent.com/**',r=>r.abort());
  await p.goto(base,{waitUntil:'domcontentloaded',timeout:120000});
  await p.waitForFunction(()=>!document.querySelector('#trainingOpen').disabled,null,{timeout:90000});
  assert.equal((await p.locator('#booterror').textContent()).trim(),'');
  await p.locator('#settingsOpen').click();
  await p.locator('#quality').selectOption('medium');
  assert.match(await p.locator('#renderScaleInfo').textContent(),/100%/);
  assert.equal(await p.evaluate(()=>localStorage.getItem('tso-quality-v081')),'medium');
  await p.locator('#menuBack').click();
  await p.locator('#trainingOpen').click();
  await p.locator('#store').waitFor({state:'visible'});
  await p.locator('#next').click();
  await p.locator('#menu').waitFor({state:'hidden',timeout:30000});
  if(mobile)await p.locator('#touch.active').waitFor({timeout:30000});
  await p.waitForFunction(()=>{const m=document.querySelector('#fpsCounter').textContent.match(/FPS (\d+)/);return m&&Number(m[1])>0;},null,{timeout:30000});
  await p.screenshot({path:'test-results/graphics-'+(mobile?'mobile':'desktop')+'.png',timeout:60000});
  assert.deepEqual(errors,[]);
  console.log('PASS',mobile?'mobile training and fallback assets':'desktop training','frame rendering, graphics settings, saved quality and no browser exceptions');
  await ctx.close();
 }
} finally {await browser.close();}
