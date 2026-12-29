// CSV import: read the file, preview it on the server, apply only the ticked rows.
const COLUMNS='source_url,seller_name,seller_stock_no,registration,vin,make,model,variant,year,price,mileage,transmission,fuel_type,body_type,condition,colour,location,description,status,last_verified,photo_prefix,photo_permission_ref'.split(',');
function parseCSV(text){
  text=text.replace(/^\uFEFF/,'');
  const head=text.split(/\r?\n/,1)[0],sep=head.split(';').length>head.split(',').length?';':',';
  const out=[[]];let cell='',quoted=false;
  for(let i=0;i<text.length;i++){
    const ch=text[i];
    if(quoted){if(ch!=='"')cell+=ch;else if(text[i+1]==='"'){cell+='"';i++}else quoted=false}
    else if(ch==='"'&&!cell)quoted=true;
    else if(ch===sep){out.at(-1).push(cell);cell=''}
    else if(ch==='\n'){out.at(-1).push(cell.replace(/\r$/,''));cell='';out.push([])}
    else cell+=ch;
  }
  if(quoted)throw new Error('The file has an unclosed quote.');
  out.at(-1).push(cell.replace(/\r$/,''));
  const [names,...body]=out,cols=names.map(n=>n.trim().toLowerCase()),unknown=cols.filter(c=>!COLUMNS.includes(c));
  if(unknown.length)throw new Error('Unknown columns: '+unknown.join(', '));
  while(body.length&&body.at(-1).every(c=>!c.trim()))body.pop();
  return body.map((r,i)=>{if(r.length!==cols.length)throw new Error(`Row ${i+2} has ${r.length} cells, expected ${cols.length}.`);return Object.fromEntries(cols.map((c,j)=>[c,r[j]]))});
}
function importer(){
  const box=$('#import');let rows=[],report=[];
  box.innerHTML=`<h2>Import vehicles from CSV</h2><p class="mute">Nothing is saved until you press Apply. Blank cells never erase stored values.</p><p><button type="button" id="tpl">Download blank template</button></p><input type="file" id="csv" accept=".csv,text/csv"><div id="result"></div>`;
  $('#tpl').onclick=()=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([COLUMNS.join(',')+'\n'],{type:'text/csv'}));a.download='auto-desk-import-template.csv';a.click()};
  const show=()=>{
    const count=k=>report.filter(r=>r.kind===k).length;
    const detail=r=>r.reason||r.note||(r.changes||[]).map(c=>`${nice(c.field)}: ${c.from??'blank'} → ${c.to}`).join('; ')||'';
    $('#result').innerHTML=`<p id="sum">${['new','changed','same','held','applied'].map(k=>`<span class="tag">${nice(k)} ${count(k)}</span>`).join(' ')}</p><div class="scroll"><table><tr><th>Apply</th><th>Row</th><th>Result</th><th>Vehicle</th><th>Details</th></tr>${report.map(r=>`<tr><td>${['new','changed'].includes(r.kind)?`<input type="checkbox" data-row="${r.row}" ${r.kind==='new'?'checked':''} aria-label="Apply row ${r.row}">`:''}</td><td>${r.row}</td><td>${esc(r.kind)}</td><td>${esc(r.label)}</td><td>${esc(detail(r))}</td></tr>`).join('')}</table></div>
    <p><button type="button" class="primary" id="apply">Apply ticked rows</button></p>
    <label>Photos for these cars (file names start with the photo_prefix, then _ or -)<input type="file" id="pics" accept="image/*" multiple></label><p id="picmsg" class="mute"></p>`;
    $('#apply').onclick=async e=>{
      const pick=$$('#result [data-row]:checked').map(i=>+i.dataset.row);if(!pick.length)return toast('Tick at least one row',true);
      e.target.disabled=true;
      for(let i=0;i<pick.length;i+=10){
        const part=pick.slice(i,i+10),res=await call('import',{rows,apply:part});
        report=report.map(r=>{const n=res.find(x=>x.row===r.row);return part.includes(r.row)?n:r});
      }
      data=await call('data');show();toast('Import finished');
    };
    $('#pics').onchange=async e=>{
      let added=0,skipped=0;const problems=[];
      for(const f of e.target.files){
        const name=f.name.toLowerCase();
        const hit=report.filter(r=>r.id&&r.photo_prefix&&[r.photo_prefix+'_',r.photo_prefix+'-'].some(p=>name.startsWith(p.toLowerCase())));
        if(hit.length!==1){problems.push(f.name+': '+(hit.length?'matches more than one car':'no saved car has this prefix'));continue}
        try{(await sendPhoto(hit[0].id,f))?added++:skipped++}catch(x){problems.push(f.name+': '+x.message)}
      }
      data=await call('data');$('#picmsg').textContent=`${added} added, ${skipped} already there, ${problems.length} not added. ${problems.join(' | ')}`;
    };
  };
  $('#csv').onchange=async e=>{
    $('#result').innerHTML='';
    if(!e.target.files[0])return;
    rows=parseCSV(await e.target.files[0].text());report=await call('import',{rows});show();
  };
  box.scrollIntoView();
}
