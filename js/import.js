/* ---------------- CSV parsing ---------------- */
function csvParse(text){
  const rows=[];let row=[],f='',q=false;
  for(let i=0;i<text.length;i++){const c=text[i];
    if(q){ if(c==='"'){ if(text[i+1]==='"'){f+='"';i++;} else q=false; } else f+=c; }
    else if(c==='"') q=true;
    else if(c===','){row.push(f);f='';}
    else if(c==='\n'||c==='\r'){ if(c==='\r'&&text[i+1]==='\n')i++;
      row.push(f);f=''; if(row.some(x=>x.trim()!==''))rows.push(row.map(x=>x.trim())); row=[]; }
    else f+=c; }
  row.push(f); if(row.some(x=>x.trim()!==''))rows.push(row.map(x=>x.trim()));
  return rows;
}
function parseBankDate(s){
  s=(s||'').trim(); let m;
  if(m=s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/)) return `${m[1]}-${String(m[2]).padStart(2,'0')}-${String(m[3]).padStart(2,'0')}`;
  if(m=s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/)) return `${m[3]}-${String(m[1]).padStart(2,'0')}-${String(m[2]).padStart(2,'0')}`;
  return null;
}

/* ---------------- transaction import ---------------- */
const IMP={};
const IMP_KW=[
  [/payroll|salary|direct\s*dep/i,'Salary'],
  [/han(n)?aford|price\s?chopper|shaws|market/i,'Groceries'],
  [/jiffy|convenience|stewart/i,'Groceries'],
  [/youtube|spotify|netflix|hulu|disney|hbo|prime\s*video/i,'Entertainment'],
  [/geico|progressive|allstate|insur/i,'Transport'],
  [/tello|verizon|comcast|xfinity|spectrum|phone|utilit|electric/i,'Utilities'],
  [/gas|shell|exxon|citgo|mobil|sunoco|fuel/i,'Transport'],
  [/killington|stowe|sugarbush|ski/i,'Entertainment'],
  [/staples|walmart|target|costco/i,'Other'],
  [/rent|mortgage|landlord/i,'Housing'],
  [/pharmacy|cvs|walgreens|doctor|clinic|dental/i,'Health'],
  [/amazo[n]/i,'Other']
];
function guessCategory(desc,isIncome){
  if(isIncome) return /payroll|salary/i.test(desc) ? DATA.categories.income[0]
    : (DATA.categories.income.includes('Other')?'Other':DATA.categories.income.slice(-1)[0]);
  for(const [re,cat] of IMP_KW) if(re.test(desc))
    return DATA.categories.expense.includes(cat)?cat:'Other';
  return DATA.categories.expense.includes('Other')?'Other':DATA.categories.expense.slice(-1)[0];
}
function impDetect(h){ const f=re=>h.findIndex(x=>re.test(x.toLowerCase()));
  return {date:f(/date/i),desc:f(/desc|memo|name|detail|transaction/i),
    debit:f(/^debit|withdraw/i),credit:f(/^credit|deposit/i),
    amount:f(/amount|^value/i),check:f(/chkref|check/i)}; }
function dupKey(t){ return `${t.acct||''}|${t.date}|${t.type}|${Math.round((t.amount||0)*100)}|${(t.note||'').toUpperCase().replace(/\s+/g,' ')}`; }

