const { validateInitData } = require('./telegram.cjs');
const { validState } = require('./game/src/season/schema.mjs');
const { randomUUID } = require('node:crypto');
const path = require('node:path');
const fs = require('node:fs');
const max = 384 * 1024;
const defaultDir = () =>
  process.env.SEASON_DATA_DIR ||
  process.env.RAILWAY_VOLUME_MOUNT_PATH ||
  process.env.LOCKER_DATA_DIR ||
  path.join(__dirname, 'data');
const send = (r, status, body) => {
  r.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  r.end(JSON.stringify(body));
};
async function parse(req) {
  let size = 0;
  const chunks = [];
  for await (const chunk of req) {
    size += chunk.length;
    if (size > max) throw Error('large');
    chunks.push(chunk);
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}
function createSeasonStore({ token, dir = defaultDir() }) {
  let db;
  function connect() {
    if (db) return db;
    const { DatabaseSync } = require('node:sqlite');
    fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
    const conn = new DatabaseSync(path.join(dir, 'manager-season.sqlite'));
    conn.exec(
      'PRAGMA busy_timeout=1500; CREATE TABLE IF NOT EXISTS season_saves(uid INTEGER PRIMARY KEY,revision TEXT NOT NULL,saved INTEGER NOT NULL,payload TEXT NOT NULL)',
    );
    db = conn;
    return db;
  }
  async function handle(req, res) {
    if (!token) return send(res, 503, { error: 'unconfigured' });
    let uid;
    try {
      uid = validateInitData(req.headers['x-init-data'], token).id;
    } catch {
      return send(res, 401, { error: 'telegram' });
    }
    if (req.method === 'GET') {
      const r = connect().prepare('SELECT revision,saved,payload FROM season_saves WHERE uid=?').get(uid);
      // New devices need only a routing decision, never another account's save.
      if (new URL(req.url, 'http://localhost').searchParams.get('entry') === '1') {
        const state = r && JSON.parse(r.payload);
        const resume = !!(state && state.resume && !state.career && state.phase !== 'end' &&
          state.flags.includes('debutClub'));
        return send(res, 200, { resume });
      }
      return send(
        res,
        200,
        r
          ? { revision: r.revision, saved: r.saved, state: JSON.parse(r.payload) }
          : { revision: null, saved: 0, state: null },
      );
    }
    if (req.method !== 'PUT') return send(res, 405, { error: 'method' });
    if (!/^application\/json(?:;|$)/i.test(req.headers['content-type'] || ''))
      return send(res, 415, { error: 'json' });
    if (Number(req.headers['content-length']) > max) return send(res, 413, { error: 'size' });
    let value;
    try {
      value = await parse(req);
    } catch (e) {
      return send(res, e.message === 'large' ? 413 : 400, { error: 'body' });
    }
    if (
      !value ||
      !(value.revision === null || (typeof value.revision === 'string' && value.revision.length === 36)) ||
      !validState(value.state)
    )
      return send(res, 422, { error: 'save' });
    const payload = JSON.stringify(value.state);
    const revision = randomUUID(),
      saved = Date.now();
    // A stale client cannot replace the current copy. No entry can specify another owner's id.
    const r =
      value.revision === null
        ? connect()
            .prepare('INSERT OR IGNORE INTO season_saves(uid,revision,saved,payload) VALUES(?,?,?,?)')
            .run(uid, revision, saved, payload)
        : connect()
            .prepare('UPDATE season_saves SET revision=?,saved=?,payload=? WHERE uid=? AND revision=?')
            .run(revision, saved, payload, uid, value.revision);
    if (!r.changes) return send(res, 409, { error: 'changed' });
    return send(res, 200, { revision, saved });
  }
  return {
    handle,
    close() {
      db?.close();
    },
  };
}
module.exports = { createSeasonStore };
