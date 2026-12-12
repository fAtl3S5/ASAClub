// Standalone build of the same campaign. No API, auth emulation or inventory.
const { buildSync } = require('../game/node_modules/esbuild');
const fs = require('node:fs');
const path = require('node:path');
const dir = path.resolve(__dirname, '../game');
const dest = path.resolve(process.argv[2] || 'ASA-Season.html');
const out = buildSync({
  absWorkingDir: dir,
  stdin: {
    contents:
      "import {createRoot} from 'react-dom/client'; import Season from './src/season/Season'; createRoot(document.getElementById('app')).render(<Season uid='offline'/>);",
    resolveDir: dir,
    loader: 'tsx',
  },
  jsx: 'automatic',
  bundle: true,
  write: false,
  minify: true,
  outdir: 'out',
  loader: { '.webp': 'dataurl', '.woff2': 'dataurl' },
  define: { 'process.env.NODE_ENV': '"production"', 'import.meta.env.BASE_URL': '"./"' },
  legalComments: 'inline',
});
const asset = (ext) => out.outputFiles.find((f) => f.path.endsWith(ext)).text;
const credits = ['OFL-manrope.txt', 'OFL-oswald.txt']
  .map((n) => fs.readFileSync(path.join(dir, 'src/assets/fonts', n), 'utf8'))
  .join('\n');
fs.writeFileSync(
  dest,
  '<!doctype html><html lang="ru"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"><title>За бортом · ASA Game</title><style>body{margin:0;background:#01002a}' +
    asset('.css') +
    '</style><div id="app"></div><script>' +
    asset('.js').replace(/<\/script/gi, '<\\/script') +
    '</script><!-- ' +
    credits +
    ' --></html>',
);
console.log('Built', dest);
