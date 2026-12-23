// Server preparation only. Not imported by the page or deployed by this release.
export const activation=Object.freeze({automaticFetching:false,coverageVerified:false,budgetApproved:false});
export const selectionKey=l=>JSON.stringify(['eventProvider','eventId','sport','participant','market','marketPeriod','side','book'].map(k=>l[k]).concat([l.line]));
export function normalize(snapshot,mapping,policy,now=Date.now()){
  if(!mapping?.unique||snapshot?.id!==mapping.providerEventId||!mapping.espnEventId||!mapping.marketPeriod)throw Error('unverified_event_mapping');
  const max=policy?.maxProviderAgeSeconds,start=Date.parse(mapping.firstObservedLiveAt);
  if(!Number.isFinite(max)||max<=0||!Number.isFinite(start)||start>now)throw Error('missing_live_freshness_policy');
  const out=[];
  for(const book of snapshot.bookmakers||[]){
    if(book.key!=='fanatics')continue;
    for(const market of book.markets||[]){
      const mk=mapping.marketMap?.[market.key],at=Date.parse(market.last_update),age=(now-at)/1000;
      if(!mk||!Number.isFinite(age)||age<0||age>max||at<start)continue;
      for(const row of market.outcomes||[]){
        if(row.name!=='Over'||typeof row.description!=='string'||!row.description.trim()||!Number.isFinite(row.point)||!Number.isSafeInteger(row.price)||Math.abs(row.price)<100)continue;
        const leg={eventProvider:'espn',eventId:String(mapping.espnEventId),sport:mapping.sport,participant:row.description,market:mk,marketPeriod:mapping.marketPeriod,side:'Over',book:'fanatics',line:row.point};
        out.push(Object.freeze({...leg,selectionKey:selectionKey(leg),providerEventId:mapping.providerEventId,americanOdds:row.price,providerAt:new Date(at).toISOString(),expiresAt:new Date(at+max*1000).toISOString(),availability:'provider_observed_unverified',eligibleForCurrentPlanner:false,needsEstimateAtExactLine:true}));
      }
    }
  }
  return out;
}
export function usableCachedQuote(record,expectedKey,now=Date.now()){
  return !!record&&record.selectionKey===expectedKey&&Number.isFinite(Date.parse(record.expiresAt))&&Date.parse(record.providerAt)<=now&&Date.parse(record.expiresAt)>now;
}
