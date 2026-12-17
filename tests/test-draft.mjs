import {assert, stage, path, pathToFileURL, loadData, Match, load} from './test-utils.mjs';
const {VirtualScheduler}=await import(pathToFileURL(path.join(stage,'server/match/scheduler.js')));
const {fixedSelfSelect,withSelfSelect}=await load('training/operations-alliance/selfselect-catalog-v83.mjs');
const {loadCatalog}=await load('training/operations-cover/catalog.mjs');
const {chooseSoloRoute,soloRoutes}=await load('training/operations-alliance/solo-route620.mjs');
const {choosePluginBand,actorOptions}=await load('plugin/draft.mjs');
const {pluginDraftOrder}=await load('plugin/team-draft.mjs');
const {validConfig}=await load('plugin/config.mjs');
const data=loadData(path.join(stage,'data'));
const catalog=withSelfSelect(loadCatalog(),data);
const seats=[null,'auto','emperor','chiave'].map((route,seat)=>({
  seat,playerId:['human','auto','first','last'][seat],connected:true,
  isBot:!!route,aiPlugin:route?{route}:null,diy:route?fixedSelfSelect:null
}));
function make(seed){
  const scheduler=new VirtualScheduler();
  return new Match({roomCode:'DRAFT',mode:'coop',modeId:'mode_multi_abyss',seed,scheduler,seats,data,
    send:()=>true,broadcast:()=>{},log:{info(){},warn(){},error:console.error,debug(){}},onEnd:()=>{}});
}
function draw(m,id,route){
  const p=m.players.get(id);
  p.aiPlugin={route};
  const choice=choosePluginBand(m,p);
  assert(validConfig(choice.config));
  assert.equal(choice.config.bandId,choice.band);
  assert.equal(choice.config.requestedRoute,route);
  assert(!('k' in choice.config));
  assert(!choice.native);
  return choice;
}
function reset(m,names=[],disabled=[],factions=[]){
  m.draft={picks:{}};
  m.disabledBonds=disabled;
  m.bannedChess=names.map(n=>{
    const id=m.gd.visibleChess.find(id=>m.gd.chess(id).name===n);
    assert(id,n);
    return id;
  });
  m.factions=factions;
  for(const p of m.players.values())p.initDiyStock(new Set([...disabled,...m.gd.modeInactiveBonds]));
}
function dispose(m){m.dispose();m.sched.dispose();}

const m=make(1987);
try{
  reset(m);
  const original=['auto','last','human','first'];
  assert.deepEqual(pluginDraftOrder(m,original),['human','last','first','auto']);
  m.aiHumanPassed=new Set(['human']);
  assert.deepEqual(pluginDraftOrder(m,original),['last','first','auto','human']);
  assert(!validConfig({route:'sargon',k:1}));
  assert(!validConfig({route:'__proto__'}));
  // The first fixed choice is blocked. Its automatic pick must leave
  // Chiave available for the following fixed seat.
  reset(m,['玛恩纳']);
  const auto=draw(m,'first','emperor');
  assert.equal(auto.config.branch,'jessica');
  m.draft.picks.first=auto.band;
  assert.equal(draw(m,'last','chiave').band,'band_chiave');
  m.draft.picks.last='band_chiave';
  assert.equal(draw(m,'auto','auto').band,'band_pith');
  reset(m);
  m.draft.picks.human='band_jesica';
  m.draft.picks.last='band_chiave';
  assert.equal(draw(m,'first','jessica').band,'band_pith');
  m.players.get('last').aiPlugin={route:'auto'};
  for(const [branch,[,route,band]] of Object.entries(soloRoutes)){
    reset(m);
    const choice=draw(m,'first',branch);
    assert.equal(choice.band,band);
    assert.equal(choice.config.branch,branch);
    assert.equal(choice.config.route,route);
    assert.equal(actorOptions(choice.config).tuning.inventoryBaseline,true);
  }
  reset(m,[],[],['FLY']);
  assert.equal(draw(m,'first','emperor').config.branch,'emperor');
  reset(m,[],['yanShip']);
  assert.equal(draw(m,'first','duyaoye').config.branch,'chiave');
  const blocked=['玛恩纳','拉普兰德','歌蕾蒂娅','夕'];
  reset(m,blocked);
  m.draft.picks.human='band_amedic';
  const cover=draw(m,'first','auto');
  assert(cover.config.cover && !cover.emergency);
  assert.equal(cover.band,'band_ioleta');
  assert.equal(actorOptions(cover.config).tempoK,0);
  reset(m,[...blocked,'古米','角峰','折桠']);
  assert(draw(m,'first','auto').config.emergency);
  m.gd.bandIds=()=>[];
  const impossible=draw(m,'first','auto');
  assert(impossible.config.emergency && impossible.band===null);
}finally{dispose(m);}

// Cross-check the automatic branch against the original solo selector for
// unmodified native openings. None of these checks changes the setup.
for(let seed=1;seed<=32;seed++){
  const game=make(seed);
  try{
    game.players.get('first').aiPlugin=game.players.get('last').aiPlugin={route:'auto'};
    const expected=chooseSoloRoute(game.publicView(),catalog);
    const revision=game.setupRevision;
    const actual=draw(game,'auto','auto');
    assert.equal(actual.config.cover?null:actual.config.branch,expected.pick?.branch??null,'seed '+seed);
    assert.equal(game.setupRevision,revision);
  }finally{dispose(game);}
}
console.log('PASS: 5 fixed branches, team draft, bans, mixed and emergency, 32 native setups');
