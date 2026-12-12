if (asaTelegram.user) {
  if (s.name === 'Игрок') s.name = asaTelegram.user.first_name;
  if (s.nickname === 'player' && asaTelegram.user.username) s.nickname = asaTelegram.user.username;
  persist();
  const telegramRender = render;
  render = function () {
    telegramRender();
    const rootScreen = productTabs.some(tab => tab[0] === current) || current === 'welcome';
    if (rootScreen) telegramWebApp.BackButton.hide(); else telegramWebApp.BackButton.show();
  };
  telegramWebApp.BackButton.onClick(() => {
    if ($('#modal-root').innerHTML) { closeModal(); return; }
    if (current === '16' && window.asaGameBack?.()) return;
    handleAction('back', '', null);
  });
  const telegramModal = modal, telegramCloseModal = closeModal;
  modal = function (html, kind) { telegramModal(html, kind); telegramWebApp.BackButton.show(); };
  closeModal = function () {
    telegramCloseModal();
    if (productTabs.some(tab => tab[0] === current) || current === 'welcome') telegramWebApp.BackButton.hide();
  };
  const telegramAction = handleAction;
  handleAction = async function (action, value, element) {
    if (['complete', 'save-morning', 'product-note-save'].includes(action)) telegramWebApp.HapticFeedback?.impactOccurred('light');
    return telegramAction(action, value, element);
  };
  localNotice = () => '<p class="local-notice">Вход через Telegram подтверждён. Прогресс сохраняется на этом устройстве отдельно для твоего аккаунта. Синхронизация между устройствами пока не подключена.</p>';
  const telegramProfile = views.profile;
  views.profile = () => telegramProfile().replace('<div class="profile-grid">', '<div class="telegram-account"><span class="connection-dot"></span>Telegram подключён · ' + esc(asaTelegram.user.first_name) + '</div><div class="profile-grid">');
  views.about = () => page(`${title('ASA Club в Telegram','Твой личный маршрут внутри мини-приложения.')}<div class="card"><h3>Вход через Telegram</h3><p class="subtitle">Профиль подтверждён Telegram. Анкета, задания, самочувствие и замеры сохраняются на этом устройстве для твоего аккаунта.</p>${actionBtn('Скачать мои данные','product-export','secondary wide')}</div><div class="card"><h3>Следующие подключения</h3><p class="subtitle">Синхронизация между устройствами, видео академии, оплата и ответы специалистов ещё в разработке.</p></div><p class="privacy-note">ASA Club · ранний доступ</p>`);
  views.notifications = () => unavailable('Напоминания', 'Вход через Telegram подключён. Расписание личных напоминаний пока готовится.');
  render();
}
