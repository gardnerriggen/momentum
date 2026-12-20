/* ---------------- OVERVIEW ---------------- */
const PRIORITY_RANK={high:0,normal:1,low:2};

function openTasksByPriority(){
  return DATA.tasks.filter(t=>!t.done).sort((a,b)=>{
    const pr=PRIORITY_RANK[a.priority||'normal']-PRIORITY_RANK[b.priority||'normal'];
    if(pr) return pr;
    const da=a.due||'9999-12-31', db=b.due||'9999-12-31';
    if(da!==db) return da<db?-1:1;
    return (a.createdAt||'')<(b.createdAt||'')?-1:1;
  });
}

function viewOverview(){
  const wk=thisWeekActivity(), act=wk.tx+wk.td;
  const mm=sums(monthTx(MONTH)), sav=savingsNow(), goal=Number(DATA.settings.savingsGoal||0);
  const savPct = goal>0 ? Math.min(100,Math.round(sav/goal*100)) : 0;
  const accTot=accountsTotal();
  const open=openTasksByPriority(), top=open.slice(0,5);
  const alerts=alertsFor(MONTH);

  return `
  <div class="banner">
    <div class="flame">${act>0?'🚀':'👋'}</div>
    <div style="flex:1;min-width:220px">
      <b>${act>0?`${act} thing${act>1?'s':''} done this week — keep it up!`:'Time for your weekly check-in'}</b>
      <p>This week: ${wk.tx} transaction${wk.tx!==1?'s':''} logged · ${wk.td} task${wk.td!==1?'s':''} completed.
         ${open.length} open task${open.length!==1?'s':''} waiting.</p>
    </div>
  </div>

  <div class="grid c2" style="margin-bottom:14px">
    <div class="card">
      <h3>Financial status</h3>
      <div class="big" style="color:${sav>=0?'var(--green)':'var(--red)'}">${usd(sav)}</div>
      <div class="sub">Savings balance${goal>0?` · goal ${usd(goal)} (${savPct}%)`:' · set a savings goal in 💰 Money'}</div>
      ${goal>0?`<div class="bar ${savPct>=100?'ok':savPct>=50?'':'warn'}" style="margin-top:8px"><i style="width:${savPct}%"></i></div>`:''}
      <div class="row" style="justify-content:space-between;margin-top:14px">
        <span>Net this month (${monthLabel(MONTH)})</span>
        <b style="color:${mm.net>=0?'var(--green)':'var(--red)'}">${mm.net>=0?'+':''}${usd(mm.net)}</b>
      </div>
      <div class="sub">${usd(mm.inc)} in · ${usd(mm.exp)} out</div>
      ${accTot?`<div class="sub" style="margin-top:8px">Other accounts ${usd(accTot)} · total savings + accounts <b>${usd(sav+accTot)}</b></div>`:''}
    </div>

    <div class="card">
      <h3>Needs attention</h3>
      ${alerts.length ? alerts.map((a,i)=>`
        <div class="alertrow">
          <div class="grow">
            <div class="row" style="justify-content:space-between;font-size:13.5px">
              <b>${esc(a.cat)} ${a.level==='over'?'over budget':'at '+a.pct+'%'}</b>
              <span class="sub">${usd(a.spent)} / ${usd(a.budget)}</span>
            </div>
            <div class="bar ${a.level==='over'?'over':'warn'}" style="margin-top:4px"><i style="width:${Math.min(100,a.pct)}%"></i></div>
          </div>
          <button class="del" onclick="dismissAlertIdx(${i})" title="Dismiss for ${monthLabel(MONTH)}">✕</button>
        </div>`).join('') + `<p class="sub" style="margin-top:8px">Dismissed alerts reset on the 1st.</p>`
      : '<div class="empty">All clear ✓</div>'}
    </div>
  </div>

  <div class="card" style="margin-bottom:14px">
    <div class="row" style="justify-content:space-between">
      <h3 style="margin-bottom:0">Today's priorities</h3>
      ${open.length>top.length?`<a href="#" class="sub" style="color:var(--accent);text-decoration:none"
        onclick="window.__taskFilter='open';setView('tasks');return false">${open.length-top.length} more open →</a>`:''}
    </div>
    ${top.map(t=>taskHTML(t)).join('') || '<div class="empty">🎉 Nothing open — add tasks in ✅ Tasks</div>'}
  </div>

  <div class="grid c2" style="margin-bottom:14px">
    <div class="card"><h3>Income vs expenses — last 6 months</h3>${sixMonthChart()}</div>
    <div class="card"><h3>Savings growth — last 6 months</h3>${savingsChart()}</div>
  </div>

  ${goalsGlanceHTML()}

  <div class="card">
    <h3>Achievements</h3>
    ${achievementsHTML()}
  </div>
  <div class="sync" id="syncNote">${db?'':'local-only mode'}</div>`;
}

