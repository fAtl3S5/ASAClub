/* Same-origin host adapter. Credentials stay in memory and are verified by Club. */
(() => {
  if (parent === window) return;
  let host;
  try { if (parent.location.origin !== location.origin) return; host = parent.Telegram?.WebApp; } catch { return; }
  document.documentElement.classList.add('club-embedded');
  const callbacks = new Set();
  const back = {
    isVisible: false,
    show() { this.isVisible = true; parent.postMessage({type:'asa-game-back', visible:true}, location.origin); },
    hide() { this.isVisible = false; parent.postMessage({type:'asa-game-back', visible:false}, location.origin); },
    onClick(fn) { callbacks.add(fn); }, offClick(fn) { callbacks.delete(fn); },
  };
  const showClubProgress = (payload) => {
    let banner = document.getElementById('asa-club-progress-banner');
    if (!banner) {
      banner = document.createElement('div');
      banner.id = 'asa-club-progress-banner';
      banner.setAttribute('role', 'status');
      banner.style.cssText = 'position:fixed;left:12px;right:12px;top:12px;z-index:9999;padding:12px 14px;border-radius:14px;background:#01002a;color:#fff;font:700 13px/1.35 Manrope,system-ui,sans-serif;box-shadow:0 10px 30px rgba(0,0,0,.28);display:flex;gap:10px;align-items:flex-start';
      document.documentElement.appendChild(banner);
    }
    const xp = Number(payload.clubXp) || 0;
    const synced = payload.checkinToday ? 'Чек-ин Club уже в игре.' : 'Сохраните мониторинг в Club — придёт игровой XP.';
    banner.innerHTML = `<span style="flex:none;width:8px;height:8px;margin-top:5px;border-radius:50%;background:#00b3ce"></span><span><b style="display:block;font:700 12px/1 Oswald,sans-serif;letter-spacing:.08em;color:#29d4ee;margin-bottom:4px">CLUB → GAME</b>${synced}<br><span style="opacity:.8">Club XP: ${xp.toLocaleString('ru-RU')}${payload.streak ? ' · серия ' + payload.streak : ''}</span></span>`;
    if (typeof clearTimeout === 'function') clearTimeout(showClubProgress._timer);
    showClubProgress._timer = typeof setTimeout === 'function' ? setTimeout(() => banner.remove(), 5200) : null;
  };
  window.addEventListener('message', event => {
    if (event.origin !== location.origin || event.source !== parent) return;
    if (event.data?.type === 'asa-game-back-click') {
      if (callbacks.size) [...callbacks].forEach(fn => fn());
      else history.back();
    }
    if (event.data?.type === 'asa-club-progress') showClubProgress(event.data);
  });
  // Hide Club's bottom tabs while a game field has the phone keyboard.
  // Guard DOM APIs: host unit tests run this file in a minimal vm without EventTarget.
  const canListen = typeof document?.addEventListener === 'function'
    && typeof window?.addEventListener === 'function';
  if (canListen) {
    const isField = (el) => el instanceof HTMLElement && el.matches('input:not([type="button"]):not([type="submit"]):not([type="checkbox"]):not([type="radio"]):not([type="file"]), textarea, select, [contenteditable="true"]');
    let keyboardOpen = false;
    const setKeyboard = (open) => {
      if (keyboardOpen === !!open) return;
      keyboardOpen = !!open;
      try { parent.postMessage({ type: 'asa-game-keyboard', open: keyboardOpen }, location.origin); } catch { /* ignore */ }
    };
    document.addEventListener('focusin', (event) => {
      if (isField(event.target)) setKeyboard(true);
    });
    document.addEventListener('focusout', () => {
      setTimeout(() => { if (!isField(document.activeElement)) setKeyboard(false); }, 0);
    });
    window.visualViewport?.addEventListener?.('resize', () => {
      if (!isField(document.activeElement)) return;
      const view = window.visualViewport;
      if (view && view.height < window.innerHeight * 0.82) setKeyboard(true);
    });
    window.addEventListener('pagehide', () => setKeyboard(false));
  }

  if (!host) return;
  const inert = () => {};
  const zero = {top:0, bottom:0, left:0, right:0};
  // Telegram exposes some controls as non-configurable, read-only properties.
  // Proxy an empty facade so our local BackButton does not violate those descriptors.
  window.Telegram = {WebApp: new Proxy({}, {
    get(_facade, key) {
      const target = host;
      if (key === 'BackButton') return back;
      if (key === 'viewportHeight' || key === 'viewportStableHeight') return innerHeight;
      if (key === 'safeAreaInset' || key === 'contentSafeAreaInset') return zero;
      if (['setHeaderColor','setBackgroundColor','setBottomBarColor','ready','expand','requestFullscreen','exitFullscreen'].includes(key)) return inert;
      if (key === 'onEvent' || key === 'offEvent') return (event, fn) => {
        if (event === 'viewportChanged') window[key === 'onEvent' ? 'addEventListener' : 'removeEventListener']('resize', fn);
        else target[key]?.(event, fn);
      };
      const value = target[key];
      return typeof value === 'function' ? value.bind(target) : value;
    },
  })};
})();
