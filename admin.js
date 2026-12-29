let db,me,D={};
const NAV=[['dashboard','Command Centre'],['inventory','Vehicle Inventory'],['showroom','Public Showroom'],['enquiries','Buyer Enquiries'],['referrals','Referral Tracking'],['dealerships','Dealership Network'],['pipeline','Sales Pipeline'],['commissions','Commission Ledger'],['reports','Financial Reports'],['marketing','Marketing Studio'],['website','Website Integration'],['settings','Settings']];
const PAGES={};
const SOURCES=['website','facebook','whatsapp','salesdesk','direct','other'];
const ESTAT=['new','contact_attempted','contacted','qualified','referred','negotiation','sale_confirmed','lost','invalid','follow_up'];
const VSTAT=['available','reserved','sold','unavailable','archived'];
const STAGES=['new_buyer','qualified','referral_sent','dealer_acknowledged','negotiation','deposit_reported','sale_completed','commission_pending','commission_approved','commission_paid','lost'];
const CSTAT=['not_eligible','awaiting_sale','awaiting_dealer','approved','invoice_pending','payment_pending','partially_paid','paid','disputed','cancelled'];
const by=(t,id)=>(D[t]||[]).find(x=>x.id===id);
const vName=id=>{const v=by('vehicles',id);return v?v.stock_no+' '+carName(v):'—'};
const bName=id=>by('buyers',id)?.name||'—';
const dName=id=>by('dealerships',id)?.name||'—';
const tag=(s,c='')=>`<span class="tag ${c}">${esc(nice(s))}</span>`;
const stale=v=>['available','reserved'].includes(v.status)&&(new Date(today())-new Date(v.last_verified))/864e5>(D.system_settings[0].stale_days);

const TABLES=['vehicles','vehicle_images','dealerships','dealership_contacts','commission_agreements','buyers','enquiries','referrals','sales','commission_ledger','payments','vehicle_views','alerts','system_settings','brokers','notifications','marketing_content'];
async function load(){const r=await Promise.all(TABLES.map(t=>db.list(t,t==='alerts'?{order:'row_id'}:{})));TABLES.forEach((t,i)=>D[t]=r[i])}

