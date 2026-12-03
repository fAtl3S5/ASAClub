// Detailed furniture, baked with the room's other meshes; no extra animation loops or external assets.
import { DEFAULT_SIZES, registerItemModel, type ItemKit } from './lockerItems';
import { canvas } from './kitTemplates';

type Draw = (k: ItemKit) => void;
function clothStack(k: ItemKit, x: number, y: number, z: number, w = 0.28) {
  for (let i = 0; i < 3; i++) {
    const cloth = i === 1 ? k.m.fabric(k.env.c2) : k.m.fabric('#f1ede3');
    k.rbox(w, 0.055, 0.29, 0.018, cloth, x, y + i * 0.056, z);
    k.box(w - 0.04, 0.008, 0.006, k.m.fabric('#b7bfc6'), x, y + i * 0.056 + 0.025, z + 0.148);
  }
}
const MODELS: Record<string, Draw> = {
  l9_towel_station(k) {
    const {m,lv}=k, body=k.body(m.paint('#29445a')), trim=k.trim();
    k.rbox(0.82,1.7,0.045,0.012,body,0,0.12,-0.35);
    k.box(0.71,1.5,0.018,m.walnut(),0,0.23,-0.316);
    for(const y of [0.25,0.72,1.2,1.73]) k.box(0.77,0.045,0.56,trim,0,y,0.04);
    for(const x of [-0.4,0.4]) k.box(0.035,1.55,0.61,body,x,0.23,-0.03);
    for(const y of [0.3,0.77,1.25]) for(const x of [-0.2,0.19]) clothStack(k,x,y,0.08);
    for(const x of [-0.31,0.31]) for(const z of [-0.25,0.2]) k.cyl(0.035,0.042,0.13,trim,x,0,z,8);
    k.box(0.38,0.09,0.015,m.paint(k.env.c1),0,1.84,0.255);
    for(const x of [-0.12,0,0.12]) k.box(0.05,0.015,0.018,m.white(),x,1.88,0.265);
    if(lv>=2){ k.rbox(0.27,0.24,0.34,0.025,m.fabric(k.env.c2),0.22,1.82,-0.04); k.box(0.29,0.015,0.36,trim,0.22,2.06,-0.04); }
    if(lv>=3) k.box(0.72,0.012,0.014,k.edge(),0,1.71,0.3);
  },
  l9_service_bench(k) {
    const {m,lv}=k, body=k.body(m.paint('#263b50')), trim=k.trim();
    const w=k.w-0.16;
    k.rbox(w,0.72,0.65,0.018,body,0,0.12,0.02);
    for(const x of [-w/2+0.13,w/2-0.13]) for(const z of [-0.22,0.26]) k.cyl(0.04,0.05,0.12,m.rubber(),x,0,z,8);
    k.rbox(w+0.05,0.065,0.75,0.018,m.oak(),0,0.84,0.02);
    for(let j=0;j<3;j++){
      k.box(w*0.48,0.19,0.035,body,-w*0.22,0.18+j*0.21,0.36);
      k.rod(0.013,w*0.32,trim,-w*0.22,0.28+j*0.21,0.39,'x',8);
    }
    k.box(0.55,0.58,0.025,m.darkMetal(),w*0.3,0.17,0.36);
    k.rod(0.012,0.3,trim,w*0.43,0.48,0.39,'z',8).rotation.x=Math.PI/2;
    // Pegboard: recessed fastenings, hanging tools and a strip light.
    k.box(w,0.72,0.04,m.std('#6b8292',0.65,0.25),0,0.94,-0.32);
    for(let x=-w/2+0.1;x<w/2;x+=0.15) for(let y=1.02;y<1.63;y+=0.13) k.cyl(0.012,0.012,0.012,m.black(),x,y,-0.293,6).rotation.x=Math.PI/2;
    for(const x of [-0.56,-0.27,0.03]){
      k.box(0.045,0.25,0.035,trim,x,1.17,-0.265);
      k.rbox(0.075,0.11,0.045,0.012,m.paint(k.env.c1),x,1.1,-0.25);
    }
    // Tape rolls, a folded cloth and a boot-sized sharpening clamp.
    for(const x of [0.2,0.34,0.48]) k.tor(0.052,0.022,m.fabric(x===0.34?'#f2ede3':'#23272e'),x,0.955,0.16,true,6,16);
    clothStack(k,-0.55,0.91,0.14,0.3);
    k.rbox(0.35,0.1,0.22,0.018,trim,0.57,0.91,-0.06);
    for(const x of [0.48,0.66]) k.box(0.045,0.13,0.13,m.darkMetal(),x,1.01,-0.06);
    if(lv>=2) k.box(w-0.08,0.018,0.11,m.glow('#fff0d3',1.3),0,1.67,-0.25);
    if(lv>=3) k.box(w-0.16,0.018,0.014,k.edge(),0,0.12,0.365);
  },
  l9_bag_rack(k) {
    const {m,lv}=k, trim=k.trim(), w=k.w-0.2;
    for(const x of [-w/2,w/2]) for(const z of [-0.31,0.31]) k.box(0.045,1.78,0.045,trim,x,0.03,z);
    for(const y of [0.12,0.86,1.65]) {
      k.box(w,0.045,0.69,m.darkMetal(),0,y,0);
      k.box(w,0.05,0.018,trim,0,y,0.35);
    }
    for(const y of [0.17,0.91]) for(const x of [-0.43,0.43]) {
      const fabric=k.body(m.fabric(k.env.c1));
      k.rbox(0.7,0.42,0.5,0.08,fabric,x,y,0.02);
      for(const dx of [-0.2,0.2]) k.box(0.055,0.43,0.012,m.fabric(k.env.c2),x+dx,y,0.278);
      k.rod(0.014,0.28,m.rubber(),x,y+0.47,0.02,'x',8);
      for(const dx of [-0.14,0.14]) k.limb([x+dx,y+0.36,0.02],[x+dx,y+0.47,0.02],0.014,m.rubber());
      k.box(0.24,0.105,0.018,m.fabric('#102032'),x,y+0.15,0.285);
      k.plane(0.075,0.09,m.pic('bag-crest',k.env.crest,0.85,0,true),x,y+0.21,0.299);
      k.box(0.56,0.008,0.014,trim,x,y+0.35,0.279);
    }
    if(lv>=2) clothStack(k,-0.45,1.7,0,0.37);
    if(lv>=3) k.box(w-0.08,0.016,0.016,k.edge(),0,1.65,0.36);
  },
  l9_recovery_chair(k) {
    const {m,lv}=k, cloth=k.body(m.leather('#314660')), trim=k.trim();
    k.rbox(0.76,0.16,0.78,0.035,m.darkMetal(),0,0.12,0.02);
    k.cyl(0.17,0.21,0.28,trim,0,0.25,0,12);
    k.rbox(0.64,0.19,0.64,0.06,cloth,0,0.51,-0.02);
    const back=k.group(0,0.68,-0.3); back.rotation.x=-0.25;
    k.rbox(0.68,0.78,0.2,0.065,cloth,0,0,0,back);
    k.rbox(0.45,0.19,0.12,0.045,m.leather('#253547'),0,0.62,0.13,back);
    for(const y of [0.16,0.34,0.52]) k.box(0.56,0.012,0.012,m.fabric(k.env.c2),0,y,0.105,back);
    for(const x of [-0.39,0.39]) {
      k.rbox(0.14,0.15,0.69,0.04,cloth,x,0.74,-0.01);
      k.box(0.06,0.21,0.5,trim,x,0.53,-0.03);
    }
    const foot=k.group(0,0.32,0.58); foot.rotation.x=0.35;
    k.rbox(0.59,0.13,0.53,0.04,cloth,0,0,0,foot);
    k.box(0.44,0.04,0.55,trim,0,0.28,0.5);
    k.rbox(0.1,0.03,0.2,0.01,m.black(),0.39,0.9,0.12);
    for(let i=0;i<3;i++) k.cyl(0.012,0.012,0.006,m.glow('#66e0bc',1),0.39,0.932,0.06+i*0.045,6);
    if(lv>=2) clothStack(k,0,0.71,0.13,0.34);
    if(lv>=3) k.box(0.6,0.014,0.014,k.edge(),0,0.17,0.42);
  },
  l9_trophy_case(k) {
    const {m,lv}=k, w=k.w-0.18, body=k.body(m.walnut()), trim=k.trim();
    k.box(w,1.95,0.06,body,0,0.1,-0.32);
    for(const x of [-w/2,w/2]) k.box(0.075,1.95,0.69,body,x,0.1,0);
    for(const y of [0.1,0.36,1.12,1.97]) k.box(w,0.065,0.69,body,0,y,0);
    for(const y of [0.44,1.2]) for(const x of [-0.48,0,0.48]) {
      const h=x===0?0.47:0.35, trophy=x===0?m.gold():m.brass();
      k.rbox(0.23,0.06,0.22,0.009,m.black(),x,y,0);
      k.cyl(0.1,0.12,0.05,trophy,x,y+0.06,0,12);
      k.cyl(0.025,0.042,h*0.4,trophy,x,y+0.11,0,10);
      k.lathe([[0.025,0],[0.06,0.02],[0.13,h*0.3],[0.15,h*0.5],[0.13,h*0.51],[0.105,h*0.3],[0,0.05]],trophy,x,y+0.1+h*0.4,0,16);
      for(const s of [-1,1]) k.tor(0.07,0.012,trophy,x+s*0.14,y+0.11+h*0.65,0,false,6,16);
      k.box(0.12,0.027,0.005,m.gold(),x,y+0.015,0.113);
    }
    // Individual panes stay separate from opaque geometry; the front is open for a clear view of the cups.
    for(const x of [-w/2+0.055,w/2-0.055]) k.box(0.012,1.58,0.58,m.glass(0xc6e7fa,0.17),x,0.4,0);
    k.box(w-0.12,0.018,0.032,m.glow('#fff1d5',1.25),0,1.94,0.25);
    for(const x of [-w/2+0.07,w/2-0.07]) k.box(0.018,1.6,0.018,trim,x,0.38,0.35);
    if(lv>=2) k.plane(0.16,0.19,m.pic('case-crest',k.env.crest,0.6,0,true),0,0.25,0.36);
    if(lv>=3) k.box(w-0.1,0.016,0.016,k.edge(),0,0.11,0.36);
  },
  l9_schedule_board(k) {
    const {m,lv}=k, w=k.w-0.16;
    k.rbox(w,1.1,0.08,0.025,k.trim(),0,1.1,0.075);
    const tex=m.tex(`schedule:${k.env.c1}:${k.env.c2}`,()=>{
      const [c,g]=canvas(768,448); g.fillStyle='#f2f0e8';g.fillRect(0,0,768,448);
      g.fillStyle=k.env.c1;g.fillRect(0,0,768,85);g.fillStyle='#fff';g.font='700 36px Arial';g.fillText('ПЛАН КОМАНДЫ',30,56);
      const lines=[['09:00','РАЗМИНКА'],['11:30','ЛЁД / ТАКТИКА'],['14:00','ВОССТАНОВЛЕНИЕ'],['18:00','КОМАНДНЫЙ СБОР']];
      lines.forEach(([time,name],i)=>{const y=125+i*71;g.fillStyle='#203c54';g.font='700 27px Arial';g.fillText(time,30,y+14);g.font='600 26px Arial';g.fillText(name,170,y+14);g.strokeStyle='#c9d3d8';g.beginPath();g.moveTo(25,y+36);g.lineTo(740,y+36);g.stroke();});
      return c;
    });
    k.plane(w-0.08,1.02,m.pic('schedule',tex,0.7),0,1.65,0.121);
    k.box(w-0.1,0.025,0.12,m.steel(),0,1.08,0.15);
    for(const x of [-0.55,-0.35]) k.rod(0.012,0.19,m.paint(x===-0.55?'#cd394f':'#294daa'),x,1.12,0.19,'x',8);
    if(lv>=2) for(const x of [-w/2+0.04,w/2-0.04]) k.cyl(0.02,0.02,0.012,m.chrome(),x,2.12,0.13,8).rotation.x=Math.PI/2;
    if(lv>=3) k.box(w-0.08,0.012,0.022,k.edge(),0,2.205,0.12);
  },
};
Object.assign(DEFAULT_SIZES, {
  l9_towel_station:{w:1,d:1,place:'floor'},l9_service_bench:{w:2,d:1,place:'floor'},
  l9_bag_rack:{w:2,d:1,place:'floor'},l9_recovery_chair:{w:1,d:2,place:'floor'},
  l9_trophy_case:{w:2,d:1,place:'floor'},l9_schedule_board:{w:2,d:1,place:'wall'},
});
registerItemModel({test:id=>id in MODELS,draw:(k,id)=>MODELS[id](k)});
export const ITEMS9 = Object.keys(MODELS);
