const fs = require('node:fs');
const path = require('node:path');
const { pipeline } = require('node:stream');

const EXT_TYPES = {
  '.mp4': 'video/mp4',
  '.m4v': 'video/mp4',
  '.mov': 'video/quicktime',
  '.webm': 'video/webm',
  '.mp3': 'audio/mpeg',
  '.m4a': 'audio/mp4',
  '.ogg': 'audio/ogg',
  '.wav': 'audio/wav',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.pdf': 'application/pdf',
  '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  '.doc': 'application/msword',
  '.txt': 'text/plain; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
};

function mediaConfig(env = process.env) {
  const root = path.resolve(String(env.MEDIA_ROOT || path.join(__dirname, 'data', 'academy-media')));
  return { root };
}

function contentType(filePath) {
  const ext = path.extname(filePath).toLowerCase();
  return EXT_TYPES[ext] || 'application/octet-stream';
}

function resolveMediaPath(root, urlPath) {
  if (!urlPath || urlPath.includes('\0')) return null;
  let decoded;
  try { decoded = decodeURIComponent(urlPath); }
  catch { return null; }
  const parts = decoded.split('/').filter(Boolean);
  if (!parts.length || parts.some(p => p === '.' || p === '..')) return null;
  const full = path.resolve(root, ...parts);
  const rootWithSep = root.endsWith(path.sep) ? root : root + path.sep;
  if (full !== root && !full.startsWith(rootWithSep)) return null;
  return full;
}

function parseRange(header, size) {
  const m = /^bytes=(\d*)-(\d*)$/i.exec(String(header || '').trim());
  if (!m) return null;
  let start = m[1] === '' ? null : Number(m[1]);
  let end = m[2] === '' ? null : Number(m[2]);
  if (start == null && end == null) return null;
  if (start == null) {
    const suffix = end;
    if (!Number.isInteger(suffix) || suffix <= 0) return null;
    start = Math.max(0, size - suffix);
    end = size - 1;
  } else {
    if (!Number.isInteger(start) || start < 0 || start >= size) return null;
    if (end == null) end = size - 1;
    else if (!Number.isInteger(end) || end < start) return null;
    end = Math.min(end, size - 1);
  }
  return { start, end };
}

function createMediaHandler({ root } = mediaConfig()) {
  try {
    fs.mkdirSync(root, { recursive: true });
  } catch (error) {
    // Volume mounts often hide the image's /app/data and may start root-owned.
    // Boot anyway; /media will 404 until the directory is writable and populated.
    console.warn(`[media] MEDIA_ROOT unavailable (${root}): ${error.message}`);
  }
  return function serveMedia(req, res, pathname) {
    if (!pathname.startsWith('/media/')) return false;
    if (!['GET', 'HEAD'].includes(req.method)) {
      res.writeHead(405, { Allow: 'GET, HEAD' });
      res.end('Method not allowed');
      return true;
    }
    const rel = pathname.slice('/media/'.length);
    const filePath = resolveMediaPath(root, rel);
    if (!filePath) {
      res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Bad path');
      return true;
    }
    let stat;
    try { stat = fs.statSync(filePath); }
    catch {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Not found');
      return true;
    }
    if (!stat.isFile()) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Not found');
      return true;
    }

    const type = contentType(filePath);
    const inline = /^(video|audio|image)\//.test(type) || type === 'application/pdf' || type.startsWith('text/');
    const fileName = path.basename(filePath);
    const baseHeaders = {
      'Content-Type': type,
      'Accept-Ranges': 'bytes',
      'Cache-Control': 'private, max-age=86400',
      'X-Content-Type-Options': 'nosniff',
      'Content-Disposition': `${inline ? 'inline' : 'attachment'}; filename*=UTF-8''${encodeURIComponent(fileName)}`,
    };

    const range = parseRange(req.headers.range, stat.size);
    if (req.headers.range && !range) {
      res.writeHead(416, { ...baseHeaders, 'Content-Range': `bytes */${stat.size}` });
      res.end();
      return true;
    }

    if (range) {
      const { start, end } = range;
      const length = end - start + 1;
      res.writeHead(206, {
        ...baseHeaders,
        'Content-Range': `bytes ${start}-${end}/${stat.size}`,
        'Content-Length': length,
      });
      if (req.method === 'HEAD') { res.end(); return true; }
      pipeline(fs.createReadStream(filePath, { start, end }), res, () => {});
      return true;
    }

    res.writeHead(200, { ...baseHeaders, 'Content-Length': stat.size });
    if (req.method === 'HEAD') { res.end(); return true; }
    pipeline(fs.createReadStream(filePath), res, () => {});
    return true;
  };
}

module.exports = { createMediaHandler, mediaConfig, resolveMediaPath, contentType, parseRange };
