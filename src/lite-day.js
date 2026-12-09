// ASA Lite morning monitoring + morning/evening routines, ported for Club (localStorage).
const LITE_ROUTINES = ACADEMY_LITE_ROUTINES;
const LITE_SCORES = [
  ['sleepQuality1to5', 'Качество сна', ['Очень плохо', 'Плохо', 'Средне', 'Хорошо', 'Отлично'], 'sleep'],
  ['muscleSoreness1to5', 'Боль в мышцах', ['Нет боли', 'Слабая боль', 'Умеренная боль', 'Сильная боль', 'Очень сильная боль'], 'pain'],
  ['wellbeing1to5', 'Общее самочувствие', ['Очень плохое', 'Плохое', 'Среднее', 'Хорошее', 'Отличное'], 'wellbeing'],
  ['energy1to5', 'Энергия', ['Очень низкая', 'Низкая', 'Средняя', 'Высокая', 'Очень высокая'], 'energy'],
  ['libido1to5', 'Либидо', ['Очень низкое', 'Низкое', 'Среднее', 'Высокое', 'Очень высокое'], 'libido'],
  ['cognitive1to5', 'Когнитивные функции', ['Очень трудно сосредоточиться', 'Трудно сосредоточиться', 'Средняя ясность', 'Хорошая ясность', 'Отличная ясность'], 'cognitive'],
  ['trainingMotivation1to5', 'Мотивация к тренировкам', ['Нет мотивации', 'Низкая', 'Средняя', 'Высокая', 'Очень высокая'], 'motivation'],
];
Object.assign(extraNames, {
  '4a': 'Утренний мониторинг',
  'routine-morning': 'Утренняя рутина',
  'routine-evening': 'Вечерняя рутина',
  routines: 'Рутина',
});

