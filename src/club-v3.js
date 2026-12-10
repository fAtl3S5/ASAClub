// ASA Club v3: compact onboarding, Today hub, personal file, charts, material viewer and athlete card.
// Loaded last so these views replace the earlier layered versions instead of patching their markup.
Object.assign(extraNames, { dossier: 'Личное дело', 'card-edit': 'Моя карточка' });

const cv3TeamLevels = ['Хоккейная школа', 'Первенство / лига', 'Профессионально'];
questions[2][2] = ['Нападающий', 'Защитник', 'Вратарь', 'Тренер'];
questions[5][1] = 'Можно выбрать несколько. Первое выбранное станет главным фокусом.';
const cv3RouteInfo = {
  'Катание и первый шаг': 'Скорость первого шага и уверенное катание.',
  'Катание для вратаря': 'Перемещения в воротах и стартовая скорость.',
  'Взрывная сила ног': 'Мощный толчок, старты и прыжковая сила.',
  'Восстановление в сезоне': 'Сон, восстановление и энергия между играми.',
  'Настрой перед игрой': 'Спокойная голова и фокус на первую смену.',
  'Читаем игру': 'Видение площадки и решения быстрее соперника.',
};
const cv3RouteTitle = route => route === 'Восстановление в сезоне' ? 'Тело: сон и восстановление' : (route || 'Мой маршрут');
const cv3TaskNames = ['База и техника', 'Физическая подготовка', 'Работа над движением', 'Наблюдение за игрой'];
const cv3TypeSection = { hockey: 'Хоккей', physics: 'Физика', body: 'Тело', mind: 'Голова' };
const cv3Num = v => { const n = parseFloat(String(v ?? '').replace(',', '.')); return Number.isFinite(n) ? n : null; };
const cv3DayLabel = (key, opts = { day: 'numeric', month: 'short' }) => new Date(key + 'T12:00:00').toLocaleDateString('ru-RU', opts);
const cv3Plural = (n, one, few, many) => { const a = Math.abs(n) % 100, b = a % 10; return a > 10 && a < 20 ? many : b === 1 ? one : b >= 2 && b <= 4 ? few : many; };
const cv3CurrentTask = currentTask;
currentTask = function () {
  const t = cv3CurrentTask();
  return t.type === 'physics' && /ТЗ/.test(t.focus || '') ? { ...t, focus: 'Качество каждого старта важнее количества: мощный толчок и мягкое приземление.' } : t;
};
const cv3TypeFor = day => day === 1 ? 'physics' : day === 3 ? 'mind' : ({ 'Тело': 'body', 'Голова': 'mind', 'Физика': 'physics' }[s.answers[5]] || 'hockey');
function cv3Improve() {
  return Array.isArray(s.improve) && s.improve.length ? s.improve : s.answers[5] ? [s.answers[5]] : [];
}
function cv3DayKeys(count, end = liteTodayKey()) {
  const base = new Date(end + 'T12:00:00');
  return Array.from({ length: count }, (_, i) => { const d = new Date(base); d.setDate(base.getDate() - (count - 1 - i)); return d.toLocaleDateString('en-CA'); });
}

/* ---------- Welcome ---------- */
views.welcome = () => `<section class="page cv3-welcome">
  <div class="cv3-welcome__photo" aria-hidden="true"></div>
  <div class="eyebrow">ATLANT STRENGTH ACADEMY</div>
  <h1>Твой следующий уровень игры</h1>
  <p class="cv3-lead">Личный маршрут, утренний мониторинг и материалы академии — в одном приложении.</p>
  <ul class="cv3-welcome__points">
    ${[['route', 'Маршрут на 4 недели под твою цель'], ['heart', 'Мониторинг и рутина каждый день'], ['game', 'XP и ачивки переходят в ASA Game']].map(([ic, t]) => `<li>${icon(ic, 18)}<span>${t}</span></li>`).join('')}
  </ul>
  ${goBtn(s.started ? 'Перейти к сегодня' : 'Собрать мой маршрут', s.started ? '4' : '1')}
  <p class="button-note">Займёт около минуты</p>
</section>`;

/* ---------- Questionnaire ---------- */
views['1'] = () => {
  const i = Math.min(s.formStep, 6), q = questions[i], multi = i === 5, v = s.answers[i];
  const picked = multi ? cv3Improve() : [v].filter(Boolean);
  const options = q[2].map(t => {
    const on = picked.includes(t), main = multi && picked.length > 1 && picked[0] === t;
    return `<button class="option ${on ? 'selected' : ''}" data-action="answer" data-value="${esc(t)}" aria-pressed="${on}"><span>${esc(t)}${main ? '<em class="cv3-main-tag">главное</em>' : ''}</span><span class="${multi ? 'cv3-check' : 'radio'}">${on ? icon('check', 12) : ''}</span></button>`;
  }).join('');
  let extra = '';
  if (i === 1 && v && v !== '18 лет и старше') extra = `<div class="cv3-extra"><label class="form-label" for="parent">${v === 'До 13 лет' ? 'Telegram или телефон родителя' : 'Телефон или Telegram родителя'}</label><input class="field" id="parent" placeholder="Например, @parent_name" value="${esc(s.parent)}"><p class="privacy-note">${v === 'До 13 лет' ? 'Для игроков до 13 лет указывай @username родителя — он попадёт в кабинет тренера и админа вместе с анкетой.' : 'Контакт родителя нужен до 18 лет. Его увидят тренер и админ в карточке игрока.'}</p></div>`;
  if (i === 3 && cv3TeamLevels.includes(v)) {
    const school = v === 'Хоккейная школа';
    extra = `<div class="cv3-extra"><label class="form-label" for="team">${school ? 'В какой школе занимаешься' : 'За какую команду играешь'} <span class="cv3-optional">по желанию</span></label><input class="field" id="team" maxlength="80" placeholder="${school ? 'Например, СДЮСШОР «Сибирь»' : 'Например, ХК «Сибирские Снайперы»'}" value="${esc(s.team || '')}"></div>`;
  }
  if (i === 6 && v === 'Да') extra = `<div class="cv3-extra"><label class="form-label" for="injury">Где есть ограничение?</label><textarea class="field" id="injury" rows="2" maxlength="200" placeholder="Например, колено после растяжения">${esc(s.injury || '')}</textarea><p class="privacy-note">Учтём в заданиях и подскажем, где снизить нагрузку.</p></div>`;
  return `<section class="page cv3-onboard">
    <div class="backline"><span>ТВОЙ МАРШРУТ</span><span>Шаг ${i + 1} из 7</span></div>
    <div class="progress"><i style="width:${(i + 1) / 7 * 100}%"></i></div>
    <div class="onboard-intro">${title(q[0], q[1])}</div>
    <div class="options ${multi ? 'cv3-options-multi' : ''}">${options}</div>
    ${extra}
    <div class="cv3-onboard__actions">
      ${actionBtn(i === 6 ? 'Собрать мой маршрут' : multi && picked.length > 1 ? `Дальше · выбрано ${picked.length}` : 'Дальше', 'next-question', 'primary wide', '', !picked.length)}
      ${i > 0 ? actionBtn('Назад', 'prev-question', 'dismiss wide') : ''}
      <p id="form-error" class="error-text"></p>
    </div>
  </section>`;
};

/* ---------- Route ready («Мой первый этап») ---------- */
function cv3RouteChips() {
  const chips = [s.answers[2], s.answers[1], s.answers[3] && (s.team ? `${s.answers[3]} · ${s.team}` : s.answers[3]), ...cv3Improve().map((x, n) => n ? x : `Фокус: ${x}`), s.injury && `Учитываем: ${s.injury}`].filter(Boolean);
  return chips.map(t => `<span class="cv3-chip">${esc(t)}</span>`).join('');
}
function cv3WeekRows(ready) {
  return [1, 2, 3, 4].map(w => {
    const done = doneCount(w), locked = ready ? w > 1 : w > 1 && doneCount(w - 1) < 3;
    const status = done === 4 ? 'Пройдена' : locked ? `Откроется после 3 заданий недели ${w - 1}` : ready ? 'Открыта сразу' : `${done} из 4 заданий`;
    const body = `<span class="cv3-week__n">${done === 4 ? icon('check', 16) : w}</span><span class="cv3-week__text"><b>${esc(weekNames[w - 1])}</b><small>${status}</small></span>`;
    if (ready) return `<div class="cv3-week is-preview ${locked ? 'is-locked' : ''}">${body}${icon(locked ? 'lock' : 'check', 16)}</div>`;
    return `<button class="cv3-week ${locked ? 'is-locked' : ''} ${w === s.week ? 'is-current' : ''}" data-action="cv3-week" data-value="${w}">${body}${icon(locked ? 'lock' : 'chevron', 16)}</button>`;
  }).join('');
}
views['2'] = () => page(`<div class="cv3-ready">
  <span class="cv3-kicker">${icon('check', 14)} Маршрут собран</span>
  <h1>${esc(cv3RouteTitle(s.route))}</h1>
  <p class="cv3-lead">${esc(cv3RouteInfo[s.route] || 'Четыре недели понятных шагов.')}</p>
  <div class="cv3-chips">${cv3RouteChips()}</div>
  <div class="cv3-figures"><div><b>4</b><span>недели</span></div><div><b>16</b><span>заданий</span></div><div><b>${esc((s.answers[4] || '15 минут').replace(' минут', ''))}</b><span>мин в день</span></div></div>
  <h2 class="cv3-h">План по неделям</h2>
  <div class="cv3-plan">${cv3WeekRows(true)}</div>
  ${actionBtn('Начать маршрут', 'start-trial')}
</div>`);

