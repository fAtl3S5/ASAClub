const {test}=require('node:test'),assert=require('node:assert/strict');
const http=require('node:http'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {createGameAssets}=require('../game-assets.cjs');
test('Game assets serve deep links and original artwork without exposing source or traversal',async t=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'asa-assets-'));
  fs.mkdirSync(path.join(dir,'hockey'));
  fs.writeFileSync(path.join(dir,'index.html'),'<h1>Game</h1>');
  fs.writeFileSync(path.join(dir,'hockey','puck.svg'),'<svg/>');
  fs.writeFileSync(path.join(dir,'NOTICE.txt'),'Third-party attribution');
  fs.writeFileSync(path.join(dir,'secret.cjs'),'private');
  fs.writeFileSync(path.join(dir,'.private.json'),'private');
  const handler=createGameAssets(dir),server=http.createServer((req,res)=>{if(!handler(req,res,new URL(req.url,'http://localhost').pathname)){res.writeHead(404);res.end()}});
  await new Promise(r=>server.listen(0,'127.0.0.1',r));
  t.after(()=>new Promise(r=>server.close(()=>{fs.rmSync(dir,{recursive:true,force:true});r()})));
  const base='http://127.0.0.1:'+server.address().port;
  for(const url of ['/game/','/game/play/ice','/game/play/airhockey','/game/cardgame','/game/stats/coins']) {const r=await fetch(base+url);assert.equal(r.status,200);assert.match(r.headers.get("cache-control"),/no-store/);assert.match(await r.text(),/Game/)}
  for(const url of ['/hockey/puck.svg','/game/hockey/puck.svg']) {const r=await fetch(base+url);assert.equal(r.status,200);assert.equal(r.headers.get('content-type'),'image/svg+xml');await r.text()}
  for(const url of ['/game/secret.cjs','/game/.private.json','/game/src/App.tsx','/game/missing','/game/../server.cjs']) assert.equal((await fetch(base+url)).status,404,url);
  const head=await fetch(base+'/game/',{method:'HEAD'});assert.equal(await head.text(),'');
  const notice=await fetch(base+'/NOTICE.txt');assert.equal(notice.status,200);assert.match(notice.headers.get('content-type'),/text\/plain/);assert.match(await notice.text(),/attribution/);
});
