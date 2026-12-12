// ASA Club 2.0 academy layer: diagnostics → monthly problem → Mon/Wed/Fri materials.
// Catalog and tests are embedded at build time from src/data/*.json.
const academyMaterials = ACADEMY_MATERIALS;
const academyDiagnostics = ACADEMY_DIAGNOSTICS;
const academyDayOrder = ['mon', 'wed', 'fri'];
const academyDayMeta = {
  mon: { label: 'Понедельник', focus: 'ОФП / тело', sections: ['Тело', 'Физика'], icon: 'bolt' },
  wed: { label: 'Среда', focus: 'Хоккей', sections: ['Хоккей', 'Видео / Игра'], icon: 'target' },
  fri: { label: 'Пятница', focus: 'Психология', sections: ['Голова'], icon: 'eye' },
};
const academyProfileOptions = ['Юниоры', 'Любители', 'Профи', 'Родители', 'Тренеры'];
Object.assign(extraNames, {
  locker: 'Раздевалка',
  diagnose: 'Диагностика месяца',
  'material-week': 'Материалы недели',
  'material-card': 'Материал',
});

function academyMonthKey(date = new Date()) {
  return date.getFullYear() + '-' + String(date.getMonth() + 1).padStart(2, '0');
}
function academyWeekKey(date = new Date()) {
  const day = date.getDay();
  const monday = new Date(date);
  monday.setDate(date.getDate() - ((day + 6) % 7));
  return academyMonthKey(monday) + '-w' + String(monday.getDate()).padStart(2, '0');
}
function academyJsDay(date = new Date()) {
  return { 1: 'mon', 3: 'wed', 5: 'fri' }[date.getDay()] || null;
}
function ensureAcademy() {
  s.academy ??= {};
  const a = s.academy;
  a.profile ??= academyGuessProfile();
  a.done ??= {};
  a.saved ??= [];
  a.history ??= [];
  if (a.month !== academyMonthKey()) {
    if (a.problem) a.history.push({ ...a.problem, closedAt: new Date().toISOString() });
    a.month = academyMonthKey();
    a.problem = null;
    a.plan = null;
    a.done = {};
  }
  if (!a.plan || a.plan.week !== academyWeekKey()) {
    // Placeholder week key first so catalog helpers can read profile without re-entering plan build.
    a.plan = { week: academyWeekKey(), days: {}, related: [] };
    a.plan = academyBuildWeekPlan();
  }
  return a;
}
function academyGuessProfile() {
  const text = [s.answers?.[1], s.answers?.[2], s.route, s.name].filter(Boolean).join(' ').toLowerCase();
  if (/родител/.test(text)) return 'Родители';
  if (/тренер/.test(text)) return 'Тренеры';
  if (/профи|u18|взросл/.test(text)) return 'Профи';
  if (/любител/.test(text)) return 'Любители';
  return 'Юниоры';
}
function academyAgeOk(card, profile) {
  if (!card.age || card.age === 'взрослые + дети/молодёжь') return true;
  const youth = profile === 'Юниоры' || profile === 'Родители';
  if (card.age === 'дети и молодёжь') return youth;
  if (card.age === 'взрослые') return !youth || profile === 'Тренеры';
  return true;
}
function academyProfileOk(card, profile) {
  if (!card.profiles?.length) return true;
  return card.profiles.some(p => p === profile || p.startsWith(profile) || p.includes('Все профили') || p.includes('Игроки'));
}
function academyState() {
  s.academy ??= { profile: academyGuessProfile(), done: {}, saved: [], history: [], month: academyMonthKey(), plan: null, problem: null };
  return s.academy;
}
function academyCatalog(filter = {}) {
  const a = academyState();
  const q = (filter.q || '').trim().toLocaleLowerCase('ru');
  return academyMaterials.materials.filter(card => {
    if (filter.day && card.day !== filter.day) return false;
    if (filter.section && card.section !== filter.section) return false;
    if (filter.zone && card.sourceZone !== filter.zone && card.section !== filter.zone && card.catalogType !== filter.zone) return false;
    if (filter.format && card.format !== filter.format) return false;
    if (filter.saved && !(a.saved || []).includes(card.id)) return false;
    if (!filter.ignoreAudience) {
      const profile = a.profile || academyGuessProfile();
      if (!academyProfileOk(card, profile)) return false;
      if (!academyAgeOk(card, profile)) return false;
    }
    if (!q) return true;
    return [card.title, card.summary, card.section, card.sourceSection, card.catalogType].join(' ').toLocaleLowerCase('ru').includes(q);
  });
}
function academyCard(id) {
  return academyMaterials.materials.find(card => card.id === Number(id));
}
function academyScoreCard(card, problem) {
  let score = 0;
  if (problem?.zone) {
    if (card.sourceZone === problem.zone || card.section === problem.zone || card.catalogType === problem.zone) score += 8;
    if (problem.zone === 'Физика' && (card.section === 'Тело' || card.section === 'Физика')) score += 5;
    if (problem.zone === 'Тело' && card.section === 'Тело') score += 6;
    if (problem.zone === 'Хоккей' && card.section === 'Хоккей') score += 6;
    if (problem.zone === 'Видео / Игра' && (card.section === 'Видео / Игра' || card.section === 'Хоккей')) score += 5;
    if (problem.zone === 'Голова' && card.section === 'Голова') score += 8;
  }
  if (card.use === 'задание') score += 2;
  if (card.format === 'видео') score += 1;
  if (card.level === 'база') score += 1;
  score += Math.max(0, 3 - Math.floor((card.id % 17) / 6));
  return score;
}
function academyPickForDay(day, problem, used) {
  const pool = academyCatalog({ day }).filter(card => !used.has(card.id)).sort((a, b) => academyScoreCard(b, problem) - academyScoreCard(a, problem));
  if (pool[0]) { used.add(pool[0].id); return pool[0].id; }
  const fallback = academyCatalog({}).filter(card => academyDayMeta[day].sections.includes(card.section) && !used.has(card.id));
  if (fallback[0]) { used.add(fallback[0].id); return fallback[0].id; }
  return null;
}
function academyBuildWeekPlan() {
  const a = academyState();
  const used = new Set();
  const days = {};
  for (const day of academyDayOrder) days[day] = academyPickForDay(day, a.problem, used);
  return { week: academyWeekKey(), days, related: academyRelatedIds(a.problem, used) };
}
function academyRelatedIds(problem, used) {
  if (!problem) return [];
  return academyCatalog({ zone: problem.zone })
    .filter(card => !used.has(card.id))
    .sort((a, b) => academyScoreCard(b, problem) - academyScoreCard(a, problem))
    .slice(0, 8)
    .map(card => card.id);
}
function academyRefreshPlan() {
  const a = ensureAcademy();
  a.plan = academyBuildWeekPlan();
  persist();
  return a.plan;
}
function academyTaskDone(day) {
  const a = ensureAcademy();
  return !!a.done[a.plan.week + ':' + day];
}
function academyMonthProgress() {
  const a = ensureAcademy();
  const total = academyDayOrder.length;
  const done = academyDayOrder.filter(day => academyTaskDone(day)).length;
  return { done, total, pct: Math.round(done / total * 100) };
}
function academyMediaUrl(mediaPath) {
  return '/media/' + String(mediaPath || '').split('/').filter(Boolean).map(encodeURIComponent).join('/');
}
function academyMediaKind(card) {
  const name = String(card.fileName || card.mediaPath || '').toLowerCase();
  if (/\.(mp4|m4v|mov|webm)$/.test(name) || card.mediaType === 'video_file') return 'video';
  if (/\.(mp3|m4a|ogg|wav)$/.test(name) || card.mediaType === 'audio_file' || card.format === 'подкаст') return 'audio';
  if (/\.(jpe?g|png|webp|gif)$/.test(name) || card.mediaType === 'photo') return 'image';
  if (/\.pdf$/.test(name)) return 'pdf';
  if (card.mediaPath) return 'file';
  return '';
}
function academyMediaEmbed(card) {
  if (!card?.mediaPath) {
    return `<div class="banner warn">${icon('info', 17)} Файл материала ещё не подключён в Club. Можно открыть исходный пост в Telegram.</div>`;
  }
  const url = academyMediaUrl(card.mediaPath);
  const kind = academyMediaKind(card);
  if (kind === 'video') return `<video class="academy-video" controls playsinline preload="metadata" src="${esc(url)}"></video>`;
  if (kind === 'audio') return `<audio class="academy-audio" controls preload="metadata" src="${esc(url)}"></audio>`;
  if (kind === 'image') return `<img class="academy-image" src="${esc(url)}" alt="${esc(card.title || '')}">`;
  if (kind === 'pdf') return `<iframe class="academy-pdf" title="${esc(card.title || 'PDF')}" src="${esc(url)}"></iframe><p class="subtitle"><a class="link-inline" href="${esc(url)}" target="_blank" rel="noopener">Открыть PDF</a></p>`;
  return `<a class="btn secondary wide" href="${esc(url)}" download="${esc(card.fileName || '')}">${icon('upload', 16)} <span>Скачать ${esc(card.fileName || 'файл')}</span></a>`;
}
function academyMediaBadge(card) {
  if (card.mediaPath) {
    const kind = academyMediaKind(card);
    if (kind === 'video') return 'Видео в Club';
    if (kind === 'audio') return 'Аудио в Club';
    if (kind === 'image') return 'Фото в Club';
    if (kind === 'pdf') return 'PDF в Club';
    return 'Файл в Club';
  }
  if (card.mediaType === 'video_file' || card.format === 'видео') return 'Видео · ждёт файл';
  if (card.format === 'эфир') return 'Эфир';
  return card.format || 'Материал';
}
function academyCardButton(card, extra = '') {
  if (!card) return '';
  const cover = ((card.id - 1) % 6);
  return `<button class="card search-card academy-card" data-action="academy-open" data-value="${card.id}" ${extra}><span class="search-img" aria-hidden="true" style="--cover:var(--cover-${cover})"><span class="cover-icon">${icon(card.format === 'видео' ? 'play' : card.day === 'fri' ? 'eye' : card.day === 'mon' ? 'bolt' : 'target', 18)}</span></span><span class="search-copy"><span class="search-tag">${esc(card.section)}</span><h3>${esc(card.title)}</h3><small>${icon('clock', 13)} ${esc(card.duration || '—')} · ${esc(academyMediaBadge(card))}</small><span class="material-status">${ensureAcademy().saved.includes(card.id) ? icon('book', 13) + ' В сохранённом' : esc(card.use || '')}</span></span></button>`;
}

