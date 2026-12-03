/** Normalize the Telegram launch URL before React Router reads it. Keep auth data intact. */
export function startOnHome(): void {
  // Club hosts the complete game under its own route; never escape to /home.
  if (window.location.pathname.startsWith('/game')) return;
  const url = new URL(window.location.href);
  const launchData = new URLSearchParams(url.hash.slice(1));
  const telegramLaunch = launchData.has('tgWebAppData') || launchData.has('tgWebAppVersion')
    || url.searchParams.has('tgWebAppData') || Boolean(window.Telegram?.WebApp?.initData);
  if (telegramLaunch || url.pathname.replace(/\/$/, '') === '/play') {
    window.history.replaceState(window.history.state, '', '/home' + url.search + url.hash);
  }
}
