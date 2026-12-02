# Railway

Конфигурация `.railway/railway.ts` предназначена для отдельного проекта ASAClub.

1. `npm ci`
2. `railway link --project PROJECT_ID --environment production`
3. `railway config plan` — проверить, что меняется только Club.
4. `railway config apply --yes` — создать/обновить сервис из GitHub.
5. Предоставить Railway GitHub App доступ к `fAtl3S5/ASAClub`, затем `railway service source connect --repo fAtl3S5/ASAClub --branch main --service asa-club` — подключить автообновления. Проверить запуск нового деплоя после push: одного указания source в IaC недостаточно.
6. `railway domain --service asa-club --port 3000` — выпустить адрес.

На Windows для `config plan/apply` каталог с нативным `railway.exe` должен стоять в PATH перед npm-обёрткой: IaC SDK запускает CLI через execFile.

Секретов в файле нет. Не применять конфигурацию целого проекта к общему проекту с другими сервисами. Для такого проекта сначала импортируйте конфигурацию или согласуйте отдельную область управления.

После первоначального подключения новые коммиты приложения в main развёртываются автоматически. Изменения IaC применяются отдельно.
