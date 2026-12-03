// Product-only presentation and accessibility. The original preview stays unchanged.
function displayDay(value) {
  const date = new Date(value.length === 10 ? value + 'T12:00:00' : value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString('ru-RU', {day:'numeric', month:'long'});
}
function routeWeekCard(w, ready = false) {
  const done = doneCount(w), locked = ready ? w > 1 : w > 1 && doneCount(w - 1) < 3;
  const expanded = !ready && w === expandedWeek && !locked;
  const selected = !ready && w === s.week;
  const status = locked ? `После 3 заданий недели ${w - 1}` : ready ? 'Можно начинать' : `${done} из 4 выполнено`;
  const contents = `<div class="row"><span class="week-num">${done === 4 ? icon('check',22) : w}</span><div class="flex1"><small>НЕДЕЛЯ ${w}${selected ? ' · ТВОЙ ЭТАП' : ''}</small><h3>${weekNames[w - 1]}</h3><small>${status}</small></div>${ready ? '' : locked ? icon('lock',20) : `<span class="week-chevron">${icon('chevron',20)}</span>`}</div>`;
  if (ready) return `<div class="card week-card ${locked ? 'locked' : 'current'}">${contents}</div>`;
  return `<button class="card week-card ${expanded ? 'current' : ''} ${locked ? 'locked' : ''}" data-action="product-week" data-value="${w}" aria-expanded="${expanded}" ${locked ? 'aria-disabled="true"' : `aria-controls="week-tasks-${w}"`}>${contents}</button>
    ${!locked ? `<div id="week-tasks-${w}" class="week-tasks" ${expanded ? '' : 'hidden'}>${['База и техника','Физическая подготовка','Работа над движением','Наблюдение за игрой'].map((label,d) => {
      const completedTask = !!s.completed[s.route + ':' + w + ':' + d], selectedTask = w === s.week && d === s.day;
      return `<button class="task-row ${completedTask ? 'is-done' : ''} ${selectedTask ? 'is-current' : ''}" data-action="product-task" data-value="${w},${d}" ${selectedTask ? 'aria-current="step"' : ''}>${icon(completedTask ? 'check' : 'target',20)}<span>${label}<small>${completedTask ? 'Выполнено' : selectedTask ? 'Текущее задание' : 'Задание ' + (d + 1)}</small></span>${icon('chevron',16)}</button>`;
    }).join('')}${w === 2 || w === 4 ? actionBtn('Подвести итог недели','product-checkpoint','link-inline',String(w)) : ''}</div>` : ''}`;
}
views['8'] = views['10'] = () => {
  if (!s.started) return welcome();
  return page(`${title('Твой маршрут',esc(s.route) + ' · четыре недели')}<div class="card route-summary">${icon('route',28)}<div><b>${routeCount()} из 16 заданий</b><p>Двигайся в своём темпе. Каждый шаг считается.</p></div></div>${s.startTestDone ? `<div class="banner">Исходный замер: <b>${s.baseline} с</b>${actionBtn('Обновить замер','baseline-open','link-inline')}</div>` : `<div class="card"><h3>С чего начинаем?</h3><p class="subtitle">Запиши исходный замер, чтобы сравнить его с результатом этапа.</p>${actionBtn('Записать стартовый тест','baseline-open','secondary wide')}</div>`}${[1,2,3,4].map(w=>routeWeekCard(w)).join('')}${routeCount() >= 12 ? goBtn('Записать итоговый тест','test') : ''}`);
};
views['2'] = () => page(`${pill('ТВОЙ ПЕРВЫЙ ЭТАП','blue')}<h1 style="margin-top:20px">${esc(s.route)}</h1><p class="subtitle">${esc(s.answers[2] || 'Игрок')} · ${esc(s.answers[1] || '')}<br>4 недели · ${esc(s.answers[4] || '15 минут')} в день</p><div class="card route-summary">${icon('target',28)}<div><b>Один шаг за раз</b><p>16 заданий, личные заметки и видимый прогресс.</p></div></div>${[1,2,3,4].map(w=>routeWeekCard(w,true)).join('')}${actionBtn('Начать маршрут','start-trial')}<p class="button-note">Маршрут доступен в раннем доступе</p>`);

const materialIcons = ['target','eye','bolt','layers','sun','shield'];
materialCards = function(query = '', saved = false) {
  const list = materials.map((x,i)=>({x,i})).filter(({x,i})=>(!saved || s.saved.includes(i)) && x.join(' ').toLocaleLowerCase('ru').includes(query.trim().toLocaleLowerCase('ru')));
  if (!list.length) return `<div class="empty-state"><span class="empty-symbol">${icon(saved && !query ? 'book' : 'search',30)}</span><h3>${query ? 'Ничего не найдено' : 'Пока ничего не сохранено'}</h3><p>${query ? 'Попробуй другое слово: например, «сон» или «хоккей».' : 'Сохраняй интересные материалы из библиотеки — они появятся здесь.'}</p>${saved && !query ? goBtn('Открыть библиотеку','library','secondary wide') : ''}</div>`;
  return list.map(({x,i})=>`<button class="card search-card" data-action="material" data-value="${i}"><span class="search-img" aria-hidden="true" style="background-position:${60+i*5}% center">${icon(materialIcons[i] || 'book',22)}</span><span class="search-copy"><h3>${esc(x[0])}</h3><small>${esc(x[1])} · ${esc(x[2])}</small><span class="material-status">${s.saved.includes(i) ? 'В сохранённом' : 'Скоро в библиотеке'}</span></span></button>`).join('');
};
for (const id of ['library','saved']) views[id] = () => `<section class="page library-page">${title(id === 'saved' ? 'Сохранённое' : 'Материалы',id === 'saved' ? 'Всё, к чему хочется вернуться.' : 'Знания академии для твоей игры.')}<label class="sr-only" for="material-search">Поиск по материалам</label><input class="field" id="material-search" type="search" placeholder="Найти материал…" autocomplete="off"><p class="library-note">${icon('info',17)}<span>Видео готовятся к публикации. Карточки уже можно сохранять.</span></p><div id="material-results">${materialCards('',id === 'saved')}</div></section>`;

unavailable = function(name, description) {
  const symbol = {'Раздевалка':'chat','ASA Game':'game','Доступ к Club':'shield','Напоминания':'bell','Поддержка':'chat'}[name] || 'clock';
  return page(`<div class="empty-state"><span class="empty-symbol">${icon(symbol,32)}</span><div class="eyebrow">СКОРО В CLUB</div>${title(name,description)}${goBtn('К моему маршруту','8','secondary wide')}</div>`);
};
views.support = () => unavailable('Поддержка','Служба поддержки готовится к подключению. Отправка обращений пока недоступна.');
views['7'] = () => {
  const already = s.checkpoints.some(x=>x.key === s.stageId + ':' + checkpointWeek);
  return page(`<div class="topline"><span>ИТОГ НЕДЕЛИ ${checkpointWeek}</span>${pill(already ? 'Сохранено' : '+30 XP','blue')}</div>${title('Заметь свой прогресс','Что получилось за эту неделю?')}<div class="card route-summary">${icon('check',24)}<div><b>${doneCount(checkpointWeek)} из 4 заданий</b><p>Выполнено за неделю ${checkpointWeek}</p></div></div><label class="form-label" for="improved">Что стало получаться?</label><textarea id="improved" placeholder="Например, старт ровнее, движения увереннее">${esc(s.checkDraft || '')}</textarea><label class="form-label">Как тело после нагрузки?</label>${choice('body',['Всё хорошо','Устаю','Есть боль'],checkpointBody,'checkpoint')}${checkpointBody === 'Есть боль' ? '<label class="form-label" for="pain-detail">Где и как давно?</label><textarea id="pain-detail" placeholder="Опиши своё состояние"></textarea>' : ''}<label class="form-label" for="coach-question">Вопрос для следующего занятия <span class="muted">· необязательно</span></label><textarea id="coach-question" placeholder="Что хотелось бы разобрать?"></textarea><p id="form-error" class="error-text"></p>${actionBtn(already ? 'Сохранить изменения' : 'Сохранить итог · +30 XP','save-checkpoint','primary wide','',!checkpointBody)}<p class="privacy-note">Ответы остаются в личном дневнике. Передача тренеру пока не подключена.</p>`);
};

function polishControls(root) {
  root.querySelectorAll('.option,.choice-row button,.chip').forEach(button => button.setAttribute('aria-pressed',String(button.classList.contains('selected'))));
  root.querySelectorAll('.choice-row').forEach(group => {
    group.setAttribute('role','group');
    const label = group.previousElementSibling;
    if (label?.classList.contains('form-label')) group.setAttribute('aria-label',label.textContent);
  });
  root.querySelectorAll('.error-text').forEach(error => { error.setAttribute('role','alert'); error.setAttribute('aria-live','polite'); });
  root.querySelectorAll('svg').forEach(svg => { svg.setAttribute('aria-hidden','true'); svg.setAttribute('focusable','false'); });
  const nickname = root.querySelector('#nickname');
  if (nickname) { nickname.setAttribute('autocapitalize','none'); nickname.setAttribute('spellcheck','false'); }
  const progress = root.querySelector('.progress-track');
  if (progress) { progress.setAttribute('role','progressbar'); progress.setAttribute('aria-label','Выполнено заданий'); progress.setAttribute('aria-valuemin','0'); progress.setAttribute('aria-valuemax','16'); progress.setAttribute('aria-valuenow',routeCount()); }
}
const polishedRender = render;
render = function() {
  polishedRender(); polishControls(document.querySelector('.product-layout'));
  const profile = document.querySelector('.profile-banner');
  profile?.classList.toggle('long-name',s.name.length > 26);
  const todayHeading = document.querySelector('.dashboard-heading h1');
  if (todayHeading && s.name !== 'Игрок') {
    todayHeading.textContent = 'Сегодня';
    document.querySelector('.dashboard-heading .subtitle').textContent = s.name.trim().split(/\s+/)[0] + ', твой следующий шаг к уверенному движению.';
  }
  document.querySelectorAll('.stat-line small,.stat-line b').forEach(el => { if (/^\d{4}-\d{2}-\d{2}$/.test(el.textContent)) el.textContent = displayDay(el.textContent); });
};
const polishedNavigate = navigate;
navigate = function(id, back = false) {
  polishedNavigate(id,back);
  const heading = document.querySelector('#app h1');
  if (heading) { heading.tabIndex = -1; heading.focus({preventScroll:true}); }
};

// Keep the background still and unfocusable while a bottom sheet is open.
// Existing shared handlers already support Escape and wrapping Tab focus.
let sheetOrigin = null, sheetScroll = 0, sheetBodyStyle = null;
const polishedModal = modal, polishedCloseModal = closeModal;
modal = function(content, kind = 'generic') {
  if (!document.querySelector('#modal-root .sheet')) {
    sheetOrigin = document.activeElement; sheetScroll = window.scrollY;
    sheetBodyStyle = {position:document.body.style.position,top:document.body.style.top,width:document.body.style.width};
    document.body.style.position = 'fixed'; document.body.style.top = -sheetScroll + 'px'; document.body.style.width = '100%';
  }
  polishedModal(content,kind);
  document.querySelector('.product-layout').inert = true;
  document.querySelector('.skip-link').inert = true;
  const sheet = document.querySelector('#modal-root .sheet'), heading = sheet.querySelector('h2');
  if (heading) { heading.id = 'sheet-title'; sheet.setAttribute('aria-labelledby','sheet-title'); sheet.removeAttribute('aria-label'); }
  polishControls(sheet);
};
closeModal = function() {
  const hadSheet = !!document.querySelector('#modal-root .sheet');
  polishedCloseModal();
  document.querySelector('.product-layout').inert = false;
  document.querySelector('.skip-link').inert = false;
  if (!hadSheet || !sheetBodyStyle) return;
  Object.assign(document.body.style,sheetBodyStyle); sheetBodyStyle = null;
  window.scrollTo({top:sheetScroll,behavior:'instant'});
  const origin = sheetOrigin; sheetOrigin = null;
  queueMicrotask(() => {
    if (origin?.isConnected) origin.focus({preventScroll:true});
    else {
      const replacement = origin?.dataset?.action && [...document.querySelectorAll('#app button')].find(button=>button.dataset.action === origin.dataset.action && button.dataset.value === origin.dataset.value);
      (replacement || document.querySelector('#app')).focus({preventScroll:true});
    }
  });
};
function sizeDialog() {
  const viewportHeight = window.visualViewport?.height || window.innerHeight;
  document.documentElement.style.setProperty('--asa-dialog-height',Math.max(160,viewportHeight-24)+'px');
  document.documentElement.style.setProperty('--asa-visual-height',viewportHeight+'px');
  document.documentElement.style.setProperty('--asa-visual-top',(window.visualViewport?.offsetTop || 0)+'px');
}
window.visualViewport?.addEventListener('resize',sizeDialog); window.visualViewport?.addEventListener('scroll',sizeDialog); window.addEventListener('resize',sizeDialog); sizeDialog();

const polishedAction = handleAction;
handleAction = async function(action,value,element) {
  if (action === 'product-checkpoint') {
    checkpointWeek = Number(value);
    const saved = s.checkpoints.find(x=>x.key === s.stageId + ':' + checkpointWeek);
    if (saved) { s.checkDraft = saved.improved; s.coachDraft = saved.q; s.painDraft = saved.pain; checkpointBody = saved.body; }
    navigate('7'); return;
  }
  const previousScreen = current, focused = document.activeElement;
  await polishedAction(action,value,element);
  // Selecting an option re-renders its form. Keep keyboard focus on that option.
  if (current === previousScreen && focused === element && !element?.isConnected && !document.querySelector('#modal-root .sheet')) {
    const replacement = [...document.querySelectorAll('#app button')].find(button=>button.dataset.action === action && button.dataset.value === value && button.dataset.key === element.dataset.key);
    replacement?.focus({preventScroll:true});
  }
};
render();
