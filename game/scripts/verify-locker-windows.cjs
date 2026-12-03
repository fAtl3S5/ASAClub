// Local UI regression; every account request is mocked, including purchases.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
process.env.BASE_URL||='http://127.0.0.1:5177';
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const {openHub,hOverflow}=require('./verify-hockey.cjs');
const base=process.env.BASE_URL.replace(/\/$/,'');
assert.ok(['localhost','127.0.0.1'].includes(new URL(base).hostname),'Local QA only');
const out=path.join(__dirname,'..','.visual-check');
const lockerFixture=JSON.parse(fs.readFileSync(path.join(out,'manager-locker-fixture.json'),'utf8'));
const houseFixture=JSON.parse(fs.readFileSync(path.join(out,'manager-house-fixture.json'),'utf8'));
const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms));

async function start(browser,width,height,safeTop=92,house=false,sceneDebug=true){
 const s=await openHub(browser,{width,tab:'squad',reduced:true,coins:50000});
 await s.page.setViewportSize({width,height});s.page.setDefaultTimeout(30000);
 const state=structuredClone(house?houseFixture:lockerFixture),writes=[];
 state.coins=50000;state.crystals=50;state.starter_given=false;state.room7_given=false;
 const itemId=house?'h_armchair':'lk_coach_chair',space=house?'house:living':'locker';
 const placed={id:900,item_id:itemId,place:'floor',cx:5,cz:3,rot:0,wall:null,color:'',level:1,space,gift:false};
 state.placed=[placed,...Array.from({length:10},(_,i)=>({...placed,id:1000+i,cx:null,cz:null}))];
 let failNextGet=false;
 await s.context.route('https://telegram.org/js/telegram-web-app.js',route=>route.fulfill({contentType:'application/javascript',body:'/* Telegram bridge is mocked by this test. */'}));
 await s.context.addInitScript(({safeTop,height})=>{
  const listeners=new Set(),events={};
  window.__nativeBack=()=>[...listeners].forEach(fn=>fn());
  window.Telegram={WebApp:{viewportHeight:height,initData:'',initDataUnsafe:{},ready(){},expand(){},
   onEvent(name,fn){(events[name]??=new Set()).add(fn)},offEvent(name,fn){events[name]?.delete(fn)},
   BackButton:{isVisible:false,show(){this.isVisible=true},hide(){this.isVisible=false},onClick(fn){listeners.add(fn)},offClick(fn){listeners.delete(fn)}}}};
  document.addEventListener('DOMContentLoaded',()=>{
   document.documentElement.style.setProperty('--tg-safe-top',`${safeTop}px`);document.documentElement.style.setProperty('--tg-safe-bottom','34px');
   for(const [edge,size]of [['top',safeTop],['bottom',34]]){const el=document.createElement('div');el.id=`qa-native-${edge}`;Object.assign(el.style,{position:'fixed',left:0,right:0,[edge]:0,height:`${size}px`,zIndex:2147483647,background:'#101828',color:'#9babc1',font:'10px sans-serif',display:'grid',placeItems:'center'});el.textContent=`Telegram ${edge}`;document.body.append(el)}
  });
 },{safeTop,height});
 await s.context.route('**/api/hockey/locker**',async route=>{
  const req=route.request(),p=new URL(req.url()).pathname;
  if(req.method()==='GET'){
   if(failNextGet){failNextGet=false;return route.fulfill({status:503,json:{detail:'QA temporary refresh failure'}})}
   return route.fulfill({json:state});
  }
  const b=req.postDataJSON(),write={path:p,body:b};writes.push(write);await pause(200);
  if(p.endsWith('/room/size')){
   assert.equal(b.to_level,state.room.size_level+1);const size=state.room.sizes.find(x=>x.level===b.to_level);
   state.coins-=size.price;Object.assign(state.room,{size_level:size.level,w:size.w,d:size.d});
  }else if(p.endsWith('/room/wall')){state.room.wall_color=b.color;}
  else if(p.endsWith('/room/look')){const look=state.room.looks.find(x=>x.id===b.id);if(look&&!look.owned){state.coins-=look.price;state.crystals-=look.crystals;look.owned=true}state.room[{wall:'wall_finish',ceiling:'ceiling',light:'light'}[b.slot]]=b.id;}
  else if(p.endsWith('/room/floor')){state.room.floor_item=b.item_id;}
  else if(p.endsWith('/place/buy')){
   const item=state.catalog.find(i=>i.id===b.item_id);state.coins-=item.price;state.crystals-=item.crystals;
   state.placed.push({...placed,...b,id:2000+writes.length,place:item.place,level:1});
  }else if(/\/place\/\d+\/upgrade$/.test(p)){
   const row=state.placed.find(x=>x.id===Number(p.split('/').at(-2))),item=state.catalog.find(x=>x.id===row.item_id);
   const upgrade=item.upgrades.find(x=>x.level===row.level+1);row.level++;state.coins-=upgrade.price;state.crystals-=upgrade.crystals;
  }else if(/\/place\/\d+\/color$/.test(p)){state.placed.find(x=>x.id===Number(p.split('/').at(-2))).color=b.color;}
  else if(/\/place\/\d+\/store$/.test(p)){Object.assign(state.placed.find(x=>x.id===Number(p.split('/').at(-2))),{cx:null,cz:null});}
  else if(/\/place\/\d+\/move$/.test(p)){Object.assign(state.placed.find(x=>x.id===Number(p.split('/').at(-2))),b);}
  else if(/\/place\/\d+\/sell$/.test(p)){state.placed=state.placed.filter(x=>x.id!==Number(p.split('/').at(-2)));}
  else return route.fulfill({status:409,json:{detail:`Unexpected QA write ${p}`}});
  return route.fulfill({json:{ok:true,coins:state.coins,crystals:state.crystals}});
 });
 await s.page.goto(`${base}/${house?'house':'locker'}?tier=0`);
 await s.page.getByRole('navigation',{name:house?'Дом':'Раздевалка',exact:true}).waitFor();
 await s.page.waitForFunction(debug=>document.querySelector('.lk-scene')?.dataset.ready==='1'&&(!debug||window.__locker?.renderer.info.render.frame>0),sceneDebug,{timeout:45000});
 return {...s,state,writes,placed,safeTop,failRefresh:()=>{failNextGet=true}};
}
async function visibleHit(locator,safeTop){
 const b=await locator.evaluate(el=>{const r=el.getBoundingClientRect(),hit=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);return{top:r.top,bottom:r.bottom,left:r.left,right:r.right,width:r.width,height:r.height,hit:!!hit&&el.contains(hit),innerWidth,innerHeight}});
 assert.ok(b.top>=safeTop-1&&b.bottom<=b.innerHeight-34+1&&b.left>=0&&b.right<=b.innerWidth,`Control inside safe viewport: ${JSON.stringify(b)}`);
 assert.equal(b.hit,true,'Control is not covered');return b;
}
async function dialogCheck(page,label,safeTop){
 const dialog=page.getByRole('dialog',{name:label,exact:true});await dialog.waitFor();
 await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
 const panel=await dialog.boundingBox();assert.ok(panel.y>=safeTop&&panel.y+panel.height<=await page.evaluate(()=>innerHeight-34));
 await visibleHit(dialog.getByRole('button',{name:'Закрыть',exact:true}),safeTop);
 assert.equal(await hOverflow(page),0);assert.equal(await page.evaluate(()=>document.body.style.overflow),'hidden');
 await dialog.getByRole('button',{name:'Закрыть',exact:true}).focus();await page.keyboard.press('Shift+Tab');
 assert.equal(await dialog.evaluate(el=>el.contains(document.activeElement)),true,'Focus wraps within the window');
 await page.keyboard.press('Tab');assert.equal(await dialog.getByRole('button',{name:'Закрыть',exact:true}).evaluate(el=>el===document.activeElement),true);
 return dialog;
}
async function selectChair(s){
 await s.page.locator('.lkb-toast.ok').waitFor({state:'detached'});
 await s.page.waitForFunction(()=>document.querySelector('.lk-scene')?.dataset.ready==='1'&&window.__locker?.renderer.info.render.frame>0,null,{timeout:45000});
 await s.page.waitForFunction(()=>{const h=window.__locker;return document.querySelector('.lk-scene')?.dataset.rendering==='active'&&h&&Math.abs(h.goal.dist-h.cam.dist)<.001&&Math.abs(h.goal.target.x-h.cam.target.x)+Math.abs(h.goal.target.z-h.cam.target.z)<.001});
 const point=await s.page.evaluate(row=>{const h=window.__locker,r=h.renderer.domElement.getBoundingClientRect();const p=h.camera.position.clone().set(row.cx+.5,.55,row.cz+.5).project(h.camera);return{x:r.x+(p.x+1)*r.width/2,y:r.y+(1-p.y)*r.height/2}},s.placed);
 await s.page.touchscreen.tap(point.x,point.y);
 return s.page.getByRole('dialog',{name:s.state.catalog.find(i=>i.id===s.placed.item_id).name,exact:true});
}