// Action buttons: btn(label, fn) registers a handler.
let acts=[];
const btn=(label,fn,cls='')=>`<button type="button" class="${cls}" data-a="${acts.push(fn)-1}">${esc(label)}</button>`;
document.addEventListener('click',async e=>{const b=e.target.closest('[data-a]');if(!b)return;b.disabled=true;try{await acts[+b.dataset.a]()}catch(x){toast(x.message,true)}finally{b.disabled=false}});
const table=(head,rows,empty='Nothing recorded yet.')=>rows.length?`<div class="scroll"><table><thead><tr>${head.map(h=>`<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.map(r=>`<tr>${r.map(c=>`<td>${c??'—'}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`:`<p class="mute">${empty}</p>`;
const actions=(...a)=>`<div class="bar">${a.filter(Boolean).join('')}</div>`;

// Forms. Field: [key,label,type,options]
function form(title,fields,row,save,note=''){
  const dlg=$('#dlg');
  const input=([k,l,type='text',o])=>{const v=row[k]??'';const n=`name="${k}"`;
    if(type==='select')return `<label>${l}<select ${n}>${o.map(x=>{const[val,txt]=Array.isArray(x)?x:[x,x===''?'—':nice(x)];return `<option value="${esc(val)}" ${String(val)===String(v)?'selected':''}>${esc(txt)}</option>`}).join('')}</select></label>`;
    if(type==='textarea')return `<label class="wide">${l}<textarea ${n}>${esc(v)}</textarea></label>`;
    if(type==='check')return `<label class="check"><input type="checkbox" ${n} ${v?'checked':''}>${l}</label>`;
    if(type==='file')return `<label class="wide">${l}${v?' (a file is saved; choose another to replace it)':''}<input type="file" ${n} accept="application/pdf,image/*"></label>`;
    const t={money:'number',number:'number',date:'date',url:'url',email:'email'}[type]||'text';
    return `<label>${l}<input ${n} type="${t}" ${type==='money'?'step="0.01" min="0"':type==='number'?'step="any"':''} value="${esc(v)}"></label>`};
  dlg.innerHTML=`<h1>${esc(title)}</h1>${note?`<p class="note">${esc(note)}</p>`:''}<form class="form">${fields.map(input).join('')}<div class="bar wide"><button class="primary">Save</button><button type="button" id="x">Cancel</button></div></form>`;
  $('#x',dlg).onclick=()=>dlg.close();
  $('form',dlg).onsubmit=async e=>{e.preventDefault();const b=$('.primary',dlg);b.disabled=true;try{
    const out={};
    for(const[k,,type='text',o]of fields){const el=e.target.elements[k];
      if(type==='check'){out[k]=el.checked;continue}
      if(type==='file'){const f=el.files[0];if(f){if(f.size>10e6)throw new Error('File is larger than 10 MB.');out[k]=await db.upload('documents',crypto.randomUUID()+'.'+(f.name.split('.').pop()||'bin').replace(/\W/g,''),f)}continue}
      let v=el.value.trim();if(v==='')v=null;else if(type==='number'||type==='money'||(type==='select'&&o.some(x=>Array.isArray(x)&&typeof x[0]==='number')))v=Number(v);
      out[k]=v}
    // Fields with a database default are left out when blank.
    for(const k of['status','stage','relationship_status','validity_days','date_added','paid_on','source','due_on','model'])if(out[k]===null)delete out[k];
    await save(out);dlg.close();toast('Saved');await refresh();
  }catch(x){toast(x.message,true);b.disabled=false}};
  dlg.showModal();
}
const save=(t,row)=>out=>row.id?db.update(t,row.id,out):db.insert(t,{...row,...out});
const opt=(t,label,blank=true)=>[...(blank?[['','—']]:[]),...D[t].map(x=>[x.id,label(x)])];
const openDoc=async p=>{window.open(await db.docUrl(p),'_blank','noopener')};

const VFIELDS=()=>[['make','Manufacturer'],['model','Model'],['variant','Variant'],['year','Model year','number'],['price','Asking price (R)','money'],['mileage','Mileage (km)','number'],['engine_capacity','Engine capacity'],['engine_type','Engine type'],['fuel_type','Fuel type','select',['','Petrol','Diesel','Hybrid','Electric']],['power','Power output'],['torque','Torque'],['transmission','Transmission','select',['','Manual','Automatic']],['drivetrain','Drivetrain','select',['','FWD','RWD','AWD','4x4','4x2']],['body_type','Body type','select',['','Hatchback','Sedan','SUV','Bakkie','Coupe','Convertible','MPV','Wagon','Van']],['exterior_colour','Exterior colour'],['interior_colour','Interior colour'],['doors','Doors','number'],['seats','Seats','number'],['condition','Condition','select',['','New','Used','Demo']],['vat_status','VAT status','select',['','VAT included','VAT excluded','No VAT','Unconfirmed']],['dealership_id','Dealership','select',opt('dealerships',d=>d.name)],['location','Dealership location'],['status','Availability','select',VSTAT],['last_verified','Last verified','date'],['listing_source','Listing source'],['salesdesk_url','SalesDesk listing URL','url'],['dealer_url','Dealer listing URL','url'],['public_url','Public PixelPro URL','url'],['description','Description','textarea']];
const editVehicle=v=>form(v.id?'Edit '+v.stock_no:'Add vehicle',VFIELDS(),v,save('vehicles',v),'Set Available or Reserved only after confirming with the seller, and record the date you did.');

async function shrink(file){const im=await createImageBitmap(file),s=Math.min(1,1600/Math.max(im.width,im.height)),c=document.createElement('canvas');c.width=Math.round(im.width*s);c.height=Math.round(im.height*s);c.getContext('2d').drawImage(im,0,0,c.width,c.height);return new Promise(r=>c.toBlob(r,'image/jpeg',.85))}
function photos(v){
  const dlg=$('#dlg'),mine=D.vehicle_images.filter(i=>i.vehicle_id===v.id).sort((a,b)=>a.sort-b.sort||a.id-b.id);
  const again=async()=>{await load();photos(v)};
  dlg.innerHTML=`<h1>Photos: ${esc(v.stock_no)}</h1><p class="note">Upload only photos you have the seller's permission to use.</p><input type="file" id="up" multiple accept="image/jpeg,image/png,image/webp">
  <div class="grid">${mine.map((i,n)=>`<div class="card"><div class="pic"><img src="${esc(db.photoUrl(i.path))}" alt=""></div><div class="body">${actions(n?btn('Make cover',async()=>{await db.update('vehicle_images',i.id,{sort:Math.min(...mine.map(x=>x.sort))-1});await again()}):'<span class="tag">Cover</span>',btn('Remove',async()=>{await db.remove('vehicle_images',i.id);if(!D.vehicle_images.some(x=>x.path===i.path&&x.id!==i.id))await db.removeFile('vehicle-photos',i.path);await again()}))}</div></div>`).join('')}</div><p>${btn('Done',async()=>{dlg.close();await refresh()},'primary')}</p>`;
  $('#up').onchange=async e=>{try{let n=Math.max(0,...mine.map(i=>i.sort));for(const f of e.target.files){toast('Uploading '+f.name);const path=await db.upload('vehicle-photos',v.stock_no+'/'+crypto.randomUUID()+'.jpg',await shrink(f));await db.insert('vehicle_images',{vehicle_id:v.id,path,sort:++n})}await again()}catch(x){toast(x.message,true)}};
  if(!dlg.open)dlg.showModal();
}

const CSVCOLS=['make','model','variant','year','price','mileage','fuel_type','engine_capacity','engine_type','power','torque','transmission','drivetrain','body_type','exterior_colour','interior_colour','doors','seats','condition','vat_status','location','salesdesk_url','dealer_url','listing_source','description','status','last_verified'];
function parseCSV(t){const rows=[[]];let c='',q=false;t=t.replace(/^\uFEFF/,'');for(let i=0;i<t.length;i++){const x=t[i];if(q){if(x==='"'){if(t[i+1]==='"'){c+='"';i++}else q=false}else c+=x}else if(x==='"')q=true;else if(x===','){rows.at(-1).push(c);c=''}else if(x==='\n'||x==='\r'){if(x==='\r'&&t[i+1]==='\n')i++;rows.at(-1).push(c);c='';rows.push([])}else c+=x}rows.at(-1).push(c);return rows.filter(r=>r.some(v=>v.trim()))}
function download(name,text,type='text/csv'){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([text],{type}));a.download=name;a.click();URL.revokeObjectURL(a.href)}
const toCSV=rows=>rows.map(r=>r.map(v=>{let s=String(v??'');if(/^[=+\-@\t]/.test(s)&&typeof v!=='number')s="'"+s;return `"${s.replace(/"/g,'""')}"`}).join(',')).join('\r\n');
async function importCSV(file){
  const[head,...rows]=parseCSV(await file.text());const cols=head.map(h=>h.trim().toLowerCase());
  if(!['make','model','year','price'].every(c=>cols.includes(c)))throw new Error('CSV needs at least make, model, year and price columns.');
  let ok=0;const bad=[];
  for(const[n,r]of rows.entries()){const o={};cols.forEach((c,i)=>{const v=(r[i]||'').trim();if(v&&CSVCOLS.includes(c))o[c]=['year','price','mileage','doors','seats'].includes(c)?Number(v.replace(/[R\s,]|km/gi,'')):v});
    try{await db.insert('vehicles',o);ok++}catch(e){bad.push(`Row ${n+2}: ${e.message}`)}}
  await refresh();toast(`${ok} imported${bad.length?`, ${bad.length} failed. ${bad.slice(0,3).join(' | ')}`:''}`,bad.length>0);
}

