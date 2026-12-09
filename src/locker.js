// Раздевалка: чат как в Telegram, истории на 24 часа, профиль как в Instagram, лиги.
Object.assign(extraNames, { locker: 'Раздевалка' });
const locker = {
  tab: 'chat', messages: null, stories: null, me: null, other: null, league: {}, metric: 'discipline',
  error: '', loading: false, synced: false, draft: '', reply: null, panel: '', panelTab: 'emoji', busy: false,
};
const lkReactions = ['👍', '❤️', '🔥', '😂', '😮', '👏', '💪', '🏒'];
const lkEmojis = '😀 😁 😂 🤣 😅 😊 😉 😍 😎 🤩 🥳 😏 🤔 🙄 😴 😤 😡 🥶 🤯 😱 🙈 💀 👻 🤝 👍 👎 👏 🙌 💪 🫡 🙏 ✌️ 🤙 👊 ❤️ 💙 🖤 💯 🔥 ⚡ ⭐ 🏆 🥇 🎯 🏒 🥅 ⛸️ 🧊 🏋️ 🏃 🥵 🧠 💤 💧 🍗 🍌 ☕ 🎉 🚀 📈 ⏱️ 🎥 📸'.split(' ');
const lkStickers = [
  ['goal', 'ГОЛ!', 'hockey', '#ff5a36', '#ffb347'], ['ice', 'НА ЛЁД', 'skate', '#1aa3ff', '#8be4ff'], ['fire', 'В ОГНЕ', 'gameday', '#ff3d6e', '#ffb800'],
  ['gg', 'GG', 'shield', '#01002a', '#29d4ee'], ['respect', 'РЕСПЕКТ', 'shield', '#a07812', '#ffe08a'], ['grind', 'ПАХАТЬ', 'strength', '#2f7d1e', '#b6ff5c'],
  ['sleep', 'СПАТЬ', 'moon', '#4a1a8a', '#c58bff'], ['water', 'ВОДА!', 'drop', '#0a5bd6', '#7cc8ff'], ['coach', 'ТРЕНЕР ПРАВ', 'focus', '#2b3a55', '#9fb3d1'],
  ['lol', 'АХАХА', 'sun', '#e07a00', '#ffe14d'], ['asa', 'ASA', 'hockey', '#01002a', '#29d4ee'], ['shift', 'ЕЩЁ СМЕНУ', 'pulse', '#0d7a63', '#7cf5d3'],
];
const lkAnimated = [['a-goal', 'goal', 'shake'], ['a-fire', 'fire', 'pulse'], ['a-gg', 'gg', 'spin'], ['a-grind', 'grind', 'bounce'], ['a-lol', 'lol', 'shake'], ['a-ice', 'ice', 'bounce']];
const lkCanWrite = () => !!telegramWebApp?.initData;
const lkMetrics = [['discipline', 'Дисциплина'], ['work', 'Работа'], ['progress', 'Прогресс'], ['regime', 'Режим']];
const lkSvg = {
  clip: '<path d="m21 11-8.6 8.6a6 6 0 0 1-8.5-8.5l8.6-8.6a4 4 0 0 1 5.7 5.7l-8.6 8.6a2 2 0 0 1-2.8-2.8L15 6"/>',
  smile: '<circle cx="12" cy="12" r="9.5"/><path d="M8 14.5s1.5 2 4 2 4-2 4-2M9 9.5h.01M15 9.5h.01"/>',
  send: '<path d="M4 12 20 4l-4 16-4-6-8-2Z"/><path d="m12 14 8-10"/>',
  photo: '<rect x="3" y="5" width="18" height="15" rx="3"/><circle cx="9" cy="10.5" r="2"/><path d="m21 16-5-5-9 9"/>',
  file: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8Z"/><path d="M14 3v5h5M9 13h6m-6 4h6"/>',
  poll: '<path d="M5 20V10m7 10V4m7 16v-7"/>',
  sword: '<path d="m14.5 17.5 6-6V4h-7.5l-6 6M13 19l-8-8m2 4-3 3 3 3 3-3"/>',
  sticker: '<path d="M20 12a8 8 0 1 1-8-8h8Z"/><path d="M20 12h-4a4 4 0 0 1-4-4V4"/>',
  reply: '<path d="M9 14 4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 6 6v5"/>',
  copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>',
  trash: '<path d="M4 7h16M10 11v6m4-6v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  heart: '<path d="M12 20s-8-5-8-11a4.5 4.5 0 0 1 8-2.8A4.5 4.5 0 0 1 20 9c0 6-8 11-8 11Z"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>',
  grid: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
  mask: '<path d="M3 9c3-2 6-2 9 0 3-2 6-2 9 0-.5 5-3 8-5.5 8-2 0-2.5-2-3.5-2s-1.5 2-3.5 2C6 17 3.5 14 3 9Z"/><path d="M7.5 11.5h2m5 0h2"/>',
  mic: '<path d="M12 3a3 3 0 0 1 3 3v6a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3Z"/><path d="M19 11a7 7 0 0 1-14 0M12 18v3"/>',
  lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
};
const lkI = (name, size = 22) => `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${lkSvg[name]}</svg>`;

function lkStickerSvg(id) {
  const anim = lkAnimated.find(x => x[0] === id);
  const st = lkStickers.find(x => x[0] === (anim ? anim[1] : id));
  if (!st) return '';
  const [, label, ico, c1, c2] = st;
  const size = label.length > 8 ? 15 : label.length > 5 ? 19 : 26;
  return `<span class="lk-st ${anim ? 'is-' + anim[2] : ''}"><svg viewBox="0 0 120 120" role="img" aria-label="${esc(label)}">
    <defs><linearGradient id="g-${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${c1}"/><stop offset="1" stop-color="${c2}"/></linearGradient></defs>
    <g transform="rotate(-6 60 60)"><rect x="14" y="26" width="92" height="68" rx="20" fill="url(#g-${id})"/>
    <g transform="translate(42 28) scale(.7)" stroke="#fff" fill="none" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" opacity=".95">${(v4Glyphs[ico] || '').replace(/class="f"/g, 'fill="rgba(255,255,255,.22)" stroke="none"')}</g>
    <text x="60" y="${86 - (26 - size) / 3}" text-anchor="middle" font-family="Oswald, Impact, sans-serif" font-weight="700" font-size="${size}" fill="#fff" letter-spacing=".5">${esc(label)}</text></g></svg></span>`;
}

