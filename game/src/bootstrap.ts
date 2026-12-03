import './components/brand-loading.css';

let committed = false;
const SESSION_KEY = 'asa.insignia.startup';

/** Keep the HTML recovery handoff immediate; decoration never gates React or its fetches. */
export function finishBootstrap(): void {
  if (committed) return;
  committed = true;
  const recovery = document.getElementById('asa-startup')?.dataset.state === 'recovery';
  window.dispatchEvent(new Event('asa:first-commit'));
  let seen = false;
  try { seen = sessionStorage.getItem(SESSION_KEY) === '1'; sessionStorage.setItem(SESSION_KEY, '1'); } catch { /* Once per document without storage. */ }
  if (seen || recovery) return;
  const firstPaint = performance.getEntriesByName('first-contentful-paint')[0]?.startTime ?? performance.now();
  const elapsed = Math.max(0, performance.now() - firstPaint);
  if (elapsed >= 1800) return;
  const splash = document.createElement('div');
  splash.className = 'asa-loading asa-session-splash';
  splash.setAttribute('aria-hidden', 'true');
  splash.style.setProperty('--startup-elapsed', `-${elapsed}ms`);
  const logo = document.createElement('img');
  logo.className = 'asa-loading__logo';
  logo.src = '/asa-game-atlas-v1.png';
  logo.alt = '';
  logo.width = logo.height = 120;
  const wordmark = document.createElement('span');
  wordmark.className = 'asa-loading__wordmark';
  wordmark.append('ASA ');
  const game = document.createElement('span');
  game.textContent = 'GAME';
  wordmark.append(game);
  const progress = document.createElement('div');
  progress.className = 'asa-loading__indicator';
  splash.append(logo, wordmark, progress);
  document.body.append(splash);
  window.setTimeout(() => splash.classList.add('is-leaving'), Math.max(0, 1600 - elapsed));
  window.setTimeout(() => splash.remove(), 1800 - elapsed);
}
