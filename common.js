// GitHub Pages has no database. Send its visitors to the Worker, keeping the page, ?id= and ?src=.
const WORKER='https://pixelpro-auto-desk.acouvex-ai.workers.dev';
if(location.hostname.endsWith('github.io'))location.replace(WORKER+'/'+(location.pathname.split('/').pop()||'cars.html')+location.search+location.hash);
const isSalesDesk=u=>{try{const x=new URL(u);return x.protocol==='https:'&&/^(www\.)?salesdesk\.co\.za$/.test(x.hostname)}catch{return false}};
const $=(s,r=document)=>r.querySelector(s), $$=(s,r=document)=>[...r.querySelectorAll(s)];
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const R=n=>n==null||n===''?'—':'R '+Number(n).toLocaleString('en-US',{minimumFractionDigits:Number(n)%1?2:0,maximumFractionDigits:2}).replace(/,/g,' ');
const nice=s=>s?String(s).replace(/_/g,' ').replace(/^./,c=>c.toUpperCase()):'—';
const today=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'Africa/Johannesburg'}).format(new Date());
const day=t=>t?new Intl.DateTimeFormat('en-CA',{timeZone:'Africa/Johannesburg'}).format(new Date(t)):'—';
const carName=v=>v?`${v.year} ${v.make} ${v.model}${v.variant?' '+v.variant:''}`:'—';
const DISCLOSURE="PixelPro Auto Desk operates as an independent vehicle broker. Vehicles are supplied by participating dealerships or sellers. Vehicle ownership, final pricing, availability, finance and sale documentation remain subject to the seller's confirmation.";
function toast(msg,err){let t=$('#toast');if(t)t.remove();t=document.createElement('div');t.id='toast';t.role='status';t.className=err?'err':'';t.textContent=msg;($('dialog[open]')||document.body).append(t);setTimeout(()=>t.remove(),err?9000:3500)}
addEventListener('unhandledrejection',e=>toast(e.reason?.message||'Something went wrong',true));
const configured=()=>true;
async function api(path,body,pw){
  const r=await fetch(path,{method:body===undefined?'GET':'POST',headers:pw?{'x-admin':pw}:{},body:body===undefined?undefined:JSON.stringify(body)});
  const d=await r.json().catch(()=>({}));
  if(!r.ok)throw new Error(d.error||'Something went wrong');
  return d;
}
function makeDB(){return{rpc:(f,a)=>api('/api/'+f,a),photoUrl:id=>'/photo/'+id}}
