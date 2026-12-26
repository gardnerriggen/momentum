/* ---------------- TASKS ---------------- */
/* remembers the last-used priority/goal for the new-task form */
let TASK_DRAFT={priority:'normal', goalId:''};

function viewTasks(){
  const f=window.__taskFilter||'open';
  const list=DATA.tasks.filter(t=>f==='all'||(f==='open'?!t.done:t.done))
    .sort((a,b)=>{ if(a.done!==b.done) return a.done?1:-1;
      if(a.done) return (b.completedAt||'').localeCompare(a.completedAt||'');
      return taskSort(a,b); });
  return `
  <div class="card" style="margin-bottom:14px">
    <h3>New task</h3>
    <div class="row">
      <input type="text" id="tTitle" placeholder="What needs doing?" class="grow"
        onkeydown="if(event.key==='Enter')addTask()">
      <select id="tPriority" title="Priority" onchange="TASK_DRAFT.priority=this.value">
        ${['high','normal','low'].map(p=>`<option value="${p}" ${TASK_DRAFT.priority===p?'selected':''}>${p}</option>`).join('')}
      </select>
      <input type="date" id="tDue" title="Due date (optional)">
      <select id="tGoal" onchange="TASK_DRAFT.goalId=this.value"><option value="">No linked goal</option>
        ${DATA.goals.map(g=>`<option value="${g.id}" ${TASK_DRAFT.goalId===g.id?'selected':''}>${esc(g.title)}</option>`).join('')}</select>
      <button class="btn sm" onclick="addTask()">Add</button>
    </div>
  </div>
  <div class="row" style="margin-bottom:10px">
    ${['open','done','all'].map(x=>`<button class="btn ${f===x?'':'ghost'} sm" onclick="window.__taskFilter='${x}';render()">${x[0].toUpperCase()+x.slice(1)}</button>`).join('')}
    <div class="spacer"></div>
    <span class="sub">${DATA.tasks.filter(t=>!t.done).length} open · ${DATA.tasks.filter(t=>t.done).length} done</span>
  </div>
  <div class="card">
    ${list.map(t=>taskHTML(t,true)).join('') || `<div class="empty">${f==='open'?'🎉 No open tasks!':'No tasks to show.'}</div>`}
  </div>
  <div class="sync" id="syncNote">${db?'':'local-only mode'}</div>`;
}
function taskSort(a,b){
  const da=a.due||'', db=b.due||'';
  if(da&&!db) return -1;                 // dated tasks first
  if(!da&&db) return 1;
  if(da&&db&&da!==db) return da<db?-1:1; // earliest due date on top
  const rank=(typeof PRIORITY_RANK!=='undefined')?PRIORITY_RANK:{high:0,normal:1,low:2};
  const pr=rank[a.priority||'normal']-rank[b.priority||'normal'];
  if(pr) return pr;
  return (a.createdAt||'')<(b.createdAt||'')?-1:1;
}
function taskDueInfo(t){
  if(!t.due) return {cls:'', label:''};
  const days=Math.round((new Date(t.due+'T12:00:00')-new Date(todayISO()+'T12:00:00'))/864e5);
  if(days<0)  return {cls:'due-over',  label:'Overdue '+(days===-1?'1d':Math.abs(days)+'d')};
  if(days===0) return {cls:'due-today', label:'Today'};
  if(days<=3)  return {cls:'due-soon',  label:days===1?'Tomorrow':'in '+days+'d'};
  return {cls:'', label:'due '+t.due.slice(5)};
}
function taskHTML(t,deletable){
  const g=t.goalId?DATA.goals.find(x=>x.id===t.goalId):null;
  const pr=t.priority||'normal';
  const di=taskDueInfo(t);
  const rowCls=t.done?'':di.cls;
  return `<div class="task ${t.done?'done':''} ${rowCls}">
    <input type="checkbox" ${t.done?'checked':''} onchange="toggleTask('${t.id}')">
    <div class="grow txt">
      <span>${esc(t.title)}</span>
      ${pr!=='normal'?`<span class="tag ${pr==='high'?'high':'low'}" style="margin-left:6px">${pr}</span>`:''}
      ${t.due?`<span class="duechip ${t.done?'plain':(di.cls||'plain')}">${esc(di.label)}</span>`:''}
      ${g?` <span class="sub" style="font-size:12px">· 🎯 ${esc(g.title)}</span>`:''}
    </div>
    ${deletable?`<button class="del" onclick="editTask('${t.id}')" title="Edit">✎</button>`:''}
    ${deletable?`<button class="del" onclick="delTask('${t.id}')">✕</button>`:''}
  </div>`;
}
function addTask(){
  const title=$('tTitle').value.trim(); if(!title)return;
  const priority=$('tPriority').value, goalId=$('tGoal').value||null;
  TASK_DRAFT={priority, goalId:goalId||''};
  DATA.tasks.push({id:uid(),title,done:false,goalId,priority,due:$('tDue').value||'',
    createdAt:todayISO(),completedAt:null});
  queueSave(); render();
  const el=$('tTitle'); if(el){ el.focus(); el.scrollIntoView({block:'nearest'}); }
}
function toggleTask(id){
  const t=DATA.tasks.find(x=>x.id===id); t.done=!t.done;
  t.completedAt=t.done?new Date().toISOString():null;
  if(t.done) celebrate();
  queueSave(); render();
}
function delTask(id){ DATA.tasks=DATA.tasks.filter(t=>t.id!==id); queueSave(); render(); }
function editTask(id){
  const t=DATA.tasks.find(x=>x.id===id); if(!t)return;
  $('modalBody').innerHTML=`
    <h2>Edit task</h2>
    <div class="field"><label>Task</label>
      <input id="etTitle" value="${esc(t.title)}" placeholder="What needs doing?"></div>
    <div class="row" style="margin-top:10px">
      <div class="field grow"><label>Linked goal</label>
        <select id="etGoal"><option value="">No linked goal</option>
          ${DATA.goals.map(g=>`<option value="${g.id}" ${g.id===t.goalId?'selected':''}>${esc(g.title)}</option>`).join('')}</select></div>
      <div class="field"><label>Priority</label>
        <select id="etPriority">${['high','normal','low'].map(p=>
          `<option ${(t.priority||'normal')===p?'selected':''}>${p}</option>`).join('')}</select></div>
    </div>
    <div class="row" style="margin-top:10px">
      <div class="field grow"><label>Due date (optional)</label>
        <input type="date" id="etDue" value="${t.due||''}"></div>
      <div class="field"><label>Status</label>
        <select id="etDone">
          <option value="0" ${!t.done?'selected':''}>Open</option>
          <option value="1" ${t.done?'selected':''}>Done</option></select></div>
    </div>
    <div class="row" style="margin-top:16px">
      <button class="btn grow" onclick="saveTaskEdit('${id}')">Save</button>
      <button class="btn ghost" onclick="closeModal()">Cancel</button>
    </div>`;
  $('modal').classList.remove('hidden');
  $('etTitle').focus();
}
function saveTaskEdit(id){
  const t=DATA.tasks.find(x=>x.id===id); if(!t)return;
  const title=$('etTitle').value.trim();
  if(!title) return alert('Give the task a name.');
  t.title=title; t.goalId=$('etGoal').value||null;
  t.priority=$('etPriority').value; t.due=$('etDue').value||'';
  const done=$('etDone').value==='1';
  if(done!==t.done){ t.done=done; t.completedAt=done?new Date().toISOString():null; }
  closeModal(); queueSave(); render();
}
