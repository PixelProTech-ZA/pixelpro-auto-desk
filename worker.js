const CONTACT={phone:'065 197 1461',whatsapp:'27640630575',email:'pixelprotechsolutions@proton.me'};
const json=(d,s=200)=>Response.json(d,{status:s,headers:{'cache-control':'no-store'}});
const fail=(m,s=400)=>json({error:m},s);

// Column names listed here are the only ones written, and PUBLIC is the only list sent to visitors.
const CAR=['make','model','variant','year','price','mileage','transmission','fuel_type','body_type','condition','colour','location','description','salesdesk_url','source_key','status','last_verified'];
const PRIVATE=['seller_name','seller_stock_no','registration','vin','photo_permission_ref'];
const PUBLIC=['id','stock_no','make','model','variant','year','price','mileage','transmission','fuel_type','body_type','condition','colour','location','description','salesdesk_url','status','date_added','last_verified'];
const STATUS=['available','reserved','sold','unavailable'];
const LIVE="('available','reserved')";

const txt=(v,n=300)=>String(v??'').trim().slice(0,n);
const hash=async s=>new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s)));
const today=()=>new Date(Date.now()+72e5).toISOString().slice(0,10);
const isSalesDesk=u=>{try{const x=new URL(u);return x.protocol==='https:'&&/^(www\.)?salesdesk\.co\.za$/.test(x.hostname)}catch{return false}};
const sourceKey=u=>u&&isSalesDesk(u)?new URL(u).pathname.toLowerCase().replace(/\/+$/,''):null;
const amount=v=>{const s=txt(v).replace(/^R\s*/i,'');return /^(\d+|\d{1,3}([ ,]\d{3})+)(\.\d{1,2})?$/.test(s)?Number(s.replace(/[ ,]/g,'')):NaN};

// Turns raw input into stored values. A blank stays null; a doubtful value is an error, never a guess.
function clean(b){
  const v={},errors=[];
  for(const f of[...CAR,...PRIVATE])v[f]=txt(b[f],f==='description'?3000:300)||null;
  for(const f of['price','mileage','year'])if(v[f]!==null){
    const n=amount(v[f]);
    if(Number.isNaN(n)||(f!=='price'&&!Number.isInteger(n)))errors.push(`${f} "${v[f]}" is not a clear number`);
    else v[f]=n;
  }
  if(typeof v.price==='number'&&v.price<=0)errors.push('price must be above zero');
  if(typeof v.year==='number'&&(v.year<1950||v.year>new Date().getUTCFullYear()+1))errors.push('year is out of range');
  if(v.status&&!STATUS.includes(v.status=v.status.toLowerCase()))errors.push('status is not recognised');
  if(v.salesdesk_url&&!isSalesDesk(v.salesdesk_url))errors.push('link must be a https://salesdesk.co.za/ address');
  for(const f of['vin','registration'])if(v[f])v[f]=v[f].toUpperCase().replace(/[\s-]/g,'')||null;
  v.source_key=sourceKey(v.salesdesk_url);
  return{v,errors};
}

async function isAdmin(req,env){
  if(!env.ADMIN_PASSWORD||!req.headers.get('x-admin'))return false;
  const ip=req.headers.get('cf-connecting-ip')||'local';
  const t=await env.DB.prepare("select count(*) n from login_attempts where ip=? and at>datetime('now','-15 minutes')").bind(ip).first();
  if(t.n>=5)throw{status:429,message:'Too many wrong passwords. Wait 15 minutes.'};
  const [a,b]=await Promise.all([hash(req.headers.get('x-admin')),hash(env.ADMIN_PASSWORD)]);
  if(crypto.subtle.timingSafeEqual(a,b))return true;
  await env.DB.prepare('insert into login_attempts(ip) values(?)').bind(ip).run();
  return false;
}

const images=`(select json_group_array(id) from photos p where p.vehicle_id=v.id) images`;
async function rows(db,sql){const {results}=await db.prepare(sql).all();return results.map(v=>({...v,images:JSON.parse(v.images)}))}
const publicCars=db=>rows(db,`select ${PUBLIC.map(f=>'v.'+f).join()},${images} from vehicles v where status in${LIVE} order by id desc`);
const adminCars=db=>rows(db,`select v.*,${PRIVATE.map(f=>'x.'+f).join()},${images} from vehicles v left join vehicle_private x on x.vehicle_id=v.id order by v.id desc`);

const insertCar=(db,v)=>{const car={...v,status:v.status||'unavailable'};return[
  db.prepare(`insert into vehicles(${CAR.join()}) values(${CAR.map(()=>'?').join()})`).bind(...CAR.map(f=>car[f])),
  db.prepare("update vehicles set stock_no='PPA-'||printf('%04d',id) where id=last_insert_rowid()"),
  db.prepare(`insert into vehicle_private(vehicle_id,${PRIVATE.join()}) values(last_insert_rowid(),${PRIVATE.map(()=>'?').join()})`).bind(...PRIVATE.map(f=>car[f]))];};
