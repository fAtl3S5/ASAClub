// Actual GPU silhouette and live Play/Pause regression. All account APIs are mocked.
// Export manager-locker-fixture.json with export_manager_visual_fixtures.py first.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const {start,ready,telemetry,HOST}=require('./verify-3d-kit.cjs');
const base=process.env.BASE_URL||'http://127.0.0.1:5177',out=path.join(__dirname,'..','.visual-check');
assert.ok(['localhost','127.0.0.1','[::1]'].includes(new URL(base).hostname),'Local servers only');
const fixture=JSON.parse(fs.readFileSync(path.join(out,'manager-locker-fixture.json')));
fs.writeFileSync(path.join(out,'avatar-pose-smoke.html'),'<!doctype html><html><body style="margin:0"></body></html>');
fs.writeFileSync(path.join(out,'avatar-pose-imports.ts'),"export * as THREE from 'three';\n");
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 try {
 const page=await browser.newPage({viewport:{width:1560,height:640}}),errors=[];
 page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error'&&/shader|WebGLProgram/i.test(m.text()))errors.push(m.text());});
 await page.goto(base+'/.visual-check/avatar-pose-smoke.html');
 const data=await page.evaluate(async fixture=>{
   const {THREE}=await import('/.visual-check/avatar-pose-imports.ts');
   const {loadHockeyAvatar}=await import('/src/components/locker/kitAvatar.ts');
   const kit=structuredClone(fixture.kit),ctx={hex:Object.fromEntries(fixture.kit_rules.palette.map(c=>[c.id,c.hex])),club:fixture.club,name:'ОРЛОВ'};
   Object.assign(kit.jersey,{template:'pro_diagonal',primary:'white',secondary:'red',accent:'black'});
   Object.assign(kit.pants,{template:'solid',primary:'black',secondary:'red',accent:'black'});
   Object.assign(kit.socks,{primary:'red',secondary:'white',accent:'black'});
   Object.assign(kit.helmet,{primary:'black'});Object.assign(kit.gloves,{primary:'black',secondary:'black',accent:'white'});
   Object.assign(kit.skates,{primary:'black',accent:'red'});Object.assign(kit.stick,{primary:'black',accent:'red'});
   kit.number=17;kit.captain='C';kit.name_on_back=true;
   const avatar=await loadHockeyAvatar(kit,ctx),scene=new THREE.Scene();scene.add(avatar.group);
   scene.add(new THREE.HemisphereLight(0xe7f3ff,0x27334c,2.2));
   for(const [color,intensity,position] of [[0xfff2e0,3.3,[-2.5,4,4]],[0xbddaff,1.7,[3,2,1]],[0x7eaeff,3.4,[0,3,-3]]]){const light=new THREE.DirectionalLight(color,intensity);light.position.set(...position);scene.add(light);}
   const renderer=new THREE.WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:true});renderer.setSize(390,640);renderer.setClearColor(0,0);renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.18;
   const camera=new THREE.PerspectiveCamera(31,390/640,.05,20);camera.position.set(0,1.02,3.85);camera.lookAt(0,.95,0);
   const copy=document.createElement('canvas');copy.width=390;copy.height=640;const c=copy.getContext('2d');
   const gallery=document.createElement('canvas');gallery.width=1560;gallery.height=640;const g=gallery.getContext('2d');g.fillStyle='#0b1428';g.fillRect(0,0,1560,640);
   const frames=[],raw=[];for(const [i,t] of [0,1.7,3.3,5.4].entries()){
     avatar.animate(t);renderer.render(scene,camera);c.clearRect(0,0,390,640);c.drawImage(renderer.domElement,0,0);raw.push(c.getImageData(0,0,390,640).data);
     g.drawImage(copy,i*390,0);g.fillStyle='#cbd7f3';g.font='14px sans-serif';g.fillText(`t = ${t.toFixed(1)} s`,i*390+12,24);
     frames.push({time:t,png:copy.toDataURL('image/png').split(',')[1]});
   }
   const compare=(a,b)=>{const r={all:0,head:0,freeArm:0,legs:0,boots:0,baseline:0};for(let i=3;i<a.length;i+=4){const n=(i-3)/4,x=n%390,y=Math.floor(n/390),aa=a[i]>128,bb=b[i]>128;if(aa)r.baseline++;if(aa===bb)continue;r.all++;if(y<135)r.head++;if(x>230&&y>=150&&y<385)r.freeArm++;if(y>=385&&y<535)r.legs++;if(y>=565)r.boots++;}return r;};
   const deltas=raw.slice(1).map(a=>compare(raw[0],a));
   const frontBack=document.createElement('canvas');frontBack.width=1600;frontBack.height=900;const f=frontBack.getContext('2d');f.fillStyle='#0b1428';f.fillRect(0,0,1600,900);
   renderer.setSize(800,900);camera.aspect=800/900;camera.updateProjectionMatrix();avatar.animate(0);
   for(let i=0;i<2;i++){camera.position.set(0,1.32,i?-1.45:1.45);camera.lookAt(0,1.31,0);renderer.render(scene,camera);f.drawImage(renderer.domElement,i*800,0);}
   renderer.setSize(390,640);camera.aspect=390/640;camera.updateProjectionMatrix();camera.position.set(3.85,1.02,0);camera.lookAt(0,.95,0);
   const side=document.createElement('canvas');side.width=1560;side.height=640;const s=side.getContext('2d');s.fillStyle='#0b1428';s.fillRect(0,0,1560,640);
   [0,1.7,3.3,5.4].forEach((t,i)=>{avatar.animate(t);renderer.render(scene,camera);s.drawImage(renderer.domElement,i*390,0);});
   const result={frames,deltas,gallery:gallery.toDataURL('image/png').split(',')[1],frontBack:frontBack.toDataURL('image/png').split(',')[1],side:side.toDataURL('image/png').split(',')[1],calls:renderer.info.render.calls,vertices:avatar.group.children[0].geometry.attributes.position.count,triangles:renderer.info.render.triangles};
   avatar.dispose();renderer.dispose();renderer.forceContextLoss();return result;
 },fixture);
 for(const frame of data.frames)fs.writeFileSync(path.join(out,`avatar-pose-${frame.time.toFixed(1)}.png`),Buffer.from(frame.png,'base64'));
 fs.writeFileSync(path.join(out,'avatar-pose-sequence.png'),Buffer.from(data.gallery,'base64'));
 fs.writeFileSync(path.join(out,'avatar-print-centering.png'),Buffer.from(data.frontBack,'base64'));
 fs.writeFileSync(path.join(out,'avatar-pose-side-sequence.png'),Buffer.from(data.side,'base64'));
 const {frames,gallery,frontBack,side,...report}=data;
 assert.deepEqual(errors,[],'No shader/runtime errors');
 assert.ok(report.deltas.some(d=>d.all>600),'The silhouette visibly changes, independently of shading');
 assert.ok(report.deltas.some(d=>d.freeArm>100),'The free arm changes silhouette');
 assert.ok(report.deltas.some(d=>d.head>40),'The head changes silhouette');
 assert.ok(report.deltas.some(d=>d.legs>40),'The legs change silhouette');
 assert.ok(report.deltas.every(d=>d.boots===0),'Boots remain anchored');
 await page.close();
 const live=await start(browser,390,{reduced:false}),p=live.page;await ready(p);
 await p.getByRole('button',{name:'Остановить движения игрока',exact:true}).click();
 const pixels=async()=>p.locator(`${HOST} canvas`).evaluate(canvas=>{const c=document.createElement('canvas');c.width=canvas.width;c.height=canvas.height;const ctx=c.getContext('2d');ctx.drawImage(canvas,0,0);return Array.from(ctx.getImageData(0,0,c.width,c.height).data);});
 await p.waitForTimeout(100);const frozen=await pixels(),before=await telemetry(p);await p.waitForTimeout(650);assert.deepEqual(await pixels(),frozen,'Pause freezes real pixels');
 await p.getByRole('button',{name:'Включить движения игрока',exact:true}).click();await p.waitForTimeout(1700);
 await p.getByRole('button',{name:'Остановить движения игрока',exact:true}).click();await p.waitForTimeout(100);const moved=await pixels(),after=await telemetry(p);
 let silhouette=0;for(let i=3;i<frozen.length;i+=4)if((frozen[i]>128)!==(moved[i]>128))silhouette++;
 assert.ok(silhouette>200,'Live Play changes actual silhouette');assert.ok(after.time>before.time+.5,'Live time progresses');
 await p.screenshot({path:path.join(out,'avatar-pose-live-ui.png')});
 assert.deepEqual(live.rendererErrors,[]);assert.deepEqual(live.errors,[]);await live.context.close();
 const result={...report,live:{silhouette,before,after},shaderErrors:errors};
 fs.writeFileSync(path.join(out,'avatar-pose-report.json'),JSON.stringify(result,null,2));console.log(JSON.stringify(result,null,2));
 } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
