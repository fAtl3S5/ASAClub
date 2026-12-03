const http = require('node:http');
const https = require('node:https');
const { createHmac } = require('node:crypto');
const { validateInitData } = require('./telegram.cjs');

function gameConfig(env = process.env) {
  let upstream = null;
  try {
    const url = new URL(env.GAME_UPSTREAM_URL);
    if (url.protocol === 'https:' && !url.username && !url.password && url.pathname === '/') upstream = url.origin;
  } catch {}
  const username = env.GAME_BOT_USERNAME || '';
  return { upstream, clubToken: env.TELEGRAM_BOT_TOKEN || '', gameToken: env.GAME_UPSTREAM_BOT_TOKEN || '', botUrl:/^[a-zA-Z0-9_]{5,32}$/.test(username)?'https://t.me/'+username:null };
}

// Only the already verified Club identity can become a Game identity. The Game
// token and translated credential never leave this server for the browser.
function gameCredential(raw, config) {
  const user = validateInitData(raw, config.clubToken);
  if (!config.gameToken) throw Error('Game not configured');
  const fields = new URLSearchParams({ auth_date:String(Math.floor(Date.now()/1000)), user:JSON.stringify(user) });
  const check = [...fields].sort(([a],[b])=>a.localeCompare(b)).map(([key,value])=>`${key}=${value}`).join('\n');
  const secret = createHmac('sha256','WebAppData').update(config.gameToken).digest();
  fields.set('hash',createHmac('sha256',secret).update(check).digest('hex'));
  return fields.toString();
}

function fail(res,status,message) {
  res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});
  res.end(JSON.stringify({detail:message}));
}

function createGameBridge(config = gameConfig()) {
  return (req,res) => {
    if (!config.upstream || !config.clubToken || !config.gameToken) { fail(res,503,'ASA Game подключается. Попробуй позже.'); return; }
    const url = new URL(req.url,'http://localhost');
    if (!url.pathname.startsWith('/api/') || url.pathname.startsWith('/api/telegram/')) { fail(res,404,'Не найдено'); return; }
    if (!['GET','HEAD','POST','PUT','PATCH','DELETE'].includes(req.method)) { fail(res,405,'Метод недоступен'); return; }
    let credential;
    try { credential = gameCredential(req.headers['x-init-data'],config); }
    catch { fail(res,401,'Открой ASA Club заново из Telegram, чтобы войти в ASA Game.'); return; }
    const target = new URL(url.pathname + url.search,config.upstream);
    if (Number(req.headers['content-length']) > 50*1024*1024) { fail(res,413,'Файл слишком большой'); return; }
    const headers = {'X-Init-Data':credential};
    for (const key of ['content-type','content-length','accept','range','if-none-match']) if (req.headers[key]) headers[key] = req.headers[key];
    const transport = target.protocol === 'https:' ? https : http;
    const upstream = transport.request(target,{method:req.method,headers,timeout:120000},response=>{
      // No cookies, authentication headers or cross-origin redirects cross the boundary.
      if (response.statusCode >= 300 && response.statusCode < 400 && response.statusCode !== 304) {
        response.resume(); fail(res,502,'Сервис временно недоступен. Попробуй ещё раз.'); return;
      }
      const outgoing = {'Cache-Control':'no-store'};
      for (const key of ['content-type','content-length','content-range','accept-ranges','etag']) if (response.headers[key]) outgoing[key] = response.headers[key];
      res.writeHead(response.statusCode,outgoing);
      response.on('error',()=>res.destroy()); response.pipe(res);
    });
    upstream.on('timeout',()=>upstream.destroy());
    upstream.on('error',()=>{ if (!res.headersSent) fail(res,502,'Нет связи с ASA Game. Попробуй ещё раз.'); else res.destroy(); });
    req.on('aborted',()=>upstream.destroy());
    res.on('close',()=>{ if (!res.writableFinished) upstream.destroy(); });
    let size = 0;
    req.on('data',chunk=>{ size += chunk.length; if (size > 50*1024*1024) { upstream.destroy(); if (!res.headersSent) fail(res,413,'Файл слишком большой'); } });
    req.pipe(upstream);
  };
}

// PvP tickets are minted by the authenticated API and validated by the Game server.
function attachGameUpgrade(server, config = gameConfig()) {
  server.on('upgrade',(req,socket,head)=>{
    const reject = () => { socket.end('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n'); };
    let url;
    try { url = new URL(req.url,'http://localhost'); } catch { reject(); return; }
    const origin = req.headers.origin;
    let sameOrigin = false;
    try { sameOrigin = new URL(origin).host === req.headers.host; } catch {}
    if (!config.upstream || !sameOrigin || !/^\/api\/pvp\/airhockey\/[a-zA-Z0-9_-]+\/ws$/.test(url.pathname) || !url.searchParams.get('ticket') || url.searchParams.get('ticket').length > 4096) { reject(); return; }
    const target = new URL(url.pathname+url.search,config.upstream);
    const headers = {Connection:'Upgrade', Upgrade:'websocket'};
    for (const key of ['sec-websocket-key','sec-websocket-version','sec-websocket-protocol']) if(req.headers[key])headers[key]=req.headers[key];
    const transport = target.protocol === 'https:'?https:http;
    const upstream = transport.request(target,{headers,timeout:15000});
    upstream.on('upgrade',(response,peer,peerHead)=>{
      upstream.setTimeout(0); peer.setTimeout(0);
      const lines=['HTTP/1.1 101 Switching Protocols','Connection: Upgrade','Upgrade: websocket'];
      for (const key of ['sec-websocket-accept','sec-websocket-protocol']) if(response.headers[key])lines.push(key+': '+response.headers[key]);
      socket.write(lines.join('\r\n')+'\r\n\r\n');
      if(peerHead.length)socket.write(peerHead); if(head.length)peer.write(head);
      socket.pipe(peer).pipe(socket);
      peer.on('error',()=>socket.destroy()); socket.on('error',()=>peer.destroy());
      socket.on('end',()=>peer.destroy()); peer.on('end',()=>socket.destroy());
      socket.on('close',()=>peer.destroy()); peer.on('close',()=>socket.destroy());
    });
    upstream.on('response',response=>{response.resume();reject();});
    upstream.on('timeout',()=>upstream.destroy()); upstream.on('error',()=>socket.destroy());
    socket.on('close',()=>upstream.destroy()); upstream.end();
  });
}
module.exports = { gameConfig, gameCredential, createGameBridge, attachGameUpgrade };
