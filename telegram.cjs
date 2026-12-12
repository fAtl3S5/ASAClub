const { createHmac, timingSafeEqual } = require('node:crypto');

function equalSecret(a, b) {
  const left = Buffer.from(a || ''), right = Buffer.from(b || '');
  return left.length > 0 && left.length === right.length && timingSafeEqual(left, right);
}

function validateInitData(raw, token, now = Math.floor(Date.now() / 1000)) {
  if (!token || typeof raw !== 'string' || raw.length > 16384) throw Error('Invalid Telegram login');
  const params = new URLSearchParams(raw);
  const keys = [...params.keys()];
  if (new Set(keys).size !== keys.length) throw Error('Duplicate login fields');
  const hash = params.get('hash');
  if (!/^[a-f0-9]{64}$/.test(hash || '')) throw Error('Invalid signature');
  params.delete('hash');
  const check = [...params.entries()].sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0).map(([k, v]) => `${k}=${v}`).join('\n');
  const secret = createHmac('sha256', 'WebAppData').update(token).digest();
  const expected = createHmac('sha256', secret).update(check).digest('hex');
  if (!equalSecret(hash, expected)) throw Error('Invalid signature');
  const date = Number(params.get('auth_date'));
  if (!Number.isSafeInteger(date) || date <= 0 || now - date > 3600 || date - now > 30) throw Error('Expired login');
  const user = JSON.parse(params.get('user') || 'null');
  if (!user || !Number.isSafeInteger(user.id) || user.id <= 0 || typeof user.first_name !== 'string' || user.is_bot) throw Error('Invalid user');
  return { id: user.id, first_name: user.first_name.slice(0, 120), username: typeof user.username === 'string' ? user.username.slice(0, 32) : null };
}

function telegramConfig(env = process.env) {
  const username = /^[a-zA-Z0-9_]{5,32}$/.test(env.TELEGRAM_BOT_USERNAME || '') ? env.TELEGRAM_BOT_USERNAME : null;
  let appUrl = null;
  try { const url = new URL(env.TELEGRAM_APP_URL); if (url.protocol === 'https:' && !url.username && !url.password) appUrl = url.href; } catch {}
  return {
    token: (env.TELEGRAM_BOT_TOKEN || '').trim(),
    webhookSecret: (env.TELEGRAM_WEBHOOK_SECRET || '').trim(),
    username, appUrl,
  };
}

async function callBotApi(token, method, body) {
  const response = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(10000),
  });
  const data = await response.json().catch(() => ({}));
  return { ok: !!data.ok, status: response.status, description: data.description || '' };
}

// Only links to Telegram or to this app may be relayed, so the bot cannot be used to spread arbitrary URLs.
function safeMaterialUrl(raw, appUrl) {
  if (!raw) return null;
  let url;
  try { url = new URL(raw); } catch { return undefined; }
  if (url.protocol !== 'https:' || url.username || url.password) return undefined;
  const appHost = appUrl ? new URL(appUrl).host : null;
  if (url.host === 't.me' || (appHost && url.host === appHost)) return url.href;
  return undefined;
}

const clean = (value, max) => typeof value === 'string' ? value.replace(/[\u0000-\u0008\u000b-\u001f]/g, '').trim().slice(0, max) : '';

function json(res, status, body) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(body));
}

async function readJson(req) {
  if (!/^application\/json(?:;|$)/i.test(req.headers['content-type'] || '')) throw Object.assign(Error('JSON required'), { status: 415 });
  let size = 0; const chunks = [];
  for await (const chunk of req) {
    size += chunk.length;
    if (size > 32768) throw Object.assign(Error('Request too large'), { status: 413 });
    chunks.push(chunk);
  }
  try { return JSON.parse(Buffer.concat(chunks).toString()); }
  catch { throw Object.assign(Error('Invalid JSON'), { status: 400 }); }
}

