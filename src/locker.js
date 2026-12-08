// Раздевалка: чат, истории 24ч, профиль как мини-Instagram, лиги.
Object.assign(extraNames, { locker: 'Раздевалка', 'locker-profile': 'Мой профиль', 'locker-story': 'История' });
const locker = {
  tab: 'chat', messages: null, stories: null, me: null, league: {}, metric: 'discipline',
  error: '', loading: false, synced: false, draft: '',
};
const lockerEmojis = ['🔥', '👏', '💪', '🏒', '😂', '❤️', '⚡', '🙌', '😎', '🫡'];
const lockerCanWrite = () => !!telegramWebApp?.initData;
const lockerMetrics = [['discipline', 'Дисциплина'], ['work', 'Работа'], ['progress', 'Прогресс'], ['regime', 'Режим']];

async function lockerApi(method, route, body) {
  const headers = { 'Content-Type': 'application/json' };
  if (telegramWebApp?.initData) headers['X-Init-Data'] = telegramWebApp.initData;
  const response = await fetch('/api/locker/' + route, { method, headers, body: body ? JSON.stringify(body) : undefined, signal: AbortSignal.timeout(15000) });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw Object.assign(new Error(data.error || 'error'), { status: response.status, code: data.error });
  return data;
}
function lockerProfilePayload() {
  const c = typeof cv3Card === 'function' ? cv3Card() : {};
  const mode = s.lockerMode === 'anon' ? 'anon' : 'real';
  return {
    name: s.name, emoji: c.emoji, number: c.number, position: c.position || s.answers?.[2], team: c.team || s.team,
    theme: c.theme, bio: s.lockerBio || '', mode,
    anonName: s.lockerAnonName || 'Аноним', anonEmoji: s.lockerAnonEmoji || '🕶️',
  };
}
function lockerStats() {
  const checkins = liteEnsure().checkins, days = cv3DayKeys(30);
  return {
    streak: s.streak, xp: s.xp, tasks: Object.keys(s.completed || {}).length + Object.keys(ensureAcademy().done || {}).length,
    routine7: Math.round(cv3DayKeys(7).reduce((a, d) => a + cv3RoutinePct(d), 0) / 7), checkins30: days.filter(d => checkins[d]).length,
  };
}
function lockerError(error) {
  const map = {
    telegram_required: 'Писать можно из Telegram', too_many_posts: 'Слишком часто — чуть позже',
    empty_post: 'Напиши сообщение', locker_not_configured: 'Раздевалка ещё не на сервере',
  };
  return map[error.code] || (error.name === 'TimeoutError' || error instanceof TypeError ? 'Нет связи' : 'Не получилось');
}
async function lockerLoad(force = false) {
  if (locker.loading && !force) return;
  locker.loading = true;
  try {
    if (lockerCanWrite() && (!locker.synced || force)) {
      await lockerApi('POST', 'stats', { profile: lockerProfilePayload(), stats: lockerStats(), hidden: !!s.lockerHidden }).catch(() => {});
      locker.me = await lockerApi('GET', 'me').catch(() => null);
      locker.synced = true;
    }
    if (locker.tab === 'chat') {
      const data = await lockerApi('GET', 'chat');
      locker.messages = data.messages;
      locker.stories = (await lockerApi('GET', 'stories')).rings;
    } else if (locker.tab === 'league') {
      locker.league[locker.metric] = await lockerApi('GET', 'league?metric=' + locker.metric);
    } else if (locker.tab === 'profile') {
      locker.me = await lockerApi('GET', 'me');
    }
    locker.error = '';
  } catch (error) {
    locker.error = lockerError(error);
    if (locker.tab === 'chat' && !locker.messages) locker.messages = [];
    if (locker.tab === 'chat' && !locker.stories) locker.stories = [];
    if (locker.tab === 'league' && !locker.league[locker.metric]) locker.league[locker.metric] = { top: [], total: 0, me: null };
  }
  locker.loading = false;
  if (['locker', '13', 'locker-profile'].includes(current) && !activeModal) render();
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
function lockerBubble(m) {
  return `<article class="lk-msg ${m.mine ? 'is-mine' : ''}">
    ${m.mine ? '' : `<header class="lk-msg__head">${lockerAuthor(m.author)}</header>`}
    ${m.kind === 'image' && m.media ? `<img class="lk-media" src="${m.media}" alt="">` : ''}
    ${m.kind === 'video' && m.media ? `<a class="lk-video" href="${esc(m.media)}" target="_blank" rel="noopener">Смотреть видео</a>` : ''}
    ${m.kind === 'sticker' ? `<div class="lk-sticker">${esc(m.media || m.text)}</div>` : ''}
    ${m.kind === 'challenge' ? `<div class="lk-challenge"><span>Вызов</span><p>${esc(m.text)}</p></div>` : ''}
    ${m.kind === 'poll' ? `<div class="lk-poll"><b>${esc(m.text)}</b><small>Опрос в чате</small></div>` : ''}
    ${m.text && !['sticker', 'challenge', 'poll'].includes(m.kind) ? `<p class="lk-text">${esc(m.text)}</p>` : ''}
    <time>${lockerAgo(m.createdAt)}</time>
  </article>`;
}
function lockerStoriesRow() {
  const rings = locker.stories || [];
  return `<div class="lk-stories">
    <button class="lk-story-add" data-action="lk-story-new"><span>+</span><small>История</small></button>
    ${rings.map(r => `<button class="lk-story-ring" data-action="lk-story-open" data-value="${esc(r.items[0].id)}"><span class="lk-ava ${r.author.anonymous ? 'is-anon' : 'theme-' + esc(r.author.theme || 'ice')}">${esc(r.author.emoji)}</span><small>${esc(r.author.name)}</small></button>`).join('')}
  </div>`;
}
function lockerChat() {
  const messages = locker.messages;
  const note = lockerCanWrite() ? '' : `<p class="lk-note">${icon('info', 15)} Читать можно здесь. Писать — из Telegram.</p>`;
  let list;
  if (messages === null) list = `<div class="lk-skeleton"><i></i><i></i></div>`;
  else if (!messages.length) list = `<div class="cv3-empty">${icon('chat', 28)}<h3>Начни чат</h3><p>${esc(locker.error || 'Напиши первое сообщение команде.')}</p></div>`;
  else list = (locker.error ? `<p class="lk-note is-warn">${esc(locker.error)}</p>` : '') + `<div class="lk-chat">${messages.map(lockerBubble).join('')}</div>`;
  const composer = lockerCanWrite() ? `<div class="lk-composer">
    <div class="lk-tools">
      <button type="button" data-action="lk-kind" data-value="emoji" aria-label="Эмодзи">😊</button>
      <button type="button" data-action="lk-kind" data-value="image" aria-label="Фото">📷</button>
      <button type="button" data-action="lk-kind" data-value="poll" aria-label="Опрос">📊</button>
      <button type="button" data-action="lk-kind" data-value="challenge" aria-label="Вызов">⚔️</button>
      <button type="button" class="${s.lockerMode === 'anon' ? 'is-on' : ''}" data-action="lk-mode-toggle" aria-label="Анонимность">${s.lockerMode === 'anon' ? '🕶️' : '🪪'}</button>
    </div>
    <div class="lk-composer__row">
      <textarea id="lk-draft" class="field" rows="1" maxlength="2000" placeholder="${s.lockerMode === 'anon' ? 'Анонимно…' : 'Сообщение…'}">${esc(locker.draft || '')}</textarea>
      <button class="primary" data-action="lk-send" aria-label="Отправить">${icon('send', 18)}</button>
    </div>
    <input id="lk-image" type="file" accept="image/*" hidden>
  </div>` : '';
  return `${lockerStoriesRow()}${note}${list}${composer}`;
}
function lockerProfileTab() {
  const me = locker.me, p = me?.profile || lockerProfilePayload(), gallery = me?.gallery || s.lockerGallery || [];
  if (!lockerCanWrite()) return `<div class="cv3-empty">${icon('user', 28)}<h3>Профиль в Telegram</h3><p>Открой Club из бота, чтобы вести свой профиль.</p></div>`;
  return `<section class="lk-ig">
    <header class="lk-ig__head">
      <span class="lk-ava theme-${esc(p.theme || 'ice')}" style="width:72px;height:72px;font-size:34px">${esc(p.mode === 'anon' ? (p.anonEmoji || '🕶️') : (p.emoji || '🏒'))}</span>
      <div>
        <h2>${esc(p.mode === 'anon' ? (p.anonName || 'Аноним') : (p.name || s.name))}</h2>
        <small>${esc([p.position, p.team].filter(Boolean).join(' · '))}</small>
        <p>${esc(p.bio || 'Добавь описание — кто ты в академии.')}</p>
      </div>
    </header>
    <div class="cv3-seg">
      <button class="${s.lockerMode !== 'anon' ? 'is-on' : ''}" data-action="lk-mode" data-value="real">Своё имя</button>
      <button class="${s.lockerMode === 'anon' ? 'is-on' : ''}" data-action="lk-mode" data-value="anon">Аноним</button>
    </div>
    <label class="form-label">О себе</label>
    <textarea id="lk-bio" class="field" rows="2" maxlength="280">${esc(s.lockerBio || p.bio || '')}</textarea>
    ${s.lockerMode === 'anon' ? `<label class="form-label">Никнейм</label><input id="lk-anon-name" class="field" maxlength="40" value="${esc(s.lockerAnonName || p.anonName || '')}">` : ''}
    ${actionBtn('Сохранить профиль', 'lk-save-profile', 'secondary wide')}
    <div class="lk-ig__grid">
      ${gallery.map(item => `<figure><img src="${item.media}" alt=""><figcaption>${esc(item.caption || '')}</figcaption></figure>`).join('')}
      <button class="lk-ig__add" data-action="lk-gallery-add">+ Фото</button>
    </div>
    <input id="lk-gallery-file" type="file" accept="image/*" hidden>
    <div class="lk-ig__stats">
      <div><b>${s.xp.toLocaleString('ru-RU')}</b><small>XP</small></div>
      <div><b>${s.streak}</b><small>серия</small></div>
      <div><b>${Object.keys(s.completed || {}).length}</b><small>заданий</small></div>
    </div>
  </section>`;
}
function lockerLeague() {
  const data = locker.league[locker.metric];
  const chips = `<div class="cv3-chips-row">${lockerMetrics.map(([k, l]) => `<button class="cv3-fchip ${locker.metric === k ? 'is-on' : ''}" data-action="lk-metric" data-value="${k}">${l}</button>`).join('')}</div>`;
  if (!data) return chips + `<div class="lk-skeleton"><i></i><i></i></div>`;
  return chips + `${data.me ? `<div class="lk-myrank"><div><small>Место</small><b>${data.me.rank}</b><span>из ${data.total}</span></div><div><small>Очки</small><b>${data.me.value}</b></div></div>` : ''}
    <ol class="lk-league">${data.top.map(r => `<li class="${r.me ? 'is-me' : ''}"><span class="lk-rank">${r.rank}</span><span class="lk-ava">${esc(r.emoji)}</span><span class="lk-who"><b>${esc(r.name)}</b>${r.team ? `<small>${esc(r.team)}</small>` : ''}</span><b class="lk-val">${r.value}</b></li>`).join('')}</ol>`;
}
views.locker = views['13'] = () => {
  if ((locker.tab === 'chat' && locker.messages === null) || (locker.tab === 'league' && !locker.league[locker.metric]) || (locker.tab === 'profile' && locker.me === null && lockerCanWrite())) setTimeout(() => lockerLoad(), 0);
  return `<section class="page lk-page">
    <header class="lk-top"><h1>Раздевалка</h1><div class="cv3-seg" role="tablist">${[['chat', 'Чат'], ['profile', 'Профиль'], ['league', 'Лиги']].map(([k, l]) => `<button role="tab" class="${locker.tab === k ? 'is-on' : ''}" data-action="lk-tab" data-value="${k}">${l}</button>`).join('')}</div></header>
    ${locker.tab === 'chat' ? lockerChat() : locker.tab === 'profile' ? lockerProfileTab() : lockerLeague()}
  </section>`;
};

function lockerReadFile(file, max = 320000) {
  return new Promise((resolve, reject) => {
    if (!file || !file.type.startsWith('image/')) return reject(Error('image'));
    const reader = new FileReader();
    reader.onload = () => {
      const data = String(reader.result || '');
      if (data.length > max) reject(Error('too_large')); else resolve(data);
    };
    reader.onerror = () => reject(Error('read'));
    reader.readAsDataURL(file);
  });
}
async function lockerOpenStory(id) {
  const ring = (locker.stories || []).find(r => r.items.some(i => i.id === id)) || (locker.stories || [])[0];
  if (!ring) return;
  locker._story = { ring, i: Math.max(0, ring.items.findIndex(x => x.id === id)) };
  const paint = () => {
    const item = locker._story.ring.items[locker._story.i];
    modal(`<div class="lk-story-view">
      <header>${lockerAuthor(locker._story.ring.author)}<button data-action="close-modal" class="icon-btn" aria-label="Закрыть">${icon('close', 18)}</button></header>
      ${item.media ? `<img src="${item.media}" alt="">` : ''}<p>${esc(item.text || '')}</p>
      <div class="lk-story-nav"><button data-action="lk-story-prev" ${locker._story.i === 0 ? 'disabled' : ''}>←</button><button data-action="lk-story-next" ${locker._story.i >= locker._story.ring.items.length - 1 ? 'disabled' : ''}>→</button></div>
    </div>`, 'locker-story');
  };
  locker._story.paint = paint; paint();
}

document.addEventListener('input', e => {
  if (e.target.id === 'lk-draft') locker.draft = e.target.value;
  if (e.target.id === 'lk-bio') s.lockerBio = e.target.value;
  if (e.target.id === 'lk-anon-name') s.lockerAnonName = e.target.value;
});
document.addEventListener('change', async e => {
  if (e.target.id === 'lk-image' && e.target.files?.[0]) {
    try {
      const media = await lockerReadFile(e.target.files[0]);
      const { message } = await lockerApi('POST', 'chat', { kind: 'image', media, text: locker.draft || '', profile: lockerProfilePayload() });
      locker.draft = ''; locker.messages = [...(locker.messages || []), message]; render();
    } catch (error) { toast(error.message === 'too_large' ? 'Фото слишком большое' : lockerError(error)); }
    e.target.value = '';
  }
  if (e.target.id === 'lk-gallery-file' && e.target.files?.[0]) {
    try {
      const media = await lockerReadFile(e.target.files[0]);
      const gallery = [...(locker.me?.gallery || []), { id: 'g' + Date.now(), media, caption: '' }].slice(-12);
      const data = await lockerApi('POST', 'me', { profile: lockerProfilePayload(), gallery });
      locker.me = { ...locker.me, ...data }; s.lockerGallery = data.gallery; persist(); render();
    } catch (error) { toast(error.message === 'too_large' ? 'Фото слишком большое' : lockerError(error)); }
    e.target.value = '';
  }
  if (e.target.id === 'lk-story-file' && e.target.files?.[0]) {
    try {
      const media = await lockerReadFile(e.target.files[0], 420000);
      await lockerApi('POST', 'stories', { media, text: ($('#lk-story-text')?.value || '').trim(), profile: lockerProfilePayload() });
      closeModal(); locker.stories = null; lockerLoad(true); toast('История на 24 часа');
    } catch (error) { toast(error.message === 'too_large' ? 'Фото слишком большое' : lockerError(error)); }
  }
});
setInterval(() => {
  if (['locker', '13'].includes(current) && locker.tab === 'chat' && !document.hidden && !activeModal && !locker.loading) lockerLoad();
}, 12000);

const lockerAction = handleAction;
handleAction = async function (a, v, el) {
  if (a === 'lk-tab') { locker.tab = v; if (v === 'chat') { locker.messages = null; locker.stories = null; } render(); lockerLoad(true); return; }
  if (a === 'lk-metric') { locker.metric = v; render(); lockerLoad(true); return; }
  if (a === 'lk-mode' || a === 'lk-mode-toggle') {
    s.lockerMode = a === 'lk-mode-toggle' ? (s.lockerMode === 'anon' ? 'real' : 'anon') : v;
    persist(); locker.synced = false; render(); lockerLoad(true); return;
  }
  if (a === 'lk-kind') {
    if (v === 'emoji') {
      modal(`<div class="cv3-sheet"><h2>Эмодзи</h2><div class="lk-emoji-grid">${lockerEmojis.map(e => `<button data-action="lk-emoji" data-value="${e}">${e}</button>`).join('')}</div></div>`);
      return;
    }
    if (v === 'image') { $('#lk-image')?.click(); return; }
    if (v === 'poll') {
      modal(`<div class="cv3-sheet"><h2>Опрос</h2>
        <input id="lk-poll-q" class="field" placeholder="Вопрос" maxlength="160">
        <input id="lk-poll-a" class="field" placeholder="Вариант 1" maxlength="60">
        <input id="lk-poll-b" class="field" placeholder="Вариант 2" maxlength="60">
        <input id="lk-poll-c" class="field" placeholder="Вариант 3 (необяз.)" maxlength="60">
        <p id="lk-error" class="error-text"></p>
        ${actionBtn('Опубликовать опрос', 'lk-poll-send')}</div>`);
      return;
    }
    if (v === 'challenge') {
      modal(`<div class="cv3-sheet"><h2>Вызов</h2><textarea id="lk-challenge" class="field" rows="3" maxlength="400" placeholder="Например: кто сделает 50 бросков сегодня?"></textarea>${actionBtn('Бросить вызов', 'lk-challenge-send')}</div>`);
      return;
    }
    return;
  }
  if (a === 'lk-emoji') { locker.draft = (locker.draft || '') + v; closeModal(); render(); $('#lk-draft')?.focus(); return; }
  if (a === 'lk-send') {
    const text = ($('#lk-draft')?.value || locker.draft || '').trim();
    if (!text) return;
    if (el) el.disabled = true;
    try {
      const { message } = await lockerApi('POST', 'chat', { kind: 'text', text, profile: lockerProfilePayload() });
      locker.draft = ''; locker.messages = [...(locker.messages || []), message]; render();
    } catch (error) { toast(lockerError(error)); if (el) el.disabled = false; }
    return;
  }
  if (a === 'lk-poll-send') {
    const question = ($('#lk-poll-q')?.value || '').trim();
    const options = [$('#lk-poll-a')?.value, $('#lk-poll-b')?.value, $('#lk-poll-c')?.value].map(x => (x || '').trim()).filter(Boolean);
    if (!question || options.length < 2) { $('#lk-error').textContent = 'Нужен вопрос и минимум 2 варианта'; return; }
    try {
      const { message } = await lockerApi('POST', 'chat', { kind: 'poll', text: question, question, options, profile: lockerProfilePayload() });
      locker.messages = [...(locker.messages || []), message]; closeModal(); render();
    } catch (error) { $('#lk-error').textContent = lockerError(error); }
    return;
  }
  if (a === 'lk-challenge-send') {
    const text = ($('#lk-challenge')?.value || '').trim();
    if (!text) return;
    try {
      const { message } = await lockerApi('POST', 'chat', { kind: 'challenge', text, profile: lockerProfilePayload() });
      locker.messages = [...(locker.messages || []), message]; closeModal(); render();
    } catch (error) { toast(lockerError(error)); }
    return;
  }
  if (a === 'lk-story-new') {
    modal(`<div class="cv3-sheet"><h2>История · 24 часа</h2>
      <textarea id="lk-story-text" class="field" rows="2" maxlength="200" placeholder="Подпись (необязательно)"></textarea>
      <button class="secondary wide" data-action="lk-story-pick">Выбрать фото</button>
      <input id="lk-story-file" type="file" accept="image/*" hidden>
    </div>`);
    return;
  }
  if (a === 'lk-story-pick') { $('#lk-story-file')?.click(); return; }
  if (a === 'lk-story-open') { lockerOpenStory(v); return; }
  if (a === 'lk-story-prev' && locker._story) { locker._story.i = Math.max(0, locker._story.i - 1); locker._story.paint(); return; }
  if (a === 'lk-story-next' && locker._story) { locker._story.i = Math.min(locker._story.ring.items.length - 1, locker._story.i + 1); locker._story.paint(); return; }
  if (a === 'lk-save-profile') {
    s.lockerBio = $('#lk-bio')?.value || s.lockerBio || '';
    s.lockerAnonName = $('#lk-anon-name')?.value || s.lockerAnonName || '';
    persist();
    try {
      locker.me = { ...locker.me, ...(await lockerApi('POST', 'me', { profile: lockerProfilePayload(), bio: s.lockerBio })) };
      locker.synced = false; toast('Профиль сохранён'); render();
    } catch (error) { toast(lockerError(error)); }
    return;
  }
  if (a === 'lk-gallery-add') { $('#lk-gallery-file')?.click(); return; }
  await lockerAction(a, v, el);
};
const lockerPriorActive = productActive;
productActive = () => ['locker-profile', 'locker-story'].includes(current) ? 'locker' : lockerPriorActive();
