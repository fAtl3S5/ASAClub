# Медиа академии в ASA Club

В каталоге `src/data/materials.json` — **496 карточек**. У **495** проставлен `mediaPath` вида `{messageId}/{fileName}` (1 файл пропущен: Telegram не отдаёт `Вылезание на ворота.docx`).

Файлы **не в Git** (~37 ГБ). Сервер отдаёт их по `/media/...` из `MEDIA_ROOT`.

## Как устроено в приложении

1. **Каталог / Материалы** — карточка открывает встроенный плеер (видео/аудио), PDF, фото или кнопку скачать.
2. **Маршрут недели (Пн · Ср · Пт)** — те же карточки из `academyBuildWeekPlan()`; файл играет внутри Club, без обязательного ухода в Telegram.
3. **Скачать / В мой Telegram** — download идёт с `/media/...`; кнопка Telegram по-прежнему шлёт ссылку на пост.

## Структура на диске

```text
$MEDIA_ROOT/
  26530/IMG_7023.MOV
  15554/IMG_9199.MP4
  …
```

По умолчанию: `MEDIA_ROOT=data/academy-media` (локально) или `/app/data/academy-media` (Docker/Railway).

Синхронизация с уже скачанного архива:

```bash
# локально после MTProto-выгрузки
ln -sfn /tmp/asa-tg-media/files data/academy-media

# или копия
rsync -a /tmp/asa-tg-media/files/ "$MEDIA_ROOT"/
```

С Яндекс.Диска (`/ASA_Academy_Media/files`):

```bash
rclone copy yd:/ASA_Academy_Media/files "$MEDIA_ROOT" --progress
```

Перепроставить пути в JSON после нового манифеста:

```bash
node scripts/apply-academy-media.cjs /path/to/downloaded.json
npm run build
```

## ENV

| Variable | Meaning |
| --- | --- |
| `MEDIA_ROOT` | Абсолютный путь к папке `{messageId}/{file}` |

На Railway нужен volume (или внешнее хранилище, смонтированное в `MEDIA_ROOT`) на ~40+ ГБ.

## История выгрузки

Раньше в Telegram Desktop JSON стояло `File not included…`. Актуальный архив снят по MTProto в `/tmp/asa-tg-media/files` и залит на Яндекс.Диск `/ASA_Academy_Media`.
