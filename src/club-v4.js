/* ASA Club v4: Today, header XP, theme in profile, diagnostics cadence, materials taxonomy with drawn icons. */

/* ---------- ASA icon set: one line weight, duotone fill ---------- */
const v4Glyphs = {
  hockey: '<path class="f" d="M15.5 5h6.4L31.2 31.2h9a3.4 3.4 0 1 1 0 6.8H26.6a4.4 4.4 0 0 1-4.1-2.6L13.2 5H15.5Z"/><path d="M15.5 5h6.4L31.2 31.2h9a3.4 3.4 0 1 1 0 6.8H26.6a4.4 4.4 0 0 1-4.1-2.6L13.2 5H15.5Z"/><ellipse class="f" cx="12" cy="37" rx="6.2" ry="3.1"/><ellipse cx="12" cy="37" rx="6.2" ry="3.1"/><path d="M7 37.2h10"/>',
  ofp: '<path class="f" d="M18 14h12v4H18z"/><path d="M14 18h20v3.5c0 2-1 4-3 5.2L29 38H19l-2-11.3c-2-1.2-3-3.2-3-5.2V18Z"/><path d="M19 38h10M16.5 26h15"/><path d="M12 12h5v8h-5zM31 12h5v8h-5zM8 15h4v5H8zM36 15h4v5h-4z"/>',
  recovery: '<path class="f" d="M24 41S8 31.5 8 19A9 9 0 0 1 24 12a9 9 0 0 1 16 7c0 12.5-16 22-16 22Z"/><path d="M24 41S8 31.5 8 19A9 9 0 0 1 24 12a9 9 0 0 1 16 7c0 12.5-16 22-16 22Z"/><path d="M13 22h7l3-6 4 12 3-6h6"/>',
  food: '<path class="f" d="M16 10c0 5 3.5 8 8 8s8-3 8-8c-3 1-5.5 1-8 0-2.5 1-5 1-8 0Z"/><path d="M14 22h20a2 2 0 0 1 2 2v2H12v-2a2 2 0 0 1 2-2Z"/><path d="M13 26h22l-1.5 12a4 4 0 0 1-4 3.5H18.5a4 4 0 0 1-4-3.5L13 26Z"/>',
  mind: '<path class="f" d="M17 11a7 7 0 0 0-7 8 7 7 0 0 0 4 12v5h10v-4a8 8 0 0 0 6-13 7 7 0 0 0-13-8Z"/><path d="M17 11a7 7 0 0 0-7 8 7 7 0 0 0 4 12v5h10v-4a8 8 0 0 0 6-13 7 7 0 0 0-13-8Z"/><path d="M20 22h.01M24 19h.01M28 22h.01M24 25h.01"/><path d="M31 34h7a4 4 0 0 0 0-8 5 5 0 0 0-4-4"/>',
  gear: '<path class="f" d="M15 18a9 9 0 1 0 0 18 9 9 0 0 0 0-18Z"/><path d="M15 18a9 9 0 1 0 0 18 9 9 0 0 0 0-18Zm0 5.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7Z"/><path d="M27 14h14v5l-4 2 2 4 5 1v5l-5 1-2 4 4 2v5H27l-2-4-4 1-1 5h-5l-1-5-4-1-2 4H8v-5l4-2-2-4-5-1v-5l5-1 2-4-4-2v-5h10l2 4 4-1 1-5h5l1 5 4 1 2-4Z"/>',
  live: '<path class="f" d="M8 12h32a3 3 0 0 1 3 3v16a3 3 0 0 1-3 3H8a3 3 0 0 1-3-3V15a3 3 0 0 1 3-3Z"/><path d="m20 18 10 6-10 6V18Z"/><path d="M16 40h16M24 34v6"/>',
  shot: '<path class="f" d="M29 34c0-1.7 2.8-3 6.2-3s6.2 1.3 6.2 3-2.8 3-6.2 3-6.2-1.3-6.2-3Z"/><path d="M29 34c0-1.7 2.8-3 6.2-3s6.2 1.3 6.2 3-2.8 3-6.2 3-6.2-1.3-6.2-3Z"/><path d="M6 16h15M5 23h18M8 30h14"/><path d="m28 8-5 14"/>',
  skate: '<path class="f" d="M11 11h11l2 11c6.5 0 15 2.2 15 9.2V34H11Z"/><path d="M11 11h11l2 11c6.5 0 15 2.2 15 9.2V34H11Z"/><path d="M8 40h32a3 3 0 0 0 3-3M15 34v6m15-6v6"/><path d="M21 16h-4m6 6H17"/>',
  puck: '<path class="f" d="M15 33c0-1.8 3.4-3.2 7.5-3.2s7.5 1.4 7.5 3.2-3.4 3.2-7.5 3.2S15 34.8 15 33Z"/><path d="M15 33c0-1.8 3.4-3.2 7.5-3.2s7.5 1.4 7.5 3.2-3.4 3.2-7.5 3.2S15 34.8 15 33Z"/><path d="M9 15c4.5-6 13-8.5 20-6"/><path d="M35 14c3.5 3 5.5 7.5 5.5 12"/><path d="m34 10 1.2 3.8-3.7.7M38 21.5l1.6 3.6 3.1-2.1"/>',
  tactics: '<path class="f" d="M8 10h32a3 3 0 0 1 3 3v22a3 3 0 0 1-3 3H8a3 3 0 0 1-3-3V13a3 3 0 0 1 3-3Z"/><path d="m13 16 5 5m0-5-5 5"/><path d="M29 30a4 4 0 1 0 8 0 4 4 0 0 0-8 0Z"/><path d="M18 25c3.5.2 7.2 1.5 10 4" stroke-dasharray="2.8 3"/><path d="m25 27 3.2 2.2-.8 3.6"/>',
  strength: '<path class="f" d="M13 15h5v18h-5zM30 15h5v18h-5z"/><path d="M13 15h5v18h-5zM30 15h5v18h-5zM7 19h6v10H7zM35 19h6v10h-6zM18 24h12"/>',
  sleep: '<path class="f" d="M33 32A13.5 13.5 0 0 1 19 13a13.5 13.5 0 1 0 14 19Z"/><path d="M33 32A13.5 13.5 0 0 1 19 13a13.5 13.5 0 1 0 14 19Z"/><path d="M31 10.5 33.2 15 38 15.4l-3.5 3.2.9 4.6L31 20.8l-4.4 2.4.9-4.6-3.5-3.2 4.8-.4Z"/>',
  injury: '<path class="f" d="m12 27 15-15a5.5 5.5 0 0 1 8 8L20 35a5.5 5.5 0 0 1-8-8Z"/><path d="m12 27 15-15a5.5 5.5 0 0 1 8 8L20 35a5.5 5.5 0 0 1-8-8Z"/><path d="m19 20 10 10"/>',
  season: '<path class="f" d="M10 13h28a3 3 0 0 1 3 3v22a3 3 0 0 1-3 3H10a3 3 0 0 1-3-3V16a3 3 0 0 1 3-3Z"/><path d="M10 13h28a3 3 0 0 1 3 3v22a3 3 0 0 1-3 3H10a3 3 0 0 1-3-3V16a3 3 0 0 1 3-3ZM7 21h34"/><path d="M17 9v7m14-7v7"/><path d="m19 30 3.2 3.2L30 25.5"/>',
  mobility: '<path class="f" d="M24 12a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7Z"/><path d="M24 12a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7Z"/><path d="M10 20c5 1 9 1 14 1s9 0 14-1M24 21v8l-7 12m7-12 7 12"/>',
  pill: '<path class="f" d="M15 29 29 15a6.5 6.5 0 0 1 9 9L24 38a6.5 6.5 0 0 1-9-9Z"/><path d="M15 29 29 15a6.5 6.5 0 0 1 9 9L24 38a6.5 6.5 0 0 1-9-9Z"/><path d="m22 22 9 9"/>',
  gameday: '<path class="f" d="M24 7 28.5 17l11 1.4-8.2 7.4 2.2 11L24 31.5 14.5 36.8l2.2-11-8.2-7.4 11-1.4Z"/><path d="M24 7 28.5 17l11 1.4-8.2 7.4 2.2 11L24 31.5 14.5 36.8l2.2-11-8.2-7.4 11-1.4Z"/>',
  bowl: '<path class="f" d="M8 23h32a16 16 0 0 1-32 0Z"/><path d="M8 23h32a16 16 0 0 1-32 0Z"/><path d="M18 40h12M19 16c0-3 2-4 2-7m6 7c0-3 2-4 2-7"/>',
  drop: '<path class="f" d="M24 7s12 13 12 22a12 12 0 0 1-24 0C12 20 24 7 24 7Z"/><path d="M24 7s12 13 12 22a12 12 0 0 1-24 0C12 20 24 7 24 7Z"/><path d="M18 30a6 6 0 0 0 6 5.5"/>',
  plate: '<path class="f" d="M24 11a13 13 0 1 0 0 26 13 13 0 0 0 0-26Z"/><path d="M24 11a13 13 0 1 0 0 26 13 13 0 0 0 0-26Zm0 6a7 7 0 1 0 0 14 7 7 0 0 0 0-14Z"/><path d="M5 11v7a2.5 2.5 0 0 0 2.5 2.5V38M5 11v5m5-5v7a2.5 2.5 0 0 1-2.5 2.5M43 11v27m0-27c-2.8 2-3.5 5.5-3.5 9H43"/>',
  shield: '<path class="f" d="M24 7 38 12.5V23c0 8.5-6 14.8-14 18.2C16 37.8 10 31.5 10 23V12.5Z"/><path d="M24 7 38 12.5V23c0 8.5-6 14.8-14 18.2C16 37.8 10 31.5 10 23V12.5Z"/><path d="m17.5 23.5 4.8 4.8 8.5-9.5"/>',
  focus: '<path class="f" d="M24 9a15 15 0 1 0 0 30 15 15 0 0 0 0-30Z"/><path d="M24 9a15 15 0 1 0 0 30 15 15 0 0 0 0-30Zm0 7a8 8 0 1 0 0 16 8 8 0 0 0 0-16Zm0 6.5a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3Z"/><path d="M24 4v5m0 30v5M4 24h5m30 0h5"/>',
  wave: '<path class="f" d="M6 30c4-6 8-6 12 0s8 6 12 0 8-6 12 0v9H6Z"/><path d="M6 30c4-6 8-6 12 0s8 6 12 0 8-6 12 0M6 20c4-6 8-6 12 0s8 6 12 0 8-6 12 0"/>',
  family: '<path class="f" d="M16 18a5 5 0 1 0 0-10 5 5 0 0 0 0 10Zm17 3.5a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z"/><path d="M16 18a5 5 0 1 0 0-10 5 5 0 0 0 0 10Zm17 3.5a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM6 40v-5.5a10 10 0 0 1 20 0V40m2 0v-3.5a7 7 0 0 1 14 0V40"/>',
  stick: '<path class="f" d="M15.5 5h6.4L31.2 31.2h9a3.4 3.4 0 1 1 0 6.8H26.6a4.4 4.4 0 0 1-4.1-2.6L13.2 5H15.5Z"/><path d="M15.5 5h6.4L31.2 31.2h9a3.4 3.4 0 1 1 0 6.8H26.6a4.4 4.4 0 0 1-4.1-2.6L13.2 5H15.5Z"/><ellipse class="f" cx="12" cy="37" rx="6.2" ry="3.1"/><ellipse cx="12" cy="37" rx="6.2" ry="3.1"/>',
  grid: '<path class="f" d="M9 9h13v13H9zM26 26h13v13H26z"/><path d="M9 9h13v13H9zM26 9h13v13H26zM9 26h13v13H9zM26 26h13v13H26z"/>',
  target: '<path class="f" d="M24 9a15 15 0 1 0 0 30 15 15 0 0 0 0-30Z"/><path d="M24 9a15 15 0 1 0 0 30 15 15 0 0 0 0-30Zm0 6.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17Zm0 5.5a3 3 0 1 0 0 6 3 3 0 0 0 0-6Z"/><path d="M24 24 39 9m-5.5 0H39v5.5"/>',
  sun: '<path class="f" d="M24 14a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17Z"/><path d="M24 14a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17Z"/><path d="M24 6.5v4M24 37.5v4M6.5 24h4M37.5 24h4M12.2 12.2l2.8 2.8M33 33l2.8 2.8M33 12.2l2.8-2.8M12.2 35.8l2.8-2.8"/><path d="M10 39.5h28"/><path d="M14 39.5c2.8-4.5 6.5-7 10-7s7.2 2.5 10 7"/>',
  moon: '<path class="f" d="M30.5 8.5A14.5 14.5 0 1 0 39 29.2 12 12 0 0 1 30.5 8.5Z"/><path d="M30.5 8.5A14.5 14.5 0 1 0 39 29.2 12 12 0 0 1 30.5 8.5Z"/><path d="m33.5 14.5 1 2.2 2.3.3-1.7 1.5.5 2.2-2.1-1.2-2.1 1.2.5-2.2-1.7-1.5 2.3-.3Z"/>',
  pulse: '<path class="f" d="M24 41S8 31.5 8 19A9 9 0 0 1 24 12a9 9 0 0 1 16 7c0 12.5-16 22-16 22Z"/><path d="M24 41S8 31.5 8 19A9 9 0 0 1 24 12a9 9 0 0 1 16 7c0 12.5-16 22-16 22Z"/><path d="M12 23h7l2.8-6 3.8 12 2.6-6H36"/>',
};
function v4Icon(name, size = 28) {
  return `<svg class="v4-ico" width="${size}" height="${size}" viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${v4Glyphs[name] || v4Glyphs.grid}</svg>`;
}
function v4Art(name, cls = 'v4-art') {
  return `<span class="${cls}" style="--art:var(--ico-${name})" aria-hidden="true"></span>`;
}
function v4MatArt(key) {
  return `var(--mat-${key})`;
}