function goalsGlanceHTML(){
  const cols=['immediate','short','long'].map(h=>{
    const gs=DATA.goals.filter(g=>g.horizon===h);
    const done=gs.filter(g=>g.progress>=100).length;
    const active=gs.filter(g=>g.progress<100).sort((a,b)=>b.progress-a.progress)[0];
    return `<div class="card">
      <h3><span class="dot" style="display:inline-block;width:8px;height:8px;border-radius:50%;background:${HORIZONS[h].dot};margin-right:6px"></span>${HORIZONS[h].label}</h3>
      ${active?`<div style="font-weight:700;margin-bottom:6px">${esc(active.title)}</div>
        <div class="bar"><i style="width:${active.progress}%"></i></div>
        <div class="sub" style="margin-top:4px">${active.progress}%${gs.length>1?` · ${gs.length-1} other goal${gs.length-1===1?'':'s'}`:''}</div>`
      :`<div class="empty" style="padding:8px 0">${gs.length?`All ${gs.length} goal${gs.length===1?'':'s'} complete 🎉`:'No goals yet'}</div>`}
      ${done?`<div class="sub" style="margin-top:6px">${done} complete ✓</div>`:''}
    </div>`;
  }).join('');
  return `<div class="grid c3" style="margin-bottom:14px">${cols}</div>`;
}

const AFFIRMATIONS = [
  "Every box you tick is a vote for the person you're becoming.",
  "Small moves, compounded, beat big plans abandoned.",
  "You don't need motivation today — just the next box.",
  "Money follows attention. You're paying attention.",
  "Progress isn't loud. It's this list, getting shorter.",
  "Future you is watching — and they're grateful.",
  "Discipline is choosing what you want most over what you want now.",
  "One less open loop is one more quiet night.",
  "You've done harder things than today's list.",
  "Consistency is a superpower most people never unlock.",
  "The plan doesn't need to be perfect — it needs to be alive.",
  "Show up small. Small is enough."
];

function badges(){
  const done=DATA.tasks.filter(t=>t.done).length;
  const goalsDone=DATA.goals.filter(g=>g.progress>=100).length;
  const st=streak();
  const sg=Number(DATA.settings.savingsGoal||0), sav=savingsNow();
  return [
    {glyph:'🌱', name:'First step',       unlocked:done>=1,            hint:'Complete your first task'},
    {glyph:'⚡', name:'Getting going',    unlocked:done>=10,           hint:'Complete 10 tasks'},
    {glyph:'🔥', name:'Momentum',         unlocked:done>=25,           hint:'Complete 25 tasks'},
    {glyph:'🏆', name:'Century',          unlocked:done>=100,          hint:'Complete 100 tasks'},
    {glyph:'🎯', name:'Goal getter',      unlocked:goalsDone>=1,       hint:'Finish a goal'},
    {glyph:'📅', name:'Four in a row',    unlocked:st>=4,              hint:'4-week streak'},
    {glyph:'💎', name:'Quarter strong',   unlocked:st>=12,             hint:'12-week streak'},
    {glyph:'💰', name:'Fully funded',     unlocked:sg>0&&sav>=sg,      hint:'Reach your savings goal'}
  ];
}

function achievementsHTML(){
  const all=achievements();
  const thisM=all.filter(a=>a.date&&monthKey(a.date)===MONTH).length;
  const yr=(todayISO()||'').slice(0,4);
  const thisY=all.filter(a=>a.date&&a.date.slice(0,4)===yr).length;
  const bs=badges(), unlocked=bs.filter(b=>b.unlocked).length;
  const start=new Date(new Date().getFullYear()+'-01-01T12:00:00');
  const doy=Math.floor((new Date(todayISO()+'T12:00:00')-start)/864e5);
  const aff=AFFIRMATIONS[((doy% AFFIRMATIONS.length)+AFFIRMATIONS.length)%AFFIRMATIONS.length];
  const face=all.length ? (unlocked>=4?'🏆':unlocked>=1?'🌟':'✨') : '🌱';

  return `
  <div class="celebrate">
    <div class="big-emoji">${face}</div>
    <div class="grow">
      <div class="affirm">${esc(aff)}</div>
      <div class="sub" style="margin-top:4px">${thisM} this month · ${thisY} this year · ${all.length} all time</div>
    </div>
  </div>
  <div class="badges">
    ${bs.map(b=>`<div class="badge ${b.unlocked?'':'locked'}" title="${esc(b.hint)}">
      <span class="bg">${b.glyph}</span><span>${esc(b.name)}</span></div>`).join('')}
  </div>
  ${all.length ? `<div class="achlist" style="margin-top:12px">${all.map(a=>`<div class="achrow">
    <span class="achic">${a.type==='goal'?'🎯':'✓'}</span>
    <span class="grow">${esc(a.title)}</span>
    <span class="sub">${a.date||''}</span>
  </div>`).join('')}</div>`
  : '<div class="empty">Complete a task or goal and it shows up here — latest first.</div>'}`;
}

