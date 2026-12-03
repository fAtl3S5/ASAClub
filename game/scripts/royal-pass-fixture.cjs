// Local UI fixture only. Real grants, migrations and concurrent transactions are tested by the backend suite.
function createPassFixture() {
  const st = { points:850, premium:false, crystals:5, coins:1000, fail:false, lost:false, compensate:false,
    season:'2026-11-3m', start:'2026-11-01T00:00:00Z', end:'2027-02-01T00:00:00Z', now:'2026-11-16T12:00:00Z', step:80,
    claimed:new Set(Array.from({length:9},(_,i)=>i+1)), paid:new Set(), writes:[], reads:0, cards:[] };
  const freeBands={5:[75,84,300],10:[75,84,300],15:[85,89,500],20:[85,89,500],25:[85,89,500],30:[90,94,1000]};
  const paidBands={5:[85,89,500],10:[90,94,1000],15:[90,94,1000],20:[95,99,1500],25:[97,99,2000],30:[99,99,5000]};
  const skins={10:'neon',20:'royal',30:'crimson'};
  const money=(type,amount)=>({id:type,type,amount,name:type==='coins'?'Монеты ASA':'Кристаллы',description:'Начисляется на игровой баланс.',destination:type==='coins'?'/shop':'/crystals',destination_label:'Мой баланс'});
  const reward=(lv,paid)=>{
    const coins=paid?(lv===30?5000:lv%5===0?2000:500):(lv===30?150:lv%5===0?55:15);
    const crystals=(paid?{10:1,20:2,30:3}:{10:1,20:1,30:1})[lv]||0;
    const band=(paid?paidBands:freeBands)[lv], skin=paid&&skins[lv]?`pet_skin_${skins[lv]}`:null;
    const items=[money('coins',coins),...(crystals?[money('crystals',crystals)]:[])];
    if(band)items.push({id:`hockey-card-${band[0]}-${band[1]}`,type:'hockey_card',amount:1,name:`Игрок ${band[0]===band[1]?band[0]:band.slice(0,2).join('–')} OVR`,description:'Случайная новая карта этого рейтинга попадёт в коллекцию хоккейного менеджера.',rating_min:band[0],rating_max:band[1],rarity:band[0]>=90?'legend':'epic',destination:'/cardgame?tab=collection',destination_label:'Коллекция хоккейного менеджера',fallback_coins:band[2],fallback_description:`Если все такие игроки уже собраны или в каталоге нет подходящей карты: ${band[2]} монет.`});
    if(skin)items.push({id:skin,type:'skin',amount:1,name:`Раскраска ${skins[lv]==='crimson'?'IMPULSE':skins[lv].toUpperCase()}`,description:'Раскраска компаньона остаётся навсегда.',image_url:`/art/companions/v2/hockey_robot-${skin}.webp`,destination:'/companion',destination_label:'Компаньон → Оформление',fallback_coins:1000});
    if(band?.[1]===99)Object.assign(items.find(item=>item.type==='hockey_card'),{image_url:'/hockey/players/nhl-8478402.webp',preview:{name:'Коннор Макдэвид',rating:99}});
    return {coins,crystals,skin,card_rarity:band?(band[0]>=90?'legend':'epic'):null,items};
  };
  const view=()=>{const level=Math.min(30,Math.floor(st.points/st.step));return{
    season:st.season,season_title:'Сезон чемпионов',season_starts_at:st.start,season_ends_at:st.end,server_time:st.now,season_months:3,days_remaining:77,season_number:1,step:st.step,
    points:st.points,level,max_level:30,next_at:level<30?(level+1)*st.step:null,
    claimable:Array.from({length:level},(_,i)=>i+1).reduce((n,l)=>n+Number(!st.claimed.has(l))+Number(st.premium&&!st.paid.has(l)),0),
    premium:{unlocked:st.premium,cost:3,crystals:st.crystals},
    summary:{free:{coins:785,crystals:3,cards:6,cosmetics:0},premium:{coins:27000,crystals:6,cards:6,cosmetics:3}},
    levels:Array.from({length:30},(_,i)=>({level:i+1,threshold:(i+1)*st.step,reached:level>=i+1,claimed:st.claimed.has(i+1),...reward(i+1,false),premium:{...reward(i+1,true),claimed:st.paid.has(i+1)}}))
  };};
  const give=(lv,paid)=>{
    const r=reward(lv,paid), items=r.items.map(i=>({...i}));let compensation=0;let card=null;let skin=r.skin;
    for(let i=0;i<items.length;i++) {
      const item=items[i];
      if(st.compensate&&(item.type==='hockey_card'||item.type==='skin')){compensation+=item.fallback_coins;items[i]={...money('coins',item.fallback_coins),id:'compensation-'+item.id,description:'Компенсация: такой приз уже есть.'};if(item.type==='skin')skin=null;}
      else if(item.type==='hockey_card'){card={name:'Игрок тестовой коллекции',rating:item.rating_max,rarity:item.rarity};st.cards.push(card);items[i]={...item,preview:undefined,name:card.name,rating_min:card.rating,rating_max:card.rating};}
    }
    (paid?st.paid:st.claimed).add(lv);st.coins+=r.coins+compensation;st.crystals+=r.crystals;
    return{ok:true,level:lv,coins:r.coins+compensation,crystals:r.crystals,card,skin,coins_total:st.coins,compensation_coins:compensation,items};
  };
  async function route(route) {
    const request=route.request(),url=new URL(request.url());const ok=json=>route.fulfill({json});
    const fail=(status,detail)=>route.fulfill({status,json:{detail}});
    if(request.method()==='GET'){st.reads++;return st.fail?fail(503,'Не удалось загрузить сезон'):ok(view());}
    st.writes.push(url.pathname+url.search);
    if(url.searchParams.get('season')!==st.season)return fail(409,'Сезон Royal Pass сменился. Обнови страницу.');
    if(url.pathname.endsWith('/unlock')) {
      if(st.premium)return ok({ok:true,already:true});
      if(st.crystals<3)return fail(400,'Не хватает кристаллов');st.crystals-=3;st.premium=true;
      return ok({ok:true,already:false});
    }
    if(url.pathname.endsWith('/claim-all')) {
      const rewards=[];for(const paid of [false,true])for(let lv=1;lv<=view().level;lv++)if((!paid||st.premium)&&!(paid?st.paid:st.claimed).has(lv))rewards.push({...give(lv,paid),track:paid?'premium':'free'});
      return ok({ok:true,claimed_coins:rewards.reduce((n,r)=>n+r.coins,0),claimed_crystals:rewards.reduce((n,r)=>n+r.crystals,0),cards:rewards.flatMap(r=>r.card?[r.card]:[]),skins:rewards.flatMap(r=>r.skin?[r.skin]:[]),coins_total:st.coins,claimed_count:rewards.length,rewards});
    }
    const lv=Number(url.pathname.split('/').pop()),paid=url.searchParams.get('track')==='premium';
    if(lv>view().level)return fail(400,'Уровень ещё не достигнут');
    if(paid&&!st.premium)return fail(403,'Сначала открой Royal Pass');
    if((paid?st.paid:st.claimed).has(lv))return fail(400,'Награда уже получена');
    const result=give(lv,paid);if(st.lost){st.lost=false;return fail(502,'Ответ сервера потерян');}return ok(result);
  }
  return{st,view,route};
}
module.exports={createPassFixture};
