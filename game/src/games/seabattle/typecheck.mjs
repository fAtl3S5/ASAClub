import ts from 'typescript';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
const root = fileURLToPath(new URL('../../../', import.meta.url));
const require = createRequire(import.meta.url);
let library;
try { library = require.resolve('battleships-engine'); }
catch { library = createRequire(path.join(root, '.visual-check/durak-seabattle/package.json')).resolve('battleships-engine'); }
const config = ts.readConfigFile(path.join(root, 'tsconfig.json'), ts.sys.readFile);
if (config.error) throw new Error(ts.flattenDiagnosticMessageText(config.error.messageText, '\n'));
const parsed = ts.parseJsonConfigFileContent(config.config, ts.sys, root);
const options = { ...parsed.options, baseUrl: root, paths: { ...parsed.options.paths,
  'battleships-engine': [path.join(path.dirname(library), 'index.d.ts')],
} };
const program = ts.createProgram(['src/pages/Durak.tsx', 'src/pages/SeaBattle.tsx', 'src/games/seabattle/preview.tsx'].map(file => path.join(root, file)), options);
const diagnostics = [...parsed.errors, ...ts.getPreEmitDiagnostics(program)];
if (diagnostics.length) {
  console.error(ts.formatDiagnosticsWithColorAndContext(diagnostics, { getCurrentDirectory: () => root, getCanonicalFileName: file => file, getNewLine: () => '\n' }));
  process.exitCode = 1;
} else console.log('Durak + SeaBattle: strict TypeScript check passed (isolated entry points).');
