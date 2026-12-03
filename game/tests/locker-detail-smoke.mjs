import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';
import react from '@vitejs/plugin-react';
const require=createRequire(import.meta.url);
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||process.env.PLAYWRIGHT_MODULE_PATH||'playwright');
const root=fileURLToPath(new URL('../',import.meta.url));
const artifacts=path.join(process.env.TEMP||root,'asa-locker-detail');
await mkdir(artifacts,{recursive:true});
const server=await createServer({root,configFile:false,envFile:false,plugins:[react()],
 cacheDir:path.join(artifacts,`vite-cache-${process.pid}`),optimizeDeps:{entries:['tests/locker-detail.html']},
 server:{host:'127.0.0.1',port:5213,strictPort:false,hmr:false}});
await server.listen();let browser;
try{
 browser=await chromium.launch({headless:true,...(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{}),args:['--enable-unsafe-swiftshader']});
 for(const [width,tier] of [[320,0],[390,2]]){
  const page=await browser.newPage({viewport:{width,height:740},deviceScaleFactor:2});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(server.resolvedUrls.local[0]+`tests/locker-detail.html?still=1&tier=${tier}`);
  await page.waitForFunction(()=>document.querySelector('.lk-scene')?.dataset.ready==='1');
  assert.equal(await page.locator('.lk-scene').getAttribute('data-webgl'),'active');
  await page.screenshot({path:path.join(artifacts,`room-${width}.png`)});
  const start=Number(await page.locator('.lk-scene').getAttribute('data-yaw'));
  const views=new Set();
  for(let turn=0;turn<4;turn++){
   await page.getByRole('button',{name:'Повернуть',exact:true}).click();
   await page.waitForFunction(()=>Math.abs(window.__locker.cam.yaw-window.__locker.goal.yaw)<0.02);
   views.add(await page.locator('.lk-scene').getAttribute('data-cut'));
   const status=await page.evaluate(()=>({err:window.__locker.renderer.getContext().getError(),calls:window.__locker.renderer.info.render.calls}));
   assert.equal(status.err,0,'rotation must not generate WebGL errors');assert(status.calls<180,`room calls: ${status.calls}`);
  }
  assert.equal(views.size,4,'every corner must remain accessible');
  const fullTurn=await page.evaluate(()=>window.__locker.cam.yaw);
  assert(Math.abs(Math.cos(fullTurn)-Math.cos(start))<0.03,'four corner turns return to the original direction');
  await page.getByRole('button',{name:'Новые предметы'}).click();
  await page.waitForFunction(()=>document.querySelector('.lk-scene')?.dataset.items==='6');
  for(let i=0;i<2;i++) await page.getByRole('button',{name:'Ближе',exact:true}).click();
  await page.waitForTimeout(300);
  await page.screenshot({path:path.join(artifacts,`new-items-${width}.png`)});
  const geometry=await page.evaluate(()=>{
   const r=window.__locker;let bad=false;
   r.scene.traverse(o=>{if(o.isMesh){const a=o.geometry.attributes.position?.array;if(a&&Array.from(a).some(v=>!Number.isFinite(v)))bad=true;}});
   return {bad,calls:r.renderer.info.render.calls,triangles:r.renderer.info.render.triangles,err:r.renderer.getContext().getError()};
  });
  assert.equal(geometry.bad,false);assert.equal(geometry.err,0);assert(geometry.triangles<160000);assert(geometry.calls<180);
  // The same camera can be dragged on a phone without losing the cutaway view.
  const yaw=await page.evaluate(()=>window.__locker.cam.yaw);
  await page.mouse.move(width*0.3,400);await page.mouse.down();await page.mouse.move(width*0.75,420,{steps:12});await page.mouse.up();
  await page.waitForFunction(old=>Math.abs(window.__locker.cam.yaw-old)>0.1,yaw);
  assert.deepEqual(errors,[]);console.log(JSON.stringify({width,tier,...geometry}));await page.close();
 }
 console.log(`Locker room rendering and mobile rotation passed. Screenshots: ${artifacts}`);
}finally{await browser?.close();await server.close();}
