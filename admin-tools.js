const sum=(a,k)=>a.reduce((t,x)=>t+Number(x[k]||0),0);
const stats=a=>`<div class="stats">${a.map(([k,v])=>`<div class="stat"><span>${k}</span><b>${v}</b></div>`).join('')}</div>`;
const APPROVED=c=>c.approved_at&&!['cancelled','disputed'].includes(c.status);

PAGES.dashboard=()=>{
  const V=D.vehicles,E=D.enquiries,C=D.commission_ledger,n=(a,f)=>a.filter(f).length;
  const pending=C.filter(c=>!c.approved_at&&!['cancelled','not_eligible','disputed'].includes(c.status));
  return{html:`<h1>Command Centre</h1>${stats([['Total listings',V.length],['Active',n(V,v=>v.status==='available')],['Reserved',n(V,v=>v.status==='reserved')],['Sold',n(V,v=>v.status==='sold')],['Unavailable or archived',n(V,v=>['unavailable','archived'].includes(v.status))],['Buyer enquiries',E.length],['New enquiries',n(E,e=>e.status==='new')],['Qualified buyers',new Set(E.filter(e=>['qualified','referred','negotiation','sale_confirmed'].includes(e.status)).map(e=>e.buyer_id)).size],['Dealer referrals',n(D.referrals,r=>r.referral_date)],['Confirmed sales',n(D.sales,s=>s.confirmed_at)],['Pending commission',R(sum(pending,'amount'))],['Approved, unpaid',R(sum(C.filter(APPROVED),'outstanding'))],['Commission paid',R(sum(D.payments,'amount'))]])}
  <h2>Needs attention (${D.alerts.length})</h2>${table(['Alert','Detail',''],D.alerts.slice(0,50).map(a=>[tag(a.kind,'warn'),esc(a.detail),`<a href="#${a.section}">Open</a>`]),'Nothing needs attention.')}
  <div class="bar">${btn('Add reminder',()=>form('New reminder',[['title','Remind me to'],['due_on','On','date']],{due_on:today()},o=>db.insert('notifications',o)))}${D.notifications.filter(x=>!x.done).map(x=>btn(`Done: ${x.title} (${x.due_on})`,async()=>{await db.update('notifications',x.id,{done:true});await refresh()})).join('')}</div>
  <h2>Recent enquiries</h2>${table(['Ref','Buyer','Vehicle','Status'],E.slice(0,5).map(e=>[e.ref,esc(bName(e.buyer_id)),esc(vName(e.vehicle_id)),tag(e.status)]))}
  <h2>Latest vehicles</h2>${table(['Stock','Vehicle','Added'],V.slice(0,5).map(v=>[v.stock_no,esc(carName(v)),v.date_added]))}
  <h2>Latest dealer referrals</h2>${table(['Ref','Dealership','Sent','Status'],D.referrals.filter(r=>r.referral_date).slice(0,5).map(r=>[r.ref,esc(dName(r.dealership_id)),r.referral_date,tag(r.status)]))}
  <h2>Pipeline activity</h2>${table(['Buyer','Vehicle','Stage'],D.sales.slice(0,5).map(s=>[esc(bName(s.buyer_id)),esc(vName(s.vehicle_id)),tag(s.stage)]))}
  <h2>Commission payments</h2>${table(['Date','Commission','Amount'],D.payments.slice(0,5).map(p=>[p.paid_on,'#'+p.commission_id,R(p.amount)]))}
  <h2>Outdated availability</h2>${table(['Stock','Vehicle','Last verified'],V.filter(stale).map(v=>[v.stock_no,esc(carName(v)),v.last_verified]),'All live listings are within the verification window.')}`};
};

PAGES.showroom=()=>{const live=D.vehicles.filter(v=>['available','reserved'].includes(v.status));
  return{html:`<h1>Public Showroom</h1><p><a class="btn" href="cars.html" target="_blank">Open the showroom</a></p><p>${live.length} vehicles are public (Available or Reserved). Buyers never see dealership names, costs or other buyers.</p>${table(['Stock','Vehicle','Photos','Tracked links'],live.map(v=>[v.stock_no,esc(carName(v)),D.vehicle_images.filter(i=>i.vehicle_id===v.id).length,actions(...['facebook','whatsapp','salesdesk'].map(s=>btn('Copy '+nice(s),async()=>{await navigator.clipboard.writeText(link(v,s));toast('Link copied')})))]))}`}};
