/* Thin private-tool client. Ranking logic and strategy defaults are server-only. */
window.G15LIVE = (() => {
  let boot=null,owner='',epoch=0,loading=false,actionBusy=false,sourceCount=0,autoAttempts=0,lastBootstrapAt=0,result=null,resultStale=false,lastInput=[],pending=new Map(),recorded=new Set();
  let legsMode='both',sportFilter='',marketFilter='',revision=0;
  const excluded=new Set(),drafts=[];
  const quotes=new Map(),lastLinks=new Map(),root=()=>document.getElementById('g15-private-live');
  const x=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const money=n=>(n/100).toFixed(2),id=()=>crypto.randomUUID();
  const who=()=>window.G15A?.me()?.email||'';
  const allowed=()=>!!window.G15A?.isAdm() && !document.getElementById('tab-games')?.hidden;
  function clear(){excluded.clear();drafts.length=0;legsMode='both';sportFilter='';marketFilter='';revision++;epoch++;boot=null;owner='';loading=false;actionBusy=false;sourceCount=0;autoAttempts=0;lastBootstrapAt=0;result=null;resultStale=false;lastInput=[];quotes.clear();lastLinks.clear();pending.clear();recorded.clear();const e=root();if(e){e.hidden=true;e.innerHTML='';}}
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
    return source.filter(r=>!excluded.has(r.k)&&(!sportFilter||r.l.sport===sportFilter)&&(!marketFilter||r.l.market===marketFilter)).sort((a,b)=>priority(b)-priority(a)||b.l.liveEstimate.probability-a.l.liveEstimate.probability).slice(0,boot.policy.maxCandidates);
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
  function builderControls(all){
    const select=(name,value,choices)=>`<label>${name}<select id="g15-live-${name.toLowerCase()}">${choices.map(([v,label])=>`<option value="${x(v)}"${String(v)===value?' selected':''}>${x(label)}</option>`).join('')}</select></label>`;
    return '<div class="pbar">'+select('Legs',legsMode,[['both','2 or 3'],['2','2 legs'],['3','3 legs']])+select('Sport',sportFilter,[['','All eligible sports'],...[...new Set(all.map(r=>r.l.sport))].sort().map(v=>[v,v])])+select('Market',marketFilter,[['','All eligible markets'],...[...new Set(all.map(r=>r.l.market))].sort().map(v=>[v,v.replace(/_/g,' ')])])+'</div>';
  }
  function fresh(at,max){const age=(Date.now()-Date.parse(at))/1000;return Number.isFinite(max)&&Number.isFinite(age)&&age>=0&&age<=max;}
  function resultFresh(){
    if(!boot||!result||!fresh(result.createdAt,boot.policy.maxQuoteEntryAgeSeconds))return false;
    const current=new Map(rows().map(r=>[r.k,r]));
    return lastInput.every(l=>{const k=key(l),r=current.get(k),q=quotes.get(k);return r&&q&&q.status==='open'&&q.americanOdds===l.quote.americanOdds&&q.enteredAt===l.quote.enteredAt&&q.gameStateObservedAt===r.l.gameState.observedAt&&q.gameStateObservedAt===l.gameState.observedAt&&fresh(q.enteredAt,boot.policy.maxQuoteEntryAgeSeconds)&&fresh(r.l.gameState.observedAt,boot.policy.maxGameStateAgeSeconds);});
  }
  async function buildTickets(){
    if(!boot?.budget?.can_plan)throw new Error('Comparison budget unavailable or paused.');
    const minReturn=Number(document.getElementById('g15-live-min').value),maxReturn=Number(document.getElementById('g15-live-max').value);
    if(!Number.isFinite(minReturn)||!Number.isFinite(maxReturn)||minReturn<=1||maxReturn<minReturn)throw new Error('Enter a valid total-return range.');
    const legCounts=legsMode==='both'?[2,3]:legsMode==='2'?[2]:legsMode==='3'?[3]:null;
    if(!legCounts)throw new Error('Choose 2, 3, or both leg counts.');
    result=null;resultStale=false;pending.clear();recorded.clear();drawResults();
    const selected=pool().filter(r=>{const q=quotes.get(r.k);return q&&q.status==='open'&&q.gameStateObservedAt===r.l.gameState.observedAt&&fresh(q.enteredAt,boot.policy.maxQuoteEntryAgeSeconds)&&fresh(r.l.gameState.observedAt,boot.policy.maxGameStateAgeSeconds);});
    lastInput=selected.map(r=>({...r.l,quote:{...quotes.get(r.k)}}));lastLinks.clear();for(const r of selected)if(r.fanaticsUrl)lastLinks.set(r.k,r.fanaticsUrl);
    if(lastInput.length<Math.min(...legCounts)||new Set(lastInput.map(l=>JSON.stringify([l.eventProvider,l.eventId,l.sport]))).size<2)throw new Error('Confirm enough fresh Fanatics quotes from different games for the requested leg count.');
    const startedRevision=revision,reply=await call({action:'plan',candidates:lastInput,minReturn,maxReturn,legCounts});
    if(reply.budget)boot.budget=reply.budget;
    if(startedRevision!==revision)throw new Error('Inputs changed while building. Review prices and build again.');
    result=reply;resultStale=!resultFresh();
    notice(resultStale?'These results are already outdated; reconfirm and rebuild.':'Built from your confirmed-price pool only. Check the actual combined Fanatics offer.');drawResults();
  }
  function saveDraft(n){
    if(resultStale||!resultFresh())throw new Error('Reconfirm prices and build again before saving a draft.');
    const choice=result.choices[n];if(!choice)throw new Error('Candidate unavailable.');
    const byKey=new Map(lastInput.map(l=>[key(l),l]));
    const legs=choice.selectionKeys.map(k=>byKey.get(k));if(legs.some(l=>!l))throw new Error('Incomplete candidate snapshot.');
    drafts.unshift(JSON.parse(JSON.stringify({id:id(),at:new Date().toISOString(),owner,legs,choice,min:document.getElementById('g15-live-min').value,max:document.getElementById('g15-live-max').value,stake:document.getElementById('g15-live-stake').value,mode:legsMode,sport:sportFilter,market:marketFilter})));drafts.splice(10);
    drawDrafts();notice('Session draft saved, not placed or added to your cash record. It clears when you leave this private view or sign out.');
  }
  function drawDrafts(){
    const e=document.getElementById('g15-live-drafts');if(!e)return;
    e.innerHTML='<h3>Session drafts</h3><p class="dim">Snapshots only, not current offers or placed bets. Kept in memory for this private view, not in Tracked or cash history. At most 10; leaving this view or signing out clears them.</p>'+drafts.filter(d=>d.owner===owner).map(d=>`<div class="pcard"><b>${d.legs.length}-leg draft</b><p class="dim">${x(d.at)} · old prices must be reconfirmed</p><ul>${d.legs.map(l=>`<li>${x(l.participant)} ${x(l.side)} ${x(l.line)} ${x(l.market)}</li>`).join('')}</ul><button class="chip" data-private-restore="${x(d.id)}">Restore settings, then requote</button><button class="chip" data-private-delete="${x(d.id)}">Delete draft</button></div>`).join('');
  }
  function restoreDraft(value){
    const d=drafts.find(r=>r.id===value&&r.owner===owner);if(!d)throw new Error('Draft unavailable for this view.');
    legsMode=d.mode;sportFilter=d.sport;marketFilter=d.market;excluded.clear();quotes.clear();pending.clear();recorded.clear();result=null;resultStale=false;revision++;
    for(const [name,value] of [['min',d.min],['max',d.max],['stake',d.stake]]){const e=document.getElementById('g15-live-'+name);if(e)e.value=value;}
    render();notice('Settings restored. Old draft prices were not restored or confirmed; confirm current prices and build again.');
  }
  async function call(body){
    const e=epoch,r=await G15A.liveLab(body);
    if(e!==epoch||!allowed()||who()!==owner)throw new Error('View changed');
    if(r.unauthorized){clear();throw new Error('Admin session required');}
    if(r.pause){if(boot)boot.budget=r.budget||{can_plan:false,reason:'budget_limit'};const b=document.querySelector('[data-private-build]');if(b){b.disabled=true;b.dataset.budgetPaused='1';}}
    if(r.error)throw new Error(r.error);return r;
  }
  function notice(s){const e=document.getElementById('g15-live-note');if(e)e.textContent=s;}
  function render(force=false){
    const e=root();if(!e||!boot||!allowed())return;
    if(!force&&e.contains(document.activeElement)&&document.activeElement?.matches('input,textarea,select'))return;
    const all=rows(),items=pool(all);
    const currentRows=new Map(all.map(r=>[r.k,r]));
    for(const [k,q] of quotes){if(currentRows.get(k)?.l.gameState.observedAt!==q.gameStateObservedAt)quotes.delete(k);}
    const historyHtml=document.getElementById('g15-live-history')?.innerHTML||'';
    const previous={min:document.getElementById('g15-live-min')?.value,max:document.getElementById('g15-live-max')?.value,stake:document.getElementById('g15-live-stake')?.value};
    e.hidden=false;e.innerHTML=`<h2>Live parlay builder</h2><p class="dim">${x(boot.title)} · admin-only</p><p class="traynote">${x(boot.notice)}</p>
      ${builderControls(all)}<div class="pbar"><label>Total return from <input id="g15-live-min" type="number" min="1.01" step="0.1" value="${x(previous.min||boot.defaults.minReturn)}"></label>
      <label>to <input id="g15-live-max" type="number" min="1.01" step="0.1" value="${x(previous.max||boot.defaults.maxReturn)}">×, including stake</label>
      <label>Cash stake <input id="g15-live-stake" type="number" min="0.01" step="0.01" value="${x(previous.stake||money(boot.defaults.stakeCents))}"></label></div>
      <p class="dim">${x(boot.cohort.side)} · quarters ${boot.cohort.quarters.map(x).join(', ')} · full-game player props. Enter the exact Fanatics live price. Imported Live Prices values are drafts until confirmed as current Fanatics quotes. A new box snapshot clears the confirmed quote. ${sourceCount} Live Prices rows detected; ${all.length} match the early player-Over cohort. Showing ${items.length}; results search only your quoted pool, not every market.</p>
      <p class="traynote">Automatic Fanatics pricing is locked pending demonstrated live coverage and an approved ongoing credit budget. Current builds use manually confirmed prices only; no paid feed polling runs here.</p><p id="g15-live-pool" class="dim"></p><details open><summary>Live props and Fanatics prices (${quotes.size} entered)</summary>${items.map(r=>`<div class="pcard"><b>${x(r.label)}</b><button class="chip" data-private-exclude="${x(r.k)}">Exclude leg</button><div class="dim">${x(r.detail)} · app estimate ${(100*r.l.liveEstimate.probability).toFixed(1)}%</div><input data-private-price="${x(r.k)}" inputmode="numeric" placeholder="Actual live American odds" value="${x(quotes.get(r.k)?.americanOdds??nativePrice(r)??'')}"></div>`).join('')||'<p>No matching live rows.</p>'}</details>
      <div class="lpin"><button class="chip" data-private-build="1"${boot.budget?.can_plan&&!actionBusy?'':' disabled'}>Build live tickets</button><button class="chip" data-private-import="1">Confirm prices from Live Prices</button><button class="chip" data-private-reset-pool="1">Restore excluded legs (${excluded.size})</button><button class="chip" data-private-history="1">Private ticket record</button><button class="chip" data-private-clear="1">Clear entered prices</button><button class="chip" data-private-budget="1">Check comparison budget</button></div>
      <p id="g15-live-note" class="dim">${boot.budget?.can_plan?'On-demand comparison available.':`New comparisons paused: ${x(boot.budget?.reason||'budget status unavailable')}.`} Limit ${boot.budget?.daily_run_limit??20}/UTC day across admins; at most ${boot.budget?.saved_run_limit??200} saved runs. No bets or automatic stake changes.</p><div id="g15-live-results"></div><div id="g15-live-drafts"></div><div id="g15-live-history">${historyHtml}</div>`;
    updatePoolNote(items);drawResults();
  }
  function drawResults(){
    const e=document.getElementById('g15-live-results');if(!e)return;
    drawDrafts();if(!result){e.innerHTML='';return;}
    const labels=new Map(lastInput.map(l=>[key(l),`${l.participant} ${l.side} ${l.line} ${l.market.replace(/_/g,' ')}`]));
    const stake=Math.round(Number(document.getElementById('g15-live-stake')?.value)*100)||0;
    e.innerHTML=`<p class="dim">Snapshot ${x(result.createdAt)}${resultStale?' — OUTDATED: refresh states, re-enter prices and compare again. Do not treat these as current choices.':''}</p><p class="dim">${x(result.status)} · ${result.eligibleCandidates} eligible quoted rows · ${result.combinationsEvaluated} combinations checked. Ranking assumes different-game independence; it is not joint-calibrated. All payout figures below are unconfirmed arithmetic, not Fanatics offers.</p>`+
      outcomeNote()+result.choices.map((r,i)=>`<div class="pcard"><div class="ptag">Live ticket candidate ${i+1}</div><b>${r.legCount} legs</b><button class="chip" data-private-draft="${i}"${resultStale?' disabled':''}>Save session draft</button><div>Estimated hit ${(100*r.estimatedJointProbability).toFixed(1)}% under the independence assumption · provisional ${r.provisionalDecimalReturn.toFixed(2)}× total return · arithmetic $${money(Math.round(stake*r.provisionalDecimalReturn))} back / $${money(Math.round(stake*(r.provisionalDecimalReturn-1)))} profit if all win, not a confirmed quote</div>
      <ul>${r.selectionKeys.map(k=>`<li>${x(labels.get(k)||k)} <button class="chip" data-private-replace="${x(k)}">Exclude and rebuild</button>${lastLinks.get(k)?` <a class="chip" href="${x(lastLinks.get(k))}" target="_blank" rel="noopener noreferrer">Open leg at Fanatics &#8599;</a>`:' <span class="dim">Fanatics selection link unavailable for this snapshot.</span>'}</li>`).join('')}</ul><div class="lpin"><input data-private-fill="${i}" placeholder="Combined American odds actually accepted" inputmode="numeric"><input data-private-ref="${i}" placeholder="Book ticket reference (optional)"><button class="chip" data-private-accept="${i}"${recorded.has(i)?' disabled':''}>${recorded.has(i)?'Recorded as placed':'I already placed this exact ticket'}</button></div></div>`).join('');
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
    if(['g15-live-legs','g15-live-sport','g15-live-market'].includes(t.id)){if(t.id==='g15-live-legs')legsMode=t.value;else if(t.id==='g15-live-sport')sportFilter=t.value;else marketFilter=t.value;revision++;result=null;pending.clear();recorded.clear();render(true);return;}
    const native=t.closest?.('[data-lpk]');
    if(native){revision++;const r=rows().find(r=>r.sourceKey===native.dataset.lpk);if(r)quotes.delete(r.k);if(result)resultStale=true;render();notice('Live Prices changed. Confirm the current Fanatics quote before comparing.');return;}
    if(t.id==='g15-live-min'||t.id==='g15-live-max'){revision++;result=null;resultStale=false;pending.clear();recorded.clear();drawResults();return;}
    if(t.id==='g15-live-stake'){drawResults();return;}
    if(!t.dataset?.privatePrice)return;revision++;
    if(result){resultStale=true;drawResults();}
    const r=rows().find(r=>r.k===t.dataset.privatePrice);if(!r)return;
    const v=Number(t.value);if(!t.value.trim()||!Number.isInteger(v)||Math.abs(v)<100){quotes.delete(r.k);updatePoolNote();return;}
    quotes.set(r.k,{selectionKey:r.k,americanOdds:v,status:'open',enteredAt:new Date().toISOString(),providerAt:null,gameStateObservedAt:r.l.gameState.observedAt});updatePoolNote();
  });
  document.addEventListener('click',async ev=>{
    const b=ev.target.closest?.('[data-private-build],[data-private-import],[data-private-history],[data-private-accept],[data-private-settle],[data-private-clear],[data-private-retry],[data-private-budget],[data-private-exclude],[data-private-replace],[data-private-reset-pool],[data-private-draft],[data-private-restore],[data-private-delete]');if(!b||!allowed()||actionBusy)return;
    const actionEpoch=epoch;actionBusy=true;b.disabled=true;
    try{
      if(b.dataset.privateDraft!==undefined){saveDraft(Number(b.dataset.privateDraft));}
      else if(b.dataset.privateDelete){const at=drafts.findIndex(d=>d.id===b.dataset.privateDelete);if(at>=0)drafts.splice(at,1);drawDrafts();}
      else if(b.dataset.privateRestore){restoreDraft(b.dataset.privateRestore);}
      else if(b.dataset.privateResetPool){excluded.clear();revision++;result=null;pending.clear();render();}
      else if(b.dataset.privateExclude||b.dataset.privateReplace){const k=b.dataset.privateExclude||b.dataset.privateReplace;excluded.add(k);quotes.delete(k);revision++;result=null;pending.clear();recorded.clear();render();if(b.dataset.privateReplace)await buildTickets();}
      else if(b.dataset.privateImport){revision++;importLiveQuotes();}
      else if(b.dataset.privateRetry){if(Date.now()-lastBootstrapAt<15000)throw new Error('Please wait 15 seconds before retrying.');autoAttempts=0;await tick();}
      else if(b.dataset.privateBudget){if(Date.now()-lastBootstrapAt<15000)throw new Error('Please wait 15 seconds before checking again.');lastBootstrapAt=Date.now();boot=await call({action:'bootstrap'});render();}
      else if(b.dataset.privateBuild){await buildTickets();
      }else if(b.dataset.privateClear){revision++;quotes.clear();lastLinks.clear();pending.clear();recorded.clear();result=null;resultStale=false;render();}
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
    finally{if(actionEpoch===epoch){actionBusy=false;const compare=root()?.querySelector?.('[data-private-build]');if(compare)compare.disabled=!boot?.budget?.can_plan;}if(b.isConnected&&!b.dataset.done&&!b.dataset.budgetPaused&&!(b.dataset.privateBuild&&!boot?.budget?.can_plan))b.disabled=false;}
  });
  window.addEventListener('g15:access',()=>{if(!allowed()||owner!==who())clear();tick();});
  if(window.G15A?.ready)G15A.ready.then(tick);
  return {tick,clear};
})();
