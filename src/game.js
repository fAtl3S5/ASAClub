let clubGameStatus = null, clubGameBackVisible = false, clubGameKeyboardOpen = false;
extraNames['16'] = 'ASA Game';
const gameIntroduction = () => `<section class="page game-entry"><div class="game-entry-hero"><div class="eyebrow">ATLANT STRENGTH ACADEMY</div><h1>ASA GAME</h1><p>Твой клуб. Твоя команда. Твоя игра.<br>Играй, развивай состав и открывай новые награды.</p>${!asaTelegram.user?'<a class="primary" href="https://t.me/ASAClub_app?start=club" target="_blank" rel="noopener">Открыть в Telegram '+icon('chevron',18)+'</a>'+(location.protocol==='file:'?'':'<a class="secondary wide" href="/hockey">Играть в «За бортом» бесплатно '+icon('chevron',18)+'</a>'):''}</div><div class="game-sections">${[['game','Игры','Хоккей, реакция, стратегия и игры с друзьями.'],['cup','Твой клуб','Состав, коллекция игроков и развитие команды.'],['star','Royal Pass','Сезонные задания, уровни и награды.']].map(([ic,h,p])=>`<div class="card">${icon(ic,25)}<h3>${h}</h3><p>${p}</p></div>`).join('')}</div><p class="local-notice" role="status">${!asaTelegram.user?'В браузере карьера хранится на этом устройстве. Для игры со своей коллекцией войди через Telegram.':clubGameStatus===null?'Проверяем подключение ASA Game…':clubGameStatus.error?'Не удалось связаться с игрой. Проверь интернет и попробуй снова.':'Подключение ASA Game готовится. Игровые данные не изменены.'}</p>${clubGameStatus?.error?actionBtn('Повторить','game-retry','secondary'):''}</section>`;
const gameRegistration = () => page(`${title('Твой профиль ASA Game','Для первого входа заверши регистрацию в игровом боте. После этого вернись сюда — команда и сохранения будут доступны в Club.')}<div class="card"><h3>Один Telegram — один игрок</h3><p class="subtitle">Если ты уже играл, используй тот же аккаунт Telegram. Старый прогресс не будет заменён.</p><a class="primary" href="${esc(clubGameStatus.botUrl)}" target="_blank" rel="noopener">Создать игровой профиль ${icon('chevron',18)}</a>${actionBtn('Я зарегистрировался — войти','game-retry','secondary wide')}</div>`);
// Both access levels see the same shortcuts, even when an old career is on this device.
let quickIce = false;
let requestedIce = location.protocol !== 'file:' && new URLSearchParams(location.search).get('asaIce') === '1';
function iceShortcuts(canResume) {
  return '<div class="club-ice-strip" role="group" aria-label="ASA Ice">' +
    '<div><b>ASA <i>ICE</i></b><small>Хоккей · 3D</small></div>' +
    '<button type="button" data-action="ice-quick"><svg width="15" height="16" viewBox="0 0 16 16" aria-hidden="true"><path fill="currentColor" d="M3 1 15 8 3 15Z"/></svg>Быстрый матч</button>' +
    (canResume?'<button type="button" data-action="ice-career">За бортом</button>':'')+'</div>';
}
function gameFrame(path, shortcuts) {
  const label = quickIce ? 'ASA Ice — быстрый матч' : path.includes('cardgame') ? 'ASA Game — хоккейный менеджер' : 'ASA Game — игры и хоккейный клуб';
  return '<div class="game-frame-wrap" data-game-path="'+esc(path)+'">'+(shortcuts?iceShortcuts(true):'')+
    '<iframe id="asa-game-frame" title="'+esc(label)+'" src="'+esc(path)+'" allow="autoplay; fullscreen; camera" referrerpolicy="same-origin"></iframe></div>';
}
views['16'] = () => {
  if (typeof accessAllowsGame === 'function' && !accessAllowsGame()) return typeof accessPaywall === 'function' ? accessPaywall('ASA Game') : gameIntroduction();
  if (quickIce) return gameFrame('/game/play/ice'+(asaTelegram.user && clubGameStatus?.available !== false?'':'?guest=1'),false);
  if (clubGameStatus?.registration) return iceShortcuts(false)+gameRegistration();
  if (!(asaTelegram.user && clubGameStatus?.available)) return (location.protocol!=='file:'?iceShortcuts(false):'')+gameIntroduction();
  const path = typeof accessGamePath === 'function' ? accessGamePath() : '/game/play';
  return gameFrame(path,true);
};
function closeQuickIce(){
  if(!quickIce)return;
  quickIce=false;
  clubGameBackVisible=false;
  render();
}
function sizeClubGame() {
  const holder = document.querySelector('.game-frame-wrap');
  if (!holder) return;
  const nav = $('#bottom-nav');
  const navHidden = clubGameKeyboardOpen || !nav || getComputedStyle(nav).display === 'none';
  const navHeight = navHidden ? 0 : nav.getBoundingClientRect().height;
  const viewport = window.visualViewport;
  const bottom = viewport ? viewport.height + viewport.offsetTop : innerHeight;
  document.documentElement.style.setProperty('--club-game-viewport',bottom+'px');
  document.documentElement.style.setProperty('--club-game-height', Math.max(220,bottom-holder.getBoundingClientRect().top-navHeight)+'px');
}
function setClubGameKeyboard(open) {
  clubGameKeyboardOpen = !!open;
  document.body.classList.toggle('game-keyboard', clubGameKeyboardOpen);
  sizeClubGame();
}
window.asaGameBack = () => {
  if(quickIce){closeQuickIce();return true;}
  const frame = $('#asa-game-frame');
  if (!frame || !clubGameBackVisible) return false;
  frame.contentWindow.postMessage({type:'asa-game-back-click'},location.origin); return true;
};
window.addEventListener('message',event=>{
  if (event.origin !== location.origin || event.source !== $('#asa-game-frame')?.contentWindow) return;
  if (event.data?.type === 'asa-ice-exit') { closeQuickIce(); return; }
  if (event.data?.type === 'asa-game-route') {
    const strip = document.querySelector('.game-frame-wrap .club-ice-strip');
    if (strip) {
      strip.hidden = !event.data.home;
      const story = strip.querySelector('[data-action="ice-career"]');
      if(story) story.hidden = !!event.data.season;
    }
    return;
  }
  if (event.data?.type === 'asa-club-season-access' && current === '16') {
    navigate('subscription');
    return;
  }
  if (event.data?.type === 'asa-game-back') {
    clubGameBackVisible = !!event.data.visible;
    if (asaTelegram.user && current === '16') telegramWebApp.BackButton[clubGameBackVisible?'show':'hide']();
  }
  if (event.data?.type === 'asa-game-keyboard') setClubGameKeyboard(!!event.data.open);
});
const gameRender = render;
render = function () {
  if (current !== '16') quickIce = false;
  gameRender();
  document.body.classList.toggle('game-active', !!$('#asa-game-frame'));
  document.body.classList.toggle('game-only', typeof accessIsGameOnly === 'function' && accessIsGameOnly());
  document.body.classList.toggle('game-keyboard', clubGameKeyboardOpen && !!$('#asa-game-frame'));
  if (current !== '16') {
    clubGameBackVisible = false;
    if (clubGameKeyboardOpen) setClubGameKeyboard(false);
  }
  sizeClubGame();
  if(quickIce && asaTelegram.user) telegramWebApp.BackButton.show();
  if (!quickIce && $('#asa-game-frame') && typeof accessPushProgressToGame === 'function') {
    setTimeout(() => {if(!quickIce)accessPushProgressToGame()},400);
  }
};
async function connectClubGame() {
  try {
    const response = await fetch('/api/club/game-status',{signal:AbortSignal.timeout(8000)}); if (!response.ok) throw Error(); clubGameStatus = await response.json();
    if (clubGameStatus.available && asaTelegram.user) {
      const profile = await fetch('/api/me',{headers:{'X-Init-Data':telegramWebApp.initData},signal:AbortSignal.timeout(12000)});
      if (profile.status === 404 && clubGameStatus.botUrl) { clubGameStatus.registration=true; clubGameStatus.available=false; }
      else if (!profile.ok) throw Error();
      else if (typeof accessFlushPending === 'function') await accessFlushPending();
    }
  }
  catch { clubGameStatus = {available:false,error:true}; }
  if (requestedIce) {
    requestedIce=false;
    const url=new URL(location.href);
    url.searchParams.delete('asaIce');
    history.replaceState(history.state,'',url);
    quickIce=true;
    if(current!=='16'){ navigate('16'); return; }
  }
  if (current === '16' && (!quickIce || !$('#asa-game-frame')?.src.includes('/play/ice'))) render();
}
const gameAction = handleAction;
handleAction = async function(a,v,el) {
  if(a==='ice-quick'&&current==='16'){quickIce=true;render();return;}
  if(a==='ice-career'&&current==='16'){
    const frame=$('#asa-game-frame');
    if(frame && asaTelegram.user && clubGameStatus?.available)frame.src='/game/cardgame?career=1';
    return;
  }
  if(a==='game-retry'){clubGameStatus=null;render();await connectClubGame();return} return gameAction(a,v,el); };
window.addEventListener('resize',sizeClubGame);
window.visualViewport?.addEventListener('resize',sizeClubGame);
render(); connectClubGame();
