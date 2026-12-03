// Local fixtures only: purchases never touch real accounts.
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), os = require('node:os');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || path.join(os.homedir(), '.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright'));
const base = process.env.BASE_URL || 'http://127.0.0.1:5173';
assert.ok(['localhost','127.0.0.1'].includes(new URL(base).hostname));
const out = path.join(__dirname, '../.visual-check/companion-store');
const keys = ['hockey_robot','polar_bear','cyber_husky','snow_owl','arctic_fox','goalie_penguin','orbit_drone','northern_lynx'];
const titles = ['Хоккейный робот','Полярный страж','Хаски Вольт','Полярная сова','Арктическая лиса','Пингвин Блок','Дрон Пульс','Северная рысь'];
const variants = {skin:['neon','royal','crimson','solar','glacier','graphite'], accessory:['visor','medal','captain','scarf','headset','jetpack'], bowl:['titanium','aurora','champion','carbon','porcelain','pulse']};
const labels = {skin:'Раскраски',accessory:'Атрибутика',bowl:'Миски'};
const pets=[], products=keys.map((key,i)=>({key,title:titles[i],description:'Напарник ASA',kind:'pet',owned:false,price_coins:750,theme:null}));
for(const [slot, values] of Object.entries(variants)) for(const v of values) products.push({key:'pet_'+slot+'_'+v,title:v.toUpperCase(),description:'Коллекционный предмет ASA',kind:'pet_'+slot,slot,visual:v,owned:false,price_coins:300,theme:null});
let selectedKey=null, browser, coins=30000;
const appearance=()=>{const p=pets.find(p=>p.key===selectedKey);return {pack_key:null,theme:null,pet_owned:pets.length>0,pet_key:selectedKey,pet_name:p?.name,pet_equipped:!!selectedKey,pet_last_fed_at:null,pet_next_feed_at:null,pet_can_feed:p?.can_feed||false,pet_bond_xp:p?.bond_xp||0,pet_bond_level:p?.level||0,pet_level_xp:10,pet_next_level_xp:60,pet_mood:'рад',pet_skin_key:p?.skin_key,pet_accessory_key:p?.accessory_key,pet_bowl_key:p?.bowl_key};};
(async()=>{
  fs.mkdirSync(out,{recursive:true});browser=await chromium.launch();
  const page=await browser.newPage({viewport:{width:390,height:900},reducedMotion:'reduce'}), errors=[], missing=[];
  page.on('pageerror',e=>errors.push(e.message));page.on('response',r=>{if(r.status()>=400) missing.push(r.url());});
  await page.route('**/*',route=>{
    const req=route.request(),url=new URL(req.url()),p=url.pathname,ok=json=>route.fulfill({json});
    if(url.origin!==new URL(base).origin)return route.abort();
    if(!p.startsWith('/api/'))return route.continue();
    if(req.method()==='POST'){
      const b=req.postDataJSON();
      if(p==='/api/shop-collection/buy'){
        const item=products.find(p=>p.key===b.product_key);assert.ok(!item.owned);item.owned=true;coins-=item.price_coins;
        if(item.kind==='pet')pets.push({key:item.key,name:item.title,level:1,bond_xp:0,can_feed:true,level_xp:0,next_level_xp:60,skin_key:null,accessory_key:null,bowl_key:null});
        return ok({appearance:appearance()});
      }
      if(p==='/api/shop-collection/pet'){
        const pet=pets.find(p=>p.key===b.product_key);assert.ok(pet);
        if('name' in b)pet.name=b.name;
        if('equipped' in b)selectedKey=b.equipped?pet.key:null;
        return ok({appearance:appearance()});
      }
      if(p==='/api/shop-collection/pet/gear'){
        const pet=pets.find(p=>p.key===b.pet_key);assert.ok(pet);pet[b.slot+'_key']=b.product_key;return ok({appearance:appearance()});
      }
      if(p==='/api/shop-collection/pet/feed'){const pet=pets.find(p=>p.key===b.product_key);assert.ok(pet.can_feed);pet.can_feed=false;pet.bond_xp+=10;return ok({appearance:appearance()});}
      throw Error('Unexpected write '+p);
    }
    if(p==='/api/shop-collection')return ok({coins,pets,products:products.map(p=>({...p,equipped:p.key===selectedKey})),appearance:appearance()});
    if(p==='/api/shop-collection/pet/leaderboard')return ok(pets.map((p,i)=>({rank:i+1,user_id:i?i+10:7,athlete_name:'Атлет '+i,pet_key:p.key,pet_name:p.name,bond_xp:p.bond_xp,level:p.level})));
    if(p==='/api/me')return ok({tg_id:7,profile_name:'Алексей',coins,total_xp:500,current_rank:'Игрок',streak_days:5});
    if(p==='/api/premium/discounts')return ok({coins,steps:[],can_request:true,pending:null});
    if(p==='/api/economy')return ok({crystals:{available:false,balance:0}});
    return ok([]);
  });
  await page.goto(base+'/shop?tab=pet');await page.locator('.pc-pet-tile').last().waitFor();
  await page.locator('#asa-startup').waitFor({state:'hidden'});
  await page.locator('.asa-session-splash').waitFor({state:'hidden'});
  assert.equal(await page.locator('canvas').count(),0,'compact catalog uses lightweight portraits');
  for(let i=0;i<keys.length;i++){
    await page.getByRole('button',{name:'Открыть: '+titles[i],exact:true}).click();
    let dialog=page.getByRole('dialog');await dialog.locator('.pc-live canvas').waitFor();
    await dialog.getByRole('button',{name:'750 монет',exact:true}).click();
    await page.getByRole('button',{name:'Подтвердить покупку',exact:true}).click();
    await dialog.getByLabel('Имя компаньона',{exact:true}).fill('Напарник '+i);
    await dialog.getByRole('button',{name:'Сохранить имя',exact:true}).click();
    await dialog.getByText('Имя сохранено',{exact:true}).waitFor();
    if(i===0){await dialog.getByRole('button',{name:'На Главную',exact:true}).click();await dialog.getByText('Компаньон выбран',{exact:true}).waitFor();}
    assert.equal(selectedKey,'hockey_robot');
    await dialog.getByRole('button',{name:'Покормить',exact:true}).click();await dialog.getByRole('button',{name:'Уже сыт',exact:true}).waitFor();
    assert.equal(pets[i].bond_xp,10);
    if(i===2)await page.screenshot({path:path.join(out,'detail-390.png')});
    await dialog.getByRole('button',{name:'Закрыть',exact:true}).click();
  }
  await page.reload();await page.getByText('Напарник 7',{exact:true}).waitFor();
  for(const width of [320,390,1280]){
    await page.setViewportSize({width,height:900});await page.locator('.pc-heading').evaluate(el=>el.scrollIntoView({block:'start'}));
    await page.screenshot({path:path.join(out,'catalog-'+width+'.png')});
    const card=await page.locator('.pc-pet-tile').first().boundingBox();assert.ok(card.height<245,'compact tile');
    const first=await page.locator('.pc-pet-tile').first().boundingBox(),second=await page.locator('.pc-pet-tile').nth(1).boundingBox();assert.equal(first.y,second.y,'at least two columns');
  }
  await page.setViewportSize({width:390,height:900});
  await page.getByRole('tab',{name:'Оформление',exact:true}).click();
  for(const key of keys){
    await page.locator('#gear-companion').selectOption(key);
    for(const skin of variants.skin){
      const img=page.locator('[data-product-key="pet_skin_'+skin+'"] img');
      assert.ok((await img.getAttribute('src')).endsWith(key+'-pet_skin_'+skin+'.webp'));
      assert.equal(await img.evaluate(el=>getComputedStyle(el).filter),'none');
    }
  }
  await page.locator('#gear-companion').selectOption('cyber_husky');
  const hashes=new Set();
  for(const [slot,values] of Object.entries(variants)){
    await page.getByRole('tab',{name:labels[slot],exact:true}).click();assert.equal(await page.locator('.pc-gear').count(),6);
    for(const visual of values){
      const row=page.locator('[data-product-key="pet_'+slot+'_'+visual+'"]');
      await row.getByRole('button',{name:'Примерить: '+visual.toUpperCase(),exact:true}).click();
      const dialog=page.getByRole('dialog');await dialog.locator('.companion-3d[data-webgl="active"] canvas').waitFor();
      await page.waitForTimeout(100);
      const pixels=await dialog.locator('canvas').evaluate(c=>{const gl=c.getContext('webgl2'),a=new Uint8Array(c.width*c.height*4);gl.readPixels(0,0,c.width,c.height,gl.RGBA,gl.UNSIGNED_BYTE,a);let lit=0,hash=0;for(let i=0;i<a.length;i+=4){if(a[i+3]>100)lit++;hash=(Math.imul(hash,31)+a[i]+a[i+1]*3+a[i+2]*7)|0;}return {lit,hash};});
      assert.ok(pixels.lit>100);hashes.add(pixels.hash);
      if(values.indexOf(visual)>=3)await page.screenshot({path:path.join(out,'preview-'+visual+'.png')});
      await dialog.getByRole('button',{name:'300',exact:true}).click();
      await dialog.getByRole('button',{name:'Подтвердить покупку',exact:true}).click();
      await dialog.getByRole('button',{name:'Надеть',exact:true}).click();
      await dialog.getByText('Образ сохранён',{exact:true}).waitFor();assert.equal(pets[2][slot+'_key'],'pet_'+slot+'_'+visual);assert.equal(selectedKey,'hockey_robot');
      await dialog.getByRole('button',{name:'Снять',exact:true}).click();await dialog.getByText('Предмет снят',{exact:true}).waitFor();
      assert.equal(pets[2][slot+'_key'],null);
      await dialog.getByRole('button',{name:'Закрыть',exact:true}).click();
    }
    for(const width of [320,390,1280]){
      await page.setViewportSize({width,height:900});await page.locator('.pc-target').evaluate(el=>el.scrollIntoView({block:'start'}));
      for(const img of await page.locator('.pc-gear img').all())await img.scrollIntoViewIfNeeded();
      await page.waitForFunction(()=>[...document.querySelectorAll('.pc-gear img')].every(i=>i.complete&&i.naturalWidth===320));
      await page.locator('.pc-target').evaluate(el=>el.scrollIntoView({block:'start'}));
      await page.screenshot({path:path.join(out,slot+'-'+width+'.png')});
      assert.equal(await page.locator('.main-content').evaluate(el=>el.scrollWidth<=el.clientWidth+1),true,'no horizontal overflow');
    }
  }
  assert.equal(hashes.size,18,'all equipment variants render distinct pixels');
  await page.getByRole('tab',{name:'Рейтинг',exact:true}).click();await page.screenshot({path:path.join(out,'ranking.png')});
  assert.equal(await page.locator('.pc-ranking article').count(),8);assert.deepEqual(errors,[]);assert.deepEqual(missing,[]);
  console.log(JSON.stringify({ok:true,names:8,purchases:26,skins:48,gear:18,feed:8,viewports:[320,390,1280],out}));
})().catch(e=>{console.error(e);process.exitCode=1;}).finally(async()=>{await browser?.close();});
