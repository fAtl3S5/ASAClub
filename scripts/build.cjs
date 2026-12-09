const fs=require('node:fs');const path=require('node:path');
const root=path.resolve(__dirname,'../src'),out=path.resolve(__dirname,'../dist');fs.mkdirSync(out,{recursive:true});
const read=file=>fs.readFileSync(path.join(root,file),'utf8');
const image=fs.readFileSync(path.join(root,'hockey.webp')).toString('base64');
const logo='data:image/webp;base64,'+fs.readFileSync(path.join(root,'assets/asa-logo.webp')).toString('base64');
const covers=fs.readdirSync(path.join(root,'assets/covers')).filter(file=>file.endsWith('.webp')).sort().map(file=>fs.readFileSync(path.join(root,'assets/covers',file)).toString('base64'));
const coverLoader=covers.map((data,i)=>`document.documentElement.style.setProperty('--cover-${i}','url('+URL.createObjectURL(new Blob([Uint8Array.from(atob('${data}'),c=>c.charCodeAt(0))],{type:'image/webp'}))+')');`).join('');
const matFiles=fs.readdirSync(path.join(root,'assets/materials')).filter(f=>f.endsWith('.webp'));
const matLoader=matFiles.map(file=>{const key=file.replace(/\.webp$/,'');const data=fs.readFileSync(path.join(root,'assets/materials',file)).toString('base64');return `document.documentElement.style.setProperty('--mat-${key}','url('+URL.createObjectURL(new Blob([Uint8Array.from(atob('${data}'),c=>c.charCodeAt(0))],{type:'image/webp'}))+')');`;}).join('');
const icoFiles=fs.readdirSync(path.join(root,'assets/icons')).filter(f=>f.endsWith('.webp'));
const icoLoader=icoFiles.map(file=>{const key=file.replace(/\.webp$/,'');const data=fs.readFileSync(path.join(root,'assets/icons',file)).toString('base64');return `document.documentElement.style.setProperty('--ico-${key}','url('+URL.createObjectURL(new Blob([Uint8Array.from(atob('${data}'),c=>c.charCodeAt(0))],{type:'image/webp'}))+')');`;}).join('');
const maskFiles=fs.readdirSync(path.join(root,'assets/masks')).filter(f=>f.endsWith('.webp'));
const maskLoader=maskFiles.map(file=>{const key=file.replace(/\.webp$/,'');const data=fs.readFileSync(path.join(root,'assets/masks',file)).toString('base64');return `document.documentElement.style.setProperty('--mask-${key}','url('+URL.createObjectURL(new Blob([Uint8Array.from(atob('${data}'),c=>c.charCodeAt(0))],{type:'image/webp'}))+')');`;}).join('');
const stickerFiles=fs.readdirSync(path.join(root,'assets/stickers')).filter(f=>f.endsWith('.png'));
const stickerLoader='window.lkStickerUrls=Object.create(null);'+stickerFiles.map(file=>{const key=file.replace(/\.png$/,'');const data=fs.readFileSync(path.join(root,'assets/stickers',file)).toString('base64');return `window.lkStickerUrls['${key}']=URL.createObjectURL(new Blob([Uint8Array.from(atob('${data}'),c=>c.charCodeAt(0))],{type:'image/png'}));`;}).join('');



const fonts=read('assets/fonts/fonts.css').replace(/url\(([^)]+)\)/g,(_,file)=>'url(data:font/woff2;base64,'+fs.readFileSync(path.join(root,'assets/fonts',file)).toString('base64')+')');
const imageLoader=`const heroBytes=Uint8Array.from(atob('${image}'),c=>c.charCodeAt(0));const heroObjectUrl=URL.createObjectURL(new Blob([heroBytes],{type:'image/webp'}));document.documentElement.style.setProperty('--hero','url('+heroObjectUrl+')');\n`;
const academyData=`const ACADEMY_MATERIALS=${read('data/materials.json')};\nconst ACADEMY_DIAGNOSTICS=${read('data/diagnostics.json')};\nconst ACADEMY_LITE_ROUTINES=${read('data/lite-routines.json')};\n`;
const modules=['testing-data.js','testing.js','enhancements.js','admin.js','integration.js','refinements.js','technical.js','operations.js','demo-completion.js'];
const core=read('app.js').replace(/render\(\);\s*$/,'').replace("localStorage.setItem('asa-club-demo-v1',JSON.stringify(s))","localStorage.setItem(typeof qaRunning!=='undefined'&&qaRunning?'asa-presentation-state-v2':'asa-club-demo-v1',JSON.stringify(s))");
const common=core+'\n'+modules.map(read).join('\n');
function build(preview){
 const styles=preview?['style.css','studio.css','phone-frame.css','technical.css']:['style.css','studio.css','technical.css','product.css','telegram.css','brand.css','polish.css','game.css','design.css','academy.css','lite-day.css','club-access.css','club-v3.css','club-v4.css','locker.css'];
 const css=(preview?'':fonts+'\n')+styles.map(read).join('\n').replaceAll('HERO_IMAGE','');
 const productRuntime=(common.replaceAll('asa-club-demo-v1','asa-club-app-v1').replaceAll('asa-club-config-v3','asa-club-app-config-v1')+'\n'+read('product.js')+'\n'+read('telegram-app.js')+'\n'+read('brand-app.js')+'\n'+read('polish.js')+'\n'+read('game.js')+'\n'+read('design.js')+'\n'+academyData+read('academy.js')+'\n'+read('lite-day.js')+'\n'+read('club-access.js')+'\n'+read('club-v3.js')+'\n'+read('club-v4.js')+'\n'+read('locker.js')).replaceAll("'asa-club-app-v1'",'asaTelegram.storageKey');
 const runtime=preview?common+'\n'+read('phone-preview.js')+'\ninstallStudio();enhanceState();render();':'(async()=>{\n'+read('brand-init.js').replace('ASA_LOGO_ASSET',logo)+'\n'+read('telegram-bootstrap.js')+'\n'+productRuntime+'\n})();';
 const js=imageLoader+(preview?'':coverLoader+'\n'+matLoader+'\n'+icoLoader+'\n'+maskLoader+'\n'+stickerLoader+'\n')+runtime;new Function(js);
 let html=read(preview?'index.template.html':'product.template.html').replace('/* STYLES */',()=>css).replace('/* APP_SCRIPT */',()=>js);
 if(!preview)html=html.replace('</head>','<script src="https://telegram.org/js/telegram-web-app.js?65"></script></head>');
 if(html.includes('/* APP_SCRIPT */')||html.includes('/* STYLES */'))throw Error('Unresolved template');
 const target=path.join(out,preview?'preview.html':'index.html');fs.writeFileSync(target,html);console.log('Built '+target+' ('+Math.round(Buffer.byteLength(html)/1024)+' KB)');
}
build(false);build(true);
