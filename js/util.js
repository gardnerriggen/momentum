/* ---------------- helpers ---------------- */
const $ = id => document.getElementById(id);
const uid = () => (crypto.randomUUID ? crypto.randomUUID() : 'id-'+Date.now()+Math.random());
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const usd = n => (n||0).toLocaleString('en-US',{style:'currency',currency:'USD',maximumFractionDigits:0});

const monthKey = d => d.slice(0,7);
const monthLabel = k => new Date(k+'-01T00:00:00').toLocaleDateString('en-US',{month:'short',year:'numeric'});
const thisMonth = () => { const d=new Date(); return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0'); };
const shiftMonth = (k,n) => { const [y,m]=k.split('-').map(Number); const d=new Date(y,m-1+n,1);
  return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0'); };
const weekKey = iso => { const d=new Date(iso+'T12:00:00'); const day=(d.getDay()+6)%7;
  return Math.floor((d - day*864e5 - 4*864e5) / 6048e5); };
const todayISO = () => new Date().toISOString().slice(0,10);
