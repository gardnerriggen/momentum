/* ---------------- MONEY ---------------- */
function viewMoney(){
  const R=window.__range||{from:'',to:'',acct:''};
  const R_on=R.from||R.to||R.acct;
  const base=R_on?DATA.transactions:monthTx(MONTH);
  const list=base.filter(t=>(!R.from||t.date>=R.from)&&(!R.to||t.date<=R.to)&&(!R.acct||t.acct===R.acct))
    .sort((a,b)=>b.date.localeCompare(a.date));
  const s=R_on?sums(list):sums(monthTx(MONTH));
  const cats=R_on?list.filter(t=>t.type==='expense').reduce((m,t)=>(m[t.category]=(m[t.category]||0)+t.amount,m),{}):spentByCat(MONTH);
  const budgets=DATA.settings.budgets;
  const sav=savingsNow(), goal=Number(DATA.settings.savingsGoal||0);
  const savPct=goal>0?Math.min(100,Math.round(sav/goal*100)):0;
  const expTotal=Object.values(cats).reduce((a,b)=>a+b,0)||1;
  const accts=[...new Set(DATA.transactions.map(t=>t.acct).filter(Boolean))];
  const meta=DATA.settings.budgetMeta||{};

  return `
  <div class="row" style="margin-bottom:14px">
    <button class="btn ghost sm" onclick="MONTH=shiftMonth(MONTH,-1);render()">‹</button>
    <div class="chip">${monthLabel(MONTH)}</div>
    <button class="btn ghost sm" onclick="MONTH=shiftMonth(MONTH,1);render()">›</button>
    <div class="spacer"></div>
    <button class="btn sm" onclick="openImport()">⬆ Import CSV</button>
  </div>

  <div class="card" style="margin-bottom:14px">
    <h3>Date range / account filter</h3>
    <div class="row">
      <input type="date" id="rFrom" value="${R.from}" title="From">
      <input type="date" id="rTo" value="${R.to}" title="To">
      <select id="rAcct">
        <option value="">All accounts</option>
        ${accts.map(a=>`<option value="${esc(a)}" ${a===R.acct?'selected':''}>${esc(a)}</option>`).join('')}
      </select>
      <button class="btn sm" onclick="applyRange()">Apply</button>
      <button class="btn ghost sm" onclick="window.__range=null;render()">Reset</button>
    </div>
    <p class="sub" style="margin-top:6px">When a filter is active, the cards, list and category breakdown cover the selected range instead of the single month.</p>
  </div>

  <div class="grid c3" style="margin-bottom:14px">
    <div class="card"><h3>Income</h3><div class="big" style="color:var(--green)">${usd(s.inc)}</div></div>
    <div class="card"><h3>Expenses</h3><div class="big" style="color:var(--red)">${usd(s.exp)}</div></div>
    <div class="card"><h3>Net ${R_on?'in range':'this month'}</h3><div class="big" style="color:${s.net>=0?'var(--green)':'var(--red)'}">${usd(s.net)}</div></div>
  </div>

  <div class="card" style="margin-bottom:14px">
    <h3>Add a transaction</h3>
    <div class="row">
      <input type="date" id="txDate" value="${todayISO()}" style="min-width:150px">
      <select id="txType" onchange="fillCats()" style="min-width:110px">
        <option value="expense">Expense</option><option value="income">Income</option>
      </select>
      <select id="txCat" class="grow"></select>
      <input type="number" id="txAmt" placeholder="Amount $" min="0" step="0.01" style="min-width:110px">
      <input type="text" id="txNote" placeholder="Note (optional)" class="grow">
      <button class="btn sm" onclick="addTx()">Add</button>
    </div>
  </div>

  <div class="grid c2" style="margin-bottom:14px">
    <div class="card">
      <h3>${R_on?`${list.length} transaction${list.length!==1?'s':''} — ${R.from||'beginning'} to ${R.to||'today'}`:`Transactions — ${monthLabel(MONTH)}`}</h3>
      ${list.map(t=>`<div class="tx">
        <span class="sub" style="min-width:74px">${t.date.slice(5)}</span>
        <div class="grow">
          <select class="catpick" onchange="quickCat('${t.id}',this.value)" title="Click to change category">
            ${DATA.categories[t.type].map(c=>`<option ${c===t.category?'selected':''}>${esc(c)}</option>`).join('')}
            ${DATA.categories[t.type].includes(t.category)?'':`<option selected>${esc(t.category)}</option>`}
          </select>
          ${t.note?` <span class="sub">· ${esc(t.note)}</span>`:''}${t.acct?` <span class="sub">[${esc(t.acct)}]</span>`:''}
        </div>
        <span class="amt ${t.type==='income'?'in':'out'}">${t.type==='income'?'+':'−'}${usd(t.amount)}</span>
        <button class="del" onclick="editTx('${t.id}')" title="Edit">✎</button>
        <button class="del" onclick="delTx('${t.id}')" title="Delete">✕</button>
      </div>`).join('') || '<div class="empty">Nothing matches the current filter/month.<br>Use ⬆ Import CSV or add by hand above.</div>'}
    </div>
    <div class="card">
      <h3>Where it went — by category</h3>
      ${Object.entries(cats).sort((a,b)=>b[1]-a[1]).map(([c,v])=>`
        <div style="margin-bottom:9px;font-size:13px">
          <div class="row" style="justify-content:space-between"><span>${esc(c)}</span>
            <span class="sub">${usd(v)} · ${Math.round(v/expTotal*100)}%</span></div>
          <div class="bar" style="margin-top:3px"><i style="width:${Math.round(v/expTotal*100)}%"></i></div>
        </div>`).join('') || '<div class="empty">No expenses logged this month</div>'}
    </div>
  </div>

  <div class="card" style="margin-bottom:14px">
    <div class="row" style="justify-content:space-between">
      <h3 style="margin-bottom:0">Monthly budgets (edit targets anytime)</h3>
      <span class="row" style="gap:6px">
        <button class="btn ghost sm" onclick="openBudgetImport()">⬆ Import budget</button>
        <button class="btn ghost sm" onclick="openCatModal()">⚙️ Categories</button>
      </span>
    </div>
    <div class="grid c2" style="margin-top:12px">
            ${DATA.categories.expense.filter(c=>!isTransferCat(c)).map(c=>{ const spent=cats[c]||0, b=Number(budgets[c]||0);
        const pct=b>0?Math.min(150,Math.round(spent/b*100)):0;
        const m=meta[c];
        return `<div style="margin-bottom:10px">
          <div class="row" style="justify-content:space-between;font-size:13.5px">
            <span title="${m?esc((m.type||'')+' — '+(m.notes||'')):''}">${esc(c)}${m&&m.type?` <span class="sub" style="font-size:11px">${esc(m.type)}</span>`:''}</span>
            <span class="row" style="gap:6px"><span style="color:${pct>100?'var(--red)':pct>=75?'var(--amber)':'var(--muted)'}">${usd(spent)}</span>
            of <input type="number" value="${b||''}" placeholder="$" min="0" style="width:86px;padding:3px 6px;font-size:13px"
              onchange="setBudget('${esc(c)}',this.value)"></span>
          </div>
          <div class="bar ${pct>100?'over':pct>=75?'warn':b>0?'ok':''}" style="margin-top:4px"><i style="width:${Math.min(100,pct)}%"></i></div>
        </div>`;
      }).join('')}
    </div>
  </div>

  <div class="card">
    <h3>Savings goal</h3>
    <div class="row">
      <div class="field grow"><label>Starting savings balance</label>
        <input type="number" min="0" step="0.01" value="${DATA.settings.startingSavings||''}"
          onchange="setSetting('startingSavings',this.value)"></div>
      <div class="field grow"><label>Savings goal</label>
        <input type="number" min="0" step="0.01" value="${goal||''}"
          onchange="setSetting('savingsGoal',this.value)"></div>
    </div>
    <div style="margin-top:14px" class="row">
      <span>Current savings: <b style="color:var(--green)">${usd(sav)}</b>
      ${goal>0?` — <b>${savPct}%</b> of ${usd(goal)}`:' (set a goal above)'}</span>
    </div>
    ${goal>0?`<div class="bar ${savPct>=100?'ok':''}" style="margin-top:8px"><i style="width:${savPct}%"></i></div>`:''}
            <p class="sub" style="margin-top:8px">Savings = starting balance + all logged income − all logged expenses. Pocket-money withdrawals aren't spending — log what the cash buys as expenses and totals stay right.</p>
    ${pocketOut(R_on?list:monthTx(MONTH))?`<p class="sub" style="margin-top:4px">💵 Pocket money taken out this ${R_on?'range':'month'}: <b>${usd(pocketOut(R_on?list:monthTx(MONTH)))}</b></p>`:''}
  </div>

  <div class="card" style="margin-top:14px">
    <h3>Other accounts (manual balances)</h3>
    <p class="sub" style="margin-bottom:10px">Balances you check yourself — retirement, investments. Update them whenever you like; they show on the Overview chart.</p>
    ${(DATA.settings.accounts||[]).map(a=>`<div class="row" style="margin-bottom:8px">
      <input value="${esc(a.name)}" onchange="acctField('${a.id}','name',this.value)" style="min-width:130px" class="grow">
      <input type="number" min="0" step="0.01" value="${a.balance}" onchange="acctField('${a.id}','balance',this.value)"
        style="width:120px" title="Current balance">
      <span class="sub" style="min-width:96px">as of ${esc(a.asOf||'—')}</span>
      <button class="del" onclick="delAccount('${a.id}')" title="Remove account">✕</button>
    </div>`).join('')}
    <div class="row">
      <input id="acctName" placeholder="Account name (e.g. Roth IRA)" class="grow">
      <input id="acctBal" type="number" min="0" step="0.01" placeholder="Balance $" style="width:130px">
      <button class="btn sm" onclick="addAccount()">Add account</button>
    </div>
  </div>
  <div class="sync" id="syncNote">${db?'':'local-only mode'}</div>`;
}

