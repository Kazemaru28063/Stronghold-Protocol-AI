// Current contracts carry exactly one refresh directive. Older callers still
// supply an access plan directly, so retain their original permission fields.
export function permitsRefresh(d){
 if(d.refreshControl===-1)return false;
 return d.contractVersion==='stronghold.strategy-operations/3'||
  d.search?.specialRefresh!=='save'&&d.search?.allowPaidRefresh!==false;
}
