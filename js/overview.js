/* ---------------- OVERVIEW ---------------- */
function viewOverview(){
  const wk=thisWeekActivity(), act=wk.tx+wk.td;
  const mm=sums(monthTx(MONTH)), sav=savingsNow(), goal=Number(DATA.settings.savingsGoal||0);
  const savPct = goal>0 ? Math.min(100,Math.round(sav/goal*100)) : 0;
  const openTasks = DATA.tasks.filter(t=>!t.done);
  const topGoals = {immediate:[],short:[],long:[]};
  DATA.goals.forEach(g=>{ if(topGoals[g.horizon]) topGoals[g.horizon].push(g); });
  Object.values(topGoals).forEach(a=>a.sort((x,y)=>y.progress-x.progress));

  return `
  <div class="banner">
    <div class="flame">${act>0?'🚀':'👋'}</div>
    <div style="flex:1;min-width:220px">
      <b>${act>0?`${act} thing${act>1?'s':''} done this week — keep it up!`:'Time for your weekly check-in'}</b>
      <p>This week: ${wk.tx} transaction${wk.tx!==1?'s':''} logged · ${wk.td} task${wk.td!==1?'s':''} completed.
         ${openTasks.length} open task${openTasks.length!==1?'s':''} waiting.</p>
    </div>
  </div>

  <div class="grid c3" style="margin-bottom:14px">
    <div class="card"><h3>Savings</h3>
      <div class="big" style="color:${sav>=0?'var(--green)':'var(--red)'}">${usd(sav)}</div>
      <div class="sub">${goal>0?`Goal: ${usd(goal)} · ${savPct}%`:'Set a savings goal in 💰 Money'}</div>
      ${goal>0?`<div class="bar ${savPct>=100?'ok':savPct>=50?'':'warn'}" style="margin-top:8px"><i style="width:${savPct}%"></i></div>`:''}
    </div>
    <div class="card"><h3>This month (${monthLabel(MONTH)})</h3>
      <div class="big">${usd(mm.net)}</div>
      <div class="sub">net · ${usd(mm.inc)} in / ${usd(mm.exp)} out</div>
    </div>
    <div class="card"><h3>Budget watch</h3>
      ${budgetAlertsHTML()}
    </div>
  </div>

  <div class="card" style="margin-bottom:14px">
    <h3>Income vs expenses — last 6 months</h3>
    ${sixMonthChart()}
  </div>

  <div class="grid c2">
    <div class="card"><h3>Closest goals</h3>
      ${['immediate','short','long'].map(h=>{
        const g=topGoals[h][0];
        return g ? `<div style="margin-bottom:10px">
          <div class="row" style="justify-content:space-between;font-size:13.5px">
            <span class="tag ${g.priority}" style="margin-right:6px">${HORIZONS[h].label.split(' ')[0]}</span>
            <span style="flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(g.title)}</span>
            <b>${g.progress}%</b></div>
          <div class="bar ${g.progress>=100?'ok':''}" style="margin-top:4px"><i style="width:${g.progress}%"></i></div>
        </div>`:'';
      }).join('') || '<div class="empty">No goals yet — add some in 🎯 Goals</div>'}
    </div>
    <div class="card"><h3>Next up</h3>
      ${openTasks.slice(0,5).map(t=>taskHTML(t)).join('') || '<div class="empty">All clear! Add tasks in ✅ Tasks</div>'}
    </div>
  </div>
  <div class="sync" id="syncNote">${db?'':'local-only mode'}</div>`;
}

function budgetAlertsHTML(){
  const cats=spentByCat(MONTH), budgets=DATA.settings.budgets;
  const rows=Object.entries(cats).map(([c,v])=>({c,v,b:budgets[c]||0}))
    .filter(r=>r.b>0).sort((a,b)=>(b.v/b.b)-(a.v/a.b)).slice(0,4);
  if(!rows.length) return '<div class="empty">Log expenses with budgets to see alerts here</div>';
  return rows.map(r=>{ const p=Math.min(150,Math.round(r.v/r.b*100));
    return `<div style="margin-bottom:8px;font-size:13px"><div class="row" style="justify-content:space-between">
      <span>${esc(r.c)}</span><span style="color:${p>100?'var(--red)':p>=75?'var(--amber)':'var(--muted)'}">${usd(r.v)} / ${usd(r.b)}</span>
      </div><div class="bar ${p>100?'over':p>=75?'warn':'ok'}" style="margin-top:3px"><i style="width:${Math.min(100,p)}%"></i></div></div>`;
  }).join('');
}

function sixMonthChart(){
  const months=[]; let k=MONTH;
  for(let i=0;i<6;i++){ months.unshift(k); k=shiftMonth(k,-1); }
  const rows=months.map(m=>({...sums(monthTx(m)), label:monthLabel(m)}));
  const max=Math.max(1,...rows.flatMap(r=>[r.inc,r.exp]));
  const W=560,H=200,pad=42,bw=(W-pad*2)/rows.length;
  const y=v=>H-24-(v/max)*(H-52);
  const lbl=n=>n>=1000?(n/1000).toFixed(1).replace('.0','')+'k':n;
  let bars='',labels='',axis='';
  rows.forEach((r,i)=>{
    const x=pad+i*bw;
    bars+=`<rect x="${x+bw*0.12}" y="${y(r.inc)}" width="${bw*0.34}" height="${H-24-y(r.inc)}" rx="3" style="fill:var(--green)"/>`;
    bars+=`<rect x="${x+bw*0.52}" y="${y(r.exp)}" width="${bw*0.34}" height="${H-24-y(r.exp)}" rx="3" style="fill:var(--red)"/>`;
    labels+=`<text x="${x+bw/2}" y="${H-8}" text-anchor="middle">${r.label.split(' ')[0]}</text>`;
  });
  for(let i=0;i<=3;i++){ const v=max/3*i; axis+=`<text x="6" y="${y(v)+4}">${lbl(Math.round(v))}</text>
    <line x1="${pad-6}" y1="${y(v)}" x2="${W-6}" y2="${y(v)}" stroke="var(--border)" stroke-dasharray="3 4"/>`; }
  return `<svg class="chart" viewBox="0 0 ${W} ${H}">
    ${axis}${bars}${labels}
    <rect x="${pad}" y="${H-44}" width="9" height="9" rx="2" style="fill:var(--green)"/><text x="${pad+14}" y="${H-36}">Income</text>
    <rect x="${pad+70}" y="${H-44}" width="9" height="9" rx="2" style="fill:var(--red)"/><text x="${pad+84}" y="${H-36}">Expenses</text>
  </svg>`;
}
