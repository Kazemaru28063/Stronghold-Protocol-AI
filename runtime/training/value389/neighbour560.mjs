// Expand just one public neighbour which would need two single-seat moves.
// Keep the complete line-up and its real thresholds as independent candidates.
export function complementaryLine(goal,preferred,required=[],indomDone=false){
 const contract=goal.k1TierCommitments;
 if(goal.route!=='kazimierz'||!contract)return;
 const held=contract.members,byId=i=>held[i]??[],name=i=>byId(i)[0],bonds=i=>byId(i)[1]??[],gold=i=>byId(i)[2];
 const reserve=Object.keys(held).map(Number).sort((a,b)=>Number(gold(b))-Number(gold(a))||a-b);
 const cap=preferred.length;
 const present=preferred.map(name),locked=new Set(required);
 const count=(ids,b)=>new Set(ids.filter(i=>bonds(i).includes(b)).map(name)).size;
 if(!present.includes('瑕光')||!present.includes('砾')||
  count(preferred,'raidShip')<2||count(preferred,'indomShip')<2||count(preferred,'kazimierzShip')<3)return;
 const chosen=[];
 const keep=id=>{if(id!=null&&!chosen.includes(id))chosen.push(id)};
 const best=n=>reserve.find(i=>name(i)===n&&!chosen.includes(i));
 for(const id of preferred)if(locked.has(id))keep(id);
 for(const n of ['砾','瑕光'])if(!chosen.some(i=>name(i)===n))keep(best(n));
 for(const id of preferred)if(bonds(id).some(b=>['indomShip','raidShip'].includes(b)&&
    count(chosen,b)<2&&count([...chosen,id],b)>count(chosen,b)))keep(id);
 if(['焰尾','铃兰'].every(n=>reserve.some(i=>name(i)===n)))for(const n of ['焰尾','铃兰'])if(!chosen.some(i=>name(i)===n))keep(best(n));
 if(count(chosen,'kazimierzShip')<3)keep(best('远牙'));
 if(count(chosen,'kazimierzShip')<3)keep(preferred.find(i=>bonds(i).includes('kazimierzShip')&&!chosen.map(name).includes(name(i))));
 if(count(chosen,'kazimierzShip')<3||chosen.length>cap)return;
 if(chosen.length<cap&&chosen.filter(i=>name(i)==='砾').length===1&&!indomDone)keep(best('砾'));
 for(const n of ['远牙','瑕光','玛恩纳'])if(chosen.length<cap&&!chosen.map(name).includes(n))keep(best(n));
 for(const id of preferred)if(chosen.length<cap)keep(id);
 // Keep the sequence for any unchanged member. The placement generator
 // can then reuse an occupied tile for the new member where that is legal.
 const add=chosen.filter(id=>!preferred.includes(id));
 if(add.length<=1||count(chosen,'raidShip')<2||count(chosen,'indomShip')<2)return;
 return preferred.map(id=>chosen.includes(id)?id:add.shift());
}
