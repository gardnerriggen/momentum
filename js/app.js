/* ---------------- theme ---------------- */
let themePref = localStorage.getItem('momentum:theme') || 'auto';
const mq = matchMedia('(prefers-color-scheme: dark)');
function applyTheme(){
  const eff = themePref==='auto' ? (mq.matches?'dark':'light') : themePref;
  document.documentElement.dataset.theme = eff;
  $('themeBtn').textContent = themePref==='auto'?'🌓':(eff==='dark'?'🌙':'☀️');
}
function cycleTheme(){ themePref = themePref==='auto'?'light':(themePref==='light'?'dark':'auto');
  localStorage.setItem('momentum:theme',themePref); applyTheme(); }
mq.addEventListener('change',()=>{ if(themePref==='auto')applyTheme(); });
applyTheme();

/* ---------------- router ---------------- */
function setView(v){ VIEW=v; render(); }
function render(){
  document.querySelectorAll('#tabs button').forEach(b=>b.classList.toggle('active',b.dataset.v===VIEW));
  const m=$('main');
  if(VIEW==='overview') m.innerHTML=viewOverview();
  if(VIEW==='money')    m.innerHTML=viewMoney();
  if(VIEW==='goals')    m.innerHTML=viewGoals();
  if(VIEW==='tasks')    m.innerHTML=viewTasks();
  if(VIEW==='money' && $('txCat')) fillCats();
  renderHeader();
}
function renderHeader(){
  const s=streak();
  $('streakChip').textContent = s>0 ? `🔥 ${s}-week streak` : '🔥 Start a streak!';
}

/* ---------------- modal ---------------- */
function closeModal(){ $('modal').classList.add('hidden'); $('modalBody').style.width=''; }

/* ---------------- boot ---------------- */
(async function init(){
  try{
    if(!db){
      $('auth').classList.remove('hidden');
      $('localNote').style.display='block';
      $('aErr').insertAdjacentHTML('afterend',
        '<p class="sub" style="margin-top:4px">Local-only mode: press “Sign in” to continue without an account.</p>');
      return;
    }
    const {data:{session}} = await db.auth.getSession();
    if(session) await bootstrap(session); else $('auth').classList.remove('hidden');
  }catch(e){
    document.body.innerHTML = '<pre style="padding:24px;font:14px/1.5 monospace;color:#b91c1c;white-space:pre-wrap">'+
      'Momentum failed to start:\n\n'+ String(e && e.message || e) +'</pre>';
  }
})();
