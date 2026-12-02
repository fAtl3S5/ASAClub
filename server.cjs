const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');
const { gzipSync } = require('node:zlib');
const { createTelegramHandler } = require('./telegram.cjs');

function createServer({ dist = path.join(__dirname, 'dist'), telegram } = {}) {
  const handleTelegram = createTelegramHandler(telegram);
  // Serve an explicit allowlist, never arbitrary filesystem paths.
  const html = fs.readFileSync(path.join(dist, 'index.html'));
  const compressed = gzipSync(html);
  const hash = createHash('sha256').update(html).digest('hex').slice(0, 16);
  const preview = fs.readFileSync(path.join(dist, 'preview.html'));
  const previewCompressed = gzipSync(preview);
  const previewHash = createHash('sha256').update(preview).digest('hex').slice(0, 16);
  const health = Buffer.from(JSON.stringify({ status: 'ok', app: 'asa-club', build: hash }));
  return http.createServer((req, res) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    let pathname;
    try { pathname = new URL(req.url, 'http://localhost').pathname; }
    catch { res.writeHead(400); res.end('Bad request'); return; }
    if (pathname.startsWith('/api/telegram/')) {
      handleTelegram(req, res, pathname).catch(() => { if (!res.headersSent) res.writeHead(500); res.end(); });
      return;
    }
    if (!['GET', 'HEAD'].includes(req.method)) {
      res.writeHead(405, { Allow: 'GET, HEAD' }); res.end('Method not allowed'); return;
    }
    if (pathname === '/health') {
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Content-Length': health.length, 'Cache-Control': 'no-store' });
      res.end(req.method === 'HEAD' ? undefined : health); return;
    }
    if (pathname === '/favicon.ico') { res.writeHead(204); res.end(); return; }
    if (!['/', '/index.html', '/preview', '/preview/', '/download/ASA-Club.html'].includes(pathname)) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }); res.end('Not found'); return;
    }
    const download = pathname.startsWith('/download/');
    const isPreview = pathname === '/preview' || pathname === '/preview/';
    const gzip = !download && /(?:^|,)\s*gzip(?:\s*;\s*q=(?!0(?:\.0*)?\s*(?:,|$))[\d.]+)?\s*(?:,|$)/i.test(req.headers['accept-encoding'] || '');
    const etag = '"' + (isPreview ? previewHash : hash) + (gzip ? '-gz' : '') + '"';
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Vary', 'Accept-Encoding');
    res.setHeader('ETag', etag);
    if (req.headers['if-none-match'] === etag && !download) { res.writeHead(304); res.end(); return; }
    if (download) res.setHeader('Content-Disposition', 'attachment; filename="ASA-Club.html"');
    if (gzip) res.setHeader('Content-Encoding', 'gzip');
    const body = isPreview ? (gzip ? previewCompressed : preview) : (gzip ? compressed : html);
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Content-Length': body.length });
    res.end(req.method === 'HEAD' ? undefined : body);
  });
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
