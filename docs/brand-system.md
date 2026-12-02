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