/* ---------- Header: progress instead of theme toggle ---------- */
const v4Render = render;
render = function () {
  v4Render();
  const toggle = $('#app-head .theme-button');
  if (toggle) toggle.outerHTML = `<button class="v4-head-xp" data-action="go" data-value="11" aria-label="Мой прогресс: ${s.xp} XP">${icon('bolt', 14)}<b>${s.xp.toLocaleString('ru-RU')}</b>${s.streak ? `<i>${icon('fire', 12)}${s.streak}</i>` : ''}</button>`;
};

/* ---------- Profile: theme lives here ---------- */
const v4Profile = views.profile;
views.profile = () => v4Profile().replace('<nav class="cv3-menu"', `<section class="v4-theme"><b>Тема</b><div class="cv3-seg">${[['auto', 'Авто'], ['light', 'Светлая'], ['dark', 'Тёмная']].map(([v, l]) => `<button class="${asaThemePreference === v ? 'is-on' : ''}" data-action="brand-theme" data-value="${v}">${l}</button>`).join('')}</div></section><nav class="cv3-menu"`);

/* ---------- Diagnostics cadence ---------- */
const v4Diag = { loaded: false, unlocked: false, staff: false };
function v4StaffHeaders() {
  return { 'Content-Type': 'application/json', ...(telegramWebApp?.initData ? { 'X-Init-Data': telegramWebApp.initData } : {}), ...(s.staffCode ? { 'X-Staff-Code': s.staffCode } : {}) };
}
async function v4LoadDiag() {
  if (!telegramWebApp?.initData) { v4Diag.loaded = true; return; }
  try {
    const data = await fetch('/api/diagnostics/status', { headers: v4StaffHeaders(), signal: AbortSignal.timeout(8000) }).then(r => r.json());
    v4Diag.unlocked = !!data.unlocked; v4Diag.staff = !!data.staff;
    s.staffRole = !!data.staff;
    if (v4Diag.staff) {
      const roster = await fetch('/api/locker/athletes', { headers: v4StaffHeaders(), signal: AbortSignal.timeout(8000) }).then(r => r.ok ? r.json() : null).catch(() => null);
      if (roster?.athletes) { s.v4Athletes = roster.athletes; persist(); }
    }
  } catch {}
  v4Diag.loaded = true;
  if (['4', 'diagnose'].includes(current)) render();
}
v4LoadDiag();
const v4DiagOpen = () => !ensureAcademy().problem || v4Diag.unlocked || cv3IsStaff();
function v4NextMonth() {
  const d = new Date(); d.setMonth(d.getMonth() + 1, 1);
  return d.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' });
}
const v4Zones = () => academyDiagnostics.zones;
const v4ZoneIcon = { 'Тело': 'pulse', 'Физика': 'strength', 'Хоккей': 'stick', 'Видео / Игра': 'tactics', 'Голова': 'focus' };