const F={};
function filtered(key,defs,rows,text,draw){
  F[key]??={q:''};const f=F[key];
  const bar=`<div class="bar" data-f="${key}"><input name="q" placeholder="Search" value="${esc(f.q)}">${defs.map(([k,label,opts])=>`<select name="${k}"><option value="">${label}</option>${opts.map(([v,t])=>`<option value="${esc(v)}" ${f[k]==v?'selected':''}>${esc(t)}</option>`).join('')}</select>`).join('')}</div><div id="rows"></div>`;
  const run=()=>{const r=rows.filter(x=>(!f.q||text(x).toLowerCase().includes(f.q.toLowerCase()))&&defs.every(([k,,,get])=>!f[k]||String(get?get(x):x[k])===f[k]));$('#rows').innerHTML=`<p class="mute">${r.length} of ${rows.length}</p>`+draw(r)};
  return{bar,init(){$(`[data-f=${key}]`).oninput=e=>{f[e.target.name]=e.target.value;run()};run()}};
}
const pairs=a=>a.map(x=>[x,nice(x)]);

PAGES.inventory=()=>{
  const l=filtered('inv',[['status','All statuses',pairs(VSTAT)],['dealership_id','All dealerships',D.dealerships.map(d=>[d.id,d.name])],['check','Verification',[['due','Check due']],v=>stale(v)?'due':'']],D.vehicles,v=>`${v.stock_no} ${carName(v)}`,rows=>table(['Stock','Vehicle','Price','Status','Verified','Actions'],rows.map(v=>[esc(v.stock_no),`${esc(carName(v))}<br><span class="mute">${esc(dName(v.dealership_id))} · ${D.vehicle_images.filter(i=>i.vehicle_id===v.id).length} photos</span>`,R(v.price),tag(v.status),`${esc(v.last_verified||'Never')} ${stale(v)?tag('check due','warn'):''}`,actions(btn('Edit',()=>editVehicle(v)),btn('Photos',()=>photos(v)),
    ['available','reserved','unavailable'].includes(v.status)&&btn('Confirmed today',async()=>{if(!confirm(`Have you confirmed with the seller that ${v.stock_no} is ${v.status==='reserved'?'reserved':'available'} today?`))return;await db.update('vehicles',v.id,{status:v.status==='reserved'?'reserved':'available',last_verified:today()});await refresh()}),
    btn('Duplicate',async()=>{const{id,stock_no,date_added,updated_at,public_url,...c}=v;await db.insert('vehicles',{...c,status:'unavailable',last_verified:null});toast('Copy created as unavailable');await refresh()}),
    v.status!=='archived'&&btn('Archive',async()=>{if(!confirm('Archive '+v.stock_no+'?'))return;await db.update('vehicles',v.id,{status:'archived'});await refresh()}))])));
  const active=D.vehicles.filter(v=>v.status!=='archived').length;
  return{html:`<h1>Vehicle Inventory</h1><p class="mute">${active} of 150 planned active listings</p><div class="bar">${btn('Add vehicle',()=>editVehicle({status:'unavailable'}),'primary')}${btn('Export CSV',()=>download('vehicles.csv',toCSV([['stock_no',...CSVCOLS],...D.vehicles.map(v=>['stock_no',...CSVCOLS].map(c=>v[c]))])))}${btn('CSV template',()=>download('vehicle-import-template.csv',toCSV([CSVCOLS])))}<label>Import CSV <input type="file" id="imp" accept=".csv"></label></div>${l.bar}`,init(){l.init();$('#imp').onchange=e=>importCSV(e.target.files[0]).catch(x=>toast(x.message,true))}};
};

