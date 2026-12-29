let pw='',data;
const app=$('#app'),call=(a,b={})=>api('/api/admin/'+a,b,pw);
const F=[['make'],['model'],['variant'],['year','number'],['price','number'],['mileage','number'],['transmission'],['fuel_type'],['body_type'],['condition'],['colour'],['location'],['salesdesk_url','url'],['last_verified','date']];
const PRIVATE=[['seller_name'],['seller_stock_no'],['registration'],['vin'],['photo_permission_ref']];
const field=c=>([n,t])=>`<label>${nice(n)}<input name="${n}" type="${t||'text'}" value="${esc(c[n])}" ${['make','model','year','price'].includes(n)?'required':''}></label>`;
async function load(){data=await call('data');draw()}
function draw(){
  app.innerHTML=`<h1>Cars</h1><p><button class="primary" data-edit="0">Add car</button> <button id="imp">Import CSV</button></p><div id="import"></div><div class="scroll"><table>${data.cars.map(c=>`<tr><td>${esc(c.stock_no)}</td><td>${esc(carName(c))}</td><td>${R(c.price)}</td><td>${esc(c.status)}</td><td>${c.images.length} photos</td><td><button data-edit="${c.id}">Edit</button></td></tr>`).join('')}</table></div>
  <div id="edit"></div><h1>Enquiries</h1><div class="scroll"><table>${data.enquiries.map(e=>`<tr><td>${esc(e.at.slice(0,10))}</td><td>${esc(e.name)}<br><a href="tel:${esc(e.mobile)}">${esc(e.mobile)}</a><br>${esc(e.email)}</td><td>${esc(e.car)}<br>${esc(e.source)}, ${e.car_views} views</td><td>${esc(e.message)}<br>${e.finance?'Needs finance. ':''}${e.trade_in?'Has trade-in. ':''}${e.budget?'Budget R'+esc(e.budget):''}</td>
  <td><select data-status="${e.id}">${['new','contacted','referred','sold','lost'].map(s=>`<option ${s===e.status?'selected':''}>${s}</option>`).join('')}</select></td><td><button data-del="${e.id}">Delete</button></td></tr>`).join('')||'<tr><td>No enquiries yet.</td></tr>'}</table></div>`;
}
function edit(id){
  const c=data.cars.find(x=>x.id===id)||{status:'unavailable'};
  $('#edit').innerHTML=`<form class="form" id="car">${F.map(field(c)).join('')}<p class="wide note">Private. Visitors never receive these five fields.</p>${PRIVATE.map(field(c)).join('')}
  <label>Status<select name="status">${['available','reserved','sold','unavailable'].map(s=>`<option ${s===c.status?'selected':''}>${s}</option>`).join('')}</select></label>
  <label class="wide">Description<textarea name="description">${esc(c.description)}</textarea></label>
  ${c.id?`<label class="wide">Add photos<input type="file" id="files" accept="image/*" multiple></label><div class="wide thumbs">${c.images.map(p=>`<img data-src="${p}" alt="Photo" data-photo="${p}" title="Click to delete">`).join('')}</div>`:'<p class="wide">Save first, then add photos.</p>'}
  <button class="primary wide">Save</button></form>`;
  $('#car').onsubmit=async e=>{e.preventDefault();await call('car',{...Object.fromEntries(new FormData(e.target)),id:c.id});await load();toast('Saved')};
  if(c.id)$('#files').onchange=async e=>{
    for(const f of e.target.files){
      await sendPhoto(c.id,f);
    }
    await load();edit(c.id);
  };
  $$('#edit img[data-src]').forEach(async i=>{const r=await fetch('/photo/'+i.dataset.src,{headers:{'x-admin':pw}});if(r.ok)i.src=URL.createObjectURL(await r.blob())});
  $('#edit').scrollIntoView();
}
async function sendPhoto(vehicle_id,f){
  const img=await createImageBitmap(f),s=Math.min(1,1280/Math.max(img.width,img.height)),cv=document.createElement('canvas');
  cv.width=img.width*s;cv.height=img.height*s;cv.getContext('2d').drawImage(img,0,0,cv.width,cv.height);
  return call('photo',{vehicle_id,name:f.name,data:cv.toDataURL('image/jpeg',.75).split(',')[1]});
}
app.onclick=async e=>{
  if(e.target.id==='imp')return importer();
  const d=e.target.dataset;
  if(d.edit!==undefined)edit(+d.edit);
  if(d.del&&e.target.textContent==='Delete')e.target.textContent='Tap again';
  else if(d.del){await call('enquiry_delete',{id:d.del});await load()}
  if(d.photo){await call('photo_delete',{id:d.photo});e.target.remove();data=await call('data')}
};
app.onchange=e=>{const id=e.target.dataset.status;if(id)call('enquiry',{id,status:e.target.value})};
app.innerHTML='<h1>Sign in</h1><form class="form" id="login"><label>Password<input type="password" name="pw" required></label><button class="primary">Sign in</button></form>';
$('#login').onsubmit=async e=>{e.preventDefault();pw=e.target.pw.value;await load()};