function v4DiagCard() {
  const a = ensureAcademy();
  if (!a.problem) return `<button class="v4-diag" data-action="go" data-value="diagnose">
    <span class="v4-diag__ico">${v4Art('target', 'v4-art is-diag')}</span>
    <span class="v4-diag__txt"><small>Раз в месяц</small><b>Диагностика месяца</b><em>1 тест · найдём главное, над чем работать</em></span>
    <span class="v4-diag__go">${icon('chevron', 18)}</span>
  </button>`;
  return `<section class="v4-month">
    <button class="v4-month__head" data-action="go" data-value="diagnose"><span class="v4-diag__ico is-small">${v4Art('target', 'v4-art is-diag-sm')}</span><span><small>Проблема месяца</small><b>${esc(a.problem.label)}</b></span>${icon('chevron', 16)}</button>
    ${cv3MonthBlock()}
    <p class="v4-month__next">${v4Diag.unlocked ? 'Тренер открыл новую диагностику' : 'Следующая диагностика — ' + v4NextMonth()}</p>
  </section>`;
}
function v4DiagLocked() {
  const a = ensureAcademy(), p = a.problem;
  return `<section class="page v4-diag-page">
    <header class="v4-hero"><span class="v4-diag__ico">${v4Art('target', 'v4-art is-diag')}</span><div><small>Проблема месяца</small><h1>${esc(p.label)}</h1></div></header>
    <div class="v4-facts">
      <div><small>Зона</small><b>${esc(p.zone)}</b></div>
      <div><small>Тест</small><b>${esc(p.testName || '—')}</b></div>
      <div><small>Пройдена</small><b>${esc(new Date(p.recordedAt).toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' }))}</b></div>
      <div><small>Следующая</small><b>${esc(v4NextMonth())}</b></div>
    </div>
    <h2 class="cv3-h">Материалы недели</h2>
    ${cv3MonthBlock()}
    <p class="v4-hint">${icon('lock', 14)} Новая диагностика откроется ${esc(v4NextMonth())}. Раньше — только если откроет тренер.</p>
    <button class="v4-diag-wait" data-action="academy-reset-problem" aria-disabled="true">${icon('lock', 16)} Пройти новую диагностику</button>
    <p class="v4-diag-wait__note">Вернитесь через месяц — диагностика откроется ${esc(v4NextMonth())}.</p>
    ${v4StaffDiagPanel()}
  </section>`;
}
function v4StaffDiagPanel() {
  if (!cv3IsStaff()) return '';
  const kids = (s.v4Athletes || []).filter(a => a.parent || (a.age && a.age !== '18 лет и старше')).slice(0, 8);
  return `<section class="v4-staff">
    <b>Тренеру</b>
    <p>Открыть диагностику конкретному игроку на 7 дней.</p>
    <div class="v4-staff__row"><input id="v4-diag-player" class="field" placeholder="Telegram ID или @username" autocomplete="off">${actionBtn('Открыть', 'v4-diag-unlock', 'primary')}</div>
    ${ensureAcademy().problem ? actionBtn('Пройти заново самому', 'academy-reset-problem', 'link-inline') : ''}
    <div class="v4-staff__kids">
      <b>Родители в анкетах</b>
      ${kids.length ? kids.map(a => `<div class="v4-staff__kid"><span><strong>${esc(a.name)}</strong><small>${esc(a.age || '—')}${a.team ? ' · ' + esc(a.team) : ''}</small></span><em>${esc(a.parent || 'нет контакта')}</em></div>`).join('') : `<p>Пока нет игроков с контактом родителя. ${actionBtn('Обновить список', 'v4-athletes-load', 'link-inline')}</p>`}
      ${kids.length ? actionBtn('Обновить список', 'v4-athletes-load', 'link-inline') : ''}
    </div>
  </section>`;
}
const v4ZoneShort = { 'Физика': 'Физика', 'Хоккей': 'Хоккей', 'Видео / Игра': 'Видео', 'Голова': 'Голова', 'Тело': 'Тело' };
function v4DiagList() {
  const a = ensureAcademy();
  const zones = v4Zones();
  const zone = zones.find(z => z.zone === s.v4DiagZone) || zones[0];
  return `<section class="page v4-diag-page">
    <header class="v4-hero"><span class="v4-diag__ico">${v4Art('target', 'v4-art is-diag')}</span><div><small>${v4Diag.unlocked && a.problem ? 'Открыта тренером' : 'Доступна до конца месяца'}</small><h1>Диагностика</h1></div></header>
    <ol class="v4-steps-mini"><li>Зона</li><li>1 тест</li><li>План на месяц</li></ol>
    <div class="v4-zone-row" role="tablist">${zones.map(z => `<button role="tab" class="v4-zone ${z === zone ? 'is-on' : ''}" data-action="v4-diag-zone" data-value="${esc(z.zone)}" aria-label="${esc(z.zone)}"><span class="v4-zone__art">${v4Art(v4ZoneIcon[z.zone] || 'grid', 'v4-art is-zone')}</span><span>${esc(v4ZoneShort[z.zone] || z.zone)}</span></button>`).join('')}</div>
    <p class="v4-zone-focus"><b>${esc(zone.zone)}</b> · ${esc(zone.problemFocus)}</p>
    <div class="v4-tests">${zone.tests.map(t => `<button class="v4-test" data-action="academy-test" data-value="${esc(t.id)}"><span><b>${esc(t.name)}</b><small>${esc(String(t.assesses).split(/[.;]/)[0])}</small></span>${icon('chevron', 16)}</button>`).join('')}</div>
    <div class="v4-profile-pick"><span class="v4-profile-pick__ico">${v4Icon('grid', 18)}</span><div><small>Подбор материалов</small><select class="field" id="academy-profile">${academyProfileOptions.map(p => `<option ${p === a.profile ? 'selected' : ''}>${esc(p)}</option>`).join('')}</select></div></div>
    ${v4StaffDiagPanel()}
  </section>`;
}
function v4DiagTest(testId) {
  const test = v4Zones().flatMap(z => z.tests.map(t => ({ ...t, zone: z.zone }))).find(t => t.id === testId);
  if (!test) return v4DiagList();
  return `<section class="page v4-diag-page">
    <header class="v4-test-head"><small>${esc(test.zone)}</small><h1>${esc(test.name)}</h1><p>${esc(test.assesses)}</p></header>
    ${test.equipment ? `<div class="v4-chip-line">${icon('layers', 14)}<span>${esc(test.equipment)}</span></div>` : ''}
    <h2 class="cv3-h">Как пройти</h2>
    <ol class="v4-howto">${test.steps.map(step => `<li>${esc(step)}</li>`).join('')}</ol>
    <h2 class="cv3-h">Результат</h2>
    <div class="v4-fields">${test.fields.map((field, i) => `<label><span>${esc(field.label)}</span><input class="field diag-field" id="diag-f-${i}" data-key="${esc(field.key)}" maxlength="80"></label>`).join('')}</div>
    <label class="v4-field-wide"><span>Главная проблема одной фразой</span><input class="field" id="diag-problem" maxlength="120" placeholder="Например: слабый первый шаг"></label>
    <label class="v4-field-wide"><span>Заметка · необязательно</span><textarea id="diag-note" class="field" rows="2" maxlength="1000"></textarea></label>
    <p id="form-error" class="error-text"></p>
    ${actionBtn('Сохранить и собрать план', 'academy-save-test', 'primary wide', test.id)}
    <p class="v4-hint">${icon('info', 14)} ${esc(test.limits || 'Не проводить при боли или болезни.')}</p>
  </section>`;
}
views.diagnose = () => {
  const id = s.academy?.openTest;
  if (!v4DiagOpen()) return v4DiagLocked();
  return id ? v4DiagTest(id) : v4DiagList();
};

