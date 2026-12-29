(async()=>{
const app=$('#app');
if(!configured()){app.innerHTML='<p class="note">The showroom is not connected yet. Add your Supabase details to config.js.</p>';return}
const db=makeDB(false);
const store={get(k){try{return localStorage.getItem(k)}catch{return null}},set(k,v){try{localStorage.setItem(k,v)}catch{}}};
let visitor=store.get('ppa-visitor');if(!visitor){visitor=Date.now().toString(36)+Math.random().toString(36).slice(2,10);store.set('ppa-visitor',visitor)}
const q=new URLSearchParams(location.search);
const guess=()=>{const s=(q.get('src')||'').toLowerCase();if(s)return s;const r=document.referrer;if(/facebook|fb\.|instagram/.test(r))return'facebook';if(/whatsapp|wa\.me/.test(r))return'whatsapp';if(/salesdesk/.test(r))return'salesdesk';if(!r)return'direct';try{return new URL(r).host===location.host?'website':'other'}catch{return'other'}};
if(q.get('src')||!sessionStorage.getItem('ppa-src'))sessionStorage.setItem('ppa-src',guess());
const source=sessionStorage.getItem('ppa-src');
let cars,contact;
try{[cars,contact]=await Promise.all([db.rpc('public_vehicles'),db.rpc('public_contact')])}catch(e){app.innerHTML='<p class="note">We could not load the vehicles. Please try again shortly.</p>';throw e}
$('#foot').innerHTML=`<p>${esc(DISCLOSURE)}</p><p>Contact: Call <a href="tel:${esc(contact.phone)}">${esc(contact.phone)}</a> · <a href="https://wa.me/${esc(contact.whatsapp)}">WhatsApp ${esc(contact.whatsapp.replace(/^27(\d\d)(\d{3})(\d{4})$/,"0$1 $2 $3"))}</a> · <a href="mailto:${esc(contact.email)}">${esc(contact.email)}</a> · <a href="cars-privacy.html">Privacy policy</a></p>`;
const img=(c,i=0)=>c.images[i]?`<img src="${esc(db.photoUrl(c.images[i]))}" alt="${esc(carName(c))}" loading="lazy">`:'Photo to follow';
const avail=c=>c.status==='reserved'?'<span class="tag warn">Reserved</span>':'';
const id=q.get('id');
// Direct phone and WhatsApp stay only where the enquiry belongs to us, not to a SalesDesk link.
const shown=id?cars.filter(c=>c.stock_no===id):cars;
if(shown.length&&shown.every(c=>isSalesDesk(c.salesdesk_url)))$('#foot').innerHTML=`<p>${esc(DISCLOSURE)}</p><p><a href="cars-privacy.html">Privacy policy</a></p>`;
if(/\/car(\.html)?$/.test(location.pathname)||id){
  const c=cars.find(x=>x.stock_no===id);
  if(!c){app.innerHTML='<h1>Vehicle not listed</h1><p>It may have been sold or withdrawn. <a href="cars.html">See current cars</a>.</p>';return}
  document.title=`${carName(c)} – ${R(c.price)} | PixelPro Auto Desk`;
  $('meta[name=description]').content=`${carName(c)}, ${c.mileage!=null?c.mileage.toLocaleString()+' km, ':''}${c.location||'South Africa'}. Offered through PixelPro Auto Desk, independent vehicle broker.`;
  const ld=document.createElement('script');ld.type='application/ld+json';ld.textContent=JSON.stringify({'@context':'https://schema.org','@type':'Car',name:carName(c),brand:c.make,model:c.model,vehicleModelDate:String(c.year),offers:{'@type':'Offer',price:c.price,priceCurrency:'ZAR'}});document.head.append(ld);
  db.rpc('record_view',{p_vehicle:c.id,p_source:source,p_visitor:visitor}).catch(()=>{});
  const specs=[['Year',c.year],['Mileage',c.mileage!=null&&c.mileage.toLocaleString()+' km'],['Condition',c.condition],['Transmission',c.transmission],['Fuel',c.fuel_type],['Engine capacity',c.engine_capacity],['Engine type',c.engine_type],['Power',c.power],['Torque',c.torque],['Drivetrain',c.drivetrain],['Body type',c.body_type],['Colour',c.colour],['Interior colour',c.interior_colour],['Doors',c.doors],['Seats',c.seats],['VAT status',c.vat_status],['Dealer location',c.location],['Stock number',c.stock_no]].filter(x=>x[1]);
  app.innerHTML=`<div class="detail"><div>${c.images.length?`<img class="main-pic" id="big" src="${esc(db.photoUrl(c.images[0]))}" alt="${esc(carName(c))}"><div class="thumbs">${c.images.map(p=>`<img src="${esc(db.photoUrl(p))}" alt="Photo">`).join('')}</div>`:'<p class="note">Photos to follow.</p>'}
  <h2>Specifications</h2><div class="scroll"><table>${specs.map(([k,v])=>`<tr><th>${k}</th><td>${esc(v)}</td></tr>`).join('')}</table></div>
  ${c.description?`<h2>Description</h2><p style="white-space:pre-wrap">${esc(c.description)}</p>`:''}</div>
  <div><h1>${esc(carName(c))}</h1><div class="price">${R(c.price)}</div>${avail(c)}
  <p class="note">Availability last checked ${esc(c.last_verified)}. It is not guaranteed until the seller confirms it.</p>
  ${isSalesDesk(c.salesdesk_url)?`<h2 id="enquire">Your enquiry</h2><p>You finish your enquiry on SalesDesk through our broker link. Check that the form names PixelPro before you send it.</p><p><a class="btn" id="sd" href="${esc(c.salesdesk_url)}" target="_blank" rel="noopener">Enquire on SalesDesk</a></p><p class="mute">${esc(DISCLOSURE)}</p></div></div>`:`<p><a class="btn" href="#enquire">I want this one</a></p>
  <h2 id="enquire">Your enquiry</h2><form class="form" id="f">
  <label class="wide">Name<input name="name" required minlength="2" autocomplete="name"></label><label>Mobile number<input name="mobile" required type="tel" autocomplete="tel"></label><label>Email (optional)<input name="email" type="email" autocomplete="email"></label>
  <label>Contact me by<select name="preferred_contact"><option value="whatsapp">WhatsApp</option><option value="phone">Phone call</option><option value="email">Email</option></select></label><label>Budget in rand (optional)<input name="budget" inputmode="numeric" pattern="[0-9]{1,9}"></label>
  <label class="check"><input type="checkbox" name="finance">I need finance</label><label class="check"><input type="checkbox" name="trade_in">I have a trade-in</label>
  <label class="wide">Message<textarea name="message" maxlength="1500"></textarea></label><input class="hp" name="website_hp" tabindex="-1" autocomplete="off" aria-hidden="true">
  <label class="check wide"><input type="checkbox" name="consent_contact" required><span>I consent to PixelPro Auto Desk contacting me and sharing my details with this vehicle's dealership or seller, as set out in the <a href="cars-privacy.html">privacy policy</a>.</span></label>
  <label class="check wide"><input type="checkbox" name="consent_marketing">Send me news about other vehicles (optional)</label><button class="primary wide">Send it</button></form><p class="mute">${esc(DISCLOSURE)}</p></div></div>`}`;
  $$('.thumbs img').forEach(t=>t.onclick=()=>$('#big').src=t.src);
  if($('#f'))$('#f').onsubmit=async e=>{e.preventDefault();const b=$('button',e.target);b.disabled=true;
    const p=Object.fromEntries(new FormData(e.target));for(const k of['finance','trade_in','consent_contact','consent_marketing'])p[k]=String(k in p);
    try{const ref=await db.rpc('submit_enquiry',{p:{...p,vehicle_id:c.id,source,visitor}});e.target.outerHTML=`<p class="note">Thank you. Your enquiry has been received${ref!=='received'?` (reference ${esc(ref)})`:''}.</p>`}catch(x){b.disabled=false;toast(x.message,true)}};
  return;
}
const opts=k=>[...new Set(cars.map(c=>c[k]).filter(Boolean))].sort().map(v=>`<option>${esc(v)}</option>`).join('');
const picked=new Set();FX.controls();
app.innerHTML=`${FX.hero(cars)}<form class="bar" id="flt" onsubmit="return false">
<input name="text" placeholder="Make or model"><select name="make"><option value="">All makes</option>${opts('make')}</select>
<input name="pmin" type="number" placeholder="Min price"><input name="pmax" type="number" placeholder="Max price"><input name="kmax" type="number" placeholder="Max km"><input name="ymin" type="number" placeholder="From year">
<select name="transmission"><option value="">Any transmission</option>${opts('transmission')}</select><select name="body_type"><option value="">Any body type</option>${opts('body_type')}</select><select name="fuel_type"><option value="">Any fuel</option>${opts('fuel_type')}</select><button type="reset">Clear</button></form>
<div class="bar"><span id="count" class="mute"></span><button id="cmp" disabled>Compare (0)</button></div><div class="grid" id="list"></div><dialog id="dlg"></dialog><p class="note">${esc(DISCLOSURE)}</p>`;
function draw(){
  const f=Object.fromEntries(new FormData($('#flt')));
  const rows=cars.filter(c=>(!f.text||`${c.make} ${c.model} ${c.variant||''}`.toLowerCase().includes(f.text.toLowerCase()))&&['make','transmission','body_type','fuel_type'].every(k=>!f[k]||c[k]===f[k])&&(!f.pmin||c.price>=+f.pmin)&&(!f.pmax||c.price<=+f.pmax)&&(!f.kmax||(c.mileage!=null&&c.mileage<=+f.kmax))&&(!f.ymin||c.year>=+f.ymin));
  $('#count').textContent=`${rows.length} of ${cars.length} vehicles`;
  $('#list').innerHTML=rows.map(c=>`<article class="card">${FX.badge(c)}<a class="pic" href="car.html?id=${esc(c.stock_no)}">${img(c)}</a><div class="body"><a href="car.html?id=${esc(c.stock_no)}"><b>${esc(carName(c))}</b></a><span class="mute">${[c.mileage!=null&&c.mileage.toLocaleString()+' km',c.transmission,c.fuel_type,c.location].filter(Boolean).map(esc).join(' · ')}</span><span class="price">${R(c.price)}</span>${avail(c)}<a class="btn grab" href="car.html?id=${esc(c.stock_no)}">I want this one</a><label class="check"><input type="checkbox" data-c="${c.id}" ${picked.has(c.id)?'checked':''}>Compare</label></div></article>`).join('')||'<p>No vehicles match.</p>';
}
$('#flt').oninput=draw;$('#flt').onreset=()=>setTimeout(draw);
$('#list').onchange=e=>{const n=+e.target.dataset.c;if(!n)return;if(e.target.checked){if(picked.size>=3){e.target.checked=false;return toast('Compare up to 3 vehicles',true)}picked.add(n)}else picked.delete(n);$('#cmp').textContent=`Compare (${picked.size})`;$('#cmp').disabled=picked.size<2};
$('#cmp').onclick=()=>{const s=cars.filter(c=>picked.has(c.id));$('#dlg').innerHTML=`<div class="scroll"><table><tr><th></th>${s.map(c=>`<td><b>${esc(carName(c))}</b></td>`).join('')}</tr>${['price','year','mileage','transmission','fuel_type','body_type','engine_capacity','power','torque','drivetrain','condition','location'].map(k=>`<tr><th>${nice(k)}</th>${s.map(c=>`<td>${k==='price'?R(c[k]):esc(c[k]??'—')}</td>`).join('')}</tr>`).join('')}</table></div><p><button onclick="this.closest('dialog').close()">Close</button></p>`;$('#dlg').showModal()};
draw();
})();
