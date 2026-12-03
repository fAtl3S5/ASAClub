# Checkers and Air Hockey (test only)

Files owned by this workstream (all new, relative to `miniapp/`):

```text
backend/checkers_domain.py
backend/routers/checkers.py
backend/tests/test_checkers.py
frontend/src/pages/Checkers.tsx
frontend/src/pages/AirHockey.tsx
frontend/src/games/checkers.ts
frontend/src/games/checkers.css
frontend/src/games/airhockey.ts
frontend/src/games/airhockey.css
frontend/scripts/checkers-airhockey-preview.html
frontend/scripts/checkers-airhockey-preview.tsx
frontend/scripts/checkers-airhockey.tsconfig.json
frontend/scripts/verify-checkers-airhockey.cjs
frontend/scripts/checkers-airhockey.INTEGRATION.md
```

Parent-owned integration:

- Add default page imports from `src/pages/Checkers.tsx` and `src/pages/AirHockey.tsx`.
- Mount them at `/play/checkers` and `/play/airhockey` in the existing shell with its five bottom tabs. Pages include their own scoped CSS and back links to `/play`.
- Add `matter-js@0.20.0` runtime dependency and `@types/matter-js@0.20.2` dev dependency. Temporary local copies in ignored node_modules allow verification, but manifests/lockfiles still need parent-owned updates.
- Add `pydraughts==0.6.7` to backend dependencies (MIT; do not confuse with the distinct `py-draughts` distribution).
- In backend main, import `routers.checkers` and register `app.include_router(checkers.router)`.

The authenticated `POST /api/checkers/training` accepts only `{ "history": [[9,13], ...] }`, a complete move path per ply. It rebuilds the standard Russian starting position using pydraughts, validates every full move, and replies for black when needed. It returns legal full paths, pieces, history, turn, result and reason. Numeric squares follow Russian numbering from a1=1 through h8=32; do not reuse international top-down square numbering.

No database tables, reward calls, result persistence or external engine subprocesses are used. Both games are training only. Arbitrary legal histories are acceptable because they confer no rewards. API limits: 16 KiB body, 160 plies, 13 squares/path, strict integers, two concurrent calculations per process, cooperative 2.5-second replay budget; bot search max 100 replies / about 200ms. The time budget is checked between library calls, not a hard preemption deadline. Deployment-wide rate limits remain the host's responsibility. At 160 plies the training is drawn even if official rules permit continuation; UI labels this separately.

Checkers: Russian 8x8, compulsory captures, free choice of capture branch, backwards man captures, flying kings, immediate promotion within a capture sequence, engine win/draw adjudication, white human, black two-ply bot. Intermediate selections only expose complete library-generated capture paths. Requests have abort/timeout, stale response protection and retry without advancing the last confirmed state.

Air Hockey: Matter.js collision solver, fixed 120 Hz substeps, speed cap, two constrained mallets, limited-speed/reacting bot, first to seven, serve delay, stuck-puck re-serve, pointer/touch and arrows/WASD, Space/Escape pause, visibility/window-blur pause, reset, cleanup. Canvas has a stable 7:11 aspect ratio and capped DPR. No backend endpoint.

Primary references:

- https://github.com/AttackingOrDefending/pydraughts
- https://brm.io/matter-js/docs/classes/Engine.html
- https://brm.io/matter-js/docs/classes/Body.html

Verification commands (isolated, no main.py or real DB):

```text
cd miniapp/backend
python -m unittest discover -s tests -p test_checkers.py -v
cd ../frontend
npm run typecheck
npx tsc --noEmit -p scripts/checkers-airhockey.tsconfig.json
node scripts/verify-checkers-airhockey.cjs
```

Browser verification uses an existing Vite server on `http://127.0.0.1:5173` by default (`BASE_URL` override), the dedicated preview HTML, and intercepted API fixtures. It never talks to the real backend. Backend tests run only the checkers router in a fresh FastAPI app. See final handoff for verification results and remaining gaps.

Verified on 2026-10-06:

- All 16 backend tests pass with project-pinned FastAPI 0.115.0, Pydantic 2.9.2 and httpx 0.27.2 plus pydraughts 0.6.7. An additional run against newer dependencies passed too.
- Isolated TypeScript check passes (`checkers-airhockey.tsconfig.json`). Whole-project typecheck initially reported unrelated CardMatch and seabattle errors; do not modify those from this workstream.
- Deterministic Matter.js checks pass: wall/mallet bounce, half-rink constraints, bot striking, both goals, win at seven, post-win freeze, reset, speed cap, stuck-puck recovery and engine cleanup.
- Playwright Chromium checks pass at 390x844 and 1280x900, with a 320x640 overflow check: full move path selection and promotion, failed request retry, no partial capture submission, nonblank/moving canvas, frozen pause, pixel-verified keyboard/touch paddle movement, visibility pause, reset and no Air Hockey API traffic.
- Screenshots (ignored generated output): `.visual-check/checkers-airhockey/{checkers,airhockey}-{mobile,desktop}.png`. Mobile screenshots visually inspected.

Remaining integration gaps: parent route/router registration and dependency manifests, full-shell five-tab layout, real Telegram authentication, iOS/WebView and real-device touch, production load/rate-limiting. No live DB, bot, deployment, commit or push was used. CPU deadlines are cooperative, not process-enforced. Games do not persist after leaving the page.