function academyToday() {
  const a = ensureAcademy();
  if (!s.started) {
    s.started = true; persist();
  }
  const date = new Date().toLocaleDateString('ru-RU', { weekday: 'long', day: 'numeric', month: 'long' });
  const today = academyJsDay();
  const progress = academyMonthProgress();
  const problem = a.problem;
  // Placeholder card swapped for Lite plan after lite-day.js loads (identical ASA Lite monitoring + routines).
  return `<section class="page dashboard academy-today">
    <div class="dashboard-heading"><div><div class="eyebrow">${esc(date)}</div><h1>Сегодня</h1><p class="subtitle" style="margin:0">${esc(s.name === 'Игрок' ? 'Мониторинг, рутина и прогресс в одном месте.' : s.name.trim().split(/\s+/)[0] + ', держи ритм недели.')}</p></div>${pill(s.xp.toLocaleString('ru-RU') + ' XP', 'blue')}</div>
    <div class="dashboard-grid">
      <div class="dashboard-primary">
        <div class="card academy-monitor"><div class="row spread">${icon('sun', 24)}${pill('ASA Lite', 'blue')}</div><h3>Мониторинг и рутина</h3><p class="subtitle">Утренний мониторинг и чек-листы утра/вечера — как в ASA Lite.</p>${goBtn('Открыть утренний мониторинг', '4a', 'secondary wide')}</div>
        ${problem ? academyRoutineBlock(today) : academyDiagnosticPrompt()}
      </div>
      <aside class="dashboard-secondary">
        <div class="card"><div class="eyebrow">ПРОГРЕСС МЕСЯЦА</div><h3 style="margin:12px 0">${problem ? esc(problem.label) : 'Диагностика не пройдена'}</h3><div class="progress-track"><i style="width:${progress.pct}%"></i></div><div class="row spread small"><span>${progress.done} из ${progress.total} заданий недели</span><b>${progress.pct}%</b></div>${problem ? actionBtn('Материалы недели', 'academy-week', 'link-inline') : goBtn('Пройти диагностику', 'diagnose', 'link-inline')}</div>
        <div class="card"><div class="eyebrow">ПРОФИЛЬ МАТЕРИАЛОВ</div><h3 style="margin:12px 0">${esc(a.profile)}</h3><p class="subtitle">Подбор карточек идёт по профилю, возрасту и проблеме месяца.</p>${goBtn('Каталог академии', 'library', 'link-inline')}</div>
        <div class="quick-links">${goBtn(icon('stats', 22) + 'Мой прогресс', '11', '')}${goBtn(icon('book', 22) + 'Сохранённое', 'saved', '')}</div>
      </aside>
    </div>
  </section>`;
}
function academyDiagnosticPrompt() {
  return `<div class="card academy-diagnose-cta"><div class="eyebrow">РАЗ В МЕСЯЦ</div><h2>Сначала диагностика</h2><p class="subtitle">Один тест выявляет одну проблему на месяц. От неё собираются задания на понедельник, среду и пятницу.</p>${goBtn('Выбрать тест месяца', 'diagnose')}<p class="privacy-note">25 протоколов ASA · не медицинская диагностика и не отбор.</p></div>`;
}
function academyRoutineBlock(today) {
  const a = ensureAcademy();
  const cards = academyDayOrder.map(day => {
    const id = a.plan.days[day];
    const card = academyCard(id);
    const meta = academyDayMeta[day];
    const done = academyTaskDone(day);
    const current = day === today;
    return `<button class="task-row academy-day-row ${done ? 'is-done' : ''} ${current ? 'is-current' : ''}" data-action="academy-open" data-value="${id || ''}" ${id ? '' : 'disabled'}>
      ${icon(done ? 'check' : meta.icon, 20)}
      <span><b>${meta.label}</b><small>${meta.focus}${card ? ' · ' + card.title : ' · материал подбирается'}${current ? ' · сегодня' : ''}</small></span>
      ${icon(done ? 'check' : 'chevron', 16)}
    </button>`;
  }).join('');
  return `<div class="card"><div class="row spread"><div class="eyebrow">РУТИНА НЕДЕЛИ</div>${pill(a.problem.zone, 'blue')}</div><h3 style="margin:12px 0 8px">Пн · Ср · Пт</h3><p class="subtitle">Задания по твоей проблеме месяца. Можно открыть любой материал недели.</p><div class="week-tasks academy-week-tasks">${cards}</div>${actionBtn('Смотреть все материалы недели', 'academy-week', 'secondary wide')}</div>`;
}
function academyDiagnoseView() {
  const a = ensureAcademy();
  if (a.problem && a.problem.month === a.month) {
    return page(`${title('Проблема месяца', a.problem.label)}<div class="card"><p class="subtitle">Зона: <b>${esc(a.problem.zone)}</b><br>Тест: <b>${esc(a.problem.testName)}</b><br>Зафиксировано: ${esc(new Date(a.problem.recordedAt).toLocaleDateString('ru-RU'))}</p>${actionBtn('Собрать неделю заново', 'academy-rebuild', 'secondary wide')}${actionBtn('Сбросить и пройти другой тест', 'academy-reset-problem', 'link-inline')}</div>${goBtn('К сегодня', '4', 'secondary wide')}`);
  }
  return page(`${title('Диагностика месяца', 'Один тест → одна проблема → материалы на Пн / Ср / Пт.')}<div class="banner">${icon('info', 17)} Игроку назначается один наиболее информативный тест. Остальные 24 остаются в резерве.</div>
    <label class="form-label" for="academy-profile">Профиль для подбора</label>
    <select class="field" id="academy-profile">${academyProfileOptions.map(p => `<option value="${esc(p)}" ${p === a.profile ? 'selected' : ''}>${esc(p)}</option>`).join('')}</select>
    <div class="academy-zone-grid">${academyDiagnostics.zones.map(zone => `<div class="card"><div class="eyebrow">${esc(academyDayMeta[zone.day]?.label || '')}</div><h3>${esc(zone.zone)}</h3><p class="subtitle">${esc(zone.problemFocus)}</p>${zone.tests.map(test => `<button class="task-row" data-action="academy-test" data-value="${esc(test.id)}">${icon('target', 18)}<span>${esc(test.name)}<small>${esc(test.assesses).slice(0, 110)}…</small></span>${icon('chevron', 16)}</button>`).join('')}</div>`).join('')}</div>`);
}
function academyTestView(testId) {
  const test = academyDiagnostics.zones.flatMap(z => z.tests.map(t => ({ ...t, zone: z.zone, day: z.day, problemFocus: z.problemFocus }))).find(t => t.id === testId);
  if (!test) return academyDiagnoseView();
  return page(`${title(test.name, test.zone + ' · ' + test.problemFocus)}
    <div class="card"><p class="subtitle"><b>Что оценивает.</b> ${esc(test.assesses)}</p><p class="subtitle"><b>Оборудование.</b> ${esc(test.equipment)}</p>
    <div class="eyebrow">ПОРЯДОК</div><ol class="academy-steps">${test.steps.map(step => `<li>${esc(step)}</li>`).join('')}</ol></div>
    <div class="card"><div class="eyebrow">ФИКСАЦИЯ</div>${test.fields.map((field, i) => `<label class="form-label" for="diag-f-${i}">${esc(field.label)}</label><input class="field diag-field" id="diag-f-${i}" data-key="${esc(field.key)}" maxlength="80">`).join('')}
    <label class="form-label" for="diag-problem">Проблема месяца одной фразой</label>
    <input class="field" id="diag-problem" maxlength="120" placeholder="Например: слабый первый шаг / потеря фокуса после ошибки">
    <label class="form-label" for="diag-note">Наблюдение <span class="muted">· необязательно</span></label>
    <textarea id="diag-note" maxlength="1000" placeholder="Что заметил на тесте…"></textarea>
    <p id="form-error" class="error-text"></p>
    ${actionBtn('Зафиксировать проблему месяца', 'academy-save-test', '', test.id)}
    <p class="privacy-note">${esc(test.limits || 'Не проводить при боли или болезни. Сравнивать только личную динамику.')}</p></div>`);
}
function academyWeekView() {
  const a = ensureAcademy();
  if (!a.problem) return academyDiagnoseView();
  const blocks = academyDayOrder.map(day => {
    const card = academyCard(a.plan.days[day]);
    const meta = academyDayMeta[day];
    return `<div class="card"><div class="row spread"><div><div class="eyebrow">${meta.label}</div><h3>${meta.focus}</h3></div>${pill(academyTaskDone(day) ? 'Сделано' : 'В работе', academyTaskDone(day) ? 'green' : 'blue')}</div>${card ? academyCardButton(card) : '<p class="subtitle">Нет подходящей карточки для профиля.</p>'}</div>`;
  }).join('');
  const related = (a.plan.related || []).map(academyCard).filter(Boolean);
  return page(`${title('Материалы недели', a.problem.label)}<div class="banner">Проблема месяца: <b>${esc(a.problem.label)}</b> · зона ${esc(a.problem.zone)}</div>${blocks}
    ${related.length ? `<h2 style="margin:28px 0 12px">Ещё по этой проблеме</h2><div class="academy-catalog-grid">${related.map(card => academyCardButton(card)).join('')}</div>` : ''}
    ${goBtn('К сегодня', '4', 'secondary wide')}`);
}
function academyMaterialView(id) {
  const a = ensureAcademy();
  const card = academyCard(id);
  if (!card) return views.library();
  const day = card.day;
  const cover = ((card.id - 1) % 6);
  const canComplete = day && a.plan?.days?.[day] === card.id;
  return page(`<div class="sheet-cover academy-hero-cover" style="--cover:var(--cover-${cover})" aria-hidden="true"><span>${icon(card.format === 'видео' ? 'play' : 'book', 24)}</span></div>
    ${title(card.title, card.section + (card.duration ? ' · ' + card.duration : ''))}
    <div class="card"><p class="subtitle">${esc(card.summary || 'Материал академии ASA.')}</p>
      <div class="stat-line"><div><b>Формат</b><small>${esc(academyMediaBadge(card))}</small></div><span>${esc(card.level)} · ${esc(card.use || '—')}</span></div>
      <div class="stat-line"><div><b>Амплуа</b><small>${esc(card.position || 'все')}</small></div><span>${esc(card.sourceSection || card.catalogType || '')}</span></div>
      ${academyMediaEmbed(card)}
      ${canComplete ? (academyTaskDone(day) ? `<div class="banner">${icon('check', 17)} Задание дня выполнено</div>` : actionBtn('Отметить выполнение · +10 XP', 'academy-complete', '', day)) : ''}
      ${actionBtn(a.saved.includes(card.id) ? 'Убрать из сохранённых' : 'Сохранить материал', 'academy-save-card', 'secondary wide', String(card.id))}
      ${card.telegram ? `<a class="link-inline" href="${esc(card.telegram)}" target="_blank" rel="noopener">Открыть исходный пост в Telegram</a>` : ''}
    </div>${goBtn('К материалам', 'library', 'secondary wide')}`);
}
function academyLibrary(saved = false) {
  const a = ensureAcademy();
  const q = ($('#material-search')?.value || '').trim();
  const section = $('#academy-section')?.value || '';
  const day = $('#academy-day')?.value || '';
  const list = academyCatalog({ q, section: section || undefined, day: day || undefined, saved })
    .slice()
    .sort((x, y) => academyScoreCard(y, a.problem) - academyScoreCard(x, a.problem) || x.id - y.id);
  return `<section class="page library-page academy-library">${title(saved ? 'Сохранённое' : 'Материалы', saved ? 'То, к чему хочется вернуться.' : 'Каталог академии · ' + academyMaterials.counts.total + ' карточек.')}
    <label class="sr-only" for="material-search">Поиск</label>
    <input class="field" id="material-search" type="search" placeholder="Найти материал…" autocomplete="off" value="${esc(q)}">
    <div class="academy-filters">
      <select class="field" id="academy-section" data-action-change="academy-filter"><option value="">Все разделы</option>${['Тело', 'Физика', 'Хоккей', 'Видео / Игра', 'Голова', 'Экипировка by Bauer', 'Эфиры'].map(v => `<option value="${esc(v)}" ${section === v ? 'selected' : ''}>${esc(v)}</option>`).join('')}</select>
      <select class="field" id="academy-day" data-action-change="academy-filter"><option value="">Вся неделя</option>${academyDayOrder.map(d => `<option value="${d}" ${day === d ? 'selected' : ''}>${academyDayMeta[d].label}</option>`).join('')}</select>
    </div>
    <p class="library-note">${icon('info', 17)}<span>Подбор: профиль <b>${esc(a.profile)}</b>${a.problem ? ' · проблема месяца «' + esc(a.problem.label) + '»' : ''}. Файлы открываются внутри Club по маршруту недели и из каталога.</span></p>
    <div id="material-results" class="academy-catalog-grid">${list.length ? list.slice(0, 60).map(card => academyCardButton(card)).join('') + (list.length > 60 ? `<p class="subtitle">Показаны 60 из ${list.length}. Уточни поиск.</p>` : '') : `<div class="empty-state"><span class="empty-symbol">${icon(saved ? 'book' : 'search', 30)}</span><h3>${q ? 'Ничего не найдено' : saved ? 'Пока пусто' : 'Нет карточек для фильтра'}</h3><p>${saved ? 'Сохраняй материалы из каталога.' : 'Смени фильтр или профиль в диагностике.'}</p></div>`}</div>
  </section>`;
}
function academyLocker() {
  return page(`<div class="empty-state"><span class="empty-symbol">${icon('chat', 32)}</span><div class="eyebrow">РАЗДЕВАЛКА</div>${title('Общий чат академии', 'Раздел уже в нижней навигации. Живая переписка и история из Telegram подключатся отдельным шагом — без привязки всего приложения к каналу.')}<p class="subtitle">В выгрузке уже есть архив «Раздевалка» (~31k сообщений). Для работы в Club нужны медиафайлы и правила модерации.</p>${goBtn('К сегодня', '4', 'secondary wide')}</div>`);
}

