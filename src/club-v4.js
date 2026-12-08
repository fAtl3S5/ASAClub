/* ASA Club v4: Today, header XP, theme in profile, diagnostics cadence, materials taxonomy with drawn icons. */

/* ---------- ASA icon set: one line weight, duotone fill ---------- */
const v4Glyphs = {
  hockey: '<path class="f" d="M8 35.5c0-2 3.6-3.5 8-3.5s8 1.5 8 3.5-3.6 3.5-8 3.5-8-1.5-8-3.5Z"/><path d="M8 35.5c0-2 3.6-3.5 8-3.5s8 1.5 8 3.5-3.6 3.5-8 3.5-8-1.5-8-3.5Zm0 0V38c0 2 3.6 3.5 8 3.5s8-1.5 8-3.5v-2.5"/><path d="M38 6 27.5 33a4 4 0 0 0 3.7 5.5H42"/>',
  ofp: '<path class="f" d="M12 28a12 12 0 1 0 24 0 12 12 0 0 0-24 0Z"/><path d="M12 28a12 12 0 1 0 24 0 12 12 0 0 0-24 0Z"/><path d="M16.5 19.5 15 12a3 3 0 0 1 3-3.5h12a3 3 0 0 1 3 3.5l-1.5 7.5"/><path d="M19.5 18.2 19 13h10l-.5 5.2"/>',
  recovery: '<path class="f" d="M24 40S7 30 7 18.5A8.5 8.5 0 0 1 24 13a8.5 8.5 0 0 1 17 5.5C41 30 24 40 24 40Z"/><path d="M24 40S7 30 7 18.5A8.5 8.5 0 0 1 24 13a8.5 8.5 0 0 1 17 5.5C41 30 24 40 24 40Z"/><path d="M12 24h7l2.5-5 4 10 2.5-5H36"/>',
  food: '<path class="f" d="M24 15c-3-3-10-3-12.5 2-3 6 .5 15 4.5 19 2.4 2.4 4.8 3 8 1.5 3.2 1.5 5.6.9 8-1.5 4-4 7.5-13 4.5-19C34 12 27 12 24 15Z"/><path d="M24 15c-3-3-10-3-12.5 2-3 6 .5 15 4.5 19 2.4 2.4 4.8 3 8 1.5 3.2 1.5 5.6.9 8-1.5 4-4 7.5-13 4.5-19C34 12 27 12 24 15Z"/><path d="M24 15c0-4 2-7 6-8.5"/><path d="M24 10c-2.5-3-6-3.5-8-2 1 3 4.5 4 8 2Z"/>',
  mind: '<path class="f" d="M20 8a6 6 0 0 0-6 5 6 6 0 0 0-4 9.5A6.5 6.5 0 0 0 14 33a6 6 0 0 0 10 4V9.5A5.5 5.5 0 0 0 20 8Zm8 0a6 6 0 0 1 6 5 6 6 0 0 1 4 9.5A6.5 6.5 0 0 1 34 33a6 6 0 0 1-10 4V9.5A5.5 5.5 0 0 1 28 8Z"/><path d="M20 8a6 6 0 0 0-6 5 6 6 0 0 0-4 9.5A6.5 6.5 0 0 0 14 33a6 6 0 0 0 10 4V9.5A5.5 5.5 0 0 0 20 8Zm8 0a6 6 0 0 1 6 5 6 6 0 0 1 4 9.5A6.5 6.5 0 0 1 34 33a6 6 0 0 1-10 4V9.5A5.5 5.5 0 0 1 28 8Z"/><path d="M14 22c2.5 0 4 1.5 4 4m16-4c-2.5 0-4 1.5-4 4M18 15c1.5.5 2.5 2 2.5 3.5M30 15c-1.5.5-2.5 2-2.5 3.5"/>',
  gear: '<path class="f" d="M8 28c0-11 7-19 17-19 8 0 15 6 15 15v4H26l-3 6H12c-2.2 0-4-1.8-4-4Z"/><path d="M8 28c0-11 7-19 17-19 8 0 15 6 15 15v4H26l-3 6H12c-2.2 0-4-1.8-4-4Z"/><path d="M26 28v8m4-8v8m4-8v8M26 36h10M19 15c-4 2-6 6-6 11"/>',
  live: '<path class="f" d="M7 13h34v22H7z"/><rect x="7" y="13" width="34" height="22" rx="4"/><path d="m21 19 8 5-8 5Z"/><path d="M17 41h14M24 35v6"/>',
  shot: '<path class="f" d="M28 33c0-2 3-3.5 7-3.5s7 1.5 7 3.5-3 3.5-7 3.5-7-1.5-7-3.5Z"/><path d="M28 33c0-2 3-3.5 7-3.5s7 1.5 7 3.5-3 3.5-7 3.5-7-1.5-7-3.5Z"/><path d="M6 18h14M4 25h18M9 32h12"/><path d="m30 8-6 14"/>',
  skate: '<path class="f" d="M10 12h10l2 10c6 0 14 2 14 9v2H10Z"/><path d="M10 12h10l2 10c6 0 14 2 14 9v2H10Z"/><path d="M7 39h33a3 3 0 0 0 3-3M14 33v6m16-6v6"/><path d="M20 16h-4m6 6h-6"/>',
  puck: '<path class="f" d="M14 33c0-2 3.6-3.5 8-3.5s8 1.5 8 3.5-3.6 3.5-8 3.5-8-1.5-8-3.5Z"/><path d="M14 33c0-2 3.6-3.5 8-3.5s8 1.5 8 3.5-3.6 3.5-8 3.5-8-1.5-8-3.5Z"/><path d="M8 16c4-6 12-8 18-6m8 4c3 3 5 7 5 11"/><path d="m33 11 1 3.5-3.5.5M37.5 21.5l1.5 3.5 3-2"/>',
  tactics: '<path class="f" d="M7 9h34v30H7z"/><rect x="7" y="9" width="34" height="30" rx="4"/><path d="m13 15 5 5m0-5-5 5M30 28a3.5 3.5 0 1 0 7 0 3.5 3.5 0 0 0-7 0Z"/><path d="M18 26c3 0 6 1 8.5 3.5" stroke-dasharray="2.5 3"/><path d="m24 27 3 2.5-1 3.5"/>',
  strength: '<path class="f" d="M12 16h5v16h-5zM31 16h5v16h-5z"/><path d="M12 16h5v16h-5zM31 16h5v16h-5zM6 20h6v8H6zM36 20h6v8h-6zM17 24h14"/>',
  sleep: '<path class="f" d="M34 31A14 14 0 0 1 19 11a14 14 0 1 0 15 20Z"/><path d="M34 31A14 14 0 0 1 19 11a14 14 0 1 0 15 20Z"/><path d="M29 9h6l-6 7h6M37 17h4l-4 5h4"/>',
  injury: '<path class="f" d="m11 27 16-16a6 6 0 0 1 9 9L20 36a6 6 0 0 1-9-9Z"/><path d="m11 27 16-16a6 6 0 0 1 9 9L20 36a6 6 0 0 1-9-9Z"/><path d="m18 20 10 10M22 22h.01M26 26h.01M22 26h.01M26 22h.01"/>',
  season: '<path class="f" d="M8 12h32v28H8z"/><rect x="8" y="12" width="32" height="28" rx="4"/><path d="M8 20h32M16 8v8m16-8v8"/><path d="m19 30 3.5 3.5L30 26"/>',
  mobility: '<path class="f" d="M24 12a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7Z"/><path d="M24 12a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7Z"/><path d="M10 20c5 1 9 1 14 1s9 0 14-1M24 21v8l-7 12m7-12 7 12"/>',
  pill: '<path class="f" d="M14 30 30 14a7 7 0 0 1 10 10L24 40a7 7 0 0 1-10-10Z"/><path d="M14 30 30 14a7 7 0 0 1 10 10L24 40a7 7 0 0 1-10-10Z"/><path d="m22 22 10 10"/><path d="M9 9c2.5 0 4 1.5 4 4" />',
  gameday: '<path class="f" d="M24 6 29 17l12 1.5-9 8 2.5 12L24 32.5 13.5 38.5 16 26.5l-9-8L19 17Z"/><path d="M24 6 29 17l12 1.5-9 8 2.5 12L24 32.5 13.5 38.5 16 26.5l-9-8L19 17Z"/>',
  bowl: '<path class="f" d="M7 23h34a17 17 0 0 1-34 0Z"/><path d="M7 23h34a17 17 0 0 1-34 0Z"/><path d="M17 41h14M18 17c0-3 2-4 2-7m6 7c0-3 2-4 2-7"/>',
  drop: '<path class="f" d="M24 6s13 14 13 23a13 13 0 0 1-26 0C11 20 24 6 24 6Z"/><path d="M24 6s13 14 13 23a13 13 0 0 1-26 0C11 20 24 6 24 6Z"/><path d="M18 30a6 6 0 0 0 6 6"/>',
  plate: '<path class="f" d="M24 10a14 14 0 1 0 0 28 14 14 0 0 0 0-28Z"/><path d="M24 10a14 14 0 1 0 0 28 14 14 0 0 0 0-28Zm0 7a7 7 0 1 0 0 14 7 7 0 0 0 0-14Z"/><path d="M4 10v8a3 3 0 0 0 3 3v17M4 10v6m6-6v8a3 3 0 0 1-3 3M44 10v28m0-28c-3 2-4 6-4 10h4"/>',
  shield: '<path class="f" d="M24 6 39 12v11c0 9-6.5 15.5-15 19-8.5-3.5-15-10-15-19V12Z"/><path d="M24 6 39 12v11c0 9-6.5 15.5-15 19-8.5-3.5-15-10-15-19V12Z"/><path d="m17 24 5 5 9-10"/>',
  focus: '<path class="f" d="M24 8a16 16 0 1 0 0 32 16 16 0 0 0 0-32Z"/><path d="M24 8a16 16 0 1 0 0 32 16 16 0 0 0 0-32Zm0 8a8 8 0 1 0 0 16 8 8 0 0 0 0-16Zm0 7a1 1 0 1 0 0 2 1 1 0 0 0 0-2ZM24 4v6m0 28v6M4 24h6m28 0h6"/>',
  wave: '<path class="f" d="M6 30c4-6 8-6 12 0s8 6 12 0 8-6 12 0v10H6Z"/><path d="M6 30c4-6 8-6 12 0s8 6 12 0 8-6 12 0M6 20c4-6 8-6 12 0s8 6 12 0 8-6 12 0"/>',
  family: '<path class="f" d="M16 18a5 5 0 1 0 0-10 5 5 0 0 0 0 10Zm17 4a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z"/><path d="M16 18a5 5 0 1 0 0-10 5 5 0 0 0 0 10Zm17 4a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM6 40v-6a10 10 0 0 1 20 0v6m2 0v-4a7 7 0 0 1 14 0v4"/>',
  stick: '<path class="f" d="M30 6h5L22 37a4 4 0 0 1-3.7 2.5H8V34h10Z"/><path d="M30 6h5L22 37a4 4 0 0 1-3.7 2.5H8V34h10Z"/><path d="m26 15 5 2m-7 4 5 2"/>',
  grid: '<path class="f" d="M8 8h13v13H8zM27 27h13v13H27z"/><path d="M8 8h13v13H8zM27 8h13v13H27zM8 27h13v13H8zM27 27h13v13H27z"/>',
  target: '<path class="f" d="M24 8a16 16 0 1 0 0 32 16 16 0 0 0 0-32Z"/><path d="M24 8a16 16 0 1 0 0 32 16 16 0 0 0 0-32Zm0 7a9 9 0 1 0 0 18 9 9 0 0 0 0-18Zm0 6a3 3 0 1 0 0 6 3 3 0 0 0 0-6Z"/><path d="M24 24 40 8m-6 0h6v6"/>',
  sun: '<path class="f" d="M24 15a9 9 0 1 0 0 18 9 9 0 0 0 0-18Z"/><path d="M24 15a9 9 0 1 0 0 18 9 9 0 0 0 0-18ZM24 5v4m0 30v4M5 24h4m30 0h4M10.5 10.5l3 3m21 21 3 3m0-27-3 3m-21 21-3 3"/>',
  moon: '<path class="f" d="M37 30A15 15 0 0 1 20 9a15 15 0 1 0 17 21Z"/><path d="M37 30A15 15 0 0 1 20 9a15 15 0 1 0 17 21Z"/><path d="M33 8v6m-3-3h6"/>',
  pulse: '<path class="f" d="M24 40S7 30 7 18.5A8.5 8.5 0 0 1 24 13a8.5 8.5 0 0 1 17 5.5C41 30 24 40 24 40Z"/><path d="M24 40S7 30 7 18.5A8.5 8.5 0 0 1 24 13a8.5 8.5 0 0 1 17 5.5C41 30 24 40 24 40Z"/><path d="M11 24h8l2.5-5 4 10 2.5-5H37"/>',
};
function v4Icon(name, size = 28) {
  return `<svg class="v4-ico" width="${size}" height="${size}" viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${v4Glyphs[name] || v4Glyphs.grid}</svg>`;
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
const v4ZoneIcon = { 'Тело': 'recovery', 'Физика': 'ofp', 'Хоккей': 'hockey', 'Видео / Игра': 'tactics', 'Голова': 'mind' };

function v4DiagCard() {
  const a = ensureAcademy();
  if (!a.problem) return `<button class="v4-diag" data-action="go" data-value="diagnose">
    <span class="v4-diag__ico">${v4Icon('target', 30)}</span>
    <span class="v4-diag__txt"><small>Раз в месяц</small><b>Диагностика месяца</b><em>1 тест · найдём главное, над чем работать</em></span>
    <span class="v4-diag__go">${icon('chevron', 18)}</span>
  </button>`;
  return `<section class="v4-month">
    <button class="v4-month__head" data-action="go" data-value="diagnose"><span class="v4-diag__ico is-small">${v4Icon('target', 22)}</span><span><small>Проблема месяца</small><b>${esc(a.problem.label)}</b></span>${icon('chevron', 16)}</button>
    ${cv3MonthBlock()}
    <p class="v4-month__next">${v4Diag.unlocked ? 'Тренер открыл новую диагностику' : 'Следующая диагностика — ' + v4NextMonth()}</p>
  </section>`;
}
function v4DiagLocked() {
  const a = ensureAcademy(), p = a.problem;
  return `<section class="page v4-diag-page">
    <header class="v4-hero"><span class="v4-diag__ico">${v4Icon('target', 30)}</span><div><small>Проблема месяца</small><h1>${esc(p.label)}</h1></div></header>
    <div class="v4-facts">
      <div><small>Зона</small><b>${esc(p.zone)}</b></div>
      <div><small>Тест</small><b>${esc(p.testName || '—')}</b></div>
      <div><small>Пройдена</small><b>${esc(new Date(p.recordedAt).toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' }))}</b></div>
      <div><small>Следующая</small><b>${esc(v4NextMonth())}</b></div>
    </div>
    <h2 class="cv3-h">Материалы недели</h2>
    ${cv3MonthBlock()}
    <p class="v4-hint">${icon('lock', 14)} Новая диагностика откроется в начале месяца. Раньше — только если откроет тренер.</p>
    ${v4StaffDiagPanel()}
  </section>`;
}
function v4StaffDiagPanel() {
  if (!cv3IsStaff()) return '';
  return `<section class="v4-staff">
    <b>Тренеру</b>
    <p>Открыть диагностику конкретному игроку на 7 дней.</p>
    <div class="v4-staff__row"><input id="v4-diag-player" class="field" placeholder="Telegram ID или @username" autocomplete="off">${actionBtn('Открыть', 'v4-diag-unlock', 'primary')}</div>
    ${ensureAcademy().problem ? actionBtn('Пройти заново самому', 'academy-reset-problem', 'link-inline') : ''}
  </section>`;
}
function v4DiagList() {
  const a = ensureAcademy();
  const zones = v4Zones();
  const zone = zones.find(z => z.zone === s.v4DiagZone) || zones[0];
  return `<section class="page v4-diag-page">
    <header class="v4-hero"><span class="v4-diag__ico">${v4Icon('target', 30)}</span><div><small>${v4Diag.unlocked && a.problem ? 'Открыта тренером' : 'Доступна до конца месяца'}</small><h1>Диагностика</h1></div></header>
    <ol class="v4-steps-mini"><li>Выбери зону</li><li>Пройди 1 тест</li><li>Получи план на месяц</li></ol>
    <div class="v4-zone-row" role="tablist">${zones.map(z => `<button role="tab" class="v4-zone ${z === zone ? 'is-on' : ''}" data-action="v4-diag-zone" data-value="${esc(z.zone)}">${v4Icon(v4ZoneIcon[z.zone] || 'grid', 22)}<span>${esc(z.zone)}</span></button>`).join('')}</div>
    <p class="v4-zone-focus">${esc(zone.problemFocus)}</p>
    <div class="v4-tests">${zone.tests.map(t => `<button class="v4-test" data-action="academy-test" data-value="${esc(t.id)}"><span><b>${esc(t.name)}</b><small>${esc(String(t.assesses).split(/[.;]/)[0])}</small></span>${icon('chevron', 16)}</button>`).join('')}</div>
    <label class="v4-profile-pick"><span>Подбор материалов для</span><select class="field" id="academy-profile">${academyProfileOptions.map(p => `<option ${p === a.profile ? 'selected' : ''}>${esc(p)}</option>`).join('')}</select></label>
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
  return `<button class="v4-rt-btn ${full ? 'is-done' : ''} is-${period}" data-action="go" data-value="routine-${period}">
    <span class="v4-rt-btn__ico">${v4Icon(period === 'morning' ? 'sun' : 'moon', 22)}</span>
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
  const moduleIco = ({ hockey: 'hockey', ofp: 'ofp', recovery: 'recovery', mind: 'mind', food: 'food', gear: 'gear' }[t.type] || 'target');
  return `<section class="v4-task ${done ? 'is-done' : ''}">
    <div class="v4-task__hero">
      <span class="v4-task__badge">${v4Icon(moduleIco, 22)}</span>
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
  v4T('head', 'Голова', 'mind', /стресс|настро|психолог|фокус|уверен|сломать|давлен|головой|глаз/i),
  v4T('kit', 'Экипировка', 'stick', /клюшк|коньк|экипир|заточ/i),
  v4T('life', 'Питание и восстановление', 'bowl', /питан|углевод|сладк|съест|еда|перекус|сон|восстанов|hrv|вср|травм|диагноз/i),
];
const v4Taxonomy = [
  { key: 'hockey', title: 'Хоккей', ico: 'hockey', tone: 'ice', match: c => ['нападающие', 'защитники', 'вратари', 'хоккей в деталях'].includes(c.sourceSection),
    subs: [['forward', 'Нападающие', 'shot', 'нападающие'], ['defense', 'Защитники', 'shield', 'защитники'], ['goalie', 'Вратари', 'gear', 'вратари'], ['detail', 'В деталях', 'focus', 'хоккей в деталях']], topics: v4HockeyTopics },
  { key: 'ofp', title: 'ОФП', ico: 'ofp', tone: 'volt', match: c => /офп|физик/i.test([c.sourceSection, c.section, c.catalogType].join(' ')),
    topics: [v4T('power', 'Сила и мощность', 'strength', /сил|мощн|прыж|рыв/i), v4T('speed', 'Скорость', 'skate', /скорост|старт|спринт/i), v4T('mob', 'Мобильность', 'mobility', /мобил|растяж|гибк/i)] },
  { key: 'recovery', title: 'Восстановление', ico: 'recovery', tone: 'mint', match: c => ['реабилитация', 'биохакинг'].includes(c.sourceSection),
    topics: [v4T('sleep', 'Сон', 'sleep', /сон|сна|спать|ночь|поздно/i), v4T('injury', 'Боль и травмы', 'injury', /бол|травм|реабил|пах|колен|спин|поясниц|стоп|суста|связ|просту/i), v4T('season', 'Межсезонье', 'season', /межсезон|фаза|сезон|выход на л/i), v4T('mob', 'Мобильность', 'mobility', /мобил|растяж|гибк|амплитуд/i), v4T('bio', 'Биохакинг и добавки', 'pill', /биохак|добав|креатин|гаджет|витамин/i), v4T('load', 'Нагрузка и кардио', 'pulse', /кардио|нагруз|перетрен|форм|усталост|выгоран|перегор/i)] },
  { key: 'food', title: 'Питание', ico: 'food', tone: 'sun', match: c => c.sourceSection === 'питание',
    topics: [v4T('gameday', 'День игры', 'gameday', /игр|матч|перед|день/i), v4T('after', 'После тренировки', 'bowl', /после|восстанов|утро после|ужин/i), v4T('supp', 'Добавки', 'pill', /добав|кофеин|креатин|протеин|изотоник|витамин/i), v4T('water', 'Вода и напитки', 'drop', /вод|напит|изотоник|шейк|гидрат/i), v4T('base', 'База питания', 'plate', /.*/)] },
  { key: 'mind', title: 'Психология', ico: 'mind', tone: 'violet', match: c => ['психология', 'личность атлета'].includes(c.sourceSection),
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
function v4Tile(action, value, ico, label, count, tone) {
  return `<button class="v4-tile tone-${tone}" data-action="${action}" data-value="${esc(value)}"><span class="v4-tile__ico">${v4Icon(ico, 30)}</span><b>${esc(label)}</b><small>${v4Count(count)}</small></button>`;
}
function v4Crumbs(parts) {
  return `<nav class="v4-crumbs">${parts.map(([label, go], i) => i < parts.length - 1 ? `<button data-action="${go[0]}" data-value="${esc(go[1])}">${esc(label)}</button><span>/</span>` : `<b>${esc(label)}</b>`).join('')}</nav>`;
}
function v4Hero(b, title, count) {
  return `<header class="v4-mhero tone-${b.tone}"><span class="v4-mhero__ico">${v4Icon(b.ico, 34)}</span><div><h1>${esc(title)}</h1><small>${v4Count(count)}</small></div></header>`;
}
function v4TopicGrid(b, list) {
  const topics = v4TopicsFor(list, b.topics || []);
  if (topics.length <= 1) return `<div class="cv3-mlist">${list.slice(0, s.v4Shown || 30).map(cv3MatRow).join('')}</div>${list.length > (s.v4Shown || 30) ? actionBtn('Показать ещё', 'v4-more', 'secondary wide') : ''}`;
  return `<div class="v4-tiles">${topics.map(t => v4Tile('v4-topic', t.key, t.ico, t.label, t.items.length, b.tone)).join('')}</div>`;
}
function v4BlocksGrid() {
  return `<div class="v4-tiles is-blocks">${v4Taxonomy.map(b => v4Tile('v4-block', b.key, b.ico, b.title, cv3AllMaterials().filter(b.match).length, b.tone)).join('')}</div>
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
    <header class="v4-mhero tone-${b.tone}"><span class="v4-mhero__ico">${v4Icon(topic.ico, 34)}</span><div><h1>${esc(topic.label)}</h1><small>${esc(sub ? sub[1] : b.title)} · ${v4Count(topic.items.length)}</small></div></header>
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
  if (a === 'academy-reset-problem' && !v4DiagOpen()) { toast('Новая диагностика — ' + v4NextMonth()); return; }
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