function cv3WeekSheet(w, ready = current === '2') {
  const locked = ready ? w > 1 : w > 1 && doneCount(w - 1) < 3;
  const rows = cv3TaskNames.map((label, d) => {
    const done = !!s.completed[s.route + ':' + w + ':' + d], here = !ready && w === s.week && d === s.day;
    const inner = `${icon(done ? 'check' : 'target', 18)}<span><b>${label}</b><small>${done ? 'Выполнено' : here ? 'Текущее задание' : 'Задание ' + (d + 1)}</small></span>`;
    return ready || locked ? `<div class="cv3-sheet-row ${done ? 'is-done' : ''}">${inner}</div>` : `<button class="cv3-sheet-row ${done ? 'is-done' : ''} ${here ? 'is-current' : ''}" data-action="cv3-pick-task" data-value="${w},${d}">${inner}${icon('chevron', 16)}</button>`;
  }).join('');
  return `<div class="cv3-sheet"><div class="eyebrow">НЕДЕЛЯ ${w} ИЗ 4</div><h2>${esc(weekNames[w - 1])}</h2>
    <p class="subtitle">${locked ? `Откроется после 3 выполненных заданий недели ${w - 1}.` : ready ? 'Так выглядит неделя. Задания откроются после старта.' : 'Выбери задание — оно откроется на экране «Сегодня».'}</p>
    <div class="cv3-sheet-list">${rows}</div>
    ${!ready && !locked && (w === 2 || w === 4) ? actionBtn('Подвести итог недели', 'product-checkpoint', 'secondary wide', String(w)) : ''}
    ${current === '2' ? '' : actionBtn('Все недели', 'cv3-route', 'link-inline')}</div>`;
}
function cv3RouteSheet() {
  return `<div class="cv3-sheet"><div class="eyebrow">МАРШРУТ · ${routeCount()} ИЗ 16</div><h2>${esc(cv3RouteTitle(s.route))}</h2><p class="subtitle">${esc(cv3RouteInfo[s.route] || '')}</p><div class="cv3-progress"><i style="width:${routeCount() / 16 * 100}%"></i></div><div class="cv3-sheet-list">${cv3WeekRows(false)}</div></div>`;
}

