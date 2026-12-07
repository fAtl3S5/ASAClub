const {test} = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const {createHmac} = require('node:crypto');
const {createGameBridge,gameConfig} = require('../game-bridge.cjs');
const {validateInitData} = require('../telegram.cjs');
const {attachGameUpgrade} = require('../game-bridge.cjs');
const clubToken = '123:club-test-secret', gameToken = '456:game-test-secret';
function login(id=789,age=0) {
  const p = new URLSearchParams({auth_date:String(Math.floor(Date.now()/1000)-age),user:JSON.stringify({id,first_name:'Test'})});
  const check = [...p].sort(([a],[b])=>a.localeCompare(b)).map(([k,v])=>`${k}=${v}`).join('\n');
  p.set('hash',createHmac('sha256',createHmac('sha256','WebAppData').update(clubToken).digest()).update(check).digest('hex'));
  return p.toString();
}
async function listen(server,t) {
  await new Promise(r=>server.listen(0,'127.0.0.1',r));
  t.after(()=>new Promise(r=>server.close(r)));
  return 'http://127.0.0.1:'+server.address().port;
}
test('Game bridge verifies Club login, preserves identity and body, strips foreign credentials',async t=>{
  let received;
  const upstream = await listen(http.createServer(async(req,res)=>{
    const chunks=[]; for await(const chunk of req) chunks.push(chunk);
    received={url:req.url,headers:req.headers,body:Buffer.concat(chunks).toString(),user:validateInitData(req.headers['x-init-data'],gameToken)};
    res.writeHead(200,{'Content-Type':'application/json','Set-Cookie':'private=secret'}); res.end('{"ok":true}');
  }),t);
  const base = await listen(http.createServer(createGameBridge({upstream,clubToken,gameToken})),t);
  const response = await fetch(base+'/api/test?mode=one',{method:'POST',headers:{'X-Init-Data':login(),'Content-Type':'application/json','Cookie':'untrusted=1','Authorization':'Bearer untrusted'},body:'{"move":2}'});
  assert.equal(response.status,200); assert.deepEqual(await response.json(),{ok:true});
  assert.equal(received.user.id,789); assert.equal(received.body,'{"move":2}'); assert.equal(received.url,'/api/test?mode=one');
  assert.equal(received.headers.cookie,undefined); assert.equal(received.headers.authorization,undefined); assert.equal(response.headers.get('set-cookie'),null);
});
test('Game bridge rejects absent, forged, expired and duplicate login before upstream',async t=>{
  let hits=0;
  const upstream=await listen(http.createServer((req,res)=>{hits++;res.end('{}')}),t);
  const base=await listen(http.createServer(createGameBridge({upstream,clubToken,gameToken})),t);
  for(const raw of ['',login().replace('789','999'),login(789,4000),login()+'&auth_date=1']) {
    const response=await fetch(base+'/api/me',{headers:{'X-Init-Data':raw}}); assert.equal(response.status,401); await response.text();
  }
  assert.equal(hits,0);
});
test('Game bridge fails closed without configuration and rejects unsafe upstream configuration',async t=>{
  for(const url of ['http://example.com/','https://user:password@example.com/','https://example.com/api/']) assert.equal(gameConfig({GAME_UPSTREAM_URL:url}).upstream,null);
  const base=await listen(http.createServer(createGameBridge({})),t);
  assert.equal((await fetch(base+'/api/me')).status,503);
});
test('Game bridge never follows upstream redirects with translated credentials',async t=>{
  const upstream=await listen(http.createServer((req,res)=>{res.writeHead(302,{Location:'https://example.com/'});res.end()}),t);
  const base=await listen(http.createServer(createGameBridge({upstream,clubToken,gameToken})),t);
  const response=await fetch(base+'/api/me',{headers:{'X-Init-Data':login()}});
  assert.equal(response.status,502); assert.equal(response.headers.get('location'),null);
});
test('Game bridge forwards first-time registration to Game without exposing Game credentials',async t=>{
  let received;
  const upstream=await listen(http.createServer(async(req,res)=>{
    const chunks=[]; for await(const chunk of req) chunks.push(chunk);
    received={method:req.method,url:req.url,headers:req.headers,body:Buffer.concat(chunks).toString(),user:validateInitData(req.headers['x-init-data'],gameToken)};
    res.writeHead(200,{'Content-Type':'application/json'}); res.end(JSON.stringify({ok:true,created:true,tg_id:received.user.id}));
  }),t);
  const base=await listen(http.createServer(createGameBridge({upstream,clubToken,gameToken})),t);
  const response=await fetch(base+'/api/me/register',{method:'POST',headers:{'X-Init-Data':login(),'Content-Type':'application/json','Authorization':'Bearer leak'},body:'{}'});
  assert.equal(response.status,200);
  assert.deepEqual(await response.json(),{ok:true,created:true,tg_id:789});
  assert.equal(received.method,'POST');
  assert.equal(received.url,'/api/me/register');
  assert.equal(received.body,'{}');
  assert.equal(received.user.id,789);
  assert.equal(received.headers.authorization,undefined);
});

test('PvP upgrade preserves tickets and streams frames, rejects other origins and paths',async t=>{
  let received;
  const upstreamServer=http.createServer();
  upstreamServer.on('upgrade',(req,socket)=>{
    received=req.url;
    socket.write('HTTP/1.1 101 Switching Protocols\r\nConnection: Upgrade\r\nUpgrade: websocket\r\nSec-WebSocket-Accept: test-accept\r\n\r\n');
    socket.on('data',chunk=>socket.write(chunk));
    socket.on('end',()=>socket.end());
  });
  const upstream=await listen(upstreamServer,t);
  const server=http.createServer();attachGameUpgrade(server,{upstream});
  const base=await listen(server,t);
  await new Promise((resolve,reject)=>{
    const req=http.request(base+'/api/pvp/airhockey/123/ws?ticket=signed-test-ticket',{headers:{Origin:base,Connection:'Upgrade',Upgrade:'websocket','Sec-WebSocket-Key':'test','Sec-WebSocket-Version':'13'}});
    req.on('error',reject);
    req.on('upgrade',(res,socket)=>{
      assert.equal(res.statusCode,101);
      socket.once('data',chunk=>{assert.equal(chunk.toString(),'game-frame');socket.destroy();resolve()});
      socket.write('game-frame');
    });req.end();
  });
  assert.equal(received,'/api/pvp/airhockey/123/ws?ticket=signed-test-ticket');
  for(const [route,origin] of [['/api/pvp/airhockey/123/ws?ticket=x','https://evil.example'],['/api/me?ticket=x',base],['/api/pvp/airhockey/123/ws',base]]) {
    const status=await new Promise((resolve,reject)=>{const req=http.request(base+route,{headers:{Origin:origin,Connection:'Upgrade',Upgrade:'websocket'}});req.on('response',res=>{res.resume();resolve(res.statusCode)});req.on('error',reject);req.end()});
    assert.equal(status,403);
  }
});
