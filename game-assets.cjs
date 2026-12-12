const fs = require('node:fs');
const path = require('node:path');
const {createHash} = require('node:crypto');
const {gzipSync} = require('node:zlib');
// Public attribution documents are part of the original game distribution.
const types = {'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json','.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.webp':'image/webp','.svg':'image/svg+xml','.ico':'image/x-icon','.woff2':'font/woff2','.woff':'font/woff','.mp3':'audio/mpeg','.wav':'audio/wav','.ogg':'audio/ogg','.mp4':'video/mp4','.webm':'video/webm','.glb':'model/gltf-binary','.gltf':'model/gltf+json','.bin':'application/octet-stream'};
const route = /^\/game(?:\/(?:home|form|functions|health|asa-ai|coach|program|chess|profile|shop|legends|books|films|materials|crystals|companion|reviews|recovery|strength|mobility|habits|nutrition|food|routine|constructor|bodyfat|cardgame|locker|house|battlepass|friends|cosmetics|career|club-base|play|manager|cases|battles|team|leaderboard|admin|stats)(?:\/[a-zA-Z0-9_-]+)*)?\/?$/;
function createGameAssets(root) {
  types['.txt']='text/plain; charset=utf-8';
  const files = new Map();
  function index(dir) {
    if (!fs.existsSync(dir)) return;
    for (const entry of fs.readdirSync(dir,{withFileTypes:true})) {
      const full = path.join(dir,entry.name);
      if (entry.isDirectory()) index(full);
      else if (entry.isFile() && types[path.extname(entry.name).toLowerCase()]) {
        const relative = path.relative(root,full).split(path.sep).join('/');
        if (relative.split('/').some(part=>part.startsWith('.'))) continue;
        const stat = fs.statSync(full);
        const file = {full, size:stat.size, type:types[path.extname(entry.name).toLowerCase()], etag:'"'+createHash('sha256').update(relative+stat.size+stat.mtimeMs).digest('hex').slice(0,20)+'"'};
        files.set('/game/'+relative,file);
        // Original Game artwork uses absolute URLs. Only indexed public files qualify.
        if (relative !== 'index.html') files.set('/'+relative,file);
      }
    }
  }
  index(root);
  return (req,res,pathname) => {
    const file = files.get(pathname) || (route.test(pathname) ? files.get('/game/index.html') : null);
    if (!file) return false;
    const gzip = /^(?:text\/|application\/json)/.test(file.type) && /(?:^|,)\s*gzip(?:\s*;\s*q=(?!0(?:\.0*)?\s*(?:,|$))[\d.]+)?\s*(?:,|$)/i.test(req.headers['accept-encoding'] || '');
    if (gzip && !file.compressed) file.compressed=gzipSync(fs.readFileSync(file.full));
    const etag=gzip?file.etag.replace('"','"gz-'):file.etag;
    res.setHeader('Content-Type',file.type);
    res.setHeader('ETag',etag); res.setHeader('Vary','Accept-Encoding');
    res.setHeader('Cache-Control',(file.type.startsWith('text/html')||pathname==='/game/club-host.js')?'no-store, must-revalidate':'public, max-age=3600');
    if (req.headers['if-none-match'] === etag) { res.writeHead(304); res.end(); return true; }
    if(gzip)res.setHeader('Content-Encoding','gzip');
    res.setHeader('Content-Length',gzip?file.compressed.length:file.size);
    res.writeHead(200);
    if (req.method === 'HEAD') res.end();
    else if(gzip)res.end(file.compressed);
    else { const stream=fs.createReadStream(file.full); stream.on('error',()=>res.destroy()); res.on('close',()=>stream.destroy()); stream.pipe(res); }
    return true;
  };
}
module.exports = {createGameAssets};