/* ---------- Today ---------- */
function v4RoutineBtn(period) {
  const items = liteRoutineItems(period), done = Object.values(liteRoutineDoneMap(period)).filter(Boolean).length;
  const full = items.length && done >= items.length;
  const ico = `<span class="v4-rt-btn__ico is-art">${v4Art(period === 'morning' ? 'sun' : 'moon', 'v4-art is-rt')}</span>`;
  return `<button class="v4-rt-btn ${full ? 'is-done' : ''} is-${period}" data-action="go" data-value="routine-${period}">
    ${ico}
    <span class="v4-rt-btn__txt"><b>${period === 'morning' ? 'Утро' : 'Вечер'}</b><small>${full ? 'Готово' : `${done} из ${items.length}`}</small></span>
    <span class="v4-rt-btn__bar"><i style="width:${items.length ? Math.round(done / items.length * 100) : 0}%"></i></span>
  </button>`;
}
function v4DailyBlock() {
  const checkin = liteCheckinDone();
  return `<div class="v4-daily">
    <button class="v4-mon ${checkin ? 'is-done' : ''}" data-action="go" data-value="4a">
      <span class="v4-mon__ico">${checkin ? icon('check', 22) : v4Icon('pulse', 26)}</span>
      <span class="v4-mon__txt"><b>Мониторинг</b><small>${checkin ? 'Заполнен сегодня' : 'Сон, пульс, самочувствие'}</small></span>
      <span class="v4-mon__tag">${checkin ? 'Изменить' : '3 мин · +5 XP'}</span>
    </button>
    <div class="v4-rt"><span class="v4-rt__label">Рутина</span>${v4RoutineBtn('morning')}${v4RoutineBtn('evening')}</div>
  </div>`;
}
function v4TaskBlock() {
  const t = currentTask(), done = completed(), card = cv3MaterialFor(t.type);
  const body = String(t.description || t.action || '').trim();
  const moduleKey = String(t.type || '').toLowerCase();
  const moduleIco = ({ hockey: 'stick', ofp: 'strength', recovery: 'pulse', mind: 'focus', food: 'bowl', gear: 'shield', physics: 'strength', body: 'pulse', video: 'tactics', game: 'tactics' }[moduleKey] || ({ 'физика': 'strength', 'хоккей': 'stick', 'тело': 'pulse', 'голова': 'focus' }[String(t.tag || '').toLowerCase()] || 'target'));
  const moduleArtKey = ({ hockey: 'hockey', ofp: 'strength', recovery: 'pulse', mind: 'focus', food: 'bowl', gear: 'shield', physics: 'strength', body: 'pulse', video: 'tactics', game: 'tactics' }[moduleKey]
    || ({ 'физика': 'strength', 'хоккей': 'hockey', 'тело': 'pulse', 'голова': 'focus' }[String(t.tag || '').toLowerCase()] || moduleIco));
  return `<section class="v4-task ${done ? 'is-done' : ''}">
    <div class="v4-task__hero">
      <span class="v4-task__badge">${v4Art(moduleArtKey === 'stick' ? 'hockey' : moduleArtKey, 'v4-art is-task')}</span>
      <div class="v4-task__hero-txt">
        <small>Задание дня</small>
        <b>${esc(t.tag || 'Хоккей')}</b>
      </div>
      <span class="v4-task__meta">${t.duration ? `<i>${icon('clock', 13)}${esc(t.duration)}</i>` : ''}<i class="is-xp">${icon('bolt', 13)}+10 XP</i></span>
    </div>
    <h2>${esc(t.label)}</h2>
    ${body ? `<div class="v4-task__part"><span>Что сделать</span>${body.split(/\n+/).map(p => `<p>${esc(p)}</p>`).join('')}</div>` : ''}
    ${t.focus ? `<div class="v4-task__part"><span>На что смотреть</span><p>${esc(t.focus)}</p></div>` : ''}
    ${card ? `<button class="v4-task__mat" data-action="cv3-mat" data-value="${card.id}"><span class="cv3-thumb" style="--cover:var(--cover-${cv3Cover(card)})">${icon(card.format === 'видео' ? 'play' : 'book', 15)}</span><span><small>Материал к заданию</small><b>${esc(card.title)}</b></span>${icon('chevron', 16)}</button>` : ''}
    ${!done && s.taskType === 'mind' ? `<textarea id="mind-result" class="field" rows="2" maxlength="600" aria-label="Что получилось" placeholder="Что получилось после практики?">${esc(s.mindDraft || '')}</textarea><p id="mind-error" class="error-text"></p>` : ''}
    ${done ? `<div class="v4-task__done">${icon('check', 18)} Выполнено</div>${actionBtn('Следующее задание', 'cv3-next-task', 'secondary wide')}` : actionBtn('Выполнено', 'complete', 'primary wide')}
  </section>`;
}
views['4'] = views['5'] = () => {
  if (!s.started) { s.started = true; persist(); }
  const date = new Date().toLocaleDateString('ru-RU', { weekday: 'long', day: 'numeric', month: 'long' });
  const first = String(s.name || '').trim().split(/\s+/)[0];
  return `<section class="page v4-today">
    <header class="v4-today__head"><small>${esc(date)}</small><h1>${first && first !== 'Игрок' ? esc(first) + ', сегодня' : 'Сегодня'}</h1></header>
    ${v4DailyBlock()}
    ${v4TaskBlock()}
    ${v4DiagCard()}
  </section>`;
};

