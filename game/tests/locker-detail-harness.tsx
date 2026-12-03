import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import LockerScene from '../src/components/locker/LockerScene';
import type { KitDesign, KitContext } from '../src/components/locker/kitTemplates';
import { DEFAULT_SIZES } from '../src/components/locker/lockerItems';
import type { LockerPlaced } from '../src/components/locker/lockerTypes';
const piece = {template:'classic',primary:'navy',secondary:'white',accent:'red',finish:'standard' as const};
const kit: KitDesign = {jersey:{...piece,logo:'chest'},pants:piece,socks:piece,helmet:piece,gloves:piece,skates:piece,stick:piece,number:17,number_font:'block',captain:'C',name_on_back:true};
const ctx: KitContext = {name:'СОКОЛОВ',hex:{navy:'#193d68',white:'#f1f4f8',red:'#dc3848'},club:{name:'Северные волки',emblem:'wolf',crest:'shield',color1_hex:'#193d68',color2_hex:'#f1f4f8'}};
const start: LockerPlaced[] = [['lockers_oak',0,0],['lockers_pro',3,0],['l7_skate_dryer',6,0],['l7_snack_table',9,0],['comfort_sofa',0,4],['l7_tactics_table',4,4],['l7_logo_rug',4,3],['lk_plant',10,6]].map(([item_id,cx,cz],i)=>({id:i+1,item_id:String(item_id),cx:Number(cx),cz:Number(cz),rot:0,wall:null,place:'floor',color:'',level:2}));
function App(){
 const [cmd,setCmd]=useState<{id:number;rotate?:1;zoom?:1|-1}>({id:0});
 const [placed,setPlaced]=useState(start);
 const [selected,setSelected]=useState<number|null>(null);
 const additions=['l9_towel_station','l9_service_bench','l9_bag_rack','l9_recovery_chair','l9_trophy_case','l9_schedule_board'];
 const sizes={...DEFAULT_SIZES,l7_skate_dryer:{w:2,d:1,place:'floor' as const},l7_snack_table:{w:2,d:1,place:'floor' as const},l7_tactics_table:{w:2,d:2,place:'floor' as const},l7_logo_rug:{w:4,d:3,place:'floor' as const,flat:true}};
 return <><div style={{position:'relative',width:'100%',height:'calc(100dvh - 58px)'}}><LockerScene room={{kind:'classic',w:12,d:8,wallColor:'',floorItem:''}} placed={placed} sizes={sizes} kit={kit} ctx={ctx} playerName="СОКОЛОВ" playerNumber={17} camCmd={cmd} build={{ghost:null,selectedId:selected}} onItem={setSelected}/></div>
 <div style={{display:'flex',gap:8,height:50,color:'white'}}><button onClick={()=>setCmd({id:cmd.id+1,rotate:1})}>Повернуть</button><button onClick={()=>setCmd({id:cmd.id+1,zoom:1})}>Ближе</button><button onClick={()=>setPlaced(additions.map((item_id,i)=>({id:i+20,item_id,cx:i===5?4:1+(i%3)*4,cz:i===5?0:1+Math.floor(i/3)*4,place:i===5?'wall':'floor',wall:i===5?'back':null,rot:0,level:3,color:''})))}>Новые предметы</button><output>{selected}</output></div></>;
}
createRoot(document.getElementById('root')!).render(<App/>);
