import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';
import react from '@vitejs/plugin-react';

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_MODULE_PATH || 'playwright');
const root = fileURLToPath(new URL('../', import.meta.url));
const artifacts = path.join(process.env.TEMP || root, 'asa-club-appearance-smoke');
await mkdir(artifacts, {recursive:true});
const server = await createServer({root,configFile:false,envFile:false,plugins:[react()],
  cacheDir:path.join(artifacts,`vite-cache-${process.pid}`),
  optimizeDeps:{entries:['tests/club-appearance.html']},
  define:{'import.meta.env.VITE_API_BASE':'""'},
  server:{host:'127.0.0.1',port:5196,strictPort:false,hmr:false},
});
await server.listen();
const base = server.resolvedUrls.local[0];
const definitions = [
  ['fx_pulse','fx','Пульс','Герб мягко дышит',3,'p'],
  ['fx_shine','fx','Блик','По гербу пробегает блик',4,'s'],
  ['fx_aura','fx','Сияние','Вокруг герба горит свет',5,'a'],
  ['fx_ice','fx','Ледяные искры','Мерцающие кристаллы льда',5,'i'],
  ['fx_neon','fx','Неоновый контур','Бегущий свет по краю герба',6,'n'],
  ['fx_stars','fx','Звёздная пыль','Золотые звёзды вокруг герба',7,'e'],
  ['frame_gold','frame','Золотая рамка','Золотая рамка на всех карточках клуба',6,'g'],
  ['frame_diamond','frame','Алмазная рамка','Холодный блеск алмазных граней',8,'d'],
  ['frame_titanium','frame','Титановая рамка','Стальной кант и точная гравировка',4,'t'],
  ['frame_obsidian','frame','Обсидиан','Тёмный камень и аметистовые акценты',6,'b'],
  ['frame_aurora','frame','Северное сияние','Изумрудные и фиолетовые переливы',7,'l'],
  ['jingle_horn','jingle','Голевая сирена','Мощный гудок настоящей хоккейной арены',2,'h'],
  ['jingle_organ','jingle','Орган арены','Тёплый органный проигрыш без духовых',2,'o'],
  ['jingle_rock','jingle','Рок-рифф','Живая электрогитара, бас и ударные',3,'r'],
  ['jingle_chant','jingle','Кричалка','Голоса болельщиков и аплодисменты хоккейных трибун',3,'c'],
];
let browser;
try {
  browser = await chromium.launch({headless:true,...(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{})});
  for (const width of [320,390,768]) {
    const context=await browser.newContext({viewport:{width,height:844}});
    const page=await context.newPage();
    const errors=[];page.on('pageerror',error=>errors.push(error.message));
    let balance=8, purchases=0, failBuy=false;
    const items=definitions.map(([id,kind,name,about,price,code])=>({id,kind,name,about,price,code,owned:false,equipped:false}));
    const state=()=>({balance,kinds:[{id:'fx',title:'Живой герб'},{id:'frame',title:'Рамка карточек'},{id:'jingle',title:'Гол-песня'}],
      worn:Object.fromEntries(items.filter(i=>i.equipped).map(i=>[i.kind,i.code])),items});
    await page.addInitScript(()=>localStorage.setItem('hk-sound-prefs',JSON.stringify({sfx:false,arena:false,music:false,volume:0})));
    await page.route('**/*',async route=>{
      const u=new URL(route.request().url());
      if(u.origin!==new URL(base).origin) return route.abort();
      if(!u.pathname.startsWith('/api/')) return route.continue();
      if(u.pathname==='/api/hockey/club/looks') return route.fulfill({json:state()});
      if(u.pathname==='/api/hockey/club') return route.fulfill({json:{
        name:'Северные волки',city:'Новосибирск',emblem:'wolf',crest:`shield:plain:${Object.values(state().worn).join('')}`,
        color1:'navy',color2:'ice',color1_hex:'#142744',color2_hex:'#c2eeff',created:true,
        colors:{navy:'#142744',ice:'#c2eeff',red:'#bb1938'},emblems:['wolf','shield'],crests:['shield'],
      }});
      const match=u.pathname.match(/\/club\/looks\/([^/]+)\/(buy|wear)$/);
      if(match){
        const item=items.find(i=>i.id===match[1]);
        assert(item);
        if(match[2]==='buy'){
          if(failBuy) return route.fulfill({status:503,json:{detail:'Не удалось подтвердить покупку'}});
          if(!item.owned){assert(balance>=item.price);balance-=item.price;item.owned=true;purchases++;}
        }
        for(const other of items) if(other.kind===item.kind) other.equipped=false;
        item.equipped=match[2]==='buy' || route.request().postDataJSON().on;
        return route.fulfill({json:state()});
      }
      return route.fulfill({status:404,json:{detail:'Offline fixture'}});
    });
    await page.goto(base+'tests/club-appearance.html?clubSection=looks');
    await page.getByText('Голевая сирена',{exact:true}).first().waitFor();
    assert.equal(await page.getByRole('navigation',{name:'Настройки клуба'}).getByRole('button').count(),4);
    assert.equal(await page.locator('.hm-club-appearance').evaluate(e=>e.textContent.includes('◆')),false,'No ambiguous diamond glyph prices');
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,'Mobile horizontal overflow');
    const cosmeticRows=page.locator('.hm-club-look-card:not(.has-sound)');
    assert.equal(await cosmeticRows.count(),11,'Six crest effects and five frames');
    for(const row of await cosmeticRows.all()){
      const geometry=await row.evaluate(el=>{
        const box=el.getBoundingClientRect(), copy=el.querySelector('.hm-club-look-copy').getBoundingClientRect();
        const button=el.querySelector('button').getBoundingClientRect();
        return {sameRow:button.top<copy.bottom && button.bottom>copy.top,
          rightOfText:button.left>=copy.right,inside:button.right<=box.right,
          touchHeight:button.height,overflow:el.scrollWidth>el.clientWidth};
      });
      assert(geometry.sameRow && geometry.rightOfText && geometry.inside,'Buy stays to the right of its description');
      assert(geometry.touchHeight>=44 && !geometry.overflow,'Compact cards retain touch targets and fit');
    }
    const newOrnaments=page.locator('.hm7-crest-ice-star, .hm7-crest-neon-trace, .hm7-crest-star');
    assert(await newOrnaments.count()>0);
    await page.emulateMedia({reducedMotion:'reduce'});
    assert(await newOrnaments.evaluateAll(elements=>elements.every(el=>getComputedStyle(el).animationName==='none')),
      'New crest effects respect reduced motion');
    await page.emulateMedia({reducedMotion:'no-preference'});
    await page.screenshot({path:path.join(artifacts,`looks-${width}.png`),animations:'disabled'});
    await page.getByRole('heading',{name:/Рамка карточек/}).scrollIntoViewIfNeeded();
    await page.screenshot({path:path.join(artifacts,`frames-${width}.png`),animations:'disabled'});
    await page.getByRole('heading',{name:/Гол-песня/}).scrollIntoViewIfNeeded();
    await page.screenshot({path:path.join(artifacts,`sounds-${width}.png`),animations:'disabled'});
    // Preview is an explicit user action and must work with saved game sound disabled.
    const prefs=await page.evaluate(()=>window.clubAppearanceTest.sound.soundPrefs.get());
    for(const name of ['Голевая сирена','Орган арены','Рок-рифф','Кричалка']){
      const row=page.locator('.hm-club-look-card').filter({hasText:name});
      await row.getByRole('button',{name:/Слушать|Послушать/}).click();
      await row.getByRole('button',{name:/Остановить/}).waitFor();
      await row.getByRole('button',{name:/Остановить/}).click();
    }
    assert.deepEqual(await page.evaluate(()=>window.clubAppearanceTest.sound.soundPrefs.get()),prefs);
    const pulse=page.locator('.hm-club-look-card').filter({hasText:'Герб мягко дышит'});
    await pulse.getByRole('button',{name:/Купить/}).click();
    assert.equal(purchases,0,'Opening confirmation must not spend currency');
    const dialog=page.getByRole('dialog');
    await dialog.waitFor();
    await page.screenshot({path:path.join(artifacts,`confirm-${width}.png`),animations:'disabled'});
    const footer=await dialog.locator('.lk-dialog-footer').boundingBox();
    assert(footer && footer.y>=0 && footer.y+footer.height<=844,'Purchase actions stay within viewport');
    failBuy=true;
    await dialog.getByRole('button',{name:/Купить/}).click();
    await dialog.getByRole('alert').waitFor();
    assert.equal(purchases,0);
    failBuy=false;
    await dialog.getByRole('button',{name:/Купить/}).click();
    await dialog.waitFor({state:'hidden'});
    assert.equal(purchases,1);assert.equal(balance,5);
    await pulse.getByRole('button',{name:/Отключить/}).click();
    await pulse.getByRole('button',{name:/Надеть|Применить|Выбрать/}).waitFor();
    assert.equal(balance,5,'Equipping changes must be free');
    await page.locator('.hm-club-look-card').filter({hasText:'Золотая рамка'}).getByRole('button',{name:/Купить/}).click();
    await page.getByRole('dialog').getByText(/Не хватает/).waitFor();
    await page.keyboard.press('Escape');
    assert.equal(await page.getByRole('dialog').count(),0);
    // New frame purchases affect owned cards immediately, survive reload and never leak to opponents or store cards.
    balance=40;
    await page.reload();
    for(const [name,code] of [['Алмазная рамка','d'],['Титановая рамка','t'],['Обсидиан','b'],['Северное сияние','l']]){
      await page.locator('.hm-club-look-card').filter({hasText:name}).getByRole('button',{name:/Купить/}).click();
      await page.getByRole('dialog').getByRole('button',{name:/Купить/}).click();
      await page.getByRole('dialog').waitFor({state:'hidden'});
      await page.locator('#own-card .pc8').evaluate((el,want)=>{
        if(el.getAttribute('data-club-frame')!==want) throw Error('Purchased frame did not reach owned card');
      },code);
      assert.equal(await page.locator('#opponent-card .pc8').getAttribute('data-club-frame'),'g');
      assert.equal(await page.locator('#store-card .pc8').getAttribute('data-club-frame'),'');
    }
    await page.reload();
    await page.locator('#own-card .pc8[data-club-frame="l"]').waitFor();
    assert.equal(await page.locator('[data-look-kind="frame"] .hm-club-look-equip[aria-pressed="true"]').count(),1);
    const framePanel=page.getByRole('region',{name:'Проверка рамок'});
    await framePanel.scrollIntoViewIfNeeded();
    await page.locator('#own-card .pc8[data-motion="on"]').waitFor();
    await page.evaluate(()=>document.documentElement.dataset.lowPower='1');
    assert.equal(await page.locator('#own-card .hm7-frame-northern-light').evaluate(el=>getComputedStyle(el).animationName),'none',
      'Visible aurora frame stops animating in low-power mode');
    await page.evaluate(()=>delete document.documentElement.dataset.lowPower);
    await framePanel.screenshot({path:path.join(artifacts,`applied-frames-${width}.png`),animations:'disabled'});
    await page.getByRole('button',{name:'Слушать: Кричалка',exact:true}).click();
    await page.waitForFunction(()=>window.clubAppearanceTest.sound.soundDebug().preview==='c');
    await page.getByRole('navigation',{name:'Настройки клуба'}).getByRole('button',{name:/Команда/}).click();
    assert.equal(await page.evaluate(()=>window.clubAppearanceTest.sound.soundDebug().preview),null,'Leaving appearance stops the sound');
    assert.deepEqual(errors,[]);
    console.log(`PASS ${width}px: inline purchases, 11 cosmetics, all sounds, purchase/error/equip, live and persisted card frames, no frame leaks`);
    await context.close();
  }
  console.log(`Artifacts: ${artifacts}`);
} finally { await browser?.close(); await server.close(); }
