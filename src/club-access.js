// Club access tiers + Club→Game reward sync (check-in XP via Game /api/checkin).
// Plans: none | game_only (hockey manager) | full (Club + full ASA Game).
// Early-access default is full so current athletes are not locked out before payments land.

function ensureAccess() {
  s.access ??= {
    plan: s.paid ? 'full' : 'full',
    note: 'early-access',
    updatedAt: Date.now(),
    gameSync: { checkins: {}, pending: [], lastResult: null, lastPushAt: null },
  };
  s.access.gameSync ??= { checkins: {}, pending: [], lastResult: null, lastPushAt: null };
  s.access.gameSync.checkins ??= {};
  s.access.gameSync.pending ??= [];
  if (!['none', 'game_only', 'full'].includes(s.access.plan)) s.access.plan = 'full';
  return s.access;
}
function accessPlan() {
  return ensureAccess().plan;
}
function accessIsFull() {
  return accessPlan() === 'full';
}
function accessIsGameOnly() {
  return accessPlan() === 'game_only';
}
function accessAllowsClub() {
  return accessIsFull();
}
function accessAllowsGame() {
  return accessPlan() === 'full' || accessPlan() === 'game_only';
}
function accessGamePath() {
  return accessIsGameOnly() ? '/game/cardgame' : '/game/play';
}
function accessSetPlan(plan, note = 'manual') {
  const access = ensureAccess();
  access.plan = plan;
  access.note = note;
  access.updatedAt = Date.now();
  if (plan === 'full') s.paid = true;
  if (plan === 'none') s.paid = false;
  persist();
}
function accessClubScreens() {
  return new Set(['4', '4a', '5', 'welcome', 'diagnose', 'material-week', 'material-card', 'library', 'saved', 'locker', '13', '11', '12', 'xp', 'streak', 'notes', 'settings', 'profile', '1', '2', '6', '7', '8', '9', '10']);
}
function accessApplyTabs() {
  // Keep navigation stable across tiers; the existing access gate explains locked screens.
  productTabs = [['4', 'sun', 'Сегодня'], ['8', 'route', 'Маршрут'], ['library', 'layers', 'Материалы'], ['16', 'game', 'ASA Game']];
}
function accessProductActive() {
  if (accessIsGameOnly()) {
    if (current === '16') return '16';
    if (['subscription', 'access', 'profile', 'settings'].includes(current)) return 'subscription';
    return '16';
  }
  if (['4', '4a', '5', 'welcome', 'diagnose', 'material-week', 'routine-morning', 'routine-evening'].includes(current)) return '4';
  if (['library', 'saved', 'material-card'].includes(current)) return 'library';
  if (current === 'locker' || current === '13') return 'locker';
  if (current === '16') return '16';
  if (current === 'subscription' || current === 'access') return 'profile';
  return 'profile';
}
function accessQueueReward(kind, key, meta = {}) {
  const access = ensureAccess();
  if (access.gameSync.pending.some(item => item.key === key)) return;
  access.gameSync.pending.push({ kind, key, meta, at: Date.now() });
  if (access.gameSync.pending.length > 40) access.gameSync.pending = access.gameSync.pending.slice(-40);
  persist();
}
function accessPendingCount() {
  return ensureAccess().gameSync.pending.length;
}
function accessPushProgressToGame() {
  const frame = $('#asa-game-frame');
  if (!frame?.contentWindow) return false;
  const access = ensureAccess();
  const payload = {
    type: 'asa-club-progress',
    clubXp: s.xp || 0,
    streak: s.streak || 0,
    plan: access.plan,
    pending: access.gameSync.pending.slice(-8),
    checkinToday: !!access.gameSync.checkins[typeof liteTodayKey === 'function' ? liteTodayKey() : todayKey()],
    lastResult: access.gameSync.lastResult,
  };
  frame.contentWindow.postMessage(payload, location.origin);
  access.gameSync.lastPushAt = Date.now();
  persist();
  return true;
}
async function accessSyncCheckinToGame() {
  const access = ensureAccess();
  const day = typeof liteTodayKey === 'function' ? liteTodayKey() : todayKey();
  if (access.gameSync.checkins[day]?.ok) return access.gameSync.checkins[day];
  if (!asaTelegram?.user || !telegramWebApp?.initData) {
    accessQueueReward('checkin', 'checkin:' + day, { day, reason: 'need_telegram' });
    return { ok: false, reason: 'need_telegram' };
  }
  try {
    const response = await fetch('/api/checkin', {
      method: 'POST',
      headers: { 'X-Init-Data': telegramWebApp.initData },
      signal: AbortSignal.timeout(12000),
    });
    if (response.status === 404) {
      access.gameSync.lastResult = { ok: false, reason: 'no_profile', at: Date.now() };
      persist();
      return access.gameSync.lastResult;
    }
    if (!response.ok) throw Error('checkin_failed');
    const data = await response.json();
    const result = {
      ok: true,
      day,
      xp: data.xp_gained || 0,
      coins: data.coins_gained || 0,
      totalXp: data.total_xp,
      at: Date.now(),
    };
    access.gameSync.checkins[day] = result;
    access.gameSync.lastResult = result;
    access.gameSync.pending = access.gameSync.pending.filter(item => item.key !== 'checkin:' + day);
    persist();
    accessPushProgressToGame();
    return result;
  } catch {
    accessQueueReward('checkin', 'checkin:' + day, { day });
    access.gameSync.lastResult = { ok: false, reason: 'retry', day, at: Date.now() };
    persist();
    return access.gameSync.lastResult;
  }
}
async function accessFlushPending() {
  const access = ensureAccess();
  const checkins = access.gameSync.pending.filter(item => item.kind === 'checkin');
  for (const item of checkins) {
    const day = item.meta?.day || (typeof liteTodayKey === 'function' ? liteTodayKey() : todayKey());
    if (!access.gameSync.checkins[day]?.ok) await accessSyncCheckinToGame();
  }
  accessPushProgressToGame();
}
function accessRewardsCard() {
  const access = ensureAccess();
  const day = typeof liteTodayKey === 'function' ? liteTodayKey() : todayKey();
  const synced = access.gameSync.checkins[day];
  const pending = accessPendingCount();
  if (!accessAllowsGame()) {
    return `<div class="card access-rewards"><div class="eyebrow">ASA GAME</div><h3>Награды ждут подписку</h3><p class="subtitle">Club XP остаётся в личном прогрессе. Игровые награды за чек-ин рассчитывает ASA Game.</p>${goBtn('Выбрать доступ', 'subscription', 'secondary wide')}</div>`;
  }
  return `<div class="card access-rewards">
    <div class="row spread"><div class="eyebrow">ASA GAME · НАГРАДЫ</div>${pill(synced?.ok ? 'Чек-ин в игре' : pending ? 'Ждёт синхронизации' : 'Готово к игре', 'blue')}</div>
    <h3>${synced?.ok ? `+${synced.xp || 0} XP ушли в игру` : 'Мониторинг и ASA Game'}</h3>
    <p class="subtitle">${synced?.ok
      ? 'Утренний мониторинг уже засчитан игровым чек-ином. Открой ASA Game — прогресс и кейсы ждут.'
      : 'Сохрани утренний мониторинг — Club попробует передать дневной чек-ин в ASA Game. Игровую награду подтверждает сервер игры.'}</p>
    <div class="access-reward-actions">
      ${goBtn(accessIsGameOnly() ? 'Открыть менеджер' : 'Открыть ASA Game', '16', 'primary wide')}
      ${pending ? actionBtn('Повторить синхронизацию', 'access-sync-now', 'link-inline') : ''}
    </div>
  </div>`;
}
function accessPaywall(screenLabel = 'этот раздел') {
  return page(`${title('Нужен полный Club', 'Сейчас у вас доступ только к ASA Game · Хоккейный менеджер.')}<div class="card access-paywall"><p class="subtitle"><b>${esc(screenLabel)}</b> входит в полную подписку: мониторинг, материалы, диагностика, рутины и полный ASA Game.</p>${goBtn('Смотреть тарифы', 'subscription')}${goBtn('Остаться в ASA Game', '16', 'secondary wide')}</div>`);
}
function accessSubscriptionView() {
  const plan = accessPlan();
  const labels = { none: 'Нет доступа', game_only: 'Только ASA Game', full: 'Полный Club + Game' };
  return page(`${title('Доступ и подписка', 'Два продукта: игра-менеджер отдельно, полноценный Club — отдельно.')}
    <div class="card result-card"><div class="eyebrow">СЕЙЧАС</div><h2>${labels[plan] || plan}</h2><p class="subtitle">${plan === 'game_only' ? 'Открыт Хоккейный менеджер. Академия, материалы и полный Game — после полной подписки.' : plan === 'full' ? 'Открыты Club и полный ASA Game. XP из мониторинга уходит в игру.' : 'Выберите тариф, чтобы начать.'}</p>${pill(plan === 'full' ? 'Полный доступ' : plan === 'game_only' ? 'Только игра' : 'Нет доступа', 'blue')}</div>
    <div class="access-plans">
      <article class="access-plan ${plan === 'game_only' ? 'is-current' : ''}">
        <div class="eyebrow">ИГРА</div>
        <h3>ASA Game · Менеджер</h3>
        <p>Хоккейный менеджер, состав и матчи. Без мониторинга, материалов и остальных разделов Club.</p>
        <ul><li>Сразу в хоккейный менеджер</li><li>Отдельный продукт для геймеров</li><li>Апгрейд до полного Club в любой момент</li></ul>
        ${plan === 'game_only' ? '<span class="pill blue">Ваш тариф</span>' : actionBtn('Выбрать менеджер', 'access-set-game', 'secondary wide')}
      </article>
      <article class="access-plan access-plan--full ${plan === 'full' ? 'is-current' : ''}">
        <div class="eyebrow">CLUB</div>
        <h3>Полный Club + ASA Game</h3>
        <p>Сегодня, диагностика, материалы, рутины и полный ASA Game. XP и чек-ины из Club переносятся в игру.</p>
        <ul><li>Мониторинг → игровой чек-ин</li><li>Все вкладки Club</li><li>Полный хаб ASA Game</li></ul>
        ${plan === 'full' ? '<span class="pill blue">Ваш тариф</span>' : actionBtn('Открыть полный доступ', 'access-set-full', 'primary wide')}
      </article>
    </div>
    <p class="privacy-note">Оплата через Telegram-бота подключится отдельно. Сейчас тариф можно переключить для проверки доступа и синхронизации наград.</p>
    ${plan === 'game_only' ? goBtn('К ASA Game', '16', 'secondary wide') : goBtn('К Сегодня', '4', 'secondary wide')}
  `);
}

