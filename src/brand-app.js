const brandSettings = views.settings;
views.settings = () => brandSettings().replace('</section>', `<section class="appearance-card card" aria-labelledby="appearance-title"><div class="eyebrow">ТВОЁ ПРОСТРАНСТВО</div><h3 id="appearance-title">Оформление</h3><div class="theme-options" role="group" aria-label="Цветовая тема">${[['auto','Авто'],['light','Светлая'],['dark','Тёмная']].map(([value,label])=>`<button data-action="brand-theme" data-value="${value}" aria-pressed="${asaThemePreference===value}">${label}</button>`).join('')}</div><p class="privacy-note">Автоматическая тема следует настройкам Telegram или устройства.</p></section><section class="card" style="margin-top:12px"><div class="eyebrow">ДЛЯ ТРЕНЕРОВ</div><label class="form-label" for="staff-code">Код доступа к редактору материалов</label><input id="staff-code" class="field" placeholder="код" autocomplete="off">${actionBtn('Открыть редактор', 'cv3-staff-unlock', 'secondary wide')}</section></section>`);
const brandAction = handleAction;
function updateThemeControls() {
  const toggle = document.querySelector('.theme-button');
  const restoreFocus = toggle === document.activeElement;
  if (toggle) toggle.outerHTML = asaThemeToggle();
  if (restoreFocus) document.querySelector('.theme-button')?.focus();
  document.querySelectorAll('.theme-options button').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.value === asaThemePreference)));
}
handleAction = async function (action, value, element) {
  if (action === 'brand-theme') {
    if (!['auto','light','dark'].includes(value)) return;
    asaThemePreference = value;
    try { localStorage.setItem('asa-club-theme', value); } catch {}
    // Theme changes only update colors and controls, preserving all form drafts.
    applyASATheme(); updateThemeControls();
    return;
  }
  return brandAction(action, value, element);
};
const followSystemTheme = () => {
  if (asaThemePreference !== 'auto') return;
  applyASATheme();
  updateThemeControls();
};
asaThemeMedia.addEventListener('change', followSystemTheme);
if (asaTelegram.active) telegramWebApp.onEvent('themeChanged', followSystemTheme);
render();
