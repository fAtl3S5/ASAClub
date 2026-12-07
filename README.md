# ASA Club

Telegram Mini App и адаптивное веб-приложение ASA Club. В Telegram — вход через профиль, нижняя навигация и нативная кнопка «Назад». В обычном браузере приложение также работает. Пользовательский интерфейс отделён от презентационного стенда.

- Приложение: https://asa-club.up.railway.app
- Бот и запуск Mini App: https://t.me/ASAClub_app?start=club
- Настройка Telegram: [docs/telegram-mini-app.md](docs/telegram-mini-app.md).
- Палитра, логотип и шрифты Pro/Lite: [docs/brand-system.md](docs/brand-system.md). Светлая и тёмная темы переключаются в шапке или в личных данных; шрифты встроены в HTML.
- Прежний адрес также работает: https://asa-club-production.up.railway.app
- Скачать автономный HTML: https://asa-club.up.railway.app/download/ASA-Club.html
- Прежний стенд с рамкой телефона, картой экранов, 61 проверкой и демо-админкой: https://asa-club.up.railway.app/preview
- Railway: https://railway.com/project/b7cccc26-3ff8-4c6c-919b-d59c11ba04ad
- Окружение: `production`, сервис: `asa-club`, репозиторий: `fAtl3S5/ASAClub`, ветка: `main`.

Статус подключения: приложение опубликовано. Railway GitHub App активен с доступом только к `fAtl3S5/ASAClub`; для production подключён deployment trigger ветки `main`. Оба публичных адреса обслуживают один сервис по HTTPS. Ссылки открываются в обычном браузере без GitHub, Railway или Codex.

## Запуск

Требуется Node.js 24 LTS.

```sh
npm ci
npm run dev
```

Приложение: http://localhost:3000. Для другого порта задайте переменную окружения `PORT`.

```sh
npm run check
npm run build
npm start
```

## Структура

- `src/` — исходные экраны, логика, стили и встроенное изображение.
- `src/product.template.html`, `product.css`, `product.js` — интерфейс и поведение пользовательского приложения.
- `scripts/build.cjs` — сборка автономного приложения `dist/index.html` и отдельного стенда `dist/preview.html`.
- `server.cjs` — HTTP-сервер без сторонних зависимостей; слушает `0.0.0.0:$PORT`.
- `test/` — проверки выдачи приложения, healthcheck, HTTP-методов и закрытых путей.
- `docs/demo-guide.md` — памятка по демонстрации.
- `Dockerfile` — сборка и тесты на Node.js 24, запуск под непривилегированным пользователем.
- `.railway/railway.ts` — настройки источника GitHub, сборки, healthcheck и перезапуска Railway (актуальный формат IaC).

## Размещение в Railway

Для первого запуска нужен доступ к проекту в Railway с действующим тарифом. Свяжите локальную папку с отдельным проектом Club и окружением production, затем примените конфигурацию:

```sh
railway link --project YOUR_PROJECT_ID --environment production
railway config plan
railway config apply --yes
railway service source connect --repo fAtl3S5/ASAClub --branch main --service asa-club
railway domain --service asa-club --port 3000
```

Перед apply проверьте план: он должен добавлять только сервис `asa-club`, без удаления ресурсов. Если выбран проект с другими приложениями, сначала адаптируйте конфигурацию для совместного проекта; текущий файл предназначен для отдельного проекта Club.

Источник — `fAtl3S5/ASAClub`, ветка `main`, корень `/`. Railway собирает Dockerfile автоматически. Сервер принимает порт из Railway; Telegram использует секреты из Railway Variables. CLI должен быть авторизован в нужном workspace, а интеграция Railway GitHub должна иметь доступ к репозиторию.

- `/` — приложение.
- `/preview` — прежний демонстрационный стенд. Он не является административной панелью приложения и не имеет доступа к его данным.
- `/health` — статус сервера и идентификатор сборки.
- `/download/ASA-Club.html` — автономный файл для скачивания.

После подключения источника коммиты в `main` запускают автоматический деплой Railway. Перед публикацией Dockerfile выполняет сборку и тесты; GitHub Actions также выполняет `npm run check`. После успешной проверки `/health` новая версия становится активной. Изменения инфраструктуры в `.railway/railway.ts` требуют отдельного `railway config plan` / `apply`: Railway не применяет этот файл автоматически при push.

## Границы текущей версии

Работают анкета, личный маршрут, выполнение заданий с однократным начислением XP, дневник самочувствия, замеры, заметки, редактирование профиля, поиск и сохранение карточек материалов, выгрузка данных в JSON. Новый пользователь начинает с нулевого прогресса, без вымышленных игроков и оплаченной подписки. Состояние приложения (`asa-club-app-v1`) отделено от данных старого стенда.

Данные Club остаются в localStorage конкретного устройства. Сервер проверяет подпись входа Telegram; для каждого подтверждённого аккаунта используется отдельное хранилище. Сервер не хранит анкеты, видео, заявки или платежные данные Club. ASA Game подключена как встроенный frontend с проксированием к существующему FastAPI backend (см. [docs/asa-game-integration.md](docs/asa-game-integration.md)); игровые балансы живут в отдельной серверной базе и не смешиваются с XP Club. Облачная синхронизация Club, реальные видео библиотеки, оплата Club, общий чат, заявки специалистам и ИИ ещё не подключены. В приложении эти сервисы имеют честные состояния недоступности; симуляции остались только на `/preview`. Начальные задания — образец программы для дальнейшего наполнения ASA.

Следующие отдельные этапы: регистрация нового игрока из Club через Game API, серверное хранение прогресса Club, реальные программы и видео ASA, платежи, уведомления, заявки специалистам и ИИ.

## Обновления

Редактируйте файлы в `src/`, выполните `npm run check`, затем сделайте commit и push в `main`. Папка `dist/` генерируется при сборке и не хранится в Git. Секреты задаются в Railway Variables и не добавляются в репозиторий.

Документация: [Railway autodeploys](https://docs.railway.com/deployments/github-autodeploys), [healthchecks](https://docs.railway.com/deployments/healthchecks).
