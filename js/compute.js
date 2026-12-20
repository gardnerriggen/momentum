const isTransferCat = c => (typeof TRANSFER_CATS!=='undefined' && TRANSFER_CATS.includes(c));
/* ---------------- derived numbers ---------------- */
function monthTx(k){ return DATA.transactions.filter(t=>monthKey(t.date)===k); }
function sums(list){ const inc=list.filter(t=>t.type==='income').reduce((a,t)=>a+t.amount,0);
  const exp=list.filter(t=>t.type==='expense'&&!isTransferCat(t.category)).reduce((a,t)=>a+t.amount,0);
  return {inc,exp,net:inc-exp}; }
function savingsNow(){ const s=sums(DATA.transactions);
  return Number(DATA.settings.startingSavings||0)+s.net; }
function spentByCat(k){ const m={};
  monthTx(k).filter(t=>t.type==='expense'&&!isTransferCat(t.category)).forEach(t=>m[t.category]=(m[t.category]||0)+t.amount);
  return m; }
function pocketOut(list){ return list.filter(t=>t.type==='expense'&&isTransferCat(t.category))
  .reduce((a,t)=>a+t.amount,0); }
function activityWeeks(){
  const wks=new Set();
  DATA.transactions.forEach(t=>wks.add(weekKey(t.date)));
  DATA.tasks.forEach(t=>{ if(t.done&&t.completedAt) wks.add(weekKey(t.completedAt.slice(0,10))); });
  return wks;
}
function streak(){
  const wks=activityWeeks(); if(!wks.size) return 0;
  let cur=weekKey(todayISO()); let n=0;
  if(!wks.has(cur)) cur--;
  if(!wks.has(cur)) return 0;
  while(wks.has(cur)){ n++; cur--; }
  return n;
}
function thisWeekActivity(){
  const wk=weekKey(todayISO());
  const tx=DATA.transactions.filter(t=>weekKey(t.date)===wk).length;
  const td=DATA.tasks.filter(t=>t.done&&t.completedAt&&weekKey(t.completedAt.slice(0,10))===wk).length;
  return {tx,td};
}
/* ---------------- alerts (>=90%, dismissible per month) ---------------- */
function alertsFor(k){
  const cats=spentByCat(k), budgets=DATA.settings.budgets||{};
  const dismissed=(DATA.settings.dismissedAlerts||{})[k]||[];
  const out=[];
  Object.keys(budgets).forEach(c=>{
    const b=Number(budgets[c]||0); if(b<=0||dismissed.includes(c)) return;
    const spent=cats[c]||0, pct=Math.round(spent/b*100);
    if(pct>=90) out.push({cat:c,spent,budget:b,pct,level:pct>100?'over':'warn'});
  });
  return out.sort((a,b)=>b.pct-a.pct);
}
function dismissAlertIdx(i){
  const a=alertsFor(MONTH)[i]; if(!a) return;
  const da=DATA.settings.dismissedAlerts||(DATA.settings.dismissedAlerts={});
  const arr=da[MONTH]||(da[MONTH]=[]);
  if(!arr.includes(a.cat)) arr.push(a.cat);
  queueSave(); render();
}

/* ---------------- savings over time ---------------- */
function savingsSeries(n){
  const months=[]; let k=MONTH;
  for(let i=0;i<n;i++){ months.unshift(k); k=shiftMonth(k,-1); }
  const base=Number(DATA.settings.startingSavings||0);
  return months.map(m=>{
    const net=DATA.transactions.filter(t=>monthKey(t.date)<=m)
      .reduce((s,t)=>s+(t.type==='income'?t.amount:-t.amount),0);
    return {month:m,label:monthLabel(m),value:base+net};
  });
}

/* ---------------- achievements ---------------- */
function achievements(){
  const out=[];
  DATA.tasks.forEach(t=>{ if(t.done) out.push({type:'task',title:t.title,date:(t.completedAt||'').slice(0,10)}); });
  DATA.goals.forEach(g=>{ if(g.progress>=100) out.push({type:'goal',title:g.title,date:(g.completedAt||'').slice(0,10)}); });
  return out.sort((a,b)=>(b.date||'').localeCompare(a.date||''));
}
/* ---------------- manual accounts (e.g. retirement IRA) ---------------- */
function accountsTotal(){
  return (DATA.settings.accounts||[]).reduce((a,x)=>a+Number(x.balance||0),0);
}
function monthEndOf(k){
  const [y,m]=k.split('-').map(Number);
  const d=new Date(y,m,0);                                   // day 0 of next month = last day of this one
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
}
function accountBalanceAt(a, monthEnd){
  const h=(Array.isArray(a.history)&&a.history.length)
    ? a.history.slice().sort((x,y)=>x.date.localeCompare(y.date))
    : [{date:a.asOf||'0000-01-01', balance:Number(a.balance||0)}];
  let bal=h[0].balance;                                      // before the first snapshot: carry the earliest back
  for(const s of h){ if(s.date<=monthEnd) bal=s.balance; else break; }
  return Number(bal||0);
}
function netWorthSeries(n){
  const accs=DATA.settings.accounts||[];
  return savingsSeries(n).map(s=>{
    const end=monthEndOf(s.month);
    const a=accs.reduce((t,x)=>t+accountBalanceAt(x,end),0);
    return {...s, value:s.value+a};
  });
}
