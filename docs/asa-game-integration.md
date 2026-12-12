# ASA Game in ASA Club

Selected source: `Gleb4ik44/asa_game_bot`, develop commit `805e00b67188cafb5f3dc339cbfb035d684cef90` (17 November 2026). The complete frontend snapshot is in `game/`, with original artwork, fonts and game modules. Club-specific changes: Vite/Router base `/game`, embedded navigation, Telegram host adapter, initial `/play` route and credential cache isolation.

The user selected the newer development version. Its existing backend and database remain in Railway project `asa_game_bot`, environment **Copy test bot**, service **mini-app**. Club connects to `https://mini-app-copy-test-bot.up.railway.app`. This is that version's existing database, not a migration or merge of the older production database.

## Boundaries

- Club navigation: Today, Route, Materials, ASA Game. Profile and Club progress are under the top-right avatar; Locker remains accessible from Profile.
- Access tiers in Club: `full` (Club + full Game hub) and `game_only` (Hockey manager `/game/cardgame` only). Payments still land in the Telegram bot; the Club UI already gates tabs and Game entry by tier.
- Club → Game rewards: saving morning monitoring calls Game `POST /api/checkin` through the credential bridge (same Telegram user). Club also postMessages progress into the Game iframe banner. Club does not mint Game coins or membership on the upstream.
- The Game frontend is served by Club and isolated in a same-origin iframe so its styles do not override Club.
- Club validates its Telegram login, then signs the same verified Telegram user ID for the Game server. Neither bot token nor translated credentials are returned to the browser.
- All Game API requests use the fixed configured upstream. PvP WebSocket upgrades allow only the air-hockey path, same-origin requests and backend-issued tickets.
- Existing Game profiles retain their data. First-time users follow the original Game bot registration flow; no currency, subscription or administrative rights are fabricated by Club.
- Browser users open the Mini App through @ASAClub_app. Real player login requires Telegram.

## Development and delivery

`npm ci --prefix game` then `npm run build --prefix game`, `npm run check`, `npm start`.
Docker builds both applications and copies only production files to the runtime image.
`node test/preview-game.cjs` runs a localhost-only UI fixture at port 4330 using synthetic credentials and a local stub. It never connects to real player data and is excluded from the runtime image.

`GAME_UPSTREAM_URL`, `GAME_UPSTREAM_BOT_TOKEN`, `GAME_BOT_USERNAME` are configured in Railway. `scripts/connect-game-railway.cjs` transfers the selected service's token via stdin without printing it, and fails if development authentication bypass is enabled.

UI smoke checks cover Club navigation/profile/progress, Game catalog and local mini-game interaction in the embedded viewport. Server tests cover signed identity translation, rejected credentials, static assets/deep links and WebSocket forwarding. Real Telegram account, purchases, PvP with two players and saved matches require device/account acceptance testing; no real currency is spent during automated checks.
