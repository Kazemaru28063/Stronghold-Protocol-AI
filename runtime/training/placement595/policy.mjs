import {mean,rank,low,stat,measure}from './common.mjs';
import {signature}from '../placement/environment.mjs';
// No equality tie-break against an incumbent. Avoid dismissing an equally
// good alternate layout solely because the exact grid differs.
export function closeEnough(m,rows,ref,margin=.1){
 const a=stat(m,rows),b=stat(m,ref);
 if(a.win!==b.win)return a.win>b.win;
 if(m.boss){
  if(!a.win)return a.damage>=b.damage-Math.max(.005,margin*Math.abs(b.damage));
  return a.hp>=b.hp-Math.max(1,margin*Math.max(1,b.hp))&&a.dps>=b.dps*(1-margin);
 }
 if(!a.win)return a.loss<=b.loss+.25;
 return a.net>=b.net-Math.max(1,Math.abs(b.net)*margin)&&a.hp>=b.hp-1;
}
export function prefer(m,ref,alt){
 const x=stat(m,ref),y=stat(m,alt);
 if(x.win!==y.win)return y.win>x.win;
 if(!m.boss)return rank(m,[ref,alt])===1;
 if(!x.win)return y.damage>x.damage+.005;
 if(x.hp!==y.hp)return y.hp>x.hp;
 return y.dps>x.dps*1.05;
}
export function check(m,ref,alt){
 const x=stat(m,ref),y=stat(m,alt);
 if(y.win<x.win)return false;
 if(y.win>x.win)return true;
 if(!prefer(m,ref,alt))return false;
 return [0,1].every(parity=>{
  const a=ref.filter((_,i)=>i%2===parity),b=alt.filter((_,i)=>i%2===parity);
  return !prefer(m,b,a)&&closeEnough(m,b,a,.05);
 });
}
export function publicRace(m,nodes,{screens=2,tests=6,tag='public',top=2,stop=()=>false}={}){
 const inc=nodes[0],seen=new Set(),keep=[],trace=[];
 let calls=0;
 for(const node of nodes){
  const key=signature(node.d);if(seen.has(key))continue;seen.add(key);
  const draws=[];
  for(let i=0;i<screens&&!stop();i++){draws.push(measure(m,node.d,tag+'-screen',i));calls++;}
  if(draws.length<screens)break;
  keep.push({node,draws});
 }
 const screened=keep.length,select=[];
 while(keep.length&&select.length<top){
  const chosen=keep.splice(rank(m,keep.map(q=>q.draws)),1)[0];
  if(chosen.node!==inc)select.push(chosen.node);
 }
 let best=inc,ref=[];
 if(select.length){
  for(let i=0;i<tests&&!stop();i++){ref.push(measure(m,inc.d,tag+'-check',i));calls++;}
  if(ref.length===tests)for(const q of select){
   const alt=[];
   for(let i=0;i<tests&&!stop();i++){alt.push(measure(m,q.d,tag+'-check',i));calls++;}
   if(alt.length!==tests)break;
   const accepted=check(m,ref,alt);
   trace.push({name:q.source,vs:best.source,ref,alt,accepted});
   if(accepted){best=q;ref=alt;}
  }
 }
 return {best,trace,calls,screened};
}
