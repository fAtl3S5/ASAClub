// Run with Railway-injected variables. Never print credentials or API URLs.
const { telegramConfig } = require('../telegram.cjs');
const config = telegramConfig();
async function api(method, body = {}) {
  let result;
  try {
    const response = await fetch(`https://api.telegram.org/bot${config.token}/${method}`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body), signal: AbortSignal.timeout(15000),
    });
    result = await response.json();
  } catch { throw Error(`Telegram ${method}: connection failed`); }
  if (!result.ok) throw Error(`Telegram ${method}: request rejected (${result.error_code || 'unknown'})`);
  return result.result;
}
async function main() {
  if (!config.token || !config.username || !config.appUrl || !/^[A-Za-z0-9_-]{32,256}$/.test(config.webhookSecret)) throw Error('Telegram environment is incomplete');
  const bot = await api('getMe');
  if (bot.username.toLowerCase() !== config.username.toLowerCase()) throw Error('Bot identity does not match TELEGRAM_BOT_USERNAME');
  const webhookUrl = new URL('/api/telegram/webhook', config.appUrl).href;
  const previous = await api('getWebhookInfo');
  if (previous.url && previous.url !== webhookUrl) throw Error('This bot already has a different webhook. Review before replacing it.');
  if (process.argv.includes('--inspect')) {
    const menu = await api('getChatMenuButton');
    console.log(JSON.stringify({ username: bot.username, mainMiniApp: !!bot.has_main_web_app, webhookConfigured: previous.url === webhookUrl, pendingUpdates: previous.pending_update_count, lastErrorDate: previous.last_error_date || null, menu }, null, 2));
    return;
  }
  const response = await fetch(new URL('/api/telegram/config', config.appUrl), { signal: AbortSignal.timeout(15000) });
  const live = await response.json();
  if (!response.ok || !live.configured || live.botUsername !== config.username) throw Error('Deploy the configured Mini App before setting up the bot');
  await api('setMyCommands', { commands: [{ command: 'start', description: 'Открыть ASA Club' }, { command: 'app', description: 'Запустить мини-приложение' }] });
  await api('setMyDescription', { description: 'ASA Club — твой следующий уровень в хоккее. Личный маршрут, задания, самочувствие и прогресс. Нажми «Открыть Club», чтобы запустить мини-приложение.' });
  await api('setMyShortDescription', { short_description: 'Твой хоккейный маршрут, задания и прогресс — в мини-приложении ASA Club.' });
  await api('setChatMenuButton', { menu_button: { type: 'web_app', text: 'Открыть Club', web_app: { url: config.appUrl } } });
  await api('setWebhook', { url: webhookUrl, secret_token: config.webhookSecret, allowed_updates: ['message'] });
  const confirmed = await api('getWebhookInfo'), menu = await api('getChatMenuButton');
  if (confirmed.url !== webhookUrl || menu.type !== 'web_app' || menu.web_app?.url !== config.appUrl) throw Error('Bot setup verification failed');
  console.log(JSON.stringify({ username: bot.username, webhookConfigured: true, menuConfigured: true, startUrl: `https://t.me/${bot.username}?start=club`, mainMiniApp: !!bot.has_main_web_app }, null, 2));
}
main().catch(error => { console.error(error.message); process.exitCode = 1; });