const link=(v,src)=>`${D.system_settings[0].public_base_url.replace(/\/$/,'')}/car.html?id=${v.stock_no}${src?'&src='+src:''}`;

PAGES.reports=()=>{
  F.rep??={from:today().slice(0,8)+'01',to:today()};const{from,to}=F.rep;
  const inR=d=>d&&d>=from&&d<=to;
  const views=D.vehicle_views.filter(v=>inR(day(v.created_at))),enq=D.enquiries.filter(e=>inR(day(e.received_at))&&e.status!=='invalid');
  const refOf=e=>D.referrals.find(r=>r.enquiry_id===e.id),saleOf=r=>D.sales.find(s=>s.referral_id===r?.id&&s.confirmed_at);
  const referred=enq.filter(e=>refOf(e)?.referral_date),sent=D.referrals.filter(r=>inR(r.referral_date)),converted=sent.filter(saleOf);
  const sales=D.sales.filter(s=>s.confirmed_at&&inR(s.sale_date)),comm=D.commission_ledger.filter(c=>APPROVED(c)&&inR(day(c.approved_at)));
  const pct=(a,b)=>b?Math.round(a/b*100)+'%':'—';
  const group=(rows,key)=>Object.entries(rows.reduce((g,x)=>{const k=key(x)||'Not set';(g[k]??=[]).push(x);return g},{}));
  const data=[
    ['Summary',['Measure','Value'],[['Vehicle page views (not leads)',views.length],['Buyer enquiries',enq.length],['Enquiry to referral (enquiries in period)',pct(referred.length,enq.length)],['Referral to sale (referrals sent in period)',pct(converted.length,sent.length)],['Confirmed sales',sales.length],['Commission approved in period',sum(comm,'amount')],['Commission paid in period',sum(D.payments.filter(p=>inR(p.paid_on)),'amount')],['Commission outstanding now',sum(D.commission_ledger.filter(APPROVED),'outstanding')]]],
    ['Vehicle views',['Vehicle','Page views'],group(views,v=>vName(v.vehicle_id)).map(([k,a])=>[k,a.length]).sort((a,b)=>b[1]-a[1])],
    ['Lead source performance',['Source','Page views','Enquiries','Referred','Confirmed sales'],SOURCES.map(s=>{const e=enq.filter(x=>x.source===s);return[nice(s),views.filter(v=>v.source===s).length,e.length,e.filter(x=>refOf(x)?.referral_date).length,e.filter(x=>saleOf(refOf(x))).length]})],
    ['Sales by dealership',['Dealership','Sales','Value (R)'],group(sales,s=>dName(s.dealership_id)).map(([k,a])=>[k,a.length,sum(a,'selling_price')])],
    ['Sales by vehicle category',['Body type','Sales','Value (R)'],group(sales,s=>by('vehicles',s.vehicle_id)?.body_type).map(([k,a])=>[k,a.length,sum(a,'selling_price')])]];
  return{html:`<h1>Financial Reports</h1><form class="bar" id="range"><label>From <input type="date" name="from" value="${from}"></label><label>To <input type="date" name="to" value="${to}"></label>${btn('Export CSV',()=>download(`report-${from}-${to}.csv`,toCSV(data.flatMap(([t,h,r])=>[[t],h,...r,[]]))))}</form>${data.map(([t,h,r])=>`<h2>${t}</h2>${table(h,r.map(row=>row.map(esc)),'No data in this period.')}`).join('')}`,
    init(){$('#range').onchange=e=>{F.rep[e.target.name]=e.target.value;render()}}};
};