const updateCar=(db,id,v)=>[
  db.prepare(`update vehicles set ${CAR.map(f=>f+'=?').join()} where id=?`).bind(...CAR.map(f=>v[f]),id),
  db.prepare(`insert into vehicle_private(vehicle_id,${PRIVATE.join()}) values(?,${PRIVATE.map(()=>'?').join()}) on conflict(vehicle_id) do update set ${PRIVATE.map(f=>f+'=excluded.'+f).join()}`).bind(id,...PRIVATE.map(f=>v[f]))];

const keys=v=>[v.vin&&'vin:'+v.vin,v.registration&&'reg:'+v.registration,v.seller_name&&v.seller_stock_no&&`stock:${v.seller_name}|${v.seller_stock_no}`.toLowerCase(),v.source_key&&'link:'+v.source_key].filter(Boolean);

// Sorts each CSV row into new / changed / same / held. Writes nothing.
function classify(input,cars){
  const index=new Map();
  for(const c of cars)for(const k of keys(c))index.set(k,c);
  const seen=new Map();
  return input.map((raw,i)=>{
    const row=i+2,{v,errors}=clean({...raw,salesdesk_url:raw.source_url??raw.salesdesk_url});
    const out={row,label:[v.year,v.make,v.model].filter(Boolean).join(' ')||'(no name)',photo_prefix:txt(raw.photo_prefix,60)};
    const held=reason=>({...out,kind:'held',reason});
    if(errors.length)return held(errors.join('; '));
    const mine=keys(v);
    if(!mine.length)return held('needs a SalesDesk link, VIN, registration, or seller name plus stock number');
    const twin=mine.map(k=>seen.get(k)).find(Boolean);
    mine.forEach(k=>seen.set(k,row));
    if(twin)return held('same car as row '+twin);
    const found=[...new Set(mine.map(k=>index.get(k)).filter(Boolean))];
    if(found.length>1)return held('its identifiers belong to different cars: '+found.map(c=>c.stock_no).join(', '));
    const old=found[0];
    if(!old){
      const missing=['make','model','year','price'].filter(f=>v[f]===null);
      if(missing.length)return held('missing '+missing.join(', '));
      const note=v.status&&v.status!=='unavailable'?`file says ${v.status}; added as unavailable until you verify it`:'added as unavailable until you verify it';
      return{...out,kind:'new',note,values:{...v,status:v.status==='sold'?'sold':'unavailable',last_verified:null}};
    }
    for(const f of['vin','registration'])if(v[f]&&old[f]&&v[f]!==old[f])return held(`${f} differs from ${old.stock_no}`);
    const next={},changes=[];
    for(const f of[...CAR,...PRIVATE])next[f]=old[f]??null;
    for(const f of[...CAR,...PRIVATE]){
      if(f==='last_verified'||f==='source_key'||v[f]===null)continue;
      if(f==='status'&&!['sold','unavailable'].includes(v[f]))continue;
      if(String(v[f])!==String(old[f]??'')){next[f]=v[f];changes.push({field:f,from:old[f],to:v[f]})}
    }
    next.source_key=sourceKey(next.salesdesk_url);
    return{...out,id:old.id,stock_no:old.stock_no,kind:changes.length?'changed':'same',changes,values:next};
  });
}

