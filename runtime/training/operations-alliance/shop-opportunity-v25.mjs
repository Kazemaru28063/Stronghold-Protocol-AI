// Expected top affordable draws, not the sum of every independent wish list.
// The distribution is public pool weights only; no future shop is inspected.
export function expectedBestDraws(rows,draws,take=1){
 const total=rows.reduce((n,r)=>n+r.weight,0);if(!total||!draws)return 0;
 const values=[...new Set(rows.map(r=>Math.max(0,r.value)))].sort((a,b)=>a-b);
 let previous=0,out=0;
 for(const value of values){const p=rows.filter(r=>r.value>=value).reduce((n,r)=>n+r.weight,0)/total,none=(1-p)**draws;
  const first=1-none,second=draws>1?Math.max(0,first-draws*p*(1-p)**(draws-1)):0;
  out+=(value-previous)*(first+(take>=2?second:0));previous=value;
 }return out;
}
