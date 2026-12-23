/* Thin private-tool client. Ranking logic and strategy defaults are server-only. */
window.G15LIVE = (() => {
  let boot=null,owner='',epoch=0,loading=false,actionBusy=false,sourceCount=0,autoAttempts=0,lastBootstrapAt=0,result=null,resultStale=false,lastInput=[],pending=new Map(),recorded=new Set();
  const quotes=new Map(),lastLinks=new Map(),root=()=>document.getElementById('g15-private-live');
  const x=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const money=n=>(n/100).toFixed(2),id=()=>crypto.randomUUID();
  const who=()=>window.G15A?.me()?.email||'';
  const allowed=()=>!!window.G15A?.isAdm() && !document.getElementById('tab-games')?.hidden;
  function clear(){epoch++;boot=null;owner='';loading=false;actionBusy=false;sourceCount=0;autoAttempts=0;lastBootstrapAt=0;result=null;resultStale=false;lastInput=[];quotes.clear();lastLinks.clear();pending.clear();recorded.clear();const e=root();if(e){e.hidden=true;e.innerHTML='';}}
  function key(l){return JSON.stringify(['eventProvider','eventId','sport','participant','market','marketPeriod','side','book'].map(k=>l[k]).concat([l.line]));}
  function rows(){
    if(!boot||typeof livePickRows!=='function'){sourceCount=0;return [];}
    const out=[],c=boot.cohort,source=livePickRows();sourceCount=source.length;
    for(const z of source){
      const p=z.p,g=z.lg.g,G=GAME_LEN[String(z.lg.sp).toUpperCase()],cached=LIVEBOX.get(g.id);
      if(!g.id||!G||G.n!==c.regulationPeriods||!c.quarters.includes(+z.box.per)||String(p.sd).toLowerCase()!==String(c.side).toLowerCase()||(p.kd||'player')!==c.kind)continue;
      if(!cached?.at||p.ln==null)continue;
      const at=new Date(cached.at).toISOString();
      const l={kind:p.kd||'player',eventProvider:'espn',eventId:String(g.id),sport:String(z.lg.sp).toUpperCase(),participant:p.pl,
        market:p.mk,marketPeriod:c.marketPeriod,side:p.sd,line:p.ln,book:'fanatics',
        gameState:{status:z.box.state,periodType:c.periodType,regulationPeriods:G.n,period:+z.box.per,clock:z.box.clk||'',currentStat:z.r.cur,observedAt:at},
        liveEstimate:{probability:z.r.pct,asOf:at,gameStateObservedAt:at}};
      const k=key(l);l.liveEstimate.selectionKey=k;
      out.push({k,l,sourceKey:z.k,fanaticsUrl:typeof liveFanaticsLink==='function'?liveFanaticsLink(p):null,label:`${p.pl} ${p.sd} ${p.ln} ${String(p.mk).replace(/_/g,' ')}`,detail:`${z.lg.g.ab||p.mu} · Q${z.box.per} ${z.box.clk||''} · current ${z.r.cur??'—'}`});
    }
    return out.sort((a,b)=>b.l.liveEstimate.probability-a.l.liveEstimate.probability);
  }
  function nativePrice(r){
    if(typeof LPPRICE==='undefined'||!r.sourceKey)return null;
    const raw=String(LPPRICE.get(r.sourceKey)??'').trim(),n=Number(raw);
    return raw&&Number.isSafeInteger(n)&&Math.abs(n)>=100?n:null;
  }
  function pool(source=rows()){
    const priority=r=>quotes.has(r.k)?2:nativePrice(r)!==null?1:0;
    return source.slice().sort((a,b)=>priority(b)-priority(a)||b.l.liveEstimate.probability-a.l.liveEstimate.probability).slice(0,boot.policy.maxCandidates);
  }
  function importLiveQuotes(){
    const maxAge=boot.policy.maxGameStateAgeSeconds;
    if(!Number.isFinite(maxAge))throw new Error('Freshness policy unavailable.');
    const selected=pool().filter(r=>{const age=(Date.now()-Date.parse(r.l.gameState.observedAt))/1000;return nativePrice(r)!==null&&Number.isFinite(age)&&age>=0&&age<=maxAge;});
    if(!selected.length)throw new Error('No current entered Live Prices match this Q1/Q2 player-Over pool. Enter prices below or refresh the live game state.');
    const list=selected.map(r=>r.label+' at '+nativePrice(r)).join('\n');
    if(!confirm('Confirm these exact lines and prices are CURRENT and available at Fanatics. This re-confirms your manual quotes; it does not fetch book prices or place bets.\n\n'+list))return;
    const enteredAt=new Date().toISOString();
    for(const r of selected)quotes.set(r.k,{selectionKey:r.k,americanOdds:nativePrice(r),status:'open',enteredAt,providerAt:null,gameStateObservedAt:r.l.gameState.observedAt});
    result=null;resultStale=false;pending.clear();recorded.clear();render();
    notice(selected.length+' current Fanatics quotes confirmed from Live Prices. Now compare.');
  }
  function poolNote(items=pool()){
    const now=Date.now(),fresh=(at,max)=>{const a=(now-Date.parse(at))/1000;return Number.isFinite(max)&&Number.isFinite(a)&&a>=0&&a<=max;};
    const confirmed=items.filter(r=>{const q=quotes.get(r.k);return q&&q.status==='open'&&q.gameStateObservedAt===r.l.gameState.observedAt&&fresh(q.enteredAt,boot.policy.maxQuoteEntryAgeSeconds)&&fresh(r.l.gameState.observedAt,boot.policy.maxGameStateAgeSeconds);});
    const games=new Set(confirmed.map(r=>JSON.stringify([r.l.eventProvider,r.l.eventId,r.l.sport])));
    const keys=new Set(confirmed.map(r=>r.k)),drafts=items.filter(r=>!keys.has(r.k)&&nativePrice(r)!==null).length;
    return confirmed.length+' manually confirmed, fresh quotes across '+games.size+' games; '+drafts+' Live Prices drafts still need current Fanatics confirmation. Server eligibility checks still apply.';
  }
  function updatePoolNote(items){const e=document.getElementById('g15-live-pool');if(e&&boot)e.textContent=poolNote(items);}
  function outcomeNote(){
    if(result.choices.length)return '<p class="dim">Open each leg separately at Fanatics and check its current line and price. These snapshot links do not confirm a combined ticket offer.</p>';
    const reasons=[];
    if(result.eligibleCandidates<2)reasons.push('Fewer than two supplied quotes passed the server eligibility checks.');
    if(result.dependenceCombinationsSkipped)reasons.push(result.dependenceCombinationsSkipped+' combinations were skipped because they share a game or player.');
    if(result.combinationsEvaluated)reasons.push(result.combinationsEvaluated+' independent combinations were checked; none met your requested arithmetic return band. This is not a Fanatics combined quote.');
    const excluded=Object.entries(result.exclusions||{}).map(([reason,n])=>'<li>'+x(String(reason).replace(/_/g,' '))+': '+x(n)+'</li>').join('');
    return '<p>No qualifying ticket — pass. This comparison did not place or record a bet.</p>'+reasons.map(t=>'<p class="dim">'+x(t)+'</p>').join('')+(excluded?'<details open><summary>Server exclusions</summary><ul>'+excluded+'</ul></details>':'');
  }
  async function call(body){
    const e=epoch,r=await G15A.liveLab(body);
    if(e!==epoch||!allowed()||who()!==owner)throw new Error('View changed');
    if(r.unauthorized){clear();throw new Error('Admin session required');}
    if(r.pause){if(boot)boot.budget=r.budget||{can_plan:false,reason:'budget_limit'};const b=document.querySelector('[data-private-build]');if(b){b.disabled=true;b.dataset.budgetPaused='1';}}
    if(r.error)throw new Error(r.error);return r;
  }
  function notice(s){const e=document.getElementById('g15-live-note');if(e)e.textContent=s;}
  function render(){
    const e=root();if(!e||!boot||!allowed())return;
    if(e.contains(document.activeElement)&&document.activeElement?.matches('input,textarea,select'))return;
    const all=rows(),items=pool(all);
    const currentRows=new Map(all.map(r=>[r.k,r]));
    for(const [k,q] of quotes){if(currentRows.get(k)?.l.gameState.observedAt!==q.gameStateObservedAt)quotes.delete(k);}
    const historyHtml=document.getElementById('g15-live-history')?.innerHTML||'';
    const previous={min:document.getElementById('g15-live-min')?.value,max:document.getElementById('g15-live-max')?.value,stake:document.getElementById('g15-live-stake')?.value};
    e.hidden=false;e.innerHTML=`<h2>${x(boot.title)}</h2><p class="traynote">${x(boot.notice)}</p>
      <div class="lpin"><label>Total return from <input id="g15-live-min" type="number" min="1.01" step="0.1" value="${x(previous.min||boot.defaults.minReturn)}"></label>
      <label>to <input id="g15-live-max" type="number" min="1.01" step="0.1" value="${x(previous.max||boot.defaults.maxReturn)}">×, including stake</label>
      <label>Cash stake <input id="g15-live-stake" type="number" min="0.01" step="0.01" value="${x(previous.stake||money(boot.defaults.stakeCents))}"></label></div>
      <p class="dim">${x(boot.cohort.side)} · quarters ${boot.cohort.quarters.map(x).join(', ')} · full-game player props. Enter the exact Fanatics live price. Imported Live Prices values are drafts until confirmed as current Fanatics quotes. A new box snapshot clears the confirmed quote. ${sourceCount} Live Prices rows detected; ${all.length} match the early player-Over cohort. Showing ${items.length}; results search only your quoted pool, not every market.</p>
      <p id="g15-live-pool" class="dim"></p><details open><summary>Live props and Fanatics prices (${quotes.size} entered)</summary>${items.map(r=>`<div class="lprow"><b>${x(r.label)}</b><div class="dim">${x(r.detail)} · app estimate ${(100*r.l.liveEstimate.probability).toFixed(1)}%</div><input data-private-price="${x(r.k)}" inputmode="numeric" placeholder="Actual live American odds" value="${x(quotes.get(r.k)?.americanOdds??nativePrice(r)??'')}"></div>`).join('')||'<p>No matching live rows.</p>'}</details>
      <div class="lpin"><button class="chip" data-private-build="1"${boot.budget?.can_plan&&!actionBusy?'':' disabled'}>Compare 2- and 3-leg tickets</button><button class="chip" data-private-import="1">Confirm prices from Live Prices</button><button class="chip" data-private-history="1">Private ticket record</button><button class="chip" data-private-clear="1">Clear entered prices</button><button class="chip" data-private-budget="1">Check comparison budget</button></div>
      <p id="g15-live-note" class="dim">${boot.budget?.can_plan?'On-demand comparison available.':`New comparisons paused: ${x(boot.budget?.reason||'budget status unavailable')}.`} Limit ${boot.budget?.daily_run_limit??20}/UTC day across admins; at most ${boot.budget?.saved_run_limit??200} saved runs. No bets or automatic stake changes.</p><div id="g15-live-results"></div><div id="g15-live-history">${historyHtml}</div>`;
    updatePoolNote(items);drawResults();
  }
  function drawResults(){
    const e=document.getElementById('g15-live-results');if(!e)return;
    if(!result){e.innerHTML='';return;}
    const labels=new Map(lastInput.map(l=>[key(l),`${l.participant} ${l.side} ${l.line} ${l.market.replace(/_/g,' ')}`]));
    const stake=Math.round(Number(document.getElementById('g15-live-stake')?.value)*100)||0;
    e.innerHTML=`<p class="dim">Snapshot ${x(result.createdAt)}${resultStale?' — OUTDATED: refresh states, re-enter prices and compare again. Do not treat these as current choices.':''}</p><p class="dim">${x(result.status)} · ${result.eligibleCandidates} eligible quoted rows · ${result.combinationsEvaluated} combinations checked. Ranking assumes different-game independence; it is not joint-calibrated. All payout figures below are unconfirmed arithmetic, not Fanatics offers.</p>`+
      outcomeNote()+result.choices.map((r,i)=>`<div class="lprow"><b>Candidate ${i+1} · ${r.legCount} legs</b><div>Estimated hit ${(100*r.estimatedJointProbability).toFixed(1)}% under the independence assumption · provisional ${r.provisionalDecimalReturn.toFixed(2)}× total return · arithmetic $${money(Math.round(stake*r.provisionalDecimalReturn))} back / $${money(Math.round(stake*(r.provisionalDecimalReturn-1)))} profit if all win, not a confirmed quote</div>
      <ul>${r.selectionKeys.map(k=>`<li>${x(labels.get(k)||k)}${lastLinks.get(k)?` <a class="chip" href="${x(lastLinks.get(k))}" target="_blank" rel="noopener noreferrer">Open leg at Fanatics &#8599;</a>`:' <span class="dim">Fanatics selection link unavailable for this snapshot.</span>'}</li>`).join('')}</ul><div class="lpin"><input data-private-fill="${i}" placeholder="Combined American odds actually accepted" inputmode="numeric"><input data-private-ref="${i}" placeholder="Book ticket reference (optional)"><button class="chip" data-private-accept="${i}"${recorded.has(i)?' disabled':''}>${recorded.has(i)?'Recorded as placed':'I placed this exact ticket'}</button></div></div>`).join('');
  }
  async function history(){
    const h=await call({action:'history'}),e=document.getElementById('g15-live-history');if(!e)return;
    e.innerHTML=`<h3>Private cash record</h3><p>${x(h.scope)} · realized net $${money(h.summary.realizedNetCashCents)} · open stake $${money(h.summary.openStakeCents)}. User-reported, not bookmaker-reconciled.</p>`+
      h.tickets.map(r=>`<div class="lprow"><b>${x(r.createdAt)} · $${money(r.ticket.stakeCents)} · ${x(r.ticket.status)}</b><div class="lpin"><select data-private-result="${x(r.id)}"><option value="won">Won</option><option value="lost">Lost</option><option value="void">Void</option><option value="cashed_out">Cashed out</option></select><input data-private-return="${x(r.id)}" type="number" min="0" step="0.01" placeholder="Actual cash returned, incl. stake"><button class="chip" data-private-settle="${x(r.id)}">Record return / correction</button></div></div>`).join('');
  }
  async function tick(){
    const e=root();if(!e)return;
    if(!allowed()){if(boot||owner||loading)clear();return;}
    if(owner&&owner!==who())clear();
    if(boot){
      const current=new Map(rows().map(r=>[r.k,r]));
      if(result&&!resultStale&&((Date.now()-Date.parse(result.createdAt))/1000>boot.policy.maxQuoteEntryAgeSeconds||lastInput.some(l=>current.get(key(l))?.l.gameState.observedAt!==l.gameState.observedAt))){resultStale=true;if(document.getElementById('g15-live-results')?.contains(document.activeElement))notice('Previous candidates are outdated. Recheck states and prices before a new comparison.');else drawResults();}
      render();return;
    }if(loading||autoAttempts>=1)return;
    owner=who();loading=true;autoAttempts++;lastBootstrapAt=Date.now();const generation=epoch;
    try{const b=await call({action:'bootstrap'});if(generation!==epoch)return;boot=b;render();}
    catch(_){if(generation===epoch&&allowed()){e.hidden=false;e.innerHTML='Private live tool unavailable. No recommendations loaded. <button class="chip" data-private-retry="1">Retry manually</button>';}}
    finally{if(generation===epoch)loading=false;}
  }
  document.addEventListener('input',ev=>{
    const t=ev.target;if(!allowed())return;
    const native=t.closest?.('[data-lpk]');
    if(native){const r=rows().find(r=>r.sourceKey===native.dataset.lpk);if(r)quotes.delete(r.k);if(result)resultStale=true;render();notice('Live Prices changed. Confirm the current Fanatics quote before comparing.');return;}
    if(t.id==='g15-live-min'||t.id==='g15-live-max'){result=null;resultStale=false;pending.clear();recorded.clear();drawResults();return;}
    if(t.id==='g15-live-stake'){drawResults();return;}
    if(!t.dataset?.privatePrice)return;
    if(result){resultStale=true;drawResults();}
    const r=rows().find(r=>r.k===t.dataset.privatePrice);if(!r)return;
    const v=Number(t.value);if(!t.value.trim()||!Number.isInteger(v)||Math.abs(v)<100){quotes.delete(r.k);updatePoolNote();return;}
    quotes.set(r.k,{selectionKey:r.k,americanOdds:v,status:'open',enteredAt:new Date().toISOString(),providerAt:null,gameStateObservedAt:r.l.gameState.observedAt});updatePoolNote();
  });
  document.addEventListener('click',async ev=>{
    const b=ev.target.closest?.('[data-private-build],[data-private-import],[data-private-history],[data-private-accept],[data-private-settle],[data-private-clear],[data-private-retry],[data-private-budget]');if(!b||!allowed()||actionBusy)return;
    const actionEpoch=epoch;actionBusy=true;b.disabled=true;
    try{
      if(b.dataset.privateImport){importLiveQuotes();}
      else if(b.dataset.privateRetry){if(Date.now()-lastBootstrapAt<15000)throw new Error('Please wait 15 seconds before retrying.');autoAttempts=0;await tick();}
      else if(b.dataset.privateBudget){if(Date.now()-lastBootstrapAt<15000)throw new Error('Please wait 15 seconds before checking again.');lastBootstrapAt=Date.now();boot=await call({action:'bootstrap'});render();}
      else if(b.dataset.privateBuild){
        result=null;resultStale=false;pending.clear();recorded.clear();drawResults();
        const selected=pool().filter(r=>quotes.has(r.k));lastInput=selected.map(r=>({...r.l,quote:quotes.get(r.k)}));lastLinks.clear();for(const r of selected)if(r.fanaticsUrl)lastLinks.set(r.k,r.fanaticsUrl);
        if(lastInput.length<2||new Set(lastInput.map(l=>JSON.stringify([l.eventProvider,l.eventId,l.sport]))).size<2)throw new Error('Confirm current Fanatics quotes for at least two eligible props from different games.');
        result=await call({action:'plan',candidates:lastInput,minReturn:Number(document.getElementById('g15-live-min').value),maxReturn:Number(document.getElementById('g15-live-max').value),legCounts:[2,3]});
        if(result.budget&&boot)boot.budget=result.budget;
        if(!boot.budget?.can_plan){b.dataset.budgetPaused='1';notice('Comparison saved; the optional comparison limit is now reached. Existing records remain available.');}
        else notice('Only the supplied, eligible quoted pool was searched. Recheck the exact Fanatics combined quote.');drawResults();
      }else if(b.dataset.privateClear){quotes.clear();lastLinks.clear();pending.clear();recorded.clear();result=null;resultStale=false;render();}
      else if(b.dataset.privateHistory){await history();}
      else if(b.dataset.privateAccept!==undefined){
        const n=Number(b.dataset.privateAccept),price=Number(root().querySelector(`[data-private-fill="${n}"]`).value),stakeCents=Math.round(Number(document.getElementById('g15-live-stake').value)*100);
        if(!Number.isInteger(price)||Math.abs(price)<100||!Number.isSafeInteger(stakeCents)||stakeCents<=0)throw new Error('Enter the actual combined American odds and cash stake.');
        const decimalOdds=price>0?1+price/100:1+100/Math.abs(price);
        if(!confirm(`Record that you already placed this exact ticket at Fanatics for $${money(stakeCents)}? This does not place a bet.`))return;
        let payload=pending.get(n);
        if(!payload||payload.stakeCents!==stakeCents||payload.decimalOdds!==decimalOdds){payload={action:'accept',runId:result.runId,choiceIndex:n,requestKey:id(),stakeCents,decimalOdds,bookTicketId:root().querySelector(`[data-private-ref="${n}"]`).value};pending.set(n,payload);}
        const saved=await call(payload);recorded.add(n);b.textContent='Recorded as placed';b.dataset.done='1';notice(saved.ticket.payload.targetMatched?'Recorded privately as user-reported accepted odds.':'Recorded privately. The actual accepted price is outside the requested return band.');
      }else{
        const t=b.dataset.privateSettle,raw=root().querySelector(`[data-private-return="${t}"]`).value;
        if(!raw.trim())throw new Error('Enter the actual returned cash amount, including zero for a loss.');
        const returnedCashCents=Math.round(Number(raw)*100),resultValue=root().querySelector(`[data-private-result="${t}"]`).value;
        if(!Number.isSafeInteger(returnedCashCents)||returnedCashCents<0)throw new Error('Invalid returned cash amount.');
        if(!confirm('Append this user-reported return? Earlier observations remain in the private history.'))return;
        await call({action:'settle',ticketId:t,requestKey:id(),result:resultValue,returnedCashCents});notice('Return observation appended.');await history();
      }
    }catch(err){notice(err.message||'Private live operation failed.');}
    finally{if(actionEpoch===epoch){actionBusy=false;const compare=root()?.querySelector?.('[data-private-build]');if(compare)compare.disabled=!boot?.budget?.can_plan;}if(b.isConnected&&!b.dataset.done&&!b.dataset.budgetPaused)b.disabled=false;}
  });
  window.addEventListener('g15:access',()=>{if(!allowed()||owner!==who())clear();tick();});
  if(window.G15A?.ready)G15A.ready.then(tick);
  return {tick,clear};
})();
