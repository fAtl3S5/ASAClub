// Small copies of the player photos for card grids: public/hockey/players/s/<same name>.webp, 176 px, WebP q70
// (a few KB each instead of ~20 KB). PlayerCard loads these in grids, lineups and packs, and the full photo only in
// the big card. Run after adding photos; only missing or outdated copies are made.
//   node scripts/player-thumbs.cjs            make missing / outdated thumbnails
//   node scripts/player-thumbs.cjs --check    list photos without an up-to-date thumbnail, exit 1 if any
// Needs sharp (npm i -D sharp, or a global install on NODE_PATH).
const fs = require('node:fs');
const path = require('node:path');

const SIZE = 176;
const QUALITY = 70;
const dir = path.join(__dirname, '..', 'public', 'hockey', 'players');
const out = path.join(dir, 's');
const check = process.argv.includes('--check');

const photos = fs.readdirSync(dir).filter(f => f.endsWith('.webp'));
const stale = photos.filter(f => {
  const t = path.join(out, f);
  return !fs.existsSync(t) || fs.statSync(t).mtimeMs < fs.statSync(path.join(dir, f)).mtimeMs;
});
if (check) {
  stale.forEach(f => console.log(f));
  console.log(`${photos.length} photos, ${stale.length} without an up-to-date thumbnail`);
  process.exit(stale.length ? 1 : 0);
}

let sharp;
try { sharp = require('sharp'); } catch { console.error('sharp is not installed: npm i -D sharp'); process.exit(1); }
fs.mkdirSync(out, { recursive: true });
(async () => {
  let done = 0, bytes = 0;
  for (const f of stale) {
    // the photo is a cut-out on transparency: keep the alpha, fit the whole figure, anchor it at the bottom
    const buf = await sharp(path.join(dir, f))
      .resize(SIZE, SIZE, { fit: 'contain', position: 'bottom', background: { r: 0, g: 0, b: 0, alpha: 0 } })
      .webp({ quality: QUALITY, alphaQuality: 80, effort: 6 })
      .toBuffer();
    fs.writeFileSync(path.join(out, f), buf);
    done++; bytes += buf.length;
  }
  console.log(`${photos.length} photos; made ${done} thumbnails${done ? `, ${Math.round(bytes / done / 1024 * 10) / 10} KB each on average` : ''}.`);
})().catch(e => { console.error(e); process.exit(1); });
