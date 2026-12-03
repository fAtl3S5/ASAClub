import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = fileURLToPath(new URL('../../../', import.meta.url));
const publicDir = path.join(root, 'public/licenses');
const distOption = process.argv.indexOf('--dist');
const distDir = distOption < 0 ? null : path.resolve(root, process.argv[distOption + 1], 'licenses');
const copies = [
  ['src/games/durak/vendor/LICENSE-APACHE-2.0.txt', 'durak-APACHE-2.0.txt'],
  ['src/games/durak/vendor/ATTRIBUTION.md', 'durak-ATTRIBUTION.md'],
  ['src/games/seabattle/ATTRIBUTION.md', 'seabattle-ATTRIBUTION.md'],
];
const packages = [
  ['lodash', '4.18.1', 'LICENSE'], ['react', '18.3.1', 'LICENSE'],
  ['react-dom', '18.3.1', 'LICENSE'], ['scheduler', '0.23.2', 'LICENSE'],
  ['loose-envify', '1.4.0', 'LICENSE'], ['js-tokens', '4.0.0', 'LICENSE'],
  ['react-router-dom', '6.30.6', 'LICENSE.md'], ['react-router', '6.30.6', 'LICENSE.md'],
  ['@remix-run/router', '1.23.4', 'LICENSE.md'], ['lucide-react', '1.52.0', 'LICENSE'],
];
const notices = await readFile(path.join(publicDir, 'durak-seabattle-NOTICES.txt'), 'utf8');
for (const [name, version, filename] of packages) {
  const packageInfo = JSON.parse(await readFile(path.join(root, 'node_modules', name, 'package.json'), 'utf8'));
  assert.equal(packageInfo.version, version, `${name}: refresh public notices after dependency updates`);
  assert.ok(notices.includes(`${name} ${version}`));
  copies.push([`node_modules/${name}/${filename}`, `durak-seabattle-${name.replace('@remix-run/router', 'remix-run-router')}-LICENSE.txt`]);
}
for (const [source, filename] of copies) {
  assert.deepEqual(await readFile(path.join(publicDir, filename)), await readFile(path.join(root, source)), `${filename}: must preserve original license/attribution bytes`);
}
const battleship = JSON.parse(await readFile(path.join(root, 'node_modules/battleships-engine/package.json'), 'utf8'));
assert.equal(battleship.version, '0.2.8'); assert.equal(battleship.license, 'MIT'); assert.equal(battleship.author, 'George V.');
const mit = await readFile(path.join(publicDir, 'seabattle-battleships-engine-MIT.txt'), 'utf8');
assert.ok(mit.includes('Permission is hereby granted, free of charge'));
assert.ok(mit.includes('no standalone LICENSE or copyright notice'));
const filenames = [...copies.map(([, filename]) => filename), 'seabattle-battleships-engine-MIT.txt', 'durak-seabattle-NOTICES.txt'];
if (distDir) for (const filename of filenames) {
  assert.deepEqual(await readFile(path.join(distDir, filename)), await readFile(path.join(publicDir, filename)), `${filename}: missing or modified in built output`);
}
console.log(`PASS: ${filenames.length} public license/notice files; upstream bytes and versions verified${distDir ? '; every file preserved in built dist/licenses' : ''}.`);
