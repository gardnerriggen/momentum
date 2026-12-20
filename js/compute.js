/* ---------------- derived numbers ---------------- */
function monthTx(k){ return DATA.transactions.filter(t=>monthKey(t.date)===k); }
function sums(list){ const inc=list.filter(t=>t.type==='income').reduce((a,t)=>a+t.amount,0);
  const exp=list.filter(t=>t.type==='expense').reduce((a,t)=>a+t.amount,0);
  return {inc,exp,net:inc-exp}; }
function savingsNow(){ const s=sums(DATA.transactions);
  return Number(DATA.settings.startingSavings||0)+s.net; }
function spentByCat(k){ const m={};
  monthTx(k).filter(t=>t.type==='expense').forEach(t=>m[t.category]=(m[t.category]||0)+t.amount);
  return m; }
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
