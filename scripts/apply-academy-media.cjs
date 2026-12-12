#!/usr/bin/env node
/**
 * Writes mediaPath / file metadata into src/data/materials.json from a download manifest.
 *
 * Manifest shape (array): { messageId, path|fileName, bytes, mediaType, captureKind? }
 * Default: /tmp/asa-tg-media/downloaded.json
 */
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const materialsPath = path.join(root, 'src', 'data', 'materials.json');
const manifestPath = process.argv[2] || '/tmp/asa-tg-media/downloaded.json';

const materials = JSON.parse(fs.readFileSync(materialsPath, 'utf8'));
const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
const byMessage = new Map();
for (const row of manifest) {
  if (row == null || row.messageId == null) continue;
  byMessage.set(Number(row.messageId), row);
}

let linked = 0;
let skipped = 0;
let missing = 0;

for (const card of materials.materials) {
  const row = byMessage.get(Number(card.messageId));
  if (!row) {
    missing += 1;
    card.mediaPath = null;
    continue;
  }
  if (row.captureKind === 'skip' || !row.fileName || row.fileName === 'UNAVAILABLE.json' || !(row.bytes > 0)) {
    skipped += 1;
    card.mediaPath = null;
    if (row.fileName && row.fileName !== 'UNAVAILABLE.json') card.fileName = row.fileName;
    if (row.mediaType) card.mediaType = row.mediaType;
    continue;
  }
  const fileName = row.fileName || path.basename(String(row.path || ''));
  if (!fileName) {
    skipped += 1;
    card.mediaPath = null;
    continue;
  }
  card.mediaPath = `${row.messageId}/${fileName}`;
  card.fileName = fileName;
  if (row.bytes != null) card.fileSize = row.bytes;
  if (row.mediaType) card.mediaType = row.mediaType;
  linked += 1;
}

materials.counts = {
  ...materials.counts,
  total: materials.materials.length,
  withMediaFile: linked,
  mediaSkipped: skipped,
  mediaMissingManifest: missing,
};
materials.mediaRootHint = '{MEDIA_ROOT}/{messageId}/{fileName}';
materials.mediaUpdatedAt = new Date().toISOString();

fs.writeFileSync(materialsPath, JSON.stringify(materials, null, 2) + '\n');
console.log(JSON.stringify({ linked, skipped, missing, withMediaFile: linked, materialsPath }, null, 2));
