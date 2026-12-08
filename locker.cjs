const fs = require('node:fs');
const path = require('node:path');
const { randomUUID } = require('node:crypto');
const { validateInitData } = require('./telegram.cjs');

const POST_TYPES = ['talk', 'result', 'question'];
const REACTIONS = ['🔥', '👏', '💪'];
const THEMES = ['ice', 'fire', 'gold', 'night', 'mint'];
const METRICS = {
  discipline: stats => stats.streak,
  work: stats => stats.tasks,
  progress: stats => stats.xp,
  regime: stats => Math.round(stats.routine7 * 0.6 + Math.min(stats.checkins30, 30) / 30 * 40),
};
const LIMITS = { post: [6, 3600e3], comment: [40, 3600e3], react: [240, 3600e3], message: [40, 3600e3], story: [8, 86400e3] };
const MAX_POSTS = 2000, MAX_COMMENTS = 200, HIDE_AFTER_REPORTS = 3;

function lockerConfig(env = process.env) {
  return { dataFile: path.resolve(env.LOCKER_DATA_DIR || path.join(__dirname, 'data'), 'locker.json') };
}
const cleanText = (value, max) => typeof value === 'string' ? value.replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, '').replace(/\n{3,}/g, '\n\n').trim().slice(0, max) : '';
const clampInt = (value, max) => { const n = Math.round(Number(value)); return Number.isFinite(n) ? Math.max(0, Math.min(max, n)) : 0; };

function cleanProfile(raw = {}, fallbackName) {
  const emoji = cleanText(raw.emoji, 8);
  return {
    name: cleanText(raw.name, 40) || fallbackName || 'Игрок',
    emoji: emoji && !/[\p{L}\p{N}]/u.test(emoji) ? emoji : '🏒',
    number: cleanText(String(raw.number ?? ''), 2).replace(/\D/g, ''),
    position: cleanText(raw.position, 20),
    team: cleanText(raw.team, 60),
    theme: THEMES.includes(raw.theme) ? raw.theme : 'ice',
    bio: cleanText(raw.bio, 280),
    mode: raw.mode === 'anon' ? 'anon' : 'real',
    anonName: cleanText(raw.anonName, 40) || 'Аноним',
    anonEmoji: cleanText(raw.anonEmoji, 8) || '🕶️',
  };
}
function cleanStats(raw = {}) {
  return { streak: clampInt(raw.streak, 3650), xp: clampInt(raw.xp, 1e6), tasks: clampInt(raw.tasks, 5000), routine7: clampInt(raw.routine7, 100), checkins30: clampInt(raw.checkins30, 31) };
}
function cleanResult(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const label = cleanText(raw.label, 60), value = cleanText(String(raw.value ?? ''), 16);
  return label && value ? { label, value, icon: cleanText(raw.icon, 8) || '🏆' } : null;
}

function createStore(file) {
  let data = { posts: [], users: {}, messages: [], stories: [], polls: [] };
  try { if (file) data = { posts: [], users: {}, messages: [], stories: [], polls: [], ...JSON.parse(fs.readFileSync(file, 'utf8')) }; } catch {}
  let timer = null;
  const save = () => {
    if (!file || timer) return;
    timer = setTimeout(() => {
      timer = null;
      try {
        fs.mkdirSync(path.dirname(file), { recursive: true });
        fs.writeFileSync(file + '.tmp', JSON.stringify(data));
        fs.renameSync(file + '.tmp', file);
      } catch (error) { console.error('locker: save failed', error.message); }
    }, 400);
    timer.unref?.();
  };
  return { data, save };
}

function json(res, status, body) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(body));
}
async function readJson(req) {
  if (!/^application\/json(?:;|$)/i.test(req.headers['content-type'] || '')) throw Object.assign(Error('JSON required'), { status: 415 });
  let size = 0; const chunks = [];
  for await (const chunk of req) {
    size += chunk.length;
    if (size > 16384) throw Object.assign(Error('Request too large'), { status: 413 });
    chunks.push(chunk);
  }
  try { return JSON.parse(Buffer.concat(chunks).toString() || '{}'); }
  catch { throw Object.assign(Error('Invalid JSON'), { status: 400 }); }
}

