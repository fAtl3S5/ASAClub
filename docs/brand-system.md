# ASA Club visual identity

Source of truth for this update: the existing ASA Performance Pro and Lite applications, not a newly invented palette.

References inspected on 2026-12-03:
- Pro: `C:/Users/user/Documents/Codex/2026-11-24/asa-performance-asa-lite-asa-performance/work/asa-performance/src/styles.css`, `src/athlete-light.css`, `src/athlete-redesign.css`.
- Lite: `C:/Users/user/Desktop/asa-performance/src/styles.css`.
- Both applications specify Manrope for interface text and Oswald for headings. Both have the same core light and dark palette.
- Original artwork copied unchanged from Pro `public/asa-logo.png` into Club `src/assets/asa-logo.png`. No source files in Pro or Lite were changed.

| Role | Light | Dark |
| --- | --- | --- |
| Brand navy / header | `#01002A` | `#01002A` |
| Secondary navy | `#010040` | `#010040` |
| Accent | `#00B3CE` | `#29D4EE` |
| Accent text | `#0A7F95` | `#29D4EE` |
| Background | `#F3F6F8` | `#090C1B` |
| Card | `#FFFFFF` | `#12182A` |
| Secondary surface | `#F4F7F9` | `#171E31` |
| Main text | `#01002A` | `#F4F7FB` |
| Border | `#E4E9EF` | `#273149` |

`brand.css` centralizes Club tokens and styles shared controls. Cyan buttons use navy text for readable contrast. The stronger cyan in dark mode and darker accent text in light mode are from the existing apps.

Manrope 400–800 and Oswald 500–700 use local variable WOFF2 files with Cyrillic and Latin subsets. The build embeds the fonts and original logo in the downloadable HTML; no external font requests are needed. Source Google Fonts CSS and OFL licenses are included beside the assets.

The theme follows Telegram or the device by default. Users can select Auto, Light or Dark in Profile → Personal details → Appearance, or toggle light/dark in the header. Only this preference is stored in `asa-club-theme`; changing colors does not modify progress, identity or form drafts.

Telegram uses the same navy header and the selected theme's background/bottom color. `/preview` remains the original presentation reference.

## Visual layer

`design.css` and `design.js` load last in the product build and add depth and imagery without changing the palette above:
- Navy gradient header and sidebar with a cyan hairline; a floating bottom dock whose active tab sits on a cyan gradient chip. While ASA Game is open the dock is attached to the screen edge so the game frame keeps its full height.
- One icon language: every leading icon sits on a soft cyan tile. Extra icons (`skate`, `puck`, `moon`, `stick`, `cup`) extend the existing single-path set.
- Cards, metrics and sheets share 16/22 px radii and two elevation levels; dark mode uses a subtle navy gradient surface.
- Primary buttons, selected options and the progress bar use the accent gradient `#29D4EE → #00B3CE → #0A9CB8` with navy text.
- Decorative rink markings (SVG, in `--asa-rink`) appear on the hero, welcome, profile, Game and empty-state panels.

Imagery: `src/hockey.webp` is the hero. `src/assets/covers/*.webp` hold one generated cover per material (index = position in `materials`). The cover is also used for the "Today" hero by task type: physics → 2, mind → 5, body → 4. The covers are dark navy with cyan rim light, and contain no text, logos or recognisable faces. All images are WebP and embedded by the build, which keeps `dist/index.html` under 1 MB. The logo is embedded as a 256 px WebP generated from the unchanged `asa-logo.png`.

## ASA Game palette

The embedded Game keeps its own sources and logos. `game/asa-palette.mjs` is a Vite plugin that recolours the Game's CSS and TS colour literals at build time:
- Royal blues move to the ASA cyan axis.
- Dark blues and near-black neutrals become ASA navy surfaces.
- Relative luminance is matched, so text contrast holds.
- Gold (coins, prizes), red, green, violet rarity colours and all images stay unchanged.

To see the Game's original colours, remove `asaPalette()` from `game/vite.config.ts`.