/* ---------- Materials: blocks → sections → topics → list ---------- */
const v4T = (key, label, ico, re) => ({ key, label, ico, re });
const v4HockeyTopics = [
  v4T('shot', 'Бросок', 'shot', /брос|кистев|щелч|one-?timer|ван-?тайм|снюс|завершен/i),
  v4T('skate', 'Катание', 'skate', /катан|ребр|шаг|mohawk|моухок|вираж|оверлап|разворот|тормож|посадк|старт|скорост|смена направ|реверс|crossover|кроссовер/i),
  v4T('puck', 'Шайба и пас', 'puck', /дриблинг|обвод|обыгр|шайб|укрыв|пас|передач|жонглир|клюшк.*контрол|вывод/i),
  v4T('game', 'Игра и тактика', 'tactics', /1\s?[×x]\s?1|оборон|синей|вбрасыв|давлени|выход|позиц|зон|тактик|два в один|ближний|профиль .*игрок|роль|защитник|нападающ/i),
  v4T('goalie', 'Вратарская техника', 'shield', /вратар|ворот|блин|ловушк|сейв|баттерфляй|t-push|т-пуш|по-вратарски/i),
  v4T('body', 'Сила и физика', 'strength', /сил|мощн|кор\b|кор |трениров|межсезон|медбол|энерг|прыж|выносл|перетрен|зал|разминк/i),
  v4T('head', 'Голова', 'focus', /стресс|настро|психолог|фокус|уверен|сломать|давлен|головой|глаз/i),
  v4T('kit', 'Экипировка', 'stick', /клюшк|коньк|экипир|заточ/i),
  v4T('life', 'Питание и восстановление', 'bowl', /питан|углевод|сладк|съест|еда|перекус|сон|восстанов|hrv|вср|травм|диагноз/i),
];
const v4Taxonomy = [
  { key: 'hockey', title: 'Хоккей', ico: 'hockey', tone: 'ice', match: c => ['нападающие', 'защитники', 'вратари', 'хоккей в деталях'].includes(c.sourceSection),
    subs: [['forward', 'Нападающие', 'shot', 'нападающие'], ['defense', 'Защитники', 'shield', 'защитники'], ['goalie', 'Вратари', 'shield', 'вратари'], ['detail', 'В деталях', 'focus', 'хоккей в деталях']], topics: v4HockeyTopics },
  { key: 'ofp', title: 'ОФП', ico: 'strength', tone: 'volt', match: c => /офп|физик/i.test([c.sourceSection, c.section, c.catalogType].join(' ')),
    topics: [v4T('power', 'Сила и мощность', 'strength', /сил|мощн|прыж|рыв/i), v4T('speed', 'Скорость', 'skate', /скорост|старт|спринт/i), v4T('mob', 'Мобильность', 'mobility', /мобил|растяж|гибк/i)] },
  { key: 'recovery', title: 'Восстановление', ico: 'pulse', tone: 'mint', match: c => ['реабилитация', 'биохакинг'].includes(c.sourceSection),
    topics: [v4T('sleep', 'Сон', 'sleep', /сон|сна|спать|ночь|поздно/i), v4T('injury', 'Боль и травмы', 'injury', /бол|травм|реабил|пах|колен|спин|поясниц|стоп|суста|связ|просту/i), v4T('season', 'Межсезонье', 'season', /межсезон|фаза|сезон|выход на л/i), v4T('mob', 'Мобильность', 'mobility', /мобил|растяж|гибк|амплитуд/i), v4T('bio', 'Биохакинг и добавки', 'pill', /биохак|добав|креатин|гаджет|витамин/i), v4T('load', 'Нагрузка и кардио', 'pulse', /кардио|нагруз|перетрен|форм|усталост|выгоран|перегор/i)] },
  { key: 'food', title: 'Питание', ico: 'bowl', tone: 'sun', match: c => c.sourceSection === 'питание',
    topics: [v4T('gameday', 'День игры', 'gameday', /игр|матч|перед|день/i), v4T('after', 'После тренировки', 'bowl', /после|восстанов|утро после|ужин/i), v4T('supp', 'Добавки', 'pill', /добав|кофеин|креатин|протеин|изотоник|витамин/i), v4T('water', 'Вода и напитки', 'drop', /вод|напит|изотоник|шейк|гидрат/i), v4T('base', 'База питания', 'plate', /.*/)] },
  { key: 'mind', title: 'Психология', ico: 'focus', tone: 'violet', match: c => ['психология', 'личность атлета'].includes(c.sourceSection),
    topics: [v4T('conf', 'Уверенность', 'shield', /уверен|сомнен|миф/i), v4T('ready', 'Настрой на игру', 'focus', /настро|ритуал|подготов|матч|просмотр/i), v4T('errors', 'Ошибки и стресс', 'wave', /ошиб|стресс|давлен|перегруз|неудач|выгоран|темперамент/i), v4T('parents', 'Родителям', 'family', /родител|ребен|ребён|детск/i), v4T('growth', 'Рост и мотивация', 'gameday', /прогресс|мотив|потол|цел|дисциплин|запасн/i)] },
  { key: 'gear', title: 'Экипировка', ico: 'gear', tone: 'steel', match: c => c.sourceSection === 'экипировка',
    topics: [v4T('skates', 'Коньки', 'skate', /коньк|лезв|заточ/i), v4T('stick', 'Клюшки', 'stick', /клюшк|крюк|загиб/i), v4T('protect', 'Защита', 'shield', /шлем|защит|перчат|налок|нагрудн/i)] },
  { key: 'live', title: 'Эфиры', ico: 'live', tone: 'fire', match: c => c.sourceSection === 'эфир', topics: [] },
];
Object.assign(extraNames, { 'mat-sub': 'Материалы', 'mat-topic': 'Материалы' });
const v4PriorActive = productActive;
productActive = () => ['mat-block', 'mat-sub', 'mat-topic', 'mat-edit'].includes(current) ? 'library' : v4PriorActive();
const v4Text = c => [c.title, c.summary].join(' ');
function v4TopicsFor(list, topics) {
  const buckets = topics.map(t => ({ ...t, items: [] })), other = { key: 'other', label: 'Разное', ico: 'grid', items: [] };
  for (const card of list) (buckets.find(t => t.re.test(v4Text(card))) || other).items.push(card);
  return [...buckets, other].filter(t => t.items.length);
}
const v4Block = () => v4Taxonomy.find(b => b.key === s.v4Block) || v4Taxonomy[0];
const v4Sub = b => b.subs?.find(x => x[0] === s.v4Sub) || null;
function v4ListFor(b, sub) {
  const list = cv3AllMaterials().filter(b.match);
  return sub ? list.filter(c => c.sourceSection === sub[3]) : list;
}
const v4Count = n => `${n} ${cv3Plural(n, 'материал', 'материала', 'материалов')}`;
function v4Tile(action, value, ico, label, count, tone, art) {
  if (art) {
    return `<button class="v4-tile has-art tone-${tone}" style="--tile:${v4MatArt(art)}" data-action="${action}" data-value="${esc(value)}"><b>${esc(label)}</b><small>${v4Count(count)}</small></button>`;
  }
  const artKey = ico === 'stick' ? 'hockey' : (ico || 'grid');
  return `<button class="v4-tile tone-${tone}" data-action="${action}" data-value="${esc(value)}"><span class="v4-tile__ico is-art">${v4Art(artKey, 'v4-art is-tile')}</span><b>${esc(label)}</b><small>${v4Count(count)}</small></button>`;
}
function v4Crumbs(parts) {
  return `<nav class="v4-crumbs">${parts.map(([label, go], i) => i < parts.length - 1 ? `<button data-action="${go[0]}" data-value="${esc(go[1])}">${esc(label)}</button><span>/</span>` : `<b>${esc(label)}</b>`).join('')}</nav>`;
}
function v4Hero(b, title, count) {
  const art = b.key ? ` style="--tile:${v4MatArt(b.key)}"` : '';
  return `<header class="v4-mhero has-art tone-${b.tone}"${art}><div><h1>${esc(title)}</h1><small>${v4Count(count)}</small></div></header>`;
}
function v4TopicGrid(b, list) {
  const topics = v4TopicsFor(list, b.topics || []);
  if (topics.length <= 1) return `<div class="cv3-mlist">${list.slice(0, s.v4Shown || 30).map(cv3MatRow).join('')}</div>${list.length > (s.v4Shown || 30) ? actionBtn('Показать ещё', 'v4-more', 'secondary wide') : ''}`;
  return `<div class="v4-tiles">${topics.map(t => v4Tile('v4-topic', t.key, t.ico, t.label, t.items.length, b.tone)).join('')}</div>`;
}
function v4BlocksGrid() {
  return `<div class="v4-tiles is-blocks">${v4Taxonomy.map(b => v4Tile('v4-block', b.key, b.ico, b.title, cv3AllMaterials().filter(b.match).length, b.tone, b.key)).join('')}</div>
    ${cv3IsStaff() ? actionBtn('+ Новый материал', 'cv3-mat-new', 'secondary wide') : ''}`;
}
views.library = views.saved = () => `<section class="page v4-lib">
  <h1>Материалы</h1>
  <label class="cv3-search">${icon('search', 18)}<span class="sr-only">Поиск</span><input id="cv3-search" type="search" placeholder="Поиск по материалам" autocomplete="off" value="${esc(s.cv3Query || '')}"></label>
  <div id="cv3-lib-body">${s.cv3Query ? cv3SearchResults(s.cv3Query) : v4BlocksGrid()}</div>
</section>`;
document.addEventListener('input', e => {
  if (e.target.id !== 'cv3-search') return;
  const body = $('#cv3-lib-body');
  if (body && !e.target.value.trim()) body.innerHTML = v4BlocksGrid();
});
views['mat-block'] = () => {
  const b = v4Block(), list = v4ListFor(b, null);
  return `<section class="page v4-lib">
    ${v4Crumbs([['Материалы', ['go', 'library']], [b.title]])}
    ${v4Hero(b, b.title, list.length)}
    ${b.subs ? `<div class="v4-tiles">${b.subs.map(sub => v4Tile('v4-sub', sub[0], sub[2], sub[1], v4ListFor(b, sub).length, b.tone)).join('')}</div>` : v4TopicGrid(b, list)}
  </section>`;
};
views['mat-sub'] = () => {
  const b = v4Block(), sub = v4Sub(b);
  if (!sub) return views['mat-block']();
  const list = v4ListFor(b, sub);
  return `<section class="page v4-lib">
    ${v4Crumbs([['Материалы', ['go', 'library']], [b.title, ['v4-block', b.key]], [sub[1]]])}
    ${v4Hero(b, sub[1], list.length)}
    ${v4TopicGrid(b, list)}
  </section>`;
};
views['mat-topic'] = () => {
  const b = v4Block(), sub = v4Sub(b);
  const topic = v4TopicsFor(v4ListFor(b, sub), b.topics || []).find(t => t.key === s.v4Topic);
  if (!topic) return sub ? views['mat-sub']() : views['mat-block']();
  const shown = s.v4Shown || 30;
  const crumbs = [['Материалы', ['go', 'library']], [b.title, ['v4-block', b.key]], ...(sub ? [[sub[1], ['v4-sub', sub[0]]]] : []), [topic.label]];
  return `<section class="page v4-lib">
    ${v4Crumbs(crumbs)}
    <header class="v4-mhero tone-${b.tone}"><span class="v4-mhero__ico is-art">${v4Art(topic.ico === 'stick' ? 'hockey' : topic.ico, 'v4-art is-hero')}</span><div><h1>${esc(topic.label)}</h1><small>${esc(sub ? sub[1] : b.title)} · ${v4Count(topic.items.length)}</small></div></header>
    <div class="cv3-mlist">${topic.items.slice(0, shown).map(cv3MatRow).join('')}</div>
    ${topic.items.length > shown ? actionBtn(`Показать ещё ${Math.min(30, topic.items.length - shown)}`, 'v4-more', 'secondary wide') : ''}
  </section>`;
};