function createLockerHandler({ token, dataFile, now = () => Date.now() } = {}) {
  const store = createStore(dataFile);
  const { data } = store;
  const hits = new Map();
  const limited = (uid, kind) => {
    const [max, windowMs] = LIMITS[kind], key = kind + ':' + uid, t = now();
    const list = (hits.get(key) || []).filter(x => t - x < windowMs);
    if (list.length >= max) { hits.set(key, list); return true; }
    list.push(t); hits.set(key, list); return false;
  };
  const identify = req => {
    if (!token) return null;
    try { return validateInitData(req.headers['x-init-data'], token); } catch { return null; }
  };
  const userRecord = (user, profile) => {
    const id = String(user.id);
    const record = data.users[id] ??= { profile: cleanProfile({}, user.first_name), stats: cleanStats(), hidden: false, alias: 1000 + Object.keys(data.users).length };
    if (profile) record.profile = cleanProfile(profile, user.first_name);
    return record;
  };
  const author = (uid, anonymous) => {
    const p = data.users[uid]?.profile || cleanProfile();
    if (anonymous || p.mode === 'anon') return { name: p.anonName || 'Аноним', emoji: p.anonEmoji || '🕶️', anonymous: true, theme: 'night' };
    return { name: p.name, emoji: p.emoji, number: p.number, position: p.position, team: p.team, theme: p.theme, bio: p.bio };
  };
  const view = (post, me, withComments = false) => ({
    id: post.id, type: post.type, text: post.text, result: post.result, createdAt: post.createdAt,
    author: author(post.uid, post.anonymous), mine: post.uid === me,
    reactions: Object.fromEntries(REACTIONS.map(r => [r, (post.reactions[r] || []).length])),
    myReactions: REACTIONS.filter(r => (post.reactions[r] || []).includes(me)),
    commentCount: post.comments.length,
    ...(withComments ? { comments: post.comments.map(c => ({ id: c.id, text: c.text, createdAt: c.createdAt, author: author(c.uid, false), mine: c.uid === me })) } : {}),
  });
  const findPost = id => data.posts.find(p => p.id === id && !p.hidden);

  return async (req, res, pathname) => {
    const user = identify(req), me = user ? String(user.id) : null;
    const url = new URL(req.url, 'http://localhost');
    const write = req.method !== 'GET';
    if (write && !token) { json(res, 503, { error: 'locker_not_configured' }); return; }
    if (write && !user) { json(res, 401, { error: 'telegram_required' }); return; }
    try {
      if (pathname === '/api/locker/feed' && req.method === 'GET') {
        const type = url.searchParams.get('type');
        const posts = data.posts.filter(p => !p.hidden && (!POST_TYPES.includes(type) || p.type === type)).slice(-60).reverse();
        json(res, 200, { posts: posts.map(p => view(p, me)), signedIn: !!user, configured: !!token }); return;
      }
      if (pathname === '/api/locker/league' && req.method === 'GET') {
        const metric = METRICS[url.searchParams.get('metric')] ? url.searchParams.get('metric') : 'discipline';
        const rows = Object.entries(data.users).filter(([, u]) => u.statsAt).map(([uid, u]) => ({ uid, u, value: METRICS[metric](u.stats) }))
          .sort((a, b) => b.value - a.value || a.u.statsAt - b.u.statsAt);
        const line = (r, i) => ({ rank: i + 1, value: r.value, me: r.uid === me, ...(r.u.hidden && r.uid !== me ? { name: 'Игрок #' + r.u.alias, emoji: '🕶️' } : { name: r.u.profile.name, emoji: r.u.profile.emoji, team: r.u.profile.team }) });
        const mine = rows.findIndex(r => r.uid === me);
        json(res, 200, { metric, total: rows.length, top: rows.slice(0, 50).map(line), me: mine >= 0 ? { ...line(rows[mine], mine), hidden: !!rows[mine].u.hidden } : null }); return;
      }
      const postMatch = pathname.match(/^\/api\/locker\/posts\/([\w-]{8,40})(?:\/(react|comments|report))?$/);
      if (postMatch && req.method === 'GET' && !postMatch[2]) {
        const post = findPost(postMatch[1]);
        if (!post) { json(res, 404, { error: 'not_found' }); return; }
        json(res, 200, { post: view(post, me, true) }); return;
      }
      if (pathname === '/api/locker/stats' && req.method === 'POST') {
        const body = await readJson(req), record = userRecord(user, body.profile);
        record.stats = cleanStats(body.stats); record.statsAt = now();
        if (typeof body.hidden === 'boolean') record.hidden = body.hidden;
        store.save(); json(res, 200, { ok: true }); return;
      }
      if (pathname === '/api/locker/posts' && req.method === 'POST') {
        const body = await readJson(req);
        const type = POST_TYPES.includes(body.type) ? body.type : 'talk';
        const text = cleanText(body.text, 1000), result = type === 'result' ? cleanResult(body.result) : null;
        if (!text && !result) { json(res, 400, { error: 'empty_post' }); return; }
        if (limited(me, 'post')) { json(res, 429, { error: 'too_many_posts' }); return; }
        userRecord(user, body.profile);
        const post = { id: randomUUID(), uid: me, type, text, result, anonymous: type === 'question' && body.anonymous === true, createdAt: now(), reactions: {}, comments: [], reports: [] };
        data.posts.push(post);
        if (data.posts.length > MAX_POSTS) data.posts.splice(0, data.posts.length - MAX_POSTS);
        store.save(); json(res, 201, { post: view(post, me) }); return;
      }
      if (postMatch && req.method === 'DELETE' && !postMatch[2]) {
        const post = findPost(postMatch[1]);
        if (!post) { json(res, 404, { error: 'not_found' }); return; }
        if (post.uid !== me) { json(res, 403, { error: 'forbidden' }); return; }
        data.posts.splice(data.posts.indexOf(post), 1);
        store.save(); json(res, 200, { ok: true }); return;
      }
      if (postMatch && req.method === 'POST' && postMatch[2]) {
        const post = findPost(postMatch[1]);
        if (!post) { json(res, 404, { error: 'not_found' }); return; }
        const body = await readJson(req);
        if (postMatch[2] === 'react') {
          if (!REACTIONS.includes(body.emoji)) { json(res, 400, { error: 'bad_reaction' }); return; }
          if (limited(me, 'react')) { json(res, 429, { error: 'too_many_reactions' }); return; }
          const list = post.reactions[body.emoji] ??= [];
          const at = list.indexOf(me);
          if (at >= 0) list.splice(at, 1); else list.push(me);
          store.save(); json(res, 200, { post: view(post, me) }); return;
        }
        if (postMatch[2] === 'comments') {
          const text = cleanText(body.text, 500);
          if (!text) { json(res, 400, { error: 'empty_comment' }); return; }
          if (post.comments.length >= MAX_COMMENTS) { json(res, 409, { error: 'thread_full' }); return; }
          if (limited(me, 'comment')) { json(res, 429, { error: 'too_many_comments' }); return; }
          userRecord(user, body.profile);
          post.comments.push({ id: randomUUID(), uid: me, text, createdAt: now() });
          store.save(); json(res, 201, { post: view(post, me, true) }); return;
        }
        if (post.uid === me) { json(res, 400, { error: 'own_post' }); return; }
        if (!post.reports.includes(me)) post.reports.push(me);
        if (post.reports.length >= HIDE_AFTER_REPORTS) post.hidden = true;
        store.save(); json(res, 200, { ok: true, hidden: !!post.hidden }); return;
      }

      if (pathname === '/api/locker/chat' && req.method === 'GET') {
        const since = Number(url.searchParams.get('since') || 0);
        const list = (data.messages || []).filter(m => !m.hidden && m.createdAt > since).slice(-80);
        json(res, 200, { messages: list.map(m => ({
          id: m.id, text: m.text, kind: m.kind || 'text', media: m.media || null, pollId: m.pollId || null,
          createdAt: m.createdAt, mine: m.uid === me,
          author: author(m.uid, data.users[m.uid]?.profile?.mode === 'anon'),
        })), signedIn: !!user }); return;
      }
      if (pathname === '/api/locker/chat' && req.method === 'POST') {
        if (limited(me, 'message')) { json(res, 429, { error: 'too_many_posts' }); return; }
        const body = await readJson(req);
        userRecord(user, body.profile);
        const kind = ['text', 'image', 'video', 'sticker', 'poll', 'challenge'].includes(body.kind) ? body.kind : 'text';
        const text = cleanText(body.text, 2000);
        let media = null;
        if (kind === 'image' && typeof body.media === 'string' && body.media.startsWith('data:image/') && body.media.length < 350000) media = body.media;
        if (kind === 'video' && typeof body.media === 'string' && /^https:\/\//.test(body.media)) media = cleanText(body.media, 400);
        if (kind === 'sticker') media = cleanText(body.media || body.text, 16) || '🏒';
        let pollId = null;
        if (kind === 'poll') {
          const question = cleanText(body.question || text, 160);
          const options = (Array.isArray(body.options) ? body.options : []).map(o => cleanText(o, 60)).filter(Boolean).slice(0, 4);
          if (!question || options.length < 2) { json(res, 400, { error: 'empty_post' }); return; }
          pollId = randomUUID();
          data.polls.push({ id: pollId, uid: me, question, options: options.map(label => ({ label, votes: [] })), createdAt: now() });
        }
        if (kind === 'challenge') {
          if (!text) { json(res, 400, { error: 'empty_post' }); return; }
        }
        if (!text && !media && !pollId) { json(res, 400, { error: 'empty_post' }); return; }
        const message = { id: randomUUID(), uid: me, kind, text, media, pollId, createdAt: now(), hidden: false };
        data.messages.push(message);
        if (data.messages.length > 4000) data.messages.splice(0, data.messages.length - 4000);
        store.save();
        json(res, 201, { message: { id: message.id, text, kind, media, pollId, createdAt: message.createdAt, mine: true, author: author(me, data.users[me]?.profile?.mode === 'anon') } }); return;
      }
      if (pathname === '/api/locker/stories' && req.method === 'GET') {
        const fresh = (data.stories || []).filter(st => !st.hidden && now() - st.createdAt < 86400e3);
        const byUser = {};
        for (const st of fresh) (byUser[st.uid] ??= []).push(st);
        const rings = Object.entries(byUser).map(([uid, items]) => ({
          uid, author: author(uid, data.users[uid]?.profile?.mode === 'anon'), mine: uid === me,
          items: items.sort((a,b)=>a.createdAt-b.createdAt).map(st => ({ id: st.id, media: st.media, text: st.text, createdAt: st.createdAt })),
        })).sort((a,b)=>(b.items.at(-1)?.createdAt||0)-(a.items.at(-1)?.createdAt||0));
        json(res, 200, { rings }); return;
      }
      if (pathname === '/api/locker/stories' && req.method === 'POST') {
        if (limited(me, 'story')) { json(res, 429, { error: 'too_many_posts' }); return; }
        const body = await readJson(req);
        userRecord(user, body.profile);
        const text = cleanText(body.text, 200);
        let media = null;
        if (typeof body.media === 'string' && body.media.startsWith('data:image/') && body.media.length < 450000) media = body.media;
        if (!media && !text) { json(res, 400, { error: 'empty_post' }); return; }
        const story = { id: randomUUID(), uid: me, text, media, createdAt: now(), hidden: false };
        data.stories.push(story);
        data.stories = data.stories.filter(st => now() - st.createdAt < 90000e3).slice(-500);
        store.save();
        json(res, 201, { story: { id: story.id, text, media, createdAt: story.createdAt } }); return;
      }
      const pollMatch = pathname.match(/^\/api\/locker\/polls\/([\w-]{8,40})\/vote$/);
      if (pollMatch && req.method === 'POST') {
        const poll = (data.polls || []).find(p => p.id === pollMatch[1]);
        if (!poll) { json(res, 404, { error: 'not_found' }); return; }
        const body = await readJson(req);
        const idx = Number(body.option);
        if (!Number.isInteger(idx) || idx < 0 || idx >= poll.options.length) { json(res, 400, { error: 'bad_reaction' }); return; }
        for (const opt of poll.options) {
          const at = opt.votes.indexOf(me); if (at >= 0) opt.votes.splice(at, 1);
        }
        poll.options[idx].votes.push(me);
        store.save();
        json(res, 200, { poll: { id: poll.id, question: poll.question, options: poll.options.map(o => ({ label: o.label, count: o.votes.length, mine: o.votes.includes(me) })) } }); return;
      }
      if (pathname === '/api/locker/me' && req.method === 'GET') {
        const record = me ? data.users[me] : null;
        json(res, 200, { signedIn: !!user, profile: record?.profile || null, gallery: record?.gallery || [], achievements: record?.achievements || [] }); return;
      }
      if (pathname === '/api/locker/me' && req.method === 'POST') {
        const body = await readJson(req);
        const record = userRecord(user, body.profile);
        if (Array.isArray(body.gallery)) {
          record.gallery = body.gallery.slice(0, 12).map(item => ({
            id: cleanText(item.id, 40) || randomUUID(),
            media: (typeof item.media === 'string' && item.media.startsWith('data:image/') && item.media.length < 350000) ? item.media : null,
            caption: cleanText(item.caption, 160),
          })).filter(x => x.media);
        }
        if (typeof body.bio === 'string') record.profile.bio = cleanText(body.bio, 280);
        store.save();
        json(res, 200, { profile: record.profile, gallery: record.gallery || [] }); return;
      }
      if (pathname.match(/^\/api\/locker\/profiles\/[\w-]+$/) && req.method === 'GET') {
        const uid = pathname.split('/').pop();
        const record = data.users[uid];
        if (!record) { json(res, 404, { error: 'not_found' }); return; }
        const hidden = record.hidden && uid !== me;
        json(res, 200, {
          profile: hidden ? { name: 'Игрок #' + record.alias, emoji: '🕶️', mode: 'anon' } : record.profile,
          gallery: hidden ? [] : (record.gallery || []),
          stats: record.stats || null,
        }); return;
      }
      json(res, 404, { error: 'not_found' });
    } catch (error) {
      json(res, error.status || 400, { error: 'invalid_request' });
    }
  };
}

module.exports = { createLockerHandler, lockerConfig };
