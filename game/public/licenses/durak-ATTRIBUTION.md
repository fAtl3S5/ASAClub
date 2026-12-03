# Vendored Durak core

Copyright (c) 2021 Maxim Khorin <maksimovichu@gmail.com>.
Licensed under Apache-2.0. The complete upstream license is in
`LICENSE-APACHE-2.0.txt`; retain both files in distributions.

Exact published sources:

- `e-champ-durak@1.4.3`: `play/Durak.js` and `action/{BaseAction,AttackAction,DefendAction,PassAction}.js`.
  https://github.com/mkhorin/e-champ-durak
  npm tarball SHA-1: `6b0abdb44544e2961993ae97706399af6f15221f`.
- `e-champ@2.11.0`: `arena/card/{Card,CardSet,Deck,Discard,Hand,Stock,Table}.js`.
  https://github.com/mkhorin/e-champ
  npm tarball SHA-1: `68bd48ca60772fda5c2b9e26cb02571b0e12b978`.

Modifications on 2026-10-06: flattened the named modules into `core.ts`,
replaced CommonJS imports with local ESM references, retained original rule
methods and copyright comments. `local-shell.ts` replaces server lifecycle,
event collection and generic random/shuffle helpers with browser-only code.
There is no server, account, persistence, ranking or currency integration.
The TypeScript checking exemption is limited to the mechanically converted
upstream JavaScript; the application adapter and pages are checked normally.

`engine.ts` subclasses the core to defer its early endgame optimization until
the table has resolved. Configuration uses 36 cards, a six-attack limit from
the first trick, no transfer, and full attacker-first refill (not upstream's
two-at-a-time refill). These choices are covered by smoke tests.
Player score callbacks are inert. Upstream bot/server entry points are unused.
The reviewed package did not include a separate NOTICE file.
