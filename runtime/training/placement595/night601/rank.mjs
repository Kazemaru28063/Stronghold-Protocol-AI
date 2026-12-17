// The model sees only descriptors of completed, legal boards. Never raw IDs, archived fights,
// seeds or a flag denoting whether the solution came from a rule or a neural head.
export function score(fit,rows){
 const {columns,focus,center,spread}=fit.norm;
 const clamp=x=>Math.min(4,Math.max(-4,x));
 const means=focus.map(k=>rows.reduce((s,y)=>s+y.f[k],0)/rows.length);
 const mul=(m,b,x)=>m.map((v,i)=>v.reduce((a,w,j)=>a+w*x[j],b[i]));
 return rows.map(r=>{
  const a=columns.map((k,i)=>clamp((r.f[k]-center[i])/fit.norm.scale[i]));
  const x=[...a,...focus.map((k,i)=>clamp((r.f[k]-means[i])/spread[i]))];
  if(!x.every(Number.isFinite))throw Error('bad features '+columns.filter(k=>!Number.isFinite(r.f[k])));
  const y=fit.models.map(m=>{
   const z=mul(m['lin.weight'],m['lin.bias'],x);
   if(m['high.0.weight']){
    const deep=mul(m['high.3.weight'],m['high.3.bias'],mul(m['high.0.weight'],m['high.0.bias'],x).map(Math.tanh));
    for(let i=0;i<z.length;i++)z[i]+=deep[i]
   }
   return z;
  });
  const z=y[0].map((_,i)=>y.reduce((s,l)=>s+l[i],0)/y.length);
  const sd=Math.sqrt(y.reduce((s,l)=>s+(l[0]-z[0])**2,0)/y.length);
  return {...r,score:z[0]-.14*sd,aux:z.slice(1),std:sd,raw:z[0]}
 })
}
export function best(arr,fn){return arr.reduce((a,b)=>fn(a)>=fn(b)?a:b)}
export function coldOrder(a,fit,mode='net'){
 const base=a[0],boss=fit.boss,point=x=>x.score-(x===base?0:fit.margin);
 const back=x=>x.mtr.balanced,baseScore=back(base);
 const stable=x=>point(x)+.19*Math.max(-2,Math.min(2,back(x)-baseScore));
 const caution=x=>x===base||(
  boss?(x.f.coreAlive>=base.f.coreAlive&&x.f.focus+.55>=base.f.focus&&(x.f.minion+.9>=base.f.minion||x.f.activeDps+.88>=base.f.activeDps)):
  (x.f.exitRate<=base.f.exitRate+.12&&x.f.unblocked<=base.f.unblocked+.24&&x.f.prod+.6>=base.f.prod&&
  (x.f.safety+.75>=base.f.safety||x.mtr.response-base.mtr.response>12)));
 const top=best(a,point),con=best(a.filter(caution),stable),mp=best(a,back),v=best(a.filter(caution),back);
 return {first:({net:top,balanced:mp,stable:con,script:v,base})[mode]||base,top,con,mp,v,base}
}
