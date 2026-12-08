// Раздевалка: athletes' own feed (posts, results, coach questions), reactions, comments and leagues.
// Data lives on the Club server (/api/locker); writing needs a verified Telegram user.
Object.assign(extraNames, { locker: 'Раздевалка' });
const lockerTypes = { talk: ['Обсуждение', 'chat'], result: ['Результат', 'trophy'], question: ['Вопрос тренеру', 'info'] };
const lockerMetrics = [['discipline', 'Дисциплина', 'дней подряд'], ['work', 'Работа', 'заданий'], ['progress', 'Прогресс', 'XP'], ['regime', 'Режим', 'очков режима']];
const locker = { tab: 'feed', filter: '', posts: null, league: {}, metric: 'discipline', error: '', loading: false, synced: false, draftType: 'talk', draftResult: 0 };
const lockerCanWrite = () => !!telegramWebApp?.initData;

async function lockerApi(method, route, body) {
  const headers = { 'Content-Type': 'application/json' };
  if (telegramWebApp?.initData) headers['X-Init-Data'] = telegramWebApp.initData;
  const response = await fetch('/api/locker/' + route, { method, headers, body: body ? JSON.stringify(body) : undefined, signal: AbortSignal.timeout(12000) });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw Object.assign(new Error(data.error || 'error'), { status: response.status, code: data.error });
  return data;
}
function lockerProfile() {
  const c = typeof cv3Card === 'function' ? cv3Card() : {};
  return { name: s.name, emoji: c.emoji, number: c.number, position: c.position || s.answers?.[2], team: c.team || s.team, theme: c.theme };
}
function lockerStats() {
  const checkins = liteEnsure().checkins, days = cv3DayKeys(30);
  return {
    streak: s.streak, xp: s.xp, tasks: Object.keys(s.completed || {}).length + Object.keys(ensureAcademy().done || {}).length,
    routine7: Math.round(cv3DayKeys(7).reduce((a, d) => a + cv3RoutinePct(d), 0) / 7), checkins30: days.filter(d => checkins[d]).length,
  };
}
function lockerError(error) {
  const map = { telegram_required: 'Писать можно из приложения в Telegram', too_many_posts: 'Слишком часто. Попробуй чуть позже', too_many_comments: 'Слишком часто. Попробуй чуть позже', empty_post: 'Напиши пару слов', empty_comment: 'Напиши пару слов', locker_not_configured: 'Раздевалка ещё не подключена на сервере' };
  return map[error.code] || (error.name === 'TimeoutError' || error instanceof TypeError ? 'Нет связи. Проверь интернет' : 'Не получилось. Попробуй ещё раз');
}
async function lockerLoad(force = false) {
  if (locker.loading && !force) return;
  locker.loading = true;
  try {
    if (lockerCanWrite() && !locker.synced) {
      await lockerApi('POST', 'stats', { profile: lockerProfile(), stats: lockerStats(), hidden: !!s.lockerHidden }).catch(() => {});
      locker.synced = true;
    }
    if (locker.tab === 'feed') {
      const data = await lockerApi('GET', 'feed' + (locker.filter ? '?type=' + locker.filter : ''));
      locker.posts = data.posts;
    } else {
      locker.league[locker.metric] = await lockerApi('GET', 'league?metric=' + locker.metric);
    }
    locker.error = '';
  } catch (error) {
    locker.error = lockerError(error);
    if (locker.tab === 'feed' && !locker.posts) locker.posts = [];
    if (locker.tab === 'league' && !locker.league[locker.metric]) locker.league[locker.metric] = { top: [], total: 0, me: null };
  }
  locker.loading = false;
  if (['locker', '13'].includes(current) && !activeModal) render();
}
function lockerAgo(time) {
  const m = Math.round((Date.now() - time) / 60000);
  if (m < 1) return 'сейчас';
  if (m < 60) return m + ' мин';
  if (m < 1440) return Math.round(m / 60) + ' ч';
  return new Date(time).toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' });
}
function lockerAuthor(a) {
  return `<span class="lk-ava ${a.anonymous ? 'is-anon' : 'theme-' + esc(a.theme || 'ice')}">${esc(a.emoji || '🏒')}</span><span class="lk-who"><b>${esc(a.name)}${a.number ? ` <em>#${esc(a.number)}</em>` : ''}</b><small>${esc([a.position, a.team].filter(Boolean).join(' · '))}</small></span>`;
}
function lockerPost(p, full = false) {
  const [typeLabel] = lockerTypes[p.type] || lockerTypes.talk;
  return `<article class="lk-post ${full ? 'is-full' : ''}">
    <header class="lk-post__head">${lockerAuthor(p.author)}<span class="lk-meta">${p.type !== 'talk' ? `<i class="lk-type is-${p.type}">${typeLabel}</i>` : ''}${lockerAgo(p.createdAt)}</span></header>
    ${p.result ? `<div class="lk-result"><span>${esc(p.result.icon)}</span><b>${esc(p.result.value)}</b><small>${esc(p.result.label)}</small></div>` : ''}
    ${p.text ? `<p class="lk-text">${esc(p.text)}</p>` : ''}
    <div class="lk-bar">
      ${Object.entries(p.reactions).map(([emoji, n]) => `<button class="lk-react ${p.myReactions.includes(emoji) ? 'is-on' : ''}" data-action="lk-react" data-value="${p.id}|${emoji}" ${lockerCanWrite() ? '' : 'disabled'}>${emoji}${n ? `<span>${n}</span>` : ''}</button>`).join('')}
      ${full ? '' : `<button class="lk-react" data-action="lk-open" data-value="${p.id}">${icon('chat', 16)}<span>${p.commentCount || ''}</span></button>`}
      ${lockerCanWrite() ? `<button class="lk-more" data-action="lk-more" data-value="${p.id}|${p.mine ? 1 : 0}" aria-label="Ещё">•••</button>` : ''}
    </div>
  </article>`;
}
function lockerFeed() {
  const posts = locker.posts;
  const composer = lockerCanWrite()
    ? `<div class="lk-compose"><button class="lk-compose__main" data-action="lk-compose" data-value="talk">${typeof cv3Card === 'function' ? `<span class="lk-ava theme-${esc(cv3Card().theme)}">${esc(cv3Card().emoji)}</span>` : ''}<span>Что нового?</span></button><button class="lk-quick" data-action="lk-compose" data-value="result">🏆 Результат</button><button class="lk-quick" data-action="lk-compose" data-value="question">❓ Тренеру</button></div>`
    : `<p class="lk-note">${icon('info', 15)} Читать можно здесь. Писать и ставить реакции можно, если открыть Club в Telegram.</p>`;
  const filters = `<div class="cv3-chips-row">${[['', 'Все'], ['result', 'Результаты'], ['question', 'Вопросы'], ['talk', 'Обсуждения']].map(([v, l]) => `<button class="cv3-fchip ${locker.filter === v ? 'is-on' : ''}" data-action="lk-filter" data-value="${v}">${l}</button>`).join('')}</div>`;
  let list;
  if (posts === null) list = `<div class="lk-skeleton"><i></i><i></i><i></i></div>`;
  else if (!posts.length) list = `<div class="cv3-empty">${icon('chat', 28)}<h3>${locker.error ? 'Раздевалка недоступна' : 'Здесь пока тихо'}</h3><p>${esc(locker.error || 'Начни первым: поделись результатом или задай вопрос тренеру.')}</p></div>`;
  else list = (locker.error ? `<p class="lk-note is-warn">${esc(locker.error)}</p>` : '') + posts.map(p => lockerPost(p)).join('');
  return composer + filters + `<div class="lk-feed">${list}</div>`;
}
function lockerLeague() {
  const data = locker.league[locker.metric], meta = lockerMetrics.find(m => m[0] === locker.metric);
  const chips = `<div class="cv3-chips-row">${lockerMetrics.map(([k, l]) => `<button class="cv3-fchip ${locker.metric === k ? 'is-on' : ''}" data-action="lk-metric" data-value="${k}">${l}</button>`).join('')}</div>`;
  if (!data) return chips + `<div class="lk-skeleton"><i></i><i></i><i></i></div>`;
  const me = data.me;
  return chips + `${locker.error ? `<p class="lk-note is-warn">${esc(locker.error)}</p>` : ''}${me ? `<div class="lk-myrank"><div><small>Твоё место</small><b>${me.rank}</b><span>из ${data.total}</span></div><div><small>${esc(meta[2])}</small><b>${me.value}</b></div></div>` : lockerCanWrite() ? '' : `<p class="lk-note">${icon('info', 15)} Чтобы попасть в лигу, открой Club в Telegram.</p>`}
    ${data.top.length ? `<ol class="lk-league">${data.top.map(r => `<li class="${r.me ? 'is-me' : ''} ${r.rank <= 3 ? 'is-top' : ''}"><span class="lk-rank">${r.rank <= 3 ? ['🥇', '🥈', '🥉'][r.rank - 1] : r.rank}</span><span class="lk-ava">${esc(r.emoji)}</span><span class="lk-who"><b>${esc(r.name)}</b>${r.team ? `<small>${esc(r.team)}</small>` : ''}</span><b class="lk-val">${r.value}</b></li>`).join('')}</ol>` : `<div class="cv3-empty">${icon('trophy', 28)}<h3>Лига только собирается</h3><p>Выполняй задания и мониторинг — и ты в таблице.</p></div>`}
    ${lockerCanWrite() ? `<label class="lk-toggle"><input type="checkbox" id="lk-hidden" ${s.lockerHidden ? 'checked' : ''}><span>Скрыть моё имя в лигах</span></label>` : ''}`;
}
views.locker = views['13'] = () => {
  if (locker.tab === 'feed' ? locker.posts === null : !locker.league[locker.metric]) setTimeout(() => lockerLoad(), 0);
  return `<section class="page lk-page">
    <header class="lk-top"><h1>Раздевалка</h1><div class="cv3-seg" role="tablist">${[['feed', 'Лента'], ['league', 'Лиги']].map(([k, l]) => `<button role="tab" class="${locker.tab === k ? 'is-on' : ''}" aria-selected="${locker.tab === k}" data-action="lk-tab" data-value="${k}">${l}</button>`).join('')}</div></header>
    ${locker.tab === 'feed' ? lockerFeed() : lockerLeague()}
  </section>`;
};

