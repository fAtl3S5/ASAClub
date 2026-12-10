const fs = require('node:fs');
const path = require('node:path');
const { randomUUID } = require('node:crypto');

const MESSAGE_KINDS = ['text', 'photo', 'video', 'file', 'gif', 'sticker', 'poll', 'challenge', 'voice', 'circle'];
const CHAT_REACTIONS = ['👍', '❤️', '🔥', '😂', '😮', '👏', '💪', '🏒'];
const MAX_UPLOAD = 25 * 1024 * 1024;
const MAX_MESSAGES = 5000;
const STORY_TTL = 24 * 3600e3;
// SVG and HTML are never served inline: they can carry scripts.
const INLINE_TYPES = /^(image\/(png|jpe?g|gif|webp|heic|heif)|video\/(mp4|quicktime|webm)|audio\/(mpeg|mp4|ogg|webm|wav))$/;
const BLOCKED_TYPES = /^(text\/html|image\/svg\+xml|application\/(x-)?javascript|text\/javascript)/;

function mediaKind(type) {
  if (/^image\/gif$/.test(type)) return 'gif';
  if (/^image\//.test(type)) return 'photo';
  if (/^video\//.test(type)) return 'video';
  if (/^audio\//.test(type)) return 'voice';
  return 'file';
}

function createChatRoutes({ data, store, author, userRecord, limited, now, readJson, json, cleanText, uploadsDir, staffIds, staffCode = '', identify }) {
  data.messages ??= []; data.stories ??= []; data.polls ??= []; data.media ??= {}; data.igPosts ??= [];
  data.stickerPacks ??= [];
  data.stickerOwned ??= {};
  const { timingSafeEqual } = require('node:crypto');
  const codeOk = req => {
    const given = Buffer.from(String(req.headers['x-staff-code'] || '')), want = Buffer.from(staffCode || '');
    return want.length > 0 && given.length === want.length && timingSafeEqual(given, want);
  };
  const isStaff = (user, req) => !!user && ((staffIds && (staffIds.has(String(user.id)) || (user.username && staffIds.has(user.username)))) || codeOk(req));
  const ensureCorePack = () => {
    if (data.stickerPacks.some(p => p.id === 'asa-core')) return;
    data.stickerPacks.unshift({
      id: 'asa-core', title: 'ASA Core', price: 0, free: true, builtin: true,
      stickers: [
        ['goal', 'ГОЛ!'], ['ice', 'НА ЛЁД'], ['fire', 'В ОГНЕ'], ['gg', 'GG'], ['respect', 'РЕСПЕКТ'], ['grind', 'ПАХАТЬ'],
        ['sleep', 'СПАТЬ'], ['water', 'ВОДА!'], ['coach', 'ТРЕНЕР ПРАВ'], ['lol', 'АХАХА'], ['asa', 'ASA'], ['shift', 'ЕЩЁ СМЕНУ'],
      ].map(([id, label]) => ({ id, label, builtin: true })),
    });
  };
  const packView = (pack, me) => {
    const owned = !pack.price || pack.free || pack.builtin || (data.stickerOwned[me] || []).includes(pack.id);
    return {
      id: pack.id, title: pack.title, price: pack.price || 0, free: !!pack.free || !!pack.builtin || !(pack.price > 0),
      owned, builtin: !!pack.builtin,
      stickers: (pack.stickers || []).map(st => ({
        id: st.id, label: st.label || st.id, builtin: !!st.builtin,
        url: st.media ? (mediaView(st.media)?.url || null) : null,
      })),
    };
  };

  const mediaView = id => {
    const m = id && data.media[id];
    return m ? { id, url: '/api/locker/media/' + id, name: m.name, size: m.size, type: m.type, kind: mediaKind(m.type) } : null;
  };
  const ownMedia = (id, me) => typeof id === 'string' && data.media[id]?.uid === me ? id : null;
  const pollView = (pollId, me) => {
    const poll = data.polls.find(p => p.id === pollId);
    if (!poll) return null;
    const total = poll.options.reduce((sum, o) => sum + o.votes.length, 0);
    return { id: poll.id, question: poll.question, total, voted: poll.options.some(o => o.votes.includes(me)), options: poll.options.map(o => ({ label: o.label, count: o.votes.length, mine: o.votes.includes(me) })) };
  };
  const anonOf = uid => data.users[uid]?.profile?.mode === 'anon';
  const latestReadByOthers = me => {
    let max = 0;
    for (const [uid, rec] of Object.entries(data.users || {})) {
      if (uid === me) continue;
      const at = Number(rec.lastReadAt || 0);
      if (at > max) max = at;
    }
    return max;
  };
  const messageView = (m, me) => {
    const reply = m.replyTo ? data.messages.find(x => x.id === m.replyTo) : null;
    const anon = m.anonymous ?? anonOf(m.uid);
    const mine = m.uid === me;
    return {
      id: m.id, kind: m.kind, text: m.deleted ? '' : m.text, deleted: !!m.deleted, createdAt: m.createdAt,
      mine, author: { ...author(m.uid, anon), uid: anon ? null : m.uid },
      media: m.deleted ? null : mediaView(m.media), sticker: m.sticker || null,
      poll: m.kind === 'poll' && !m.deleted ? pollView(m.pollId, me) : null,
      challenge: m.kind === 'challenge' && !m.deleted ? { accepted: (m.accepted || []).length, mine: (m.accepted || []).includes(me) } : null,
      reply: reply ? { id: reply.id, name: author(reply.uid, reply.anonymous ?? anonOf(reply.uid)).name, text: reply.deleted ? 'Удалено' : (reply.text || { photo: 'Фото', video: 'Видео', file: 'Файл', gif: 'GIF', sticker: 'Стикер', poll: 'Опрос', voice: 'Голосовое', circle: 'Кружок', challenge: 'Вызов' }[reply.kind] || '') } : null,
      reactions: CHAT_REACTIONS.map(e => ({ emoji: e, count: (m.reactions?.[e] || []).length, mine: (m.reactions?.[e] || []).includes(me) })).filter(r => r.count),
      status: mine ? (m.createdAt <= latestReadByOthers(me) ? 'read' : 'sent') : undefined,
    };
  };
  const storyRings = me => {
    const fresh = data.stories.filter(st => now() - st.createdAt < STORY_TTL && mediaView(st.media));
    const byUser = new Map();
    for (const st of fresh.sort((a, b) => a.createdAt - b.createdAt)) {
      if (!byUser.has(st.uid)) byUser.set(st.uid, []);
      byUser.get(st.uid).push(st);
    }
    return [...byUser].map(([uid, items]) => ({
      key: uid === me ? 'me' : items[0].id, mine: uid === me, author: author(uid, items[0].anonymous ?? anonOf(uid)),
      items: items.map(st => ({
        id: st.id, media: mediaView(st.media), text: st.text, overlay: st.overlay || null, music: st.music || null, createdAt: st.createdAt,
        views: uid === me ? (st.viewers || []).length : undefined,
        viewers: uid === me ? (st.viewers || []).slice(-40).map(vid => ({ ...author(vid, anonOf(vid)), uid: anonOf(vid) ? null : vid })) : undefined,
      })),
    })).sort((a, b) => (b.mine - a.mine) || b.items.at(-1).createdAt - a.items.at(-1).createdAt);
  };
  const igView = (post, me) => ({ id: post.id, media: mediaView(post.media), caption: post.caption, createdAt: post.createdAt, likes: (post.likes || []).length, liked: (post.likes || []).includes(me), mine: post.uid === me, author: author(post.uid, anonOf(post.uid)), uid: post.uid });
  const profileView = (uid, me, { staff = false } = {}) => {
    const record = data.users[uid];
    if (!record) return null;
    const p = record.profile;
    const anon = p.mode === 'anon' && uid !== me;
    const mine = uid === me;
    let profile;
    if (anon) profile = { name: p.anonName, emoji: p.anonEmoji, mode: 'anon' };
    else if (mine || staff) profile = p;
    else {
      const { parent, answers, age, ...publicProfile } = p;
      profile = publicProfile;
    }
    return {
      profile,
      posts: anon ? [] : data.igPosts.filter(x => x.uid === uid && !x.deleted).slice(-60).reverse().map(x => igView(x, me)),
      stats: anon ? null : record.stats || null,
      mine,
    };
  };

  async function saveUpload(req, me) {
    const type = String(req.headers['content-type'] || 'application/octet-stream').split(';')[0].trim().toLowerCase();
    if (BLOCKED_TYPES.test(type)) throw Object.assign(Error('type'), { status: 415, code: 'bad_type' });
    const declared = Number(req.headers['content-length'] || 0);
    if (declared > MAX_UPLOAD) throw Object.assign(Error('big'), { status: 413, code: 'too_large' });
    const id = randomUUID();
    fs.mkdirSync(uploadsDir, { recursive: true });
    const file = path.join(uploadsDir, id);
    const out = fs.createWriteStream(file);
    let size = 0;
    try {
      for await (const chunk of req) {
        size += chunk.length;
        if (size > MAX_UPLOAD) throw Object.assign(Error('big'), { status: 413, code: 'too_large' });
        if (!out.write(chunk)) await new Promise(r => out.once('drain', r));
      }
      await new Promise((resolve, reject) => out.end(err => err ? reject(err) : resolve()));
    } catch (error) {
      out.destroy(); fs.rmSync(file, { force: true });
      throw error;
    }
    if (!size) { fs.rmSync(file, { force: true }); throw Object.assign(Error('empty'), { status: 400, code: 'empty_post' }); }
    let name = 'file';
    try { name = decodeURIComponent(String(req.headers['x-file-name'] || 'file')); } catch {}
    data.media[id] = { uid: me, type, size, name: cleanText(name, 120).replace(/[\\/]/g, '_') || 'file', createdAt: now() };
    store.save();
    return mediaView(id);
  }

  return async function handle(req, res, pathname, url, user, me) {
    const mediaMatch = pathname.match(/^\/api\/locker\/media\/([\w-]{36})$/);
    if (mediaMatch && req.method === 'GET') {
      const meta = data.media[mediaMatch[1]];
      const file = meta && path.join(uploadsDir, mediaMatch[1]);
      if (!meta || !fs.existsSync(file)) { json(res, 404, { error: 'not_found' }); return true; }
      const inline = INLINE_TYPES.test(meta.type);
      res.writeHead(200, {
        'Content-Type': inline ? meta.type : 'application/octet-stream',
        'Content-Length': meta.size,
        'Cache-Control': 'private, max-age=31536000, immutable',
        'X-Content-Type-Options': 'nosniff',
        'Content-Security-Policy': "default-src 'none'; img-src 'self'; media-src 'self'; style-src 'unsafe-inline'",
        'Content-Disposition': `${inline ? 'inline' : 'attachment'}; filename*=UTF-8''${encodeURIComponent(meta.name)}`,
      });
      fs.createReadStream(file).pipe(res);
      return true;
    }
    if (pathname === '/api/locker/upload' && req.method === 'POST') {
      if (limited(me, 'upload')) { json(res, 429, { error: 'too_many_posts' }); return true; }
      try { json(res, 201, { media: await saveUpload(req, me) }); }
      catch (error) { json(res, error.status || 400, { error: error.code || 'invalid_request' }); }
      return true;
    }
    if (pathname === '/api/locker/chat' && req.method === 'GET') {
      if (me && data.users[me]) { data.users[me].lastReadAt = now(); store.save(); }
      const before = url.searchParams.get('before');
      const limit = Math.min(500, Math.max(50, Number(url.searchParams.get('limit')) || 400));
      let list = data.messages;
      if (before) {
        const at = list.findIndex(m => m.id === before);
        list = at > 0 ? list.slice(Math.max(0, at - limit), at) : list.slice(-limit);
      } else {
        list = list.slice(-limit);
      }
      json(res, 200, {
        messages: list.map(m => messageView(m, me)),
        signedIn: !!user,
        reactions: CHAT_REACTIONS,
        hasMore: data.messages.length > 0 && list[0] && data.messages[0]?.id !== list[0].id,
      });
      return true;
    }
    if (pathname === '/api/locker/chat' && req.method === 'POST') {
      if (limited(me, 'message')) { json(res, 429, { error: 'too_many_posts' }); return true; }
      const body = await readJson(req);
      const record = userRecord(user, body.profile);
      const kind = MESSAGE_KINDS.includes(body.kind) ? body.kind : 'text';
      const text = cleanText(body.text, 4000);
      const message = { id: randomUUID(), uid: me, kind, text, createdAt: now(), reactions: {}, anonymous: record.profile.mode === 'anon' };
      if (['photo', 'video', 'file', 'gif', 'voice', 'circle'].includes(kind)) {
        message.media = ownMedia(body.media, me);
        if (!message.media) { json(res, 400, { error: 'empty_post' }); return true; }
        if (kind === 'circle' && mediaKind(data.media[message.media].type) !== 'video') { json(res, 400, { error: 'bad_type' }); return true; }
        if (kind === 'voice' && mediaKind(data.media[message.media].type) !== 'voice') { json(res, 400, { error: 'bad_type' }); return true; }
      }
      if (kind === 'sticker') {
        message.sticker = cleanText(body.sticker, 40).replace(/[^\w-]/g, '');
        if (!message.sticker) { json(res, 400, { error: 'empty_post' }); return true; }
        const media = ownMedia(body.media, me);
        if (media) {
          const type = data.media[media].type || '';
          if (!/^image\/(png|webp|jpe?g|gif)$/i.test(type)) { json(res, 400, { error: 'bad_type' }); return true; }
          message.media = media;
        }
      }
      if (kind === 'poll') {
        const question = cleanText(body.question || text, 200);
        const options = (Array.isArray(body.options) ? body.options : []).map(o => cleanText(o, 80)).filter(Boolean).slice(0, 6);
        if (!question || options.length < 2) { json(res, 400, { error: 'empty_post' }); return true; }
        message.pollId = randomUUID(); message.text = question;
        data.polls.push({ id: message.pollId, uid: me, question, options: options.map(label => ({ label, votes: [] })), createdAt: now() });
      }
      if ((kind === 'text' || kind === 'challenge') && !text) { json(res, 400, { error: 'empty_post' }); return true; }
      if (kind === 'challenge') message.accepted = [];
      const reply = typeof body.replyTo === 'string' && data.messages.find(m => m.id === body.replyTo);
      if (reply) message.replyTo = reply.id;
      data.messages.push(message);
      if (data.messages.length > MAX_MESSAGES) data.messages.splice(0, data.messages.length - MAX_MESSAGES);
      store.save();
      json(res, 201, { message: messageView(message, me) });
      return true;
    }
    const msgMatch = pathname.match(/^\/api\/locker\/chat\/([\w-]{36})(?:\/(react|accept))?$/);
    if (msgMatch) {
      const message = data.messages.find(m => m.id === msgMatch[1] && !m.deleted);
      if (!message) { json(res, 404, { error: 'not_found' }); return true; }
      if (req.method === 'DELETE' && !msgMatch[2]) {
        if (message.uid !== me) { json(res, 403, { error: 'forbidden' }); return true; }
        message.deleted = true; message.text = ''; message.media = null;
        store.save(); json(res, 200, { message: messageView(message, me) }); return true;
      }
      if (req.method === 'POST' && msgMatch[2] === 'react') {
        const body = await readJson(req);
        if (!CHAT_REACTIONS.includes(body.emoji)) { json(res, 400, { error: 'bad_reaction' }); return true; }
        if (limited(me, 'react')) { json(res, 429, { error: 'too_many_reactions' }); return true; }
        message.reactions ??= {};
        for (const [emoji, list] of Object.entries(message.reactions)) {
          const at = list.indexOf(me);
          if (at >= 0) { list.splice(at, 1); if (emoji === body.emoji) { store.save(); json(res, 200, { message: messageView(message, me) }); return true; } }
        }
        (message.reactions[body.emoji] ??= []).push(me);
        store.save(); json(res, 200, { message: messageView(message, me) }); return true;
      }
      if (req.method === 'POST' && msgMatch[2] === 'accept' && message.kind === 'challenge') {
        message.accepted ??= [];
        const at = message.accepted.indexOf(me);
        if (at >= 0) message.accepted.splice(at, 1); else message.accepted.push(me);
        store.save(); json(res, 200, { message: messageView(message, me) }); return true;
      }
    }
    const pollMatch = pathname.match(/^\/api\/locker\/polls\/([\w-]{36})\/vote$/);
    if (pollMatch && req.method === 'POST') {
      const poll = data.polls.find(p => p.id === pollMatch[1]);
      if (!poll) { json(res, 404, { error: 'not_found' }); return true; }
      const body = await readJson(req);
      const idx = Number(body.option);
      if (!Number.isInteger(idx) || idx < 0 || idx >= poll.options.length) { json(res, 400, { error: 'bad_option' }); return true; }
      for (const option of poll.options) { const at = option.votes.indexOf(me); if (at >= 0) option.votes.splice(at, 1); }
      poll.options[idx].votes.push(me);
      store.save(); json(res, 200, { poll: pollView(poll.id, me) }); return true;
    }
    if (pathname === '/api/locker/stories' && req.method === 'GET') {
      json(res, 200, { rings: storyRings(me) }); return true;
    }
    if (pathname === '/api/locker/stories' && req.method === 'POST') {
      if (limited(me, 'story')) { json(res, 429, { error: 'too_many_posts' }); return true; }
      const body = await readJson(req);
      const record = userRecord(user, body.profile);
      const media = ownMedia(body.media, me);
      if (!media || !['photo', 'video', 'gif'].includes(mediaKind(data.media[media].type))) { json(res, 400, { error: 'empty_post' }); return true; }
      const overlayRaw = body.overlay && typeof body.overlay === 'object' ? body.overlay : null;
      const overlay = overlayRaw && cleanText(overlayRaw.text, 120) ? {
        text: cleanText(overlayRaw.text, 120),
        color: ['#fff', '#29d4ee', '#ff5a36', '#ffe08a', '#7cf5d3', '#ff3d6e'].includes(overlayRaw.color) ? overlayRaw.color : '#fff',
        x: Math.max(8, Math.min(92, Number(overlayRaw.x) || 50)),
        y: Math.max(12, Math.min(88, Number(overlayRaw.y) || 72)),
      } : null;
      const musicRaw = body.music && typeof body.music === 'object' ? body.music : null;
      const music = musicRaw && cleanText(musicRaw.id, 24) ? { id: cleanText(musicRaw.id, 24), title: cleanText(musicRaw.title, 60) || 'Трек' } : null;
      data.stories.push({ id: randomUUID(), uid: me, media, text: cleanText(body.text, 200), overlay, music, createdAt: now(), viewers: [], anonymous: record.profile.mode === 'anon' });
      data.stories = data.stories.filter(st => now() - st.createdAt < STORY_TTL * 2).slice(-1000);
      store.save(); json(res, 201, { rings: storyRings(me) }); return true;
    }
    const storyMatch = pathname.match(/^\/api\/locker\/stories\/([\w-]{36})(?:\/(view))?$/);
    if (storyMatch) {
      const story = data.stories.find(st => st.id === storyMatch[1]);
      if (!story) { json(res, 404, { error: 'not_found' }); return true; }
      if (req.method === 'POST' && storyMatch[2] === 'view') {
        story.viewers ??= [];
        if (story.uid !== me && !story.viewers.includes(me)) { story.viewers.push(me); store.save(); }
        json(res, 200, { ok: true }); return true;
      }
      if (req.method === 'DELETE' && !storyMatch[2]) {
        if (story.uid !== me) { json(res, 403, { error: 'forbidden' }); return true; }
        data.stories.splice(data.stories.indexOf(story), 1);
        store.save(); json(res, 200, { rings: storyRings(me) }); return true;
      }
    }
    if (pathname === '/api/locker/social' && req.method === 'GET') {
      const posts = data.igPosts
        .filter(p => !p.deleted && mediaView(p.media) && !(data.users[p.uid]?.profile?.mode === 'anon'))
        .slice()
        .sort((a, b) => b.createdAt - a.createdAt)
        .slice(0, 60)
        .map(p => igView(p, me));
      const online = {};
      for (const m of data.messages.slice(-400)) online[m.uid] = Math.max(online[m.uid] || 0, m.createdAt);
      for (const st of data.stories.slice(-200)) online[st.uid] = Math.max(online[st.uid] || 0, st.createdAt);
      json(res, 200, { posts, online }); return true;
    }
    if (pathname === '/api/locker/me' && req.method === 'GET') {
      json(res, 200, me && data.users[me] ? { signedIn: true, ...profileView(me, me, { staff: isStaff(user, req) }) } : { signedIn: !!user, profile: null, posts: [] });
      return true;
    }
    if (pathname === '/api/locker/athletes' && req.method === 'GET') {
      if (!user || !isStaff(user, req)) { json(res, 403, { error: 'staff_only' }); return true; }
      const athletes = Object.entries(data.users).map(([uid, rec]) => {
        const p = rec.profile || {};
        return {
          uid, name: p.name || 'Игрок', team: p.team || '', position: p.position || '', age: p.age || '',
          parent: p.parent || '', answers: Array.isArray(p.answers) ? p.answers : [],
          stats: rec.stats || null, statsAt: rec.statsAt || 0, lastReadAt: rec.lastReadAt || 0,
        };
      }).sort((a, b) => (b.statsAt || 0) - (a.statsAt || 0) || a.name.localeCompare(b.name, 'ru'));
      json(res, 200, { athletes, total: athletes.length });
      return true;
    }
    if (pathname === '/api/locker/me' && req.method === 'POST') {
      const body = await readJson(req);
      userRecord(user, body.profile);
      store.save(); json(res, 200, profileView(me, me, { staff: isStaff(user, req) })); return true;
    }
    if (pathname === '/api/locker/me/posts' && req.method === 'POST') {
      if (limited(me, 'post')) { json(res, 429, { error: 'too_many_posts' }); return true; }
      const body = await readJson(req);
      userRecord(user, body.profile);
      const media = ownMedia(body.media, me);
      if (!media) { json(res, 400, { error: 'empty_post' }); return true; }
      data.igPosts.push({ id: randomUUID(), uid: me, media, caption: cleanText(body.caption, 1000), createdAt: now(), likes: [] });
      store.save(); json(res, 201, profileView(me, me)); return true;
    }
    const igMatch = pathname.match(/^\/api\/locker\/posts-ig\/([\w-]{36})(?:\/(like|comments))?$/);
    if (igMatch) {
      const post = data.igPosts.find(p => p.id === igMatch[1] && !p.deleted);
      if (!post) { json(res, 404, { error: 'not_found' }); return true; }
      if (req.method === 'POST' && igMatch[2] === 'like') {
        post.likes ??= [];
        const at = post.likes.indexOf(me);
        if (at >= 0) post.likes.splice(at, 1); else post.likes.push(me);
        store.save(); json(res, 200, { post: igView(post, me) }); return true;
      }
      if (req.method === 'POST' && igMatch[2] === 'comments') {
        if (!me) { json(res, 401, { error: 'telegram_required' }); return true; }
        if (limited(me, 'comment')) { json(res, 429, { error: 'too_many_posts' }); return true; }
        const body = await readJson(req);
        userRecord(user, body.profile);
        const text = cleanText(body.text, 500);
        if (!text) { json(res, 400, { error: 'empty_post' }); return true; }
        post.comments ??= [];
        post.comments.push({ id: randomUUID(), uid: me, text, createdAt: now() });
        if (post.comments.length > 200) post.comments.splice(0, post.comments.length - 200);
        store.save();
        json(res, 201, { post: { ...igView(post, me), comments: post.comments.slice(-40).map(c => ({ id: c.id, text: c.text, createdAt: c.createdAt, author: author(c.uid, anonOf(c.uid)), mine: c.uid === me })) } });
        return true;
      }
      if (req.method === 'GET' && !igMatch[2]) {
        post.comments ??= [];
        json(res, 200, { post: { ...igView(post, me), comments: post.comments.slice(-40).map(c => ({ id: c.id, text: c.text, createdAt: c.createdAt, author: author(c.uid, anonOf(c.uid)), mine: c.uid === me })) } });
        return true;
      }
      if (req.method === 'DELETE' && !igMatch[2]) {
        if (post.uid !== me) { json(res, 403, { error: 'forbidden' }); return true; }
        post.deleted = true;
        store.save(); json(res, 200, profileView(me, me)); return true;
      }
    }
    if (pathname === '/api/locker/stickers' && req.method === 'GET') {
      ensureCorePack();
      json(res, 200, { packs: data.stickerPacks.map(p => packView(p, me)), admin: isStaff(user, req) });
      return true;
    }
    if (pathname === '/api/locker/stickers/packs' && req.method === 'POST') {
      if (!isStaff(user, req)) { json(res, 403, { error: 'staff_only' }); return true; }
      const body = await readJson(req);
      const title = cleanText(body.title, 60);
      if (!title) { json(res, 400, { error: 'empty_post' }); return true; }
      const price = Math.max(0, Math.min(50000, Math.round(Number(body.price) || 0)));
      const pack = { id: randomUUID(), title, price, free: price === 0, stickers: [], createdAt: now(), uid: me };
      data.stickerPacks.push(pack);
      store.save();
      json(res, 201, { packs: data.stickerPacks.map(p => packView(p, me)), admin: true });
      return true;
    }
    const packItem = pathname.match(/^\/api\/locker\/stickers\/packs\/([\w-]{8,36})\/items$/);
    if (packItem && req.method === 'POST') {
      if (!isStaff(user, req)) { json(res, 403, { error: 'staff_only' }); return true; }
      const pack = data.stickerPacks.find(p => p.id === packItem[1]);
      if (!pack || pack.builtin) { json(res, 404, { error: 'not_found' }); return true; }
      const body = await readJson(req);
      const media = ownMedia(body.media, me);
      if (!media || !/^image\/(png|webp|jpe?g|gif)$/i.test(data.media[media].type || '')) { json(res, 400, { error: 'bad_type' }); return true; }
      const id = cleanText(body.id, 40).replace(/[^\w-]/g, '') || randomUUID().slice(0, 8);
      const label = cleanText(body.label, 40) || 'Стикер';
      pack.stickers.push({ id, label, media });
      store.save();
      json(res, 201, { packs: data.stickerPacks.map(p => packView(p, me)), admin: true });
      return true;
    }
    if (pathname === '/api/locker/stickers/buy' && req.method === 'POST') {
      if (!me) { json(res, 401, { error: 'telegram_required' }); return true; }
      const body = await readJson(req);
      const pack = data.stickerPacks.find(p => p.id === body.packId);
      if (!pack) { json(res, 404, { error: 'not_found' }); return true; }
      const owned = data.stickerOwned[me] ??= [];
      if (!owned.includes(pack.id)) owned.push(pack.id);
      store.save();
      json(res, 200, { packs: data.stickerPacks.map(p => packView(p, me)), admin: isStaff(user, req) });
      return true;
    }
    const profileMatch = pathname.match(/^\/api\/locker\/profiles\/(\d{1,20})$/);
    if (profileMatch && req.method === 'GET') {
      const view = profileView(profileMatch[1], me);
      if (!view) { json(res, 404, { error: 'not_found' }); return true; }
      json(res, 200, view); return true;
    }
    return false;
  };
}

module.exports = { createChatRoutes, CHAT_REACTIONS };
