# Battleship dependency

Runtime rules: `battleships-engine@0.2.8`, by George V., declared `MIT` in
the published package manifest. Source and upstream tests were inspected.
https://github.com/George-Al3xander/battleships-engine
https://www.npmjs.com/package/battleships-engine/v/0.2.8

Published tarball SHA-1: `a197a3d369b0f445e94f498235c920543dd135f1`.
Integrity: `sha512-pRV5HQkSaQTa5cByHHLv26sacJjLC0Oials/1NnDhBMsXuebevUj0THX00kl/I/hRbUw2KGhsDN7Np4/xAMXvw==`.

This implementation imports the package; no Battleship upstream source is
vendored. Version 0.2.8 does not include a standalone LICENSE file; its
license declaration is in package.json. Preserve upstream dependency notices
when packaging distributions. Its lodash dependency is MIT; the investigated
and tested resolution was `lodash@4.18.1`, which includes its own LICENSE.

The adapter uses GameBoard.placeShip, receiveAttack, hasLost and ship iterators
for placement, collisions, damage, sunk detection and victory. It rejects
duplicate hit cells before calling receiveAttack (upstream only rejects repeat
misses), enforces integer coordinates, and uses bounded candidate enumeration
through placeShip instead of the library's recursive random placer.

Rules use the library's 5-4-3-3-2 fleet. Ships may touch but never overlap.
Shots alternate even after hits. These variant rules are visible in the game.
Target selection only accepts prior shot feedback; it cannot inspect a fleet.
