import {fs,path,assert,stage,Match,loadData,pathToFileURL,load} from './test-utils.mjs';

import {createHash} from 'node:crypto';
const data=loadData(path.join(stage,'data'));
const m=new Match({roomCode:'MECH',mode:'solo',modeId:'mode_single_abyss',seed:81391,data,
 seats:[{seat:0,playerId:'me',isBot:false,connected:true}],send:()=>true,broadcast:()=>{},onEnd:()=>{},
 log:{info(){},warn(){},debug(){},error:console.error},clientCombat:false,botRehearsal:0});
try{
 m.phase='PREP';m.round=10;
 const p=m.order[0];p.lp=22;
 const id='chess_char_6_11_a';
 p.acquireChess(id);
 const created=p.hand.find(x=>x?.kind==='item');
 assert(created,'获得时未发放转职球');
 assert.equal(created.generatedCopies,1);
 const pool=m.itemPool;
 assert.equal(pool.held(created.id),0);
 const key='chess_item_2_01_e_a';
 p.acquireItem(key,{fromPool:false});
 const real=p.acquireItem(key);
 assert(m.gd.isGolden(real.id));
 assert.equal(real.generatedCopies,1);
 assert.equal(pool.held(key),1);
 console.log('PASS 缪尔赛思产物不占库，生成与库存合金仍只占一份');
}finally{m.dispose()}
const manifest=JSON.parse(fs.readFileSync(path.join(process.env.AI_TEST_GAME,'MANIFEST.json')));
for(const k of ['server/sim/content/garrisons/battle.js','server/sim/damage.js'])
 assert.equal(createHash('sha256').update(fs.readFileSync(path.join(stage,k))).digest('hex'),manifest.files[k].sha256);
console.log('PASS 魔王与伤害结算文件保持原版');
const {select}=await load('training/value389/reteach454/admission.mjs');
const {factor,combinedDelta}=await load('plugin/preference.mjs');
assert.deepEqual(Array.from({length:7},(_,i)=>factor(i)),[0,1/3,2/3,1,4/3,5/3,2]);
for(let i=0;i<7;i++){
 const choose=(a,b)=>select([[a],[b]],9,10,'new',undefined,factor(i));
 assert.equal(choose([0,0],[10,900]),0);
 assert.equal(choose([0,0],[1,9]),0);
}
const witness=Array.from({length:7},(_,i)=>select([[[0,0]],[[1,15]]],9,10,'new',undefined,factor(i)));
assert.equal(witness[0],1);assert.equal(witness[6],0);
assert.deepEqual(combinedDelta({round:8,disabledBonds:[],layers:{indomShip:199}},{indomShip:240,arcaneShip:1,yanShip:1,kazimierzShip:1}),{indomShip:1.5,arcaneShip:1,yanShip:1,kazimierzShip:1});
console.log('PASS 七档、死亡优先、10分门槛、共享层数不重复，选择变化',witness);
