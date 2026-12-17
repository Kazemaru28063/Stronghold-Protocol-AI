// Sparse paired preference head. The simulation process is never invoked here.
export function ratings(out,coef,t){
 const {cols,w,ctx,scale,guard}=coef;
 const rows=out.starts.map(x=>cols.map(k=>x.features[k]));
 const center=cols.map((_,j)=>rows.reduce((a,z)=>a+z[j],0)/rows.length);
 const raw=rows.map(r=>{
  let x=r.map((v,j)=>Math.min(3.2,Math.max(-3.2,(v-center[j])/scale[j])));
  if(ctx)x=[...x,...x.map(y=>y*(2*Math.min(1,out.price/30)-1)),...x.map(y=>y*(t-8)/6)];
  return w.map(v=>v.reduce((a,k,j)=>a+k*x[j],0));
 });
 return raw.map(z=>{
  const diff=z.map((v,i)=>v-raw[0][i]);
  const mean=diff.reduce((a,b)=>a+b,0)/diff.length;
  const spread=Math.sqrt(diff.reduce((a,b)=>a+(b-mean)**2,0)/diff.length);
  return mean-guard*spread;
 });
}
export function choose(out,coef,t){
 if(!coef)return 0;
 const v=ratings(out,coef,t),top=v.indexOf(Math.max(...v));
 if(v.some(x=>!Number.isFinite(x)))throw Error('preference score invalid');
 return v[top]>coef.margin?top:0;
}
