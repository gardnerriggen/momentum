/* ---------------- GOALS ---------------- */
function viewGoals(){
  return ['immediate','short','long'].map(h=>{
    const gs=DATA.goals.filter(g=>g.horizon===h)
      .sort((a,b)=>({high:0,medium:1,low:2}[a.priority])-({high:0,medium:1,low:2}[b.priority])||b.progress-a.progress);
    return `<div class="gsec">
      <h2><span class="dot" style="background:${HORIZONS[h].dot}"></span>${HORIZONS[h].label}</h2>
      <div class="gcards">${gs.map(goalHTML).join('') ||
        `<div class="card empty">Nothing here yet — a goal for this horizon keeps the others honest. <b><a href="#" onclick="openGoalModal(null,'${h}');return false" style="color:var(--accent)">Add one</a></b></div>`}
      </div>
      <div style="margin-top:10px"><button class="btn ghost sm" onclick="openGoalModal(null,'${h}')">+ New ${HORIZONS[h].label.split(' ')[0].toLowerCase()} goal</button></div>
    </div>`;
  }).join('') + `<div class="sync" id="syncNote">${db?'':'local-only mode'}</div>`;
}
function goalHTML(g){
  const done=g.progress>=100;
  return `<div class="card goal ${done?'done-card':''}">
    <div class="row" style="justify-content:space-between">
      <b class="title">${esc(g.title)}</b>
      <span class="row" style="gap:2px">
        <button class="del" onclick="openGoalModal('${g.id}')" title="Edit">✎</button>
        <button class="del" onclick="delGoal('${g.id}')" title="Delete">✕</button>
      </span>
    </div>
    <div class="row" style="gap:6px;margin-bottom:8px">
      <span class="tag ${g.priority}">${g.priority}</span>
      ${g.due?`<span class="sub">due ${esc(g.due)}</span>`:''}
      ${g.target>0?`<span class="sub">💰 target ${usd(g.target)}</span>`:''}
      ${done?'<span class="tag done">Complete 🎉</span>':''}
    </div>
    <input type="range" min="0" max="100" value="${g.progress}" step="5"
      oninput="liveGoal('${g.id}',this.value)"
      onchange="saveGoalProgress('${g.id}',this.value)">
    <div class="foot">
      <span>Drag to update progress</span><b id="gp-${g.id}">${g.progress}%</b>
    </div>
    ${g.note?`<div class="sub" style="margin-top:6px;font-size:12.5px">${esc(g.note)}</div>`:''}
    <div class="tasks-mini">${DATA.tasks.filter(t=>t.goalId===g.id&&!t.done).sort(taskSort).slice(0,3)
      .map(t=>`<div class="sub" style="font-size:12.5px;margin-top:6px">☐ ${esc(t.title)}${t.due?` · ${t.due.slice(5)}`:''}</div>`).join('')}</div>
  </div>`;
}
function liveGoal(id,v){ $('gp-'+id).textContent=v+'%'; }
function saveGoalProgress(id,v){ const g=DATA.goals.find(x=>x.id===id); if(!g)return;
  g.progress=Number(v);
  if(g.progress>=100 && !g.completedAt){ g.completedAt=todayISO(); celebrate(); }
  if(g.progress<100) g.completedAt=null;
  queueSave(); if(g.progress>=100||DATA.tasks.some(t=>t.goalId===id)) render(); }
function delGoal(id){
  const g=DATA.goals.find(x=>x.id===id);
  if(!confirm('Delete goal "'+(g?g.title:'')+'" and unlink its tasks?')) return;
  DATA.goals=DATA.goals.filter(x=>x.id!==id);
  DATA.tasks.forEach(t=>{ if(t.goalId===id)t.goalId=null; });
  queueSave(); render();
}
function openGoalModal(id,horizon){
  const g=id?DATA.goals.find(x=>x.id===id):null;
  $('modalBody').innerHTML=`
    <h2>${g?'Edit goal':'New goal'}</h2>
    <div class="field"><label>Title</label><input id="gTitle" value="${g?esc(g.title):''}" placeholder="What do you want to achieve?"></div>
    <div class="row" style="margin-top:10px">
      <div class="field grow"><label>Horizon</label>
        <select id="gHorizon">${Object.entries(HORIZONS).map(([k,v])=>
          `<option value="${k}" ${g&&g.horizon===k?'selected':''}>${v.label}</option>`).join('')}</select></div>
      <div class="field"><label>Priority</label>
        <select id="gPriority">${['high','medium','low'].map(p=>
          `<option ${(g?g.priority:'medium')===p?'selected':''}>${p}</option>`).join('')}</select></div>
    </div>
    <div class="row" style="margin-top:10px">
      <div class="field grow"><label>Due date (optional)</label>
        <input type="date" id="gDue" value="${g?g.due||'':''}"></div>
      <div class="field grow"><label>Money target (optional)</label>
        <input type="number" id="gTarget" min="0" placeholder="$" value="${g&&g.target?g.target:''}"></div>
    </div>
    <div class="field" style="margin-top:10px"><label>Why it matters (optional)</label>
      <input id="gNote" value="${g?esc(g.note||''):''}" placeholder="A line to remind future-you"></div>
    <div class="row" style="margin-top:16px">
      <button class="btn grow" onclick="saveGoalModal('${id||''}')">${g?'Save changes':'Add goal'}</button>
      <button class="btn ghost" onclick="closeModal()">Cancel</button>
    </div>`;
  $('modal').classList.remove('hidden');
  if(!g)$('gHorizon').value=horizon||'immediate';
  $('gTitle').focus();
}
function saveGoalModal(id){
  const title=$('gTitle').value.trim();
  if(!title) return alert('Give your goal a title.');
  const rec={id:id||uid(),title,horizon:$('gHorizon').value,priority:$('gPriority').value,
    progress:0,due:$('gDue').value,target:Number($('gTarget').value)||0,note:$('gNote').value.trim()};
    if(id){ const old=DATA.goals.find(x=>x.id===id); rec.progress=old.progress; rec.completedAt=old.completedAt||null;
    DATA.goals=DATA.goals.map(x=>x.id===id?rec:x); }
  else DATA.goals.push(rec);
  closeModal(); queueSave(); render();
}