function savingsChart(){
  const sav=savingsSeries(6), tot=netWorthSeries(6);
  const W=560,H=210,padL=52,padR=14,padT=14,padB=28;
  const vals=[...sav.map(s=>s.value),...tot.map(s=>s.value)];
  let min=Math.min(...vals), max=Math.max(...vals);
  if(max===min){ min-=1; max+=1; }
  const innerW=W-padL-padR, innerH=H-padT-padB-10;
  const x=i=>padL+(innerW*(sav.length>1?i/(sav.length-1):0));
  const y=v=>padT+innerH*(1-(v-min)/(max-min));
  const line=a=>a.map((s,i)=>`${x(i).toFixed(1)},${y(s.value).toFixed(1)}`).join(' ');
  let grid='',dots='',labels='';
  [0,0.5,1].forEach(f=>{ const v=min+(max-min)*f, yy=y(v);
    grid+=`<line x1="${padL}" y1="${yy}" x2="${W-padR}" y2="${yy}" stroke="var(--border)" stroke-dasharray="3 4"/>`+
      `<text x="6" y="${yy+4}">${usd(Math.round(v))}</text>`; });
  sav.forEach((s,i)=>{
    dots+=`<circle cx="${x(i).toFixed(1)}" cy="${y(tot[i].value).toFixed(1)}" r="3.5" style="fill:var(--accent)"/>`;
    labels+=`<text x="${x(i).toFixed(1)}" y="${H-8}" text-anchor="middle">${s.label.split(' ')[0]}</text>`;
  });
  return `<svg class="chart" viewBox="0 0 ${W} ${H}">
    ${grid}
    ${accountsTotal()?`<polyline points="${line(sav)}" fill="none" style="stroke:var(--muted)" stroke-width="1.5"
      stroke-dasharray="5 4" stroke-linejoin="round"/>`:''}
    <polyline points="${line(tot)}" fill="none" style="stroke:var(--accent)" stroke-width="2.5"
      stroke-linejoin="round" stroke-linecap="round"/>
    ${dots}${labels}
    <line x1="${padL}" y1="${padT-6}" x2="${padL+16}" y2="${padT-6}" style="stroke:var(--accent)" stroke-width="2.5"/>
    <text x="${padL+20}" y="${padT-2}">${accountsTotal()?'Savings + accounts':'Savings'}</text>
    ${accountsTotal()?`<line x1="${padL+110}" y1="${padT-6}" x2="${padL+126}" y2="${padT-6}"
      style="stroke:var(--muted)" stroke-width="1.5" stroke-dasharray="5 4"/>
      <text x="${padL+130}" y="${padT-2}">Savings only</text>`:''}
  </svg>`;
}
function sixMonthChart(){
  const months=[]; let k=MONTH;
  for(let i=0;i<6;i++){ months.unshift(k); k=shiftMonth(k,-1); }
  const rows=months.map(m=>({...sums(monthTx(m)), label:monthLabel(m)}));
  const max=Math.max(1,...rows.flatMap(r=>[r.inc,r.exp]));
  const W=560,H=200,pad=42,bw=(W-pad*2)/rows.length;
  const y=v=>H-24-(v/max)*(H-52);
  const lbl=n=>n>=1000?(n/1000).toFixed(1).replace('.0','')+'k':n;
  const accTot=accountsTotal();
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
function celebrate(){
  const colors=['#6d4aff','#16a34a','#f59e0b','#ef4444','#0ea5e9'];
  for(let i=0;i<18;i++){
    const el=document.createElement('div');
    el.className='confetti';
    el.style.left=(25+Math.random()*50)+'vw';
    el.style.background=colors[i%colors.length];
    el.style.animationDelay=(Math.random()*0.15)+'s';
    document.body.appendChild(el);
    setTimeout(()=>el.remove(),1500);
  }
}