// Read-only launch diagnostics. Never return a Telegram object, URL, chat ID or credential.
function clubTarget(raw) {
  try {
    const url = new URL(raw);
    if (url.protocol !== 'https:' || url.username || url.password ||
        !['asa-club.up.railway.app', 'asa-club-production.up.railway.app'].includes(url.host)) return 'external';
    return url.pathname === '/' ? 'club' : url.pathname === '/preview' ? 'preview' : 'other';
  } catch { return 'none'; }
}
function checkLaunch(config) {
  let expires = 0, cached;
  async function read(method) {
    const response = await fetch('https://api.telegram.org/bot' + config.token + '/' + method, {
      method: 'POST', redirect: 'error', signal: AbortSignal.timeout(6000),
    });
    if (!response.ok) throw Error('telegram_unavailable');
    const answer = await response.json();
    if (!answer.ok) throw Error('telegram_unavailable');
    return answer.result;
  }
  return () => {
    if (!config.token || !config.appUrl || !config.username) return { status: 'unconfigured' };
    if (!cached || Date.now() >= expires) {
      expires = Date.now() + 300000;
      cached = Promise.all([read('getMe'), read('getChatMenuButton'), read('getWebhookInfo')])
        .then(([bot, menu, webhook]) => ({
          status: 'ok',
          identity: bot.username?.toLowerCase() === config.username.toLowerCase(),
          app: clubTarget(config.appUrl),
          menu: menu.type === 'web_app' ? clubTarget(menu.web_app?.url) : 'none',
          sameAddress: config.appUrl === menu.web_app?.url,
          webhook: webhook.url === new URL('/api/telegram/webhook', config.appUrl).href,
        })).catch(() => ({ status: 'unavailable' }));
    }
    return cached;
  };
}
function createTelegramHandler(config = telegramConfig()) {
  const launch = checkLaunch(config);
  return async (req, res, pathname) => {
    if (pathname === '/api/telegram/launch') {
      if (req.method !== 'GET') { json(res, 405, { error: 'method_not_allowed' }); return; }
      json(res, 200, await launch());
      return;
    }
    if (pathname === '/api/telegram/config') {
      if (req.method !== 'GET') { res.setHeader('Allow', 'GET'); json(res, 405, { error: 'method_not_allowed' }); return; }
      json(res, 200, { configured: !!(config.token && config.username && config.appUrl), botUsername: config.username, botUrl: config.username ? `https://t.me/${config.username}` : null });
      return;
    }
    if (!['/api/telegram/auth', '/api/telegram/webhook', '/api/telegram/send-material'].includes(pathname)) { json(res, 404, { error: 'not_found' }); return; }
    if (req.method !== 'POST') { res.setHeader('Allow', 'POST'); json(res, 405, { error: 'method_not_allowed' }); return; }
    if (!config.token) { json(res, 503, { error: 'telegram_not_configured' }); return; }
    if (pathname.endsWith('/webhook') && (!config.appUrl || !equalSecret(req.headers['x-telegram-bot-api-secret-token'], config.webhookSecret))) {
      json(res, 403, { error: 'forbidden' }); return;
    }
    try {
      const data = await readJson(req);
      if (pathname.endsWith('/auth')) {
        let user;
        try { user = validateInitData(data?.initData, config.token); }
        catch { json(res, 401, { error: 'invalid_telegram_login' }); return; }
        json(res, 200, { user }); return;
      }
      if (pathname.endsWith('/send-material')) {
        let user;
        try { user = validateInitData(data?.initData, config.token); }
        catch { json(res, 401, { error: 'invalid_telegram_login' }); return; }
        const title = clean(data?.title, 200), summary = clean(data?.summary, 1500);
        const url = safeMaterialUrl(data?.url, config.appUrl);
        if (!title || url === undefined) { json(res, 400, { error: 'invalid_material' }); return; }
        const text = `📘 ${title}${summary ? '\n\n' + summary : ''}${url ? '\n\n' + url : ''}\n\nОтправлено из ASA Club.`;
        const body = { chat_id: user.id, text };
        if (config.appUrl) body.reply_markup = { inline_keyboard: [[{ text: 'Открыть ASA Club', web_app: { url: config.appUrl } }]] };
        const botApi = config.botApi || ((method, payload) => callBotApi(config.token, method, payload));
        let result;
        try { result = await botApi('sendMessage', body); }
        catch { json(res, 502, { error: 'telegram_unavailable' }); return; }
        if (!result.ok) { json(res, result.status === 403 ? 409 : 502, { error: result.status === 403 ? 'start_bot_first' : 'telegram_unavailable' }); return; }
        json(res, 200, { ok: true }); return;
      }
      const message = data?.message;
      // Reply only to a command sent in a private chat. Never post into a channel.
      if (message?.chat?.type === 'private' && Number.isSafeInteger(message.chat.id) && /^\/(start|app)(?:@[a-zA-Z0-9_]+)?(?:\s|$)/.test(message.text || '')) {
        json(res, 200, {
          method: 'sendMessage', chat_id: message.chat.id,
          text: 'Добро пожаловать в ASA Club!\n\nТвой хоккейный маршрут, задания и личный прогресс — в одном мини-приложении. Нажми кнопку ниже, чтобы начать.',
          reply_markup: { inline_keyboard: [[{ text: 'Открыть ASA Club', web_app: { url: config.appUrl } }]] },
        }); return;
      }
      json(res, 200, { ok: true });
    } catch (error) {
      json(res, error.status || 400, { error: 'invalid_request' });
    }
  };
}
module.exports = { validateInitData, telegramConfig, createTelegramHandler };
