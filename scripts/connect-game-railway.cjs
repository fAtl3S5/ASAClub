// Run with `railway run` in the selected Game service. Never prints credentials.
const {spawnSync} = require('node:child_process');
const path = require('node:path');
const railway = path.join(process.env.APPDATA,'npm/node_modules/@railway/cli/bin/railway.exe');
const target=['--project','b7cccc26-3ff8-4c6c-919b-d59c11ba04ad','--environment','production','--service','asa-club'];
async function main() {
  if (!process.env.BOT_TOKEN) throw Error('Game token is not configured');
  if (process.env.DEV_MODE === 'true') throw Error('Game DEV_MODE must be disabled before Club can connect');
  const response = await fetch('https://api.telegram.org/bot'+process.env.BOT_TOKEN+'/getMe');
  const data = await response.json();
  if (!data.ok || !/^[a-zA-Z0-9_]+$/.test(data.result.username)) throw Error('Game bot verification failed');
  const entries = {
    GAME_UPSTREAM_BOT_TOKEN:process.env.BOT_TOKEN,
    GAME_UPSTREAM_URL:'https://mini-app-copy-test-bot.up.railway.app',
    GAME_BOT_USERNAME:data.result.username,
  };
  for (const [key,value] of Object.entries(entries)) {
    const result = spawnSync(railway,['variable','set',key,'--stdin','--skip-deploys',...target],{input:value,stdio:['pipe','pipe','pipe'],windowsHide:true});
    if(result.status !== 0) throw Error('Could not configure '+key);
    console.log('Configured '+key);
  }
  console.log('Game bot @'+data.result.username+'; membership enforcement: '+(process.env.MEMBERSHIP_ENFORCE==='true'?'enabled':'disabled'));
}
main().catch(error=>{ console.error(error.message); process.exitCode=1; });
