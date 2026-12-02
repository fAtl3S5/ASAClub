const fs=require('fs');const path=require('path');
const root=path.resolve(__dirname,'../src');const out=path.resolve(__dirname,'../dist/index.html');fs.mkdirSync(path.dirname(out),{recursive:true});
const image='data:image/png;base64,'+fs.readFileSync(path.join(root,'hockey.png')).toString('base64');
const css=['style.css','studio.css','phone-frame.css','technical.css'].map(f=>fs.readFileSync(path.join(root,f),'utf8')).join('\n').replaceAll('HERO_IMAGE','');
const imageLoader=`const heroBytes=Uint8Array.from(atob('${image.split(',')[1]}'),c=>c.charCodeAt(0));const heroObjectUrl=URL.createObjectURL(new Blob([heroBytes],{type:'image/png'}));document.documentElement.style.setProperty('--hero','url('+heroObjectUrl+')');\n`;
const core=fs.readFileSync(path.join(root,'app.js'),'utf8').replace(/render\(\);\s*$/,'').replace("localStorage.setItem('asa-club-demo-v1',JSON.stringify(s))","localStorage.setItem(typeof qaRunning!=='undefined'&&qaRunning?'asa-presentation-state-v2':'asa-club-demo-v1',JSON.stringify(s))");
const js=imageLoader+core+'\n'+['testing-data.js','testing.js','enhancements.js','admin.js','integration.js','refinements.js','technical.js','operations.js','demo-completion.js','phone-preview.js'].map(f=>fs.readFileSync(path.join(root,f),'utf8')).join('\n')+'\ninstallStudio();enhanceState();render();';
const html=fs.readFileSync(path.join(root,'index.template.html'),'utf8').replace('/* STYLES */',()=>css).replace('/* APP_SCRIPT */',()=>js);
new Function(js);if(html.includes('/* APP_SCRIPT */')||html.includes('/* STYLES */'))throw Error('Unresolved template');fs.writeFileSync(out,html);console.log('Built '+out+' ('+Math.round(Buffer.byteLength(html)/1024)+' KB)');
