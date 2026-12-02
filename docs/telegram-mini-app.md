# ASA Club Telegram Mini App

The application runs at https://asa-club.up.railway.app/. Telegram opens the same application without a device mockup or presentation controls. `/preview` remains a separate reference.

## Configuration

Store these variables in the Railway `asa-club` production service, never in Git:

- `TELEGRAM_BOT_TOKEN`: BotFather token.
- `TELEGRAM_BOT_USERNAME`: `ASAClub_app` (without `@`).
- `TELEGRAM_APP_URL`: `https://asa-club.up.railway.app/`.
- `TELEGRAM_WEBHOOK_SECRET`: randomly generated URL-safe secret, at least 32 characters.

Deploy, then run `railway run --service asa-club --environment production -- node scripts/setup-telegram.cjs`. The script checks bot identity and refuses to replace an unrelated webhook. It configures the commands, description, Web App menu button and webhook. It does not post into any channel. Use `--inspect` for a read-only configuration check.

## Launch

Open https://t.me/ASAClub_app?start=club, press Start, then **Открыть ASA Club**. The persistent **Открыть Club** menu button also opens the Mini App. The bot link can be shared in a channel; admin access to the channel is unnecessary for this launch flow.

For an additional direct `?startapp` link and the prominent profile launch button, the owner must enable Main Mini App in BotFather: `/mybots` → ASAClub_app → Bot Settings → Configure Mini App → Enable Mini App, using the same HTTPS URL. Do not advertise `?startapp` as active until this setting is verified.

## Implementation and limits

- Telegram's official Web App SDK handles viewport, safe areas, native Back button and haptic feedback.
- `/api/telegram/auth` verifies HMAC-SHA256, signature length, duplicate fields, user identity and an authentication age of at most one hour (30-second future tolerance).
- Unverified `initDataUnsafe` is never used. A failed Telegram login blocks Mini App initialization; browser access still works separately.
- The validated ID selects a separate localStorage namespace per Telegram account. Existing browser data is not overwritten or silently imported. Progress is **local to this device**, not synchronized or trusted for payments/rewards.
- Authentication data is used only for this startup verification. No server session or server-side progress store exists yet. Future private API endpoints must authenticate each request using a proper server session or fresh signed data.
- The webhook requires the configured secret header and responds only to `/start` and `/app` in private chats. Telegram executes its JSON `sendMessage` response. This is stateless and does not promise exactly-once delivery.
- Paid access, video content, coach messaging and reminders still need their respective backend integrations.

Official references: https://core.telegram.org/bots/webapps and https://core.telegram.org/bots/api#setchatmenubutton.
