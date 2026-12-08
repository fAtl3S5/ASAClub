// ASA Lite morning monitoring + morning/evening routines, ported for Club (localStorage).
// Field set and default checklists match asa-performance Lite (DailyCheckinForm + routineTemplates).
const LITE_ROUTINES = ACADEMY_LITE_ROUTINES;
const LITE_URINE = [
  ['transparent', 'Прозрачный', '#f8fdff'],
  ['light_yellow', 'Светло-жёлтый', '#fff8a8'],
  ['pale_yellow', 'Бледно-жёлтый', '#ffe77a'],
  ['yellow', 'Жёлтый', '#ffd12f'],
  ['dark_yellow', 'Тёмно-жёлтый', '#e9ad16'],
  ['amber', 'Янтарный', '#d78914'],
  ['dark_amber', 'Тёмно-янтарный', '#aa6418'],
  ['brown', 'Коричневый', '#704326'],
];
const LITE_MUSCLES = ['Приводящие', 'Отводящие', 'Сгибатели бедра', 'Задняя поверхность бедра', 'Квадрицепсы', 'Низ спины', 'Верх спины', 'Пресс', 'Руки', 'Плечи', 'Икры'];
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
  s.lite ??= { checkins: {}, drafts: {}, routineDone: {}, height: null, heightOn: null, memoryOnly: false };
  s.lite.checkins ??= {};
  s.lite.drafts ??= {};
  s.lite.routineDone ??= {};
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
function liteRoutineItems(period) {
  return LITE_ROUTINES[period].items;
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
function liteScoreTone(value, key) {
  if (value == null || !Number.isFinite(value)) return 'muted';
  return key === 'pain' ? (value <= 2 ? 'good' : value < 4 ? 'warning' : 'danger')
    : value >= 4 ? 'good' : value >= 3 ? 'warning' : 'danger';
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
  const sore = [...document.querySelectorAll('.muscle-picker button.active')].map(b => b.dataset.value);
  const urine = document.querySelector('.urine-color-picker button.active')?.dataset.value || '';
  return {
    sleepBedtime: val('sleepBedtime'),
    sleepWakeTime: val('sleepWakeTime'),
    sleepHours: liteParseSleep(sleepH || '0', sleepM || '0'),
    sleepDurationHours: sleepH,
    sleepDurationMinutes: sleepM,
    deepSleepPercent: val('deepSleepPercent'),
    remSleepPercent: val('remSleepPercent'),
    napHours: (!napH && !napM) ? null : liteParseSleep(napH || '0', napM || '0'),
    napDurationHours: napH,
    napDurationMinutes: napM,
    napDeepSleepPercent: val('napDeepSleepPercent'),
    napRemSleepPercent: val('napRemSleepPercent'),
    napLightSleepPercent: val('napLightSleepPercent'),
    bodyWeightKg: val('bodyWeightKg'),
    steps: val('steps'),
    restingPulse: val('restingPulse'),
    hrvMs: val('hrvMs'),
    gameRating: val('gameRating'),
    gameRatingNote: val('gameRatingNote'),
    calculationScore: val('calculationScore'),
    stroopScore: val('stroopScore'),
    countingAloudScore: val('countingAloudScore'),
    memoryWords: val('memoryWords'),
    waterL: val('waterL'),
    thirst1to10: radio('thirst1to10'),
    proteinG: protein,
    fatG: fat,
    carbsG: carbs,
    calories: liteCalories(protein, fat, carbs),
    urineColor: urine,
    sleepQuality1to5: radio('sleepQuality1to5'),
    muscleSoreness1to5: radio('muscleSoreness1to5'),
    wellbeing1to5: radio('wellbeing1to5'),
    energy1to5: radio('energy1to5'),
    libido1to5: radio('libido1to5'),
    cognitive1to5: radio('cognitive1to5'),
    trainingMotivation1to5: radio('trainingMotivation1to5'),
    soreMuscles: sore,
    note: val('checkin-note'),
    heightCm: val('heightCm'),
    memoryOnly: !!liteEnsure().memoryOnly,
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
    ['proteinG', 'белки'], ['fatG', 'жиры'], ['carbsG', 'углеводы'], ['urineColor', 'цвет мочи'],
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
function liteScorePicker(name, value, toneKey, labels) {
  return `<div class="score-picker" role="radiogroup" aria-label="${esc(name)}">${[1, 2, 3, 4, 5].map(score => `<label data-tone="${liteScoreTone(score, toneKey)}"><input type="radio" name="${name}" value="${score}" ${Number(value) === score ? 'checked' : ''} required><span title="${esc(labels[score - 1])}">${score}</span></label>`).join('')}</div>`;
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
  return `<section class="lite-section"><header class="lite-section__head"><h3>${esc(titleText)}</h3>${why ? `<p>${esc(why)}</p>` : ''}</header>${body}</section>`;
}
function liteMonitorForm(data, editing = false) {
  const weekend = (() => {
    const shifted = new Date(Date.now() - 6 * 60 * 60 * 1000);
    const d = shifted.getDay();
    return d === 0 || d === 6;
  })();
  const memoryOnly = liteEnsure().memoryOnly || (weekend && data.memoryOnly !== false && !data.calculationScore);
  liteEnsure().memoryOnly = !!memoryOnly;
  const sleep = liteSleepParts(data.sleepHours);
  const nap = liteSleepParts(data.napHours);
  const calories = liteCalories(data.proteinG, data.fatG, data.carbsG);
  const saveLabel = data._saved || editing ? 'Сохранить изменения' : 'Сохранить мониторинг · +5 XP';
  return `<section class="page lite-monitor-page">
    ${litePathStrip('checkin')}
    <header class="lite-screen-head">
      <div class="eyebrow">ШАГ 1 ИЗ 3</div>
      <h1>Утренний мониторинг</h1>
      <p class="subtitle">Заполните сразу после подъёма — до еды и кофе. Черновик сохраняется сам; в конце нажмите синюю кнопку.</p>
      ${pill(editing || data._saved ? 'Правка' : '+5 XP', 'blue')}
    </header>
    <details class="lite-help"><summary>Как заполнять правильно</summary><p>Замеры делайте одинаково каждый день. Цифры сна — из трекера (WHOOP / Garmin / Oura). Если трекера нет — укажите только то, что знаете точно; HRV можно оставить пустым.</p></details>
    ${liteSection('Время в постели', 'Отбой и подъём — ориентир, фактический сон ниже.', `<div class="lite-grid two">
      ${liteField('Отход ко сну', `<input class="field" id="sleepBedtime" type="time" value="${esc(data.sleepBedtime || '')}" required>`)}
      ${liteField('Пробуждение', `<input class="field" id="sleepWakeTime" type="time" value="${esc(data.sleepWakeTime || '')}" required>`)}
    </div>`)}
    ${liteSection('Сон за ночь', 'Возьмите фактические часы из отчёта трекера, без ночных пробуждений.', `<div class="lite-grid two">
      ${liteField('Часы сна', `<input class="field" id="sleepDurationHours" inputmode="numeric" maxlength="2" value="${esc(data.sleepDurationHours || sleep.hours)}" required>`, 'Время сна из WHOOP или другого трекера.')}
      ${liteField('Минуты сна', `<input class="field" id="sleepDurationMinutes" inputmode="numeric" maxlength="2" value="${esc(data.sleepDurationMinutes || sleep.minutes)}" required>`)}
      ${liteField('Ночной DEEP, %', `<input class="field" id="deepSleepPercent" inputmode="decimal" placeholder="необяз." value="${esc(data.deepSleepPercent || '')}">`, 'Deep / SWS из отчёта. Нет данных — оставьте пустым.')}
      ${liteField('Ночной REM, %', `<input class="field" id="remSleepPercent" inputmode="decimal" placeholder="необяз." value="${esc(data.remSleepPercent || '')}">`, 'REM из отчёта. Нет данных — оставьте пустым.')}
    </div>
    <div class="lite-grid two" style="margin-top:12px">
      ${liteField('Дневной сон · часы', `<input class="field" id="napDurationHours" inputmode="numeric" maxlength="2" value="${esc(data.napDurationHours || nap.hours)}" placeholder="необяз.">`)}
      ${liteField('минуты', `<input class="field" id="napDurationMinutes" inputmode="numeric" maxlength="2" value="${esc(data.napDurationMinutes || nap.minutes)}" placeholder="необяз.">`)}
      ${liteField('NAP DEEP, %', `<input class="field" id="napDeepSleepPercent" inputmode="decimal" value="${esc(data.napDeepSleepPercent || '')}" placeholder="—">`)}
      ${liteField('NAP REM, %', `<input class="field" id="napRemSleepPercent" inputmode="decimal" value="${esc(data.napRemSleepPercent || '')}" placeholder="—">`)}
      ${liteField('NAP лёгкий, %', `<input class="field" id="napLightSleepPercent" inputmode="decimal" value="${esc(data.napLightSleepPercent || '')}" placeholder="—">`)}
    </div>`)}
    ${liteSection('Восстановление и нагрузка', 'RHR обязателен. HRV — только если есть трекер.', `<details class="lite-help"><summary>Где смотреть RHR и HRV</summary>
      <p><b>WHOOP:</b> Health Monitor / Recovery.</p>
      <p><b>GARMIN:</b> «Статус ВСР» — overnight average; RHR из пульса.</p>
      <p><b>OURA:</b> Readiness / Sleep — Average HRV и Lowest Heart Rate.</p>
      <p><b>ELITE HRV:</b> утренний тест 1–2 мин, rMSSD в мс.</p>
    </details>
    <div class="lite-grid two">
      ${liteField('Вес, кг', `<input class="field" id="bodyWeightKg" inputmode="decimal" value="${esc(data.bodyWeightKg || '')}" placeholder="необязательно">`, 'Нет весов — оставьте пустым. Не пишите «примерно».')}
      ${liteField('Шаги вчера', `<input class="field" id="steps" inputmode="numeric" value="${esc(data.steps || '')}" required>`)}
      ${liteField('RHR, уд/мин', `<input class="field" id="restingPulse" inputmode="numeric" value="${esc(data.restingPulse || '')}" required>`, 'Пульс покоя утром.')}
      ${liteField('HRV, мс', `<input class="field" id="hrvMs" inputmode="numeric" value="${esc(data.hrvMs || '')}" placeholder="если есть трекер">`, 'Нет трекера — оставьте пустым.')}
      ${liteField('Оценка игры, 1–10', `<input class="field" id="gameRating" inputmode="numeric" min="1" max="10" value="${esc(data.gameRating || '')}">`)}
      ${liteField('Комментарий к игре', `<input class="field" id="gameRatingNote" value="${esc(data.gameRatingNote || '')}">`)}
    </div>`)}
    ${liteSection('Тесты по книге', 'В будни — счёт и Струп. В выходные можно только память.', `<div class="row spread" style="margin-bottom:12px">${actionBtn(memoryOnly ? 'Вернуть счёт / Струп' : 'Сегодня только память', 'lite-memory-toggle', 'secondary')}</div>
      ${memoryOnly
        ? liteField('Память, слов', `<input class="field" id="memoryWords" inputmode="numeric" value="${esc(data.memoryWords || '')}">`) + `<input type="hidden" id="calculationScore" value="${esc(data.calculationScore || '')}"><input type="hidden" id="stroopScore" value="${esc(data.stroopScore || '')}"><input type="hidden" id="countingAloudScore" value="${esc(data.countingAloudScore || '')}">`
        : `<div class="lite-grid two">${liteField('Счёт', `<input class="field" id="calculationScore" value="${esc(data.calculationScore || '')}" placeholder="135 / 2:15">`)}${liteField('Струп', `<input class="field" id="stroopScore" value="${esc(data.stroopScore || '')}" placeholder="135 / 2:15">`)}${liteField('Счёт вслух', `<input class="field" id="countingAloudScore" inputmode="decimal" value="${esc(data.countingAloudScore || '')}">`)}</div><input type="hidden" id="memoryWords" value="${esc(data.memoryWords || '')}">`}`)}
    ${liteSection('Питание и вода вчера', 'Цифры за вчера. Ккал считаются сами.', `<div class="lite-grid two">
      ${liteField('Вода, л', `<input class="field" id="waterL" inputmode="decimal" value="${esc(data.waterL || '')}" required>`, 'Например 2,5.')}
      ${liteField('Белки, г', `<input class="field" id="proteinG" inputmode="decimal" value="${esc(data.proteinG || '')}" required>`)}
      ${liteField('Жиры, г', `<input class="field" id="fatG" inputmode="decimal" value="${esc(data.fatG || '')}" required>`)}
      ${liteField('Углеводы, г', `<input class="field" id="carbsG" inputmode="decimal" value="${esc(data.carbsG || '')}" required>`)}
      ${liteField('Ккал автоматически', `<input class="field" id="calories" value="${esc(calories || data.calories || '')}" readonly>`)}
    </div>`)}
    ${liteSection('Жажда утром, 1–10', '1 — нет жажды, 10 — очень сильная.', `<div class="score-picker score-picker--wide">${[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(n => `<label><input type="radio" name="thirst1to10" value="${n}" ${Number(data.thirst1to10) === n ? 'checked' : ''} required><span>${n}</span></label>`).join('')}</div>`)}
    ${liteSection('Цвет мочи утром', 'Нажмите ближайший цвет. Это ориентир гидратации, не диагноз.', `<div class="urine-color-picker">${LITE_URINE.map(([value, label, color]) => `<button type="button" class="${data.urineColor === value ? 'active' : ''}" data-action="lite-urine" data-value="${value}"><i style="background:${color}" aria-hidden="true"></i><span>${esc(label)}</span></button>`).join('')}</div>`)}
    ${liteSection('Самочувствие, 1–5', 'Нажмите цифру. Подсказка появляется при удержании.', LITE_SCORES.map(([name, label, labels, tone]) => `<div class="lite-score-row"><span>${esc(label)}</span>${liteScorePicker(name, data[name], tone, labels)}</div>`).join(''))}
    ${liteSection('Какие мышцы болят?', 'Если ничего не болит — ничего не выбирайте.', `<div class="muscle-picker">${LITE_MUSCLES.map(item => `<button type="button" class="${(data.soreMuscles || []).includes(item) ? 'active' : ''}" data-action="lite-muscle" data-value="${esc(item)}">${esc(item)}</button>`).join('')}</div>`)}
    ${liteSection('Комментарий', 'Необязательно — если нужно уточнить день.', liteField('Заметка', `<textarea class="field" id="checkin-note" rows="3" placeholder="Например: плохо спал из‑за перелёта">${esc(data.note || '')}</textarea>`))}
    <p id="form-error" class="error-text"></p>
    <div class="lite-sticky-cta">
      ${actionBtn(saveLabel, 'lite-checkin-save', 'primary wide lite-cta')}
      <p class="lite-cta-hint">После сохранения откроется шаг 2 — утренняя рутина.</p>
      ${goBtn('Вернуться к Сегодня', '4', 'link-inline')}
    </div>
    <p class="privacy-note">Данные пока только на этом устройстве.</p>
  </section>`;
}
function liteMonitorDone(data) {
  const morningNext = !liteRoutineComplete('morning');
  return `<section class="page lite-monitor-page">
    ${litePathStrip('checkin')}
    <div class="lite-complete">
      <div class="lite-complete__badge">${icon('check', 22)}</div>
      <div class="eyebrow">ШАГ 1 ГОТОВ · ${esc(liteTodayKey())}</div>
      <h1>Мониторинг сохранён</h1>
      <p class="subtitle">Цифры зафиксированы. Дальше отметьте утреннюю рутину — что уже сделали после подъёма.</p>
      <div class="metric-grid">
        <div class="metric"><span>Ночной сон</span><b>${esc(liteFormatSleep(data.sleepHours))}</b><small>${esc(data.sleepBedtime || '—')} → ${esc(data.sleepWakeTime || '—')}</small></div>
        <div class="metric"><span>Дневной сон</span><b>${esc(liteFormatSleep(data.napHours))}</b></div>
        <div class="metric"><span>DEEP</span><b>${data.deepSleepPercent ? esc(data.deepSleepPercent) + '%' : '—'}</b></div>
        <div class="metric"><span>REM</span><b>${data.remSleepPercent ? esc(data.remSleepPercent) + '%' : '—'}</b></div>
        <div class="metric"><span>RHR</span><b>${esc(data.restingPulse || '—')}</b></div>
        <div class="metric"><span>HRV</span><b>${esc(data.hrvMs || '—')}</b></div>
      </div>
      ${morningNext
        ? goBtn('Дальше: утренняя рутина', 'routine-morning', 'primary wide lite-cta')
        : goBtn('К плану на день', '4', 'primary wide lite-cta')}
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
  const pack = LITE_ROUTINES[period];
  const day = liteTodayKey();
  const done = liteRoutineDoneMap(period, day);
  const completed = pack.items.filter(item => done[item.id]).length;
  const allDone = completed === pack.items.length;
  const pathActive = period === 'morning' ? 'morning' : 'evening';
  const stepNo = period === 'morning' ? 2 : 3;
  let lastSection = '';
  const steps = pack.items.map((item, index) => {
    const section = item.section && item.section !== lastSection ? `<h4 class="routine-step-group">${esc(item.section)}</h4>` : '';
    if (item.section) lastSection = item.section;
    const isDone = !!done[item.id];
    return `${section}<div class="routine-step ${isDone ? 'is-done' : ''}">
      <button type="button" class="routine-step__check ${isDone ? 'is-on' : ''}" data-action="lite-routine-toggle" data-period="${period}" data-value="${esc(item.id)}" aria-pressed="${isDone}" aria-label="${isDone ? 'Снять отметку' : 'Отметить выполненным'}: ${esc(item.title)}">${isDone ? icon('check', 18) : `<span>${index + 1}</span>`}</button>
      <div class="routine-step__copy">
        <strong>${esc(item.title)}</strong>
        ${item.timeLabel ? `<span class="routine-step__time">${esc(item.timeLabel)}</span>` : ''}
        ${item.comment ? `<p>${esc(item.comment)}</p>` : ''}
        ${item.opens ? goBtn('Открыть утренний мониторинг', item.opens, 'secondary routine-open') : ''}
      </div>
    </div>`;
  }).join('');
  const nextCta = allDone
    ? (period === 'morning'
      ? goBtn('Дальше: вечерняя рутина', 'routine-evening', 'primary wide lite-cta')
      : goBtn('Вернуться к Сегодня', '4', 'primary wide lite-cta'))
    : goBtn('К Сегодня', '4', 'secondary wide');
  return `<section class="page lite-routine-page">
    ${litePathStrip(pathActive)}
    <header class="lite-screen-head">
      <div class="eyebrow">ШАГ ${stepNo} ИЗ 3</div>
      <h1>${esc(pack.title)}</h1>
      <p class="subtitle">${esc(pack.window)} Нажимайте кружок слева, когда пункт реально выполнен.</p>
      <div class="lite-progress" role="status" aria-label="Прогресс рутины"><span class="lite-progress__track"><i style="width:${Math.round(completed / pack.items.length * 100)}%"></i></span><b>${completed}/${pack.items.length}</b></div>
    </header>
    <div class="segmented" role="tablist" aria-label="Часть дня">
      <button type="button" class="${period === 'morning' ? 'active' : ''}" data-action="go" data-value="routine-morning"><b>Утро</b><small>после подъёма</small></button>
      <button type="button" class="${period === 'evening' ? 'active' : ''}" data-action="go" data-value="routine-evening"><b>Вечер</b><small>перед сном</small></button>
    </div>
    <details class="routine-main-rule"><summary>Зачем эта рутина</summary><p>${esc(pack.rule)}</p></details>
    <div class="lite-checklist">
      <div class="lite-checklist__head"><strong>Чек-лист</strong><span>${liteMarksLabel(completed)}</span></div>
      <div class="routine-step-list">${steps}</div>
      <p class="privacy-note">Отмечайте только то, что сделали. Состав совпадает с ASA Lite.</p>
    </div>
    <div class="lite-sticky-cta">
      ${nextCta}
      ${allDone && period === 'morning' ? goBtn('К Сегодня', '4', 'link-inline') : ''}
    </div>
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
  if (action === 'lite-urine') {
    document.querySelectorAll('.urine-color-picker button').forEach(btn => btn.classList.toggle('active', btn.dataset.value === value));
    liteSaveDraft(); return;
  }
  if (action === 'lite-muscle') {
    element.classList.toggle('active');
    liteSaveDraft(); return;
  }
  if (action === 'lite-memory-toggle') {
    lite.memoryOnly = !lite.memoryOnly;
    liteSaveDraft(); persist(); render(); return;
  }
  if (action === 'lite-checkin-edit') {
    document.body.dataset.liteEditing = '1'; render(); return;
  }
  if (action === 'lite-checkin-save') {
    const payload = liteCollectForm();
    const error = liteValidate(payload);
    if (error) { const box = $('#form-error'); if (box) box.textContent = error; return; }
    lite.checkins[day] = { ...payload, savedAt: new Date().toISOString() };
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
