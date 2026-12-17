import {fs,path,assert,plugins,rel,stage,load} from './test-utils.mjs';
import {createHash} from 'node:crypto';
const cfg=JSON.parse(fs.readFileSync(path.join(plugins,'config.json')));
const m=JSON.parse(fs.readFileSync(path.join(rel,'manifest.json')));
for(const [name,h] of Object.entries(m.sha256))
 assert.equal(createHash('sha256').update(fs.readFileSync(path.join(rel,name))).digest('hex'),h,name);
const {start}=await load('plugin/bootstrap.mjs');
process.env.PORT='0';
process.env.HOST='127.0.0.1';
const srv=await start(stage,plugins,{...cfg,...m.features});
try{
 assert.equal(srv.host,'127.0.0.1');
 const recording=m.features.recorder===true;
 assert.equal(fs.existsSync(path.join(stage,'server/humanBattleRecorder.js')),recording);
 assert.equal(Boolean(srv.humanBattleRecorder),recording);
 console.log('PASS human recording',recording?'opt-in':'disabled');
 const get=async route=>{const response=await fetch(srv.url+route);assert(response.ok,route+' '+response.status);return response.text()};
 assert.match(await get('/'),/html/i);
 await get('/healthz');
 const ui=await get('/js/ui/ai-plugin.js');
 for(const s of ['叠层','战斗','g.aiReposition','g.aiCancel','max="6"'])assert(ui.includes(s),s);
 assert((await get('/js/screens/room.js')).includes('aiPlugin'));
 assert.equal(typeof srv.lobby.MatchClass.prototype.aiEnqueue,'function');
 console.log('PASS HTTP + Lobby + HUD',m.release,m.linkedAssets,'files',Object.keys(m.sha256).length);
}finally{await srv.close()}