function addAccount(){
  const name=$('acctName').value.trim();
  if(!name) return alert('Give the account a name.');
  const bal=Math.round((parseFloat($('acctBal').value)||0)*100)/100;
  (DATA.settings.accounts||(DATA.settings.accounts=[])).push({
    id:uid(), name, balance:bal, asOf:todayISO(),
    history:[{date:todayISO(), balance:bal}]
  });
  queueSave(); render();
}
function acctField(id,k,v){
  const a=(DATA.settings.accounts||[]).find(x=>x.id===id); if(!a)return;
  if(k==='balance'){
    a.balance=Number(v)||0; a.asOf=todayISO();
    a.history=Array.isArray(a.history)?a.history:[];
    const last=a.history[a.history.length-1];
    if(last && last.date===a.asOf) last.balance=a.balance;   // one snapshot per day
    else a.history.push({date:a.asOf, balance:a.balance});
  } else a.name=v.trim()||a.name;
  queueSave(); render();
}
function delAccount(id){
  const a=(DATA.settings.accounts||[]).find(x=>x.id===id);
  if(!confirm('Remove account "'+(a?a.name:'')+'" from the dashboard? (Your bank still has it — this only removes it here.)')) return;
  DATA.settings.accounts=DATA.settings.accounts.filter(x=>x.id!==id);
  queueSave(); render();
}
function fillCats(){
  const type=$('txType').value;
  $('txCat').innerHTML=DATA.categories[type].map(c=>`<option>${esc(c)}</option>`).join('');
}
function addTx(){
  const amt=parseFloat($('txAmt').value);
  if(!(amt>0)) return alert('Enter an amount greater than 0.');
  DATA.transactions.push({id:uid(),date:$('txDate').value||todayISO(),type:$('txType').value,
    category:$('txCat').value,amount:Math.round(amt*100)/100,note:$('txNote').value.trim(),
    acct:'Manual'});
  $('txAmt').value=''; $('txNote').value=''; queueSave(); render();
}
function delTx(id){ DATA.transactions=DATA.transactions.filter(t=>t.id!==id); queueSave(); render(); }
function quickCat(id, cat){
  const t=DATA.transactions.find(x=>x.id===id); if(!t)return;
  t.category=cat; queueSave(); render();
}
function setBudget(cat,val){ DATA.settings.budgets[cat]=Number(val)||0; queueSave(); render(); }
function setSetting(k,val){ DATA.settings[k]=Number(val)||0; queueSave(); render(); }

