// Раздевалка: чат как в Telegram, истории на 24 часа, профиль как в Instagram, лиги.
Object.assign(extraNames, { locker: 'Раздевалка' });
const locker = {
  tab: 'chat', messages: null, stories: null, me: null, other: null, league: {}, metric: 'discipline',
  error: '', loading: false, synced: false, draft: '', reply: null, panel: '', panelTab: 'emoji', busy: false,
  packs: null, packsAdmin: false, packId: 'asa-core',
  feed: null, online: {}, mention: '', unreadAt: 0, fab: false,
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
  cam: '<path d="M15 10 20 7v10l-5-3"/><rect x="3" y="7" width="13" height="10" rx="2"/>',
  music: '<path d="M9 18V6l12-2v12"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>',
  type: '<path d="M4 6h16M12 6v14M8 20h8"/>',
  flip: '<path d="M16 4h4v4M20 4 14 10M8 20H4v-4M4 20l6-6"/>',
  at: '<circle cx="12" cy="12" r="9.5"/><path d="M16 12a4 4 0 1 1-1.2-2.9V14a2 2 0 0 0 3.5 1.3"/>',
  pin: '<path d="M12 17v5M8 3h8l-1 7h3l-6 6-6-6h3Z"/>',
  lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
};
const lkI = (name, size = 22) => `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${lkSvg[name]}</svg>`;

function lkStickerKey(id) {
  const anim = lkAnimated.find(x => x[0] === id);
  return anim ? anim[1] : id;
}
function lkPackSticker(id) {
  for (const pack of locker.packs || []) {
    const st = (pack.stickers || []).find(x => x.id === id);
    if (st) return st;
  }
  return null;
}
function lkStickerUrl(id) {
  const key = lkStickerKey(id);
  const packSt = lkPackSticker(id) || lkPackSticker(key);
  if (packSt?.url) return packSt.url;
  return (typeof lkStickerUrls !== 'undefined' && (lkStickerUrls[key] || lkStickerUrls[id])) || '';
}
function lkStickerLabel(id) {
  const key = lkStickerKey(id);
  return lkPackSticker(id)?.label || lkPackSticker(key)?.label || lkStickers.find(x => x[0] === key)?.[1] || id;
}
function lkStickerSvg(id) {
  const anim = lkAnimated.find(x => x[0] === id);
  const key = anim ? anim[1] : id;
  const url = lkStickerUrl(id) || lkStickerUrl(key);
  const label = lkStickerLabel(id);
  if (url) return `<span class="lk-st ${anim ? 'is-' + anim[2] : ''}"><img src="${esc(url)}" alt="${esc(label)}" width="150" height="150" decoding="async"></span>`;
  return `<span class="lk-st is-fallback" aria-label="${esc(label)}">${esc(label)}</span>`;
}
async function lkBlobFromUrl(url, name) {
  const res = await fetch(url);
  if (!res.ok) throw Object.assign(Error('bad_type'), { code: 'bad_type' });
  const blob = await res.blob();
  const type = blob.type && blob.type !== 'application/octet-stream' ? blob.type : 'image/png';
  return new File([blob], name, { type });
}
async function lkSendSticker(id) {
  if (!lkCanWrite()) { toast('Стикеры — из Telegram'); return; }
  if (locker.busy) return;
  const key = lkStickerKey(id);
  const url = lkStickerUrl(id) || lkStickerUrl(key);
  locker.busy = true; render();
  try {
    let mediaId = null;
    if (url) {
      const file = await lkBlobFromUrl(url, (key || id) + '.png');
      mediaId = (await lkUpload(file)).id;
    }
    const body = { kind: 'sticker', sticker: String(id).replace(/[^\w-]/g, '') || key, profile: lkProfilePayload(), replyTo: locker.reply?.id };
    if (mediaId) body.media = mediaId;
    const { message } = await lkApi('POST', 'chat', body);
    locker.messages = [...(locker.messages || []), message]; lkCacheChat(locker.messages);
    locker.reply = null;
  } catch (error) { toast(lkError(error)); }
  finally { locker.busy = false; render(); lkToBottom(); }
}
async function lkLoadPacks(force = false) {
  if (!force && locker.packs) return locker.packs;
  try {
    const data = await lkApi('GET', 'stickers');
    locker.packs = data.packs || [];
    locker.packsAdmin = !!data.admin;
    if (!locker.packs.some(p => p.id === locker.packId)) locker.packId = locker.packs[0]?.id || 'asa-core';
  } catch { locker.packs ??= []; }
  return locker.packs;
}
function lkRefreshComposeRight() {
  const row = document.querySelector('.lk-compose__row');
  if (!row || lkRec.active) return;
  const has = !!(locker.draft || '').trim();
  const right = has
    ? `<button class="lk-send" data-action="lk-send" aria-label="Отправить" ${locker.busy ? 'disabled' : ''}>${lkI('send', 20)}</button>`
    : `<button class="lk-cbtn is-recbtn" data-action="lk-rec-tap" aria-label="${(s.lockerRecMode || 'voice') === 'circle' ? 'Кружок · зажми' : 'Голосовое · зажми'}">${lkI((s.lockerRecMode || 'voice') === 'circle' ? 'cam' : 'mic')}</button>`;
  [...row.querySelectorAll('.lk-send, .is-circle, .is-mic, .is-recbtn')].forEach(n => n.remove());
  row.insertAdjacentHTML('beforeend', right);
}

const lkAnonMasks = {
  'mask-wolf': { free: true, label: 'Волк', art: 'wolf' },
  'mask-fox': { free: true, label: 'Лис', art: 'fox' },
  'mask-bear': { free: true, label: 'Медведь', art: 'bear' },
  'mask-hawk': { free: true, label: 'Ястреб', art: 'hawk' },
  'mask-mask': { free: true, label: 'Маска', art: 'mask' },
  'mask-tiger': { free: false, price: 120, label: 'Тигр' },
  'mask-ghost': { free: false, price: 90, label: 'Тень' },
  'mask-ninja': { free: false, price: 150, label: 'Ниндзя' },
  'mask-shark': { free: false, price: 110, label: 'Акула' },
};
const lkAnonFree = Object.keys(lkAnonMasks).filter(k => lkAnonMasks[k].free);
const lkAnonShop = Object.keys(lkAnonMasks).filter(k => !lkAnonMasks[k].free);