Object.assign(extraNames, { subscription: 'Доступ', access: 'Доступ' });
ensureAccess();
accessApplyTabs();

views.subscription = accessSubscriptionView;
views.access = accessSubscriptionView;

const priorAccessActive = productActive;
productActive = () => accessProductActive() || priorAccessActive();

const accessNavigate = navigate;
navigate = function (id, back = false) {
  ensureAccess();
  accessApplyTabs();
  // Normalize unknown routes before the access gate (app.js would otherwise fall back to Today).
  if (!screens.some(v => v[0] === id) && !extraNames[id] && !views[id]) id = '4';
  const openAllowed = new Set(['subscription', 'access', 'profile', 'settings', 'welcome', '16']);
  if (!accessAllowsClub() && accessClubScreens().has(id) && !openAllowed.has(id)) {
    accessNavigate('subscription', back);
    toast('Этот раздел доступен в полном Club');
    return;
  }
  if (id === '16' && !accessAllowsGame()) {
    accessNavigate('subscription', back);
    toast('Сначала выберите доступ к ASA Game');
    return;
  }
  accessNavigate(id, back);
};
// If boot landed on a Club screen while game-only, bounce to Game.
if (accessIsGameOnly() && accessClubScreens().has(current) && !['subscription', 'access', 'profile', 'settings'].includes(current)) {
  current = '16';
  location.hash = '16';
}