/* ---------- Actions ---------- */
const v4Action = handleAction;
handleAction = async function (a, v, el) {
  if (a === 'v4-block') { s.v4Block = v; s.v4Sub = ''; s.v4Topic = ''; s.v4Shown = 30; persist(); navigate('mat-block'); return; }
  if (a === 'cv3-block') { return handleAction('v4-block', v, el); }
  if (a === 'v4-sub') { s.v4Sub = v; s.v4Topic = ''; s.v4Shown = 30; persist(); navigate('mat-sub'); return; }
  if (a === 'v4-topic') { s.v4Topic = v; s.v4Shown = 30; persist(); navigate('mat-topic'); return; }
  if (a === 'v4-more') { s.v4Shown = (s.v4Shown || 30) + 30; persist(); render(); return; }
  if (a === 'v4-diag-zone') { s.v4DiagZone = v; persist(); render(); return; }
  if (a === 'brand-theme') { await v4Action(a, v, el); if (current === 'profile') render(); return; }
  if (a === 'cv3-staff-unlock') {
    const code = ($('#staff-code')?.value || '').trim();
    if (!code) return;
    s.staffCode = code;
    await v4LoadDiag();
    if (v4Diag.staff) { s.staffRole = true; persist(); toast('Режим тренера включён'); render(); }
    else { s.staffCode = ''; s.staffRole = false; persist(); toast('Неверный код'); }
    return;
  }
  if (a === 'v4-diag-unlock') {
    const player = ($('#v4-diag-player')?.value || '').trim();
    if (!player) { toast('Укажи Telegram ID или @username'); return; }
    try {
      const res = await fetch('/api/diagnostics/unlock', { method: 'POST', headers: v4StaffHeaders(), body: JSON.stringify({ player, days: 7 }) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw Error(data.error);
      toast(`Диагностика открыта для ${data.player} на 7 дней`);
      $('#v4-diag-player').value = '';
    } catch (e) { toast(e.message === 'bad_player' ? 'Не похоже на Telegram ID или @username' : e.message === 'staff_only' ? 'Нужен доступ тренера' : 'Не получилось открыть'); }
    return;
  }
  if (a === 'v4-athletes-load') {
    try {
      const res = await fetch('/api/locker/athletes', { headers: v4StaffHeaders(), signal: AbortSignal.timeout(8000) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw Error(data.error || 'fail');
      s.v4Athletes = data.athletes || [];
      persist(); toast(`Игроков: ${s.v4Athletes.length}`); render();
    } catch (e) { toast(e.message === 'staff_only' ? 'Нужен доступ тренера' : 'Не удалось загрузить игроков'); }
    return;
  }
  if (a === 'academy-reset-problem' && !v4DiagOpen()) {
    toast('Вернитесь через месяц — диагностика откроется ' + v4NextMonth());
    return;
  }
  if (a === 'academy-save-test') {
    const before = ensureAcademy().problem;
    await v4Action(a, v, el);
    if (ensureAcademy().problem && ensureAcademy().problem !== before && v4Diag.unlocked) {
      v4Diag.unlocked = false;
      fetch('/api/diagnostics/consume', { method: 'POST', headers: v4StaffHeaders(), body: '{}' }).catch(() => {});
    }
    return;
  }
  return v4Action(a, v, el);
};