const lkAnonMasks = {
  'mask-wolf': { free: true, label: 'Волк', svg: '<svg viewBox="0 0 48 48" aria-hidden="true"><path fill="#1c2438" d="M8 20 4 8l12 6 8-8 8 8 12-6-4 12v10c0 8-7 14-16 14S8 38 8 30Z"/><path fill="#e8edf5" d="M17 26c2 0 3.5 1.4 3.5 3S19 32 17 32s-3.5-1.4-3.5-3 1.5-3 3.5-3Zm14 0c2 0 3.5 1.4 3.5 3S33 32 31 32s-3.5-1.4-3.5-3 1.5-3 3.5-3Z"/><path fill="#7cf5d3" d="M21 35c1.2 2 2.4 3 3 3s1.8-1 3-3"/></svg>' },
  'mask-fox': { free: true, label: 'Лис', svg: '<svg viewBox="0 0 48 48" aria-hidden="true"><path fill="#c45a1a" d="M6 18 2 6l14 8L24 4l8 10 14-8-4 12 2 8-8 14c-4 5-10 7-16 7s-12-2-16-7L4 26Z"/><path fill="#ffe0c2" d="M18 28h12l-2 10H20Z"/><circle cx="17" cy="24" r="2.4" fill="#1c1410"/><circle cx="31" cy="24" r="2.4" fill="#1c1410"/><path fill="#1c1410" d="M24 27v4"/></svg>' },
  'mask-bear': { free: true, label: 'Медведь', svg: '<svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="12" cy="14" r="7" fill="#6b4423"/><circle cx="36" cy="14" r="7" fill="#6b4423"/><ellipse cx="24" cy="26" rx="16" ry="15" fill="#8a5a32"/><ellipse cx="24" cy="30" rx="8" ry="6" fill="#d7b48a"/><circle cx="17" cy="23" r="2.5" fill="#1c1410"/><circle cx="31" cy="23" r="2.5" fill="#1c1410"/><ellipse cx="24" cy="28" rx="2.2" ry="1.6" fill="#1c1410"/></svg>' },
  'mask-hawk': { free: true, label: 'Ястреб', svg: '<svg viewBox="0 0 48 48" aria-hidden="true"><path fill="#3d4a63" d="M8 22c0-10 7-18 16-18s16 8 16 18c0 4-1 7-3 10L24 46 11 32c-2-3-3-6-3-10Z"/><path fill="#f0c36a" d="M24 28 14 24l10-4 10 4Z"/><circle cx="17" cy="20" r="2.2" fill="#fff"/><circle cx="31" cy="20" r="2.2" fill="#fff"/><circle cx="17.5" cy="20.2" r="1" fill="#111"/><circle cx="31.5" cy="20.2" r="1" fill="#111"/></svg>' },
  'mask-mask': { free: true, label: 'Маска', svg: '<svg viewBox="0 0 48 48" aria-hidden="true"><path fill="#12162c" d="M4 18c4-4 9-5 14-2 3-3 7-4 12-2 5-2 10-1 14 2-.8 10-5 16-9 16-3 0-4-3-5.5-3S27 34 24 34s-4.5-3-5.5-3S16 34 13 34C9 34 4.8 28 4 18Z"/><path stroke="#7cf5d3" stroke-width="2.2" fill="none" d="M12 20h5M31 20h5"/><path fill="#7cf5d3" d="M20 27c1.3 2.2 2.6 3.2 4 3.2s2.7-1 4-3.2"/></svg>' },
  'mask-tiger': { free: false, price: 120, label: 'Тигр', svg: '<svg viewBox="0 0 48 48" aria-hidden="true"><ellipse cx="24" cy="26" rx="16" ry="15" fill="#e08920"/><path fill="#1c1410" d="M16 14c2 4 4 5 8 5s6-1 8-5l-3 8H19Zm-2 14 3 2-3 3m20-5-3 2 3 3M22 28h4"/><circle cx="17" cy="24" r="2.2" fill="#1c1410"/><circle cx="31" cy="24" r="2.2" fill="#1c1410"/></svg>' },
  'mask-ghost': { free: false, price: 90, label: 'Тень', svg: '<svg viewBox="0 0 48 48" aria-hidden="true"><path fill="#5b6b8c" d="M10 20c0-9 6-16 14-16s14 7 14 16v18l-5-3-5 3-4-3-5 3-5-3-4 3Z"/><circle cx="18" cy="22" r="2.5" fill="#fff"/><circle cx="30" cy="22" r="2.5" fill="#fff"/></svg>' },
  'mask-ninja': { free: false, price: 150, label: 'Ниндзя', svg: '<svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="16" fill="#1a1f2e"/><path fill="#7cf5d3" d="M8 22h32v6H8Z"/><circle cx="17" cy="25" r="2" fill="#0b1020"/><circle cx="31" cy="25" r="2" fill="#0b1020"/></svg>' },
  'mask-shark': { free: false, price: 110, label: 'Акула', svg: '<svg viewBox="0 0 48 48" aria-hidden="true"><path fill="#4d6d8c" d="M6 26c4-12 12-18 24-18 4 0 8 2 12 6l-4 4c2 2 4 5 4 8 0 8-8 14-18 14S6 34 6 26Z"/><path fill="#fff" d="M20 30h16l-2 4H22Z"/><circle cx="18" cy="22" r="2.2" fill="#0b1020"/></svg>' },
};
const lkAnonFree = Object.keys(lkAnonMasks).filter(k => lkAnonMasks[k].free);
const lkAnonShop = Object.keys(lkAnonMasks).filter(k => !lkAnonMasks[k].free);

async function lkApi(method, route, body) {
  const headers = { 'Content-Type': 'application/json' };
  if (telegramWebApp?.initData) headers['X-Init-Data'] = telegramWebApp.initData;
  const response = await fetch('/api/locker/' + route, { method, headers, body: body ? JSON.stringify(body) : undefined, signal: AbortSignal.timeout(15000) });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw Object.assign(new Error(data.error || 'error'), { status: response.status, code: data.error });
  return data;
}
async function lkUpload(file) {
  if (file.size > 25 * 1024 * 1024) throw Object.assign(Error('too_large'), { code: 'too_large' });
  const headers = { 'Content-Type': file.type || 'application/octet-stream', 'X-File-Name': encodeURIComponent(file.name || 'file') };
  if (telegramWebApp?.initData) headers['X-Init-Data'] = telegramWebApp.initData;
  const response = await fetch('/api/locker/upload', { method: 'POST', headers, body: file, signal: AbortSignal.timeout(180000) });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw Object.assign(Error(data.error || 'error'), { code: data.error });
  return data.media;
}
function lkProfilePayload() {
  const c = typeof cv3Card === 'function' ? cv3Card() : {};
  return {
    name: s.name, emoji: c.emoji, photo: c.photo || '', number: c.number, position: c.position || s.answers?.[2], team: c.team || s.team,
    theme: c.theme, bio: s.lockerBio || '', mode: s.lockerMode === 'anon' ? 'anon' : 'real',
    anonName: s.lockerAnonName || 'Аноним', anonEmoji: s.lockerAnonEmoji || 'mask-wolf',
  };
}
function lkStats() {
  const checkins = liteEnsure().checkins, days = cv3DayKeys(30);
  return {
    streak: s.streak, xp: s.xp, tasks: Object.keys(s.completed || {}).length + Object.keys(ensureAcademy().done || {}).length,
    routine7: Math.round(cv3DayKeys(7).reduce((a, d) => a + cv3RoutinePct(d), 0) / 7), checkins30: days.filter(d => checkins[d]).length,
  };
}
function lkError(error) {
  const map = { telegram_required: 'Писать можно из Telegram', too_many_posts: 'Слишком часто — подожди немного', empty_post: 'Пустое сообщение', locker_not_configured: 'Раздевалка ещё не на сервере', too_large: 'Файл больше 25 МБ', bad_type: 'Такой файл нельзя отправить', forbidden: 'Нет доступа' };
  return map[error.code] || (error.name === 'TimeoutError' || error instanceof TypeError ? 'Нет связи' : 'Не получилось');
}
async function lkSync() {
  if (!lkCanWrite() || locker.synced) return;
  locker.synced = true;
  await lkApi('POST', 'stats', { profile: lkProfilePayload(), stats: lkStats(), hidden: !!s.lockerHidden }).catch(() => { locker.synced = false; });
}
async function lkLoad(force = false) {
  if (locker.loading && !force) return;
  locker.loading = true;
  try {
    await lkSync();
    if (locker.tab === 'chat') {
      const [chat, stories] = await Promise.all([lkApi('GET', 'chat'), lkApi('GET', 'stories')]);
      const first = locker.messages === null;
      const changed = JSON.stringify(chat.messages) !== JSON.stringify(locker.messages) || JSON.stringify(stories.rings) !== JSON.stringify(locker.stories);
      locker.messages = chat.messages; locker.stories = stories.rings; locker.error = '';
      locker.loading = false;
      if (changed) lkPaintChat(first);
      return;
    }
    if (locker.tab === 'league') locker.league[locker.metric] = await lkApi('GET', 'league?metric=' + locker.metric);
    if (locker.tab === 'profile') locker.me = await lkApi('GET', 'me');
    locker.error = '';
  } catch (error) {
    locker.error = lkError(error);
    locker.messages ??= []; locker.stories ??= [];
    if (locker.tab === 'league') locker.league[locker.metric] ??= { top: [], total: 0, me: null };
    if (locker.tab === 'profile') locker.me ??= { profile: null, posts: [] };
  }
  locker.loading = false;
  if (current === 'locker' && !activeModal) render();
}

