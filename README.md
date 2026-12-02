# ASA Club

Веб-версия интерактивного прототипа ASA Club: 23 основных экрана, маршрут показа с 61 проверкой и административный интерфейс.

- Приложение: https://asa-club.up.railway.app
- Прежний адрес также работает: https://asa-club-production.up.railway.app
- Скачать автономный HTML: https://asa-club.up.railway.app/download/ASA-Club.html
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
- `scripts/build.cjs` — сборка автономного `dist/index.html`.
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

Источник — `fAtl3S5/ASAClub`, ветка `main`, корень `/`. Railway собирает Dockerfile автоматически. Сервер принимает порт из Railway; секреты для текущего демо не требуются. CLI должен быть авторизован в нужном workspace, а интеграция Railway GitHub должна иметь доступ к репозиторию.

- `/` — приложение.
- `/health` — статус сервера и идентификатор сборки.
- `/download/ASA-Club.html` — автономный файл для скачивания.

После подключения источника коммиты в `main` запускают автоматический деплой Railway. Перед публикацией Dockerfile выполняет сборку и тесты; GitHub Actions также выполняет `npm run check`. После успешной проверки `/health` новая версия становится активной. Изменения инфраструктуры в `.railway/railway.ts` требуют отдельного `railway config plan` / `apply`: Railway не применяет этот файл автоматически при push.

## Границы текущей версии

Это опубликованный интерактивный прототип и основа для дальнейшей разработки, а не готовая система обработки данных игроков. Данные и замечания остаются в localStorage конкретного браузера. Сервер не хранит анкеты, видео, заявки или платежные данные. Интерфейс ролей админки демонстрационный и не является системой авторизации. Все примеры игроков вымышлены.

Для рабочего продукта следующие отдельные этапы: Telegram-авторизация, база данных и серверные права доступа, реальные программы и видео ASA, платежи, уведомления, заявки специалистам, ИИ и многопользовательские механики. Не вводите реальные персональные данные в демонстрационный профиль.

## Обновления

Редактируйте файлы в `src/`, выполните `npm run check`, затем сделайте commit и push в `main`. Папка `dist/` генерируется при сборке и не хранится в Git. Секреты задаются в Railway Variables и не добавляются в репозиторий.

Документация: [Railway autodeploys](https://docs.railway.com/deployments/github-autodeploys), [healthchecks](https://docs.railway.com/deployments/healthchecks).
