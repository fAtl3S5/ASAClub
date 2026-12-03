const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
test('Game host adapts read-only Telegram controls, viewport and authenticated identity',()=>{
  let clicked=0,post,opened,listener;
  const host={initData:'verified-session',openLink(url){assert.equal(this,host);opened=url},setHeaderColor(){throw Error('Child must not change Club theme')}};
  Object.defineProperty(host,'BackButton',{value:{native:true},writable:false,configurable:false});
  Object.defineProperty(host,'viewportHeight',{value:900,writable:false,configurable:false});
  const parent={location:{origin:'https://club.test'},Telegram:{WebApp:host},postMessage(message,origin){post={message,origin}}};
  const window={addEventListener(name,fn){if(name==='message')listener=fn}};
  vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../game/public/club-host.js'),'utf8'),{window,parent,location:{origin:'https://club.test'},innerHeight:620,document:{documentElement:{classList:{add(){}}}},history:{back(){}}});
  const tg=window.Telegram.WebApp;
  assert.equal(tg.initData,'verified-session');assert.equal(tg.viewportHeight,620);assert.equal(tg.safeAreaInset.top,0);
  tg.setHeaderColor('#fff');tg.openLink('https://example.com');assert.equal(opened,'https://example.com');
  const callback=()=>clicked++;tg.BackButton.onClick(callback);tg.BackButton.show();assert.equal(post.origin,'https://club.test');assert.equal(post.message.visible,true);
  listener({origin:'https://evil.test',source:parent,data:{type:'asa-game-back-click'}});assert.equal(clicked,0);
  listener({origin:'https://club.test',source:parent,data:{type:'asa-game-back-click'}});assert.equal(clicked,1);
  tg.BackButton.offClick(callback);tg.BackButton.hide();assert.equal(post.message.visible,false);
});
