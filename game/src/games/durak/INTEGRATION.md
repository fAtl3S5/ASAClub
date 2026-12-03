# Durak and SeaBattle integration (TEST ONLY)

No shared application, navigation, package, backend or database files changed.
No commits, pushes, deployments, bot launches or real service writes.

## Parent-owned steps

1. From `miniapp/frontend`, install exact runtime versions:
   `npm install --save-exact battleships-engine@0.2.8 lodash@4.18.1`
   Durak needs no root dependency; its Apache-2.0 core is vendored.
2. Import default pages `src/pages/Durak.tsx` and `src/pages/SeaBattle.tsx`.
   Add routes `/play/durak` and `/play/seabattle` in the existing router.
3. Include both routes in App's `sportPage` predicate so `app-sport` applies.
   Retain the existing five-tab bottom navigation. Make `/play/*` select
   the Play tab in Navigation's active-route matching.
4. Add links from the game catalogue. Both pages include SportHeader and a
   `/play` back link; do not wrap them in another header.

No backend needed. No localStorage, telemetry, fetch or award endpoint calls.
Games reset on unmount; restart controls ask inline before discarding a game.
Both visibly state training-only, no XP/coins. Do not connect client outcomes
to trusted reward logic. The bot and hidden fleets are local training state,
not a security boundary or authoritative competitive result.

## Verification commands

Run from `miniapp/frontend`:

```powershell
node src/games/durak/smoke.mjs
node src/games/seabattle/smoke.mjs
node src/games/seabattle/typecheck.mjs
npm run typecheck
```

Smoke scripts use the existing Vite toolchain's esbuild. SeaBattle resolves the
root dependency first, then the isolated investigation install as a fallback.
Durak checks legality, card conservation, attack limits, take/discard,
last-trump refill, win/loss/draw and 200 full deterministic simulations.
SeaBattle checks placement, edges, overlap, turn gates, duplicate shots,
sink/endgame, public-feedback targeting and 50 complete games.

Optional isolated browser checks (no App.tsx/real API loaded):

```powershell
npm install --prefix .visual-check/durak-seabattle --ignore-scripts --no-audit --no-fund playwright@1.58.2 battleships-engine@0.2.8 lodash@4.18.1
node src/games/seabattle/visual-smoke.mjs
node src/games/seabattle/visual-smoke.mjs --serve
```

Playwright requires its Chromium browser installed, or set `CHROME_PATH` to
an existing local Chrome executable. Verification here used installed Chrome.
`--serve` is loopback-only
on port 5187, fails if occupied, and exposes `/play/durak` and `/play/seabattle`.
The browser test uses a free port and closes the server when done. Screenshots
go to ignored `.visual-check/durak-seabattle/screenshots`. The test imports
both pages in React StrictMode and the existing five-tab Navigation, but never
imports App.tsx, API clients, Telegram bootstrap, or backend code.

Rules and licenses: `vendor/ATTRIBUTION.md`, `vendor/LICENSE-APACHE-2.0.txt`,
and `../seabattle/ATTRIBUTION.md`. Battleship deliberately uses the upstream
international five-ship variant, described in its in-game help.

## Verified in this workspace

- Durak smoke passed: 200 seeded games, 20,348 moves, plus targeted fixtures.
- SeaBattle smoke passed: 50 games, 5,136 shots, plus targeted checks.
- Isolated strict TypeScript check passed for both pages and their imports.
- Browser smoke passed at 320, 390, 768 and 1440 pixels, with React StrictMode,
  no page errors, concealed enemy fleet and five navigation links.
- Screenshots reviewed at mobile and desktop sizes. Corrected trump-rank
  contrast found during visual inspection.

Parent installed root dependencies and connected routes/active-tab matching.
Integrated checks on localhost:5173 passed at 320, 390 and 1280 pixels through
the real /play hub, including both game flows, legal moves, rotation/placement,
bot shots, reset/cancel, return links, five fixed tabs and active Play state.
No API requests occurred; the Telegram script was intercepted before network
access. Full application `npm run typecheck` passed. No real Telegram device,
screen-reader session or integrated backend tested. Games intentionally do not
resume after leaving the page. Owned preview PID 5316 was stopped; the parent
server on port 5173 was left running.

Repeat integrated checks with installed Chrome, without starting/stopping Vite:

```powershell
$env:CHROME_PATH = 'C:/Program Files/Google/Chrome/Application/chrome.exe'
node src/games/seabattle/integrated-smoke.mjs
```

Screenshots and the request/error report are in
`.visual-check/durak-seabattle/integrated`. Viewport images preserve the real
fixed navigation; `-full` images temporarily expand the internal scroller and
move navigation to document flow so all content remains visible in one image.

## Distributed notices

`public/licenses/durak-APACHE-2.0.txt` and `durak-ATTRIBUTION.md` preserve the
complete source license and provenance/modification notices. Namespaced files
also preserve the actual installed MIT/ISC dependency licenses, including
lodash and Lucide's Feather notices. `durak-seabattle-NOTICES.txt` indexes these
files and versions. battleships-engine has no upstream LICENSE file; the
distributed MIT text explicitly distinguishes its declared metadata from the
included standard terms. Both in-game help sections link to public notices.

Vite copies these public files to `dist/licenses`; the existing Docker stage
copies that directory with the rest of dist. No Docker changes required.

```powershell
node src/games/seabattle/license-smoke.mjs
node node_modules/vite/bin/vite.js build --outDir .visual-check/durak-seabattle/distribution-check
node src/games/seabattle/license-smoke.mjs --dist .visual-check/durak-seabattle/distribution-check
```

The distribution check builds to an isolated ignored directory, preserving
the parent's root dist. The license check compares source/public/built bytes
and fails when a documented dependency version changes without updated notices.

Verified: the isolated production build succeeded and all 15 public license
and notice files matched the built copies byte-for-byte. Vite reported the
existing large shared chunk warning. The final integrated browser rerun after
adding license links passed all three widths without API requests, page/console
errors, or failed local resources. Thirty PNG screenshots were produced.