// Navigation: Сегодня | Материалы | Раздевалка | ASA Game
productTabs = [['4', 'sun', 'Сегодня'], ['library', 'layers', 'Материалы'], ['locker', 'chat', 'Раздевалка'], ['16', 'game', 'ASA Game']];
productActive = () => {
  if (['4', '4a', '5', 'welcome', 'diagnose', 'material-week', 'routine-morning', 'routine-evening'].includes(current)) return '4';
  if (['library', 'saved', 'material-card'].includes(current)) return 'library';
  if (current === 'locker' || current === '13') return 'locker';
  if (current === '16') return '16';
  return 'profile';
};

views['4'] = views['5'] = academyToday;
views.diagnose = () => {
  const id = s.academy?.openTest;
  return id ? academyTestView(id) : academyDiagnoseView();
};
views['material-week'] = academyWeekView;
views['material-card'] = () => academyMaterialView(s.academy?.openCard);
views.library = () => academyLibrary(false);
views.saved = () => academyLibrary(true);
views.locker = academyLocker;
views['13'] = academyLocker;
views.welcome = () => `<section class="page welcome-page"><div class="welcome-hero"><div><div class="eyebrow">ATLANT STRENGTH ACADEMY</div><h1>Твой следующий<br>уровень игры.</h1><p>Диагностика раз в месяц. Задания в Пн, Ср и Пт. Материалы академии — в одном Club.</p>${goBtn(ensureAcademy().problem ? 'Перейти к сегодня' : 'Начать с диагностики', ensureAcademy().problem ? '4' : 'diagnose')}</div></div><div class="welcome-features">${[['sun', 'Сегодня', 'Мониторинг, рутина и прогресс.'], ['layers', 'Материалы', 'Каталог академии по профилю и проблеме.'], ['chat', 'Раздевалка', 'Общий чат — следующий шаг подключения.']].map(([ic, h, t]) => `<div class="card">${icon(ic, 25)}<h3>${h}</h3><p>${t}</p></div>`).join('')}</div>${localNotice()}</section>`;