function liteEnsure() {
  s.lite ??= { checkins: {}, drafts: {}, routineDone: {}, customRoutines: {}, height: null, heightOn: null, memoryOnly: false, routineEditing: false };
  s.lite.checkins ??= {};
  s.lite.drafts ??= {};
  s.lite.routineDone ??= {};
  s.lite.customRoutines ??= {};
  return s.lite;
}
function liteTodayKey() {
  // Same idea as Lite: day rolls at 06:00 local.
  const shifted = new Date(Date.now() - 6 * 60 * 60 * 1000);
  return shifted.getFullYear() + '-' + String(shifted.getMonth() + 1).padStart(2, '0') + '-' + String(shifted.getDate()).padStart(2, '0');
}
function liteCheckinDone(day = liteTodayKey()) {
  return !!liteEnsure().checkins[day];
}
function liteCloneItems(items) {
  return (items || []).map(item => ({
    id: item.id,
    title: item.title,
    timeLabel: item.timeLabel || '',
    comment: item.comment || '',
    section: item.section || '',
  }));
}
function liteRoutinePack(period) {
  const base = LITE_ROUTINES[period] || { title: period, window: '', rule: '', items: [] };
  const custom = liteEnsure().customRoutines?.[period];
  return { ...base, items: custom ? liteCloneItems(custom) : liteCloneItems(base.items) };
}
function liteRoutineItems(period) {
  return liteRoutinePack(period).items;
}
function liteEnsureCustomRoutine(period) {
  const lite = liteEnsure();
  lite.customRoutines ??= {};
  if (!Array.isArray(lite.customRoutines[period])) {
    lite.customRoutines[period] = liteCloneItems(LITE_ROUTINES[period]?.items || []);
  }
  return lite.customRoutines[period];
}
function liteRoutineNewId(period) {
  return period[0] + '-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
}
function liteRoutineDoneMap(period, day = liteTodayKey()) {
  const bag = liteEnsure().routineDone[day] || {};
  return bag[period] || {};
}
function liteRoutineComplete(period, day = liteTodayKey()) {
  const items = liteRoutineItems(period);
  const done = liteRoutineDoneMap(period, day);
  return items.length > 0 && items.every(item => done[item.id]);
}
function liteRtIco(period, size = 22) {
  if (typeof v4Icon !== 'function') return '';
  return typeof v4Art === 'function' ? v4Art(period === 'morning' ? 'sun' : 'moon', 'v4-art is-rt') : v4Icon(period === 'morning' ? 'sun' : 'moon', size);
}
function liteRoutineItemSheet(period, item = null) {
  const it = item || { id: '', title: '', timeLabel: '', comment: '', section: '' };
  return `<div class="cv3-sheet lr-sheet">
    <div class="eyebrow">${item ? 'Правка шага' : 'Новый шаг'}</div>
    <h2>${period === 'morning' ? 'Утренняя рутина' : 'Вечерняя рутина'}</h2>
    <label class="form-label" for="lr-title">Название</label>
    <input class="field" id="lr-title" maxlength="80" value="${esc(it.title)}" placeholder="Например: Холодный душ">
    <label class="form-label" for="lr-time">Когда</label>
    <input class="field" id="lr-time" maxlength="60" value="${esc(it.timeLabel || '')}" placeholder="Например: сразу после подъёма">
    <label class="form-label" for="lr-section">Блок · необязательно</label>
    <input class="field" id="lr-section" maxlength="60" value="${esc(it.section || '')}" placeholder="Например: За час до сна">
    <label class="form-label" for="lr-comment">Как делать</label>
    <textarea class="field" id="lr-comment" rows="4" maxlength="500" placeholder="Коротко опиши действие">${esc(it.comment || '')}</textarea>
    <p id="lr-error" class="error-text"></p>
    ${actionBtn(item ? 'Сохранить шаг' : 'Добавить шаг', 'lite-routine-save-item', 'primary wide', period + ':' + (it.id || 'new'))}
    ${item ? actionBtn('Удалить шаг', 'lite-routine-delete', 'dismiss', period + ':' + it.id) : ''}
  </div>`;
}
function liteParseSleep(hours, minutes) {
  if (!/^\d{1,2}$/.test(hours || '') || !/^\d{1,2}$/.test(minutes || '')) return null;
  const total = Number(hours) * 60 + Number(minutes);
  if (Number(minutes) > 59 || total > 24 * 60) return null;
  return Math.round(total / 60 * 100) / 100;
}
function liteSleepParts(value) {
  const hours = value == null || value === '' ? NaN : Number(value);
  if (!Number.isFinite(hours) || hours < 0 || hours > 24) return { hours: '', minutes: '' };
  const total = Math.round(hours * 60);
  return { hours: String(Math.floor(total / 60)), minutes: String(total % 60).padStart(2, '0') };
}
function liteFormatSleep(value) {
  if (value == null || !Number.isFinite(Number(value))) return '—';
  const minutes = Math.round(Number(value) * 60);
  const h = Math.floor(minutes / 60), m = minutes % 60;
  return m ? `${h} ч ${m} мин` : `${h} ч`;
}
function liteMarksLabel(n) {
  const mod10 = n % 10, mod100 = n % 100;
  if (mod10 === 1 && mod100 !== 11) return `${n} отметка`;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 10 || mod100 >= 20)) return `${n} отметки`;
  return `${n} отметок`;
}
function liteCalories(p, f, c) {
  const a = [p, f, c].map(Number);
  if (a.some(n => !Number.isFinite(n))) return '';
  return Math.round(a[0] * 4 + a[2] * 4 + a[1] * 9);
}
function liteScoreInvert(key) {
  return key === 'pain' || key === 'thirst';
}
function liteScoreTone(value, key) {
  if (value == null || !Number.isFinite(value)) return 'muted';
  const n = Number(value);
  if (liteScoreInvert(key)) return n <= 2 ? 'good' : n < 4 ? 'warning' : 'danger';
  return n >= 4 ? 'good' : n >= 3 ? 'warning' : 'danger';
}
function liteScoreLevel(score, key, max = 5) {
  const n = Number(score);
  if (!Number.isFinite(n)) return 0;
  let goodness = liteScoreInvert(key) ? (max + 1 - n) : n;
  goodness = Math.max(1, Math.min(max, goodness));
  if (max <= 5) return goodness;
  return Math.max(1, Math.min(5, Math.ceil(goodness * 5 / max)));
}
function liteReadDraft() {
  const lite = liteEnsure(), day = liteTodayKey();
  if (lite.checkins[day]) return { ...lite.checkins[day], _saved: true };
  return { ...(lite.drafts[day] || {}), _saved: false };
}
function liteCollectForm() {
  const val = id => document.getElementById(id)?.value?.trim() ?? '';
  const radio = name => document.querySelector(`input[name="${name}"]:checked`)?.value || '';
  const sleepH = val('sleepDurationHours'), sleepM = val('sleepDurationMinutes');
  const napH = val('napDurationHours'), napM = val('napDurationMinutes');
  const protein = val('proteinG'), fat = val('fatG'), carbs = val('carbsG');
  return {
    sleepBedtime: val('sleepBedtime'),
    sleepWakeTime: val('sleepWakeTime'),
    sleepHours: liteParseSleep(sleepH || '0', sleepM || '0'),
    sleepDurationHours: sleepH,
    sleepDurationMinutes: sleepM,
    napHours: (!napH && !napM) ? null : liteParseSleep(napH || '0', napM || '0'),
    napDurationHours: napH,
    napDurationMinutes: napM,
    bodyWeightKg: val('bodyWeightKg'),
    steps: val('steps'),
    restingPulse: val('restingPulse'),
    waterL: val('waterL'),
    thirst1to10: radio('thirst1to10'),
    proteinG: protein,
    fatG: fat,
    carbsG: carbs,
    calories: liteCalories(protein, fat, carbs),
    sleepQuality1to5: radio('sleepQuality1to5'),
    muscleSoreness1to5: radio('muscleSoreness1to5'),
    wellbeing1to5: radio('wellbeing1to5'),
    energy1to5: radio('energy1to5'),
    libido1to5: radio('libido1to5'),
    cognitive1to5: radio('cognitive1to5'),
    trainingMotivation1to5: radio('trainingMotivation1to5'),
    note: document.getElementById('checkin-note') ? val('checkin-note') : (liteEnsure().checkins[liteTodayKey()]?.note || ''),
  };
}
function liteSaveDraft() {
  const lite = liteEnsure(), day = liteTodayKey();
  if (lite.checkins[day] && !document.body.dataset.liteEditing) return;
  lite.drafts[day] = { ...liteCollectForm(), savedAt: new Date().toISOString() };
  persist();
}
function liteValidate(payload) {
  if (payload.sleepHours == null) return 'Укажите фактический сон: часы от 0 до 24, минуты от 0 до 59.';
  const required = [
    ['sleepBedtime', 'отход ко сну'], ['sleepWakeTime', 'пробуждение'], ['sleepHours', 'сон'],
    ['restingPulse', 'RHR'], ['steps', 'шаги'], ['waterL', 'вода'], ['thirst1to10', 'оценка жажды'],
    ['proteinG', 'белки'], ['fatG', 'жиры'], ['carbsG', 'углеводы'],
    ['wellbeing1to5', 'общее самочувствие'], ['sleepQuality1to5', 'качество сна'],
    ['muscleSoreness1to5', 'боль в мышцах'], ['energy1to5', 'энергия'], ['libido1to5', 'либидо'],
    ['cognitive1to5', 'когнитивные функции'], ['trainingMotivation1to5', 'мотивация к тренировкам'],
  ];
  const missing = required.filter(([key]) => {
    const v = payload[key];
    return v == null || v === '' || (typeof v === 'number' && !Number.isFinite(v));
  }).map(([, label]) => label);
  if (missing.length) return 'Заполните обязательные поля: ' + missing.join(', ') + '.';
  const water = Number(String(payload.waterL).replace(',', '.'));
  if (!(water >= 0 && water <= 15)) return 'Укажите воду за вчера от 0 до 15 л.';
  return '';
}
function liteField(label, inputHtml, tip = '') {
  return `<label class="lite-field"><span class="lite-field__label">${esc(label)}${tip ? `<details class="lite-tip"><summary>?</summary><p>${esc(tip)}</p></details>` : ''}</span>${inputHtml}</label>`;
}
function liteScorePicker(name, value, toneKey, labels, max = 5) {
  const scores = Array.from({ length: max }, (_, i) => i + 1);
  return `<div class="score-picker ${max > 5 ? 'score-picker--wide' : ''}" role="radiogroup" aria-label="${esc(name)}">${scores.map(score => {
    const level = liteScoreLevel(score, toneKey, max);
    const title = labels?.[score - 1] || '';
    return `<label data-tone="${liteScoreTone(score, toneKey)}" data-level="${level}" data-max="${max}"><input type="radio" name="${name}" value="${score}" ${Number(value) === score ? 'checked' : ''} required><span title="${esc(title)}">${score}</span></label>`;
  }).join('')}</div>`;
}
function litePathStrip(active) {
  const checkinDone = liteCheckinDone();
  const morningDone = liteRoutineComplete('morning');
  const eveningDone = liteRoutineComplete('evening');
  const steps = [
    { id: 'checkin', n: 1, label: 'Мониторинг', done: checkinDone, go: '4a' },
    { id: 'morning', n: 2, label: 'Утро', done: morningDone, go: 'routine-morning' },
    { id: 'evening', n: 3, label: 'Вечер', done: eveningDone, go: 'routine-evening' },
  ];
  return `<nav class="lite-path" aria-label="Маршрут дня">${steps.map(step => {
    const state = step.done ? 'is-done' : step.id === active ? 'is-now' : 'is-wait';
    return `<button type="button" class="lite-path__step ${state}" data-action="go" data-value="${step.go}"><span>${step.done ? icon('check', 14) : step.n}</span><b>${step.label}</b></button>`;
  }).join('<i class="lite-path__line" aria-hidden="true"></i>')}</nav>`;
}
function liteSection(titleText, why, body) {
  return `<section class="lite-section"><h3 class="lite-section__title">${esc(titleText)}</h3>${why ? `<p class="lite-section__why">${esc(why)}</p>` : ''}${body}</section>`;
}
function liteMonitorForm(data, editing = false) {
  const sleep = liteSleepParts(data.sleepHours);
  const nap = liteSleepParts(data.napHours);
  const calories = liteCalories(data.proteinG, data.fatG, data.carbsG);
  const saveLabel = data._saved || editing ? 'Сохранить изменения' : 'Сохранить мониторинг · +5 XP';
  const input = (id, value, attrs = '') => `<input class="field" id="${id}" value="${esc(value || '')}" ${attrs}>`;
  const cell = (label, control) => `<label class="lm-cell"><span>${esc(label)}</span>${control}</label>`;
  const unit = (id, value, suffix, attrs = 'inputmode="numeric" maxlength="2"') => `<span class="lm-unit">${input(id, value, attrs)}<i>${suffix}</i></span>`;
  const duration = (label, hId, hVal, mId, mVal, req) => `<div class="lm-cell"><span>${esc(label)}</span><div class="lm-dur">${unit(hId, hVal, 'ч', `inputmode="numeric" maxlength="2" ${req ? 'required' : 'placeholder="0"'}`)}${unit(mId, mVal, 'мин', `inputmode="numeric" maxlength="2" ${req ? 'required' : 'placeholder="0"'}`)}</div></div>`;
  return `<section class="page lite-monitor-page lm-page">
    <header class="lite-screen-head">
      <div class="eyebrow">${editing || data._saved ? 'Правка · +5 XP' : '2 минуты · +5 XP'}</div>
      <h1>Мониторинг</h1>
      <p class="subtitle">Сразу после подъёма, до еды и кофе.</p>
    </header>
    ${liteSection('Сон', '', `<div class="lm-bed">
        ${cell('Отбой', input('sleepBedtime', data.sleepBedtime, 'type="time" required'))}
        <span class="lm-arrow" aria-hidden="true">→</span>
        ${cell('Подъём', input('sleepWakeTime', data.sleepWakeTime, 'type="time" required'))}
      </div>
      <div class="lm-row two">
        ${duration('Ночной сон', 'sleepDurationHours', data.sleepDurationHours || sleep.hours, 'sleepDurationMinutes', data.sleepDurationMinutes || sleep.minutes, true)}
        ${duration('Дневной сон', 'napDurationHours', data.napDurationHours || nap.hours, 'napDurationMinutes', data.napDurationMinutes || nap.minutes, false)}
      </div>`)}
    ${liteSection('Пульс и шаги', '', `<div class="lm-row three">
        ${cell('Пульс покоя', unit('restingPulse', data.restingPulse, 'уд', 'inputmode="numeric" maxlength="3" required'))}
        ${cell('Шаги вчера', input('steps', data.steps, 'inputmode="numeric" required'))}
        ${cell('Вес', unit('bodyWeightKg', data.bodyWeightKg, 'кг', 'inputmode="decimal" placeholder="—"'))}
      </div>`)}
    ${liteSection('Питание вчера', '', `<div class="lm-row two">
        ${cell('Вода', unit('waterL', data.waterL, 'л', 'inputmode="decimal" placeholder="2,5" required'))}
        <div class="lm-cell lm-kcal"><span>Калории</span><b id="lm-kcal">${calories ? esc(calories) + ' ккал' : '—'}</b><input type="hidden" id="calories" value="${esc(calories || data.calories || '')}"></div>
      </div>
      <div class="lm-row three">
        ${cell('Белки', unit('proteinG', data.proteinG, 'г', 'inputmode="decimal" required'))}
        ${cell('Жиры', unit('fatG', data.fatG, 'г', 'inputmode="decimal" required'))}
        ${cell('Углеводы', unit('carbsG', data.carbsG, 'г', 'inputmode="decimal" required'))}
      </div>`)}
    ${liteSection('Жажда, 1–10', '', liteScorePicker('thirst1to10', data.thirst1to10, 'thirst', ['Почти нет', 'Слабая', 'Слабая', 'Умеренная', 'Умеренная', 'Сильная', 'Сильная', 'Очень сильная', 'Очень сильная', 'Критичная'], 10))}
    ${liteSection('Самочувствие, 1–5', '', LITE_SCORES.map(([name, label, labels, tone]) => `<div class="lite-score-row"><span>${esc(label)}</span>${liteScorePicker(name, data[name], tone, labels)}</div>`).join(''))}
    <p id="form-error" class="error-text"></p>
    <div class="lite-sticky-cta">
      ${actionBtn(saveLabel, 'lite-checkin-save', 'primary wide lite-cta')}
      ${goBtn('К Сегодня', '4', 'link-inline')}
    </div>
  </section>`;
}
function liteMonitorDone(data) {
  const morningNext = !liteRoutineComplete('morning');
  return `<section class="page lite-monitor-page">
    <div class="lite-complete">
      <div class="lite-complete__badge">${icon('check', 22)}</div>
      <div class="eyebrow">${esc(liteTodayKey())}</div>
      <h1>Сохранено</h1>
      <div class="metric-grid">
        <div class="metric"><span>Ночной сон</span><b>${esc(liteFormatSleep(data.sleepHours))}</b><small>${esc(data.sleepBedtime || '—')} → ${esc(data.sleepWakeTime || '—')}</small></div>
        <div class="metric"><span>Дневной сон</span><b>${esc(liteFormatSleep(data.napHours))}</b></div>
        <div class="metric"><span>Пульс покоя</span><b>${esc(data.restingPulse || '—')}</b></div>
        <div class="metric"><span>Вода</span><b>${data.waterL ? esc(data.waterL) + ' л' : '—'}</b></div>
      </div>
      ${goBtn(morningNext ? 'К утренней рутине' : 'К Сегодня', morningNext ? 'routine-morning' : '4', 'primary wide lite-cta')}
      ${actionBtn('Изменить ответы', 'lite-checkin-edit', 'secondary wide')}
      ${goBtn('К Сегодня', '4', 'link-inline')}
    </div>
  </section>`;
}
function liteMonitorView() {
  const lite = liteEnsure(), day = liteTodayKey(), saved = lite.checkins[day];
  if (saved && !document.body.dataset.liteEditing) return liteMonitorDone(saved);
  return liteMonitorForm(liteReadDraft(), !!document.body.dataset.liteEditing);
}
function liteRoutineView(period) {
  const pack = liteRoutinePack(period);
  const day = liteTodayKey();
  const done = liteRoutineDoneMap(period, day);
  const editing = !!liteEnsure().routineEditing;
  const completed = pack.items.filter(item => done[item.id]).length;
  let lastSection = '';
  const steps = pack.items.map((item, index) => {
    const section = item.section && item.section !== lastSection ? `<h4 class="routine-step-group">${esc(item.section)}</h4>` : '';
    if (item.section) lastSection = item.section;
    const isDone = !!done[item.id];
    if (editing) {
      return `${section}<div class="routine-row is-edit">
        <span class="routine-row__check">${index + 1}</span>
        <span class="routine-row__copy"><b>${esc(item.title)}</b>${item.timeLabel ? `<small>${esc(item.timeLabel)}</small>` : ''}${item.comment ? `<em>${esc(item.comment)}</em>` : ''}</span>
        <span class="lr-edit-actions">
          <button type="button" class="lr-icon-btn is-up" data-action="lite-routine-move" data-value="${period}:${item.id}:up" aria-label="Выше">${icon('chevron', 16)}</button>
          <button type="button" class="lr-icon-btn is-down" data-action="lite-routine-move" data-value="${period}:${item.id}:down" aria-label="Ниже">${icon('chevron', 16)}</button>
          <button type="button" class="lr-icon-btn" data-action="lite-routine-open" data-value="${period}:${item.id}" aria-label="Изменить">${icon('edit', 16)}</button>
        </span>
      </div>`;
    }
    return `${section}<button type="button" class="routine-row ${isDone ? 'is-done' : ''}" data-action="lite-routine-toggle" data-period="${period}" data-value="${esc(item.id)}" aria-pressed="${isDone}">
      <span class="routine-row__check">${isDone ? icon('check', 16) : index + 1}</span>
      <span class="routine-row__copy"><b>${esc(item.title)}</b>${item.timeLabel ? `<small>${esc(item.timeLabel)}</small>` : ''}${item.comment ? `<em>${esc(item.comment)}</em>` : ''}</span>
    </button>`;
  }).join('') || `<div class="lr-empty"><b>Пока пусто</b><p>Добавь свои шаги — утро и вечер под себя.</p></div>`;
  const win = String(pack.window || '');
  const winTime = (win.match(/(\d{1,2}:\d{2}\s*[–—-]\s*\d{1,2}:\d{2})/) || [])[1] || (period === 'morning' ? '06:00–10:00' : '18:00–23:00');
  return `<section class="page lite-routine-page">
    <header class="lite-screen-head lite-rt-head">
      <div class="lite-rt-head__ico ${period === 'morning' ? 'is-am' : 'is-pm'}">${liteRtIco(period, 30)}</div>
      <div class="lite-rt-head__txt">
        <h1>${period === 'morning' ? 'Утро' : 'Вечер'}</h1>
        <div class="lite-rt-head__meta">
          <span>${completed} из ${pack.items.length || 0}</span>
          <span>${esc(winTime)}</span>
        </div>
      </div>
    </header>
    <div class="cv3-seg lite-rt-seg" role="tablist" aria-label="Часть дня">
      <button type="button" class="lite-rt-tab ${period === 'morning' ? 'is-on' : ''}" data-action="go" data-value="routine-morning"><span class="lite-rt-tab__ico is-am">${liteRtIco('morning', 18)}</span><b>Утро</b></button>
      <button type="button" class="lite-rt-tab ${period === 'evening' ? 'is-on' : ''}" data-action="go" data-value="routine-evening"><span class="lite-rt-tab__ico is-pm">${liteRtIco('evening', 18)}</span><b>Вечер</b></button>
    </div>
    <div class="lr-toolbar">
      <button type="button" class="lr-tool ${editing ? 'is-on' : ''}" data-action="lite-routine-edit-toggle">${editing ? 'Готово' : 'Изменить рутину'}</button>
      ${editing ? `<button type="button" class="lr-tool is-ghost" data-action="lite-routine-reset" data-value="${period}">Сбросить шаблон</button>` : ''}
    </div>
    <div class="routine-list">${steps}</div>
    ${editing ? `<button type="button" class="lr-add" data-action="lite-routine-open" data-value="${period}:new"><span>+</span><b>Добавить шаг</b><small>Название, время и как делать</small></button>` : ''}
    <div class="lite-sticky-cta">${goBtn('К Сегодня', '4', 'secondary wide')}</div>
  </section>`;
}
function litePlanBlock() {
  const checkinDone = liteCheckinDone();
  const morningDone = liteRoutineComplete('morning');
  const eveningDone = liteRoutineComplete('evening');
  const morningCount = Object.keys(liteRoutineDoneMap('morning')).length;
  const eveningCount = Object.keys(liteRoutineDoneMap('evening')).length;
  const morningTotal = liteRoutineItems('morning').length;
  const eveningTotal = liteRoutineItems('evening').length;
  const next = !checkinDone
    ? { go: '4a', label: 'Начать утренний мониторинг', why: 'Шаг 1 · сон, пульс и самочувствие. Займёт несколько минут.' }
    : !morningDone
      ? { go: 'routine-morning', label: 'Отметить утреннюю рутину', why: 'Шаг 2 · отметьте, что уже сделали после подъёма.' }
      : !eveningDone
        ? { go: 'routine-evening', label: 'Отметить вечернюю рутину', why: 'Шаг 3 · спокойный протокол перед сном.' }
        : null;
  const row = (n, title, meta, go, state, cta) => `<button type="button" class="lt-step ${state}" data-action="go" data-value="${go}">
      <span class="lt-step__num">${state.includes('is-done') ? icon('check', 16) : n}</span>
      <span class="lt-step__body"><strong>${title}</strong><small>${meta}</small></span>
      <span class="lt-step__cta">${cta}</span>
    </button>`;
  return `<div class="card lite-plan">
    <div class="lite-plan__head">
      <div class="eyebrow">ПЛАН НА ДЕНЬ</div>
      <h3>Три шага каждое утро и вечер</h3>
      <p>Сначала цифры готовности, потом чек-листы рутины. Нажимайте синюю кнопку — это следующий нужный шаг.</p>
    </div>
    ${next ? `<div class="lite-plan__next"><span class="lite-plan__next-label">Сейчас</span><strong>${esc(next.why)}</strong>${goBtn(next.label, next.go, 'primary wide lite-cta')}</div>` : `<div class="lite-plan__done"><span>${icon('check', 18)}</span><div><strong>День закрыт</strong><p>Мониторинг и обе рутины отмечены.</p></div></div>`}
    <div class="lite-plan__list" aria-label="Шаги дня">
      ${row(1, 'Утренний мониторинг', checkinDone ? 'Готово · можно открыть и поправить' : 'Сон, RHR, вода, самочувствие', '4a', checkinDone ? 'is-done' : 'is-now', checkinDone ? 'Открыть' : 'Заполнить')}
      ${row(2, 'Утренняя рутина', morningDone ? 'Все пункты отмечены' : `${morningCount}/${morningTotal} отмечено · после подъёма`, 'routine-morning', morningDone ? 'is-done' : checkinDone ? 'is-now' : 'is-wait', morningDone ? 'Готово' : 'Отметить')}
      ${row(3, 'Вечерняя рутина', eveningDone ? 'Все пункты отмечены' : `${eveningCount}/${eveningTotal} отмечено · перед сном`, 'routine-evening', eveningDone ? 'is-done' : morningDone ? 'is-now' : 'is-wait', eveningDone ? 'Готово' : 'Отметить')}
    </div>
  </div>`;
}

