// Access to the next automatic shop is distinct from cash needed to use an
// additional PAID directed roll. Liquidity need not discount both equally.
export function pricedUpgradeAccess(access,liquidity,{tokensOnly=false}={}){
 if(!liquidity)return{value:access.value,application:'none'};
 if(!tokensOnly)return{value:access.value*liquidity.factor,application:'all-upgrade-access'};
 const paidTokens=(access.newToken||0)+(access.savedTokenUnlock||0),automaticAccess=access.value-paidTokens;
 return{value:automaticAccess+paidTokens*liquidity.factor,automaticAccess,paidTokens,
  pricedTokens:paidTokens*liquidity.factor,application:'paid-token-opportunities-only; next automatic shop and dilution retained'};
}
