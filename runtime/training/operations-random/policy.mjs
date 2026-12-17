// A deliberately unstrategic baseline. This RNG is private to the actor and is
// never seeded from (or given access to) the environment's random stream.
import {assets} from '../operations-cover/identity.mjs';
import {checkAction} from '../operations-cover/native-actions.mjs';
export const POLICY_VERSION='random-legal-1';
export function randomSource(seed=814711){let x=seed>>>0;return()=>{x+=0x6D2B79F5;let t=x;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return((t^t>>>14)>>>0)/4294967296;};}
export function shuffle(xs,rng){const a=[...xs];for(let i=a.length-1;i>0;i--){const j=Math.floor(rng()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;}
export const actionKey=a=>JSON.stringify(a);
export function randomDecision(o,c,rng,{blocked=new Set(),frozenOnce=false,allowStop=true}={}){
 const all=assets(o),chess=all.filter(x=>x.kind==='chess'),loose=all.filter(x=>x.kind==='item'),groups=[];
 const legal=as=>as.filter(a=>!blocked.has(actionKey(a))&&checkAction(o,a,c).plausible);
 const group=(reason,weight,as)=>{const actions=legal(as);if(actions.length)groups.push({reason,weight,actions});};
 if(o.public.phase==='BAND_DRAFT')group('随机选择当前可选策略',1,Object.keys(c.bands).map(bandId=>({t:'g.band',bandId})));
 else if(o.public.phase==='SP_DRAFT')group('随机选择已经揭示的机变',1,(o.public.sp?.cards||[]).map((_,idx)=>({t:'g.choice',idx})));
 else if(o.public.phase==='PREP'){
  if(o.own.personalChoice)group('随机完成已揭示个人选择',1,o.own.personalChoice.cards.map((_,idx)=>({t:'g.choice',idx,choiceId:o.own.personalChoice.id})));
  if(!groups.length){
   // Equipment use is mandatory before another economy action, not a combat
   // quality judgement. Replacement is the native way to destroy worn gear.
   const equips=loose.filter(x=>c.items[x.id]?.itemType==='EQUIP').flatMap(it=>chess.map(target=>({t:'g.equip',itemUid:it.uid,targetUid:target.uid,...((target.items||[]).length>=2?{replaceUid:target.items[Math.floor(rng()*target.items.length)].uid}:{})})));
   group('已有装备立即随机交给可用干员',1,equips);
   if(!groups.length){
    const full=o.own.hand.every(Boolean),boardFull=o.own.deployCount>=o.own.deployCap;
    if(full){
     group(boardFull?'场上及备战席已满，随机出售干员腾位':'备战席满且无法继续上场，随机出售干员腾位',3,chess.map(p=>({t:'g.sell',uid:p.uid})));
     group('满手时合法销毁未穿戴物品；装备不出售',1,loose.map(p=>({t:'g.destroy',uid:p.uid})));
    }else{
     group('随机购买当前可负担商品，不区分阵营或强度',6,(o.own.shop.slots||[]).map((_,slot)=>({t:'g.buy',slot})));
     group('随机领取已揭示奖励',6,(o.own.shop.rewardOffer?.slots||[]).map((_,idx)=>({t:'g.reward',idx})));
     group('随机升本，无固定回合节奏',1.5,[{t:'g.levelUp'}]);
     group('随机使用免费或付费刷新',2,[{t:'g.refresh'}]);
     if(!frozenOnce&&o.own.shop.slots.some(s=>s&&!s.sold))group('随机冻结本轮商店',.25,[{t:'g.freeze'}]);
     // The formal cover port currently audits only Dusk's scroll. Other arts
     // remain held (or are destroyed for capacity); never pretend to use them.
     group('随机使用正式接口已支持的夕画卷',1,loose.filter(p=>c.items[p.id]?.id==='chess_item_6_02_m').flatMap(p=>o.own.board.filter(t=>t.kind==='chess').map(t=>({t:'g.art',itemUid:p.uid,row:t.row,col:t.col,dir:'RIGHT'}))));
     if(allowStop&&groups.length)groups.push({reason:'随机结束本轮运营',weight:.6,actions:[null]});
    }
   }
  }
 }
 if(!groups.length)return{action:null,reason:'没有当前可执行的运营动作',groups:[]};
 let v=rng()*groups.reduce((n,g)=>n+g.weight,0),g=groups.at(-1);for(const x of groups){v-=x.weight;if(v<0){g=x;break;}}
 return{action:g.actions[Math.floor(rng()*g.actions.length)],reason:g.reason,groups:groups.map(x=>({reason:x.reason,weight:x.weight,count:x.actions.length}))};
}
