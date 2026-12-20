/* ---------------- TASKS ---------------- */
function viewTasks(){
  const f=window.__taskFilter||'open';
  const list=DATA.tasks.filter(t=>f==='all'||(f==='open'?!t.done:t.done))
    .sort((a,b)=>(a.done-b.done)||(b.createdAt<a.createdAt?-1:1));
  return `
  <div class="card" style="margin-bottom:14px">
    <h3>New task</h3>
    <div class="row">
      <input type="text" id="tTitle" placeholder="What needs doing?" class="grow"
        onkeydown="if(event.key==='Enter')addTask()">
      <select id="tGoal"><option value="">No linked goal</option>
        ${DATA.goals.map(g=>`<option value="${g.id}">${esc(g.title)}</option>`).join('')}</select>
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
function taskHTML(t,deletable){
  const g=t.goalId?DATA.goals.find(x=>x.id===t.goalId):null;
  return `<div class="task ${t.done?'done':''}">
    <input type="checkbox" ${t.done?'checked':''} onchange="toggleTask('${t.id}')">
    <div class="grow txt"><span>${esc(t.title)}</span>
      ${g?` <span class="sub" style="font-size:12px">· 🎯 ${esc(g.title)}</span>`:''}</div>
    ${deletable?`<button class="del" onclick="delTask('${t.id}')">✕</button>`:''}
  </div>`;
}
function addTask(){
  const title=$('tTitle').value.trim(); if(!title)return;
  DATA.tasks.push({id:uid(),title,done:false,goalId:$('tGoal').value||null,createdAt:todayISO(),completedAt:null});
  $('tTitle').value=''; queueSave(); render();
}
function toggleTask(id){
  const t=DATA.tasks.find(x=>x.id===id); t.done=!t.done;
  t.completedAt=t.done?new Date().toISOString():null;
  queueSave(); render();
}
function delTask(id){ DATA.tasks=DATA.tasks.filter(t=>t.id!==id); queueSave(); render(); }
