// Offline asset preparation. Keep the generated source outside public/ and pass
// source.glb output.glb. Geometry and the 2K colour map remain byte-for-byte intact.
// SHARP_MODULE may point at an existing Sharp installation; no runtime dependency.
const fs = require('node:fs');
const assert = require('node:assert/strict');
const path = require('node:path');
const sharp = require(process.env.SHARP_MODULE || 'sharp');

(async () => {
  const [input, output] = process.argv.slice(2);
  assert.ok(input && output, 'Usage: node optimize-hockey-avatar.cjs source.glb output.glb');
  assert.notEqual(path.resolve(input), path.resolve(output), 'Preserve the source GLB');
  const bytes = fs.readFileSync(input);
  assert.equal(bytes.readUInt32LE(0), 0x46546c67); assert.equal(bytes.readUInt32LE(4), 2);
  const jsonLength = bytes.readUInt32LE(12);
  const doc = JSON.parse(bytes.subarray(20, 20 + jsonLength).toString());
  const binStart = 28 + jsonLength;
  const binary = bytes.subarray(binStart, binStart + bytes.readUInt32LE(20 + jsonLength));
  assert.equal(doc.buffers.length, 1, 'Expected self-contained GLB');
  const replacements = new Map();
  for (const material of doc.materials) {
    const normal = doc.textures[material.normalTexture.index].source;
    const orm = doc.textures[material.pbrMetallicRoughness.metallicRoughnessTexture.index].source;
    for (const [imageIndex, format] of [[normal, 'png'], [orm, 'jpeg']]) {
      const image = doc.images[imageIndex], view = doc.bufferViews[image.bufferView];
      const original = binary.subarray(view.byteOffset || 0, (view.byteOffset || 0) + view.byteLength);
      const resized = sharp(original).resize({ width: 1024, height: 1024, fit: 'inside', withoutEnlargement: true });
      const optimized = format === 'png' ? await resized.png({ compressionLevel: 9 }).toBuffer()
        : await resized.jpeg({ quality: 92, chromaSubsampling: '4:4:4' }).toBuffer();
      replacements.set(image.bufferView, optimized);
      image.mimeType = `image/${format}`;
    }
  }
  let offset = 0;
  const chunks = doc.bufferViews.map((view, index) => {
    const chunk = replacements.get(index) || binary.subarray(view.byteOffset || 0, (view.byteOffset || 0) + view.byteLength);
    const padded = Buffer.alloc(Math.ceil(chunk.length / 4) * 4); chunk.copy(padded);
    view.byteOffset = offset; view.byteLength = chunk.length; offset += padded.length;
    return padded;
  });
  doc.buffers[0].byteLength = offset;
  const json = Buffer.from(JSON.stringify(doc));
  const jsonPad = Buffer.alloc(Math.ceil(json.length / 4) * 4, 0x20); json.copy(jsonPad);
  const header = Buffer.alloc(20), binHeader = Buffer.alloc(8);
  header.writeUInt32LE(0x46546c67, 0); header.writeUInt32LE(2, 4);
  header.writeUInt32LE(28 + jsonPad.length + offset, 8);
  header.writeUInt32LE(jsonPad.length, 12); header.writeUInt32LE(0x4e4f534a, 16);
  binHeader.writeUInt32LE(offset, 0); binHeader.writeUInt32LE(0x004e4942, 4);
  const result = Buffer.concat([header, jsonPad, binHeader, ...chunks]);
  fs.writeFileSync(output, result);
  console.log(JSON.stringify({ sourceBytes: bytes.length, outputBytes: result.length, reduction: `${Math.round((1 - result.length / bytes.length) * 100)}%` }));
})().catch(error => { console.error(error); process.exitCode = 1; });
