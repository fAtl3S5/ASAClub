// Full app regression: Telegram's visible bottom can be above visualViewport's bottom after a keyboard/pan.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
process.env.BASE_URL||='http://127.0.0.1:5177';
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const {openHub}=require('./verify-hockey.cjs');
const base=process.env.BASE_URL.replace(/\/$/,'');
assert(['localhost','127.0.0.1'].includes(new URL(base).hostname));
const out=path.join(__dirname,'../.visual-check/mobile-bars');fs.mkdirSync(out,{recursive:true});
const fixture=JSON.parse(fs.readFileSync(path.join(__dirname,'../.visual-check/manager-locker-fixture.json')));

async function reachable(button, bottom){
  const info=await button.evaluate(el=>{
    const r=el.getBoundingClientRect();
    const layer=el.closest('.lk-dialog-layer');
    return {top:r.top,bottom:r.bottom,height:r.height,visible:[r.top+3,r.bottom-3].every(y=>el.contains(document.elementFromPoint(r.x+r.width/2,y))),
      layer:layer&&{style:layer.getAttribute('style'),height:layer.getBoundingClientRect().height,top:layer.getBoundingClientRect().top,
        computed:{height:getComputedStyle(layer).height,top:getComputedStyle(layer).top}},
      viewport:{native:window.Telegram?.WebApp?.viewportHeight,top:window.visualViewport?.offsetTop,height:window.visualViewport?.height}};
  });
  assert(info.height>=44&&info.bottom<=bottom+1&&info.top>=0&&info.visible,`Hidden action: ${await button.textContent()} ${JSON.stringify(info)} bottom=${bottom}`);
}

(async()=>{
  const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH,
    args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  try {
    for(const [width,height] of [[320,568],[390,844]]){
      const {context,page,errors}=await openHub(browser,{width,tab:'squad',reduced:true});
      await page.setViewportSize({width,height});
      await context.route('https://telegram.org/js/telegram-web-app.js',r=>r.fulfill({contentType:'application/javascript',body:''}));
      await context.addInitScript(({height,width})=>{
        const events={},view=Object.assign(new EventTarget(),{height,width,offsetTop:0,offsetLeft:0,scale:1});
        Object.defineProperty(window,'visualViewport',{value:view,configurable:true});
        window.Telegram={WebApp:{viewportHeight:height,viewportStableHeight:height,initData:'',initDataUnsafe:{},ready(){},expand(){},
          safeAreaInset:{top:0,bottom:0},contentSafeAreaInset:{top:32,bottom:34},
          onEvent(name,fn){(events[name]??=new Set()).add(fn)},offEvent(name,fn){events[name]?.delete(fn)},
          BackButton:{show(){},hide(){},onClick(){},offClick(){}}}};
        window.__setGameViewport=(top,visibleHeight,nativeHeight)=>{
          view.offsetTop=top;view.height=visibleHeight;
          window.Telegram.WebApp.viewportHeight=nativeHeight;
          for(const fn of events.viewportChanged||[])fn();
          view.dispatchEvent(new Event('resize'));
        };
      },{height,width});
      await context.route('**/api/hockey/locker**',r=>r.fulfill({json:{...fixture,starter_given:false,room7_given:false}}));
      for(const kind of ['kit','room']){
        await page.goto(base+'/locker'+(kind==='kit'?'?open=kit':''));
        const frame=page.locator(kind==='kit'?'.lkb-kit':'.lkb-pro:not(.lk-dialog-layer)');
        await frame.waitFor();
        const actions=kind==='kit'?page.locator('.lk-kit-actions > button'):page.getByRole('navigation',{name:'Раздевалка',exact:true}).getByRole('button');
        await actions.first().waitFor();
        assert.equal(await page.getByRole('navigation',{name:'Основная навигация'}).count(),0);
        for(const b of await actions.all())await reachable(b,height-34);
        const top=60,nativeHeight=height-110,visibleHeight=height-120;
        await page.evaluate(args=>window.__setGameViewport(...args),[top,visibleHeight,nativeHeight]);
        await page.waitForFunction(({selector,bottom})=>Math.abs(document.querySelector(selector).getBoundingClientRect().bottom-bottom)<1,
          {selector:kind==='kit'?'.lkb-kit':'.lkb-pro:not(.lk-dialog-layer)',bottom:nativeHeight});
        for(const b of await actions.all())await reachable(b,nativeHeight-34);
        assert.equal(await frame.evaluate(el=>!!el.closest('.main-content')),false,'Fullscreen controls escape the app scrolling container');
        await page.screenshot({path:path.join(out,`${kind}-${width}-native-pan.png`)});
        if(kind==='kit'){
          await page.getByRole('button',{name:'Настроить: Свитер',exact:true}).click();
          const dialog=page.getByRole('dialog',{name:'Настройка: Свитер'});
          await dialog.waitFor();
          assert.equal(await dialog.locator('.lk-dialog-footer > button').count(),2,'Both modal footer actions are present');
          for(const b of await dialog.locator('.lk-dialog-footer > button').all())await reachable(b,nativeHeight-34);
          await page.keyboard.press('Escape');
        } else {
          await page.getByRole('button',{name:/^Магазин/}).click();
          await reachable(page.getByRole('dialog',{name:'Магазин раздевалки'}).getByRole('button',{name:'Закрыть',exact:true}),nativeHeight-34);
          await page.keyboard.press('Escape');
        }
        // Native bridge CSS insets must also work when the boot-time alias has not arrived yet.
        await page.evaluate(()=>{document.documentElement.style.removeProperty('--tg-safe-bottom');document.documentElement.style.setProperty('--tg-content-safe-area-inset-bottom','54px')});
        for(const b of await actions.all())await reachable(b,nativeHeight-54);
      }
      assert.deepEqual(errors,[]);await context.close();
      console.log(`PASS ${width}px: kit/locker actions, native height, visual pan, modal footer, SDK insets, hit targets`);
    }
  } finally {await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