// Marketing text is assembled only from stored fields. Nothing is invented.
function compose(kind,vs,src){
  const v=vs[0],facts=v=>[v.mileage!=null&&v.mileage.toLocaleString()+' km',v.transmission,v.fuel_type,v.condition,v.exterior_colour,v.location].filter(Boolean);
  const state=v=>v.status==='reserved'?'Currently reserved.':v.status==='available'?`Listed as available when last checked on ${v.last_verified}. Please confirm before travelling.`:'Availability to be confirmed.';
  const tail='Offered through PixelPro Auto Desk, an independent vehicle broker. Price and availability subject to seller confirmation.';
  if(kind==='compare')return `Compare:\n\n${vs.map(v=>`${carName(v)} – ${R(v.price)}\n${facts(v).join(' · ')}\n${state(v)}\n${link(v,src)}`).join('\n\n')}\n\n${tail}`;
  if(kind==='facebook')return `${carName(v)}\n${R(v.price)}\n\n${facts(v).map(x=>'• '+x).join('\n')}\n\n${state(v)}\nEnquire: ${link(v,'facebook')}\n\n${tail}`;
  if(kind==='whatsapp')return `*${carName(v)}*\n${R(v.price)}\n${facts(v).join(' · ')}\n${state(v)}\n${link(v,'whatsapp')}\n_${tail}_`;
  if(kind==='website')return `${carName(v)} priced at ${R(v.price)}. ${facts(v).join(', ')}.${v.description?'\n\n'+v.description:''}\n\n${tail}`;
  if(kind==='caption')return `${v.year} ${v.make} ${v.model} · ${R(v.price)} · ${link(v,src)}`;
  return `Hello, thank you for your enquiry about the ${carName(v)} (${v.stock_no}), listed at ${R(v.price)}.\n${state(v)}\nMay I confirm your budget, whether you need finance and whether you have a trade-in?\n${link(v,src)}\n\nPixelPro Auto Desk, independent vehicle broker`;
}
PAGES.marketing=()=>{
  const live=D.vehicles.filter(v=>v.status!=='archived'&&v.status!=='sold');
  return{html:`<h1>Marketing Studio</h1><div class="bar"><select id="kind">${[['facebook','Facebook post'],['whatsapp','WhatsApp message'],['website','Website description'],['compare','Comparison post'],['caption','Short caption'],['reply','Buyer enquiry reply']].map(([v,t])=>`<option value="${v}">${t}</option>`).join('')}</select></div><p class="mute">Choose a vehicle (Ctrl or long-press for several, for comparisons).</p><select id="pick" multiple size="8" style="width:100%">${live.map(v=>`<option value="${v.id}">${esc(v.stock_no+' '+carName(v))}</option>`).join('')}</select><p><textarea id="out" rows="12" aria-label="Generated text"></textarea></p><div class="bar">${btn('Generate',()=>{const vs=$$('#pick option:checked').map(o=>by('vehicles',+o.value)),k=$('#kind').value;if(!vs.length||(k==='compare'&&vs.length<2))throw new Error(k==='compare'?'Choose at least two vehicles.':'Choose a vehicle.');$('#out').value=compose(k,vs)},'primary')}${btn('Copy',async()=>{await navigator.clipboard.writeText($('#out').value);toast('Copied')})}${btn('Save draft',async()=>{if(!$('#out').value.trim())throw new Error('Nothing to save.');await db.insert('marketing_content',{vehicle_id:+($('#pick').value)||null,kind:$('#kind').value,body:$('#out').value});await refresh()})}</div><h2>Saved drafts</h2>${table(['Type','Text',''],D.marketing_content.map(m=>[tag(m.kind),esc(m.body.slice(0,120)),actions(btn('Load',()=>{$('#out').value=m.body}),btn('Delete',async()=>{await db.remove('marketing_content',m.id);await refresh()}))]))}`};
};

PAGES.website=()=>{const base=D.system_settings[0].public_base_url.replace(/\/$/,'');
  return{html:`<h1>Website Integration</h1><p>The showroom reads the same database as this desk, so there is one inventory.</p><ol><li>Upload all files in this folder beside your existing <code>index.html</code>.</li><li>Point your "Browse cars for sale" button at <code>cars.html</code>.</li><li>Set the public address in Settings (now <code>${esc(base)}</code>).</li></ol>${table(['Page','Address'],[['Showroom',esc(base+'/cars.html')],['Vehicle',esc(base+'/car.html?id=PPA-0001')],['Privacy',esc(base+'/cars-privacy.html')]])}<p>${btn('Test public feed',async()=>{const d=await db.rpc('public_vehicles');toast(`Feed OK: ${d.length} public vehicles`)})}</p><h2>Not connected</h2><ul><li>SalesDesk and CarWiz: no authorised API. Links and manual evidence only.</li><li>Email, SMS and WhatsApp: no automatic sending.</li></ul>`}};

