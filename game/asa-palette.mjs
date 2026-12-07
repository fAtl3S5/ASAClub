// Build-time recolouring of the embedded Game into the ASA Club palette (docs/brand-system.md).
// Game sources keep their own colours; only the bundle served inside Club changes.
// Blues move to the ASA cyan axis, dark blues and near-black neutrals become ASA navy surfaces.
// Relative luminance is matched (mid tones get up to 30% brighter, as cyan reads lighter than royal blue),
// so text on recoloured surfaces keeps its contrast.
// Gold (money, prizes), red, green and every image or logo keep their original colours.

const CYAN_HUE = 188;
const NAVY_HUE = 226;

const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));

function rgbToHsl(r, g, b) {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min, s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  const h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, s, l];
}

function hslToRgb(h, s, l) {
  const k = n => (n + h / 30) % 12, a = s * Math.min(l, 1 - l);
  const f = n => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return [f(0), f(8), f(4)].map(v => Math.round(clamp(v) * 255));
}

function luminance([r, g, b]) {
  const lin = c => { c /= 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

function matchLuminance(h, s, target) {
  let lo = 0, hi = 1, rgb = hslToRgb(h, s, 0.5);
  for (let i = 0; i < 24; i++) {
    const mid = (lo + hi) / 2;
    rgb = hslToRgb(h, s, mid);
    if (luminance(rgb) < target) lo = mid; else hi = mid;
  }
  return rgb;
}

const cache = new Map();
export function recolour(r, g, b) {
  const key = r + ',' + g + ',' + b;
  if (cache.has(key)) return cache.get(key);
  const [h, s, l] = rgbToHsl(r, g, b), lum = luminance([r, g, b]);
  let out = null;
  if (h >= 200 && h <= 250 && s >= 0.18) {
    if (l < 0.24) out = matchLuminance(NAVY_HUE, Math.min(s, 0.42), lum);
    else if (l > 0.72) out = matchLuminance(CYAN_HUE, clamp(s * 0.55, 0.35, 0.8), lum);
    else out = matchLuminance(CYAN_HUE, clamp(s * 1.05, 0.6, 1), Math.max(lum, Math.min(lum * 1.3, 0.6)));
  } else if (s < 0.14 && l < 0.16 && l > 0.005) {
    out = matchLuminance(NAVY_HUE, 0.4, lum);
  }
  cache.set(key, out);
  return out;
}

const hex2 = v => v.toString(16).padStart(2, '0');

export function recolourSource(code) {
  return code
    .replace(/#([0-9a-fA-F]{6}|[0-9a-fA-F]{3})(?![0-9a-zA-Z_-])/g, (all, hex) => {
      const full = hex.length === 3 ? hex.split('').map(c => c + c).join('') : hex;
      const out = recolour(parseInt(full.slice(0, 2), 16), parseInt(full.slice(2, 4), 16), parseInt(full.slice(4, 6), 16));
      return out ? '#' + out.map(hex2).join('') : all;
    })
    .replace(/rgba?\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})(?=\s*[,)])/g, (all, r, g, b) => {
      const out = recolour(+r, +g, +b);
      return out ? all.replace(/\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}/, '(' + out.join(', ')) : all;
    });
}

export function asaPalette() {
  return {
    name: 'asa-club-palette',
    enforce: 'pre',
    transform(code, id) {
      const file = id.split('?')[0];
      if (!/\/game\/src\//.test(file) || !/\.(css|tsx?)$/.test(file)) return null;
      const next = recolourSource(code);
      return next === code ? null : { code: next, map: null };
    },
  };
}
