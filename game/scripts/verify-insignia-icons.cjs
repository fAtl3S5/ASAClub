const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const Module = require('node:module');
const ts = require('typescript');
const esbuild = require('esbuild');
const React = require('react');
const { renderToStaticMarkup } = require('react-dom/server');

const FRONTEND = path.resolve(__dirname, '..');
const LEGACY_NAMES = 'user trophy play cart shop shield home coin xp fire medal crown star gift chest check lock arrow chevron plus search edit camera bell close dumbbell hockey rehab nutrition brain mic video chat book film heart stretch strength calendar question drop wallet swords clock target freeze people chart sparkles dot medalGold medalSilver medalBronze builder whistle ticket jersey dna quiz gamepad flag key bolt clipboard glove award checkin gear rocket handshake functions routine notes mobility'.split(' ');
const h = React.createElement;
const entry = [
  "export {default as Icon, ICON_NAME_MAP, RankBadge, ClubEmblem, AchievementIcon, achievementGlyph, EMBLEM_KEYS} from './src/components/Icon';",
  "export {default as Icon3D} from './src/components/Icon3D';",
  "export * from './src/components/icon3dData';",
].join('\n');

// Bundle in memory, leaving the checkout and application build output untouched.
const bundle = esbuild.buildSync({
  stdin: { contents: entry, resolveDir: FRONTEND, loader: 'tsx' },
  bundle: true, write: false, format: 'cjs', platform: 'node', jsx: 'automatic',
  external: ['react', 'react-dom', 'react/jsx-runtime'],
});
const filename = path.join(FRONTEND, 'virtual-icon-verifier.cjs');
const loaded = new Module(filename);
loaded.filename = filename;
loaded.paths = Module._nodeModulePaths(FRONTEND);
loaded._compile(bundle.outputFiles[0].text, filename);
const icons = loaded.exports;
const names = [...Object.keys(icons.ICON_ART), ...Object.keys(icons.ICON_GLYPHS), ...Object.keys(icons.ICON_ALIASES)];
const render = (Component, props) => renderToStaticMarkup(h(Component, props));