function manualEnquiry(){
  form('Record an enquiry',[['name','Buyer name'],['mobile','Mobile number'],['email','Email','email'],['vehicle_id','Vehicle','select',opt('vehicles',v=>v.stock_no+' '+carName(v),false)],['source','Source','select',['direct','whatsapp','facebook','salesdesk','website','other']],['preferred_contact','Preferred contact','select',['whatsapp','phone','email']],['budget','Budget (R)','money'],['finance_required','Needs finance','check'],['trade_in','Has trade-in','check'],['consent_contact','Buyer consented to contact and sharing with the dealership','check'],['consent_marketing','Buyer opted in to marketing','check'],['notes','Notes (say how and when consent was given)','textarea']],{source:'direct'},async o=>{
    const{name,mobile,email,...e}=o;if(!name||!mobile)throw new Error('Name and mobile number are required.');if(!e.vehicle_id)throw new Error('Add a vehicle first.');
    let m=mobile.replace(/\D/g,'');if(m.startsWith('27'))m='0'+m.slice(2);
    const same=D.buyers.find(b=>b.mobile_norm===m||(email&&b.email_norm===email.toLowerCase()));
    let b=same&&confirm(`${same.name} already has this mobile or email. Use the existing buyer?`)?same:await db.insert('buyers',{name,mobile,email,mobile_norm:m,email_norm:email?.toLowerCase()||null});
    if(D.enquiries.some(x=>x.buyer_id===b.id&&x.vehicle_id===e.vehicle_id&&!['lost','invalid','sale_confirmed'].includes(x.status)))throw new Error('This buyer already has an open enquiry for this vehicle.');
    const v=by('vehicles',e.vehicle_id);await db.insert('enquiries',{...e,buyer_id:b.id,salesdesk_url:v.salesdesk_url,broker_id:D.brokers.find(x=>x.user_id===me.id)?.id??null});
  });
}
function editEnquiry(e){const b=by('buyers',e.buyer_id);
  form(`${e.ref}: ${b.name}`,[['status','Status','select',ESTAT],['follow_up_on','Follow up on','date'],['broker_id','Assigned broker','select',opt('brokers',x=>x.name)],['preferred_contact','Preferred contact','select',['whatsapp','phone','email']],['budget','Budget (R)','money'],['finance_required','Needs finance','check'],['trade_in','Has trade-in','check'],['notes','Notes','textarea']],e,o=>{if(o.status==='sale_confirmed'&&e.status!=='sale_confirmed')throw new Error('Confirm the sale in the Sales Pipeline, with evidence.');return db.update('enquiries',e.id,o)},
  `${b.mobile||''} · ${b.email||'no email'} · ${vName(e.vehicle_id)} · via ${nice(e.source)} · contact consent ${e.consent_contact?'yes':'NO'} · marketing ${e.consent_marketing?'yes':'no'}`)}