const academyAction = handleAction;
handleAction = async function (action, value, element) {
  const a = ensureAcademy();
  if (action === 'go' && value === 'diagnose') { a.openTest = null; persist(); }
  if (action === 'go' && value === '8') { navigate('4'); return; }
  if (action === 'academy-test') { a.openTest = value; persist(); navigate('diagnose'); return; }
  if (action === 'academy-open') {
    if (!value) return;
    a.openCard = Number(value); persist(); navigate('material-card'); return;
  }
  if (action === 'academy-week') { navigate('material-week'); return; }
  if (action === 'academy-rebuild') { academyRefreshPlan(); toast('Неделя собрана заново'); navigate('material-week'); return; }
  if (action === 'academy-reset-problem') { a.problem = null; a.plan = null; a.openTest = null; persist(); ensureAcademy(); navigate('diagnose'); return; }
  if (action === 'academy-save-card') {
    const id = Number(value);
    a.saved = a.saved.includes(id) ? a.saved.filter(x => x !== id) : [...a.saved, id];
    persist(); render(); toast('Сохранённые обновлены'); return;
  }
  if (action === 'academy-complete') {
    const day = value;
    if (!day || academyTaskDone(day)) return;
    a.done[a.plan.week + ':' + day] = true;
    if (!s.awards['streak:' + todayKey()]) {
      const yesterday = new Date(); yesterday.setDate(yesterday.getDate() - 1);
      s.streak = s.lastActiveDay === yesterday.toLocaleDateString('en-CA') ? s.streak + 1 : 1;
      s.lastActiveDay = todayKey(); s.awards['streak:' + todayKey()] = true;
    }
    award('academy:' + a.plan.week + ':' + day, 10);
    addEvent('Материал недели: ' + (academyDayMeta[day]?.label || day), 10);
    persist(); render(); toast('Задание отмечено · +10 XP'); return;
  }
  if (action === 'academy-save-test') {
    const profile = $('#academy-profile')?.value || a.profile;
    const label = $('#diag-problem')?.value.trim();
    if (!label) { $('#form-error').textContent = 'Сформулируй проблему месяца одной фразой.'; return; }
    const test = academyDiagnostics.zones.flatMap(z => z.tests.map(t => ({ ...t, zone: z.zone, problemFocus: z.problemFocus }))).find(t => t.id === value);
    if (!test) return;
    const fields = {};
    document.querySelectorAll('.diag-field').forEach(input => { if (input.value.trim()) fields[input.dataset.key] = input.value.trim(); });
    a.profile = academyProfileOptions.includes(profile) ? profile : a.profile;
    a.problem = {
      month: a.month,
      zone: test.zone,
      testId: test.id,
      testName: test.name,
      label,
      focus: test.problemFocus,
      fields,
      note: $('#diag-note')?.value.trim() || '',
      recordedAt: new Date().toISOString(),
    };
    a.openTest = null;
    a.plan = academyBuildWeekPlan();
    s.started = true;
    persist();
    toast('Проблема месяца зафиксирована');
    navigate('4');
    return;
  }
  await academyAction(action, value, element);
};

document.addEventListener('input', e => {
  if (e.target.id === 'material-search' && ['library', 'saved'].includes(current)) {
    const results = $('#material-results');
    if (!results) return;
    const html = academyLibrary(current === 'saved');
    const next = document.createElement('div'); next.innerHTML = html;
    const fresh = next.querySelector('#material-results');
    if (fresh) results.replaceWith(fresh);
  }
});
document.addEventListener('change', e => {
  if (e.target.id === 'academy-profile') {
    ensureAcademy().profile = e.target.value; persist();
  }
  if (e.target.dataset.actionChange === 'academy-filter' && ['library', 'saved'].includes(current)) render();
});

const academyRender = render;
render = function () {
  academyRender();
  const sub = document.querySelector('.academy-today .dashboard-heading .subtitle');
  if (sub) {
    sub.textContent = s.name === 'Игрок'
      ? 'Мониторинг, рутина и прогресс в одном месте.'
      : s.name.trim().split(/\s+/)[0] + ', держи ритм недели.';
  }
};

ensureAcademy();
if (current === '8' || current === '10') current = '4';
render();
