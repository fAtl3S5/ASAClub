let clubGameStatus = null, clubGameBackVisible = false, clubGameRegistering = false;
extraNames['16'] = 'ASA Game';
const gameIntroduction = () => `<section class="page game-entry"><div class="game-entry-hero"><div class="eyebrow">ATLANT STRENGTH ACADEMY</div><h1>ASA GAME</h1><p>Твой клуб. Твоя команда. Твоя игра.<br>Играй, развивай состав и открывай новые награды.</p>${!asaTelegram.user?'<a class="primary" href="https://t.me/ASAClub_app?start=club" target="_blank" rel="noopener">Открыть в Telegram '+icon('chevron',18)+'</a>':''}</div><div class="game-sections">${[['game','Игры','Хоккей, реакция, стратегия и игры с друзьями.'],['cup','Твой клуб','Состав, коллекция игроков и развитие команды.'],['star','Royal Pass','Сезонные задания, уровни и награды.']].map(([ic,h,p])=>`<div class="card">${icon(ic,25)}<h3>${h}</h3><p>${p}</p></div>`).join('')}</div><p class="local-notice" role="status">${!asaTelegram.user?'Вход в игру и сохранения доступны в мини-приложении Telegram.':clubGameStatus===null?'Проверяем подключение ASA Game…':clubGameStatus.error?'Не удалось связаться с игрой. Проверь интернет и попробуй снова.':clubGameRegistering?'Создаём игровой профиль…':'Подключение ASA Game готовится. Игровые данные не изменены.'}</p>${clubGameStatus?.error?actionBtn('Повторить','game-retry','secondary'):''}</section>`;
const gameRegistration = () => page(`${title('Твой профиль ASA Game',clubGameStatus.canRegister
  ? 'Создадим игровой профиль на том же Telegram ID. Балансы и прогресс начинаются с нуля; существующий аккаунт не будет заменён.'
  : 'Для первого входа заверши регистрацию в игровом боте. После этого вернись сюда — команда и сохранения будут доступны в Club.')}<div class="card"><h3>Один Telegram — один игрок</h3><p class="subtitle">Если ты уже играл, используй тот же аккаунт Telegram. Старый прогресс не будет заменён.</p>${clubGameStatus.canRegister
  ? actionBtn(clubGameRegistering?'Создаём профиль…':'Создать игровой профиль','game-register','primary wide')
  : `<a class="primary" href="${esc(clubGameStatus.botUrl)}" target="_blank" rel="noopener">Создать игровой профиль ${icon('chevron',18)}</a>`}${clubGameStatus.botUrl?`<a class="secondary wide" href="${esc(clubGameStatus.botUrl)}" target="_blank" rel="noopener">Открыть игровой бот</a>`:''}${actionBtn('Я уже зарегистрирован — войти','game-retry','secondary wide')}</div>${clubGameStatus.registerError?`<p class="local-notice" role="alert">${esc(clubGameStatus.registerError)}</p>`:''}`);
views['16'] = () => clubGameStatus?.registration ? gameRegistration() : asaTelegram.user && clubGameStatus?.available
  ? '<div class="game-frame-wrap"><iframe id="asa-game-frame" title="ASA Game — игры и хоккейный клуб" src="/game/play" allow="autoplay; fullscreen; camera" referrerpolicy="same-origin"></iframe></div>'
  : gameIntroduction();
