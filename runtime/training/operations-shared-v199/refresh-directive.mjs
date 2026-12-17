// Strategy-owned policy. Operations receives one -1 / 0 / 1 directive;
// it does not infer a special band's priorities from leftover cash.
export function refreshDirective(o,d,memory={}){
 if(o.own.bandId==='band_chiave'&&o.public.round===1&&o.own.shop.level===1&&d.explanation?.homeNames?.length===0)return 1;
 if(d.search.specialRefresh==='save'||d.search.allowPaidRefresh===false)return -1;
 // Du Yaoye's targeted refresh is NOT Chiave's refresh-to-gain event. Keep
 // stored ordinary refresh charges through low-value transit shop tiers.
 if(o.own.bandId==='band_duyaoy'&&o.own.shop.freeRefreshes>0&&
    d.search.tier>o.own.shop.level&&![3,5,6].includes(o.own.shop.level)&&
    !(o.own.shop.level===4&&o.own.funds<o.own.shop.upgradePrice))return -1;
 if(o.own.bandId==='band_chiave'&&d.search.refreshPriority==='chiave-family-access'&&d.search.currentAccess&&(memory.chiaveRoundTriggers||0)<2)return 1;
 return 0;
}