const wa=(m,t='')=>{let n=String(m||'').replace(/\D/g,'');if(n.startsWith('0'))n='27'+n.slice(1);return `https://wa.me/${n}${t?'?text='+encodeURIComponent(t):''}`};
PAGES.enquiries=()=>{
  const l=filtered('enq',[['status','All statuses',pairs(ESTAT)],['source','All sources',pairs(SOURCES)],['vehicle_id','All vehicles',D.vehicles.map(v=>[v.id,v.stock_no+' '+v.make+' '+v.model])],['dealer','All dealerships',D.dealerships.map(d=>[d.id,d.name]),e=>by('vehicles',e.vehicle_id)?.dealership_id]],D.enquiries,e=>{const b=by('buyers',e.buyer_id);return `${e.ref} ${b.name} ${b.mobile} ${b.email} ${vName(e.vehicle_id)}`},rows=>table(['Ref','Received','Buyer','Vehicle','Source','Status','Actions'],rows.map(e=>{const b=by('buyers',e.buyer_id);return[esc(e.ref),day(e.received_at),`${esc(b.name)}<br><a href="tel:${esc(b.mobile)}">${esc(b.mobile)}</a> · <a href="${wa(b.mobile)}" target="_blank" rel="noopener">WhatsApp</a>`,esc(vName(e.vehicle_id)),tag(e.source),tag(e.status,e.status==='new'?'warn':''),actions(btn('Open',()=>editEnquiry(e)))]})));
  return{html:`<h1>Buyer Enquiries</h1><div class="bar">${btn('Record enquiry',manualEnquiry,'primary')}</div>${l.bar}`,init:l.init};
};

