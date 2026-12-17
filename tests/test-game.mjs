import {fs,path,assert,plugins,stage,loadData,Plugin,pathToFileURL} from './test-utils.mjs';
const {VirtualScheduler}=await import(pathToFileURL(path.join(stage,'server/match/scheduler.js')));
const scheduler=new VirtualScheduler(),data=loadData(path.join(stage,'data'));
const routes=process.argv.slice(2),solo=routes.length===1,seed=Number(process.env.TEST_SEED||871867);
const tags=[],errors=[];
const m=new Plugin({roomCode:'LIVE'+seed,mode:solo?'solo':'coop',modeId:solo?'mode_single_abyss':'mode_multi_abyss',
 seed,scheduler,data,seats:routes.map((route,seat)=>({playerId:'bot'+seat,seat,name:'bot'+seat,isBot:true,connected:true,aiPlugin:{route}})),
 broadcast:a=>{if(a.t==='m.toast')tags.push(a.text)},send:()=>true,onEnd:()=>{},
 log:{info(){},warn(){},debug(){},error(...a){errors.push(a.join(' '))}},clientCombat:false,botRehearsal:0,battleContent:'full'});
try{
 m.start();let step=0;
 while(!m.ended&&step++<30000){
  if(m.aiTasks.size){
   const t0=Date.now(),round=m.round;
   while(m.aiTasks.size&&Date.now()-t0<119000)await new Promise(r=>setTimeout(r,50));
   assert.equal(m.aiTasks.size,0,'timeout');
   const rows=fs.readFileSync(path.join(plugins,'logs/events.jsonl'),'utf8').trim().split('\n').map(x=>JSON.parse(x)).filter(r=>r.match===m.aiMatchId&&r.round===round);
   console.log('T'+round,m.order.map(p=>[p.aiPlugin.branch,p.lp,p.board.size,p.funds,p.ready]),rows.map(x=>[x.state,x.summary?.actions,x.summary?.contest,x.summary?.finalSpend]),Date.now()-t0);
   for(const r of rows)assert.equal(r.state,'已重布',r.error||r.state);
   assert(rows.length,'plugin did not play');
   if(+process.env.STOP_AT===round)break;
  }
  assert(scheduler.runNext()||m.ended,'no tasks');
  assert(!scheduler.errors.length&&!m.errorCount&&!m.simErrors,JSON.stringify([scheduler.errors,errors,m.errors]));
 }
 assert(step<30000);
 console.log('done',m.phase,m.round,tags.slice(0,4),errors);
 assert(m.round>=1);
}finally{m.dispose()}

