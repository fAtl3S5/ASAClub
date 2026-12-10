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
  if (accessIsGameOnly()) {
    productTabs = [['16', 'game', 'ASA Game'], ['subscription', 'shield', 'Доступ']];
  } else {
    productTabs = [['4', 'sun', 'Сегодня'], ['library', 'layers', 'Материалы'], ['locker', 'chat', 'Раздевалка'], ['16', 'game', 'ASA Game']];
  }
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
  if (current === 'subscription' || current === 'access' || current === 'staff-desk' || current === 'admin-desk') return 'profile';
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
    return `<div class="card access-rewards"><div class="eyebrow">ASA GAME</div><h3>Награды ждут подписку</h3><p class="subtitle">После оплаты XP и ачивки из Club начнут попадать в игру.</p>${goBtn('Выбрать доступ', 'subscription', 'secondary wide')}</div>`;
  }
  return `<div class="card access-rewards">
    <div class="row spread"><div class="eyebrow">ASA GAME · НАГРАДЫ</div>${pill(synced?.ok ? 'Чек-ин в игре' : pending ? 'Ждёт синхронизации' : 'Готово к игре', 'blue')}</div>
    <h3>${synced?.ok ? `+${synced.xp || 0} XP ушли в игру` : 'Работа в Club кормит ASA Game'}</h3>
    <p class="subtitle">${synced?.ok
      ? 'Утренний мониторинг уже засчитан игровым чек-ином. Открой ASA Game — прогресс и кейсы ждут.'
      : 'Сохрани утренний мониторинг — Club отправит дневной чек-ин в ASA Game и начислит игровой XP.'}</p>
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

Object.assign(extraNames, { subscription: 'Доступ', access: 'Доступ', 'staff-desk': 'Кабинет тренера', 'admin-desk': 'Кабинет администратора' });
ensureAccess();
accessApplyTabs();

function accessIsStaff() {
  return !!(s.staffRole || s.adminRole || (typeof v4Diag !== 'undefined' && v4Diag.staff));
}
function accessIsAdmin() {
  return !!s.adminRole;
}
function accessIsCoach() {
  return accessIsStaff();
}

views.subscription = accessSubscriptionView;
views.access = accessSubscriptionView;

/** Coach desk: diagnostics unlock, athlete list, materials edit entry. */
views['staff-desk'] = () => {
  if (!accessIsCoach()) {
    return page(`${title('Кабинет тренера', 'Нужен код тренера или доступ из Telegram.')}
      <div class="card"><p class="subtitle">Введите код тренера, чтобы открыть диагностику игрокам и править материалы.</p>
      <div class="v4-staff__row"><input id="staff-code" class="field" placeholder="Код тренера" autocomplete="off">${actionBtn('Войти', 'cv3-staff-unlock', 'primary')}</div></div>
      ${goBtn('Назад', 'profile', 'secondary wide')}`);
  }
  const kids = (s.v4Athletes || []).slice(0, 12);
  return page(`${title('Кабинет тренера', 'Диагностика, игроки и материалы.')}
    <div class="card"><div class="eyebrow">СЕГОДНЯ</div><h3>Что сделать</h3>
      <ol class="v4-howto"><li>Открой диагностику нужному игроку</li><li>Проверь материалы ОФП / эфиры / Бауэр / хоккей в деталях</li><li>Загляни в Раздевалку — ленту и стикеры</li></ol>
    </div>
    <div class="card"><b>Диагностика игроку</b><p class="subtitle">Откроет новую диагностику на 7 дней.</p>
      <div class="v4-staff__row"><input id="v4-diag-player" class="field" placeholder="Telegram ID или @username" autocomplete="off">${actionBtn('Открыть', 'v4-diag-unlock', 'primary')}</div>
      ${actionBtn('Обновить список игроков', 'v4-athletes-load', 'link-inline')}
    </div>
    <div class="card"><b>Игроки</b>
      ${kids.length ? `<div class="v4-staff__kids">${kids.map(a => `<div class="v4-staff__kid"><span><strong>${esc(a.name)}</strong><small>${esc(a.age || '—')}${a.team ? ' · ' + esc(a.team) : ''}</small></span><em>${esc(a.parent || '')}</em></div>`).join('')}</div>` : '<p class="subtitle">Список пуст. Нажми «Обновить список игроков».</p>'}
    </div>
    <div class="access-reward-actions">
      ${goBtn('Материалы', 'library', 'primary wide')}
      ${goBtn('Раздевалка', 'locker', 'secondary wide')}
      ${goBtn('Диагностика', 'diagnose', 'secondary wide')}
      ${accessIsAdmin() ? goBtn('Кабинет администратора', 'admin-desk', 'link-inline') : ''}
    </div>
    ${goBtn('В профиль', 'profile', 'link-inline')}
  `);
};

/** Admin desk: broader Club controls — coach tools plus access and content. */
views['admin-desk'] = () => {
  if (!accessIsAdmin()) {
    return page(`${title('Кабинет администратора', 'Нужен код администратора.')}
      <div class="card"><p class="subtitle">Админ видит кабинет тренера и управление доступом Club.</p>
      <div class="v4-staff__row"><input id="admin-code" class="field" placeholder="Код администратора" autocomplete="off">${actionBtn('Войти', 'access-admin-unlock', 'primary')}</div></div>
      ${goBtn('Кабинет тренера', 'staff-desk', 'secondary wide')}
      ${goBtn('Назад', 'profile', 'link-inline')}`);
  }
  const plan = accessPlan();
  return page(`${title('Кабинет администратора', 'Доступ, контент и тренерские инструменты.')}
    <div class="card result-card"><div class="eyebrow">ДОСТУП CLUB</div><h2>${plan === 'full' ? 'Полный Club + Game' : plan === 'game_only' ? 'Только ASA Game' : 'Нет доступа'}</h2>
      <p class="subtitle">Тарифы пока переключаются вручную для проверки. Оплата через бота подключится отдельно.</p>
      ${goBtn('Тарифы и доступ', 'subscription', 'secondary wide')}
    </div>
    <div class="card"><b>Контент</b><p class="subtitle">Материалы академии: ОФП, эфиры, Бауэр, хоккей в деталях. Медиа подтянется после выгрузки из Telegram.</p>
      ${goBtn('Открыть материалы', 'library', 'primary wide')}
      ${actionBtn('+ Новый материал', 'cv3-mat-new', 'secondary wide')}
    </div>
    <div class="card"><b>Команда</b><p class="subtitle">Те же инструменты, что у тренера: диагностика и список игроков.</p>
      ${goBtn('Кабинет тренера', 'staff-desk', 'secondary wide')}
      ${goBtn('Раздевалка', 'locker', 'secondary wide')}
    </div>
    ${goBtn('В профиль', 'profile', 'link-inline')}
  `);
};

const priorAccessActive = productActive;
productActive = () => accessProductActive() || priorAccessActive();

const accessNavigate = navigate;
navigate = function (id, back = false) {
  ensureAccess();
  accessApplyTabs();
  // Normalize unknown routes before the access gate (app.js would otherwise fall back to Today).
  if (!screens.some(v => v[0] === id) && !extraNames[id] && !views[id]) id = '4';
  const openAllowed = new Set(['subscription', 'access', 'profile', 'settings', 'welcome', '16', 'staff-desk', 'admin-desk']);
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
  if (action === 'access-admin-unlock') {
    const code = ($('#admin-code')?.value || value || '').trim();
    if (!code) return;
    if (code === 'asa-admin') {
      s.adminRole = true;
      s.staffRole = true;
      persist();
      toast('Кабинет администратора открыт');
      navigate('admin-desk');
      return;
    }
    // Same staff API gate: admin code may match STAFF_CODE while ADMIN_CODE is not yet wired.
    s.staffCode = code;
    try {
      if (typeof v4LoadDiag === 'function') await v4LoadDiag();
      if (typeof v4Diag !== 'undefined' && v4Diag.staff) {
        s.adminRole = true;
        s.staffRole = true;
        persist();
        toast('Кабинет администратора открыт');
        navigate('admin-desk');
        return;
      }
    } catch { /* fall through */ }
    s.staffCode = '';
    s.adminRole = false;
    persist();
    toast('Неверный код администратора');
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
