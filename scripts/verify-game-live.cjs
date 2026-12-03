// Read-only deployment probe. Uses a synthetic, out-of-range Telegram identity;
// GET /api/me must return 404, proving authentication without creating a player.
const {createHmac}=require('node:crypto');
async function main() {
  const base='https://asa-club.up.railway.app';
  const config=await (await fetch(base+'/api/club/game-status')).json();
  if(!config.available)throw Error('Game connection is not ready');
  if(!process.env.TELEGRAM_BOT_TOKEN)throw Error('Club token is not configured');
  const params=new URLSearchParams({auth_date:String(Math.floor(Date.now()/1000)),user:JSON.stringify({id:9007199254740990,first_name:'Integration probe'})});
  const check=[...params].sort(([a],[b])=>a.localeCompare(b)).map(([k,v])=>k+'='+v).join('\n');
  params.set('hash',createHmac('sha256',createHmac('sha256','WebAppData').update(process.env.TELEGRAM_BOT_TOKEN).digest()).update(check).digest('hex'));
  const unsigned=await fetch(base+'/api/me');
  if(unsigned.status!==401)throw Error('Unsigned login did not fail closed');
  const verified=await fetch(base+'/api/me',{headers:{'X-Init-Data':params.toString()}});
  if(verified.status!==404)throw Error('Expected absent synthetic profile, got '+verified.status);
  const detail=await verified.json();
  if(detail.detail!=='User not found')throw Error('Unexpected profile response');
  const page=await fetch(base+'/game/play');
  if(page.status!==200 || !(await page.text()).includes('/game/assets/'))throw Error('Game build missing');
  console.log('PASS: live Game assets, rejected unsigned request, accepted signed Club identity; no player created.');
}
main().catch(error=>{console.error(error.message);process.exitCode=1});