PAGES.settings=async()=>{
  const s=D.system_settings[0],admin=me.role==='admin';
  const users=admin?await db.list('users',{order:'email',asc:true}):[],logs=admin?(await db.list('activity_logs')).slice(0,100):[];
  const setRole=u=>form('Access for '+u.email,[['role','Role','select',['none','broker','admin']]],u,async o=>{if(u.id===me.id)throw new Error('You cannot change your own role.');await db.update('users',u.id,o);if(o.role!=='none'&&!D.brokers.some(b=>b.user_id===u.id))await db.insert('brokers',{user_id:u.id,name:u.email.split('@')[0],email:u.email})});
  const backup=async()=>{const out={};for(const t of['users','brokers','system_settings','vehicles','vehicle_images','dealerships','dealership_contacts','commission_agreements','buyers','enquiries','referrals','sales','commissions','payments','marketing_content','notifications','vehicle_views','activity_logs'])out[t]=await db.list(t);download(`autodesk-backup-${today()}.json`,JSON.stringify(out,null,1),'application/json')};
  const erase=()=>form('Delete a buyer (POPIA request)',[['id','Buyer','select',opt('buyers',b=>`${b.name} ${b.mobile}`)]],{},async o=>{if(!o.id)throw new Error('Choose a buyer.');if(D.sales.some(x=>x.buyer_id===o.id))throw new Error('This buyer has a deal record that must be retained. Restrict use and record the request instead.');if(!confirm('Permanently delete this buyer, their enquiries and referrals?'))throw new Error('Cancelled.');await db.remove('buyers',o.id)});
  return{html:`<h1>Settings</h1><p>Signed in as ${esc(me.email)} (${me.role}).</p><div class="bar">${admin?btn('Edit settings',()=>form('Settings',[['stale_days','Days before a listing needs re-checking','number'],['attribution_days','Attribution window (days)','number'],['unanswered_hours','Hours before a lead is unanswered','number'],['followup_days','Dealership follow-up (days)','number'],['phone','Public phone'],['whatsapp','WhatsApp number (27…)'],['email','Public email','email'],['public_base_url','Website address','url']],s,o=>db.update('system_settings',1,o)),'primary'):''}${btn('Change password',async()=>{const p=prompt('New password (at least 12 characters)');if(!p)return;if(p.length<12)throw new Error('Use at least 12 characters.');await db.setPassword(p);toast('Password changed')})}${admin?btn('Download backup (JSON)',backup)+btn('Delete buyer data',erase):''}</div>${admin?`<h2>Users</h2>${table(['Email','Role',''],users.map(u=>[esc(u.email),tag(u.role),btn('Change',()=>setRole(u))]))}<h2>Audit log (latest 100)</h2>${table(['When','Action','Record','Fields changed'],logs.map(l=>[new Date(l.at).toLocaleString('en-ZA'),l.action,esc(l.table_name+' '+(l.row_id||'')),esc(Object.keys(l.changes||{}).join(', '))]))}`:''}`};
};

async function render(){
  const k=PAGES[location.hash.slice(1)]?location.hash.slice(1):'dashboard';acts=[];
  const p=await PAGES[k]();
  $('#app').className='shell';
  $('#app').innerHTML=`<nav>${NAV.map(([id,t])=>`<a href="#${id}" class="${id===k?'on':''}">${t}</a>`).join('')}</nav><main>${p.html}</main>`;
  p.init?.();
}
async function refresh(){await load();await render()}
async function start(){
  const app=$('#app');
  if(!configured()){app.innerHTML='<p class="note">Not connected yet. Follow SETUP.md, then add your Supabase URL and anon key to config.js.</p>';return}
  db=makeDB(true);const u=await db.user();
  if(!u){app.className='wrap';app.innerHTML='<h1>Sign in</h1><form class="form" id="login" style="max-width:360px;display:flex;flex-direction:column"><label>Email<input name="email" type="email" required autocomplete="username"></label><label>Password<input name="password" type="password" required autocomplete="current-password"></label><button class="primary">Sign in</button></form>';
    $('#login').onsubmit=async e=>{e.preventDefault();try{await db.signIn(e.target.email.value,e.target.password.value);await start()}catch(x){toast(x.message,true)}};return}
  const row=(await db.list('users')).find(x=>x.id===u.id);
  $('#who').innerHTML=`<a href="cars.html" target="_blank">Showroom</a><button id="out_">Sign out</button>`;
  $('#out_').onclick=async()=>{await db.signOut();location.reload()};
  if(!row||row.role==='none'){app.innerHTML='<p class="note">This login has no access. An administrator must give it a role.</p>';return}
  me={id:u.id,email:u.email,role:row.role};await refresh();
}
addEventListener('hashchange',()=>me&&render().catch(x=>toast(x.message,true)));
start();
