/* ---------------- supabase client ---------------- */
const db = (SUPABASE_URL && SUPABASE_ANON_KEY && !SUPABASE_ANON_KEY.startsWith('PASTE_'))
  ? window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY) : null;

/* ---------------- state ---------------- */
let DATA=null, UID=null, VIEW='overview', MONTH=thisMonth();

function defaults(){ return {
  settings:{ startingSavings:0, savingsGoal:0,
    budgets:{"Housing":1500,"Groceries":700,"Transport":250,"Utilities":220,"Dining":300,"Entertainment":150,"Health":120,"Other":200},
    budgetMeta:{}, dismissedAlerts:{}, accounts:[] },
  categories:{ income:["Salary","Side income","Other"],
    expense:["Housing","Groceries","Transport","Utilities","Dining","Entertainment","Health","Pocket money","Other"] },
  transactions:[], goals:[], tasks:[]
};}

function seed(){ const d=defaults();
  d.goals=[
    {id:uid(),title:"Build a weekly finance check-in habit",horizon:'immediate',priority:'high',progress:25,due:'',target:0,note:'(example — edit or delete me)'},
    {id:uid(),title:"Save first $1,000 toward emergency fund",horizon:'short',priority:'high',progress:40,due:'',target:0,note:''},
    {id:uid(),title:"Own a home",horizon:'long',priority:'medium',progress:5,due:'',target:0,note:''}
  ];
  d.tasks=[{id:uid(),title:"Log this week's transactions",done:false,goalId:d.goals[0].id,
    priority:'high',due:'',createdAt:todayISO(),completedAt:null}];
  return d;
}

function normalize(raw){
  const d = defaults();
  const r = raw || {};
  d.settings    = Object.assign(d.settings, r.settings||{});
  d.settings.budgets    = Object.assign(defaults().settings.budgets, (r.settings||{}).budgets||{});
  d.settings.budgetMeta = Object.assign({}, (r.settings||{}).budgetMeta||{});
  d.settings.dismissedAlerts = Object.assign({}, (r.settings||{}).dismissedAlerts||{});
  d.settings.accounts = Array.isArray((r.settings||{}).accounts) ? (r.settings||{}).accounts : [];
  d.settings.accounts.forEach(a=>{
    if(!Array.isArray(a.history) || !a.history.length)
      a.history=[{date:a.asOf||todayISO(),balance:Number(a.balance||0)}];
  });
  d.categories  = Object.assign(d.categories, r.categories||{});
  if(!d.categories.expense.includes('Pocket money')) d.categories.expense.push('Pocket money');
  d.transactions= Array.isArray(r.transactions)?r.transactions:[];
  d.goals       = Array.isArray(r.goals)?r.goals:[];
  d.tasks       = Array.isArray(r.tasks)?r.tasks:[];
  d.__savedAt   = r.__savedAt || null;
  return d;
}
const lsKey = () => 'momentum:data:'+UID;

/* ---------------- persistence + sync ---------------- */
function persistLocal(){ if(!DATA)return; DATA.__savedAt = new Date().toISOString();
  localStorage.setItem(lsKey(), JSON.stringify(DATA)); }

let pushTimer=null, dirty=false, lastPull=0;
function queueSave(){ persistLocal(); renderHeader(); if(!db)return; dirty=true;
  clearTimeout(pushTimer); pushTimer=setTimeout(pushNow,1200); }

async function pushNow(){
  if(!dirty || !db) return; dirty=false;
  const payload = JSON.parse(JSON.stringify(DATA)); const savedAt = payload.__savedAt; delete payload.__savedAt;
  try{
    const {error} = await db.from('dashboard_data')
      .upsert({user_id:UID, data:payload, updated_at:savedAt||new Date().toISOString()});
    if(error) throw error;
    $('syncNote') && ($('syncNote').textContent='✓ synced to cloud');
  }catch(e){
    dirty=true;
    $('syncNote') && ($('syncNote').textContent='⚠️ sync failed: '+(e.message||e));
  }
}
addEventListener('beforeunload',()=>{ if(dirty)pushNow(); });
addEventListener('focus',()=>{ if(!db||!UID)return; if(Date.now()-lastPull>60000 && !dirty) pullCloud(true); });

async function pullCloud(silent){
  lastPull = Date.now();
  try{
    const {data:row} = await db.from('dashboard_data').select('data,updated_at').eq('user_id',UID).maybeSingle();
    if(row && (!DATA.__savedAt || new Date(row.updated_at) > new Date(DATA.__savedAt))){
      DATA = normalize(row.data); DATA.__savedAt = row.updated_at; persistLocal(); render();
    }
  }catch(e){ if(!silent) alert('Could not reach cloud: '+e.message); }
}

/* ---------------- auth ---------------- */
async function signIn(){
  if(!db){ enterLocal(); return; }
  $('aErr').textContent='';
  const {data, error} = await db.auth.signInWithPassword({email:$('aEmail').value.trim(),password:$('aPass').value});
  if(error) return $('aErr').textContent = error.message;
  await bootstrap(data.session);
}
async function signUp(){
  if(!db){ enterLocal(); return; }
  $('aErr').textContent='';
  const res = await db.auth.signUp({email:$('aEmail').value.trim(),password:$('aPass').value});
  if(res.error) return $('aErr').textContent = res.error.message;
  if(res.data.session){ await bootstrap(res.data); }
  else $('aErr').textContent = 'Account created — check your email for a confirmation link, then sign in.';
}
async function doSignOut(){ if(db) await db.auth.signOut(); location.reload(); }

function enterLocal(){ UID='local';
  DATA = normalize(JSON.parse(localStorage.getItem(lsKey())||'null')) ;
  if(!DATA.goals.length && !DATA.transactions.length && !DATA.tasks.length){ DATA=seed(); }
  persistLocal(); showApp(); }

async function bootstrap(session){
  UID = session.user.id;
  DATA = normalize(JSON.parse(localStorage.getItem(lsKey())||'null'));
  if(db) await pullCloud(true);
  const untouched = !DATA.goals.length && !DATA.transactions.length && !DATA.tasks.length;
  if(untouched) DATA = seed();
  persistLocal(); showApp();
}
function showApp(){
  $('auth').classList.add('hidden');
  ['hdr','tabs','main'].forEach(i=>$(i).classList.remove('hidden'));
  render();
}