/* ---------------- range filter ---------------- */
function applyRange(){ window.__range={from:$('rFrom').value,to:$('rTo').value,acct:$('rAcct').value}; render(); }

/* ---------------- transaction editor ---------------- */
function editTx(id){
  const t=DATA.transactions.find(x=>x.id===id); if(!t)return;
  $('modalBody').innerHTML=`
    <h2>Edit transaction</h2>
    <div class="row">
      <div class="field"><label>Type</label>
        <select id="eType" onchange="eFillCats()">
          <option value="expense" ${t.type==='expense'?'selected':''}>Expense</option>
          <option value="income" ${t.type==='income'?'selected':''}>Income</option></select></div>
      <div class="field grow"><label>Category</label><select id="eCat"></select></div>
    </div>
    <div class="row" style="margin-top:10px">
      <div class="field"><label>Date</label><input type="date" id="eDate" value="${t.date}"></div>
      <div class="field"><label>Amount ($)</label><input type="number" id="eAmt" value="${t.amount}" min="0" step="0.01"></div>
      <div class="field grow"><label>Account</label><input id="eAcct" value="${esc(t.acct||'Manual')}"></div>
    </div>
    <div class="field" style="margin-top:10px"><label>Note</label><input id="eNote" value="${esc(t.note||'')}"></div>
    <div class="row" style="margin-top:16px">
      <button class="btn grow" onclick="saveEditTx('${id}')">Save</button>
      <button class="btn ghost" onclick="closeModal()">Cancel</button>
    </div>`;
  eFillCats(t.category);
  $('modal').classList.remove('hidden');
}
function eFillCats(sel){
  const type=$('eType').value;
  $('eCat').innerHTML=DATA.categories[type].map(c=>`<option ${c===sel?'selected':''}>${esc(c)}</option>`).join('');
}
function saveEditTx(id){
  const t=DATA.transactions.find(x=>x.id===id); if(!t)return;
  const amt=parseFloat($('eAmt').value);
  if(!(amt>0)) return alert('Enter an amount greater than 0.');
  t.type=$('eType').value; t.category=$('eCat').value;
  t.date=$('eDate').value||t.date; t.amount=Math.round(amt*100)/100;
  t.note=$('eNote').value.trim(); t.acct=$('eAcct').value.trim()||t.acct;
  closeModal(); queueSave(); render();
}

