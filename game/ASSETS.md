# ASA Ice Artwork

Generated with the built-in image_gen tool on 2026-10-05. No external image-generation API or CLI was used.

The user's three visual references guided the interface direction: cinematic cyan hockey imagery, luminous progress indicators, and yellow/mint/coral functional modules. The assets contain no UI, statistics, or rasterized labels. All interactive content remains in React. UI glyphs use the existing Lucide library; the badge treatments and wordmark are styled in CSS.

## Hockey Artwork

File: `public/asa-ice-athlete.png` (1536 x 1024).

Final generation prompt:

> Create a premium photorealistic 3D sports game key art asset for ASA GAME, a hockey athlete training app. Landscape 3:2 composition, no UI mockup, no phones, no text, no logos, no typography. A full body ice hockey athlete in dark midnight blue professional hockey equipment, black helmet and visor, blue jersey, gloves, anatomically correct hands gripping hockey stick, dynamic skating pose toward viewer on the RIGHT TWO THIRDS of frame. Skates and stick visible. Sharp recognizable subject, realistic proportions, high-end EA sports game cinematic quality, not cartoon. Electric cyan and vivid royal blue rim lighting on helmet and jersey, bright icy white crystalline spray around skates, realistic blue ice rink. Left third a quiet deep blue rink background with subtle ice texture and generous unobstructed negative space for app text to be added later. Background is atmospheric indoor hockey arena, no audience detail, no mountains, no floating orbs. Bright luminous ice at bottom, high contrast readable dark top left. Palette cyan, azure, midnight blue with tiny violet reflected edges. This is an actual background image for a working app, not a screenshot or design presentation. Edge-to-edge artwork. Player must not be cut off at head or feet.

## Module Artwork

File: `public/asa-modules.png` (1536 x 1024). Three equal vertical panels, positioned in CSS without modifying the source image.

Final generation prompt:

> Create one horizontal triptych game app asset sheet, total image 1536x1024 landscape, three exactly equal width vertical panels edge-to-edge, each 512 wide. No text, no numbers, no borders, no UI, no logos. High-end photorealistic sports product render, crisp detailed realistic not cartoon. LEFT THIRD saturated vivid lemon yellow seamless studio background, black ice hockey helmet with transparent visor, crossed black hockey gloves and small dumbbell artfully placed in bottom half, top 40 percent plain yellow negative space. CENTER THIRD saturated vibrant mint green seamless studio background, beautiful ceramic bowl of chicken breast rice broccoli avocado, top-down three-quarter food photograph on bottom half, top40percent plain mint negative space. RIGHT THIRD bright coral red seamless studio background, realistic athletic recovery equipment black foam roller, cyan massage ball, clear water bottle arranged bottom half, top40percent plain coral negative space. All objects entirely confined to their own panel with consistent studio directional lighting and elegant contact shadows. Stylish professional sports videogame inventory art. No decorative orbs. Each panel separately usable by CSS background positioning.

## Cyber Ice derivatives (2026-10-05)

Source PNGs above are unchanged. Lightweight WebP derivatives of the module art live in `public/art/` (made with Pillow, no generation):

- `module-strength.webp`, `module-nutrition.webp`, `module-recovery.webp` — each panel of `asa-modules.png` cropped to 512×864 (x = 0/512/1024, y = 160…1024), used as separate `<img>` with `object-fit: cover`.

Fonts (SIL OFL, licenses next to files) bundled locally in `src/assets/fonts/`: Russo One (display, Latin+Cyrillic) and Manrope variable (body). No CDN requests.

The hockey athlete artwork (`asa-ice-athlete.png`) is no longer shown on Home / Functions / ASA AI at the owner's request; the file is kept in `public/` untouched.

## Detailed 3D player face (2026-11-16)

`public/hockey/kit/player-face-v2.webp` — original face albedo generated for this project with the built-in `image_gen` tool, then encoded as 1024×1024 WebP (312 KB). No external image-generation API or CLI was used. The source PNG remains in Codex generated images; the application uses this committed WebP and never depends on that external directory. The image is projected onto a lightweight curved facial mesh in `kitAvatarFace.ts`; the original imported body, real-time lighting, blink/idle pose and rotatable camera remain. Visors and cages are actual geometry, not painted into the face. No external person or likeness was used.

Final generation prompt:

> Use case: stylized-concept. Asset type: high quality frontal facial ALBEDO TEXTURE for an existing 3D hockey player game character. Create ONE perfectly front-facing adult male face, age 27, friendly focused expression, naturally athletic, medium warm tan skin, dark brown eyebrows, clear realistic brown eyes, straight nose, relaxed closed lips, subtle freshly shaved stubble. Polished realistic/cartoon game character style: convincing anatomy, clean readable details, not photographic pores, not exaggerated. Square 1024x1024 texture. Face occupies nearly full canvas: bald forehead upper edge, chin at bottom edge, ears excluded, no neck. Eye centers exactly x=29% and x=71%, y=34% from top, eyebrow arc around y=26%; nostrils around y=57%; closed mouth line at y=73%, chin at y=96%. Symmetric frontal orthographic view, no perspective, no tilt. Facial oval left/right edges touch canvas at cheekbones. Completely flat diffuse ambient illumination, soft warm albedo colours, no hard cast shadows, no white specular hotspots. No helmet, no hair, no clothing, no background objects, no labels, no text. Fill outside facial oval with the same neutral medium warm tan skin colour (not black). This image will be wrapped on existing 3D face geometry, therefore shading and normal/light effects are supplied by the real-time renderer; preserve crisp irises, natural eyelids, eyebrows and subtle lip details.