export default{
  async fetch(req,env){
    const path=new URL(req.url).pathname,db=env.DB;
    const run=(q,...a)=>db.prepare(q).bind(...a).run();
    try{
      if(path.startsWith('/photo/')){
        const p=await db.prepare('select p.data,v.status from photos p join vehicles v on v.id=p.vehicle_id where p.id=?').bind(+path.slice(7)).first();
        const live=p&&['available','reserved'].includes(p.status);
        if(!p||(!live&&!await isAdmin(req,env)))return fail('Not found',404);
        return new Response(new Uint8Array(p.data),{headers:{'content-type':'image/jpeg','cache-control':live?'public,max-age=3600':'no-store'}});
      }
      if(path==='/api/public_vehicles')return json(await publicCars(db));
      if(path==='/api/public_contact')return json(CONTACT);
      const b=req.method==='POST'?await req.json():{};
      if(path==='/api/record_view'){
        await run("insert into views(vehicle_id,visitor,source) select ?1,?2,?3 where not exists(select 1 from views where vehicle_id=?1 and visitor=?2 and at>datetime('now','-30 minutes'))",+b.p_vehicle,txt(b.p_visitor,60),txt(b.p_source,20));
        return json(true);
      }
      if(path==='/api/submit_enquiry'){
        const p=b.p||{};
        if(p.website_hp)return json('received');
        const name=txt(p.name,100),mobile=txt(p.mobile,30),digits=mobile.replace(/\D/g,'');
        if(name.length<2)return fail('Please enter your name.');
        if(digits.length<9||digits.length>15)return fail('Please enter a valid mobile number.');
        if(p.consent_contact!=='true')return fail('We need your consent to contact you about this enquiry.');
        const car=await db.prepare(`select salesdesk_url from vehicles where id=? and status in${LIVE}`).bind(+p.vehicle_id).first();
        if(!car)return fail('This vehicle is no longer listed.');
        if(isSalesDesk(car.salesdesk_url))return fail('Please enquire about this vehicle on SalesDesk.');
        if((await db.prepare("select count(*) n from enquiries where at>datetime('now','-1 hour')").first()).n>=60)return fail('We are busy right now. Please phone or WhatsApp us.',429);
        const r=await run('insert into enquiries(vehicle_id,name,mobile,email,preferred_contact,budget,finance,trade_in,message,source,consent_marketing) values(?,?,?,?,?,?,?,?,?,?,?)',
          +p.vehicle_id,name,mobile,txt(p.email,150),txt(p.preferred_contact,10),txt(p.budget,9),+(p.finance==='true'),+(p.trade_in==='true'),txt(p.message,1500),txt(p.source,20),+(p.consent_marketing==='true'));
        return json('ENQ-'+r.meta.last_row_id);
      }
      if(!path.startsWith('/api/admin/'))return fail('Not found',404);
      if(!await isAdmin(req,env))return fail('Wrong password',401);
      const act=path.slice(11);
      if(act==='data')return json({cars:await adminCars(db),enquiries:(await db.prepare("select e.*,v.make||' '||v.model car,(select count(*) from views w where w.vehicle_id=e.vehicle_id) car_views from enquiries e left join vehicles v on v.id=e.vehicle_id order by e.id desc limit 500").all()).results});
      if(act==='car'){
        const{v,errors}=clean(b);
        for(const f of['make','model','year','price'])if(v[f]===null)errors.push(f+' is required');
        v.status||='unavailable';
        if(['available','reserved'].includes(v.status)&&!(/^\d{4}-\d\d-\d\d$/.test(v.last_verified)&&v.last_verified<=today()))errors.push('enter the date you actually checked availability (not in the future)');
        if(errors.length)return fail(errors.join('; '));
        await db.batch(b.id?updateCar(db,+b.id,v):insertCar(db,v));
      }else if(act==='import'){
        if(!Array.isArray(b.rows)||!b.rows.length||b.rows.length>500)return fail('The file needs 1 to 500 rows.');
        const report=classify(b.rows,await adminCars(db));
        const pick=Array.isArray(b.apply)?b.apply:[];
        if(pick.length>10)return fail('Apply at most 10 rows per request.');
        for(const r of report)if(pick.includes(r.row)&&(r.kind==='new'||r.kind==='changed')){
          try{
            const done=await db.batch(r.kind==='new'?insertCar(db,r.values):updateCar(db,r.id,r.values));
            r.id??=done[0].meta.last_row_id;r.kind='applied';
          }catch(e){console.error(e);r.kind='held';r.reason='the database refused it (duplicate or invalid value)'}
        }
        return json(report.map(({values,...r})=>({...r,permission:!!values?.photo_permission_ref})));
      }else if(act==='photo'){
        const own=await db.prepare('select photo_permission_ref r from vehicle_private where vehicle_id=?').bind(+b.vehicle_id).first();
        if(!own?.r)return fail('Record the photo permission reference on this car first.');
        const bytes=Uint8Array.from(atob(b.data),c=>c.charCodeAt(0));
        if(bytes.length>900000)return fail('Photo is too large');
        const r=await run('insert or ignore into photos(vehicle_id,data,name) values(?,?,?)',+b.vehicle_id,bytes,txt(b.name,150)||null);
        return json(!!r.meta.changes);
      }else if(act==='photo_delete')await run('delete from photos where id=?',+b.id);
      else if(act==='enquiry')await run('update enquiries set status=? where id=?',txt(b.status,20),+b.id);
      else if(act==='enquiry_delete')await run('delete from enquiries where id=?',+b.id);
      else return fail('Not found',404);
      return json(true);
    }catch(e){
      if(e.status)return fail(e.message,e.status);
      if(/UNIQUE/i.test(e.message))return fail('Another car already uses this link, VIN, registration or seller stock number.',409);
      console.error(e);return fail('Something went wrong',500);
    }
  }
};