function editReferral(r){
  form(r.ref,[['dealership_id','Dealership','select',opt('dealerships',d=>d.name)],['status','Referral status','select',['captured','sent','acknowledged','disputed','closed']],['referral_date','Date sent','date'],['validity_days','Validity (days)','number'],['dealer_ack_by','Acknowledged by (name)'],['dealer_ack_on','Acknowledged on','date'],['salesdesk_ref','SalesDesk reference'],['evidence_path','Evidence file (email, screenshot, report)','file'],['evidence','Attribution evidence','textarea']],r,o=>db.update('referrals',r.id,o),`${bName(r.buyer_id)} · ${vName(r.vehicle_id)} · source ${nice(r.source)}. Record only what you can prove.`)}
PAGES.referrals=()=>{
  const l=filtered('ref',[['status','All statuses',pairs(['captured','sent','acknowledged','disputed','closed'])],['source','All sources',pairs(SOURCES)],['dealership_id','All dealerships',D.dealerships.map(d=>[d.id,d.name])]],D.referrals,r=>`${r.ref} ${bName(r.buyer_id)} ${vName(r.vehicle_id)}`,rows=>table(['Ref','Buyer / vehicle','Dealership','Source','Status','Expires','Actions'],rows.map(r=>{const sale=D.sales.find(s=>s.referral_id===r.id),d=by('dealerships',r.dealership_id),b=by('buyers',r.buyer_id),e=by('enquiries',r.enquiry_id);
    const msg=`Referral ${r.ref} from PixelPro Auto Desk.\nVehicle: ${vName(r.vehicle_id)}\nBuyer: ${b?.name}, ${b?.mobile}\nPlease reply to acknowledge this referral.`;
    return[esc(r.ref),`${esc(bName(r.buyer_id))}<br><span class="mute">${esc(vName(r.vehicle_id))}</span>`,esc(dName(r.dealership_id)),tag(r.source),tag(r.status),`${r.expires_on}${r.expires_on<today()&&!sale?' '+tag('expired','warn'):''}`,actions(btn('Update',()=>editReferral(r)),
      d&&e.consent_contact&&btn('Copy message',async()=>{await navigator.clipboard.writeText(msg);toast('Copied. After sending it, set the status to Sent.')}),
      r.evidence_path&&btn('Evidence',()=>openDoc(r.evidence_path)),
      sale?'<span class="tag">Deal open</span>':btn('Create deal',async()=>{await db.insert('sales',{referral_id:r.id,stage:r.status==='acknowledged'?'dealer_acknowledged':r.status==='sent'?'referral_sent':'new_buyer'});location.hash='pipeline';await refresh()}))]})));
  return{html:`<h1>Referral Tracking</h1><p class="note">SalesDesk and CarWiz internal tracking is not connected. External referrals rest on the evidence you attach.</p>${l.bar}`,init:l.init};
};