/* ---------- Chat ---------- */
function lkTime(t) { return new Date(t).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' }); }
function lkDay(t) {
  const d = new Date(t), today = new Date(), y = new Date(); y.setDate(today.getDate() - 1);
  if (d.toDateString() === today.toDateString()) return 'Сегодня';
  if (d.toDateString() === y.toDateString()) return 'Вчера';
  return d.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' });
}
function lkSize(n) { return n > 1048576 ? (n / 1048576).toFixed(1) + ' МБ' : Math.max(1, Math.round(n / 1024)) + ' КБ'; }
function lkLinkify(text) {
  return esc(text).replace(/https:\/\/[^\s<]+/g, url => `<a href="${url}" target="_blank" rel="noopener noreferrer">${url}</a>`);
}
function lkAva(a, size = 34) {
  if (!a.anonymous && a.photo) {
    return `<span class="lk-ava has-photo theme-${esc(a.theme || 'ice')}" style="--s:${size}px"><img src="${esc(a.photo)}" alt=""></span>`;
  }
  if (a.anonymous && lkAnonMasks[a.emoji]) {
    return `<span class="lk-ava is-anon is-mask" style="--s:${size}px" title="${esc(lkAnonMasks[a.emoji].label)}">${lkAnonMasks[a.emoji].svg}</span>`;
  }
  return `<span class="lk-ava ${a.anonymous ? 'is-anon' : 'theme-' + esc(a.theme || 'ice')}" style="--s:${size}px">${esc(a.emoji || '🏒')}</span>`;
}
const lkNameColor = name => ['#e5533d', '#d98a00', '#2f9e44', '#1c7ed6', '#7048e8', '#c2255c', '#0c8599'][[...String(name)].reduce((a, ch) => a + ch.charCodeAt(0), 0) % 7];
function lkBody(m) {
  if (m.deleted) return `<p class="lk-text is-deleted">Сообщение удалено</p>`;
  const media = m.media;
  let html = '';
  if (m.kind === 'photo' && media) html += `<img class="lk-photo" src="${esc(media.url)}" alt="" loading="lazy" data-action="lk-view-photo" data-value="${esc(media.url)}">`;
  if (m.kind === 'gif' && media) html += `<img class="lk-gif" src="${esc(media.url)}" alt="GIF" loading="lazy">`;
  if (m.kind === 'video' && media) html += `<video class="lk-video" src="${esc(media.url)}" controls playsinline preload="metadata"></video>`;
  if (m.kind === 'file' && media) html += `<a class="lk-file" href="${esc(media.url)}" download="${esc(media.name)}"><span>${lkI('file', 22)}</span><span><b>${esc(media.name)}</b><small>${lkSize(media.size)} · скачать</small></span></a>`;
  if (m.kind === 'voice' && media) html += `<div class="lk-voice"><span>${lkI('mic', 18)}</span><audio controls preload="metadata" src="${esc(media.url)}"></audio></div>`;
  if (m.kind === 'sticker') html += lkStickerSvg(m.sticker);
  if (m.kind === 'poll' && m.poll) {
    const p = m.poll;
    html += `<div class="lk-poll"><small>Опрос · ${p.total} ${cv3Plural(p.total, 'голос', 'голоса', 'голосов')}</small><b>${esc(p.question)}</b>${p.options.map((o, i) => {
      const pct = p.total ? Math.round(o.count / p.total * 100) : 0;
      return `<button class="lk-poll__opt ${o.mine ? 'is-mine' : ''} ${p.voted ? 'is-shown' : ''}" data-action="lk-vote" data-value="${esc(p.id)}:${i}"><i style="width:${p.voted ? pct : 0}%"></i><span>${esc(o.label)}</span>${p.voted ? `<em>${pct}%</em>` : ''}</button>`;
    }).join('')}</div>`;
  }
  if (m.kind === 'challenge' && m.challenge) html += `<div class="lk-challenge"><small>${lkI('sword', 14)} Вызов</small><p>${esc(m.text)}</p><button class="${m.challenge.mine ? 'is-on' : ''}" data-action="lk-accept" data-value="${esc(m.id)}">${m.challenge.mine ? 'Ты в деле ✓' : 'Принять вызов'}${m.challenge.accepted ? ` · ${m.challenge.accepted}` : ''}</button></div>`;
  if (m.text && ['text', 'photo', 'video', 'gif', 'file'].includes(m.kind)) html += `<p class="lk-text">${lkLinkify(m.text)}</p>`;
  return html;
}
function lkMessage(m, first, last) {
  const bare = (m.kind === 'sticker' || m.kind === 'gif') && !m.reply && !m.deleted;
  const name = m.author?.name || 'Игрок';
  const who = m.author?.uid ? `data-action="lk-open-profile" data-value="${esc(m.author.uid)}"` : '';
  const ava = m.author ? { ...m.author, photo: m.author.photo } : {};
  const meta = `<span class="lk-meta ${bare ? 'is-out' : ''}">${lkTime(m.createdAt)}${m.mine ? ' <i>✓✓</i>' : ''}</span>`;
  return `<div class="lk-row ${m.mine ? 'is-mine' : ''} ${last ? 'is-last' : ''}" data-id="${esc(m.id)}">
    ${m.mine ? '' : `<span class="lk-row__ava">${last ? `<button class="lk-ava-btn" ${who} aria-label="${esc(name)}">${lkAva(ava, 34)}</button>` : ''}</span>`}
    <div class="lk-col">
      <div class="lk-bubble ${bare ? 'is-bare' : ''} ${first ? 'is-first' : ''} ${last ? 'is-tail' : ''}" data-msg="${esc(m.id)}">
        ${!m.mine && first ? `<b class="lk-name" style="color:${lkNameColor(name)}">${esc(name)}${m.author.number ? ` <em>#${esc(m.author.number)}</em>` : ''}</b>` : ''}
        ${m.reply ? `<div class="lk-quote" data-action="lk-jump" data-value="${esc(m.reply.id)}"><b>${esc(m.reply.name)}</b><span>${esc(m.reply.text).slice(0, 90)}</span></div>` : ''}
        ${lkBody(m)}
        ${bare ? '' : meta}
      </div>
      ${bare ? meta : ''}
      ${m.reactions?.length ? `<div class="lk-reacts">${m.reactions.map(r => `<button class="${r.mine ? 'is-mine' : ''}" data-action="lk-react" data-value="${esc(m.id)}|${r.emoji}">${r.emoji} ${r.count}</button>`).join('')}</div>` : ''}
    </div>
  </div>`;
}
function lkMessagesHtml() {
  const list = locker.messages;
  if (list === null) return `<div class="lk-skeleton"><i></i><i class="is-r"></i><i></i></div>`;
  if (!list.length) return `<div class="lk-empty"><span>${lkStickerSvg('a-gg')}</span><b>Здесь пока тихо</b><p>${esc(locker.error || 'Напиши первым — привет команде!')}</p></div>`;
  let html = '', day = '';
  list.forEach((m, i) => {
    const d = lkDay(m.createdAt);
    if (d !== day) { html += `<div class="lk-day"><span>${d}</span></div>`; day = d; }
    const prev = list[i - 1], next = list[i + 1];
    const same = (a, b) => a && b && a.mine === b.mine && a.author?.name === b.author?.name && lkDay(a.createdAt) === lkDay(b.createdAt) && Math.abs(a.createdAt - b.createdAt) < 5 * 60e3;
    html += lkMessage(m, !same(prev, m), !same(m, next));
  });
  return (locker.error ? `<p class="lk-note is-warn">${esc(locker.error)}</p>` : '') + html;
}
function lkStoriesHtml() {
  const rings = locker.stories || [];
  const mine = rings.find(r => r.mine);
  const seen = new Set(s.lockerSeen || []);
  const me = lkProfilePayload();
  const myAva = { emoji: me.mode === 'anon' ? me.anonEmoji : me.emoji, photo: me.mode === 'anon' ? '' : me.photo, theme: me.theme, anonymous: me.mode === 'anon' };
  return `<div class="lk-stories" aria-label="Истории">
    <div class="lk-story is-me">
      <button class="lk-story__ring ${mine ? 'has-story' : ''}" data-action="${mine ? 'lk-story-open' : 'lk-story-add'}" data-value="me" aria-label="${mine ? 'Моя история' : 'Добавить историю'}">${lkAva(myAva, 58)}</button>
      ${lkCanWrite() ? `<button class="lk-story__plus" data-action="lk-story-add" aria-label="Добавить историю">${lkI('plus', 14)}</button>` : ''}
      <small>${mine ? 'Моя история' : 'Добавить'}</small>
    </div>
    ${rings.filter(r => !r.mine).map(r => {
      const unseen = r.items.some(it => !seen.has(it.id));
      return `<div class="lk-story"><button class="lk-story__ring ${unseen ? 'is-new' : 'is-seen'}" data-action="lk-story-open" data-value="${esc(r.key)}">${lkAva(r.author, 58)}</button><small>${esc(r.author.name)}</small></div>`;
    }).join('')}
  </div>`;
}
function lkPanelHtml() {
  if (!locker.panel) return '';
  const tab = locker.panelTab;
  const shop = `<button class="lk-panel__upload is-shop" data-action="lk-shop-toast" data-value="${tab}"><span>${lkI('lock', 18)}</span><span>Пак в ASA Game</span></button>`;
  const grid = tab === 'emoji'
    ? `<div class="lk-panel__emoji">${lkEmojis.map(e => `<button data-action="lk-emoji" data-value="${e}">${e}</button>`).join('')}${shop}</div>`
    : tab === 'stickers'
      ? `<div class="lk-panel__stickers">${lkStickers.map(st => `<button data-action="lk-sticker" data-value="${st[0]}" aria-label="${esc(st[1])}">${lkStickerSvg(st[0])}</button>`).join('')}<button class="lk-panel__upload" data-action="lk-shop-toast" data-value="make-sticker">${lkI('plus', 20)}<span>Свой стикер</span></button>${shop}</div>`
      : `<div class="lk-panel__stickers">${lkAnimated.map(st => `<button data-action="lk-sticker" data-value="${st[0]}">${lkStickerSvg(st[0])}</button>`).join('')}<button class="lk-panel__upload" data-action="lk-pick" data-value="gif">${lkI('plus', 20)}<span>Свой GIF</span></button>${shop}</div>`;
  return `<div class="lk-panel">
    <div class="lk-panel__head">
      <div class="lk-panel__tabs">${[['emoji', 'Эмодзи'], ['stickers', 'Стикеры'], ['gif', 'GIF']].map(([k, l]) => `<button class="${tab === k ? 'is-on' : ''}" data-action="lk-panel-tab" data-value="${k}">${l}</button>`).join('')}</div>
      <button class="lk-panel__close" data-action="lk-panel-close" aria-label="Закрыть">${lkI('close', 18)}</button>
    </div>
    ${grid}
  </div>`;
}
function lkComposerHtml() {
  if (!lkCanWrite()) return `<div class="lk-compose is-readonly"><p>${icon('info', 15)} Читать можно здесь. Писать — из Telegram-бота ASA.</p></div>`;
  const anon = s.lockerMode === 'anon';
  return `<div class="lk-compose">
    ${locker.reply ? `<div class="lk-replybar">${lkI('reply', 18)}<span><b>${esc(locker.reply.name)}</b><small>${esc(locker.reply.text).slice(0, 80)}</small></span><button data-action="lk-reply-cancel" aria-label="Отменить ответ">${lkI('close', 16)}</button></div>` : ''}
    <button class="lk-asme" data-action="lk-identity">${anon ? lkI('mask', 14) : ''}<span>Пишешь как <b>${esc(anon ? (s.lockerAnonName || 'Аноним') : (s.name || 'Игрок'))}</b></span><em>сменить</em></button>
    <div class="lk-compose__row">
      <button class="lk-cbtn" data-action="lk-attach" aria-label="Прикрепить">${lkI('clip')}</button>
      <div class="lk-input"><textarea id="lk-draft" rows="1" maxlength="4000" placeholder="Сообщение">${esc(locker.draft || '')}</textarea><button class="lk-cbtn ${locker.panel ? 'is-on' : ''}" data-action="lk-panel" aria-label="Эмодзи и стикеры">${lkI('smile')}</button></div>
      <button class="lk-send" data-action="lk-send" aria-label="Отправить" ${locker.busy ? 'disabled' : ''}>${lkI('send', 20)}</button>
    </div>
    ${lkPanelHtml()}
  </div>`;
}
function lkChatHtml() {
  return `${lkStoriesHtml()}<div id="lk-msgs" class="lk-msgs">${lkMessagesHtml()}</div>${lkComposerHtml()}`;
}
function lkNearBottom() { const el = document.scrollingElement; return el.scrollHeight - el.scrollTop - innerHeight < 220; }
function lkToBottom() { requestAnimationFrame(() => { const el = document.scrollingElement; el.scrollTop = el.scrollHeight; }); }
function lkPaintChat(stick = false) {
  if (current !== 'locker' || locker.tab !== 'chat' || locker.other || activeModal) return;
  const box = $('#lk-msgs');
  if (!box) { render(); lkToBottom(); return; }
  const near = stick || lkNearBottom();
  box.innerHTML = lkMessagesHtml();
  const stories = $('.lk-stories');
  if (stories) stories.outerHTML = lkStoriesHtml();
  if (near) lkToBottom();
}

/* ---------- Profile (Instagram-like) ---------- */
function lkProfileHtml(view, own) {
  if (own && !lkCanWrite()) return `<div class="lk-empty"><span>${lkStickerSvg('asa')}</span><b>Профиль ведётся из Telegram</b><p>Открой Club через бота, чтобы публиковать фото и вести профиль.</p></div>`;
  if (!view) return `<div class="lk-skeleton"><i></i><i></i></div>`;
  const p = view.profile || lkProfilePayload(), posts = view.posts || [];
  const anon = p.mode === 'anon';
  const name = anon ? (p.anonName || p.name || 'Аноним') : (p.name || s.name);
  const ava = { emoji: anon ? (p.anonEmoji || p.emoji) : p.emoji, photo: anon ? '' : (p.photo || ''), theme: p.theme, anonymous: anon };
  return `<section class="lk-ig">
    ${own ? '' : `<button class="lk-back" data-action="lk-close-profile">${icon('back', 16)} К чату</button>`}
    <header class="lk-ig__head">
      ${lkAva(ava, 84)}
      <div class="lk-ig__counts">
        <div><b>${posts.length}</b><small>${cv3Plural(posts.length, 'пост', 'поста', 'постов')}</small></div>
        <div><b>${(view.stats?.xp ?? (own ? s.xp : 0)).toLocaleString('ru-RU')}</b><small>XP</small></div>
        <div><b>${view.stats?.streak ?? (own ? s.streak : 0)}</b><small>серия</small></div>
      </div>
    </header>
    <div class="lk-ig__bio">
      <b>${esc(name)}${!anon && p.number ? ` <em>#${esc(p.number)}</em>` : ''}</b>
      ${!anon && (p.position || p.team) ? `<small>${esc([p.position, p.team].filter(Boolean).join(' · '))}</small>` : ''}
      ${p.bio ? `<p>${esc(p.bio)}</p>` : own ? `<p class="is-muted">Расскажи о себе — позиция, цели, команда.</p>` : ''}
    </div>
    ${own ? `<div class="lk-ig__actions">${actionBtn('Редактировать', 'lk-edit-profile', 'secondary')}${actionBtn(`${lkI('plus', 16)} Новый пост`, 'lk-pick', 'primary', 'post')}</div>` : ''}
    <div class="lk-ig__tabbar">${lkI('grid', 20)}</div>
    ${posts.length ? `<div class="lk-ig__grid">${posts.map(post => `<button data-action="lk-post-open" data-value="${esc(post.id)}">${post.media?.kind === 'video' ? `<video src="${esc(post.media.url)}" muted playsinline preload="metadata"></video><i>▶</i>` : `<img src="${esc(post.media?.url || '')}" alt="" loading="lazy">`}</button>`).join('')}</div>` : `<div class="lk-ig__none">${lkI('photo', 34)}<b>${own ? 'Поделись первым фото' : 'Пока нет постов'}</b>${own ? '<p>Тренировка, экипировка, победа — всё, чем гордишься.</p>' : ''}</div>`}
  </section>`;
}
function lkLeagueHtml() {
  const data = locker.league[locker.metric];
  const chips = `<div class="cv3-chips-row">${lkMetrics.map(([k, l]) => `<button class="cv3-fchip ${locker.metric === k ? 'is-on' : ''}" data-action="lk-metric" data-value="${k}">${l}</button>`).join('')}</div>`;
  if (!data) return chips + `<div class="lk-skeleton"><i></i><i></i></div>`;
  return chips + `${data.me ? `<div class="lk-myrank"><div><small>Твоё место</small><b>${data.me.rank}</b><span>из ${data.total}</span></div><div><small>Очки</small><b>${data.me.value}</b></div></div>` : ''}
    ${data.top.length ? `<ol class="lk-league">${data.top.map(r => `<li class="${r.me ? 'is-me' : ''}"><span class="lk-rank">${r.rank}</span>${lkAva({ emoji: r.emoji }, 34)}<span class="lk-who"><b>${esc(r.name)}</b>${r.team ? `<small>${esc(r.team)}</small>` : ''}</span><b class="lk-val">${r.value}</b></li>`).join('')}</ol>` : `<div class="lk-empty"><b>Лига пока пустая</b><p>${esc(locker.error || 'Появится, когда атлеты начнут заходить.')}</p></div>`}`;
}
views.locker = views['13'] = () => {
  if (locker.tab === 'profile') locker.tab = 'chat';
  const need = locker.tab === 'chat' ? locker.messages === null : locker.tab === 'league' ? !locker.league[locker.metric] : false;
  if (need && !locker.loading) setTimeout(() => lkLoad(), 0);
  const body = locker.other ? lkProfileHtml(locker.other, false)
    : locker.tab === 'chat' ? lkChatHtml() : lkLeagueHtml();
  return `<section class="page lk-page is-${locker.other ? 'profile' : locker.tab}">
    <header class="lk-head"><h1>Раздевалка</h1></header>
    <div class="lk-tabs" role="tablist">${[['chat', 'Чат'], ['league', 'Лиги']].map(([k, l]) => `<button role="tab" aria-selected="${locker.tab === k && !locker.other}" class="${locker.tab === k && !locker.other ? 'is-on' : ''}" data-action="lk-tab" data-value="${k}">${l}</button>`).join('')}</div>
    ${body}
  </section>`;
};

/* ---------- Stories viewer ---------- */
const lkStory = { ring: null, i: 0, timer: null };
function lkAgo(time) {
  const m = Math.round((Date.now() - time) / 60000);
  return m < 1 ? 'сейчас' : m < 60 ? m + ' мин' : Math.round(m / 60) + ' ч';
}
function lkStoryClose() {
  clearTimeout(lkStory.timer);
  $('#lk-story-root')?.remove();
  lkStory.ring = null;
  lkPaintChat();
}
function lkStoryShow() {
  clearTimeout(lkStory.timer);
  const ring = lkStory.ring, item = ring?.items[lkStory.i];
  if (!item) { lkStoryClose(); return; }
  const seen = new Set(s.lockerSeen || []);
  if (!seen.has(item.id)) { seen.add(item.id); s.lockerSeen = [...seen].slice(-400); persist(); if (!ring.mine && lkCanWrite()) lkApi('POST', `stories/${item.id}/view`).catch(() => {}); }
  let root = $('#lk-story-root');
  if (!root) { root = document.createElement('div'); root.id = 'lk-story-root'; root.className = 'product'; document.body.append(root); }
  const video = item.media?.kind === 'video';
  root.innerHTML = `<div class="lk-sv" role="dialog" aria-label="История">
    <div class="lk-sv__bars">${ring.items.map((_, i) => `<i class="${i < lkStory.i ? 'is-done' : i === lkStory.i ? 'is-now' : ''}"><b style="animation-duration:${video ? 15 : 6}s"></b></i>`).join('')}</div>
    <header class="lk-sv__head">${lkAva(ring.author, 34)}<span><b>${esc(ring.author.name)}</b><small>${lkAgo(item.createdAt)}</small></span>
      ${ring.mine ? `<button data-action="lk-story-del" data-value="${esc(item.id)}" aria-label="Удалить">${lkI('trash', 20)}</button>` : ''}
      <button data-action="lk-story-close" aria-label="Закрыть">${lkI('close', 24)}</button></header>
    <div class="lk-sv__media">${video ? `<video src="${esc(item.media.url)}" autoplay playsinline></video>` : `<img src="${esc(item.media?.url || '')}" alt="">`}</div>
    ${item.text ? `<p class="lk-sv__text">${esc(item.text)}</p>` : ''}
    ${ring.mine ? `<div class="lk-sv__views">${lkI('eye', 16)} ${item.views || 0}</div>` : ''}
    <button class="lk-sv__nav is-prev" data-action="lk-story-prev" aria-label="Назад"></button>
    <button class="lk-sv__nav is-next" data-action="lk-story-next" aria-label="Дальше"></button>
  </div>`;
  const v = root.querySelector('video');
  if (v) v.onended = () => lkStoryStep(1);
  else lkStory.timer = setTimeout(() => lkStoryStep(1), 6000);
}
function lkStoryStep(dir) {
  const rings = locker.stories || [];
  lkStory.i += dir;
  if (lkStory.i < 0) lkStory.i = 0;
  if (lkStory.i >= lkStory.ring.items.length) {
    const next = rings[rings.indexOf(lkStory.ring) + 1];
    if (next && !next.mine) { lkStory.ring = next; lkStory.i = 0; } else { lkStoryClose(); return; }
  }
  lkStoryShow();
}

let lkVoice = { rec: null, chunks: [], stream: null };
async function lkStartVoice() {
  if (!lkCanWrite()) { toast('Голосовые — из Telegram'); return; }
  if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
    toast('Микрофон недоступен в этом браузере'); return;
  }
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    const mime = MediaRecorder.isTypeSupported('audio/webm;codecs=opus') ? 'audio/webm;codecs=opus'
      : MediaRecorder.isTypeSupported('audio/webm') ? 'audio/webm'
      : MediaRecorder.isTypeSupported('audio/mp4') ? 'audio/mp4' : '';
    const rec = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined);
    lkVoice = { rec, chunks: [], stream, started: Date.now() };
    rec.ondataavailable = e => { if (e.data?.size) lkVoice.chunks.push(e.data); };
    rec.start(250);
    lkSheet(`<h2>Голосовое</h2>
      <div class="lk-voice-rec"><span class="lk-voice-rec__dot"></span><b id="lk-voice-sec">0:00</b><small>Идёт запись…</small></div>
      <div class="lk-voice-actions">
        <button class="btn secondary" data-action="lk-voice-cancel">Отмена</button>
        ${actionBtn('Отправить', 'lk-voice-send')}
      </div>`);
    const tick = () => {
      const el = $('#lk-voice-sec');
      if (!el || !lkVoice.rec) return;
      const s = Math.floor((Date.now() - lkVoice.started) / 1000);
      el.textContent = Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
      if (lkVoice.rec) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  } catch {
    toast('Нет доступа к микрофону');
  }
}
function lkStopVoice() {
  const { rec, stream } = lkVoice;
  stream?.getTracks()?.forEach(tr => tr.stop());
  if (rec && rec.state !== 'inactive') try { rec.stop(); } catch {}
}
async function lkSendVoice() {
  const { rec, chunks } = lkVoice;
  if (!rec) return;
  await new Promise(resolve => {
    if (rec.state === 'inactive') resolve();
    else { rec.onstop = resolve; try { rec.stop(); } catch { resolve(); } }
  });
  lkVoice.stream?.getTracks()?.forEach(tr => tr.stop());
  const type = rec.mimeType || 'audio/webm';
  const blob = new Blob(chunks, { type });
  lkVoice = { rec: null, chunks: [], stream: null };
  if (blob.size < 400) { toast('Слишком коротко'); closeModal(); return; }
  const file = new File([blob], 'voice.' + (type.includes('mp4') ? 'm4a' : 'webm'), { type });
  try {
    const media = await lkUpload(file);
    const { message } = await lkApi('POST', 'chat', { kind: 'voice', media: media.id, profile: lkProfilePayload(), replyTo: locker.reply?.id });
    locker.messages = [...(locker.messages || []), message];
    locker.reply = null;
    closeModal(); render(); lkToBottom();
  } catch (error) { toast(lkError(error)); }
}

/* ---------- Sheets ---------- */
function lkSheet(html) { modal(`<div class="cv3-sheet lk-sheet">${html}</div>`, 'locker'); }
function lkMessageMenu(id) {
  const m = (locker.messages || []).find(x => x.id === id);
  if (!m || m.deleted) return;
  lkSheet(`<div class="lk-menu__reacts">${lkReactions.map(e => `<button data-action="lk-react" data-value="${esc(id)}|${e}">${e}</button>`).join('')}</div>
    <div class="lk-menu">
      ${lkCanWrite() ? `<button data-action="lk-reply" data-value="${esc(id)}">${lkI('reply', 20)}<span>Ответить</span></button>` : ''}
      ${m.text ? `<button data-action="lk-copy" data-value="${esc(id)}">${lkI('copy', 20)}<span>Копировать текст</span></button>` : ''}
      ${m.mine ? `<button class="is-danger" data-action="lk-delete" data-value="${esc(id)}">${lkI('trash', 20)}<span>Удалить</span></button>` : ''}
    </div>`);
}
function lkAttachSheet() {
  lkSheet(`<h2>Отправить</h2><div class="lk-attach">
    ${[['media', 'photo', 'Фото или видео', '#1c7ed6'], ['file', 'file', 'Файл', '#7048e8'], ['voice', 'mic', 'Голосовое', '#e03131'], ['poll', 'poll', 'Опрос', '#2f9e44'], ['challenge', 'sword', 'Вызов', '#e5533d'], ['stickers', 'sticker', 'Стикер', '#d98a00'], ['gif', 'smile', 'GIF', '#0c8599']]
      .map(([k, ic, l, c]) => `<button data-action="lk-attach-pick" data-value="${k}"><span style="background:${c}">${lkI(ic, 24)}</span><small>${l}</small></button>`).join('')}
  </div>`);
}
function lkMaskBtn(id) {
  const m = lkAnonMasks[id];
  if (!m) return '';
  const on = (s.lockerAnonEmoji || 'mask-wolf') === id;
  if (!m.free) {
    return `<button type="button" class="lk-mask is-locked" data-action="lk-anon-shop" data-value="${id}" aria-label="${esc(m.label)} · ${m.price} монет">${m.svg}<i>${lkI('lock', 14)}</i><small>${m.price}</small></button>`;
  }
  return `<button type="button" class="lk-mask ${on ? 'is-on' : ''}" data-action="lk-anon-emoji" data-value="${id}" aria-label="${esc(m.label)}">${m.svg}</button>`;
}
function lkIdentitySheet() {
  const anon = s.lockerMode === 'anon', c = cv3Card();
  lkSheet(`<h2>Как тебя видят</h2>
    <div class="lk-ident">
      <button type="button" class="${!anon ? 'is-on' : ''}" data-action="lk-mode" data-value="real">${lkAva({ emoji: c.emoji, photo: c.photo, theme: c.theme }, 44)}<span><b>${esc(s.name || 'Игрок')}</b><small>Настоящее имя и карточка</small></span></button>
      <button type="button" class="${anon ? 'is-on' : ''}" data-action="lk-mode" data-value="anon" id="lk-ident-anon">${lkAva({ emoji: s.lockerAnonEmoji || 'mask-wolf', anonymous: true }, 44)}<span><b id="lk-ident-anon-name">${esc(s.lockerAnonName || 'Аноним')}</b><small>Вымышленный ник</small></span></button>
    </div>
    <div class="lk-ident-real" ${anon ? 'hidden' : ''}>
      <div class="lk-card-preview">${c.photo ? `<img src="${esc(c.photo)}" alt="">` : `<span>${esc(c.emoji || '🏒')}</span>`}
        <div><b>${esc(s.name || 'Игрок')}${c.number ? ` · #${esc(c.number)}` : ''}</b><small>${esc([c.position || s.answers?.[2] || 'Игрок', c.team || s.team].filter(Boolean).join(' · '))}</small></div>
      </div>
      <p class="lk-hint">Имя, фото и номер берутся из карточки атлета.</p>
      ${goBtn('Настроить карточку', 'card-edit', 'secondary wide')}
    </div>
    <div class="lk-ident-anon" ${!anon ? 'hidden' : ''}>
      <label class="form-label" for="lk-anon-name">Ник для анонима</label>
      <input id="lk-anon-name" class="field" maxlength="40" value="${esc(s.lockerAnonName || '')}" placeholder="Например, Ночной волк" autocomplete="off">
      <p class="lk-hint">Бесплатные маски · ещё можно купить за монеты ASA Game</p>
      <div class="lk-anon-masks" id="lk-anon-masks">${lkAnonFree.map(lkMaskBtn).join('')}</div>
      <div class="lk-anon-masks is-shop">${lkAnonShop.map(lkMaskBtn).join('')}</div>
    </div>
    ${actionBtn('Готово', 'lk-identity-save')}`);
  $('#lk-anon-name')?.addEventListener('input', e => {
    const nameEl = $('#lk-ident-anon-name');
    if (nameEl) nameEl.textContent = e.target.value.trim() || 'Аноним';
  });
}
function lkRefreshIdentity() {
  const root = $('#modal-root .lk-sheet');
  if (!root) { lkIdentitySheet(); return; }
  const anon = s.lockerMode === 'anon';
  root.querySelectorAll('.lk-ident > button').forEach(btn => btn.classList.toggle('is-on', btn.dataset.value === (anon ? 'anon' : 'real')));
  root.querySelector('.lk-ident-real')?.toggleAttribute('hidden', anon);
  root.querySelector('.lk-ident-anon')?.toggleAttribute('hidden', !anon);
  const anonAva = root.querySelector('#lk-ident-anon .lk-ava');
  if (anonAva) anonAva.outerHTML = lkAva({ emoji: s.lockerAnonEmoji || 'mask-wolf', anonymous: true }, 44);
  const nameEl = $('#lk-ident-anon-name');
  if (nameEl) nameEl.textContent = ($('#lk-anon-name')?.value.trim() || s.lockerAnonName || 'Аноним');
  const box = $('#lk-anon-masks');
  if (box) box.innerHTML = lkAnonFree.map(lkMaskBtn).join('');
}
function lkEditProfileSheet() {
  lkSheet(`<h2>Профиль</h2>
    <label class="form-label" for="lk-bio">О себе</label>
    <textarea id="lk-bio" class="field" rows="3" maxlength="280" placeholder="Позиция, цели, команда">${esc(s.lockerBio || '')}</textarea>
    <button class="lk-asme is-block" data-action="lk-identity"><span>Режим: <b>${s.lockerMode === 'anon' ? 'анонимно' : 'своё имя'}</b></span><em>сменить</em></button>
    <p class="lk-hint">Имя, номер и аватар берутся из твоей карточки игрока.</p>
    ${goBtn('Редактировать карточку', 'card-edit', 'secondary wide')}
    ${actionBtn('Сохранить', 'lk-bio-save')}`);
}

/* ---------- Files ---------- */
function lkPickFile(kind) {
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = ['media', 'story', 'post'].includes(kind) ? 'image/*,video/*' : kind === 'gif' ? 'image/gif' : '';
  if (kind === 'media') input.multiple = true;
  input.onchange = () => lkHandleFiles(kind, [...input.files]);
  input.click();
}
async function lkHandleFiles(kind, files) {
  if (!files.length) return;
  if (kind === 'story' || kind === 'post') { lkPreviewSheet(kind, files[0]); return; }
  locker.busy = true; toast(files.length > 1 ? `Отправляю файлы: ${files.length}` : 'Отправляю…');
  try {
    for (const file of files) {
      const media = await lkUpload(file);
      const text = files.length === 1 ? ($('#lk-draft')?.value || locker.draft || '').trim() : '';
      const { message } = await lkApi('POST', 'chat', { kind: kind === 'file' ? 'file' : media.kind, media: media.id, text, replyTo: locker.reply?.id, profile: lkProfilePayload() });
      locker.messages = [...(locker.messages || []), message];
      if (text) locker.draft = '';
      locker.reply = null;
    }
  } catch (error) { toast(lkError(error)); }
  locker.busy = false; locker.panel = ''; render(); lkToBottom();
}
let lkPending = null;
function lkPreviewSheet(kind, file) {
  lkPending = { kind, file, url: URL.createObjectURL(file) };
  const video = file.type.startsWith('video/');
  lkSheet(`<h2>${kind === 'story' ? 'История на 24 часа' : 'Новый пост'}</h2>
    <div class="lk-preview">${video ? `<video src="${lkPending.url}" controls playsinline></video>` : `<img src="${lkPending.url}" alt="">`}</div>
    <textarea id="lk-caption" class="field" rows="2" maxlength="${kind === 'story' ? 200 : 1000}" placeholder="${kind === 'story' ? 'Подпись (необязательно)' : 'Описание'}"></textarea>
    ${actionBtn(kind === 'story' ? 'Опубликовать историю' : 'Опубликовать', 'lk-publish')}`);
}

/* ---------- Events ---------- */
document.addEventListener('input', e => {
  if (e.target.id === 'lk-draft') {
    locker.draft = e.target.value;
    e.target.style.height = 'auto'; e.target.style.height = Math.min(140, e.target.scrollHeight) + 'px';
  }
});
document.addEventListener('keydown', e => {
  if (e.target.id === 'lk-draft' && e.key === 'Enter' && !e.shiftKey && matchMedia('(pointer:fine)').matches) { e.preventDefault(); handleAction('lk-send', ''); }
});
document.addEventListener('click', e => {
  const bubble = e.target.closest('.lk-bubble');
  if (!bubble || e.target.closest('a,button,video,[data-action]')) return;
  lkMessageMenu(bubble.dataset.msg);
});
setInterval(() => {
  if (current === 'locker' && locker.tab === 'chat' && !locker.other && !document.hidden && !activeModal && !lkStory.ring && !locker.loading) lkLoad();
}, 5000);

const lkPrevAction = handleAction;
handleAction = async function (a, v, el) {
  if (!a.startsWith('lk-')) return lkPrevAction(a, v, el);
  const post = async body => {
    locker.busy = true;
    try {
      const { message } = await lkApi('POST', 'chat', { ...body, replyTo: locker.reply?.id, profile: lkProfilePayload() });
      locker.messages = [...(locker.messages || []), message]; locker.reply = null;
      return true;
    } catch (error) { toast(lkError(error)); return false; } finally { locker.busy = false; }
  };
  const update = message => { locker.messages = (locker.messages || []).map(m => m.id === message.id ? message : m); };
  switch (a) {
    case 'lk-tab': locker.tab = v === 'league' ? 'league' : 'chat'; locker.other = null; locker.panel = ''; render(); scrollTo(0, 0); lkLoad(true); return;
    case 'lk-metric': locker.metric = v; render(); lkLoad(true); return;
    case 'lk-panel': locker.panel = locker.panel ? '' : 'on'; render(); lkToBottom(); return;
    case 'lk-panel-close': locker.panel = ''; render(); return;
    case 'lk-panel-tab': locker.panelTab = v; render(); lkToBottom(); return;
    case 'lk-shop-toast': toast(v === 'make-sticker' ? 'Свои стикеры скоро в ASA Game за монеты' : 'Доп. паки эмодзи, стикеров и GIF — в ASA Game за монеты'); return;
    case 'lk-emoji': { const t = $('#lk-draft'); locker.draft = (t?.value ?? locker.draft ?? '') + v; if (t) t.value = locker.draft; return; }
    case 'lk-attach': lkAttachSheet(); return;
    case 'lk-attach-pick':
      closeModal();
      if (v === 'media' || v === 'file') { lkPickFile(v); return; }
      if (v === 'voice') { lkStartVoice(); return; }
      if (v === 'stickers' || v === 'gif') { locker.panel = 'on'; locker.panelTab = v; render(); lkToBottom(); return; }
      if (v === 'poll') {
        lkSheet(`<h2>Опрос</h2><input id="lk-poll-q" class="field" maxlength="200" placeholder="Вопрос">
          <div id="lk-poll-opts">${[1, 2, 3].map(n => `<input class="field lk-poll-opt" maxlength="80" placeholder="Вариант ${n}${n > 2 ? ' · необяз.' : ''}">`).join('')}</div>
          <button class="link-inline" data-action="lk-poll-more">+ Ещё вариант</button><p id="lk-error" class="error-text"></p>${actionBtn('Отправить опрос', 'lk-poll-send')}`);
      }
      if (v === 'challenge') {
        lkSheet(`<h2>Бросить вызов</h2><p class="lk-hint">Кто примет — нажмёт «Принять вызов».</p><textarea id="lk-challenge" class="field" rows="3" maxlength="400" placeholder="Например: 100 бросков до пятницы. Кто со мной?"></textarea>
          <div class="lk-chal-ideas">${['100 бросков до пятницы', '7 дней ложусь до 23:00', 'Планка 3 минуты', '2 литра воды каждый день'].map(t => `<button data-action="lk-chal-idea" data-value="${esc(t)}">${esc(t)}</button>`).join('')}</div>${actionBtn('Бросить вызов', 'lk-challenge-send')}`);
      }
      return;
    case 'lk-pick': lkPickFile(v); return;
    case 'lk-chal-idea': { const t = $('#lk-challenge'); if (t) t.value = v; return; }
    case 'lk-poll-more': { const box = $('#lk-poll-opts'); if (box && box.children.length < 6) box.insertAdjacentHTML('beforeend', `<input class="field lk-poll-opt" maxlength="80" placeholder="Вариант ${box.children.length + 1} · необяз.">`); return; }
    case 'lk-send': {
      const text = ($('#lk-draft')?.value ?? locker.draft ?? '').trim();
      if (!text) return;
      if (await post({ kind: 'text', text })) { locker.draft = ''; render(); lkToBottom(); $('#lk-draft')?.focus(); }
      return;
    }
    case 'lk-sticker': if (await post({ kind: 'sticker', sticker: v })) { locker.panel = ''; render(); lkToBottom(); } return;
    case 'lk-poll-send': {
      const question = ($('#lk-poll-q')?.value || '').trim();
      const options = [...document.querySelectorAll('.lk-poll-opt')].map(x => x.value.trim()).filter(Boolean);
      if (!question || options.length < 2) { $('#lk-error').textContent = 'Нужен вопрос и минимум 2 варианта'; return; }
      if (await post({ kind: 'poll', question, options })) { closeModal(); render(); lkToBottom(); }
      return;
    }
    case 'lk-challenge-send': {
      const text = ($('#lk-challenge')?.value || '').trim();
      if (text && await post({ kind: 'challenge', text })) { closeModal(); render(); lkToBottom(); }
      return;
    }
    case 'lk-react': {
      const [id, emoji] = v.split('|');
      closeModal();
      if (!lkCanWrite()) { toast('Реакции — из Telegram'); return; }
      try { update((await lkApi('POST', `chat/${id}/react`, { emoji })).message); lkPaintChat(); } catch (error) { toast(lkError(error)); }
      return;
    }
    case 'lk-vote': {
      const [id, i] = v.split(':');
      if (!lkCanWrite()) { toast('Голосовать можно из Telegram'); return; }
      try {
        const { poll } = await lkApi('POST', `polls/${id}/vote`, { option: Number(i) });
        locker.messages = (locker.messages || []).map(m => m.poll?.id === id ? { ...m, poll } : m); lkPaintChat();
      } catch (error) { toast(lkError(error)); }
      return;
    }
    case 'lk-accept':
      if (!lkCanWrite()) { toast('Принять вызов можно из Telegram'); return; }
      try { update((await lkApi('POST', `chat/${v}/accept`)).message); lkPaintChat(); } catch (error) { toast(lkError(error)); }
      return;
    case 'lk-reply': {
      const m = (locker.messages || []).find(x => x.id === v);
      closeModal();
      if (m) locker.reply = { id: m.id, name: m.author.name, text: m.text || { photo: 'Фото', video: 'Видео', file: m.media?.name || 'Файл', gif: 'GIF', sticker: 'Стикер', poll: 'Опрос', voice: 'Голосовое', challenge: 'Вызов' }[m.kind] || '' };
      render(); lkToBottom(); $('#lk-draft')?.focus(); return;
    }
    case 'lk-reply-cancel': locker.reply = null; render(); return;
    case 'lk-copy': {
      const m = (locker.messages || []).find(x => x.id === v); closeModal();
      try { await navigator.clipboard.writeText(m?.text || ''); toast('Скопировано'); } catch { toast('Не удалось скопировать'); }
      return;
    }
    case 'lk-delete': closeModal(); try { update((await lkApi('DELETE', `chat/${v}`)).message); lkPaintChat(); } catch (error) { toast(lkError(error)); } return;
    case 'lk-jump': document.querySelector(`.lk-row[data-id="${CSS.escape(v)}"]`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }); return;
    case 'lk-view-photo': modal(`<div class="lk-photo-view"><img src="${esc(v)}" alt=""></div>`, 'locker'); return;
    case 'lk-identity': lkIdentitySheet(); return;
    case 'lk-mode':
      s.lockerAnonName = $('#lk-anon-name')?.value.trim() || s.lockerAnonName || '';
      s.lockerMode = v === 'anon' ? 'anon' : 'real';
      persist();
      lkRefreshIdentity();
      return;
    case 'lk-anon-emoji':
      if (!lkAnonMasks[v]?.free) { toast('Эта маска покупается за монеты ASA Game'); return; }
      s.lockerAnonEmoji = v;
      s.lockerAnonName = $('#lk-anon-name')?.value.trim() || s.lockerAnonName || '';
      persist();
      lkRefreshIdentity();
      return;
    case 'lk-anon-shop': toast(`${lkAnonMasks[v]?.label || 'Маска'} — ${lkAnonMasks[v]?.price || '—'} монет в ASA Game`); return;
    case 'lk-voice-cancel': lkStopVoice(); lkVoice = { rec: null, chunks: [], stream: null }; closeModal(); return;
    case 'lk-voice-send': if (el) el.disabled = true; await lkSendVoice(); return;
    case 'lk-identity-save':
      s.lockerAnonName = $('#lk-anon-name')?.value.trim() || s.lockerAnonName || '';
      if (s.lockerMode === 'anon' && !lkAnonMasks[s.lockerAnonEmoji]?.free) s.lockerAnonEmoji = 'mask-wolf';
      persist(); closeModal();
      locker.synced = false; await lkSync(); render();
      toast(s.lockerMode === 'anon' ? `Пишешь как ${s.lockerAnonName || 'Аноним'}` : 'Пишешь под своим именем');
      return;
    case 'lk-edit-profile': lkEditProfileSheet(); return;
    case 'lk-bio-save':
      s.lockerBio = ($('#lk-bio')?.value || '').trim(); persist(); closeModal();
      try { locker.me = await lkApi('POST', 'me', { profile: lkProfilePayload() }); toast('Профиль сохранён'); } catch (error) { toast(lkError(error)); }
      render(); return;
    case 'lk-publish': {
      if (!lkPending) return;
      const { kind, file } = lkPending, caption = ($('#lk-caption')?.value || '').trim();
      if (el) el.disabled = true;
      try {
        const media = await lkUpload(file);
        if (kind === 'story') locker.stories = (await lkApi('POST', 'stories', { media: media.id, text: caption, profile: lkProfilePayload() })).rings;
        else locker.me = await lkApi('POST', 'me/posts', { media: media.id, caption, profile: lkProfilePayload() });
        URL.revokeObjectURL(lkPending.url); lkPending = null;
        closeModal(); render(); toast(kind === 'story' ? 'История опубликована на 24 часа' : 'Пост опубликован');
      } catch (error) { toast(lkError(error)); if (el) el.disabled = false; }
      return;
    }
    case 'lk-story-add': if (!lkCanWrite()) { toast('Истории — из Telegram'); return; } lkPickFile('story'); return;
    case 'lk-story-open': {
      const ring = (locker.stories || []).find(r => v === 'me' ? r.mine : r.key === v);
      if (!ring) return;
      lkStory.ring = ring; lkStory.i = ring.mine ? 0 : Math.max(0, ring.items.findIndex(it => !(s.lockerSeen || []).includes(it.id)));
      lkStoryShow(); return;
    }
    case 'lk-story-close': lkStoryClose(); return;
    case 'lk-story-next': lkStoryStep(1); return;
    case 'lk-story-prev': lkStoryStep(-1); return;
    case 'lk-story-del':
      try { locker.stories = (await lkApi('DELETE', `stories/${v}`)).rings; } catch (error) { toast(lkError(error)); }
      lkStoryClose(); return;
    case 'lk-open-profile':
      locker.other = { profile: null, posts: [] }; render(); scrollTo(0, 0);
      try { locker.other = await lkApi('GET', `profiles/${v}`); } catch (error) { toast(lkError(error)); locker.other = null; }
      render(); return;
    case 'lk-close-profile': locker.other = null; render(); lkToBottom(); return;
    case 'lk-post-open': {
      const view = locker.other || locker.me, p = view?.posts?.find(x => x.id === v);
      if (!p) return;
      modal(`<div class="lk-post">${p.media?.kind === 'video' ? `<video src="${esc(p.media.url)}" controls playsinline></video>` : `<img src="${esc(p.media?.url || '')}" alt="">`}
        <div class="lk-post__bar"><button class="${p.liked ? 'is-on' : ''}" data-action="lk-like" data-value="${esc(p.id)}">${lkI('heart', 22)} ${p.likes}</button><small>${esc(new Date(p.createdAt).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' }))}</small>${p.mine ? `<button data-action="lk-post-del" data-value="${esc(p.id)}" aria-label="Удалить">${lkI('trash', 20)}</button>` : ''}</div>
        ${p.caption ? `<p>${esc(p.caption)}</p>` : ''}</div>`, 'locker');
      return;
    }
    case 'lk-like':
      if (!lkCanWrite()) { toast('Лайки — из Telegram'); return; }
      try {
        const { post: p } = await lkApi('POST', `posts-ig/${v}/like`);
        for (const view of [locker.me, locker.other]) if (view?.posts) view.posts = view.posts.map(x => x.id === p.id ? p : x);
        closeModal(); handleAction('lk-post-open', v);
      } catch (error) { toast(lkError(error)); }
      return;
    case 'lk-post-del': try { locker.me = await lkApi('DELETE', `posts-ig/${v}`); } catch (error) { toast(lkError(error)); } closeModal(); render(); return;
  }
};
const lkPriorActive = productActive;
productActive = () => current === 'locker' || current === '13' ? 'locker' : lkPriorActive();