const accessAward = award;
award = function (key, n, prize = 0) {
  const earned = accessAward(key, n, prize);
  if (earned) {
    accessQueueReward('club_xp', key, { xp: n, prize });
    accessPushProgressToGame();
  }
  return earned;
};

const accessAction = handleAction;
handleAction = async function (action, value, element) {
  if (action === 'access-set-game') {
    accessSetPlan('game_only', 'picker');
    accessApplyTabs();
    toast('Доступ: только ASA Game · Менеджер');
    navigate('16');
    return;
  }
  if (action === 'access-set-full') {
    accessSetPlan('full', 'picker');
    accessApplyTabs();
    toast('Полный Club + ASA Game открыт');
    navigate('4');
    return;
  }
  if (action === 'access-set-none') {
    accessSetPlan('none', 'picker');
    accessApplyTabs();
    navigate('subscription');
    return;
  }
  if (action === 'access-sync-now') {
    toast('Синхронизируем с ASA Game…');
    const result = await accessFlushPending();
    const last = ensureAccess().gameSync.lastResult;
    if (last?.ok) toast(`В игру ушло +${last.xp || 0} XP`);
    else if (last?.reason === 'no_profile') toast('Сначала создайте профиль ASA Game');
    else if (last?.reason === 'need_telegram') toast('Откройте Club из Telegram для синхронизации');
    else toast('Пока не удалось синхронизировать — попробуйте позже');
    render();
    return;
  }
  await accessAction(action, value, element);
};

// Inject rewards card on Today after academy/lite render hooks settle.
const accessRender = render;
render = function () {
  accessApplyTabs();
  accessRender();
  if (current === '4' || current === '5') {
    const grid = document.querySelector('.academy-today .dashboard-primary');
    if (grid && !grid.querySelector('.access-rewards')) {
      grid.insertAdjacentHTML('beforeend', accessRewardsCard());
    }
  }
};
