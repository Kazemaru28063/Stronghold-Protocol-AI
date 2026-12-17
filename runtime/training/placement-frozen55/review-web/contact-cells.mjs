// Exact rounded-cell crossings. Splitting at half-integer coordinates preserves
// the real movement segment while adding neither corner-only nor guessed tiles.
export function continuousRouteCells(points){
 const cells=[],lengths=[];let total=0;
 const add=(p,length)=>{const key=p.map(Math.round).join(',');if(cells.at(-1)===key)lengths[lengths.length-1]+=length;else{cells.push(key);lengths.push(length);}};
 if(!points?.length)return {tiles:cells,lengths,total};
 for(let i=1;i<points.length;i++){
  const a=points[i-1],z=points[i],d=[z[0]-a[0],z[1]-a[1]],len=Math.hypot(...d),cuts=[0,1];
  for(let axis=0;axis<2;axis++)if(d[axis])for(let v=Math.ceil(Math.min(a[axis],z[axis])-.5)+.5;v<Math.max(a[axis],z[axis]);v++){
   const t=(v-a[axis])/d[axis];if(t>0&&t<1)cuts.push(t);
  }
  cuts.sort((a,b)=>a-b);for(let j=1;j<cuts.length;j++)if(cuts[j]-cuts[j-1]>1e-10){const t=(cuts[j]+cuts[j-1])/2,l=len*(cuts[j]-cuts[j-1]);add(a.map((x,k)=>x+d[k]*t),l);total+=l;}
 }
 if(!cells.length)add(points[0],0);
 return {tiles:cells,lengths,total};
}