function openImport(){
  const accts=[...new Set(DATA.transactions.map(t=>t.acct).filter(Boolean))];
  $('modalBody').style.width='min(1080px,100%)';
  $('modalBody').innerHTML=`
    <h2>Import transactions</h2>
    <div class="field"><label>Account name (used for duplicate detection & history)</label>
      <input id="impAcct" list="acctList" value="${esc(accts[0]||'Checking')}">
      <datalist id="acctList">${accts.map(a=>`<option value="${esc(a)}">`).join('')}</datalist></div>
    <div class="field" style="margin:12px 0"><label>CSV file from your bank or card</label>
      <input type="file" id="impFile" accept=".csv,text/csv"></div>
    <div class="field"><label>…or paste CSV text instead</label>
      <textarea id="impPaste" rows="4" style="width:100%">${esc(IMP.paste||'')}</textarea></div>
    <div class="row" style="margin-top:14px">
      <button class="btn grow" onclick="impLoad()">Continue →</button>
      <button class="btn ghost" onclick="closeModal()">Cancel</button></div>`;
  $('modal').classList.remove('hidden');
  $('impFile').addEventListener('change',e=>{const fl=e.target.files[0];if(!fl)return;
    const r=new FileReader(); r.onload=()=>$('impPaste').value=r.result; r.readAsText(fl);});
}
function impLoad(){
  const text=$('impPaste').value.trim(); IMP.paste=text;
  if(!text) return alert('Choose a file or paste some CSV text first.');
  const rows=csvParse(text);
  if(rows.length<2) return alert('That CSV has no transaction rows.');
  IMP.raw=rows; IMP.headers=rows[0]; IMP.acct=$('impAcct').value.trim()||'Imported';
  const auto=impDetect(IMP.headers); IMP.map=auto;
  const opts=sel=>`<option value="-1">— not present —</option>`+
    IMP.headers.map((h,i)=>`<option value="${i}" ${i===sel?'selected':''}>${esc(h)}</option>`).join('');
  $('modalBody').innerHTML=`
    <h2>Check column mapping</h2>
    <p class="sub" style="margin-bottom:12px">Auto-detected for <b>${esc(IMP.acct)}</b> — adjust if needed.</p>
    <div class="grid c2">
      <div class="field"><label>Date column</label><select id="mDate">${opts(auto.date)}</select></div>
      <div class="field"><label>Description column</label><select id="mDesc">${opts(auto.desc)}</select></div>
      <div class="field"><label>Debit / withdrawal column</label><select id="mDebit">${opts(auto.debit)}</select></div>
      <div class="field"><label>Credit / deposit column</label><select id="mCredit">${opts(auto.credit)}</select></div>
      <div class="field"><label>Single amount column (if no debit/credit)</label><select id="mAmount">${opts(auto.amount)}</select></div>
      <div class="field"><label>Check number column (optional)</label><select id="mCheck">${opts(auto.check)}</select></div>
    </div>
    <div class="field" style="margin-top:10px"><label>If using a single amount column with no minus signs, positive values are:</label>
      <div class="row"><label class="sub"><input type="radio" name="pos" value="expense" checked> Expenses</label>
      <label class="sub"><input type="radio" name="pos" value="income"> Income</label></div></div>
    <div class="row" style="margin-top:14px">
      <button class="btn grow" onclick="impPreview();impShowRows()">Preview →</button>
      <button class="btn ghost" onclick="openImport()">Back</button></div>`;
}
function impPreview(){
  const g=id=>Number($(id).value); const map={date:g('mDate'),desc:g('mDesc'),debit:g('mDebit'),
    credit:g('mCredit'),amount:g('mAmount'),check:g('mCheck')};
  IMP.map=map;
  const posAs=document.querySelector('input[name=pos]:checked').value;
  if(map.date<0) return alert('A date column is required.');
  const rows=[];
  for(let i=1;i<IMP.raw.length;i++){ const r=IMP.raw[i];
    const date=parseBankDate(r[map.date]); if(!date) continue;
    let amount=0,type=null;
    if(map.debit>=0&&r[map.debit]){amount=parseFloat(r[map.debit].replace(/[,$\s]/g,''));type='expense';}
    else if(map.credit>=0&&r[map.credit]){amount=parseFloat(r[map.credit].replace(/[,$\s]/g,''));type='income';}
    else if(map.amount>=0){const v=parseFloat(r[map.amount].replace(/[,$\s]/g,''));
      if(v>0||v<0){amount=Math.abs(v);type=v<0?'expense':posAs;}}
    if(!type||!(amount>0)) continue;
    let desc=(r[map.desc]||'').replace(/\s+/g,' ').trim();
    if(map.check>=0&&r[map.check]) desc+=` (check ${r[map.check]})`;
    rows.push({date,amount:Math.round(amount*100)/100,type,desc,category:guessCategory(desc,type==='income'),include:true});
  }
  if(!rows.length){ IMP.rows2=[]; IMP.dupCount=0; return; }
  const exist=new Set(); DATA.transactions.forEach(t=>{ exist.add(dupKey(t)); if(t.srcKey) exist.add(t.srcKey); });
  const seen=new Set(); let dups=0;
  rows.forEach(r=>{ r.srcKey=dupKey({acct:IMP.acct,date:r.date,type:r.type,amount:r.amount,note:r.desc});
    r.dup=exist.has(r.srcKey)||seen.has(r.srcKey); if(r.dup){dups++;r.include=false;} seen.add(r.srcKey); });
    r.dup=exist.has(k)||seen.has(k); if(r.dup){dups++;r.include=false;} seen.add(k); });
  IMP.rows2=rows; IMP.dupCount=dups;
}
function impShowRows(){
  const rows=IMP.rows2;
  $('modalBody').innerHTML=`
    <h2>Review before saving</h2>
    <p class="sub" style="margin-bottom:12px">Fix categories, flip income/expense, untick anything you don't want.
      Duplicates are already unchecked.</p>
    <div class="imp-scroll">
      <div class="imp-head"><span></span><span>Date</span><span>Description</span>
        <span>Amount</span><span>Category</span><span></span></div>
      ${rows.map((r,i)=>`
      <div class="imp-row ${r.include?'':'off'}" id="ir-${i}">
        <input type="checkbox" ${r.include?'checked':''} onchange="impToggle(${i})">
        <span>${r.date.slice(5)}</span>
        <span class="imp-desc" title="${esc(r.desc)}">${esc(r.desc)}</span>
                <span class="amt ${r.type==='income'?'in':'out'}">${r.type==='income'?'+':'−'}${usd(r.amount)}
          <button class="flip" onclick="impFlip(${i})" title="Switch income/expense">${r.type==='income'?'→exp':'→inc'}</button>
          ${r.type==='expense'&&!r.isSplit?`<button class="flip" onclick="impSplit(${i})" title="Split out pocket money">✂</button>`:''}</span>
        <select onchange="impCat(${i},this.value)" style="padding:4px 6px;font-size:12px">
          ${DATA.categories[r.type].map(c=>`<option ${c===r.category?'selected':''}>${esc(c)}</option>`).join('')}</select>
        <span class="dupflag" title="Already in your records (same account, date, amount, description)">${r.dup?'⚠ dup':''}</span>
      </div>`).join('')||'<div class="empty">No transactions found — check the column mapping.</div>'}
    </div>
    <p class="sub" style="margin:10px 0" id="impCount"></p>
    <div class="row">
      <button class="btn grow" onclick="impSave()">Save selected</button>
      <button class="btn ghost" onclick="impLoad()">Back to mapping</button></div>`;
  impUpdateCount();
}
function impToggle(i){ const r=IMP.rows2[i]; r.include=!r.include;
  $('ir-'+i).classList.toggle('off',!r.include); impUpdateCount(); }
