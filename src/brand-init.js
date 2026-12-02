// Shared identity taken from the existing ASA Performance Pro and Lite apps.
const asaBrandLogo = 'ASA_LOGO_ASSET';
const asaThemeMedia = window.matchMedia('(prefers-color-scheme: dark)');
let asaThemePreference = 'auto';
try { const saved = localStorage.getItem('asa-club-theme'); if (['auto','light','dark'].includes(saved)) asaThemePreference = saved; } catch {}
function asaBrandMark() {
  return `<span class="asa-brand"><img class="asa-brand-logo" src="${asaBrandLogo}" alt="Логотип ASA" width="44" height="44"><span class="asa-wordmark"><b>ASA</b><small>CLUB</small></span></span>`;
}
function applyASATheme() {
  const telegram = window.Telegram?.WebApp;
  const theme = asaThemePreference === 'auto' ? (telegram?.initData ? telegram.colorScheme : asaThemeMedia.matches ? 'dark' : 'light') : asaThemePreference;
  document.documentElement.dataset.theme = theme === 'dark' ? 'dark' : 'light';
  document.querySelector('meta[name="theme-color"]').content = '#01002a';
  if (telegram?.initData) {
    telegram.setHeaderColor?.('#01002a');
    telegram.setBackgroundColor?.(theme === 'dark' ? '#090c1b' : '#f3f6f8');
    if (telegram.isVersionAtLeast?.('7.10')) telegram.setBottomBarColor(theme === 'dark' ? '#12182a' : '#ffffff');
  }
}
function asaThemeToggle() {
  const dark = document.documentElement.dataset.theme === 'dark';
  const glyph = dark ? '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/>' : '<path d="M20.5 13.3A8.5 8.5 0 0 1 10.7 3.5 8.5 8.5 0 1 0 20.5 13.3Z"/>';
  return `<button class="icon-btn theme-button" data-action="brand-theme" data-value="${dark?'light':'dark'}" aria-label="Включить ${dark?'светлую':'тёмную'} тему" title="Сменить тему"><svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${glyph}</svg></button>`;
}
applyASATheme();
const asaBrandLink = document.querySelector('.brand-link');
if (asaBrandLink) asaBrandLink.innerHTML = asaBrandMark();
const asaFavicon = document.createElement('link');
asaFavicon.rel = 'icon'; asaFavicon.href = asaBrandLogo; document.head.append(asaFavicon);
