// Build only the public, pure simulation entry points in memory.
const { buildSync } = require('../game/node_modules/esbuild');
const path = require('node:path');
const root = path.resolve(__dirname, '../game/src');
const obj = { exports: {} };
const source = buildSync({
  stdin: {
    contents: `export * from './season/league'
 export * from './season/story'
 export * from './season/serial'
 export * from './season/venue'
 export * from './season/shift3d'
 export * from './season/schema.mjs'
 export * from './season/career'
 export * from './games/circuit'
 export {rinkDims} from './components/match3d/arena'
 export * as fields from './components/match3d/state'`,
    resolveDir: root,
  },
  bundle: true,
  platform: 'node',
  format: 'cjs',
  write: false,
});
new Function('module', 'exports', source.outputFiles[0].text)(obj, obj.exports);
const g = obj.exports;
function office(seed = 1) {
  const s = g.blank('Глеб', true, seed, 0);
  for (let i = 0; i < g.totalIntro; i++) {
    g.choose(s, 0, 100);
    g.advance(s, 200);
  }
  s.club = 'Вымпел';
  s.city = 'Омск';
  g.roster(s, []);
  for (let i = 0; i < 2; i++) {
    g.choose(s, 0, 300);
    g.advance(s, 400);
  }
  return s;
}
module.exports = { office, g };