function lockerResultOptions() {
  const stats = lockerStats(), ovr = typeof cv3Attrs === 'function' ? cv3Attrs().ovr : 0;
  return [
    ['🔥', String(stats.streak), cv3Plural(stats.streak, 'день подряд', 'дня подряд', 'дней подряд')],
    ['⚡', s.xp.toLocaleString('ru-RU'), 'XP в ASA Club'],
    ['✅', String(stats.tasks), cv3Plural(stats.tasks, 'задание выполнено', 'задания выполнено', 'заданий выполнено')],
    ['❤️', String(stats.checkins30), 'мониторингов за 30 дней'],
    ['🌅', stats.routine7 + '%', 'рутины за неделю'],
    ['🃏', String(ovr), 'рейтинг моей карточки'],
  ].filter(([, value]) => parseInt(value, 10) > 0);
}
function lockerComposer() {
  const type = locker.draftType, options = lockerResultOptions();
  return `<div class="cv3-sheet lk-sheet">
    <h2>${type === 'question' ? 'Вопрос тренеру' : type === 'result' ? 'Поделиться результатом' : 'Новый пост'}</h2>
    <div class="cv3-seg">${Object.entries(lockerTypes).map(([k, [l]]) => `<button class="${type === k ? 'is-on' : ''}" data-action="lk-type" data-value="${k}">${l}</button>`).join('')}</div>
    ${type === 'result' && !options.length ? '<p class="cv3-muted">Цифры появятся после первых заданий и мониторинга. Пока можно просто написать о результате.</p>' : ''}
    ${type === 'result' && options.length ? `<div class="lk-pick">${options.map(([ic, v, l], i) => `<button class="${locker.draftResult === i ? 'is-on' : ''}" data-action="lk-pick" data-value="${i}"><span>${ic}</span><b>${esc(v)}</b><small>${esc(l)}</small></button>`).join('')}</div>` : ''}
    <textarea id="lk-text" class="field" rows="4" maxlength="1000" placeholder="${type === 'question' ? 'Что хочешь спросить?' : type === 'result' ? 'Пара слов о результате (по желанию)' : 'Расскажи команде…'}">${esc(locker.draftText || '')}</textarea>
    ${type === 'question' ? `<label class="lk-toggle"><input type="checkbox" id="lk-anon" ${locker.draftAnon ? 'checked' : ''}><span>Спросить анонимно</span></label>` : ''}
    <p id="lk-error" class="error-text"></p>
    ${actionBtn('Опубликовать', 'lk-send')}
  </div>`;
}
async function lockerOpenPost(id) {
  try {
    const { post } = await lockerApi('GET', 'posts/' + id);
    modal(`<div class="cv3-sheet lk-sheet">${lockerPost(post, true)}
      <div class="lk-comments">${post.comments.length ? post.comments.map(c => `<div class="lk-comment">${lockerAuthor(c.author)}<p>${esc(c.text)}</p><small>${lockerAgo(c.createdAt)}</small></div>`).join('') : '<p class="cv3-muted">Комментариев пока нет.</p>'}</div>
      ${lockerCanWrite() ? `<div class="lk-reply"><textarea id="lk-comment" class="field" rows="1" maxlength="500" placeholder="Комментарий…"></textarea><button class="primary" data-action="lk-comment" data-value="${post.id}" aria-label="Отправить">${icon('send', 18)}</button></div><p id="lk-error" class="error-text"></p>` : ''}
    </div>`, 'locker-post');
  } catch (error) { toast(lockerError(error)); }
}
function lockerMerge(post) {
  if (!locker.posts) return;
  const i = locker.posts.findIndex(p => p.id === post.id);
  if (i >= 0) locker.posts[i] = { ...locker.posts[i], ...post };
}

