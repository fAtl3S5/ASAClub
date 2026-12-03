# Catalogue pictures

These transparent WebP pictures are rendered from ASA Game's existing Three.js models, at the first upgrade level. They are used by the locker shop and city construction catalogue. They are not external stock artwork.

The catalogue uses ordinary lazy-loaded images, not a WebGL renderer per card. Current output: 72 locker objects and 95 city/core objects, about 1 MB in total.

To regenerate after changing a model or adding an item:

1. From `miniapp/backend`, run `python scripts/export_manager_visual_fixtures.py` with the backend test dependencies installed. This exports catalogue data from isolated SQLite tests.
2. From `miniapp/frontend`, start Vite on port 5177.
3. Run `node scripts/render-catalog-thumbnails.cjs`. Set `PLAYWRIGHT_MODULE` and `CHROME_PATH` if they are not available through the default runtime. `BASE_URL` may override the Vite address.
4. Review the images and commit the updated pictures with `src/components/catalog-artwork.json`.

The renderer uses `tests/catalog-render.html` and the same item factories as the game. It generates a 320 × 260 picture with alpha, studio lighting, and an orthographic camera fitted to the item's bounds. Models with club colours use a neutral blue and cream preview; the placed objects continue to use the club's current colours.