/* ---------------- category manager ---------------- */
function openCatModal(){
  $('modalBody').innerHTML=`
    <h2>Manage categories</h2>
    <p class="sub" style="margin-bottom:12px">Add or remove the categories offered when logging income and expenses.</p>
    <div class="row" style="margin-bottom:12px">
      <select id="catType" onchange="renderCatList()" style="min-width:110px">
        <option value="expense">Expense</option><option value="income">Income</option>
      </select>
      <input type="text" id="catName" placeholder="e.g. Subscriptions" class="grow"
        onkeydown="if(event.key==='Enter')addCat()">
      <button class="btn sm" onclick="addCat()">Add</button>
    </div>
    <div id="catList"></div>
    <div class="row" style="margin-top:16px">
      <button class="btn grow" onclick="closeModal()">Done</button>
    </div>`;
  renderCatList();
  $('modal').classList.remove('hidden');
  setTimeout(()=>{ const el=$('catName'); if(el)el.focus(); },50);
}
function renderCatList(){
  const type=$('catType').value;
  $('catList').innerHTML=DATA.categories[type].map((c,i)=>{
    const used=DATA.transactions.filter(t=>t.category===c).length;
    return `<div class="tx">
      <div class="grow"><b>${esc(c)}</b> <span class="sub">· ${used} transaction${used!==1?'s':''}</span></div>
      <button class="del" onclick="delCat(${i})" title="Remove category">✕</button>
    </div>`;
  }).join('') || '<div class="empty">No categories yet</div>';
}
function addCat(){
  const name=$('catName').value.trim();
  if(!name) return alert('Give the category a name.');
  const type=$('catType').value;
  if(DATA.categories[type].some(c=>c.toLowerCase()===name.toLowerCase()))
    return alert('That category already exists.');
  DATA.categories[type].push(name);
  if(type==='expense' && !(name in DATA.settings.budgets)) DATA.settings.budgets[name]=0;
  $('catName').value=''; queueSave(); renderCatList();
}
function delCat(i){
  const type=$('catType').value;
  const name=DATA.categories[type][i];
  const used=DATA.transactions.filter(t=>t.category===name).length;
  const msg = used
    ? `Remove "${name}" from the category list?\n\nIt has ${used} logged transaction${used!==1?'s':''}. They'll keep the "${name}" label and stay in your history, but the category won't appear in menus or budgets anymore.`
    : `Remove "${name}" from the category list?`;
  if(!confirm(msg)) return;
  DATA.categories[type].splice(i,1);
  if(type==='expense') delete DATA.settings.budgets[name];
  queueSave(); renderCatList();
}