function impFlip(i){ const r=IMP.rows2[i]; r.type=r.type==='income'?'expense':'income';
  r.category=guessCategory(r.desc,r.type==='income'); impShowRows(); }
function impCat(i,v){ IMP.rows2[i].category=v; }
function impUpdateCount(){ const n=IMP.rows2.filter(r=>r.include).length;
  $('impCount').textContent=`${n} to import · ${IMP.dupCount} duplicate${IMP.dupCount!==1?'s':''} auto-skipped · ${IMP.rows2.length-n} unchecked`; }
function impSave(){
  const sel=IMP.rows2.filter(r=>r.include);
  sel.forEach(r=>DATA.transactions.push({id:uid(),date:r.date,type:r.type,
    category:r.category,amount:r.amount,note:r.desc,acct:IMP.acct,srcKey:r.srcKey}));
  closeModal(); queueSave(); VIEW='money'; render();
  alert(`Imported ${sel.length} transaction${sel.length!==1?'s':''} to "${IMP.acct}"${IMP.dupCount?` (${IMP.dupCount} duplicates skipped)`:''}.`);
}

/* ---------------- budget worksheet import ---------------- */
const BUD={rows:[],total:null};
function impSplit(i){
  const r=IMP.rows2[i]; if(!r||r.type!=='expense') return;
  const v=prompt(`Split out how much of ${usd(r.amount)} to Pocket money?`, Math.min(r.amount,40));
  if(v==null) return;
  const amt=Math.round((parseFloat(v)||0)*100)/100;
  if(!(amt>0)||amt>=r.amount) return alert('Enter an amount greater than 0 and less than the full amount.');
  const part={date:r.date, amount:amt, type:'expense', desc:r.desc+' (cash back)', category:'Pocket money',
    include:r.include, dup:r.dup, srcKey:r.srcKey, isSplit:true};
  r.amount=Math.round((r.amount-amt)*100)/100; r.isSplit=true;
  IMP.rows2.splice(i+1,0,part);
  impShowRows();
}
function openBudgetImport(){
  $('modalBody').style.width='min(1080px,100%)';
  $('modalBody').innerHTML=`
    <h2>Import budget worksheet</h2>
    <p class="sub" style="margin-bottom:12px">Load your monthly budget from a CSV with
      <b>Category, Amount, Type, Notes</b> columns. Each row becomes a budget target —
      existing categories are updated, new ones are added to your expense categories.</p>
    <div class="field"><label>Budget CSV file</label>
      <input type="file" id="budFile" accept=".csv,text/csv"></div>
    <div class="field" style="margin-top:10px"><label>…or paste CSV text instead</label>
      <textarea id="budPaste" rows="6" style="width:100%" placeholder="Category,Amount,Type,Notes"></textarea></div>
    <div class="row" style="margin-top:14px">
      <button class="btn grow" onclick="budLoad()">Continue →</button>
      <button class="btn ghost" onclick="closeModal()">Cancel</button></div>`;
  $('modal').classList.remove('hidden');
  $('budFile').addEventListener('change',e=>{const fl=e.target.files[0];if(!fl)return;
    const r=new FileReader(); r.onload=()=>$('budPaste').value=r.result; r.readAsText(fl);});
}
function budLoad(){
  const text=$('budPaste').value.trim();
  if(!text) return alert('Choose a file or paste CSV text first.');
  const raw=csvParse(text);
  if(raw.length<2) return alert('That CSV has no budget rows.');
  const hdr=raw[0].map(h=>h.toLowerCase());
  const ci=re=>hdr.findIndex(h=>re.test(h));
  const cCat=ci(/categ/), cAmt=ci(/amount/), cType=ci(/type/), cNote=ci(/note/);
  if(cCat<0||cAmt<0) return alert('The CSV needs at least Category and Amount columns.');
  BUD.rows=[]; BUD.total=null;
  for(let i=1;i<raw.length;i++){ const r=raw[i];
    const name=(r[cCat]||'').trim(); if(!name) continue;
    const amt=parseFloat((r[cAmt]||'').replace(/[$, ]/g,''));
    if(/^total/i.test(name)){ if(amt>0) BUD.total=amt; continue; }
    if(!(amt>0)) continue;
    BUD.rows.push({name,amount:Math.round(amt*100)/100,
      type:(cType>=0&&r[cType])||'', notes:(cNote>=0&&r[cNote])||'', include:true});
  }
  if(!BUD.rows.length) return alert('No budget rows found in that CSV.');
  budShowRows();
}
function budShowRows(){
  $('modalBody').innerHTML=`
    <h2>Review budget before importing</h2>
    <p class="sub" style="margin-bottom:12px">Rename, retarget or untick rows. Types and notes are kept
      for reference on each budget line.</p>
    <div class="imp-scroll" style="max-height:50vh">
      <div class="bud-head"><span></span><span>Category</span><span>Amount ($)</span><span>Type</span><span>Notes</span></div>
      ${BUD.rows.map((r,i)=>`
      <div class="bud-row ${r.include?'':'off'}" id="br-${i}">
        <input type="checkbox" ${r.include?'checked':''} onchange="budToggle(${i})">
        <input value="${esc(r.name)}" onchange="BUD.rows[${i}].name=this.value.trim();budCount()" style="padding:4px 6px;font-size:13px">
        <input type="number" min="0" step="0.01" value="${r.amount}" onchange="BUD.rows[${i}].amount=Number(this.value)||0;budCount()" style="padding:4px 6px;font-size:13px">
        <span class="sub">${esc(r.type)}</span>
        <span class="sub" title="${esc(r.notes)}">${esc(r.notes)}</span>
      </div>`).join('')}
    </div>
    <p class="sub" style="margin:10px 0" id="budCount"></p>
    <div class="row">
      <button class="btn grow" onclick="budSave()">Import budget</button>
      <button class="btn ghost" onclick="openBudgetImport()">Back</button></div>`;
  budCount();
}
function budToggle(i){ BUD.rows[i].include=!BUD.rows[i].include;
  $('br-'+i).classList.toggle('off',!BUD.rows[i].include); budCount(); }
function budCount(){
  const inc=BUD.rows.filter(r=>r.include);
  const sum=inc.reduce((a,r)=>a+Number(r.amount||0),0);
  $('budCount').textContent=`${inc.length} categor${inc.length===1?'y':'ies'} · total ${usd(sum)}`+
    (BUD.total?` · worksheet total ${usd(BUD.total)}${Math.abs(sum-BUD.total)>0.5?' — differs':''}`:'');
}
function budSave(){
  const inc=BUD.rows.filter(r=>r.include&&r.name);
  if(!inc.length) return alert('Nothing selected to import.');
  if(!DATA.settings.budgetMeta) DATA.settings.budgetMeta={};
  inc.forEach(r=>{
    if(!DATA.categories.expense.includes(r.name)) DATA.categories.expense.push(r.name);
    DATA.settings.budgets[r.name]=r.amount;
    DATA.settings.budgetMeta[r.name]={type:r.type,notes:r.notes};
  });
  closeModal(); queueSave(); VIEW='money'; render();
  alert(`Budget imported: ${inc.length} categories, ${usd(inc.reduce((a,r)=>a+r.amount,0))}/month.`);
}