async function lkApi(method, route, body) {
  const headers = { 'Content-Type': 'application/json' };
  if (telegramWebApp?.initData) headers['X-Init-Data'] = telegramWebApp.initData;
  if (s.staffCode) headers['X-Staff-Code'] = s.staffCode;
  const response = await fetch('/api/locker/' + route, { method, headers, body: body ? JSON.stringify(body) : undefined, signal: AbortSignal.timeout(15000) });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw Object.assign(new Error(data.error || 'error'), { status: response.status, code: data.error });
  return data;
}
async function lkUpload(file) {
  if (file.size > 25 * 1024 * 1024) throw Object.assign(Error('too_large'), { code: 'too_large' });
  const headers = { 'Content-Type': file.type || 'application/octet-stream', 'X-File-Name': encodeURIComponent(file.name || 'file') };
  if (telegramWebApp?.initData) headers['X-Init-Data'] = telegramWebApp.initData;
  if (s.staffCode) headers['X-Staff-Code'] = s.staffCode;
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
    parent: s.parent || '', age: s.answers?.[1] || '', answers: Array.isArray(s.answers) ? s.answers.slice(0, 12) : [],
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
  const map = { telegram_required: 'Писать можно из Telegram', too_many_posts: 'Слишком часто — подожди немного', empty_post: 'Пустое сообщение', locker_not_configured: 'Раздевалка ещё не на сервере', too_large: 'Файл больше 25 МБ', bad_type: 'Такой файл нельзя отправить', forbidden: 'Нет доступа', staff_only: 'Нужен доступ тренера' };
  return map[error.code] || (error.name === 'TimeoutError' || error instanceof TypeError ? 'Нет связи' : 'Не получилось');
}
async function lkSync() {
  if (!lkCanWrite() || locker.synced) return;
  locker.synced = true;
  await lkApi('POST', 'stats', { profile: lkProfilePayload(), stats: lkStats(), hidden: !!s.lockerHidden }).catch(() => { locker.synced = false; });
}
function lkCacheChat(messages) {
  try {
    if (!Array.isArray(messages)) return;
    localStorage.setItem('asa-locker-chat-v1', JSON.stringify({ at: Date.now(), messages: messages.slice(-400) }));
  } catch {}
}
function lkCachedChat() {
  try {
    const raw = JSON.parse(localStorage.getItem('asa-locker-chat-v1') || 'null');
    return Array.isArray(raw?.messages) ? raw.messages : null;
  } catch { return null; }
}
async function lkLoad(force = false) {
  if (locker.loading && !force) return;
  locker.loading = true;
  try {
    await lkSync();
    if (locker.tab === 'chat') {
      if (locker.messages === null) {
        const cached = lkCachedChat();
        if (cached?.length) { locker.messages = cached; locker.loading = false; lkPaintChat(true); locker.loading = true; }
      }
      const [chat, stories] = await Promise.all([lkApi('GET', 'chat?limit=400'), lkApi('GET', 'stories')]);
      const first = locker.messages === null;
      const changed = JSON.stringify(chat.messages) !== JSON.stringify(locker.messages) || JSON.stringify(stories.rings) !== JSON.stringify(locker.stories);
      locker.messages = chat.messages; locker.stories = stories.rings; locker.error = '';
      lkCacheChat(locker.messages);
      locker.loading = false;
      if (changed) lkPaintChat(first);
      const last = (locker.messages || []).at(-1);
      if (last) { s.lockerReadAt = last.createdAt; persist(); }
      return;
    }
    if (locker.tab === 'feed') {
      const data = await lkApi('GET', 'social');
      locker.feed = data.posts || [];
      locker.online = data.online || {};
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
  return esc(text)
    .replace(/https:\/\/[^\s<]+/g, url => `<a href="${url}" target="_blank" rel="noopener noreferrer">${url}</a>`)
    .replace(/(^|[\s(])@([\p{L}\p{N}_.]{2,32})/gu, (_, pre, name) => `${pre}<button class="lk-mention" data-action="lk-mention-open" data-value="${name}">@${name}</button>`);
}
function lkPeople() {
  const map = new Map();
  for (const m of locker.messages || []) {
    if (m.author?.uid && m.author.name && !m.author.anonymous) map.set(m.author.uid, m.author);
  }
  for (const r of locker.stories || []) {
    if (!r.mine && r.author?.name && r.key && r.key !== 'me') map.set(r.key, r.author);
  }
  return [...map.values()];
}
function lkOnlineLabel(uid) {
  const t = locker.online?.[uid];
  if (!t) return '';
  const mins = Math.round((Date.now() - t) / 60000);
  if (mins < 5) return 'в сети';
  if (mins < 60) return 'был(а) ' + mins + ' мин назад';
  if (mins < 1440) return 'был(а) ' + Math.round(mins / 60) + ' ч назад';
  return '';
}
function lkAva(a, size = 34) {
  if (!a.anonymous && a.photo) {
    return `<span class="lk-ava has-photo theme-${esc(a.theme || 'ice')}" style="--s:${size}px"><img src="${esc(a.photo)}" alt=""></span>`;
  }
  const mask = a.anonymous && lkAnonMasks[a.emoji];
  if (mask?.art) {
    return `<span class="lk-ava is-anon is-mask" style="--s:${size}px;--mask:var(--mask-${mask.art})" title="${esc(mask.label)}"></span>`;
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
  if (m.kind === 'voice' && media) html += `<button class="lk-voice" data-action="lk-voice-play" data-value="${esc(media.url)}" aria-label="Голосовое"><i class="lk-voice__play">${lkI('mic', 18)}</i><span class="lk-voice__wave" aria-hidden="true"><em></em><em></em><em></em><em></em><em></em><em></em><em></em><em></em></span><b class="lk-voice__time">0:00</b><audio preload="metadata" src="${esc(media.url)}" hidden></audio></button>`;
  if (m.kind === 'circle' && media) html += `<button class="lk-circle" data-action="lk-circle-play" data-value="${esc(media.url)}" aria-label="Кружок"><video src="${esc(media.url)}" playsinline muted loop preload="metadata"></video><i>${lkI('cam', 16)}</i></button>`;
  if (m.kind === 'sticker') {
    if (m.media?.url) html += `<span class="lk-st"><img src="${esc(m.media.url)}" alt="" width="150" height="150" decoding="async"></span>`;
    else html += lkStickerSvg(m.sticker);
  }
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
  const bare = (m.kind === 'sticker' || m.kind === 'gif' || m.kind === 'circle') && !m.reply && !m.deleted;
  const name = m.author?.name || 'Игрок';
  const who = m.author?.uid ? `data-action="lk-open-profile" data-value="${esc(m.author.uid)}"` : '';
  const ava = m.author ? { ...m.author, photo: m.author.photo } : {};
  const tick = !m.mine ? '' : m.pending ? ' <i class="is-wait">◷</i>' : m.failed ? ' <i class="is-fail">!</i>' : m.status === 'read' ? ' <i class="is-read">✓✓</i>' : ' <i class="is-sent">✓</i>';
  const meta = `<span class="lk-meta ${bare ? 'is-out' : ''}">${lkTime(m.createdAt)}${tick}</span>`;
  return `<div class="lk-row ${m.mine ? 'is-mine' : ''} ${last ? 'is-last' : ''} ${m.pending ? 'is-pending' : ''} ${m.failed ? 'is-failed' : ''}" data-id="${esc(m.id)}">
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
      ${m.failed ? `<button class="lk-retry" data-action="lk-retry" data-value="${esc(m.id)}">Не отправилось · повторить</button>` : ''}
    </div>
  </div>`;
}
function lkMessagesHtml() {
  const list = locker.messages;
  if (list === null) return `<div class="lk-skeleton"><i></i><i class="is-r"></i><i></i></div>`;
  if (!list.length) return `<div class="lk-empty"><span>${lkStickerSvg('a-gg')}</span><b>Чат раздевалки пуст</b><p>${esc(locker.error || 'Напиши первым или кинь стикер — команда увидит сообщение здесь.')}</p>${lkCanWrite() ? `<ol class="lk-howto"><li>Напиши коротко внизу</li><li>Или открой стикеры</li><li>Истории — сверху, на 24 часа</li></ol>` : '<p class="lk-muted">Писать можно из Telegram-бота Club.</p>'}</div>`;
  const unreadAt = Number(s.lockerReadAt || 0);
  let unreadMark = false;
  if (!locker.unreadAt && unreadAt) {
    const firstNew = list.findIndex(m => !m.mine && m.createdAt > unreadAt);
    if (firstNew > 0) locker.unreadAt = list[firstNew].id;
  }
  let html = '', day = '';
  list.forEach((m, i) => {
    const d = lkDay(m.createdAt);
    if (d !== day) { day = d; html += `<div class="lk-day"><span>${esc(d)}</span></div>`; }
    if (!unreadMark && locker.unreadAt && m.id === locker.unreadAt) {
      unreadMark = true;
      html += `<div class="lk-unread"><span>Новые сообщения</span></div>`;
    }
    const prev = list[i - 1], next = list[i + 1];
    const first = !prev || prev.author?.name !== m.author?.name || prev.mine !== m.mine || m.createdAt - prev.createdAt > 300000;
    const last = !next || next.author?.name !== m.author?.name || next.mine !== m.mine || next.createdAt - m.createdAt > 300000;
    html += lkMessage(m, first, last);
  });
  return html;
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
  const tab = locker.panelTab || 'emoji';
  const packs = locker.packs || [];
  const pack = packs.find(p => p.id === locker.packId) || packs[0];
  if (tab === 'emoji') {
    return `<div class="lk-panel">
      <div class="lk-panel__head">
        <div class="lk-panel__tabs">${[['emoji', 'Эмодзи'], ['stickers', 'Стикеры'], ['gif', 'GIF']].map(([k, l]) => `<button class="${tab === k ? 'is-on' : ''}" data-action="lk-panel-tab" data-value="${k}">${l}</button>`).join('')}</div>
        <button class="lk-panel__close" data-action="lk-panel-close" aria-label="Закрыть">${lkI('close', 18)}</button>
      </div>
      <div class="lk-panel__emoji">${lkEmojis.map(e => `<button data-action="lk-emoji" data-value="${e}">${e}</button>`).join('')}</div>
    </div>`;
  }
  if (tab === 'gif') {
    return `<div class="lk-panel">
      <div class="lk-panel__head">
        <div class="lk-panel__tabs">${[['emoji', 'Эмодзи'], ['stickers', 'Стикеры'], ['gif', 'GIF']].map(([k, l]) => `<button class="${tab === k ? 'is-on' : ''}" data-action="lk-panel-tab" data-value="${k}">${l}</button>`).join('')}</div>
        <button class="lk-panel__close" data-action="lk-panel-close" aria-label="Закрыть">${lkI('close', 18)}</button>
      </div>
      <div class="lk-panel__stickers">${lkAnimated.map(st => `<button data-action="lk-sticker" data-value="${st[0]}">${lkStickerSvg(st[0])}</button>`).join('')}<button class="lk-panel__upload" data-action="lk-pick" data-value="gif">${lkI('plus', 20)}<span>Свой GIF</span></button></div>
    </div>`;
  }
  const stickers = pack?.owned === false
    ? `<div class="lk-panel__locked"><b>${esc(pack?.title || 'Пак')}</b><p>${pack?.price ? pack.price + ' монет ASA Game' : 'Закрытый пак'}</p><button data-action="lk-pack-buy" data-value="${esc(pack?.id || '')}">Открыть пак</button></div>`
    : `<div class="lk-panel__stickers">${(pack?.stickers || lkStickers.map(([id, label]) => ({ id, label }))).map(st => `<button data-action="lk-sticker" data-value="${esc(st.id)}" aria-label="${esc(st.label || st.id)}">${lkStickerSvg(st.id)}</button>`).join('')}${locker.packsAdmin ? `<button class="lk-panel__upload" data-action="lk-pack-add-sticker">${lkI('plus', 20)}<span>Добавить</span></button>` : ''}</div>`;
  return `<div class="lk-panel">
    <div class="lk-panel__head">
      <div class="lk-panel__tabs">${[['emoji', 'Эмодзи'], ['stickers', 'Стикеры'], ['gif', 'GIF']].map(([k, l]) => `<button class="${tab === k ? 'is-on' : ''}" data-action="lk-panel-tab" data-value="${k}">${l}</button>`).join('')}</div>
      <button class="lk-panel__close" data-action="lk-panel-close" aria-label="Закрыть">${lkI('close', 18)}</button>
    </div>
    <div class="lk-panel__packs">${packs.map(pk => `<button class="${pk.id === (pack?.id) ? 'is-on' : ''} ${pk.owned === false ? 'is-lock' : ''}" data-action="lk-pack" data-value="${esc(pk.id)}">${pk.owned === false ? lkI('lock', 12) + ' ' : ''}${esc(pk.title)}${pk.price ? ` · ${pk.price}` : ''}</button>`).join('')}${locker.packsAdmin ? `<button data-action="lk-pack-new">${lkI('plus', 14)} Пак</button>` : ''}</div>
    ${stickers}
  </div>`;
}
function lkComposerHtml() {
  if (!lkCanWrite()) return `<div class="lk-compose is-readonly"><p>${icon('info', 15)} Читать можно здесь. Писать — из Telegram-бота ASA.</p></div>`;
  const anon = s.lockerMode === 'anon';
  if (lkRec.active) {
    const sec = Math.max(0, Math.floor((Date.now() - lkRec.started) / 1000));
    const clock = Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0');
    const locked = !!lkRec.locked;
    const hint = locked ? 'Запись закреплена' : '← отмена · ↑ закрепить';
    if (lkRec.mode === 'circle') {
      return `<div class="lk-compose is-rec is-circle ${locked ? 'is-locked' : 'is-hold'}">
        <div class="lk-circle-rec" id="lk-circle-rec">
          <video id="lk-circle-preview" playsinline muted autoplay></video>
          <div class="lk-circle-rec__ring"><b id="lk-rec-sec">${clock}</b></div>
          <div class="lk-circle-rec__bar">
            <button class="lk-cbtn is-trash" data-action="lk-rec-cancel" aria-label="Отменить">${lkI('trash', 22)}</button>
            <small>${hint}</small>
            ${locked ? `<button class="lk-send is-rec" data-action="lk-rec-send" aria-label="Отправить" ${locker.busy ? 'disabled' : ''}>${lkI('send', 20)}</button>` : `<span class="lk-rec-holdmark">${lkI('cam', 18)}</span>`}
          </div>
        </div>
      </div>`;
    }
    return `<div class="lk-compose is-rec ${locked ? 'is-locked' : 'is-hold'}">
      <div class="lk-recbar">
        <button class="lk-cbtn is-trash" data-action="lk-rec-cancel" aria-label="Отменить">${lkI('trash', 22)}</button>
        <div class="lk-recbar__main"><i class="lk-recbar__dot"></i><b id="lk-rec-sec">${clock}</b><span class="lk-recbar__wave" aria-hidden="true"><em></em><em></em><em></em><em></em><em></em></span><small class="lk-recbar__hint">${hint}</small></div>
        ${locked ? `<button class="lk-send is-rec" data-action="lk-rec-send" aria-label="Отправить" ${locker.busy ? 'disabled' : ''}>${lkI('send', 20)}</button>` : `<span class="lk-rec-holdmark">${lkI('mic', 18)}</span>`}
      </div>
    </div>`;
  }
  const mention = locker.mention;
  const mentionBox = mention ? `<div class="lk-mentions">${lkPeople().filter(p => p.name.toLowerCase().includes(mention.toLowerCase())).slice(0, 6).map(p => `<button data-action="lk-mention-pick" data-value="${esc(p.name)}">${lkAva(p, 28)}<span>${esc(p.name)}</span></button>`).join('') || '<small>Никого не нашли</small>'}</div>` : '';
  return `<div class="lk-compose">
    ${locker.reply ? `<div class="lk-replybar">${lkI('reply', 18)}<span><b>${esc(locker.reply.name)}</b><small>${esc(locker.reply.text).slice(0, 80)}</small></span><button data-action="lk-reply-cancel" aria-label="Отменить ответ">${lkI('close', 16)}</button></div>` : ''}
    <button class="lk-asme" data-action="lk-identity">${anon ? lkI('mask', 14) : ''}<span>Пишешь как <b>${esc(anon ? (s.lockerAnonName || 'Аноним') : (s.name || 'Игрок'))}</b></span><em>сменить</em></button>
    ${mentionBox}
    <div class="lk-compose__row">
      <button class="lk-cbtn" data-action="lk-attach" aria-label="Прикрепить">${lkI('clip')}</button>
      <div class="lk-input"><textarea id="lk-draft" rows="1" maxlength="4000" placeholder="Сообщение">${esc(locker.draft || '')}</textarea><button class="lk-cbtn ${locker.panel ? 'is-on' : ''}" data-action="lk-panel" aria-label="Эмодзи и стикеры">${lkI('smile')}</button></div>
      ${(locker.draft || '').trim()
        ? `<button class="lk-send" data-action="lk-send" aria-label="Отправить" ${locker.busy ? 'disabled' : ''}>${lkI('send', 20)}</button>`
        : `<button class="lk-cbtn is-recbtn" data-action="lk-rec-tap" aria-label="${(s.lockerRecMode || 'voice') === 'circle' ? 'Кружок · зажми' : 'Голосовое · зажми'}">${lkI((s.lockerRecMode || 'voice') === 'circle' ? 'cam' : 'mic')}</button>`}
    </div>
    ${lkPanelHtml()}
  </div>`;
}
function lkChatHtml() {
  return `${lkStoriesHtml()}<div id="lk-msgs" class="lk-msgs">${lkMessagesHtml()}</div>
    <button class="lk-fab ${locker.fab ? 'is-on' : ''}" data-action="lk-to-bottom" aria-label="Вниз">${lkI('send', 18)}</button>
    ${lkComposerHtml()}`;
}
function lkFeedHtml() {
  const posts = locker.feed;
  if (posts === null) return `<div class="lk-skeleton"><i></i><i></i><i></i></div>`;
  if (!posts.length) return `<div class="lk-empty"><span>${lkStickerSvg('goal')}</span><b>Лента пока пустая</b><p>Сюда попадают посты игроков: фото с тренировки, момент матча, короткая мысль.</p>${lkCanWrite() ? `${actionBtn('Сделать пост', 'lk-pick', 'primary', 'post')}<ol class="lk-howto"><li>Выбери фото или видео</li><li>Добавь подпись</li><li>Опубликуй — увидит вся команда</li></ol>` : '<p class="lk-muted">Открой Club через бота, чтобы публиковать.</p>'}</div>`;
  return `<div class="lk-feed">${posts.map(post => {
    const a = post.author || {};
    const online = lkOnlineLabel(post.uid);
    return `<article class="lk-card">
      <header class="lk-card__head">
        <button class="lk-ava-btn" data-action="lk-open-profile" data-value="${esc(post.uid || '')}" aria-label="${esc(a.name || '')}">${lkAva(a, 40)}</button>
        <div><b data-action="lk-open-profile" data-value="${esc(post.uid || '')}">${esc(a.name || 'Игрок')}</b>${online ? `<small class="is-online">${esc(online)}</small>` : `<small>${lkAgo(post.createdAt)}</small>`}</div>
      </header>
      <button class="lk-card__media" data-action="lk-feed-open" data-value="${esc(post.id)}">${post.media?.kind === 'video' ? `<video src="${esc(post.media.url)}" muted playsinline preload="metadata"></video>` : `<img src="${esc(post.media?.url || '')}" alt="" loading="lazy">`}</button>
      <div class="lk-card__bar">
        <button class="${post.liked ? 'is-on' : ''}" data-action="lk-feed-like" data-value="${esc(post.id)}">${lkI('heart', 22)} ${post.likes || 0}</button>
        <button data-action="lk-feed-open" data-value="${esc(post.id)}">${lkI('smile', 20)} Комментарии</button>
      </div>
      ${post.caption ? `<p class="lk-card__cap"><b>${esc(a.name || '')}</b> ${lkLinkify(post.caption)}</p>` : ''}
    </article>`;
  }).join('')}</div>`;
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
      ${!own && locker._profileUid && lkOnlineLabel(locker._profileUid) ? `<small class="is-online">${esc(lkOnlineLabel(locker._profileUid))}</small>` : ''}
      ${p.bio ? `<p>${esc(p.bio)}</p>` : own ? `<p class="is-muted">Расскажи о себе — позиция, цели, команда.</p>` : ''}
    </div>
    ${own
      ? `<div class="lk-ig__actions">${actionBtn('Редактировать', 'lk-edit-profile', 'secondary')}${actionBtn(`${lkI('plus', 16)} Новый пост`, 'lk-pick', 'primary', 'post')}</div>`
      : (lkCanWrite() ? `<div class="lk-ig__actions">${actionBtn('Упомянуть в чате', 'lk-dm', 'primary', name)}</div>` : '')}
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
  if (locker.tab === 'profile') locker.tab = 'feed';
  const need = locker.tab === 'chat' ? locker.messages === null
    : locker.tab === 'feed' ? locker.feed === null
    : locker.tab === 'league' ? !locker.league[locker.metric] : false;
  if (need && !locker.loading) setTimeout(() => lkLoad(), 0);
  const body = locker.other ? lkProfileHtml(locker.other, false)
    : locker.tab === 'chat' ? lkChatHtml()
    : locker.tab === 'feed' ? lkFeedHtml()
    : lkLeagueHtml();
  const staff = !!(s.staffRole || s.adminRole || (typeof accessIsStaff === 'function' && accessIsStaff()));
  const tip = locker.other ? ''
    : locker.tab === 'chat' ? 'Чат команды · пиши, кидай стикеры, смотри истории'
    : locker.tab === 'feed' ? 'Лента · посты игроков на всю команду'
    : 'Лиги · кто держит темп по XP и дисциплине';
  return `<section class="page lk-page is-${locker.other ? 'profile' : locker.tab}">
    <header class="lk-head">
      <div class="lk-head__row"><h1>Раздевалка</h1>${staff ? goBtn('Кабинет', 'staff-desk', 'link-inline') : ''}</div>
      ${tip ? `<p class="lk-head__tip">${tip}</p>` : ''}
    </header>
    <div class="lk-tabs" role="tablist">${[['chat', 'Чат'], ['feed', 'Лента'], ['league', 'Лиги']].map(([k, l]) => `<button role="tab" aria-selected="${locker.tab === k && !locker.other}" class="${locker.tab === k && !locker.other ? 'is-on' : ''}" data-action="lk-tab" data-value="${k}">${l}</button>`).join('')}</div>
    ${body}
  </section>`;
};

/* ---------- Stories viewer ---------- */
const lkStory = { ring: null, i: 0, timer: null, paused: false, hold: 0 };
const lkTracks = [
  ['ice', 'Cold Focus'],
  ['arena', 'Arena Pulse'],
  ['night', 'Night Skate'],
  ['fire', 'Game Fire'],
  ['calm', 'Recovery Calm'],
];
const lkStudio = {
  open: false, step: 'capture', file: null, url: null, video: false,
  caption: '', overlay: { text: '', color: '#fff', x: 50, y: 72 },
  music: null, tool: '', facing: 'user', stream: null, publishing: false,
};
function lkAgo(time) {
  const m = Math.round((Date.now() - time) / 60000);
  return m < 1 ? 'сейчас' : m < 60 ? m + ' мин' : Math.round(m / 60) + ' ч';
}
function lkStoryClose() {
  clearTimeout(lkStory.timer);
  lkStory.paused = false;
  $('#lk-story-root')?.remove();
  lkStory.ring = null;
  lkPaintChat();
}
function lkStoryPause(on) {
  lkStory.paused = on;
  const root = $('#lk-story-root');
  root?.querySelector('.lk-sv')?.classList.toggle('is-paused', on);
  const v = root?.querySelector('video');
  if (v) { if (on) v.pause(); else v.play().catch(() => {}); }
  if (on) clearTimeout(lkStory.timer);
  else if (!v && lkStory.ring) lkStory.timer = setTimeout(() => lkStoryStep(1), 2500);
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
  const ov = item.overlay?.text ? item.overlay : null;
  const music = item.music?.title ? item.music : null;
  root.innerHTML = `<div class="lk-sv" role="dialog" aria-label="История">
    <div class="lk-sv__bars">${ring.items.map((_, i) => `<i class="${i < lkStory.i ? 'is-done' : i === lkStory.i ? 'is-now' : ''}"><b style="animation-duration:${video ? 15 : 6}s"></b></i>`).join('')}</div>
    <header class="lk-sv__head">${lkAva(ring.author, 34)}<span><b>${esc(ring.author.name)}</b><small>${lkAgo(item.createdAt)}</small></span>
      ${ring.mine ? `<button data-action="lk-story-del" data-value="${esc(item.id)}" aria-label="Удалить">${lkI('trash', 20)}</button>` : ''}
      <button data-action="lk-story-close" aria-label="Закрыть">${lkI('close', 24)}</button></header>
    <div class="lk-sv__stage">
      ${video ? `<video src="${esc(item.media.url)}" autoplay playsinline></video>` : `<img src="${esc(item.media?.url || '')}" alt="">`}
      ${ov ? `<div class="lk-sv__overlay" style="left:${ov.x || 50}%;top:${ov.y || 72}%;color:${esc(ov.color || '#fff')}">${esc(ov.text)}</div>` : ''}
      ${music ? `<div class="lk-sv__music">${lkI('music', 14)} ${esc(music.title)}</div>` : ''}
    </div>
    ${item.text ? `<p class="lk-sv__text">${esc(item.text)}</p>` : ''}
    ${ring.mine ? `<button class="lk-sv__views" data-action="lk-story-viewers" data-value="${esc(item.id)}">${lkI('eye', 16)} ${item.views || 0}</button>` : ''}
    ${!ring.mine && lkCanWrite() ? `<form class="lk-sv__reply"><input name="text" maxlength="400" placeholder="Ответить ${esc(ring.author.name)}…" autocomplete="off"><button type="submit" aria-label="Отправить">${lkI('send', 18)}</button></form>` : ''}
    <button class="lk-sv__nav is-prev" data-action="lk-story-prev" aria-label="Назад"></button>
    <button class="lk-sv__nav is-next" data-action="lk-story-next" aria-label="Дальше"></button>
  </div>`;
  const v = root.querySelector('video');
  if (v) v.onended = () => lkStoryStep(1);
  else lkStory.timer = setTimeout(() => lkStoryStep(1), 6000);
  root.querySelector('.lk-sv__reply input')?.addEventListener('focus', () => lkStoryPause(true));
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

function lkStudioStopCam() {
  try { lkStudio.stream?.getTracks().forEach(tr => tr.stop()); } catch {}
  lkStudio.stream = null;
}
function lkStudioClose() {
  lkStudioStopCam();
  if (lkStudio.url) URL.revokeObjectURL(lkStudio.url);
  Object.assign(lkStudio, { open: false, step: 'capture', file: null, url: null, video: false, caption: '', overlay: { text: '', color: '#fff', x: 50, y: 72 }, music: null, tool: '', publishing: false });
  $('#lk-studio-root')?.remove();
}
function lkStudioOpen() {
  if (!lkCanWrite()) { toast('Истории — из Telegram'); return; }
  lkStoryClose();
  lkStudioClose();
  lkStudio.open = true;
  lkStudio.step = 'capture';
  lkStudioRender();
  lkStudioStartCam().catch(() => {});
}
async function lkStudioStartCam() {
  lkStudioStopCam();
  if (!navigator.mediaDevices?.getUserMedia) return;
  try {
    lkStudio.stream = await navigator.mediaDevices.getUserMedia({
      audio: false,
      video: { facingMode: lkStudio.facing, width: { ideal: 1080 }, height: { ideal: 1920 } },
    });
    const video = $('#lk-studio-cam');
    if (video) { video.srcObject = lkStudio.stream; await video.play().catch(() => {}); }
  } catch {
    lkStudio.stream = null;
  }
}
function lkStudioUseFile(file) {
  if (!file) return;
  if (lkStudio.url) URL.revokeObjectURL(lkStudio.url);
  lkStudioStopCam();
  lkStudio.file = file;
  lkStudio.url = URL.createObjectURL(file);
  lkStudio.video = file.type.startsWith('video/');
  lkStudio.step = 'edit';
  lkStudio.tool = '';
  lkStudioRender();
}
function lkStudioSnap() {
  const video = $('#lk-studio-cam');
  if (!video || !lkStudio.stream) { toast('Камера недоступна — возьми фото из галереи'); return; }
  const canvas = document.createElement('canvas');
  const w = video.videoWidth || 720, h = video.videoHeight || 1280;
  canvas.width = w; canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (lkStudio.facing === 'user') { ctx.translate(w, 0); ctx.scale(-1, 1); }
  ctx.drawImage(video, 0, 0, w, h);
  canvas.toBlob(blob => {
    if (!blob) { toast('Не удалось сделать кадр'); return; }
    lkStudioUseFile(new File([blob], `story-${Date.now()}.jpg`, { type: 'image/jpeg' }));
  }, 'image/jpeg', 0.92);
}
function lkStudioRender() {
  let root = $('#lk-studio-root');
  if (!root) { root = document.createElement('div'); root.id = 'lk-studio-root'; root.className = 'product'; document.body.append(root); }
  const colors = ['#fff', '#29d4ee', '#ff5a36', '#ffe08a', '#7cf5d3', '#ff3d6e'];
  if (lkStudio.step === 'capture') {
    root.innerHTML = `<div class="lk-studio lk-snap" role="dialog" aria-label="Новая история">
      <button class="lk-snap__x" data-action="lk-studio-close" aria-label="Закрыть">${lkI('close', 22)}</button>
      <button class="lk-snap__flip" data-action="lk-studio-flip" aria-label="Камера">${lkI('flip', 20)}</button>
      <div class="lk-snap__cam">
        <video id="lk-studio-cam" class="lk-studio__cam ${lkStudio.facing === 'user' ? 'is-mirror' : ''}" autoplay muted playsinline></video>
      </div>
      <div class="lk-snap__dock">
        <button class="lk-snap__gallery" data-action="lk-studio-gallery" aria-label="Галерея">${lkI('photo', 22)}</button>
        <button class="lk-snap__shutter" data-action="lk-studio-snap" aria-label="Снять"></button>
        <span class="lk-snap__spacer"></span>
      </div>
      <p class="lk-snap__tip">Как в Snapchat: кадр или галерея → текст и музыка → отправить</p>
    </div>`;
    if (lkStudio.stream) {
      const video = $('#lk-studio-cam');
      if (video) { video.srcObject = lkStudio.stream; video.play().catch(() => {}); }
    }
    return;
  }
  const ov = lkStudio.overlay;
  root.innerHTML = `<div class="lk-studio lk-snap is-edit" role="dialog" aria-label="Редактор истории">
    <button class="lk-snap__x" data-action="lk-studio-back" aria-label="Назад">${lkI('close', 22)}</button>
    <div class="lk-snap__stage" id="lk-studio-canvas">
      ${lkStudio.video
        ? `<video src="${esc(lkStudio.url)}" class="lk-studio__media" autoplay muted loop playsinline></video>`
        : `<img src="${esc(lkStudio.url || '')}" class="lk-studio__media" alt="">`}
      ${ov.text || lkStudio.tool === 'text' ? `<button class="lk-studio__overlay ${ov.text ? '' : 'is-ghost'}" data-action="lk-studio-drag" style="left:${ov.x}%;top:${ov.y}%;color:${esc(ov.color)}">${esc(ov.text || 'Текст')}</button>` : ''}
      ${lkStudio.music ? `<div class="lk-studio__music">${lkI('music', 14)} ${esc(lkStudio.music.title)}</div>` : ''}
    </div>
    <aside class="lk-snap__rail">
      <button class="${lkStudio.tool === 'text' ? 'is-on' : ''}" data-action="lk-studio-tool" data-value="text"><b>Aa</b><small>Текст</small></button>
      <button class="${lkStudio.tool === 'music' ? 'is-on' : ''}" data-action="lk-studio-tool" data-value="music">${lkI('music', 18)}<small>Музыка</small></button>
      <button data-action="lk-studio-gallery">${lkI('photo', 18)}<small>Медиа</small></button>
    </aside>
    <button class="lk-snap__send" data-action="lk-studio-publish" ${lkStudio.publishing ? 'disabled' : ''}>${lkStudio.publishing ? '…' : 'Ваша история'} ${lkI('send', 16)}</button>
    ${lkStudio.tool === 'text' ? `<div class="lk-snap__drawer">
      <input id="lk-studio-text" class="lk-snap__input" maxlength="120" placeholder="Напиши текст" value="${esc(ov.text)}">
      <div class="lk-studio__colors">${colors.map(c => `<button data-action="lk-studio-color" data-value="${c}" class="${ov.color === c ? 'is-on' : ''}" style="--c:${c}" aria-label="Цвет"></button>`).join('')}</div>
      <input id="lk-studio-caption" class="lk-snap__input is-cap" maxlength="200" placeholder="Подпись (необязательно)" value="${esc(lkStudio.caption)}">
    </div>` : ''}
    ${lkStudio.tool === 'music' ? `<div class="lk-snap__drawer">
      <div class="lk-studio__tracks">
        <button class="${!lkStudio.music ? 'is-on' : ''}" data-action="lk-studio-music" data-value="">Без музыки</button>
        ${lkTracks.map(([id, title]) => `<button class="${lkStudio.music?.id === id ? 'is-on' : ''}" data-action="lk-studio-music" data-value="${id}">${lkI('music', 16)} ${esc(title)}</button>`).join('')}
      </div>
    </div>` : ''}
  </div>`;
  if (lkStudio.tool === 'text') setTimeout(() => $('#lk-studio-text')?.focus(), 30);
}
async function lkStudioPublish() {
  if (!lkStudio.file || lkStudio.publishing) return;
  lkStudio.publishing = true;
  lkStudioRender();
  try {
    const media = await lkUpload(lkStudio.file);
    const overlay = lkStudio.overlay.text.trim()
      ? { text: lkStudio.overlay.text.trim(), color: lkStudio.overlay.color, x: lkStudio.overlay.x, y: lkStudio.overlay.y }
      : null;
    locker.stories = (await lkApi('POST', 'stories', {
      media: media.id,
      text: lkStudio.caption.trim(),
      overlay,
      music: lkStudio.music,
      profile: lkProfilePayload(),
    })).rings;
    lkStudioClose();
    render();
    toast('История опубликована на 24 часа');
  } catch (error) {
    toast(lkError(error));
    lkStudio.publishing = false;
    lkStudioRender();
  }
}

const lkRec = { active: false, mode: 'voice', rec: null, chunks: [], stream: null, started: 0, busy: false, tick: 0, locked: false };
function lkRecCleanup() {
  cancelAnimationFrame(lkRec.tick);
  try { if (lkRec.rec && lkRec.rec.state !== 'inactive') lkRec.rec.stop(); } catch {}
  lkRec.stream?.getTracks?.().forEach(tr => { try { tr.stop(); } catch {} });
  const preview = $('#lk-circle-preview');
  if (preview) preview.srcObject = null;
  lkRec.active = false; lkRec.rec = null; lkRec.chunks = []; lkRec.stream = null; lkRec.busy = false; lkRec.tick = 0; lkRec.locked = false;
}
function lkRecMime(video) {
  if (video) {
    if (MediaRecorder.isTypeSupported('video/webm;codecs=vp9,opus')) return 'video/webm;codecs=vp9,opus';
    if (MediaRecorder.isTypeSupported('video/webm;codecs=vp8,opus')) return 'video/webm;codecs=vp8,opus';
    if (MediaRecorder.isTypeSupported('video/webm')) return 'video/webm';
    if (MediaRecorder.isTypeSupported('video/mp4')) return 'video/mp4';
    return '';
  }
  if (MediaRecorder.isTypeSupported('audio/webm;codecs=opus')) return 'audio/webm;codecs=opus';
  if (MediaRecorder.isTypeSupported('audio/webm')) return 'audio/webm';
  if (MediaRecorder.isTypeSupported('audio/mp4')) return 'audio/mp4';
  return '';
}
function lkRecTick() {
  const el = $('#lk-rec-sec');
  if (!el || !lkRec.active) return;
  const sec = Math.max(0, Math.floor((Date.now() - lkRec.started) / 1000));
  el.textContent = Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0');
  if (lkRec.mode === 'circle' && sec >= 60) { lkRecFinish(true); return; }
  if (lkRec.mode === 'voice' && sec >= 600) { lkRecFinish(true); return; }
  lkRec.tick = requestAnimationFrame(lkRecTick);
}
async function lkRecStart(mode = 'voice') {
  if (!lkCanWrite()) { toast(mode === 'circle' ? 'Кружки — из Telegram' : 'Голосовые — из Telegram'); return; }
  if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
    toast(mode === 'circle' ? 'Камера недоступна' : 'Микрофон недоступен'); return;
  }
  if (lkRec.active || lkRec.busy || locker.busy) return;
  lkRecCleanup();
  locker.panel = '';
  try {
    const stream = await navigator.mediaDevices.getUserMedia(mode === 'circle'
      ? { audio: true, video: { facingMode: 'user', width: { ideal: 480 }, height: { ideal: 480 } } }
      : { audio: true });
    const mime = lkRecMime(mode === 'circle');
    let rec;
    try { rec = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined); }
    catch { rec = new MediaRecorder(stream); }
    lkRec.active = true; lkRec.mode = mode; lkRec.rec = rec; lkRec.chunks = []; lkRec.stream = stream; lkRec.started = Date.now(); lkRec.busy = false; lkRec.locked = false;
    rec.ondataavailable = e => { if (e.data?.size) lkRec.chunks.push(e.data); };
    rec.onerror = () => { toast('Ошибка записи'); lkRecCleanup(); render(); };
    rec.start(200);
    render();
    if (mode === 'circle') {
      const preview = $('#lk-circle-preview');
      if (preview) { preview.srcObject = stream; preview.muted = true; preview.playsInline = true; preview.play?.().catch(() => {}); }
    }
    lkRec.tick = requestAnimationFrame(lkRecTick);
  } catch (error) {
    lkRecCleanup();
    const name = String(error?.name || '');
    toast(name === 'NotAllowedError' ? 'Нет доступа к ' + (mode === 'circle' ? 'камере' : 'микрофону')
      : name === 'NotFoundError' ? (mode === 'circle' ? 'Камера не найдена' : 'Микрофон не найден')
      : 'Не удалось начать запись');
    render();
  }
}
function lkRecStopBlob() {
  return new Promise(resolve => {
    const { rec, chunks, stream } = lkRec;
    if (!rec) { resolve(null); return; }
    const finish = () => {
      stream?.getTracks?.().forEach(tr => { try { tr.stop(); } catch {} });
      const type = rec.mimeType || (lkRec.mode === 'circle' ? 'video/webm' : 'audio/webm');
      const blob = new Blob(chunks.slice(), { type });
      resolve({ blob, type });
    };
    if (rec.state === 'inactive') finish();
    else {
      rec.onstop = finish;
      try { rec.stop(); } catch { finish(); }
    }
  });
}
async function lkRecFinish(send) {
  if (!lkRec.active || lkRec.busy) return;
  lkRec.busy = true;
  cancelAnimationFrame(lkRec.tick);
  const mode = lkRec.mode;
  const started = lkRec.started;
  const result = await lkRecStopBlob();
  lkRec.active = false; lkRec.rec = null; lkRec.chunks = []; lkRec.stream = null;
  const preview = $('#lk-circle-preview');
  if (preview) preview.srcObject = null;
  if (!send || !result) { lkRec.busy = false; render(); return; }
  const elapsed = Date.now() - started;
  if (elapsed < 500 || result.blob.size < 600) {
    lkRec.busy = false;
    toast('Слишком коротко');
    render();
    return;
  }
  const ext = result.type.includes('mp4') ? (mode === 'circle' ? 'mp4' : 'm4a') : 'webm';
  const file = new File([result.blob], (mode === 'circle' ? 'circle.' : 'voice.') + ext, { type: result.type });
  locker.busy = true;
  render();
  try {
    const media = await lkUpload(file);
    const { message } = await lkApi('POST', 'chat', { kind: mode === 'circle' ? 'circle' : 'voice', media: media.id, profile: lkProfilePayload(), replyTo: locker.reply?.id });
    locker.messages = [...(locker.messages || []), message]; lkCacheChat(locker.messages);
    locker.reply = null;
  } catch (error) { toast(lkError(error)); }
  finally { locker.busy = false; lkRec.busy = false; render(); lkToBottom(); }
}


const lkHold = { timer: 0, startX: 0, startY: 0, armed: false, started: false, cancel: false };
function lkRecMode() { return s.lockerRecMode === 'circle' ? 'circle' : 'voice'; }
function lkRecToggleMode() {
  s.lockerRecMode = lkRecMode() === 'circle' ? 'voice' : 'circle';
  persist();
  lkRefreshComposeRight();
  toast(s.lockerRecMode === 'circle' ? 'Кружки — зажми кнопку' : 'Голосовые — зажми кнопку');
}
function lkHoldReset() {
  clearTimeout(lkHold.timer);
  lkHold.timer = 0; lkHold.armed = false; lkHold.started = false; lkHold.cancel = false;
}
async function lkHoldDown(e, btn) {
  if (!btn || lkRec.active || locker.busy || (locker.draft || '').trim()) return;
  e.preventDefault();
  const pt = e.touches ? e.touches[0] : e;
  lkHold.armed = true; lkHold.started = false; lkHold.cancel = false;
  lkHold.startX = pt.clientX; lkHold.startY = pt.clientY;
  lkHold.timer = setTimeout(async () => {
    if (!lkHold.armed) return;
    lkHold.started = true;
    await lkRecStart(lkRecMode());
  }, 160);
}
async function lkHoldMove(e) {
  if (!lkHold.armed && !lkRec.active) return;
  const pt = e.touches ? e.touches[0] : e;
  if (!pt) return;
  const dx = pt.clientX - lkHold.startX, dy = pt.clientY - lkHold.startY;
  if (dx < -70) {
    lkHold.cancel = true;
    document.querySelector('.lk-compose.is-rec')?.classList.add('is-cancel');
  } else {
    document.querySelector('.lk-compose.is-rec')?.classList.remove('is-cancel');
    lkHold.cancel = false;
  }
  if (dy < -70 && lkRec.active && !lkRec.locked) {
    lkRec.locked = true;
    render();
    if (lkRec.mode === 'circle') {
      const preview = $('#lk-circle-preview');
      if (preview && lkRec.stream) { preview.srcObject = lkRec.stream; preview.play?.().catch(() => {}); }
    }
  }
}
async function lkHoldUp() {
  if (!lkHold.armed && !lkRec.active) return;
  const wasArmed = lkHold.armed, started = lkHold.started, cancel = lkHold.cancel;
  clearTimeout(lkHold.timer); lkHold.timer = 0; lkHold.armed = false;
  if (wasArmed && !started) { lkHoldReset(); lkRecToggleMode(); return; }
  if (!lkRec.active) { lkHoldReset(); return; }
  if (lkRec.locked) { lkHoldReset(); return; }
  lkHoldReset();
  await lkRecFinish(!cancel);
}
document.addEventListener('pointerdown', e => {
  const btn = e.target.closest?.('.lk-cbtn.is-recbtn');
  if (btn) lkHoldDown(e, btn);
}, { passive: false });
document.addEventListener('pointermove', e => { if (lkHold.armed || (lkRec.active && !lkRec.locked)) lkHoldMove(e); }, { passive: true });
document.addEventListener('pointerup', () => lkHoldUp());
document.addEventListener('pointercancel', () => lkHoldUp());
document.addEventListener('contextmenu', e => { if (e.target.closest?.('.lk-cbtn.is-recbtn')) e.preventDefault(); });

/* ---------- Sheets ---------- */
function lkSheet(html) { modal(`<div class="cv3-sheet lk-sheet">${html}</div>`, 'locker'); }
function lkMessageMenu(id) {
  const m = (locker.messages || []).find(x => x.id === id);
  if (!m || m.deleted) return;
  lkSheet(`<div class="lk-menu__reacts">${lkReactions.map(e => `<button data-action="lk-react" data-value="${esc(id)}|${e}">${e}</button>`).join('')}</div>
    <div class="lk-menu">
      ${lkCanWrite() ? `<button data-action="lk-reply" data-value="${esc(id)}">${lkI('reply', 20)}<span>Ответить</span></button>` : ''}
      ${lkCanWrite() ? `<button data-action="lk-forward" data-value="${esc(id)}">${lkI('send', 20)}<span>Переслать в чат</span></button>` : ''}
      ${!m.mine && m.author?.uid ? `<button data-action="lk-open-profile" data-value="${esc(m.author.uid)}">${lkI('eye', 20)}<span>Профиль</span></button>` : ''}
      ${m.text ? `<button data-action="lk-copy" data-value="${esc(id)}">${lkI('copy', 20)}<span>Копировать текст</span></button>` : ''}
      ${m.mine ? `<button class="is-danger" data-action="lk-delete" data-value="${esc(id)}">${lkI('trash', 20)}<span>Удалить</span></button>` : ''}
    </div>`);
}
function lkAttachSheet() {
  lkSheet(`<h2>Отправить</h2><div class="lk-attach">
    ${[['media', 'photo', 'Фото или видео', '#1c7ed6'], ['file', 'file', 'Файл', '#7048e8'], ['poll', 'poll', 'Опрос', '#2f9e44'], ['challenge', 'sword', 'Вызов', '#e5533d'], ['stickers', 'sticker', 'Стикер', '#d98a00'], ['gif', 'smile', 'GIF', '#0c8599']]
      .map(([k, ic, l, c]) => `<button data-action="lk-attach-pick" data-value="${k}"><span style="background:${c}">${lkI(ic, 24)}</span><small>${l}</small></button>`).join('')}
  </div>`);
}
function lkMaskBtn(id) {
  const m = lkAnonMasks[id];
  if (!m) return '';
  const on = (s.lockerAnonEmoji || 'mask-wolf') === id;
  if (!m.free) {
    return `<button type="button" class="lk-mask is-locked" data-action="lk-anon-shop" data-value="${id}" aria-label="${esc(m.label)} · ${m.price} монет"><span class="lk-mask__ph">${esc(m.label[0])}</span><i>${lkI('lock', 14)}</i><small>${m.price}</small></button>`;
  }
  return `<button type="button" class="lk-mask ${on ? 'is-on' : ''}" style="--mask:var(--mask-${m.art})" data-action="lk-anon-emoji" data-value="${id}" aria-label="${esc(m.label)}"></button>`;
}
function lkIdentitySheet() {
  const anon = s.lockerMode === 'anon', c = cv3Card();
  lkSheet(`<h2>Как тебя видят</h2>
    <div class="lk-ident-seg" role="tablist">
      <button type="button" role="tab" class="${!anon ? 'is-on' : ''}" data-action="lk-mode" data-value="real" aria-selected="${!anon}">Настоящее имя</button>
      <button type="button" role="tab" class="${anon ? 'is-on' : ''}" data-action="lk-mode" data-value="anon" aria-selected="${anon}">Аноним</button>
    </div>
    <div class="lk-ident-real" ${anon ? 'hidden' : ''}>
      <div class="lk-card-preview">${c.photo ? `<img src="${esc(c.photo)}" alt="">` : `<span>${esc(c.emoji || '🏒')}</span>`}
        <div><b>${esc(s.name || 'Игрок')}${c.number ? ` · #${esc(c.number)}` : ''}</b><small>${esc([c.position || s.answers?.[2] || 'Игрок', c.team || s.team].filter(Boolean).join(' · ') || 'Данные из карточки атлета')}</small></div>
      </div>
      <p class="lk-hint">Имя, фото и номер берутся из карточки атлета.</p>
      ${goBtn('Настроить карточку', 'card-edit', 'secondary wide')}
    </div>
    <div class="lk-ident-anon" ${!anon ? 'hidden' : ''}>
      <label class="form-label" for="lk-anon-name">Ник</label>
      <input id="lk-anon-name" class="field" maxlength="40" value="${esc(s.lockerAnonName || '')}" placeholder="Например, Ночной волк" autocomplete="off">
      <p class="lk-hint">Выбери маску. Остальные — за монеты ASA Game.</p>
      <div class="lk-anon-masks" id="lk-anon-masks">${lkAnonFree.map(lkMaskBtn).join('')}</div>
      <div class="lk-anon-masks is-shop">${lkAnonShop.map(lkMaskBtn).join('')}</div>
    </div>
    ${actionBtn('Готово', 'lk-identity-save')}`);
}
function lkRefreshIdentity() {
  const root = $('#modal-root .lk-sheet');
  if (!root) { lkIdentitySheet(); return; }
  const anon = s.lockerMode === 'anon';
  const nick = $('#lk-anon-name')?.value;
  root.querySelectorAll('.lk-ident-seg > button').forEach(btn => {
    const on = btn.dataset.value === (anon ? 'anon' : 'real');
    btn.classList.toggle('is-on', on);
    btn.setAttribute('aria-selected', on ? 'true' : 'false');
  });
  root.querySelector('.lk-ident-real')?.toggleAttribute('hidden', anon);
  root.querySelector('.lk-ident-anon')?.toggleAttribute('hidden', !anon);
  const box = $('#lk-anon-masks');
  if (box) box.innerHTML = lkAnonFree.map(lkMaskBtn).join('');
  if (nick != null && $('#lk-anon-name')) $('#lk-anon-name').value = nick;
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
  input.accept = ['media', 'story', 'post'].includes(kind) ? 'image/*,video/*' : kind === 'gif' || kind === 'pack-sticker' ? 'image/png,image/webp,image/jpeg,image/gif' : '';
  if (kind === 'media') input.multiple = true;
  input.onchange = () => lkHandleFiles(kind, [...input.files]);
  input.click();
}
async function lkHandleFiles(kind, files) {
  if (!files.length) return;
  if (kind === 'story') { if (!lkStudio.open) lkStudioOpen(); lkStudioUseFile(files[0]); return; }
  if (kind === 'post') { lkPreviewSheet(kind, files[0]); return; }
  if (kind === 'pack-sticker') {
    const packId = locker.packId;
    if (!packId || packId === 'asa-core') { toast('Выбери свой пак, не ASA Core'); return; }
    locker.busy = true; render();
    try {
      const media = await lkUpload(files[0]);
      const label = (files[0].name || 'Стикер').replace(/\.[^.]+$/, '').slice(0, 40);
      const data = await lkApi('POST', `stickers/packs/${packId}/items`, { media: media.id, label });
      locker.packs = data.packs; locker.packsAdmin = true;
      toast('Стикер добавлен в пак');
    } catch (error) { toast(lkError(error)); }
    finally { locker.busy = false; render(); }
    return;
  }
  locker.busy = true; toast(files.length > 1 ? `Отправляю файлы: ${files.length}` : 'Отправляю…');
  try {
    for (const file of files) {
      const media = await lkUpload(file);
      const text = files.length === 1 ? ($('#lk-draft')?.value || locker.draft || '').trim() : '';
      const { message } = await lkApi('POST', 'chat', { kind: kind === 'file' ? 'file' : media.kind, media: media.id, text, replyTo: locker.reply?.id, profile: lkProfilePayload() });
      locker.messages = [...(locker.messages || []), message]; lkCacheChat(locker.messages);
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


document.addEventListener('pointerdown', e => {
  const stage = e.target.closest?.('#lk-studio-canvas');
  if (stage && e.target.classList?.contains('lk-studio__overlay')) {
    e.preventDefault();
    const rect = stage.getBoundingClientRect();
    const move = ev => {
      lkStudio.overlay.x = Math.round(((ev.clientX - rect.left) / rect.width) * 100);
      lkStudio.overlay.y = Math.round(((ev.clientY - rect.top) / rect.height) * 100);
      e.target.style.left = lkStudio.overlay.x + '%';
      e.target.style.top = lkStudio.overlay.y + '%';
    };
    const up = () => { document.removeEventListener('pointermove', move); document.removeEventListener('pointerup', up); };
    document.addEventListener('pointermove', move);
    document.addEventListener('pointerup', up);
    return;
  }
  if (e.target.closest?.('.lk-sv__nav') || e.target.closest?.('.lk-sv__head')) return;
  if (e.target.closest?.('.lk-sv')) {
    lkStory.hold = setTimeout(() => lkStoryPause(true), 180);
  }
});
document.addEventListener('pointerup', () => {
  if (lkStory.hold) clearTimeout(lkStory.hold);
  if (lkStory.paused) lkStoryPause(false);
});
document.addEventListener('pointercancel', () => {
  if (lkStory.hold) clearTimeout(lkStory.hold);
  if (lkStory.paused) lkStoryPause(false);
});
/* ---------- Events ---------- */
document.addEventListener('input', e => {
  if (e.target.id === 'lk-draft') {
    locker.draft = e.target.value;
    e.target.style.height = 'auto'; e.target.style.height = Math.min(140, e.target.scrollHeight) + 'px';
  }
  if (e.target.id === 'lk-studio-text') {
    lkStudio.overlay.text = e.target.value.slice(0, 120);
    const ov = document.querySelector('.lk-studio__overlay');
    if (ov) {
      ov.textContent = lkStudio.overlay.text || 'Текст';
      ov.classList.toggle('is-ghost', !lkStudio.overlay.text);
    } else if (lkStudio.overlay.text) {
      lkStudioRender();
    }
  }
  if (e.target.id === 'lk-studio-caption') lkStudio.caption = e.target.value.slice(0, 200);
});
document.addEventListener('keydown', e => {
  if (e.target.id === 'lk-draft' && e.key === 'Enter' && !e.shiftKey && matchMedia('(pointer:fine)').matches) { e.preventDefault(); handleAction('lk-send', ''); }
});
const lkTap = { id: '', t: 0, press: 0, x: 0, y: 0, moved: false, swiped: false, bubble: null };
document.addEventListener('pointerdown', e => {
  const bubble = e.target.closest?.('.lk-bubble');
  if (!bubble || e.target.closest('a,button,video,audio,input,textarea,[data-action]')) return;
  if (e.target.closest?.('.lk-cbtn.is-recbtn')) return;
  const id = bubble.dataset.msg;
  const pt = e;
  lkTap.bubble = bubble; lkTap.id = id; lkTap.x = pt.clientX; lkTap.y = pt.clientY; lkTap.moved = false; lkTap.swiped = false;
  clearTimeout(lkTap.press);
  lkTap.press = setTimeout(() => {
    if (!lkTap.moved && lkTap.id === id) {
      lkTap.swiped = true;
      lkMessageMenu(id);
    }
  }, 420);
});
document.addEventListener('pointermove', e => {
  if (!lkTap.bubble) return;
  const dx = e.clientX - lkTap.x, dy = e.clientY - lkTap.y;
  if (Math.abs(dx) > 12 || Math.abs(dy) > 12) { lkTap.moved = true; clearTimeout(lkTap.press); }
  if (dx > 72 && Math.abs(dy) < 48 && !lkTap.swiped && lkCanWrite()) {
    lkTap.swiped = true; clearTimeout(lkTap.press);
    lkTap.bubble.classList.add('is-swipe');
    setTimeout(() => lkTap.bubble?.classList.remove('is-swipe'), 280);
    handleAction('lk-reply', lkTap.id);
    lkTap.bubble = null;
  }
}, { passive: true });
document.addEventListener('pointerup', e => {
  clearTimeout(lkTap.press);
  const bubble = lkTap.bubble;
  const id = lkTap.id;
  const moved = lkTap.moved;
  const swiped = lkTap.swiped;
  lkTap.bubble = null;
  if (!bubble || swiped || moved) return;
  if (e.target.closest?.('a,button,video,audio,input,textarea,[data-action]')) return;
  const now = Date.now();
  if (lkTap._last === id && now - lkTap.t < 320) {
    lkTap._last = ''; lkTap.t = 0;
    handleAction('lk-react', id + '|❤️');
    bubble.classList.add('is-loved');
    setTimeout(() => bubble.classList.remove('is-loved'), 600);
    return;
  }
  lkTap._last = id; lkTap.t = now;
});
document.addEventListener('pointercancel', () => { clearTimeout(lkTap.press); lkTap.bubble = null; });

document.addEventListener('scroll', () => {
  if (current !== 'locker' || locker.tab !== 'chat') return;
  const fab = document.querySelector('.lk-fab');
  if (!fab) return;
  const on = !lkNearBottom();
  locker.fab = on;
  fab.classList.toggle('is-on', on);
}, { passive: true });

document.addEventListener('submit', async e => {
  const form = e.target.closest?.('.lk-sv__reply');
  if (!form) return;
  e.preventDefault();
  const text = (new FormData(form).get('text') || '').toString().trim();
  if (!text || !lkStory.ring) return;
  const name = lkStory.ring.author?.name || 'Игрок';
  const storyId = lkStory.ring.items[lkStory.i]?.id || '';
  lkStoryClose();
  locker.tab = 'chat';
  locker.reply = null;
  locker.draft = (text.startsWith('@') ? text : ('@' + name.replace(/\s+/g, '_') + ' ' + text));
  render();
  lkToBottom();
  await handleAction('lk-send', '');
  // attach soft context in text only; storyId kept for future deep-link
  void storyId;
});

function lkDraftWatch(e) {
  if (e.target?.id !== 'lk-draft' || lkRec.active) return;
  const next = e.target.value;
  const had = !!(locker.draft || '').trim();
  const has = !!next.trim();
  locker.draft = next;
  if (had !== has) lkRefreshComposeRight();
  const at = next.slice(0, e.target.selectionStart || next.length).match(/@([\p{L}\p{N}_.]{0,32})$/u);
  const nextMention = at ? at[1] : '';
  if (nextMention !== locker.mention) {
    locker.mention = nextMention;
    const box = document.querySelector('.lk-compose');
    if (box) {
      const old = box.querySelector('.lk-mentions');
      const html = locker.mention !== '' ? `<div class="lk-mentions">${lkPeople().filter(p => p.name.toLowerCase().includes(locker.mention.toLowerCase())).slice(0, 6).map(p => `<button data-action="lk-mention-pick" data-value="${esc(p.name)}">${lkAva(p, 28)}<span>${esc(p.name)}</span></button>`).join('') || '<small>Никого не нашли</small>'}</div>` : '';
      if (old) old.outerHTML = html || '';
      else if (html) box.querySelector('.lk-asme')?.insertAdjacentHTML('afterend', html);
    }
  }
}
document.addEventListener('input', lkDraftWatch);

setInterval(() => {
  if (current === 'locker' && locker.tab === 'chat' && !locker.other && !document.hidden && !activeModal && !lkStory.ring && !lkStudio.open && !locker.loading) lkLoad();
}, 5000);

const lkPrevAction = handleAction;
handleAction = async function (a, v, el) {
  if (!a.startsWith('lk-')) return lkPrevAction(a, v, el);
  const post = async body => {
    const tempId = 'tmp-' + Date.now();
    const pending = {
      id: tempId, kind: body.kind || 'text', text: body.text || body.question || '', deleted: false,
      createdAt: Date.now(), mine: true, pending: true, status: 'sent',
      author: { name: s.lockerMode === 'anon' ? (s.lockerAnonName || 'Аноним') : (s.name || 'Игрок'), uid: null },
      media: null, sticker: body.sticker || null, reactions: [],
      reply: locker.reply ? { id: locker.reply.id, name: locker.reply.name, text: locker.reply.text } : null,
      poll: null, challenge: body.kind === 'challenge' ? { accepted: 0, mine: true } : null,
    };
    locker.messages = [...(locker.messages || []), pending]; lkCacheChat(locker.messages);
    locker.reply = null;
    locker.busy = true;
    lkPaintChat(); lkToBottom();
    try {
      const { message } = await lkApi('POST', 'chat', { ...body, replyTo: pending.reply?.id, profile: lkProfilePayload() });
      locker.messages = (locker.messages || []).map(m => m.id === tempId ? message : m);
      return true;
    } catch (error) {
      locker.messages = (locker.messages || []).map(m => m.id === tempId ? { ...m, pending: false, failed: true } : m);
      toast(lkError(error));
      return false;
    } finally { locker.busy = false; lkPaintChat(); }
  };
  const update = message => { locker.messages = (locker.messages || []).map(m => m.id === message.id ? message : m); };
  switch (a) {
    case 'lk-tab':
      locker.tab = v === 'league' ? 'league' : v === 'feed' ? 'feed' : 'chat';
      locker.other = null; locker.panel = ''; locker.unreadAt = 0;
      render(); scrollTo(0, 0); lkLoad(true); return;
    case 'lk-to-bottom': lkToBottom(); locker.fab = false; document.querySelector('.lk-fab')?.classList.remove('is-on'); return;
    case 'lk-mention-pick': {
      const box = $('#lk-draft');
      const cur = box?.value ?? locker.draft ?? '';
      locker.draft = cur.replace(/@([\p{L}\p{N}_.]{0,32})$/u, '@' + v + ' ');
      locker.mention = '';
      if (box) { box.value = locker.draft; box.focus(); box.dispatchEvent(new Event('input', { bubbles: true })); }
      else render();
      return;
    }
    case 'lk-mention-open': {
      const person = lkPeople().find(p => p.name.replace(/\s+/g, '_').toLowerCase() === v.toLowerCase() || p.name.toLowerCase() === v.toLowerCase());
      if (person?.uid) { handleAction('lk-open-profile', person.uid); return; }
      toast('@' + v);
      return;
    }
    case 'lk-dm':
      locker.other = null; locker.tab = 'chat';
      locker.draft = '@' + String(v || '').replace(/\s+/g, '_') + ' ';
      locker.mention = '';
      render(); lkToBottom(); $('#lk-draft')?.focus();
      return;
    case 'lk-forward': {
      const m = (locker.messages || []).find(x => x.id === v);
      if (!m) return;
      closeModal();
      const label = m.text || { photo: 'Фото', video: 'Видео', sticker: 'Стикер', voice: 'Голосовое', circle: 'Кружок', gif: 'GIF', poll: 'Опрос', challenge: 'Вызов', file: 'Файл' }[m.kind] || 'Сообщение';
      locker.draft = '↪ ' + (m.author?.name || 'Игрок') + ': ' + label;
      locker.reply = { id: m.id, name: m.author?.name || 'Игрок', text: label };
      render(); lkToBottom(); $('#lk-draft')?.focus();
      return;
    }
    case 'lk-feed-like':
      try {
        const { post } = await lkApi('POST', `posts-ig/${v}/like`);
        locker.feed = (locker.feed || []).map(p => p.id === post.id ? { ...p, ...post } : p);
        if (locker.me?.posts) locker.me.posts = locker.me.posts.map(p => p.id === post.id ? { ...p, ...post } : p);
        document.querySelectorAll(`[data-action="lk-feed-like"][data-value="${CSS.escape(post.id)}"]`).forEach(btn => {
          btn.classList.toggle('is-on', !!post.liked);
          btn.innerHTML = `${lkI('heart', 22)} ${post.likes || 0}`;
        });
        if (!activeModal && locker.tab === 'feed') render();
      } catch (error) { toast(lkError(error)); }
      return;
    case 'lk-feed-open': {
      try {
        const { post } = await lkApi('GET', `posts-ig/${v}`);
        modal(`<div class="lk-post">${post.media?.kind === 'video' ? `<video src="${esc(post.media.url)}" controls playsinline></video>` : `<img src="${esc(post.media?.url || '')}" alt="">`}
          <div class="lk-post__bar"><button class="${post.liked ? 'is-on' : ''}" data-action="lk-feed-like" data-value="${esc(post.id)}">${lkI('heart', 22)} ${post.likes}</button><small>${esc(post.author?.name || '')}</small></div>
          ${post.caption ? `<p class="lk-post__cap">${lkLinkify(post.caption)}</p>` : ''}
          <div class="lk-post__comments">${(post.comments || []).map(c => `<div class="lk-post__c"><b>${esc(c.author?.name || '')}</b><span>${esc(c.text)}</span></div>`).join('') || '<p class="lk-hint">Пока нет комментариев</p>'}
          ${lkCanWrite() ? `<div class="lk-post__add"><input id="lk-feed-comment" class="field" maxlength="500" placeholder="Комментарий"><button data-action="lk-feed-comment" data-value="${esc(post.id)}">Отправить</button></div>` : ''}
        </div>`);
      } catch (error) { toast(lkError(error)); }
      return;
    }
    case 'lk-feed-comment': {
      const text = ($('#lk-feed-comment')?.value || '').trim();
      if (!text) return;
      try {
        const { post } = await lkApi('POST', `posts-ig/${v}/comments`, { text, profile: lkProfilePayload() });
        closeModal();
        handleAction('lk-feed-open', post.id);
        if (locker.feed) locker.feed = locker.feed.map(p => p.id === post.id ? { ...p, ...post } : p);
      } catch (error) { toast(lkError(error)); }
      return;
    }
    case 'lk-metric': locker.metric = v; render(); lkLoad(true); return;
    case 'lk-panel':
      locker.panel = locker.panel ? '' : 'on';
      if (locker.panel) await lkLoadPacks();
      render(); lkToBottom(); return;
    case 'lk-panel-close': locker.panel = ''; render(); return;
    case 'lk-panel-tab': locker.panelTab = v; if (v === 'stickers') await lkLoadPacks(); render(); lkToBottom(); return;
    case 'lk-shop-toast': toast(v === 'make-sticker' ? 'Свои стикеры — через пак админа или ASA Game' : 'Паки стикеров покупаются за монеты ASA Game'); return;
    case 'lk-emoji': {
      const box = $('#lk-draft');
      locker.draft = (box?.value ?? locker.draft ?? '') + v;
      if (box) { box.value = locker.draft; box.dispatchEvent(new Event('input', { bubbles: true })); }
      else lkRefreshComposeRight();
      return;
    }
    case 'lk-pack': locker.packId = v; render(); return;
    case 'lk-pack-buy':
      try {
        const data = await lkApi('POST', 'stickers/buy', { packId: v });
        locker.packs = data.packs; locker.packsAdmin = !!data.admin; locker.packId = v;
        toast('Пак открыт. Покупка монетами — в ASA Game');
        render();
      } catch (error) { toast(lkError(error)); }
      return;
    case 'lk-pack-new':
      if (!locker.packsAdmin) { toast('Нужен доступ тренера'); return; }
      lkSheet(`<h2>Новый пак стикеров</h2>
        <input id="lk-pack-title" class="field" maxlength="60" placeholder="Название пака">
        <input id="lk-pack-price" class="field" type="number" min="0" max="50000" value="0" placeholder="Цена в монетах ASA Game">
        ${actionBtn('Создать пак', 'lk-pack-create')}`);
      return;
    case 'lk-pack-create':
      try {
        const title = ($('#lk-pack-title')?.value || '').trim();
        const price = Number($('#lk-pack-price')?.value || 0);
        const data = await lkApi('POST', 'stickers/packs', { title, price });
        locker.packs = data.packs; locker.packsAdmin = true;
        locker.packId = data.packs.at(-1)?.id || locker.packId;
        closeModal(); render(); toast('Пак создан');
      } catch (error) { toast(lkError(error)); }
      return;
    case 'lk-pack-add-sticker':
      if (!locker.packsAdmin) return;
      lkPickFile('pack-sticker');
      return;
    case 'lk-attach': lkAttachSheet(); return;
    case 'lk-rec-tap': return;
    case 'lk-voice': s.lockerRecMode = 'voice'; persist(); lkRefreshComposeRight(); return;
    case 'lk-circle': s.lockerRecMode = 'circle'; persist(); lkRefreshComposeRight(); return;
    case 'lk-rec-cancel': await lkRecFinish(false); return;
    case 'lk-rec-send': await lkRecFinish(true); return;
    case 'lk-circle-play': {
      const btn = el?.closest?.('.lk-circle') || document.querySelector(`.lk-circle[data-value="${CSS.escape(v)}"]`);
      const vid = btn?.querySelector('video');
      if (!vid) return;
      document.querySelectorAll('.lk-circle video').forEach(x => { if (x !== vid) { x.pause(); x.muted = true; x.parentElement?.classList.remove('is-play'); } });
      if (vid.paused) { vid.muted = false; vid.play().catch(() => {}); btn.classList.add('is-play'); }
      else { vid.pause(); vid.currentTime = 0; vid.muted = true; btn.classList.remove('is-play'); }
      return;
    }
    case 'lk-attach-pick':
      closeModal();
      if (v === 'media' || v === 'file') { lkPickFile(v); return; }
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
      locker.draft = '';
      const box = $('#lk-draft'); if (box) box.value = '';
      lkRefreshComposeRight();
      await post({ kind: 'text', text });
      lkToBottom(); $('#lk-draft')?.focus();
      return;
    }
    case 'lk-retry': {
      const failed = (locker.messages || []).find(m => m.id === v && m.failed);
      if (!failed) return;
      locker.messages = (locker.messages || []).filter(m => m.id !== v);
      locker.draft = failed.text || '';
      render();
      if (failed.text) await handleAction('lk-send', '');
      return;
    }
    case 'lk-voice-play': {
      const btn = el?.closest?.('.lk-voice') || document.querySelector(`.lk-voice[data-value="${CSS.escape(v)}"]`);
      const audio = btn?.querySelector('audio');
      if (!audio) return;
      document.querySelectorAll('.lk-voice.is-play audio').forEach(a => { if (a !== audio) { a.pause(); a.parentElement?.classList.remove('is-play'); } });
      if (audio.paused) {
        audio.play().catch(() => toast('Не удалось воспроизвести'));
        btn.classList.add('is-play');
        const time = btn.querySelector('.lk-voice__time');
        const tick = () => {
          if (!btn.classList.contains('is-play')) return;
          const cur = Math.floor(audio.currentTime || 0);
          const dur = Math.floor(audio.duration || 0) || cur;
          if (time) time.textContent = Math.floor(cur / 60) + ':' + String(cur % 60).padStart(2, '0') + (dur ? ' / ' + Math.floor(dur / 60) + ':' + String(dur % 60).padStart(2, '0') : '');
          if (!audio.paused) requestAnimationFrame(tick);
        };
        audio.onended = () => btn.classList.remove('is-play');
        requestAnimationFrame(tick);
      } else {
        audio.pause();
        btn.classList.remove('is-play');
      }
      return;
    }
    case 'lk-story-viewers': {
      const item = (locker.stories || []).flatMap(r => r.items || []).find(it => it.id === v);
      const viewers = item?.viewers || [];
      lkStoryPause(true);
      lkSheet(`<h2>Просмотры · ${viewers.length}</h2>
        ${viewers.length ? `<div class="lk-viewers">${viewers.map(a => a.uid
          ? `<button data-action="lk-open-profile" data-value="${esc(a.uid)}">${lkAva(a, 36)}<span><b>${esc(a.name || 'Игрок')}</b></span></button>`
          : `<div class="lk-viewers__anon">${lkAva(a, 36)}<span><b>${esc(a.name || 'Аноним')}</b></span></div>`).join('')}</div>` : '<p class="lk-hint">Пока никто не посмотрел</p>'}`);
      return;
    }
    case 'lk-sticker': await lkSendSticker(v); return;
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
      if (m) locker.reply = { id: m.id, name: m.author.name, text: m.text || { photo: 'Фото', video: 'Видео', file: m.media?.name || 'Файл', gif: 'GIF', sticker: 'Стикер', poll: 'Опрос', voice: 'Голосовое', circle: 'Кружок', challenge: 'Вызов' }[m.kind] || '' };
      render(); lkToBottom(); $('#lk-draft')?.focus(); return;
    }
    case 'lk-reply-cancel': locker.reply = null; render(); return;
    case 'lk-copy': {
      const m = (locker.messages || []).find(x => x.id === v); closeModal();
      try { await navigator.clipboard.writeText(m?.text || ''); toast('Скопировано'); } catch { toast('Не удалось скопировать'); }
      return;
    }
    case 'lk-delete': closeModal(); try { update((await lkApi('DELETE', `chat/${v}`)).message); lkPaintChat(); } catch (error) { toast(lkError(error)); } return;
    case 'lk-jump': {
      const node = document.querySelector(`.lk-row[data-id="${CSS.escape(v)}"]`);
      if (node) {
        node.scrollIntoView({ behavior: 'smooth', block: 'center' });
        node.classList.add('is-flash');
        setTimeout(() => node.classList.remove('is-flash'), 1200);
      }
      return;
    }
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
      if (kind === 'story') { closeModal(); lkStudioOpen(); lkStudioUseFile(file); return; }
      if (el) el.disabled = true;
      try {
        const media = await lkUpload(file);
        locker.me = await lkApi('POST', 'me/posts', { media: media.id, caption, profile: lkProfilePayload() });
        URL.revokeObjectURL(lkPending.url); lkPending = null;
        closeModal(); render(); toast('Пост опубликован');
      } catch (error) { toast(lkError(error)); if (el) el.disabled = false; }
      return;
    }
    case 'lk-story-add': lkStudioOpen(); return;
    case 'lk-studio-close': lkStudioClose(); return;
    case 'lk-studio-back':
      if (lkStudio.url) URL.revokeObjectURL(lkStudio.url);
      Object.assign(lkStudio, { step: 'capture', file: null, url: null, video: false, tool: '', publishing: false });
      lkStudioRender();
      lkStudioStartCam().catch(() => {});
      return;
    case 'lk-studio-gallery': lkPickFile('story'); return;
    case 'lk-studio-snap': lkStudioSnap(); return;
    case 'lk-studio-flip':
      lkStudio.facing = lkStudio.facing === 'user' ? 'environment' : 'user';
      lkStudioStartCam().catch(() => toast('Не удалось переключить камеру'));
      return;
    case 'lk-studio-drag': return;
    case 'lk-studio-tool':
      lkStudio.tool = lkStudio.tool === v ? '' : v;
      if (v === 'text' && !lkStudio.overlay.text) { lkStudio.overlay.x = 50; lkStudio.overlay.y = 45; }
      lkStudioRender();
      return;
    case 'lk-studio-color':
      lkStudio.overlay.color = v || '#fff';
      lkStudioRender();
      return;
    case 'lk-studio-music':
      lkStudio.music = v ? { id: v, title: lkTracks.find(x => x[0] === v)?.[1] || 'Трек' } : null;
      lkStudioRender();
      return;
    case 'lk-studio-publish': await lkStudioPublish(); return;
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
      closeModal();
      locker._profileUid = v;
      locker.other = { profile: null, posts: [] }; render(); scrollTo(0, 0);
      try {
        locker.other = await lkApi('GET', `profiles/${v}`);
        if (!Object.keys(locker.online || {}).length) {
          const social = await lkApi('GET', 'social').catch(() => null);
          if (social?.online) locker.online = social.online;
        }
      } catch (error) { toast(lkError(error)); locker.other = null; locker._profileUid = ''; }
      render(); return;
    case 'lk-close-profile': locker.other = null; locker._profileUid = ''; render(); lkToBottom(); return;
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