const DFIELDS=[['name','Business name'],['address','Physical address'],['province','Province','select',['','Gauteng','Western Cape','KwaZulu-Natal','Eastern Cape','Free State','Limpopo','Mpumalanga','North West','Northern Cape']],['contact_person','Contact person'],['phone','Telephone'],['email','Email','email'],['website','Website'],['stock_brands','Stock brands'],['relationship_status','Relationship','select',['prospect','contacted','interested','agreement_pending','active_partner','inactive','declined']],['last_contacted','Last contacted','date'],['notes','Notes','textarea']];
const editAgreement=a=>form('Commission agreement: '+dName(a.dealership_id),[['model','Model','select',['fixed','percentage','negotiated','custom']],['fixed_amount','Fixed amount (R)','money'],['percentage','Percentage of selling price','number'],['payment_terms_days','Payment terms (days)','number'],['start_date','Starts','date'],['end_date','Ends','date'],['status','Status','select',['draft','approved','ended']],['document_path','Agreement document','file'],['terms','Terms','textarea']],a,save('commission_agreements',a),'Enter exactly what was agreed. Approval needs the document and an administrator, and locks the figures.');
const agreementText=a=>`${a.model==='fixed'?R(a.fixed_amount):a.model==='percentage'?a.percentage+'%':nice(a.model)}${a.payment_terms_days!=null?`, ${a.payment_terms_days} days`:''}`;
function contacts(d){
  const dlg=$('#dlg');
  dlg.innerHTML=`<h1>${esc(d.name)}: contacts</h1>${table(['Name','Role','Phone','Email',''],D.dealership_contacts.filter(c=>c.dealership_id===d.id).map(c=>[esc(c.name),esc(c.role),esc(c.phone),esc(c.email),btn('Remove',async()=>{await db.remove('dealership_contacts',c.id);await load();contacts(d)})]))}<p class="bar">${btn('Add contact',()=>{dlg.close();form('New contact',[['name','Name'],['role','Role'],['phone','Phone'],['email','Email','email']],{dealership_id:d.id},save('dealership_contacts',{dealership_id:d.id}))},'primary')}${btn('Close',()=>dlg.close())}</p>`;
  if(!dlg.open)dlg.showModal();
}
PAGES.dealerships=()=>{
  const l=filtered('dea',[['relationship_status','All relationships',pairs(DFIELDS[8][3])]],D.dealerships,d=>`${d.name} ${d.province} ${d.stock_brands}`,rows=>table(['Dealership','Relationship','Agreements','Actions'],rows.map(d=>[`${esc(d.name)}<br><span class="mute">${esc([d.contact_person,d.phone,d.province].filter(Boolean).join(' · '))}</span>`,tag(d.relationship_status),D.commission_agreements.filter(a=>a.dealership_id===d.id).map(a=>`<div class="bar">${tag(a.status,a.status==='approved'?'ok':'')} ${esc(agreementText(a))} ${btn('Edit',()=>editAgreement(a))}${a.document_path?btn('File',()=>openDoc(a.document_path)):''}</div>`).join('')||'<span class="mute">None</span>',actions(btn('Edit',()=>form('Edit dealership',DFIELDS,d,save('dealerships',d))),btn('Contacts',()=>contacts(d)),btn('Add agreement',()=>editAgreement({dealership_id:d.id,status:'draft'})))])));
  return{html:`<h1>Dealership Network</h1><div class="bar">${btn('Add dealership',()=>form('Add dealership',DFIELDS,{},save('dealerships',{})),'primary')}</div>${l.bar}`,init:l.init};
};

function editSale(s){
  const locked=!!s.confirmed_at;
  const agr=[['','—'],...D.commission_agreements.filter(a=>a.dealership_id===s.dealership_id).map(a=>[a.id,`#${a.id} ${agreementText(a)} (${a.status})`])];
  const fields=locked?[['agreement_id','Commission agreement','select',agr],['notes','Notes','textarea']]:[['stage','Deal stage','select',STAGES.filter(x=>!['commission_approved','commission_paid'].includes(x))],['agreement_id','Commission agreement','select',agr],['selling_price','Selling price (R)','money'],['sale_date','Sale date','date'],['confirmation_method','Confirmed by','select',['','dealer_written','dealer_invoice','sale_document','verified_integration']],['dealer_confirmed_by','Dealer contact who confirmed'],['evidence_path','Evidence file','file'],['evidence_note','Evidence note','textarea'],['notes','Notes','textarea']];
  form(`Deal: ${bName(s.buyer_id)}`,fields,s,o=>{if(!locked&&['sale_completed','commission_pending'].includes(o.stage)&&!confirm('Confirm this sale? The vehicle will be marked sold and the sale details will be locked.'))throw new Error('Not confirmed.');return db.update('sales',s.id,o)},locked?`Sale confirmed ${day(s.confirmed_at)}. Price and evidence are locked.`:'A sale is confirmed only when you set Sale completed and supply evidence.');
}
PAGES.pipeline=()=>{
  const l=filtered('pip',[['stage','All stages',pairs(STAGES)],['dealership_id','All dealerships',D.dealerships.map(d=>[d.id,d.name])]],D.sales,s=>`${bName(s.buyer_id)} ${vName(s.vehicle_id)}`,rows=>table(['Buyer / vehicle','Dealership','Referral','Stage','Selling price','Actions'],rows.map(s=>[`${esc(bName(s.buyer_id))}<br><span class="mute">${esc(vName(s.vehicle_id))}</span>`,esc(dName(s.dealership_id)),esc(by('referrals',s.referral_id)?.ref),tag(s.stage,s.confirmed_at?'ok':''),R(s.selling_price),actions(btn('Update',()=>editSale(s)),s.evidence_path&&btn('Evidence',()=>openDoc(s.evidence_path)),s.confirmed_at&&!D.commission_ledger.some(c=>c.sale_id===s.id)&&btn('Open commission',async()=>{await db.insert('commissions',{sale_id:s.id});location.hash='commissions';await refresh()}))])),'No deals yet. Create one from Referral Tracking.');
  return{html:`<h1>Sales Pipeline</h1><div class="stats">${STAGES.map(x=>`<div class="stat"><span>${nice(x)}</span><b>${D.sales.filter(s=>s.stage===x).length}</b></div>`).join('')}</div><h2>Deals</h2>${l.bar}`,init:l.init};
};

