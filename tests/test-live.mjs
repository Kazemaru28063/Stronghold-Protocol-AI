import fs from 'node:fs';import path from 'node:path';import {pathToFileURL,fileURLToPath} from 'node:url';import assert from 'node:assert/strict';
if(!process.env.AI_TEST_GAME)throw Error('请将 AI_TEST_GAME 设为已安装插件的测试游戏目录');
const plugins=path.resolve(process.env.AI_TEST_GAME,'ai-v1');
const rel=path.join(plugins,'releases',JSON.parse(fs.readFileSync(path.join(plugins,'current.json'))).release);
const load=f=>import(pathToFileURL(path.join(rel,f)));
const stage=path.join(rel,'Stronghold-Protocol-v0.2.4/Stronghold-Protocol');
const [{Match},{loadData},{validateC2S},{createPluginMatch},{scenario}]=await Promise.all([import(pathToFileURL(path.join(stage,'server/match/Match.js'))),import(pathToFileURL(path.join(stage,'server/data.js'))),import(pathToFileURL(path.join(stage,'shared/protocol.js'))),load('plugin/host.mjs'),load('plugin/snapshot.mjs')]);
const Plugin=createPluginMatch(Match,plugins,{validateC2S});
const data=loadData(path.join(stage,'data')),messages=[];
const m=new Plugin({roomCode:'TEST',mode:'coop',modeId:'mode_multi_abyss',seed:99191,seats:[{seat:0,playerId:'human',isBot:false,connected:true},{seat:1,playerId:'bot',isBot:true,connected:true,aiPlugin:{route:'emperor'}}],data,send:(id,x)=>{messages.push({id,...x});return true;},broadcast:()=>{},log:{info(){},warn:console.log,error:console.error,debug(){}},onEnd:()=>{},clientCombat:false,botRehearsal:0});
m.phase='PREP';m.round=1;m.deadline=0;const p=m.players.get('human'),bot=m.players.get('bot');p.lp=bot.lp=30;p.funds=bot.funds=5;
const {buildNormalWave}=await import(pathToFileURL(path.join(stage,'server/match/waves.js')));const {createRng}=await import(pathToFileURL(path.join(stage,'server/sim/rng.js')));m.wave=buildNormalWave(m.gd,createRng(871),m.factions,m.round);
const record=Object.values(data.chess).find(x=>x.name==='古米'&&!x.isGolden&&x.visible);const piece=p.newPiece('chess',record.chessId);p.hand[0]=piece;
const cells=[...p.deployMap().keys()];let placed=false;for(const key of cells){const[row,col]=key.split(',').map(Number);if(p.move(piece.uid,{area:'board',row,col},'RIGHT').ok){placed=true;break;}}assert(placed);
assert.equal(m.handle('human',{t:'g.aiReposition',budgetMs:2000}).ok,true);assert(m.handle('human',{t:'g.aiReposition',budgetMs:2000}).error);assert.equal(m.handle('human',{t:'g.aiCancel'}).ok,true);assert.equal(m.aiTasks.size,0);
m.deadline=Date.now()+4000;assert(m.handle('human',{t:'g.aiReposition',budgetMs:2000}).error);m.deadline=0;
const s=scenario(m,p,[piece.uid]);assert(s.wave);assert(!JSON.stringify(s).includes('rngShop'));assert(Object.keys(bot.loadout).length>5);assert.equal(Object.keys(bot.diy).length,2);
console.log('Protocol, fixed bot settings, duplicate/cancel/deadline guards PASS');
const waitTask=async(id,limit=120000)=>{const start=Date.now();while(m.aiTasks.has(id)&&Date.now()-start<limit)await new Promise(r=>setTimeout(r,100));assert(!m.aiTasks.has(id),'task timed out');};
assert.equal(m.handle('human',{t:'g.aiReposition',budgetMs:10000}).ok,true);await waitTask('human');
console.log('Human statuses',messages.filter(x=>x.t==='m.aiStatus').map(x=>x.state));assert.equal([...p.board.values()].filter(x=>x.kind==='chess').map(x=>x.uid).join(),String(piece.uid));
const final=messages.filter(x=>x.t==='m.aiStatus').at(-1);assert.equal(final.state,'已重布');
// Native start-of-round hooks and real stock, no offline economy state edits.
bot.aiPlugin={route:'kazimierz',branch:'emperor',bandId:'band_emperor'};bot.bandId='band_emperor';bot.startRound(1);m.scheduleBotPrep(bot,0);await waitTask('bot');
console.log('Bot end',{funds:bot.funds,board:bot.board.size,ready:bot.ready});assert.equal(JSON.parse(fs.readFileSync(path.join(plugins,'logs/events.jsonl'),'utf8').trim().split('\n').at(-1)).state,'已重布');assert(bot.ready);assert(bot.board.size>0);
// Real populated R10 field, self-select summoner, full hand: fixed roster and owned summons only.
const {planLayout}=await import(pathToFileURL(path.join(stage,'server/match/bot.js')));
p.board.clear();p.hand.fill(null);p.temp=[];p.setDiy(bot.diy);p.ready=false;m.round=10;p.lp=30;
const names=['赤刃明霄陈','夕','小满','琳琅诗怀雅','余','录武官','星熊','塞雷娅'];
const units=names.map((name,i)=>{const c=[...Object.values(data.chess),...p._diyRecords.values()].find(x=>x.name===name&&!x.isGolden&&(x.visible||x.isDiy));assert(c,name);const u=p.newPiece('chess',c.chessId);p.hand[i]=u;return u;});
const layout=planLayout(m,p,units);for(const u of units){const[row,col]=layout.get(u.uid).split(',').map(Number);assert(p.move(u.uid,{area:'board',row,col},layout.dirs.get(u.uid)||'RIGHT').ok);}
while(p.hand.some(x=>!x)){p.hand[p.hand.findIndex(x=>!x)]=p.newPiece('chess',record.chessId);}
p.recompute();const ids=units.map(x=>x.uid).sort((a,b)=>a-b),cash=p.funds;
m.wave=buildNormalWave(m.gd,createRng(871),m.factions,m.round);
for(const budgetMs of [2000,10000]){assert(m.handle('human',{t:'g.aiReposition',budgetMs,bias:budgetMs===2000?0:6}).ok);await waitTask('human');const end=messages.filter(x=>x.t==='m.aiStatus').at(-1);console.log('Full board',budgetMs,end.state);assert.equal(end.state,'已重布');assert.deepEqual([...p.board.values()].filter(x=>x.kind==='chess').map(x=>x.uid).sort((a,b)=>a-b),ids);assert.equal(p.funds,cash);}
// Manual movement must invalidate a running result, not be overwritten later.
assert(m.handle('human',{t:'g.aiReposition',budgetMs:10000}).ok);const loc=p.find(units[0].uid),[row,col]=loc.key.split(',').map(Number);m.handle('human',{t:'g.move',uid:units[0].uid,to:{area:'board',row,col},dir:'LEFT'});assert.equal(m.aiTasks.size,0);
m.dispose();console.log('LIVE SMOKE PASS');process.exit(0);

