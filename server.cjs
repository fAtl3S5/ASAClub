const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');
const { gzipSync } = require('node:zlib');
const { createTelegramHandler, telegramConfig } = require('./telegram.cjs');
const { createLockerHandler, lockerConfig } = require('./locker.cjs');
const { createMaterialsHandler, materialsConfig } = require('./materials.cjs');
const { createMediaHandler, mediaConfig } = require('./media.cjs');
const { gameConfig, createGameBridge, attachGameUpgrade } = require('./game-bridge.cjs');
const { createSeasonStore } = require('./season-store.cjs');
const { createGameAssets } = require('./game-assets.cjs');

function createServer({ dist = path.join(__dirname, 'dist'), telegram, game = gameConfig(), gameDist = path.join(__dirname,'game','dist'), locker, season, media } = {}) {
  const handleTelegram = createTelegramHandler(telegram);
  const tgToken = (telegram || telegramConfig()).token;
  const saves = createSeasonStore({ token: tgToken, ...season });
  const handleLocker = createLockerHandler({ token: tgToken, ...lockerConfig(), ...locker });
  const handleMaterials = createMaterialsHandler({ token: tgToken, ...materialsConfig() });
  const serveMedia = createMediaHandler({ ...mediaConfig(), ...media });
  const handleGame = createGameBridge(game);
  const serveGame = createGameAssets(gameDist);
  // Serve an explicit allowlist, never arbitrary filesystem paths.
  const html = fs.readFileSync(path.join(dist, 'index.html'));
  const compressed = gzipSync(html);
  const hash = createHash('sha256').update(html).digest('hex').slice(0, 16);
  const hockeyPath = path.join(dist, 'hockey.html');
  // The portable copy contains the entire film. Online, fetch only the strips in view.
  const portable = fs.existsSync(hockeyPath) ? fs.readFileSync(hockeyPath) : null;
  const stills = new Map();
  const hockey = portable && Buffer.from(portable.toString('utf8').replace(
    /data:image\/webp;base64,([a-zA-Z0-9+/]+=*)/g, (_, encoded) => {
      const image = Buffer.from(encoded,'base64');
      const hash = createHash('sha256').update(image).digest('hex').slice(0,24);
      const url = '/hockey/stills/' + hash + '.webp';
      stills.set(url,{image, etag:'"' + hash + '"'});
      return url;
    }
  ));
  const portableHash = portable && createHash('sha256').update(portable).digest('hex').slice(0,16);
  const hockeyCompressed = hockey && gzipSync(hockey);
  const hockeyHash = hockey && createHash('sha256').update(hockey).digest('hex').slice(0,16);
  const preview = fs.readFileSync(path.join(dist, 'preview.html'));
  const previewCompressed = gzipSync(preview);
  const previewHash = createHash('sha256').update(preview).digest('hex').slice(0, 16);
  const health = Buffer.from(JSON.stringify({ status: 'ok', app: 'asa-club', build: hash }));
  const server = http.createServer((req, res) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    let pathname;
    try { pathname = new URL(req.url, 'http://localhost').pathname; }
    catch { res.writeHead(400); res.end('Bad request'); return; }
    if (pathname.startsWith('/api/telegram/')) {
      handleTelegram(req, res, pathname).catch(() => { if (!res.headersSent) res.writeHead(500); res.end(); });
      return;
    }
    if (pathname.startsWith('/api/locker/')) {
      handleLocker(req, res, pathname).catch(() => { if (!res.headersSent) res.writeHead(500); res.end(); });
      return;
    }
    if (pathname.startsWith('/api/materials') || pathname.startsWith('/api/diagnostics/')) {
      handleMaterials(req, res, pathname).catch(() => { if (!res.headersSent) res.writeHead(500); res.end(); });
      return;
    }
    if (pathname === '/api/club/season') {
      saves.handle(req, res).catch(() => { if (!res.headersSent) res.writeHead(500); res.end(); });
      return;
    }
    if (pathname === '/api/club/game-status' && req.method === 'GET') {
      res.writeHead(200,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});
      res.end(JSON.stringify({available:!!(game.upstream && game.clubToken && game.gameToken && fs.existsSync(path.join(gameDist,'index.html'))),botUrl:game.botUrl})); return;
    }
    if (pathname.startsWith('/api/')) { handleGame(req,res); return; }
    if (!['GET', 'HEAD'].includes(req.method)) {
      res.writeHead(405, { Allow: 'GET, HEAD' }); res.end('Method not allowed'); return;
    }
    if (serveMedia(req, res, pathname)) return;
    const still = stills.get(pathname);
    if (still) {
      res.setHeader('Cache-Control','public, max-age=31536000, immutable');
      res.setHeader('ETag',still.etag);
      if (req.headers['if-none-match'] === still.etag) { res.writeHead(304); res.end(); return; }
      res.writeHead(200, { 'Content-Type':'image/webp', 'Content-Length':still.image.length });
      res.end(req.method === 'HEAD' ? undefined : still.image); return;
    }
    if (serveGame(req,res,pathname)) return;
    if (pathname === '/health') {
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Content-Length': health.length, 'Cache-Control': 'no-store' });
      res.end(req.method === 'HEAD' ? undefined : health); return;
    }
    if (pathname === '/favicon.ico') { res.writeHead(204); res.end(); return; }
    const isHockey = hockey && ['/hockey', '/hockey/', '/download/ASA-Hockey.html'].includes(pathname);
    if (!isHockey && !['/', '/index.html', '/preview', '/preview/', '/download/ASA-Club.html'].includes(pathname)) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }); res.end('Not found'); return;
    }
    const download = pathname.startsWith('/download/');
    const isPreview = pathname === '/preview' || pathname === '/preview/';
    const gzip = !download && /(?:^|,)\s*gzip(?:\s*;\s*q=(?!0(?:\.0*)?\s*(?:,|$))[\d.]+)?\s*(?:,|$)/i.test(req.headers['accept-encoding'] || '');
    const etag = '"' + (isHockey ? (download ? portableHash : hockeyHash) : isPreview ? previewHash : hash) + (gzip ? '-gz' : '') + '"';
    res.setHeader('Cache-Control', 'no-store, must-revalidate');
    res.setHeader('Vary', 'Accept-Encoding');
    res.setHeader('ETag', etag);
    if (req.headers['if-none-match'] === etag && !download) { res.writeHead(304); res.end(); return; }
    if (download) res.setHeader('Content-Disposition', isHockey ? 'attachment; filename="ASA-Hockey.html"' : 'attachment; filename="ASA-Club.html"');
    if (gzip) res.setHeader('Content-Encoding', 'gzip');
    const body = isHockey ? (download ? portable : gzip ? hockeyCompressed : hockey) : isPreview ? (gzip ? previewCompressed : preview) : (gzip ? compressed : html);
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Content-Length': body.length });
    res.end(req.method === 'HEAD' ? undefined : body);
  });
  server.on('close', () => saves.close());
  attachGameUpgrade(server,game);
  return server;
}

if (require.main === module) {
  const port = Number(process.env.PORT || 3000);
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw Error('Invalid PORT');
  const server = createServer();
  server.listen(port, '0.0.0.0', () => console.log(`ASA Club listening on port ${port}`));
  for (const signal of ['SIGTERM', 'SIGINT']) process.on(signal, () => {
    server.close(() => process.exit(0));
    setTimeout(() => process.exit(1), 10000).unref();
  });
}
module.exports = { createServer };