document.addEventListener('change', e => {
  if (e.target.id === 'lk-hidden') {
    s.lockerHidden = e.target.checked; persist(); locker.synced = false; locker.league = {}; lockerLoad(true);
  }
  if (e.target.id === 'lk-anon') locker.draftAnon = e.target.checked;
});
document.addEventListener('input', e => { if (e.target.id === 'lk-text') locker.draftText = e.target.value; });
setInterval(() => {
  if (['locker', '13'].includes(current) && locker.tab === 'feed' && !document.hidden && !activeModal && !locker.loading) lockerLoad();
}, 25000);

const lockerAction = handleAction;
handleAction = async function (a, v, el) {
  if (a === 'lk-tab') { locker.tab = v; render(); if (v === 'league' ? !locker.league[locker.metric] : true) lockerLoad(true); return; }
  if (a === 'lk-filter') { locker.filter = v; locker.posts = null; render(); lockerLoad(true); return; }
  if (a === 'lk-metric') { locker.metric = v; render(); lockerLoad(true); return; }
  if (a === 'lk-compose') { locker.draftType = v; modal(lockerComposer(), 'locker-compose'); $('#lk-text')?.focus(); return; }
  if (a === 'lk-type') { locker.draftText = $('#lk-text')?.value || ''; locker.draftType = v; modal(lockerComposer(), 'locker-compose'); return; }
  if (a === 'lk-pick') { locker.draftText = $('#lk-text')?.value || ''; locker.draftResult = Number(v); modal(lockerComposer(), 'locker-compose'); return; }
  if (a === 'lk-send') {
    const text = ($('#lk-text')?.value || '').trim(), type = locker.draftType;
    const option = type === 'result' ? lockerResultOptions()[locker.draftResult] || null : null;
    if (!text && !option) { $('#lk-error').textContent = 'Напиши пару слов'; return; }
    if (el) el.disabled = true;
    try {
      const { post } = await lockerApi('POST', 'posts', { type, text, anonymous: type === 'question' && !!$('#lk-anon')?.checked, result: option && { icon: option[0], value: option[1], label: option[2] }, profile: lockerProfile() });
      locker.draftText = ''; locker.draftAnon = false;
      if (!locker.filter || locker.filter === type) locker.posts = [post, ...(locker.posts || [])];
      closeModal(); render();
      if (award('locker:first-post', 10)) addEvent('Первый пост в раздевалке', 10);
      toast('Опубликовано');
    } catch (error) { $('#lk-error').textContent = lockerError(error); if (el) el.disabled = false; }
    return;
  }
  if (a === 'lk-react') {
    const [id, emoji] = v.split('|');
    try { const { post } = await lockerApi('POST', `posts/${id}/react`, { emoji }); lockerMerge(post); if (activeModal === 'locker-post') lockerOpenPost(id); else render(); }
    catch (error) { toast(lockerError(error)); }
    return;
  }
  if (a === 'lk-open') { lockerOpenPost(v); return; }
  if (a === 'lk-comment') {
    const text = ($('#lk-comment')?.value || '').trim();
    if (!text) return;
    if (el) el.disabled = true;
    try { const { post } = await lockerApi('POST', `posts/${v}/comments`, { text, profile: lockerProfile() }); lockerMerge(post); await lockerOpenPost(v); }
    catch (error) { const box = $('#lk-error'); if (box) box.textContent = lockerError(error); if (el) el.disabled = false; }
    return;
  }
  if (a === 'lk-more') {
    const [id, mine] = v.split('|');
    modal(`<div class="cv3-sheet"><h2>Пост</h2>${mine === '1' ? actionBtn('Удалить мой пост', 'lk-delete', 'secondary wide lk-danger', id) : actionBtn('Пожаловаться', 'lk-report', 'secondary wide', id)}</div>`);
    return;
  }
  if (a === 'lk-delete') {
    try { await lockerApi('DELETE', 'posts/' + v); locker.posts = (locker.posts || []).filter(p => p.id !== v); closeModal(); render(); toast('Пост удалён'); }
    catch (error) { toast(lockerError(error)); }
    return;
  }
  if (a === 'lk-report') {
    try { await lockerApi('POST', `posts/${v}/report`, {}); closeModal(); toast('Спасибо, модератор посмотрит'); }
    catch (error) { toast(lockerError(error)); }
    return;
  }
  await lockerAction(a, v, el);
};
