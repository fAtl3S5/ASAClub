const fs=require('node:fs');const path=require('node:path');
const root=path.resolve(__dirname,'../src'),out=path.resolve(__dirname,'../dist');fs.mkdirSync(out,{recursive:true});
const read=file=>fs.readFileSync(path.join(root,file),'utf8');
const image=fs.readFileSync(path.join(root,'hockey.png')).toString('base64');
const logo='data:image/png;base64,'+fs.readFileSync(path.join(root,'assets/asa-logo.png')).toString('base64');
const fonts=read('assets/fonts/fonts.css').replace(/url\(([^)]+)\)/g,(_,file)=>'url(data:font/woff2;base64,'+fs.readFileSync(path.join(root,'assets/fonts',file)).toString('base64')+')');
const imageLoader=`const heroBytes=Uint8Array.from(atob('${image}'),c=>c.charCodeAt(0));const heroObjectUrl=URL.createObjectURL(new Blob([heroBytes],{type:'image/png'}));document.documentElement.style.setProperty('--hero','url('+heroObjectUrl+')');\n`;
const modules=['testing-data.js','testing.js','enhancements.js','admin.js','integration.js','refinements.js','technical.js','operations.js','demo-completion.js'];
const core=read('app.js').replace(/render\(\);\s*$/,'').replace("localStorage.setItem('asa-club-demo-v1',JSON.stringify(s))","localStorage.setItem(typeof qaRunning!=='undefined'&&qaRunning?'asa-presentation-state-v2':'asa-club-demo-v1',JSON.stringify(s))");
const common=core+'\n'+modules.map(read).join('\n');
function build(preview){
 const styles=preview?['style.css','studio.css','phone-frame.css','technical.css']:['style.css','studio.css','technical.css','product.css','telegram.css','brand.css','polish.css','game.css'];
 const css=(preview?'':fonts+'\n')+styles.map(read).join('\n').replaceAll('HERO_IMAGE','');
 const productRuntime=(common.replaceAll('asa-club-demo-v1','asa-club-app-v1').replaceAll('asa-club-config-v3','asa-club-app-config-v1')+'\n'+read('product.js')+'\n'+read('telegram-app.js')+'\n'+read('brand-app.js')+'\n'+read('polish.js')+'\n'+read('game.js')).replaceAll("'asa-club-app-v1'",'asaTelegram.storageKey');
 const runtime=preview?common+'\n'+read('phone-preview.js')+'\ninstallStudio();enhanceState();render();':'(async()=>{\n'+read('brand-init.js').replace('ASA_LOGO_ASSET',logo)+'\n'+read('telegram-bootstrap.js')+'\n'+productRuntime+'\n})();';
 const js=imageLoader+runtime;new Function(js);
 let html=read(preview?'index.template.html':'product.template.html').replace('/* STYLES */',()=>css).replace('/* APP_SCRIPT */',()=>js);
 if(!preview)html=html.replace('</head>','<script src="https://telegram.org/js/telegram-web-app.js?65"></script></head>');
 if(html.includes('/* APP_SCRIPT */')||html.includes('/* STYLES */'))throw Error('Unresolved template');
 const target=path.join(out,preview?'preview.html':'index.html');fs.writeFileSync(target,html);console.log('Built '+target+' ('+Math.round(Buffer.byteLength(html)/1024)+' KB)');
}
build(false);build(true);