views['4a'] = liteMonitorView;
views['routine-morning'] = () => liteRoutineView('morning');
views['routine-evening'] = () => liteRoutineView('evening');

const liteAction = handleAction;
handleAction = async function (action, value, element) {
  const lite = liteEnsure(), day = liteTodayKey();
  if (action === 'lite-routine-edit-toggle') {
    lite.routineEditing = !lite.routineEditing; persist(); render(); return;
  }
  if (action === 'lite-routine-open') {
    const [period, id] = String(value).split(':');
    const item = id === 'new' ? null : liteRoutineItems(period).find(x => x.id === id) || null;
    modal(liteRoutineItemSheet(period, item), 'routine');
    return;
  }
  if (action === 'lite-routine-save-item') {
    const [period, id] = String(value).split(':');
    const title = ($('#lr-title')?.value || '').trim();
    const timeLabel = ($('#lr-time')?.value || '').trim();
    const section = ($('#lr-section')?.value || '').trim();
    const comment = ($('#lr-comment')?.value || '').trim();
    if (!title) { if ($('#lr-error')) $('#lr-error').textContent = 'Укажи название шага.'; return; }
    const list = liteEnsureCustomRoutine(period);
    if (id === 'new') list.push({ id: liteRoutineNewId(period), title, timeLabel, section, comment });
    else {
      const item = list.find(x => x.id === id);
      if (!item) { toast('Шаг не найден'); return; }
      Object.assign(item, { title, timeLabel, section, comment });
    }
    lite.routineEditing = true; persist(); closeModal(); render(); toast('Рутина обновлена'); return;
  }
  if (action === 'lite-routine-delete') {
    const [period, id] = String(value).split(':');
    const list = liteEnsureCustomRoutine(period);
    const at = list.findIndex(x => x.id === id);
    if (at < 0) return;
    list.splice(at, 1);
    lite.routineEditing = true; persist(); closeModal(); render(); toast('Шаг удалён'); return;
  }
  if (action === 'lite-routine-move') {
    const [period, id, dir] = String(value).split(':');
    const list = liteEnsureCustomRoutine(period);
    const at = list.findIndex(x => x.id === id);
    if (at < 0) return;
    const to = dir === 'up' ? at - 1 : at + 1;
    if (to < 0 || to >= list.length) return;
    const [row] = list.splice(at, 1); list.splice(to, 0, row);
    persist(); render(); return;
  }
  if (action === 'lite-routine-reset') {
    const period = value;
    lite.customRoutines ??= {};
    delete lite.customRoutines[period];
    lite.routineEditing = true; persist(); render(); toast('Вернули шаблон ASA'); return;
  }
  if (action === 'lite-checkin-edit') {
    document.body.dataset.liteEditing = '1'; render(); return;
  }
  if (action === 'lite-checkin-save') {
    const payload = liteCollectForm();
    const error = liteValidate(payload);
    if (error) { const box = $('#form-error'); if (box) box.textContent = error; return; }
    lite.checkins[day] = { ...(lite.checkins[day] || {}), ...payload, savedAt: new Date().toISOString() };
    delete lite.drafts[day];
    delete document.body.dataset.liteEditing;
    // Keep legacy morningHistory so older progress screens still see a mark.
    s.morningHistory ??= {};
    s.morningHistory[day] = {
      sleep: payload.sleepHours,
      energy: payload.energy1to5,
      mood: payload.wellbeing1to5,
      body: Number(payload.muscleSoreness1to5) <= 2 ? 'Свежее' : Number(payload.muscleSoreness1to5) === 3 ? 'Забито' : 'Болит',
      food: 'Да',
      lite: true,
    };
    award('morning:' + day, 5);
    persist();
    toast('Утренний мониторинг сохранён');
    render();
    if (typeof accessSyncCheckinToGame === 'function') {
      accessSyncCheckinToGame().then(result => {
        if (result?.ok) toast(`ASA Game: +${result.xp || 0} XP за чек-ин`);
        else if (result?.reason === 'no_profile') toast('Создайте профиль ASA Game, чтобы получить XP в игре');
        if (current === '4' || current === '4a') render();
      });
    }
    return;
  }
  if (action === 'lite-routine-toggle') {
    const period = element.dataset.period;
    lite.routineDone[day] ??= {};
    lite.routineDone[day][period] ??= {};
    const map = lite.routineDone[day][period];
    map[value] = !map[value];
    if (!map[value]) delete map[value];
    const justFinished = liteRoutineComplete(period, day);
    if (justFinished) {
      award('routine:' + period + ':' + day, period === 'morning' ? 8 : 10);
      if (typeof accessQueueReward === 'function') accessQueueReward('routine', 'routine:' + period + ':' + day, { period });
      if (typeof accessPushProgressToGame === 'function') accessPushProgressToGame();
      toast(period === 'morning' ? 'Утро закрыто · открой ASA Game за бонус дня' : 'Вечер закрыт · серия Club кормит ASA Game');
    }
    persist();
    render();
    return;
  }
  await liteAction(action, value, element);
};

document.addEventListener('input', e => {
  if (!['4a'].includes(current)) return;
  if (e.target.closest?.('.lite-monitor-page')) {
    if (e.target.id === 'proteinG' || e.target.id === 'fatG' || e.target.id === 'carbsG') {
      const cal = liteCalories($('#proteinG')?.value, $('#fatG')?.value, $('#carbsG')?.value);
      if ($('#calories')) $('#calories').value = cal;
      if ($('#lm-kcal')) $('#lm-kcal').textContent = cal ? cal + ' ккал' : '—';
    }
    liteSaveDraft();
  }
});
document.addEventListener('change', e => {
  if (current === '4a' && e.target.closest?.('.lite-monitor-page')) liteSaveDraft();
});

// Hook Today: replace short monitor card with Lite plan block after academy render.
const liteDayRender = render;
render = function () {
  liteDayRender();
  if (current !== '4' && current !== '5') return;
  const monitor = document.querySelector('.academy-monitor');
  if (!monitor) return;
  monitor.outerHTML = litePlanBlock();
};
render();
