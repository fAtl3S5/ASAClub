const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), os = require('node:os');
const { chromium } = require(path.join(os.homedir(), '.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright'));
const base = process.env.BASE_URL || 'http://127.0.0.1:5173';
assert.ok(['localhost','127.0.0.1'].includes(new URL(base).hostname));
const keys=['hockey_robot','polar_bear','cyber_husky','snow_owl','arctic_fox','goalie_penguin','orbit_drone','northern_lynx'];
const titles=['Хоккейный робот','Полярный страж','Хаски Вольт','Полярная сова','Арктическая лиса','Пингвин Блок','Дрон Пульс','Северная рысь'];
const out=path.join(__dirname,'../.visual-check/companion-tricks');
let browser;
(async()=>{
  fs.mkdirSync(out,{recursive:true});browser=await chromium.launch();
  const page=await browser.newPage({viewport:{width:390,height:900}}),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',route=>{
    const url=new URL(route.request().url()),p=url.pathname,ok=json=>route.fulfill({json});
    if(url.origin!==new URL(base).origin)return route.abort();
    if(!p.startsWith('/api/'))return route.continue();
    assert.equal(route.request().method(),'GET','animation test never writes');
    if(p==='/api/shop-collection')return ok({coins:10000,appearance:{pet_key:'hockey_robot',pet_owned:true,pet_name:'Шайба'},pets:keys.map((key,i)=>({key,name:titles[i],level:2,bond_xp:80,can_feed:true})),products:keys.map((key,i)=>({key,title:titles[i],kind:'pet',owned:true,equipped:i===0,price_coins:750}))});
    if(p==='/api/me')return ok({tg_id:1,profile_name:'Алексей',coins:10000});
    if(p==='/api/economy')return ok({crystals:{available:false}});
    if(p==='/api/premium/discounts')return ok({steps:[]});
    return ok([]);
  });
  await page.goto(base+'/shop?tab=pet');await page.locator('.pc-pet-tile').last().waitFor();
  await page.locator('#asa-startup').waitFor({state:'hidden'});
  await page.locator('.asa-session-splash').waitFor({state:'hidden'});
  await page.getByRole('button',{name:'Открыть: '+titles[0],exact:true}).click();
  await page.getByRole('button',{name:'Закрыть',exact:true}).click();
  for(const width of [320,390,1280]){
    await page.setViewportSize({width,height:900});
    await page.locator('.pc-heading').evaluate(e=>e.scrollIntoView({block:'start'}));
    await page.screenshot({path:path.join(out,'catalog-'+width+'.png')});
    const font=await page.locator('.pc-tabs button').first().evaluate(e=>parseFloat(getComputedStyle(e).fontSize));assert.ok(font<=12,'compact font survives app overrides');
    await page.locator('.pc-pet-tile').first().click();
    const rect=await page.getByRole('dialog').boundingBox();assert.ok(Math.abs(rect.x-(width-rect.width)/2)<2,'centered dialog at '+width);
    await page.screenshot({path:path.join(out,'dialog-'+width+'.png')});
    await page.getByRole('button',{name:'Закрыть',exact:true}).click();
  }
  await page.setViewportSize({width:390,height:900});
  for(let i=0;i<keys.length;i++){
    if(process.env.LAYOUT_ONLY)break;
    await page.getByRole('button',{name:'Открыть: '+titles[i],exact:true}).click();
    const dialog=page.getByRole('dialog'),host=dialog.locator('.companion-3d[data-webgl="active"]');
    await host.locator('canvas').waitFor();
    const box=await dialog.boundingBox();assert.ok(Math.abs(box.x-(390-box.width)/2)<2,'dialog centered');
    await dialog.getByRole('button',{name:'Фирменный трюк',exact:true}).click();
    await page.waitForFunction(()=>document.querySelector('.pc-live .companion-3d')?.dataset.companionState==='signature');
    const hashes=new Set();
    for(let frame=0;frame<4;frame++){
      await page.waitForTimeout(300);
      const pixels=await host.locator('canvas').evaluate(c=>{
        const gl=c.getContext('webgl2'),a=new Uint8Array(c.width*c.height*4);gl.readPixels(0,0,c.width,c.height,gl.RGBA,gl.UNSIGNED_BYTE,a);
        let lit=0,hash=0,left=c.width,right=0,top=c.height;
        for(let y=0;y<c.height;y++)for(let x=0;x<c.width;x++){const i=(y*c.width+x)*4;if(a[i+3]>100&&(a[i]+a[i+1]+a[i+2])>70){lit++;left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,c.height-1-y);}hash=(Math.imul(hash,31)+a[i]+a[i+1])|0;}
        return {lit,hash,left,right,top,width:c.width};
      });
      assert.ok(pixels.lit>100,keys[i]+' has rendered pixels');hashes.add(pixels.hash);
      assert.ok(pixels.top>=2&&pixels.left>=2&&pixels.right<pixels.width-2,keys[i]+' action fits frame');
      assert.equal(await host.getAttribute('data-bowl-stable'),'true');assert.equal(await host.getAttribute('data-head-stable'),'true');
      if(frame===1)await page.screenshot({path:path.join(out,keys[i]+'-signature.png')});
    }
    assert.ok(hashes.size>1,keys[i]+' is animated');
    await dialog.getByRole('button',{name:'Закрыть',exact:true}).click();
    assert.equal(await page.locator('canvas').count(),0,'renderer removed when closing details');
    console.log('Verified signature: '+keys[i]);
  }
  assert.deepEqual(errors,[]);console.log(JSON.stringify({ok:true,signatures:process.env.LAYOUT_ONLY?0:8,viewports:[320,390,1280],out}));
})().catch(e=>{console.error(e);process.exitCode=1;}).finally(async()=>{await browser?.close();});
