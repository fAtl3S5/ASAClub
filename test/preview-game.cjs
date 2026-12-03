// Local UI fixture only. Never included in the runtime image; no real services or players.
const http=require('node:http'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {createHmac}=require('node:crypto');
const {createServer}=require('../server.cjs');
const token='123:test-only-club',gameToken='456:test-only-game';
const p=new URLSearchParams({auth_date:String(Math.floor(Date.now()/1000)),user:JSON.stringify({id:999000001,first_name:'UI Test'})});
const check=[...p].sort(([a],[b])=>a.localeCompare(b)).map(([k,v])=>k+'='+v).join('\n');
p.set('hash',createHmac('sha256',createHmac('sha256','WebAppData').update(token).digest()).update(check).digest('hex'));
const mock=`<script>window.Telegram={WebApp:{initData:${JSON.stringify(p.toString())},colorScheme:'dark',themeParams:{},get viewportStableHeight(){return innerHeight},safeAreaInset:{},contentSafeAreaInset:{},ready(){},expand(){},onEvent(){},offEvent(){},setHeaderColor(){},setBackgroundColor(){},isVersionAtLeast(){return false},BackButton:{show(){},hide(){},onClick(){}},HapticFeedback:{impactOccurred(){},notificationOccurred(){},selectionChanged(){}}}};</script>`;
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'asa-game-ui-'));
fs.writeFileSync(path.join(dir,'index.html'),fs.readFileSync(path.join(__dirname,'../dist/index.html'),'utf8').replace('<script src="https://telegram.org/js/telegram-web-app.js?65"></script>',mock));
fs.copyFileSync(path.join(__dirname,'../dist/preview.html'),path.join(dir,'preview.html'));
const upstream=http.createServer((req,res)=>{
  res.setHeader('Content-Type','application/json');
  if(req.url==='/api/me'){res.end(JSON.stringify({tg_id:999000001,profile_name:'UI Test',username:'ui_test',current_rank:'Новичок',social_xp:0,workout_xp:0,coins:0,streak_days:0,achievements:[]}));return}
  res.writeHead(503);res.end('{"detail":"Local UI fixture: backend not simulated"}');
});
upstream.listen(0,'127.0.0.1',()=>createServer({dist:dir,telegram:{token},game:{upstream:'http://127.0.0.1:'+upstream.address().port,clubToken:token,gameToken}}).listen(4330,'127.0.0.1',()=>console.log('Local Game UI fixture: http://127.0.0.1:4330/#16')));