function verifySource() {
  for (const file of ['Icon3D.tsx', 'icon3dData.tsx']) {
    const source = fs.readFileSync(path.join(FRONTEND, 'src/components', file), 'utf8');
    assert(!/dangerouslySetInnerHTML|\.innerHTML|DOMParser|\beval\s*\(|new Function\b/.test(source), file + ' must not parse markup');
  }
  const dataPath = path.join(FRONTEND, 'src/components/icon3dData.tsx');
  const data = ts.createSourceFile(dataPath, fs.readFileSync(dataPath, 'utf8'), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const safeTags = new Set(['g', 'path', 'rect', 'circle', 'ellipse', 'line', 'polyline', 'polygon', 'Binary', 'CigaretteOff', 'Coffee', 'LayoutGrid', 'Pill', 'TestTubes']);
  function visitGeometry(node) {
    if (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) {
      assert(safeTags.has(node.tagName.getText(data)), 'Unexpected SVG geometry element');
      for (const attr of node.attributes.properties) {
        assert(ts.isJsxAttribute(attr), 'No arbitrary geometry props');
        assert(!/^(on|href|xlink|style|id)/i.test(attr.name.getText(data)), 'Unsafe geometry attribute');
        if (attr.initializer && ts.isJsxExpression(attr.initializer)) {
          const expression = attr.initializer.expression;
          const dimension = ['width', 'height', 'strokeWidth'].includes(attr.name.getText(data)) && expression && ts.isNumericLiteral(expression);
          assert(dimension || ['F', 'B', 'W'].includes(expression?.getText(data)), 'Only controlled dimensions and palette expressions');
        }
      }
    }
    ts.forEachChild(node, visitGeometry);
  }
  visitGeometry(data);
  for (const file of ['components/GameEmblem.tsx', 'components/PrizeGlyph.tsx', 'components/PlayerEditor.tsx', 'components/MetricChart.tsx', 'components/DonateModal.tsx', 'ErrorBoundary.tsx']) {
    const source = ts.createSourceFile(file, fs.readFileSync(path.join(FRONTEND, 'src', file), 'utf8'), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
    function visit(node) {
      if (ts.isJsxText(node) || ts.isStringLiteralLike(node) || ts.isTemplateHead(node) || ts.isTemplateMiddle(node) || ts.isTemplateTail(node)) {
        assert(!/[\p{Extended_Pictographic}\p{Regional_Indicator}]/u.test(node.text), file + ': literal UI emoji');
      }
      ts.forEachChild(node, visit);
    }
    visit(source);
  }
}

function verifyStatic() {
  assert.deepEqual(Object.keys(icons.ICON_NAME_MAP).sort(), [...LEGACY_NAMES].sort());
  assert.equal(Object.keys(icons.ICON_ART).length, 82);
  assert.equal(names.length, 89);
  for (const name of ['sequence', 'numbers', 'lab', 'supplement', 'caffeine', 'tobacco']) {
    assert(render(icons.Icon3D, { name, size: 42 }).includes('data-icon="' + name + '"'), name + ': function artwork');
  }
  for (const name of LEGACY_NAMES) {
    const target = icons.ICON_NAME_MAP[name];
    assert(Object.hasOwn(icons.ICON_ART, target) || Object.hasOwn(icons.ICON_GLYPHS, target), name + ': missing artwork');
    assert(render(icons.Icon, { name }).includes('data-icon="' + target + '"'), name + ': wrapper mapping');
  }
  for (const [name, target] of Object.entries({
    functions: 'constructor', builder: 'constructor', routine: 'routine', notes: 'books',
    mobility: 'mobility', medalGold: 'medal', medalSilver: 'medal2', medalBronze: 'medal3',
  })) assert.equal(icons.ICON_NAME_MAP[name], target);
  assert.deepEqual(icons.ICON_ALIASES, { flame: 'fire', measure: 'target', dumbbell: 'strength' });
  for (const [name, target] of Object.entries(icons.ICON_ALIASES)) assert(render(icons.Icon3D, { name }).includes('data-icon="' + target + '"'));

  const markup = renderToStaticMarkup(h('div', null, names.flatMap(name => [24, 32, 64].map(size =>
    h(icons.Icon3D, { key: name + size, name, size })))));
  const ids = [...markup.matchAll(/\bid="([^"]+)"/g)].map(match => match[1]);
  const unique = new Set(ids);
  assert.equal(unique.size, ids.length, 'Duplicate SVG IDs');
  for (const reference of markup.matchAll(/(?:url\(#|href="#)([^)"]+)/g)) assert(unique.has(reference[1]), 'Missing reference ' + reference[1]);
  const fallback = render(icons.Icon, { name: 'dot' }).replace(/data-icon="[^"]+"/, '');
  for (const name of ['__proto__', 'toString', 'unknown', '<script>alert(1)</script>']) {
    const html = render(icons.Icon, { name });
    assert.equal(html.replace(/data-icon="[^"]+"/, ''), fallback);
    assert(!html.includes('<script>'));
  }
  assert(render(icons.Icon3D, { name: 'constructor', size: 48 }).includes('viewBox="0 0 48 48"'));
  // the line set: small icons are a bare glyph, large ones (or detail full) sit on a 48-unit plate; no SVG filters at all
  for (const size of [24, 32]) assert(!render(icons.Icon3D, { name: 'chest', size }).includes('viewBox="0 0 48 48"'));
  assert(!render(icons.Icon3D, { name: 'chest', size: 64, detail: 'lite' }).includes('viewBox="0 0 48 48"'));
  assert(render(icons.Icon3D, { name: 'chest', size: 24, detail: 'full' }).includes('viewBox="0 0 48 48"'));
  for (const size of [24, 64]) assert(!render(icons.Icon3D, { name: 'chest', size }).includes('<filter'));
  // the brand book draws every icon in black, white and its blue; gold stays for money
  assert(render(icons.Icon3D, { name: 'chest', tone: 'mint' }).includes('#6f95ec'));
  assert(render(icons.Icon3D, { name: 'coin', tone: 'gold' }).includes('#FFD84A'));
  assert(render(icons.Icon3D, { name: 'chest', tone: '__proto__' }).includes('#6f95ec'));
  for (const size of [NaN, Infinity, -1, 0]) assert(render(icons.Icon3D, { name: 'coin', size }).includes('width="24"'));
  const compatible = render(icons.Icon, { name: 'coin', color: 'red', className: 'legacy', style: { opacity: .5 } });
  assert(compatible.includes('class="legacy"') && compatible.includes('opacity:0.5'));
  for (const exportName of ['RankBadge', 'ClubEmblem', 'AchievementIcon', 'achievementGlyph']) assert.equal(typeof icons[exportName], 'function');
  const achievementMappings = {
    streak_7: 'fire', streak_30: 'trophy', voice_locker: 'mic', video_analyst: 'video',
    trainer_helper: 'people', iron_mode: 'strength', biohacker: 'bolt', body_control: 'chart',
    kbzhu_maniac: 'nutrition', elastico: 'stretch', strongman: 'strength', codeword_hunter: 'key',
    week_top: 'medalGold', battle_champ: 'swords', workout_built_mode: 'dumbbell',
    workout_architect: 'builder', workout_no_chaos: 'calendar', workout_gym_control: 'builder',
    first_match: 'hockey', season_started: 'clipboard', in_protocol: 'check', keeping_season: 'checkin',
    on_a_run: 'fire', shutout_king: 'glove',
  };
  for (const [keyName, icon] of Object.entries(achievementMappings)) {
    assert.equal(icons.achievementGlyph(keyName), icon);
    const html = render(icons.AchievementIcon, { keyName, emoji: '\u{1F3C6}', size: 42 });
    assert(html.includes('data-icon="' + icons.ICON_NAME_MAP[icon] + '"'), keyName + ': achievement mapping');
    assert(html.includes('width="42"') && html.includes('height="42"'));
    assert(!html.includes('\u{1F3C6}'), 'Known achievement must ignore server emoji');
  }
  for (const keyName of [undefined, '', 'new_achievement', '__proto__', 'constructor', 'toString']) {
    assert.equal(icons.achievementGlyph(keyName), 'award');
    for (const emoji of [undefined, '', '\u{1F3C6}', 'server-system-emoji']) {
      const html = render(icons.AchievementIcon, { keyName, emoji });
      assert(html.includes('data-icon="pass"'), 'Unknown achievement must use award artwork');
      assert(html.includes('width="30"') && html.includes('height="30"'));
      assert(!html.includes('<span') && !html.includes('\u{1F3C6}') && !html.includes('server-system-emoji'));
    }
  }
  console.log('PASS: all 24 achievement mappings retained; missing/unknown/inherited keys render award, never server emoji.');
  console.log('PASS: 74 legacy mappings, 89 icon names, 267 SVG renders, ' + ids.length + ' unique IDs, references, fallbacks, tones, detail, props, source safety.');
}

async function verifyBrowser() {
  const { chromium } = require(process.env.PLAYWRIGHT_MODULE || path.join(os.homedir(), '.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright'));
  const client = esbuild.buildSync({
    stdin: { resolveDir: FRONTEND, loader: 'tsx', contents: [
      "import React from 'react'; import {createRoot} from 'react-dom/client'; import {flushSync} from 'react-dom';",
      "import Icon3D from './src/components/Icon3D'; import {ICON_ART,ICON_GLYPHS,ICON_ALIASES} from './src/components/icon3dData';",
      "const names=[...Object.keys(ICON_ART),...Object.keys(ICON_GLYPHS),...Object.keys(ICON_ALIASES)];",
      "const root=createRoot(document.getElementById('root'));",
      "window.draw=(reverse=false,size=28,detail='auto',tone)=>flushSync(()=>root.render(<main>{Array.from({length:400},(_,i)=>reverse?399-i:i).map(i=><div className='slot' key={i}><Icon3D name={names[i%names.length]} size={size} detail={detail} tone={tone}/></div>)}</main>));",
    ].join('\n') },
    bundle: true, write: false, format: 'iife', platform: 'browser', jsx: 'automatic',
    define: { 'process.env.NODE_ENV': '"production"' },
  }).outputFiles[0].text;
  const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined });
  try {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
    await page.route('**/*', route => route.abort());
    await page.setContent('<style>*{box-sizing:border-box}body{margin:0;background:#05080d;color:#eaf2fa}main{padding:16px;display:grid;grid-template-columns:repeat(auto-fit,minmax(64px,1fr));gap:8px}.slot{height:64px;display:flex;align-items:center;justify-content:center}</style><div id="root"></div>');
    await page.addScriptTag({ content: client });
    await page.evaluate(() => {
      window.draw();
      const definitions = [...document.querySelectorAll('defs [id]')];
      window.draw(true);
      if (!definitions.every(node => node.isConnected)) throw Error('Definitions recreated during reorder');
      const ids = [...document.querySelectorAll('[id]')].map(node => node.id);
      if (new Set(ids).size !== ids.length) throw Error('Duplicate IDs');
      for (const node of document.querySelectorAll('use')) if (!document.getElementById(node.getAttribute('href').slice(1))) throw Error('Missing body reference');
    });
    for (const width of [320, 360, 390, 430, 768, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      assert(await page.evaluate(() => document.documentElement.scrollWidth === innerWidth), 'Overflow at ' + width);
      assert.equal(await page.locator('svg[width="28"][height="28"]').count(), 400);
      assert.equal(await page.locator('filter').count(), 0);
    }
    await page.evaluate(() => window.draw(false, 48, 'lite', 'mint'));
    assert.equal(await page.locator('filter').count(), 0);
    await page.evaluate(() => window.draw(false, 48, 'full', 'coral'));
    assert(await page.locator('filter').count() > 0);
    await page.screenshot({ path: path.join(os.tmpdir(), 'asa-insignia-icon-verifier.png'), fullPage: true });
    assert.deepEqual(errors, []);
    console.log('PASS: Chromium 400-icon list, retained definitions, unique IDs, detail/tone transitions, six viewport widths, no console errors.');
  } finally {
    await browser.close();
  }
}

(async () => {
  verifySource();
  verifyStatic();
  if (process.argv.includes('--browser')) await verifyBrowser();
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
