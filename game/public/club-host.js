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
  window.addEventListener('message', event => {
    if (event.origin !== location.origin || event.source !== parent) return;
    if (event.data?.type === 'asa-game-back-click') {
      if (callbacks.size) [...callbacks].forEach(fn => fn());
      else history.back();
    }
  });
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
