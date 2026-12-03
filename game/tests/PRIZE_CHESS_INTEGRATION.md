# Cases, Wheel and Chess: Test-Only Handoff

## Integration

- Existing exports and props are preserved. Parent can render `WheelOfFortune` at `/play/wheel` with `open`, `onClose` and optional `onCoins`. `onCoins` runs once when the server confirms a spin, independently of animation completion.
- Keep existing Cases and Chess routes. No edits were made to App, Navigation, Play, the API client, package manifests, backend main or models.
- Components import their own CSS. No global stylesheet registration is needed.
- New production files: `src/components/LootReel.tsx`, `PrizeGlyph.tsx`, `PrizeExperience.tsx`, `prize-experience.css`, `chess-experience.css`.
- Updated production files: `src/pages/Cases.tsx`, `ChessLobby.tsx`, `ChessBot.tsx`, `ChessGame.tsx`; `src/components/WheelOfFortune.tsx`, `ChessBoard.tsx`; `../backend/routers/chess_game.py`.
- Added test/handoff files: `tests/prize-chess.html`, `tests/prize-chess-harness.tsx`, `tests/prize-chess-smoke.mjs`, `tests/prize-chess.tsconfig.json`, this document, and `../backend/tests/test_chess_rewards.py`.
- No new production dependencies. Uses existing React 18, lucide-react, chess.js, python-chess and SQLAlchemy. No schema changes.

## Behavior

- Cases make exactly one opening POST. The horizontal reel's landing cell contains the actual server result. Other cells show rarity categories, not fabricated awarded amounts. Skip and reduced-motion never trigger API calls. One status refresh follows a confirmed opening, and its failure never discards the prize.
- The winning cell and result use a faceted `PrizeGlyph` built from styled Lucide icons for coins, XP, mixed rewards, cards and special rewards. Server `prize_label` and amounts stay verbatim; system `prize_emoji` is not rendered. The rarity legend no longer asserts outdated client percentages (the existing server has coin-only and daily/pity-dependent pools). No server odds were changed.
- Wheel animation targets the exact center of the server's prize index. A mismatched catalog shows the returned prize directly and requires a status refresh; it never substitutes a local reward. Skip snaps to the final sector. Existing odds and case reward economy are untouched.
- Both reward surfaces prevent same-tick double submission, clean animation timers, trap dialog focus, support Escape and restore focus. While a POST is pending, dismissal is disabled. Failed/ambiguous requests require an explicit status-only refresh; no automatic POST retry occurs.
- Chess retains the existing engines and PvE/PvP modes. Legal movable pieces, destinations, coordinates, check and turn are visible. Arrow keys move focus; Enter/Space select or move. Underpromotion remains supported. PvP keeps the last server-confirmed board and ignores stale polling responses. Bot thinking timers are cancelled on reset/unmount.
- PvE result reports remain statistics only, with no XP/coin changes. They are not trusted proof of a win.

## Anti-Farm

- Existing eligibility stays: at least 10 halfmoves; at most 4 reward wins per UTC day; only the first win against an opponent that day qualifies. A short first win still disqualifies later wins against that same opponent that day, preserving the original behavior.
- Match rows use `FOR UPDATE` for moves, result actions and timeout polling. Settlement locks both participant rows in sorted ID order and refreshes ORM identities before checking caps and updating balances. The lock remains held through the caller's commit.
- Match-list polling commits each inspected live match before acquiring another match lock, avoiding a cycle between a player's reward lock and another locked match.
- Stake-bank log entries now use `Шахматы: банк ставки`, separate from `Шахматы: победа`. A stake-only win no longer consumes a base-reward slot. Total payout is unchanged. Existing historical logs are not migrated; old stake-only entries can conservatively consume slots until the next UTC day.
- Nonparticipants can no longer decline another match's draw offer.
- All chess stake debits/refunds now use refreshed, sorted user locks: accept, insufficient-funds cancellation, decline, cancel, pending expiry and settlement acquire the match lock first. Challenge creation acquires only sorted user locks, rechecks funds and never mutates/locks an existing match while holding wallets.
- Repeating an outgoing challenge now returns 400 and keeps the existing invitation and escrow unchanged. The player must explicitly cancel it or await a response before creating a replacement. This removes the legacy auto-cancel/refund path and its inverted lock order. Incoming/active pair checks still apply; no new schema constraint was added.

## Verification

From `miniapp/frontend`:

```powershell
node node_modules/typescript/bin/tsc --noEmit -p tests/prize-chess.tsconfig.json
# Point to a locally available Playwright package, or omit if installed normally:
$env:PLAYWRIGHT_MODULE_PATH = 'C:/Users/user/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright'
node tests/prize-chess-smoke.mjs
```

The smoke runner creates an isolated Vite server with environment-file loading disabled, replaces API methods with fixtures, blocks external/API network requests, and closes the browser/server in `finally`. It verifies exact reel centering, double clicks, skip/reduced-motion request counts, error/retry behavior, wheel target/callback counts, keyboard moves, stale selection, underpromotion, PvP recovery, bot opening and 320/390/1280px overflow checks. Screenshots go to `%TEMP%/asa-prize-chess-smoke`.

For a local fixture preview, run `node tests/prize-chess-smoke.mjs --serve`. The printed loopback URL accepts `?mode=cases`, `wheel`, `board`, `lobby`, `bot`, or `game`. This preview does not run the application backend or bot.

From `miniapp/backend`:

```powershell
python -m unittest discover -s tests -p test_chess_rewards.py -v
```

The 22 tests use an in-memory SQLite database and mocked notifications. They also retain stale ORM user identities while a separate transaction changes balances, then verify that every stake path uses the fresh balance and records match-before-wallet lock intent. Challenge tests verify no existing-match lock/write and no second escrow on a duplicate. Test dependencies include the existing backend dependencies plus `aiosqlite`; they can be installed outside the repository. No real database, bot token or application startup is needed.

Final local results (2026-10-06): all 22 backend tests passed after the stake audit; dedicated TypeScript and full `npm run typecheck` passed after the glyph changes; all 12 browser smoke groups passed with zero page errors; scoped `git diff --check` passed. Earlier full-project typecheck failures were resolved by the parallel integration work. No production build or live deployment was run. The temporary fixture preview on port 5198 was stopped; the main server on port 5173 was not changed.

## Remaining Gaps

- SQLite does not implement PostgreSQL row locking. Tests verify the generated PostgreSQL lock/order/refresh contract, but multi-connection contention needs an isolated PostgreSQL test database before release.
- Full-app routing, Telegram WebView behavior and live backend integration are the parent's integration checks. The isolated fixture checks do not validate those surfaces.
- The dedicated typecheck isolates these components and their existing imports; full-project typecheck also passed at handoff. The production bundle was not built here.
- The APIs do not supply an idempotency key or result-recovery endpoint. After a lost response, the UI cannot reconstruct the awarded prize and says the result is unconfirmed. Status refresh is required before another deliberate attempt.

## Primary References

- [chess.js API](https://jhlywa.github.io/chess.js/): board extraction and legal move generation.
- [python-chess core](https://python-chess.readthedocs.io/en/latest/core.html): server-side move validation.
- [SQLAlchemy populate_existing](https://docs.sqlalchemy.org/en/20/orm/queryguide/api.html#populate-existing): refresh identities after locking.

No commits, pushes, deployments, bot launches, or real service/database operations were performed.