/* ---------- Materials ---------- */
function cv3Cover(card) { return (card.id - 1) % 6; }
function cv3MaterialFor(type) {
  const section = cv3TypeSection[type] || 'Хоккей';
  let list = academyCatalog({ section });
  if (!list.length) list = academyCatalog({ section, ignoreAudience: true });
  return list.length ? list[((s.week || 1) * 4 + (s.day || 0)) % list.length] : null;
}
function cv3MaterialSheet(card, inline = false) {
  const a = ensureAcademy(), day = card.day, canComplete = day && a.plan?.days?.[day] === card.id;
  const video = card.mediaPath ? `<video class="cv3-mat__video" controls playsinline preload="metadata" src="/media/${esc(card.mediaPath)}"></video>` : '';
  return `<div class="cv3-mat ${inline ? 'is-page' : ''}">
    ${video || `<div class="cv3-mat__cover" style="--cover:var(--cover-${cv3Cover(card)})"><span>${icon(card.format === 'видео' ? 'play' : 'book', 26)}</span></div>`}
    <div class="eyebrow">${esc([card.section, card.format, card.duration].filter(x => x && x !== '—').join(' · '))}</div>
    <h2>${esc(card.title)}</h2>
    <p class="cv3-mat__summary">${esc(card.summary || 'Материал академии ASA.')}</p>
    <dl class="cv3-mat__meta"><div><dt>Уровень</dt><dd>${esc(card.level || '—')}</dd></div><div><dt>Амплуа</dt><dd>${esc(card.position || 'все')}</dd></div><div><dt>Для чего</dt><dd>${esc(card.use || '—')}</dd></div></dl>
    <div class="cv3-mat__actions">
      ${card.mediaPath ? '' : actionBtn(`${icon(card.format === 'видео' ? 'play' : 'book', 16)}<span>${card.format === 'видео' ? 'Смотреть' : 'Открыть'}</span>`, 'cv3-mat-open', 'primary', String(card.id))}
      ${actionBtn(`${icon('upload', 16)}<span>Скачать</span>`, 'cv3-mat-download', 'secondary', String(card.id))}
      ${actionBtn(`${icon('send', 16)}<span>В мой Telegram</span>`, 'cv3-mat-send', 'secondary', String(card.id))}
    </div>
    ${card.mediaPath ? '' : `<p class="cv3-note">${icon('info', 14)} ${card.format === 'видео' ? 'Видео открывается в закрытом канале академии в Telegram.' : 'Полный текст — в посте академии в Telegram.'}</p>`}
    ${canComplete ? (academyTaskDone(day) ? `<p class="cv3-done-line">${icon('check', 16)} Материал дня отмечен</p>` : actionBtn('Отметить материал дня · +10 XP', 'cv3-academy-complete', 'primary wide', day)) : ''}
  </div>`;
}
function cv3OpenMaterial(id) {
  const card = academyCard(id);
  if (!card) return;
  ensureAcademy().openCard = card.id; persist();
  modal(cv3MaterialSheet(card), 'material');
}
function cv3OpenLink(url) {
  if (telegramWebApp?.openTelegramLink && /^https:\/\/t\.me\//.test(url)) telegramWebApp.openTelegramLink(url);
  else window.open(url, '_blank', 'noopener');
}
async function cv3SendToTelegram(card) {
  const fallback = () => cv3OpenLink(`https://t.me/share/url?url=${encodeURIComponent(card.telegram || location.origin)}&text=${encodeURIComponent(card.title)}`);
  if (!telegramWebApp?.initData) { fallback(); return; }
  try {
    const response = await fetch('/api/telegram/send-material', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: AbortSignal.timeout(12000),
      body: JSON.stringify({ initData: telegramWebApp.initData, title: card.title, summary: card.summary || '', url: card.telegram || '' }),
    });
    if (response.ok) { toast('Отправлено в твой Telegram'); return; }
    toast(response.status === 409 ? 'Открой бота ASA Club, нажми «Старт» и повтори' : 'Не получилось отправить. Попробуй позже');
  } catch { toast('Нет связи с сервером. Попробуй позже'); }
}
function cv3Download(card) {
  if (card.mediaPath) {
    const url = location.origin + '/media/' + card.mediaPath;
    if (telegramWebApp?.downloadFile) { telegramWebApp.downloadFile({ url, file_name: card.fileName || card.title + '.mp4' }); return; }
    const link = document.createElement('a'); link.href = url; link.download = card.fileName || ''; link.click(); return;
  }
  const text = [card.title, [card.section, card.format, card.duration].filter(x => x && x !== '—').join(' · '), '', card.summary || '', '', card.telegram ? 'Материал: ' + card.telegram : '', '', 'ASA Club · Atlant Strength Academy'].join('\n');
  downloadText(text, card.title.replace(/[\\/:*?"<>|]+/g, '').slice(0, 60) + '.txt');
  if (telegramWebApp?.initData) toast('Если файл не сохранился — нажми «В мой Telegram»');
}
views['material-card'] = () => { const card = academyCard(s.academy?.openCard); return card ? page(cv3MaterialSheet(card, true) + goBtn('К материалам', 'library', 'secondary wide')) : views.library(); };
/* ---------- Materials: topic blocks ---------- */
Object.assign(paths, {
  chat: 'M7.9 20A9 9 0 1 0 4 16.1L2 22Z',
  food: 'M12 7.5c-1.6-1.7-5.2-1.6-6.6 1-1.6 3 .2 8 2.4 10.2 1.3 1.3 2.6 1.6 4.2.8 1.6.8 2.9.5 4.2-.8 2.2-2.2 4-7.2 2.4-10.2-1.4-2.6-5-2.7-6.6-1Zm0 0c0-2.2 1.1-3.8 3.2-4.5',
});
Object.assign(extraNames, { 'mat-block': 'Материалы', 'mat-edit': 'Редактор материала' });
const cv3Blocks = [
  { key: 'ofp', title: 'ОФП программы', emoji: '⚡', tone: 'b', match: c => /офп|физик/i.test([c.sourceSection, c.section, c.catalogType].join(' ')), groups: [['ОФП', 'ОФП'], ['Физика', 'Физика']] },
  { key: 'live', title: 'Эфиры', emoji: '📡', tone: 'a', match: c => c.sourceSection === 'эфир', groups: [['Эфиры', 'эфир']] },
  { key: 'bauer', title: 'Бауэр', emoji: '🛡️', tone: 'f', match: c => c.sourceSection === 'экипировка' || /bauer|бауэр/i.test([c.section, c.title].join(' ')), groups: [['Бауэр', 'экипировка']] },
  { key: 'detail', title: 'Хоккей в деталях', emoji: '🏒', tone: 'a', match: c => c.sourceSection === 'хоккей в деталях', groups: [['Хоккей в деталях', 'хоккей в деталях']] },
];
const cv3MatOverrides = () => (s.cv3MatOverrides ||= {});
const cv3AllMaterials = () => academyMaterials.materials.map(c => ({ ...c, ...cv3MatOverrides()[c.id] }));
const cv3IsStaff = () => !!(s.staffRole || s.adminRole || (typeof accessIsStaff === 'function' && accessIsStaff()));
const cv3PriorActive = productActive;
productActive = () => ['mat-block', 'mat-edit'].includes(current) ? 'library' : cv3PriorActive();
function cv3MatRow(card) {
  return `<div class="cv3-mrow"><button type="button" class="cv3-mrow__main" data-action="cv3-mat" data-value="${card.id}"><span class="cv3-thumb" style="--cover:var(--cover-${cv3Cover(card)})">${icon(card.format === 'видео' ? 'play' : 'book', 15)}</span><span class="cv3-mrow__text"><b>${esc(card.title)}</b><small>${esc([card.format, card.duration].filter(x => x && x !== '—').join(' · '))}</small></span></button>${cv3IsStaff() ? `<button type="button" class="cv3-mrow__edit" data-action="cv3-mat-edit" data-value="${card.id}" aria-label="Редактировать">${icon('edit', 15)}</button>` : ''}</div>`;
}
function cv3SearchResults(q) {
  const needle = q.trim().toLocaleLowerCase('ru');
  const list = cv3AllMaterials().filter(c => [c.title, c.summary, c.sourceSection].join(' ').toLocaleLowerCase('ru').includes(needle));
  return list.length ? `<p class="cv3-count">Найдено: ${list.length}</p><div class="cv3-mlist">${list.slice(0, 40).map(cv3MatRow).join('')}</div>` : `<p class="cv3-chart-empty">Ничего не нашли.</p>`;
}
function cv3BlocksGrid() {
  return `<div class="cv3-blocks">${cv3Blocks.map(b => `<button class="cv3-blk tone-${b.tone}" data-action="cv3-block" data-value="${b.key}"><span class="cv3-blk__emoji" aria-hidden="true">${b.emoji}</span><b>${b.title}</b><small>${cv3AllMaterials().filter(b.match).length}</small></button>`).join('')}</div>
    ${cv3IsStaff() ? actionBtn('+ Новый материал', 'cv3-mat-new', 'secondary wide') : ''}`;
}
function cv3GroupMaterials(list, groups) {
  const open = new Set(s.cv3OpenGroups || []);
  const buckets = groups.map(([label, key]) => [label, key, list.filter(c => (c.sourceSection || '').toLowerCase() === key.toLowerCase() || (key === 'физика' && c.section === 'Физика'))]).filter(([, , items]) => items.length);
  const used = new Set(buckets.flatMap(([, , items]) => items.map(c => c.id)));
  const rest = list.filter(c => !used.has(c.id));
  if (rest.length) buckets.push(['Другое', '_other', rest]);
  return buckets.map(([label, key, items]) => {
    const isOpen = open.has(key) || buckets.length === 1;
    const shown = isOpen ? items.slice(0, s.cv3Shown || 20) : [];
    return `<details class="cv3-acc" ${isOpen ? 'open' : ''} data-group="${esc(key)}"><summary><b>${esc(label)}</b><span>${items.length}</span></summary><div class="cv3-mlist">${shown.map(cv3MatRow).join('')}</div>${isOpen && items.length > shown.length ? actionBtn(`Ещё ${Math.min(20, items.length - shown.length)}`, 'cv3-more', 'link-inline') : ''}</details>`;
  }).join('');
}
views.library = views.saved = () => `<section class="page cv3-lib">
  <h1>Материалы</h1>
  <label class="cv3-search">${icon('search', 18)}<span class="sr-only">Поиск</span><input id="cv3-search" type="search" placeholder="Поиск" autocomplete="off" value="${esc(s.cv3Query || '')}"></label>
  <div id="cv3-lib-body">${s.cv3Query ? cv3SearchResults(s.cv3Query) : cv3BlocksGrid()}</div>
</section>`;
views['mat-block'] = () => {
  const b = cv3Blocks.find(x => x.key === s.cv3Block) || cv3Blocks[0];
  const list = cv3AllMaterials().filter(b.match);
  return `<section class="page cv3-lib">
    <div class="cv3-blk-head tone-${b.tone}"><span class="cv3-blk__emoji">${b.emoji}</span><div><h1>${b.title}</h1><small>${list.length}</small></div></div>
    ${cv3GroupMaterials(list, b.groups || [[b.title, b.key]])}
  </section>`;
};
views['mat-edit'] = () => {
  if (!cv3IsStaff()) return views.library();
  const id = s.cv3EditId, base = id ? academyCard(id) : null, ov = id ? cv3MatOverrides()[id] || {} : {};
  const card = base ? { ...base, ...ov } : { title: '', summary: '', format: 'текст', duration: '', sourceSection: 'ОФП', section: 'Физика' };
  return `<section class="page cv3-lib">
    <h1>${id ? 'Редактировать' : 'Новый материал'}</h1>
    <label class="form-label">Заголовок</label><input id="mat-title" class="field" value="${esc(card.title || '')}">
    <label class="form-label">Описание</label><textarea id="mat-summary" class="field" rows="5">${esc(card.summary || '')}</textarea>
    <div class="lite-grid two">
      <label class="form-label">Формат<input id="mat-format" class="field" value="${esc(card.format || '')}"></label>
      <label class="form-label">Длительность<input id="mat-duration" class="field" value="${esc(card.duration || '')}"></label>
    </div>
    <label class="form-label">Раздел (sourceSection)</label><input id="mat-section" class="field" value="${esc(card.sourceSection || '')}">
    <label class="form-label">Ссылка Telegram</label><input id="mat-telegram" class="field" value="${esc(card.telegram || '')}">
    <p id="mat-error" class="error-text"></p>
    ${actionBtn('Сохранить для всех', 'cv3-mat-save')}
    ${goBtn('Отмена', id ? 'mat-block' : 'library', 'link-inline')}
  </section>`;
};
document.addEventListener('input', e => {
  if (e.target.id !== 'cv3-search') return;
  s.cv3Query = e.target.value;
  const body = $('#cv3-lib-body');
  if (body) body.innerHTML = s.cv3Query.trim() ? cv3SearchResults(s.cv3Query) : cv3BlocksGrid();
});
document.addEventListener('toggle', e => {
  const d = e.target.closest?.('details.cv3-acc');
  if (!d) return;
  const key = d.dataset.group, open = new Set(s.cv3OpenGroups || []);
  if (d.open) open.add(key); else open.delete(key);
  s.cv3OpenGroups = [...open];
}, true);

/* ---------- Today ---------- */
function cv3RoutineTarget() {
  return liteRoutineComplete('morning') || new Date().getHours() >= 15 ? 'routine-evening' : 'routine-morning';
}
function cv3DailyBlock() {
  const checkin = liteCheckinDone();
  const m = liteRoutineItems('morning').length, e = liteRoutineItems('evening').length;
  const md = Object.values(liteRoutineDoneMap('morning')).filter(Boolean).length, ed = Object.values(liteRoutineDoneMap('evening')).filter(Boolean).length;
  return `<div class="cv3-daily2">
    <button class="cv3-mon ${checkin ? 'is-done' : ''}" data-action="go" data-value="4a">
      <span class="cv3-mon__icon">${icon(checkin ? 'check' : 'heart', 18)}</span>
      <b>Мониторинг</b>
      <small>${checkin ? 'Готово' : '3 мин'}</small>
    </button>
    <button class="cv3-rt" data-action="go" data-value="${cv3RoutineTarget()}">
      <span class="cv3-mon__icon">${icon(cv3RoutineTarget() === 'routine-evening' ? 'moon' : 'sun', 18)}</span>
      <b>Рутина</b>
      <small>Утро ${md}/${m} · Вечер ${ed}/${e}</small>
    </button>
  </div>`;
}
function cv3RichText(text) {
  const raw = String(text || '').trim();
  if (!raw) return '';
  const paras = raw.split(/\n+/).map(p => p.trim()).filter(Boolean);
  return paras.map(p => `<p>${esc(p)}</p>`).join('');
}
function cv3TaskBlock() {
  const t = currentTask(), done = completed(), card = cv3MaterialFor(t.type);
  const body = t.description || t.action || '';
  const focus = t.focus || '';
  return `<section class="cv3-task2 ${done ? 'is-done' : ''}">
    <div class="cv3-task2__top"><span>Задание дня</span><span>${esc(t.tag || 'ХОККЕЙ')}${t.duration ? ' · ' + esc(t.duration) : ''}</span></div>
    <h2>${esc(t.label)}</h2>
    <div class="cv3-task2__body">${cv3RichText(body)}</div>
    ${focus ? `<div class="cv3-task2__focus"><span>Фокус</span><p>${esc(focus)}</p></div>` : ''}
    ${card ? `<button class="cv3-task2__mat" data-action="cv3-mat" data-value="${card.id}"><span class="cv3-thumb" style="--cover:var(--cover-${cv3Cover(card)})">${icon(card.format === 'видео' ? 'play' : 'book', 15)}</span><span class="cv3-mrow__text"><small>Материал</small><b>${esc(card.title)}</b></span>${icon('chevron', 16)}</button>` : ''}
    ${!done && s.taskType === 'mind' ? `<textarea id="mind-result" class="field" rows="2" maxlength="600" aria-label="Что получилось" placeholder="Что получилось после практики?">${esc(s.mindDraft || '')}</textarea><p id="mind-error" class="error-text"></p>` : ''}
    ${done ? `<div class="cv3-task2__done">${icon('check', 18)} Выполнено</div>${actionBtn('Следующее задание', 'cv3-next-task', 'secondary wide')}` : actionBtn('Выполнено · +10 XP', 'complete', 'primary wide')}
  </section>`;
}
function cv3MonthBlock() {
  const a = ensureAcademy();
  if (!a.problem) return `<button class="cv3-diag" data-action="go" data-value="diagnose"><span>${icon('target', 18)}</span><span><b>Диагностика месяца</b><small>Подберём материалы под проблему</small></span>${icon('chevron', 16)}</button>`;
  const today = academyJsDay();
  return `<div class="cv3-week3">${academyDayOrder.map(day => { const id = a.plan?.days?.[day], done = academyTaskDone(day); return `<button class="cv3-day ${done ? 'is-done' : ''} ${day === today ? 'is-today' : ''}" ${id ? `data-action="cv3-mat" data-value="${id}"` : 'disabled'}><small>${academyDayMeta[day].label.slice(0, 2)}</small><b>${esc(academyDayMeta[day].focus)}</b>${done ? icon('check', 14) : ''}</button>`; }).join('')}</div>`;
}
function cv3Today() {
  if (!s.started) { s.started = true; persist(); }
  const date = new Date().toLocaleDateString('ru-RU', { weekday: 'long', day: 'numeric', month: 'long' });
  const problem = ensureAcademy().problem;
  return `<section class="page cv3-today">
    <header class="cv3-top"><div><div class="eyebrow">${esc(date)}</div><h1>Сегодня</h1></div><button class="cv3-xp" data-action="go" data-value="11">${icon('bolt', 14)}<b>${s.xp.toLocaleString('ru-RU')}</b><span>XP</span>${s.streak ? `<i>${icon('fire', 13)}${s.streak}</i>` : ''}</button></header>
    ${cv3DailyBlock()}
    ${cv3TaskBlock()}
    ${problem ? `<h2 class="cv3-h">Материалы недели</h2>${cv3MonthBlock()}` : cv3MonthBlock()}
  </section>`;
}
views['4'] = views['5'] = cv3Today;


/* ---------- Charts ---------- */
function cv3LineChart(series, { height = 120, unit = '', min, max, format = v => v } = {}) {
  const values = series.flatMap(x => x.points.map(p => p.v)).filter(v => v != null);
  if (values.length < 1) return `<p class="cv3-chart-empty">Пока нет данных — заполни мониторинг, и здесь появится график.</p>`;
  const lo = min ?? Math.floor(Math.min(...values) * 0.95), hi = max ?? Math.ceil(Math.max(...values) * 1.05 || 1);
  const w = 320, pad = 8, n = series[0].points.length, x = i => pad + (n === 1 ? (w - 2 * pad) / 2 : i * (w - 2 * pad) / (n - 1)), y = v => height - 18 - (hi === lo ? 0.5 : (v - lo) / (hi - lo)) * (height - 34);
  const lines = series.map(({ points, cls }) => {
    const segs = []; let cur = [];
    points.forEach((p, i) => { if (p.v == null) { if (cur.length) segs.push(cur); cur = []; } else cur.push([x(i), y(p.v)]); });
    if (cur.length) segs.push(cur);
    const area = segs.map(sg => `<path class="cv3-area ${cls}" d="M${sg[0][0]},${height - 18} ${sg.map(([a, b]) => `L${a.toFixed(1)},${b.toFixed(1)}`).join(' ')} L${sg[sg.length - 1][0]},${height - 18}Z"/>`).join('');
    return area + segs.map(sg => `<polyline class="cv3-line ${cls}" points="${sg.map(([a, b]) => `${a.toFixed(1)},${b.toFixed(1)}`).join(' ')}"/>`).join('') + points.map((p, i) => p.v == null ? '' : `<circle class="cv3-dot ${cls}" cx="${x(i).toFixed(1)}" cy="${y(p.v).toFixed(1)}" r="${n > 20 ? 1.8 : 3}"/>`).join('');
  }).join('');
  const labels = series[0].points.map((p, i) => (i === 0 || i === n - 1 || (n <= 7)) ? `<text x="${x(i).toFixed(1)}" y="${height - 3}" text-anchor="${i === 0 && n > 7 ? 'start' : i === n - 1 && n > 7 ? 'end' : 'middle'}">${esc(p.label)}</text>` : '').join('');
  return `<svg class="cv3-chart" viewBox="0 0 ${w} ${height}" role="img" aria-label="График"><line class="cv3-grid" x1="${pad}" x2="${w - pad}" y1="${y(hi)}" y2="${y(hi)}"/><line class="cv3-grid" x1="${pad}" x2="${w - pad}" y1="${y(lo)}" y2="${y(lo)}"/><text class="cv3-axis" x="${w - pad}" y="${y(hi) + 11}" text-anchor="end">${esc(format(hi))}${unit}</text><text class="cv3-axis" x="${w - pad}" y="${y(lo) - 3}" text-anchor="end">${esc(format(lo))}${unit}</text>${lines}${labels}</svg>`;
}
function cv3BarChart(points, { height = 110, max, cls = '' } = {}) {
  if (!points.some(p => p.v)) return `<p class="cv3-chart-empty">Здесь появятся столбики, когда начнёшь выполнять задания и мониторинг.</p>`;
  const top = max ?? Math.max(1, ...points.map(p => p.v || 0));
  const w = 320, n = points.length, gap = n > 20 ? 2 : 6, bw = (w - gap * (n - 1)) / n;
  return `<svg class="cv3-chart" viewBox="0 0 ${w} ${height}" role="img" aria-label="Диаграмма">${points.map((p, i) => {
    const h = Math.max(p.v ? 3 : 0, (p.v || 0) / top * (height - 30));
    return `<rect class="cv3-bar ${cls} ${p.today ? 'is-today' : ''}" x="${(i * (bw + gap)).toFixed(1)}" y="${(height - 18 - h).toFixed(1)}" width="${bw.toFixed(1)}" height="${h.toFixed(1)}" rx="${Math.min(4, bw / 2).toFixed(1)}"><title>${esc(p.label)}: ${p.v || 0}</title></rect>${p.v && n <= 14 ? `<text class="cv3-bar-v" x="${(i * (bw + gap) + bw / 2).toFixed(1)}" y="${(height - 22 - h).toFixed(1)}" text-anchor="middle">${p.v}</text>` : ''}${(n <= 7 || i === 0 || i === n - 1) ? `<text x="${(i * (bw + gap) + bw / 2).toFixed(1)}" y="${height - 3}" text-anchor="middle">${esc(p.label)}</text>` : ''}`;
  }).join('')}</svg>`;
}
function cv3Ring(value, max, label) {
  const r = 30, c = 2 * Math.PI * r, p = Math.max(0, Math.min(1, max ? value / max : 0));
  return `<div class="cv3-ring"><svg viewBox="0 0 72 72" aria-hidden="true"><circle class="cv3-ring__bg" cx="36" cy="36" r="${r}"/><circle class="cv3-ring__fg" cx="36" cy="36" r="${r}" stroke-dasharray="${c.toFixed(2)}" stroke-dashoffset="${(c * (1 - p)).toFixed(2)}"/></svg><b>${Math.round(p * 100)}%</b><small>${esc(label)}</small></div>`;
}
function cv3RoutinePct(day) {
  const m = liteRoutineItems('morning'), e = liteRoutineItems('evening');
  const md = liteRoutineDoneMap('morning', day), ed = liteRoutineDoneMap('evening', day);
  return Math.round((m.filter(x => md[x.id]).length + e.filter(x => ed[x.id]).length) / (m.length + e.length) * 100);
}

/* ---------- Progress ---------- */
views['11'] = views['12'] = () => {
  const days14 = cv3DayKeys(14), checkins = liteEnsure().checkins, short = d => cv3DayLabel(d, { day: 'numeric' });
  const xpByDay = {}; (s.xpLedger || []).forEach(x => { xpByDay[x.day] = (xpByDay[x.day] || 0) + x.xp; });
  const xp14 = days14.map(d => ({ label: short(d), v: xpByDay[d] || 0, today: d === liteTodayKey() }));
  const routine28 = cv3DayKeys(28).map(d => ({ d, v: cv3RoutinePct(d) }));
  const tasks = Object.keys(s.completed).length, checkinCount = Object.keys(checkins).length, month = academyMonthProgress();
  const routine7 = Math.round(routine28.slice(-7).reduce((a, x) => a + x.v, 0) / 7);
  const xpSum = xp14.reduce((a, x) => a + x.v, 0);
  return `<section class="page cv3-progress-page">
    <header class="cv3-prog-hero">
      <div><p class="eyebrow">СВОДКА</p><h1>Мой прогресс</h1></div>
      <button class="cv3-prog-hero__xp" data-action="go" data-value="dossier" aria-label="Личное дело">${icon('bolt', 16)}<b>${s.xp.toLocaleString('ru-RU')}</b><small>XP</small></button>
    </header>
    <div class="cv3-kpis is-clean">
      <div><b>${s.streak}</b><small>Серия · ${cv3Plural(s.streak, 'день', 'дня', 'дней')}</small></div>
      <div><b>${tasks}</b><small>Заданий</small></div>
      <div><b>${routine7}%</b><small>Рутина · 7 дней</small></div>
      <div><b>${checkinCount}</b><small>Мониторингов</small></div>
    </div>
    <div class="cv3-rings is-clean">${cv3Ring(routeCount(), 16, 'Маршрут')}${cv3Ring(month.done, month.total, 'Материалы')}${cv3Ring(routine7, 100, 'Рутина')}</div>
    <section class="cv3-chart-card"><div class="cv3-chart-head"><h2>XP за 14 дней</h2><small>${xpSum} XP</small></div>${cv3BarChart(xp14)}</section>
    <section class="cv3-chart-card"><div class="cv3-chart-head"><h2>Сон</h2><small>часы за ночь</small></div>${cv3LineChart([{ cls: 'is-a', points: days14.map(d => ({ label: short(d), v: cv3Num(checkins[d]?.sleepHours) })) }], { unit: 'ч', format: v => Math.round(v * 10) / 10 })}</section>
    <section class="cv3-chart-card"><div class="cv3-chart-head"><h2>Самочувствие</h2><small><i class="cv3-key is-a"></i>форма <i class="cv3-key is-b"></i>энергия</small></div>${cv3LineChart([{ cls: 'is-a', points: days14.map(d => ({ label: short(d), v: cv3Num(checkins[d]?.wellbeing1to5) })) }, { cls: 'is-b', points: days14.map(d => ({ label: short(d), v: cv3Num(checkins[d]?.energy1to5) })) }], { min: 1, max: 5 })}</section>
    <section class="cv3-chart-card"><div class="cv3-chart-head"><h2>Рутина · 4 недели</h2><small>утро + вечер</small></div>
      <div class="cv3-heat">${routine28.map(x => `<span class="cv3-heat__cell" style="--lvl:${x.v / 100}" title="${esc(cv3DayLabel(x.d))}: ${x.v}%"></span>`).join('')}</div>
      <div class="cv3-heat__legend"><span>меньше</span><i style="--lvl:.1"></i><i style="--lvl:.4"></i><i style="--lvl:.7"></i><i style="--lvl:1"></i><span>больше</span></div>
    </section>
    ${goBtn('Личное дело · все замеры', 'dossier', 'secondary wide')}
  </section>`;
};

/* ---------- Personal file (личное дело) ---------- */
const cv3Metrics = [
  ['sleepHours', 'Сон', 'ч', 'up'], ['sleepQuality1to5', 'Качество сна', '/5', 'up'], ['restingPulse', 'Пульс покоя', 'уд/мин', 'down'], ['hrvMs', 'HRV', 'мс', 'up'],
  ['wellbeing1to5', 'Самочувствие', '/5', 'up'], ['energy1to5', 'Энергия', '/5', 'up'], ['muscleSoreness1to5', 'Боль в мышцах', '/5', 'down'], ['trainingMotivation1to5', 'Мотивация', '/5', 'up'],
  ['cognitive1to5', 'Ясность', '/5', 'up'], ['deepSleepPercent', 'Глубокий сон', '%', 'up'], ['remSleepPercent', 'REM', '%', 'up'], ['bodyWeightKg', 'Вес', 'кг', ''], ['steps', 'Шаги', '', 'up'], ['waterL', 'Вода', 'л', 'up'],
];
function cv3Fmt(key, v) {
  if (v == null) return '—';
  if (key === 'sleepHours') return liteFormatSleep(v);
  return String(Math.round(v * 10) / 10).replace('.', ',');
}
function cv3Avg(days, key) {
  const list = days.map(d => cv3Num(liteEnsure().checkins[d]?.[key])).filter(v => v != null);
  return list.length ? list.reduce((a, b) => a + b, 0) / list.length : null;
}
function cv3Delta(now, before, better) {
  if (now == null || before == null || Math.abs(now - before) < 0.05) return '';
  const up = now > before, good = better ? (better === 'up') === up : null;
  return `<em class="cv3-delta ${good == null ? '' : good ? 'is-good' : 'is-bad'}">${up ? '▲' : '▼'} ${String(Math.round(Math.abs(now - before) * 10) / 10).replace('.', ',')}</em>`;
}
views.dossier = () => {
  const checkins = liteEnsure().checkins, all = Object.keys(checkins).sort().reverse();
  const range = s.cv3Range || 7;
  const parentBlock = s.parent || (s.answers?.[1] && s.answers[1] !== '18 лет и старше')
    ? `<section class="cv3-parent-card"><small>Контакт родителя</small><b>${esc(s.parent || 'Не указан')}</b><p>${esc(s.answers?.[1] || '')} · видят тренер и админ</p></section>` : '';
  if (!all.length) return page(`${title('Личное дело', 'Здесь копятся все замеры мониторинга — их можно сравнивать по дням и неделям.')}${parentBlock}<div class="cv3-empty">${icon('heart', 28)}<h3>Пока нет замеров</h3><p>Заполни первый мониторинг — данные сохранятся сюда автоматически.</p>${goBtn('Заполнить мониторинг', '4a')}</div>`);
  const days = cv3DayKeys(range), prev = cv3DayKeys(range, cv3DayKeys(range + 1)[0]), short = d => cv3DayLabel(d, { day: 'numeric' });
  const a = s.cv3CmpA && checkins[s.cv3CmpA] ? s.cv3CmpA : all[0], b = s.cv3CmpB && checkins[s.cv3CmpB] ? s.cv3CmpB : all[1] || all[0];
  const option = sel => all.map(d => `<option value="${d}" ${d === sel ? 'selected' : ''}>${esc(cv3DayLabel(d, { weekday: 'short', day: 'numeric', month: 'short' }))}</option>`).join('');
  return `<section class="page cv3-dossier">
    ${title('Личное дело', `${all.length} ${cv3Plural(all.length, 'замер', 'замера', 'замеров')} мониторинга · данные хранятся на этом устройстве`)}
    ${parentBlock}
    <div class="cv3-seg" role="group" aria-label="Период">${[[7, '7 дней'], [30, '30 дней'], [90, '90 дней']].map(([n, l]) => `<button class="${range === n ? 'is-on' : ''}" data-action="cv3-range" data-value="${n}" aria-pressed="${range === n}">${l}</button>`).join('')}</div>
    <div class="cv3-avg">${cv3Metrics.slice(0, 6).map(([key, label, unit, better]) => { const now = cv3Avg(days, key), before = cv3Avg(prev, key); return `<div><small>${label}</small><b>${cv3Fmt(key, now)}${now != null && key !== 'sleepHours' ? `<span>${unit}</span>` : ''}</b>${cv3Delta(now, before, better)}</div>`; }).join('')}</div>
    <p class="cv3-note">${icon('info', 14)} Среднее за период и изменение к прошлому такому же периоду.</p>
    <section class="cv3-chart-block"><div class="cv3-chart-head"><h2>Пульс покоя и HRV</h2><small><i class="cv3-key is-a"></i>RHR <i class="cv3-key is-b"></i>HRV</small></div>
      ${cv3LineChart([{ cls: 'is-a', points: days.map(d => ({ label: short(d), v: cv3Num(checkins[d]?.restingPulse) })) }, { cls: 'is-b', points: days.map(d => ({ label: short(d), v: cv3Num(checkins[d]?.hrvMs) })) }])}</section>
    <section class="cv3-chart-block"><div class="cv3-chart-head"><h2>Сон</h2><small>часы за ночь</small></div>${cv3LineChart([{ cls: 'is-a', points: days.map(d => ({ label: short(d), v: cv3Num(checkins[d]?.sleepHours) })) }], { unit: 'ч', format: v => Math.round(v * 10) / 10 })}</section>
    <section class="cv3-chart-block"><div class="cv3-chart-head"><h2>Сравнить два дня</h2></div>
      <div class="cv3-cmp-pick"><select class="field" id="cv3-cmp-a" aria-label="Первый день">${option(a)}</select><span>vs</span><select class="field" id="cv3-cmp-b" aria-label="Второй день">${option(b)}</select></div>
      <table class="cv3-cmp"><tbody>${cv3Metrics.map(([key, label, unit, better]) => { const x = cv3Num(checkins[a]?.[key]), y = cv3Num(checkins[b]?.[key]); return x == null && y == null ? '' : `<tr><th>${label}</th><td>${cv3Fmt(key, x)}</td><td>${cv3Fmt(key, y)}</td><td>${cv3Delta(x, y, better)}</td></tr>`; }).join('')}</tbody></table>
    </section>
    <h2 class="cv3-h">История</h2>
    <div class="cv3-list">${all.slice(0, 60).map(d => { const c = checkins[d]; return `<button class="cv3-hist" data-action="cv3-day" data-value="${d}"><span class="cv3-hist__date"><b>${esc(cv3DayLabel(d, { day: 'numeric' }))}</b><small>${esc(cv3DayLabel(d, { month: 'short' }))}</small></span><span class="cv3-hist__vals"><span>${icon('moon', 13)}${cv3Fmt('sleepHours', cv3Num(c.sleepHours))}</span><span>${icon('heart', 13)}${esc(c.restingPulse || '—')}</span><span>HRV ${esc(c.hrvMs || '—')}</span><span>${icon('sun', 13)}${esc(c.wellbeing1to5 || '—')}/5</span></span>${icon('chevron', 16)}</button>`; }).join('')}</div>
    ${actionBtn(`${icon('upload', 16)} Скачать таблицу (CSV)`, 'cv3-export', 'secondary wide')}
  </section>`;
};
function cv3DaySheet(day) {
  const c = liteEnsure().checkins[day];
  if (!c) return '';
  const rows = cv3Metrics.map(([key, label, unit]) => { const v = cv3Num(c[key]); return v == null ? '' : `<div><dt>${label}</dt><dd>${cv3Fmt(key, v)} ${key === 'sleepHours' ? '' : unit}</dd></div>`; }).join('');
  return `<div class="cv3-sheet"><div class="eyebrow">ЗАМЕР МОНИТОРИНГА</div><h2>${esc(cv3DayLabel(day, { weekday: 'long', day: 'numeric', month: 'long' }))}</h2>
    <dl class="cv3-day-grid">${rows}${c.sleepBedtime ? `<div><dt>Отбой → подъём</dt><dd>${esc(c.sleepBedtime)} → ${esc(c.sleepWakeTime || '—')}</dd></div>` : ''}${c.soreMuscles?.length ? `<div class="is-wide"><dt>Где болит</dt><dd>${esc(c.soreMuscles.join(', '))}</dd></div>` : ''}${c.note ? `<div class="is-wide"><dt>Заметка</dt><dd>${esc(c.note)}</dd></div>` : ''}</dl>
    <p class="cv3-note">Рутина в этот день: ${cv3RoutinePct(day)}%</p></div>`;
}

/* ---------- Athlete card & profile ---------- */
const cv3Themes = [['ice', 'Лёд'], ['fire', 'Огонь'], ['gold', 'Золото'], ['night', 'Ночь'], ['mint', 'Мята']];
const cv3Emojis = ['🏒', '🥅', '⚡', '🔥', '🐺', '🦅', '🐻', '🦈', '🚀', '👑', '🧊', '💪'];
const cv3Stickers = [['🔥', 'Мотор'], ['🧊', 'Хладнокровный'], ['⚡', 'Скорость'], ['🎯', 'Снайпер'], ['🧱', 'Стена'], ['🧠', 'Видение'], ['🛡️', 'Защитник'], ['🤝', 'Командный'], ['🌅', 'Ранняя пташка'], ['😴', 'Король сна']];
function cv3Card() {
  s.card ??= {};
  const c = s.card;
  c.emoji ??= '🏒'; c.theme ??= 'ice'; c.stickers ??= []; c.goals ??= ['', '', ''];
  return c;
}
function cv3Attrs() {
  const checkins = liteEnsure().checkins, last30 = cv3DayKeys(30).filter(d => checkins[d]).length;
  const routine = Math.round(cv3DayKeys(14).reduce((a, d) => a + cv3RoutinePct(d), 0) / 14);
  const clamp = v => Math.max(30, Math.min(99, Math.round(v)));
  const attrs = [['ДИС', 'Дисциплина', clamp(40 + s.streak * 4)], ['МОН', 'Мониторинг', clamp(30 + last30 * 2.3)], ['РУТ', 'Рутина', clamp(30 + routine * 0.69)], ['ОПТ', 'Опыт', clamp(30 + s.xp / 20)]];
  return { attrs, ovr: Math.round(attrs.reduce((a, x) => a + x[2], 0) / attrs.length) };
}
function cv3Avatar(c, cls = '') {
  return c.photo ? `<img class="cv3-ava ${cls}" src="${esc(c.photo)}" alt="">` : `<span class="cv3-ava ${cls}" aria-hidden="true">${esc(c.emoji)}</span>`;
}
function cv3AthleteCard() {
  const c = cv3Card(), { attrs, ovr } = cv3Attrs();
  const position = c.position || s.answers[2] || 'Игрок', team = c.team || s.team || '';
  return `<article class="cv3-acard theme-${esc(c.theme)}" aria-label="Карточка игрока">
    <div class="cv3-acard__top"><div class="cv3-acard__ovr"><b>${ovr}</b><small>ОБЩИЙ</small></div>${c.number ? `<div class="cv3-acard__num">#${esc(c.number)}</div>` : ''}</div>
    ${cv3Avatar(c, 'is-big')}
    <h2>${esc(s.name || 'Игрок')}</h2>
    <p class="cv3-acard__pos">${esc([position, c.grip ? 'хват ' + c.grip.toLowerCase() : '', team].filter(Boolean).join(' · '))}</p>
    ${c.motto ? `<p class="cv3-acard__motto">«${esc(c.motto)}»</p>` : ''}
    <div class="cv3-acard__attrs">${attrs.map(([k, label, v]) => `<div title="${label}"><b>${v}</b><small>${k}</small></div>`).join('')}</div>
    ${c.stickers.length ? `<div class="cv3-acard__stickers">${c.stickers.map(x => { const st = cv3Stickers.find(y => y[1] === x); return st ? `<span>${st[0]} ${esc(st[1])}</span>` : ''; }).join('')}</div>` : ''}
    <div class="cv3-acard__brand">ASA CLUB${c.city ? ' · ' + esc(c.city) : ''}</div>
  </article>`;
}
views.profile = () => {
  const c = cv3Card(), goals = c.goals.filter(Boolean);
  return `<section class="page cv3-profile">
    ${cv3AthleteCard()}
    <div class="cv3-card-actions">${goBtn(`${icon('settings', 16)} Редактировать карточку`, 'card-edit', 'primary')}${actionBtn(`${icon('send', 16)} Поделиться`, 'cv3-card-share', 'secondary')}</div>
    ${goals.length || c.idol ? `<section class="cv3-block"><div class="cv3-block__head"><h2>Цели на сезон</h2></div>${goals.length ? `<ol class="cv3-goals">${goals.map(g => `<li>${esc(g)}</li>`).join('')}</ol>` : ''}${c.idol ? `<p class="cv3-muted">Кумир: <b>${esc(c.idol)}</b></p>` : ''}</section>` : ''}
    <nav class="cv3-menu" aria-label="Личный кабинет">
      ${[
        ['heart', 'Личное дело', 'dossier', 'Все замеры и сравнение'],
        ['stats', 'Мой прогресс', '11', 'Графики и диаграммы'],
        ['layers', 'Мои заметки', 'notes', 'Наблюдения к заданиям'],
        ['shield', 'Доступ и подписка', 'subscription', ensureAccess().plan === 'game_only' ? 'Только ASA Game' : 'Club + ASA Game'],
        ['user', 'Кабинет тренера', 'staff-desk', (typeof accessIsCoach === 'function' && accessIsCoach()) || s.staffRole || s.adminRole ? 'Диагностика и игроки' : 'Вход по коду тренера'],
        ['lock', 'Кабинет администратора', 'admin-desk', s.adminRole ? 'Доступ и контент Club' : 'Вход по коду администратора'],
        ['settings', 'Настройки', 'settings', 'Имя, тема, уведомления'],
        ['info', 'О приложении', 'about', ''],
      ].map(([ic, label, id, hint]) => `<button class="cv3-menu__row" data-action="go" data-value="${id}">${icon(ic, 18)}<span><b>${label}</b>${hint ? `<small>${esc(hint)}</small>` : ''}</span>${icon('chevron', 16)}</button>`).join('')}
    </nav>
    ${asaTelegram?.user ? `<p class="cv3-note">${icon('check', 14)} Telegram подключён${asaTelegram.user.username ? ' · @' + esc(asaTelegram.user.username) : ''}</p>` : ''}
    ${localNotice()}
  </section>`;
};
views['card-edit'] = () => {
  const c = cv3Card();
  const field = (id, label, value, attrs = '') => `<label class="form-label" for="${id}">${label}</label><input class="field" id="${id}" value="${esc(value || '')}" ${attrs}>`;
  return `<section class="page cv3-edit">
    ${title('Моя карточка', 'Это твоя визитка в Club и ASA Game. Заполни, что хочешь.')}
    <div class="cv3-edit__preview">${cv3AthleteCard()}</div>
    <h2 class="cv3-h">Аватар</h2>
    <div class="cv3-emoji-grid">${cv3Emojis.map(e => `<button class="${!c.photo && c.emoji === e ? 'is-on' : ''}" data-action="cv3-emoji" data-value="${e}" aria-label="Аватар ${e}">${e}</button>`).join('')}</div>
    <div class="cv3-photo-row"><label class="secondary cv3-upload" for="cv3-photo">${icon('upload', 16)} ${c.photo ? 'Заменить фото' : 'Загрузить фото'}</label><input id="cv3-photo" type="file" accept="image/*" hidden>${c.photo ? actionBtn('Убрать фото', 'cv3-photo-clear', 'link-inline') : ''}</div>
    <h2 class="cv3-h">Цвет карточки</h2>
    <div class="cv3-theme-grid">${cv3Themes.map(([k, l]) => `<button class="theme-${k} ${c.theme === k ? 'is-on' : ''}" data-action="cv3-theme" data-value="${k}">${l}</button>`).join('')}</div>
    <h2 class="cv3-h">Об игроке</h2>
    <div class="cv3-form-grid">
      <div>${field('cv3-name', 'Имя на карточке', s.name, 'maxlength="40"')}</div>
      <div>${field('cv3-number', 'Игровой номер', c.number, 'inputmode="numeric" maxlength="2" pattern="[0-9]*"')}</div>
      <div><label class="form-label" for="cv3-position">Амплуа</label><select class="field" id="cv3-position">${questions[2][2].map(p => `<option ${p === (c.position || s.answers[2]) ? 'selected' : ''}>${p}</option>`).join('')}</select></div>
      <div><label class="form-label" for="cv3-grip">Хват</label><select class="field" id="cv3-grip"><option value="">—</option>${['Левый', 'Правый'].map(g => `<option ${g === c.grip ? 'selected' : ''}>${g}</option>`).join('')}</select></div>
      <div>${field('cv3-team', 'Команда или школа', c.team || s.team, 'maxlength="60"')}</div>
      <div>${field('cv3-city', 'Город', c.city, 'maxlength="40"')}</div>
    </div>
    ${field('cv3-motto', 'Девиз', c.motto, 'maxlength="60" placeholder="Например, Каждая смена как последняя"')}
    ${field('cv3-idol', 'Кумир в хоккее', c.idol, 'maxlength="60" placeholder="Например, Овечкин"')}
    <h2 class="cv3-h">Стикеры <small>до 3</small></h2>
    <div class="cv3-sticker-grid">${cv3Stickers.map(([e, l]) => `<button class="${c.stickers.includes(l) ? 'is-on' : ''}" data-action="cv3-sticker" data-value="${esc(l)}" aria-pressed="${c.stickers.includes(l)}">${e} ${l}</button>`).join('')}</div>
    <h2 class="cv3-h">Цели на сезон</h2>
    ${[0, 1, 2].map(n => `<input class="field cv3-goal" id="cv3-goal-${n}" maxlength="80" placeholder="${['Например, 15 голов за сезон', 'Попасть в основной состав', 'Ложиться до 23:00'][n]}" value="${esc(c.goals[n] || '')}">`).join('')}
    <p id="form-error" class="error-text"></p>
    ${actionBtn('Сохранить карточку', 'cv3-card-save')}
  </section>`;
};
function cv3ReadCardForm() {
  const c = cv3Card(), val = id => ($('#' + id)?.value || '').trim();
  if (!$('#cv3-name')) return c;
  const name = val('cv3-name');
  if (name) s.name = name.slice(0, 40);
  c.number = val('cv3-number').replace(/\D/g, '').slice(0, 2);
  c.position = val('cv3-position'); c.grip = val('cv3-grip'); c.team = val('cv3-team'); c.city = val('cv3-city');
  c.motto = val('cv3-motto'); c.idol = val('cv3-idol');
  c.goals = [0, 1, 2].map(n => val('cv3-goal-' + n));
  return c;
}
function cv3ResizePhoto(file) {
  return new Promise((resolve, reject) => {
    const img = new Image(), url = URL.createObjectURL(file);
    img.onload = () => {
      const size = 320, canvas = document.createElement('canvas'), side = Math.min(img.width, img.height);
      canvas.width = canvas.height = size;
      canvas.getContext('2d').drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, size, size);
      URL.revokeObjectURL(url); resolve(canvas.toDataURL('image/jpeg', 0.82));
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('bad image')); };
    img.src = url;
  });
}
document.addEventListener('change', async e => {
  if (e.target.id === 'cv3-photo' && e.target.files?.[0]) {
    const file = e.target.files[0];
    if (!file.type.startsWith('image/') || file.size > 15e6) { toast('Нужна картинка до 15 МБ'); return; }
    try { cv3ReadCardForm(); cv3Card().photo = await cv3ResizePhoto(file); persist(); render(); toast('Фото добавлено'); } catch { toast('Не получилось прочитать фото'); }
  }
  if (e.target.id === 'cv3-cmp-a' || e.target.id === 'cv3-cmp-b') { s[e.target.id === 'cv3-cmp-a' ? 'cv3CmpA' : 'cv3CmpB'] = e.target.value; persist(); render(); }
});

/* ---------- Help hints open as sheets instead of inline dropdowns ---------- */
const cv3Help = [];
function cv3ConvertDetails() {
  cv3Help.length = 0;
  document.querySelectorAll('#app details.lite-help, #app details.routine-main-rule, #app details.lite-tip').forEach(node => {
    const summary = node.querySelector('summary'), heading = summary?.textContent.trim() || 'Подсказка';
    summary?.remove();
    const index = cv3Help.push({ heading: heading === '?' ? 'Подсказка' : heading, html: node.innerHTML }) - 1;
    const tip = node.classList.contains('lite-tip');
    node.outerHTML = `<button type="button" class="${tip ? 'cv3-tip' : 'cv3-help-btn'}" data-action="cv3-help" data-value="${index}" aria-label="${esc(heading === '?' ? 'Подсказка' : heading)}">${tip ? '?' : icon('info', 15) + '<span>' + esc(heading) + '</span>'}</button>`;
  });
}

/* ---------- Render & actions ---------- */
const cv3Render = render;
render = function () {
  cv3Render();
  cv3ConvertDetails();
  $('#app-head .head-actions [data-value="library"]')?.remove();
  const head = $('#app-head .head-actions .avatar'), c = s.card;
  if (head && c && (c.photo || c.emoji)) { head.classList.add('cv3-head-ava'); head.innerHTML = c.photo ? `<img src="${esc(c.photo)}" alt="">` : esc(c.emoji); }
};
const cv3Action = handleAction;
handleAction = async function (a, v, el) {
  if (current === '1' && a === 'answer' && s.formStep === 5) {
    const list = cv3Improve().includes(v) ? cv3Improve().filter(x => x !== v) : [...cv3Improve(), v];
    s.improve = list;
    if (list.length) s.answers[5] = list[0]; else delete s.answers[5];
    persist(); render(); return;
  }
  if (current === '1' && a === 'answer' && s.formStep === 3 && !cv3TeamLevels.includes(v)) s.team = '';
  if (current === '1' && a === 'next-question' && s.formStep === 3) s.team = ($('#team')?.value || '').trim().slice(0, 80);
  if (a === 'next-question') {
    await cv3Action(a, v, el);
    if (typeof locker !== 'undefined') { locker.synced = false; if (typeof lkSync === 'function') lkSync(); }
    return;
  }
  if (a === 'start-trial') {
    await cv3Action(a, v, el);
    if (!s.customTask) { s.taskType = cv3TypeFor(s.day || 0); persist(); render(); }
    if (typeof locker !== 'undefined') { locker.synced = false; if (typeof lkSync === 'function') lkSync(); }
    return;
  }
  if (a === 'cv3-staff-unlock') {
    const code = ($('#staff-code')?.value || v || '').trim();
    if (code === 'asa-staff' || code === 'asa-admin') {
      s.staffRole = true;
      if (code === 'asa-admin') s.adminRole = true;
      persist(); toast(code === 'asa-admin' ? 'Режим администратора' : 'Режим тренера'); render();
    } else toast('Неверный код');
    return;
  }
  if (a === 'access-admin-unlock') {
    const code = ($('#admin-code')?.value || v || '').trim();
    if (code === 'asa-admin') {
      s.adminRole = true; s.staffRole = true; persist(); toast('Режим администратора'); render();
    } else toast('Неверный код');
    return;
  }
  if (a === 'cv3-block') { s.cv3Block = v; s.cv3Sub = ''; s.cv3Shown = 20; s.cv3OpenGroups = []; persist(); navigate('mat-block'); return; }
  if (a === 'cv3-mat-edit') { if (!cv3IsStaff()) return; s.cv3EditId = Number(v) || v; persist(); navigate('mat-edit'); return; }
  if (a === 'cv3-mat-new') { if (!cv3IsStaff()) return; s.cv3EditId = null; persist(); navigate('mat-edit'); return; }
  if (a === 'cv3-mat-save') {
    if (!cv3IsStaff()) return;
    const title = ($('#mat-title')?.value || '').trim(), summary = ($('#mat-summary')?.value || '').trim();
    if (!title) { $('#mat-error').textContent = 'Нужен заголовок'; return; }
    const patch = { title, summary, format: ($('#mat-format')?.value || '').trim(), duration: ($('#mat-duration')?.value || '').trim(), sourceSection: ($('#mat-section')?.value || '').trim(), telegram: ($('#mat-telegram')?.value || '').trim() };
    try {
      const res = await fetch('/api/materials' + (s.cv3EditId ? '/' + s.cv3EditId : ''), { method: s.cv3EditId ? 'PUT' : 'POST', headers: v4StaffHeaders(), body: JSON.stringify(patch) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw Error(data.error || 'save_failed');
      if (data.material?.id) {
        cv3MatOverrides()[data.material.id] = { ...cv3MatOverrides()[data.material.id], ...data.material };
        if (!academyMaterials.materials.some(c => c.id === data.material.id)) academyMaterials.materials.push(data.material);
      } else if (s.cv3EditId) cv3MatOverrides()[s.cv3EditId] = { ...cv3MatOverrides()[s.cv3EditId], ...patch };
      persist(); toast('Сохранено'); navigate(s.cv3Block ? 'mat-block' : 'library');
    } catch (e) { $('#mat-error').textContent = 'Не удалось сохранить. Проверь права тренера.'; }
    return;
  }
  if (a === 'cv3-sub') { s.cv3Sub = v; s.cv3Shown = 30; persist(); render(); return; }
  if (a === 'cv3-more') { s.cv3Shown = (s.cv3Shown || 30) + 30; persist(); render(); return; }
  if (a === 'cv3-week') { modal(cv3WeekSheet(Number(v))); return; }
  if (a === 'cv3-route') { modal(cv3RouteSheet()); return; }
  if (a === 'cv3-pick-task') { closeModal(); await cv3Action('product-task', v, el); return; }
  if (a === 'cv3-next-task') {
    for (let w = 1; w <= 4; w++) for (let d = 0; d < 4; d++) {
      if (s.completed[s.route + ':' + w + ':' + d]) continue;
      if (w > 1 && doneCount(w - 1) < 3) { toast('Следующая неделя откроется после 3 заданий текущей'); return; }
      await cv3Action('product-task', w + ',' + d, el); return;
    }
    toast('Все 16 заданий маршрута выполнены'); return;
  }
  if (a === 'academy-open' || a === 'cv3-mat') { cv3OpenMaterial(v); return; }
  if (a === 'cv3-mat-open') { const card = academyCard(v); if (card?.telegram) cv3OpenLink(card.telegram); else toast('Ссылка на материал пока не добавлена'); return; }
  if (a === 'cv3-mat-download') { const card = academyCard(v); if (card) cv3Download(card); return; }
  if (a === 'cv3-mat-send') { const card = academyCard(v); if (card) { if (el) el.disabled = true; await cv3SendToTelegram(card); if (el) el.disabled = false; } return; }
  if (a === 'cv3-academy-complete') { closeModal(); await cv3Action('academy-complete', v, el); return; }
  if (a === 'cv3-help') { const h = cv3Help[Number(v)]; if (h) modal(`<div class="cv3-sheet"><div class="eyebrow">ПОДСКАЗКА</div><h2>${esc(h.heading)}</h2><div class="cv3-help-body">${h.html}</div></div>`); return; }
  if (a === 'cv3-range') { s.cv3Range = Number(v) || 7; persist(); render(); return; }
  if (a === 'cv3-day') { modal(cv3DaySheet(v)); return; }
  if (a === 'cv3-export') {
    const rows = Object.keys(liteEnsure().checkins).sort().map(d => [d, ...cv3Metrics.map(([k]) => liteEnsure().checkins[d][k] ?? '')]);
    downloadText([['Дата', ...cv3Metrics.map(m => m[1])], ...rows].map(r => r.map(x => `"${String(x).replace(/"/g, '""')}"`).join(';')).join('\n'), 'ASA-Club-lichnoe-delo.csv', 'text/csv');
    return;
  }
  if (a === 'cv3-emoji') { cv3ReadCardForm(); const c = cv3Card(); c.emoji = v; c.photo = ''; persist(); render(); return; }
  if (a === 'cv3-photo-clear') { cv3ReadCardForm(); cv3Card().photo = ''; persist(); render(); return; }
  if (a === 'cv3-theme') { cv3ReadCardForm(); cv3Card().theme = v; persist(); render(); return; }
  if (a === 'cv3-sticker') {
    cv3ReadCardForm(); const c = cv3Card();
    if (c.stickers.includes(v)) c.stickers = c.stickers.filter(x => x !== v);
    else if (c.stickers.length >= 3) { toast('Можно выбрать до 3 стикеров'); return; }
    else c.stickers = [...c.stickers, v];
    persist(); render(); return;
  }
  if (a === 'cv3-card-save') {
    if (!($('#cv3-name')?.value || '').trim()) { $('#form-error').textContent = 'Напиши имя для карточки.'; return; }
    cv3ReadCardForm(); persist();
    if (award('card:created', 15)) addEvent('Карточка игрока оформлена', 15);
    navigate('profile'); toast('Карточка сохранена'); return;
  }
  if (a === 'cv3-card-share') {
    const { ovr } = cv3Attrs(), c = cv3Card();
    const text = `${c.emoji} ${s.name}${c.number ? ' #' + c.number : ''} — рейтинг ${ovr} в ASA Club. Присоединяйся!`;
    cv3OpenLink(`https://t.me/share/url?url=${encodeURIComponent(location.origin)}&text=${encodeURIComponent(text)}`); return;
  }
  await cv3Action(a, v, el);
};
const cv3StartHash = location.hash.slice(1);
if (cv3StartHash && cv3StartHash !== current && views[cv3StartHash] && extraNames[cv3StartHash]) navigate(cv3StartHash, true);
else render();


(async () => {
  try {
    const data = await fetch('/api/materials/overrides', { signal: AbortSignal.timeout(8000) }).then(r => r.json());
    for (const [id, patch] of Object.entries(data.overrides || {})) cv3MatOverrides()[id] = patch;
    for (const card of data.custom || []) {
      cv3MatOverrides()[card.id] = card;
      if (!academyMaterials.materials.some(c => String(c.id) === String(card.id))) academyMaterials.materials.push(card);
    }
    if (['library', 'mat-block', '4'].includes(current)) render();
  } catch {}
})();
