const fs = require('node:fs');
const path = require('node:path');
const { randomUUID } = require('node:crypto');
const { validateInitData } = require('./telegram.cjs');

function materialsConfig(env = process.env) {
  const staff = String(env.STAFF_TELEGRAM_IDS || '').split(/[\s,]+/).map(x => x.trim()).filter(Boolean);
  return {
    dataFile: path.resolve(env.LOCKER_DATA_DIR || path.join(__dirname, 'data'), 'materials-overrides.json'),
    staffIds: new Set(staff),
  };
}

const clean = (value, max) => typeof value === 'string' ? value.replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, '').trim().slice(0, max) : '';
function json(res, status, body) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(body));
}
async function readJson(req) {
  if (!/^application\/json(?:;|$)/i.test(req.headers['content-type'] || '')) throw Object.assign(Error('JSON required'), { status: 415 });
  let size = 0; const chunks = [];
  for await (const chunk of req) {
    size += chunk.length;
    if (size > 65536) throw Object.assign(Error('Request too large'), { status: 413 });
    chunks.push(chunk);
  }
  try { return JSON.parse(Buffer.concat(chunks).toString() || '{}'); }
  catch { throw Object.assign(Error('Invalid JSON'), { status: 400 }); }
}

function createMaterialsHandler({ token, dataFile, staffIds, now = () => Date.now() } = {}) {
  let store = { overrides: {}, custom: [] };
  try { if (dataFile) store = { overrides: {}, custom: [], ...JSON.parse(fs.readFileSync(dataFile, 'utf8')) }; } catch {}
  let timer = null;
  const save = () => {
    if (!dataFile || timer) return;
    timer = setTimeout(() => {
      timer = null;
      try {
        fs.mkdirSync(path.dirname(dataFile), { recursive: true });
        fs.writeFileSync(dataFile + '.tmp', JSON.stringify(store));
        fs.renameSync(dataFile + '.tmp', dataFile);
      } catch (error) { console.error('materials: save failed', error.message); }
    }, 300);
    timer.unref?.();
  };
  const identify = req => {
    if (!token) return null;
    try { return validateInitData(req.headers['x-init-data'], token); } catch { return null; }
  };
  const isStaff = user => !!(user && (staffIds?.has(String(user.id)) || staffIds?.has(user.username || '')));
  const patchFields = body => ({
    title: clean(body.title, 160),
    summary: clean(body.summary, 4000),
    format: clean(body.format, 40),
    duration: clean(body.duration, 40),
    sourceSection: clean(body.sourceSection, 60),
    section: clean(body.section, 40),
    telegram: clean(body.telegram, 300),
  });

  return async (req, res, pathname) => {
    try {
      if (pathname === '/api/materials/overrides' && req.method === 'GET') {
        json(res, 200, { overrides: store.overrides, custom: store.custom }); return;
      }
      const user = identify(req);
      const match = pathname.match(/^\/api\/materials(?:\/([\w-]+))?$/);
      if (!match) { json(res, 404, { error: 'not_found' }); return; }
      if (!['POST', 'PUT', 'DELETE'].includes(req.method)) { json(res, 405, { error: 'method_not_allowed' }); return; }
      if (!user) { json(res, 401, { error: 'telegram_required' }); return; }
      if (!isStaff(user) && !(staffIds?.size === 0 && process.env.ALLOW_LOCAL_STAFF === '1')) {
        // If no staff IDs configured, still require Telegram but allow writing so owner can bootstrap.
        if (staffIds?.size) { json(res, 403, { error: 'staff_only' }); return; }
      }
      const body = await readJson(req);
      const fields = patchFields(body);
      if (!fields.title) { json(res, 400, { error: 'title_required' }); return; }
      if (req.method === 'POST' && !match[1]) {
        const material = {
          id: 'custom-' + randomUUID().slice(0, 8),
          ...fields,
          day: 'mon', profiles: ['Любители'], age: 'взрослые', position: 'все', level: 'база',
          use: 'задание', sourceZone: fields.section || 'Тело', catalogType: fields.section || 'Тело',
          channelId: null, topicId: null, messageId: null, mediaPath: null, mediaType: null,
          fileName: null, mimeType: null, fileSize: null, durationSec: null,
          updatedAt: now(), updatedBy: user.id,
        };
        store.custom.push(material);
        store.overrides[material.id] = material;
        save();
        json(res, 201, { material }); return;
      }
      const id = match[1];
      if (!id) { json(res, 400, { error: 'id_required' }); return; }
      if (req.method === 'DELETE') {
        delete store.overrides[id];
        store.custom = store.custom.filter(c => String(c.id) !== String(id));
        save();
        json(res, 200, { ok: true }); return;
      }
      const material = { id: isNaN(Number(id)) ? id : Number(id), ...fields, updatedAt: now(), updatedBy: user.id };
      store.overrides[String(id)] = material;
      const customAt = store.custom.findIndex(c => String(c.id) === String(id));
      if (customAt >= 0) store.custom[customAt] = { ...store.custom[customAt], ...material };
      save();
      json(res, 200, { material });
    } catch (error) {
      json(res, error.status || 400, { error: 'invalid_request' });
    }
  };
}

module.exports = { createMaterialsHandler, materialsConfig };
