let clubGameStatus = null, clubGameBackVisible = false, clubGameKeyboardOpen = false;
extraNames['16'] = 'ASA Game';
const gameIntroduction = () => `<section class="page game-entry"><div class="game-entry-hero"><div class="eyebrow">ATLANT STRENGTH ACADEMY</div><h1>ASA GAME</h1><p>Твой клуб. Твоя команда. Твоя игра.<br>Играй, развивай состав и открывай новые награды.</p>${!asaTelegram.user?'<a class="primary" href="https://t.me/ASAClub_app?start=club" target="_blank" rel="noopener">Открыть в Telegram '+icon('chevron',18)+'</a>':''}</div><div class="game-sections">${[['game','Игры','Хоккей, реакция, стратегия и игры с друзьями.'],['cup','Твой клуб','Состав, коллекция игроков и развитие команды.'],['star','Royal Pass','Сезонные задания, уровни и награды.']].map(([ic,h,p])=>`<div class="card">${icon(ic,25)}<h3>${h}</h3><p>${p}</p></div>`).join('')}</div><p class="local-notice" role="status">${!asaTelegram.user?'Вход в игру и сохранения доступны в мини-приложении Telegram.':clubGameStatus===null?'Проверяем подключение ASA Game…':clubGameStatus.error?'Не удалось связаться с игрой. Проверь интернет и попробуй снова.':'Подключение ASA Game готовится. Игровые данные не изменены.'}</p>${clubGameStatus?.error?actionBtn('Повторить','game-retry','secondary'):''}</section>`;
const gameRegistration = () => page(`${title('Твой профиль ASA Game','Для первого входа заверши регистрацию в игровом боте. После этого вернись сюда — команда и сохранения будут доступны в Club.')}<div class="card"><h3>Один Telegram — один игрок</h3><p class="subtitle">Если ты уже играл, используй тот же аккаунт Telegram. Старый прогресс не будет заменён.</p><a class="primary" href="${esc(clubGameStatus.botUrl)}" target="_blank" rel="noopener">Создать игровой профиль ${icon('chevron',18)}</a>${actionBtn('Я зарегистрировался — войти','game-retry','secondary wide')}</div>`);
views['16'] = () => {
  if (typeof accessAllowsGame === 'function' && !accessAllowsGame()) return typeof accessPaywall === 'function' ? accessPaywall('ASA Game') : gameIntroduction();
  if (clubGameStatus?.registration) return gameRegistration();
  if (!(asaTelegram.user && clubGameStatus?.available)) return gameIntroduction();
  const path = typeof accessGamePath === 'function' ? accessGamePath() : '/game/play';
  const label = path.includes('cardgame') ? 'ASA Game — хоккейный менеджер' : 'ASA Game — игры и хоккейный клуб';
  return `<div class="game-frame-wrap" data-game-path="${esc(path)}"><iframe id="asa-game-frame" title="${esc(label)}" src="${esc(path)}" allow="autoplay; fullscreen; camera" referrerpolicy="same-origin"></iframe></div>`;
};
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
  const frame = $('#asa-game-frame');
  if (!frame || !clubGameBackVisible) return false;
  frame.contentWindow.postMessage({type:'asa-game-back-click'},location.origin); return true;
};
window.addEventListener('message',event=>{
  if (event.origin !== location.origin || event.source !== $('#asa-game-frame')?.contentWindow) return;
  if (event.data?.type === 'asa-game-back') {
    clubGameBackVisible = !!event.data.visible;
    if (asaTelegram.user && current === '16') telegramWebApp.BackButton[clubGameBackVisible?'show':'hide']();
  }
  if (event.data?.type === 'asa-game-keyboard') setClubGameKeyboard(!!event.data.open);
});
const gameRender = render;
render = function () {
  // Replacing #app destroys the iframe's browsing context, even with the same src.
  // Network/theme updates must not restart an active game or an unsaved match.
  const frame = $('#asa-game-frame');
  const path = typeof accessGamePath === 'function' ? accessGamePath() : '/game/play';
  if (current === '16' && asaTelegram.user && clubGameStatus?.available &&
      (typeof accessAllowsGame !== 'function' || accessAllowsGame()) &&
      frame?.getAttribute('src') === path) {
    sizeClubGame();
    return;
  }
  gameRender();
  document.body.classList.toggle('game-active', !!$('#asa-game-frame'));
  document.body.classList.toggle('game-only', typeof accessIsGameOnly === 'function' && accessIsGameOnly());
  document.body.classList.toggle('game-keyboard', clubGameKeyboardOpen && !!$('#asa-game-frame'));
  if (current !== '16') {
    clubGameBackVisible = false;
    if (clubGameKeyboardOpen) setClubGameKeyboard(false);
  }
  sizeClubGame();
  if ($('#asa-game-frame') && typeof accessPushProgressToGame === 'function') {
    setTimeout(() => accessPushProgressToGame(), 400);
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
  if (current === '16') render();
}
const gameAction = handleAction;
handleAction = async function(a,v,el) { if(a==='game-retry'){clubGameStatus=null;render();await connectClubGame();return} return gameAction(a,v,el); };
window.addEventListener('resize',sizeClubGame);
window.visualViewport?.addEventListener('resize',sizeClubGame);
render(); connectClubGame();