function sizeClubGame() {
  const holder = document.querySelector('.game-frame-wrap');
  if (!holder) return;
  const nav = $('#bottom-nav'), navHeight = getComputedStyle(nav).display === 'none' ? 0 : nav.getBoundingClientRect().height;
  const viewport = window.visualViewport;
  const bottom = viewport ? viewport.height + viewport.offsetTop : innerHeight;
  document.documentElement.style.setProperty('--club-game-viewport',bottom+'px');
  document.documentElement.style.setProperty('--club-game-height', Math.max(220,bottom-holder.getBoundingClientRect().top-navHeight)+'px');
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
});
const gameRender = render;
render = function () {
  gameRender();
  document.body.classList.toggle('game-active', !!$('#asa-game-frame'));
  if (current !== '16') clubGameBackVisible = false;
  sizeClubGame();
};
async function clubGameHeaders() {
  return { 'X-Init-Data': telegramWebApp.initData, 'Content-Type': 'application/json' };
}
async function probeClubGameProfile() {
  const profile = await fetch('/api/me',{headers:await clubGameHeaders(),signal:AbortSignal.timeout(12000)});
  if (profile.status === 404) return { missing: true };
  if (!profile.ok) throw Error('profile');
  return { missing: false };
}
async function registerClubGameProfile() {
  const response = await fetch('/api/me/register',{
    method:'POST',
    headers:await clubGameHeaders(),
    body:'{}',
    signal:AbortSignal.timeout(15000),
  });
  if (response.status === 404 || response.status === 405) return { unsupported: true };
  if (response.status === 401) throw Error('auth');
  if (!response.ok) {
    let detail = '';
    try { detail = (await response.json()).detail || ''; } catch {}
    throw Error(detail || 'register');
  }
  let body = {};
  try { body = await response.json(); } catch {}
  return { unsupported: false, created: !!body.created, tgId: body.tg_id };
}
async function connectClubGame() {
  clubGameRegistering = false;
  try {
    const response = await fetch('/api/club/game-status',{signal:AbortSignal.timeout(8000)}); if (!response.ok) throw Error(); clubGameStatus = await response.json();
    if (clubGameStatus.available && asaTelegram.user) {
      const profile = await probeClubGameProfile();
      if (profile.missing) {
        let attempt;
        try { attempt = await registerClubGameProfile(); }
        catch {
          clubGameStatus.registration = true;
          clubGameStatus.canRegister = true;
          clubGameStatus.available = false;
          clubGameStatus.registerError = 'Автоматическая регистрация не удалась. Создай профиль здесь или через игровой бот.';
          if (current === '16') render();
          return;
        }
        if (attempt.unsupported) {
          clubGameStatus.registration = true;
          clubGameStatus.canRegister = false;
          clubGameStatus.available = false;
        } else {
          const again = await probeClubGameProfile();
          if (again.missing) throw Error('register-incomplete');
          clubGameStatus.registration = false;
          clubGameStatus.available = true;
        }
      }
    }
  }
  catch { clubGameStatus = {available:false,error:true}; }
  if (current === '16') render();
}
async function createClubGameFromUi() {
  if (!asaTelegram.user || clubGameRegistering) return;
  clubGameRegistering = true;
  if (clubGameStatus) { clubGameStatus.registerError = ''; clubGameStatus.canRegister = true; clubGameStatus.registration = true; }
  render();
  try {
    const attempt = await registerClubGameProfile();
    if (attempt.unsupported) {
      clubGameStatus = Object.assign({}, clubGameStatus, {
        registration: true,
        canRegister: false,
        available: false,
        registerError: 'Сервер игры ещё не принимает регистрацию из Club. Открой игровой бот, затем вернись и нажми «войти».',
      });
      return;
    }
    const again = await probeClubGameProfile();
    if (again.missing) throw Error('register-incomplete');
    clubGameStatus = Object.assign({}, clubGameStatus, { registration: false, available: true, registerError: '' });
  } catch (error) {
    clubGameStatus = Object.assign({}, clubGameStatus || {}, {
      registration: true,
      canRegister: true,
      available: false,
      registerError: error.message === 'auth'
        ? 'Открой ASA Club заново из Telegram, чтобы подтвердить вход.'
        : 'Не удалось создать профиль. Проверь интернет и попробуй снова.',
    });
  } finally {
    clubGameRegistering = false;
    if (current === '16') render();
  }
}
const gameAction = handleAction;
handleAction = async function(a,v,el) {
  if (a==='game-retry'){clubGameStatus=null;render();await connectClubGame();return}
  if (a==='game-register'){await createClubGameFromUi();return}
  return gameAction(a,v,el);
};
window.addEventListener('resize',sizeClubGame);
window.visualViewport?.addEventListener('resize',sizeClubGame);
document.addEventListener('visibilitychange',()=>{
  if (document.visibilityState === 'visible' && current === '16' && clubGameStatus?.registration) connectClubGame();
});
render(); connectClubGame();
