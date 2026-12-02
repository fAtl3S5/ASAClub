// Telegram identity is accepted only after the server verifies initData.
const telegramWebApp = window.Telegram?.WebApp;
const asaTelegram = { active: !!telegramWebApp?.initData, user: null, storageKey: 'asa-club-app-v1' };
if (asaTelegram.active) {
  if (new URLSearchParams(location.hash.slice(1)).has('tgWebAppData')) history.replaceState(null, '', location.pathname + location.search);
  document.body.classList.add('telegram');
  const loading = document.createElement('div');
  loading.className = 'telegram-loading';
  loading.setAttribute('role', 'status');
  loading.innerHTML = '<b class="logo">ASA</b><h1>Твой Club в Telegram</h1><p>Подключаем личный профиль…</p>';
  document.body.append(loading);
  telegramWebApp.ready();
  telegramWebApp.expand();
  telegramWebApp.setHeaderColor?.('#f3f5f8');
  telegramWebApp.setBackgroundColor?.('#f3f5f8');
  if (telegramWebApp.isVersionAtLeast?.('7.10')) telegramWebApp.setBottomBarColor('#ffffff');
  const updateTelegramViewport = () => {
    const root = document.documentElement.style;
    root.setProperty('--asa-tg-height', (telegramWebApp.viewportStableHeight || innerHeight) + 'px');
    for (const edge of ['top', 'bottom', 'left', 'right']) {
      const inset = (telegramWebApp.safeAreaInset?.[edge] || 0) + (telegramWebApp.contentSafeAreaInset?.[edge] || 0);
      root.setProperty('--asa-tg-' + edge, inset + 'px');
    }
  };
  updateTelegramViewport();
  ['viewportChanged', 'safeAreaChanged', 'contentSafeAreaChanged'].forEach(event => telegramWebApp.onEvent(event, updateTelegramViewport));
  try {
    const response = await fetch('/api/telegram/auth', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ initData: telegramWebApp.initData }), signal: AbortSignal.timeout(12000),
    });
    if (!response.ok) throw Error(response.status === 503 ? 'not_configured' : 'login_failed');
    const { user } = await response.json();
    if (!Number.isSafeInteger(user?.id) || typeof user.first_name !== 'string') throw Error('login_failed');
    asaTelegram.user = user;
    asaTelegram.storageKey = 'asa-club-telegram-v1:' + user.id;
    loading.remove();
  } catch (error) {
    loading.innerHTML = '<b class="logo">ASA</b><h1>Пока не удалось войти</h1><p>' + (error.message === 'not_configured' ? 'Подключение бота ещё настраивается. Твои данные не изменены.' : 'Проверь интернет. Если ошибка повторится, закрой мини-приложение и открой его заново из бота.') + '</p><button class="primary">Повторить</button>';
    loading.querySelector('button').addEventListener('click', () => location.reload());
    return;
  }
}