function editCommission(c){
  const manual=['negotiated','custom'].includes(c.method)&&!c.approved_at;
  form('Commission #'+c.id,[['status','Status','select',CSTAT.filter(x=>!['partially_paid','paid'].includes(x)||x===c.status)],...(manual?[['amount','Agreed amount (R)','money']]:[]),['invoice_ref','Invoice reference'],['due_date','Payment due','date']],c,o=>db.update('commissions',c.id,o),`${dName(c.dealership_id)} · sold for ${R(c.selling_price)} · ${c.method?nice(c.method)+(c.percentage?' '+c.percentage+'%':''):'no agreement linked'} · amount ${R(c.amount)}`);
}
const pay=c=>form('Record payment for commission #'+c.id,[['amount','Amount received (R)','money'],['paid_on','Date received','date'],['reference','Payment reference']],{paid_on:today()},o=>db.insert('payments',{...o,commission_id:c.id}),`Outstanding: ${R(c.outstanding)}. Payments cannot be edited afterwards, so check the figure.`);
PAGES.commissions=()=>{
  const l=filtered('com',[['status','All statuses',pairs(CSTAT)],['dealership_id','All dealerships',D.dealerships.map(d=>[d.id,d.name])]],D.commission_ledger,c=>`${c.id} ${bName(c.buyer_id)} ${vName(c.vehicle_id)} ${c.invoice_ref}`,rows=>table(['#','Vehicle / buyer','Dealership','Amount','Paid','Outstanding','Status','Actions'],rows.map(c=>[c.id,`${esc(vName(c.vehicle_id))}<br><span class="mute">${esc(bName(c.buyer_id))} · ${esc(by('referrals',c.referral_id)?.ref)}</span>`,esc(dName(c.dealership_id)),R(c.amount),R(c.paid),R(c.outstanding),`${tag(c.status)}${c.due_date?`<br><span class="mute">due ${c.due_date}</span>`:''}`,actions(btn('Update',()=>editCommission(c)),c.outstanding>0&&['approved','invoice_pending','payment_pending','partially_paid'].includes(c.status)&&btn('Record payment',()=>pay(c)))])),'No commissions yet. Open one from a confirmed sale in the Sales Pipeline.');
  return{html:`<h1>Commission Ledger</h1>${l.bar}<h2>Payments</h2>${table(['Date','Commission','Amount','Reference'],D.payments.map(p=>[p.paid_on,'#'+p.commission_id,R(p.amount),esc(p.reference)]))}<h2>Hypothetical calculator (estimate only)</h2><form class="bar" id="calc" onsubmit="return false"><label>Vehicle price (R) <input name="p" type="number" min="0"></label><label>Illustrative rate (%) <input name="r" type="number" step="0.001" min="0" max="100"></label><b id="est"></b></form><p class="mute">An estimate. It is not saved and is not an agreed or payable commission.</p>`,
    init(){l.init();$('#calc').oninput=e=>{const f=e.currentTarget.elements;$('#est').textContent=f.p.value&&f.r.value?'Estimated commission: '+R(Math.round(f.p.value*f.r.value)/100):''}}};
};