async function main(){
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const results=[];let lastPage;
 try{
  for(const [width,height,safeTop]of [[320,568,92],[390,844,92],[320,390,32]]){
   console.log(`Checking locker windows ${width}x${height}`);
   const s=await start(browser,width,height,safeTop),{page,writes,state}=s;lastPage=page;
   const nav=page.getByRole('navigation',{name:'Раздевалка',exact:true});
   for(const b of await nav.getByRole('button').all())await visibleHit(b,safeTop);
   for(const b of await page.getByRole('group',{name:'Камера',exact:true}).getByRole('button').all())if(await b.isVisible())await visibleHit(b,safeTop);
   for(const b of await page.getByRole('group',{name:'Развитие раздевалки',exact:true}).getByRole('button').all())if(await b.isVisible())await visibleHit(b,safeTop);
   await page.screenshot({path:path.join(out,`locker-windows-${width}x${height}-room.png`)});
   const shopButton=nav.getByRole('button',{name:/^Магазин/});await shopButton.click();
   let dialog=await dialogCheck(page,'Магазин раздевалки',safeTop);
   if(width===390){
    await page.setViewportSize({width,height:390});
    await page.waitForFunction(()=>{const el=document.querySelector('.lk-dialog-panel');return el&&el.getBoundingClientRect().bottom<=innerHeight-34});
    await visibleHit(dialog.getByRole('button',{name:'Закрыть',exact:true}),safeTop);
    await page.screenshot({path:path.join(out,'locker-windows-390-resized.png')});
    await page.setViewportSize({width,height});
    await page.waitForFunction(height=>parseFloat(document.querySelector('.lk-dialog-layer')?.style.getPropertyValue('--lk-dialog-height'))===height,height);
   }
   await dialog.getByRole('tab',{name:'Мебель',exact:true}).click();
   await dialog.locator('.lk-dialog-body').evaluate(el=>{el.scrollTop=el.scrollHeight});
   await visibleHit(dialog.locator('.lkb-row-main').last(),safeTop);
   await page.screenshot({path:path.join(out,`locker-windows-${width}x${height}-shop.png`)});
   await page.keyboard.press('Escape');await dialog.waitFor({state:'detached'});
   assert.equal(await shopButton.evaluate(el=>el===document.activeElement),true,'Focus returns to opener');assert.equal(writes.length,0);
   await nav.getByRole('button',{name:/^Склад/}).click();dialog=await dialogCheck(page,'Склад',safeTop);
   await dialog.getByRole('button',{name:'Продать',exact:true}).first().click();
   let confirm=await dialogCheck(page,'Продать со склада?',safeTop);
   assert.equal(await page.locator('.lk-dialog-layer[inert]').count(),1,'Lower window is inert');
   await page.keyboard.press('Escape');await confirm.waitFor({state:'detached'});await dialog.waitFor();
   assert.equal(await page.locator('.lk-dialog-layer').count(),1,'Escape closes only the top window');
   await dialog.getByRole('button',{name:'Продать',exact:true}).first().click();
   await dialogCheck(page,'Продать со склада?',safeTop);
   await page.evaluate(()=>window.__nativeBack());await page.getByRole('dialog',{name:'Продать со склада?',exact:true}).waitFor({state:'detached'});
   assert.equal(await page.locator('.lk-dialog-layer').count(),1,'Native Back closes only the top window');
   await page.evaluate(()=>window.__nativeBack());await dialog.waitFor({state:'detached'});assert.equal(writes.length,0);
   await nav.getByRole('button',{name:/^Интерьер/}).click();dialog=await dialogCheck(page,'Комната',safeTop);
   const grow=dialog.locator('[data-act="size"]');await visibleHit(grow,safeTop);
   await page.screenshot({path:path.join(out,`locker-windows-${width}x${height}-interior.png`)});
   const coins=state.coins;await grow.evaluate(el=>{el.click();el.click()});await page.waitForFunction(()=>document.querySelector('[data-act="size"]')?.textContent.includes('16×10'));
   assert.equal(writes.length,1,'Size double click writes once');assert.equal(state.coins,coins-1500);
   for(const name of ['Стены','Пол','Потолок','Свет','Уют']){await dialog.getByRole('tab',{name,exact:true}).click();await dialog.locator('.lk-dialog-body').evaluate(el=>{el.scrollTop=el.scrollHeight});assert.equal(await hOverflow(page),0)}
   await page.keyboard.press('Escape');
   if(height>400){
    const chair=await selectChair(s);await chair.waitFor();assert.equal(writes.length,1,'Opening an item cannot trigger a control under the original finger');await dialogCheck(page,await chair.getAttribute('aria-label')||state.catalog.find(i=>i.id===s.placed.item_id).name,safeTop);
    for(const b of await chair.locator('.lk-dialog-footer button').all())await visibleHit(b,safeTop);
    await page.screenshot({path:path.join(out,`locker-windows-${width}x${height}-item.png`)});
    await chair.getByRole('button',{name:'Продать',exact:true}).focus();await page.keyboard.press('Enter');confirm=page.getByRole('dialog',{name:'Продать?',exact:true});await confirm.waitFor();
    await confirm.getByRole('button',{name:'Отмена',exact:true}).focus();await page.keyboard.press('Space');await chair.waitFor();assert.equal(await page.locator('.lk-dialog-layer').count(),1,'Keyboard Enter and Space remain usable');
    await chair.getByRole('radio',{name:'Красный',exact:true}).tap();await page.waitForFunction(()=>document.querySelector('[aria-label="Красный"]')?.getAttribute('aria-checked')==='true');assert.equal(writes.length,2,'A new deliberate colour tap writes once');
    await chair.getByRole('button',{name:'На склад',exact:true}).click();await chair.waitFor({state:'detached'});assert.equal(writes.length,3,JSON.stringify(writes));
    await shopButton.click();dialog=await dialogCheck(page,'Магазин раздевалки',safeTop);await dialog.getByRole('tab',{name:'Шкафы',exact:true}).click();
    await dialog.getByRole('button',{name:/^Стальные шкафы: поставить/}).click();await dialog.waitFor({state:'detached'});assert.equal(writes.length,3,'Preview is free');
    const place=page.locator('.lkb-buildbar').getByRole('button',{name:/Поставить/});await visibleHit(place,safeTop);await place.evaluate(el=>{el.click();el.click()});
    await page.locator('.lkb-buildbar').waitFor({state:'detached'});assert.equal(writes.length,4,'Placement double click writes once');
    await nav.getByRole('button',{name:/^Интерьер/}).click();dialog=page.getByRole('dialog',{name:'Комната',exact:true});
    s.failRefresh();await dialog.locator('[data-act="size"]').click();await page.getByText('Изменение сохранено. Обновите комнату, чтобы продолжить.',{exact:true}).waitFor();
    if(await dialog.count())await page.keyboard.press('Escape');
    const count=writes.length;await nav.getByRole('button',{name:/^Магазин/}).click();dialog=page.getByRole('dialog',{name:'Магазин раздевалки',exact:true});
    assert.equal(await dialog.locator('.lkb-row-main').first().isDisabled(),true,'Stale refresh state blocks purchases');assert.equal(writes.length,count);
    await page.keyboard.press('Escape');await page.getByRole('button',{name:'Обновить',exact:true}).click();
   }
   assert.deepEqual(s.errors,[]);results.push({width,height,safeTop,writes:writes.length});await s.context.close();
  }
  const s=await start(browser,320,568,92,true);lastPage=s.page;
  await s.page.getByRole('navigation',{name:'Дом',exact:true}).getByRole('button',{name:'Магазин',exact:true}).click();
  await dialogCheck(s.page,'Магазин дома',92);await s.page.keyboard.press('Escape');
  const chair=await selectChair(s);await chair.waitFor();for(const b of await chair.locator('.lk-dialog-footer button').all())await visibleHit(b,92);
  await s.page.getByRole('button',{name:'Перенести',exact:true}).click();await s.page.locator('.lkb-buildbar').waitFor();assert.equal(s.writes.length,0,'House move preview is free');assert.deepEqual(s.errors,[]);
  await s.page.screenshot({path:path.join(out,'locker-windows-house-320.png')});await s.context.close();
  fs.writeFileSync(path.join(out,'locker-windows-report.json'),JSON.stringify({results,house:'pass',stack:'pass',guards:'pass'},null,2));console.log(JSON.stringify({results,house:'pass',stack:'pass',guards:'pass'}));
 }catch(error){if(lastPage&&!lastPage.isClosed())await lastPage.screenshot({path:path.join(out,'locker-windows-failure.png')}).catch(()=>{});throw error}finally{await browser.close()}
}
module.exports={start,dialogCheck,visibleHit};
if(require.main===module)main().catch(e=>{console.error(e);process.exitCode=1});
