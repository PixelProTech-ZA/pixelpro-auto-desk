const CONTACT={phone:'065 197 1461',whatsapp:'27651971461',email:'pixelprotechsolutions@proton.me'};
const json=(d,s=200)=>Response.json(d,{status:s,headers:{'cache-control':'no-store'}});
const fail=(m,s=400)=>json({error:m},s);
const FIELDS=['make','model','variant','year','price','mileage','transmission','fuel_type','body_type','location','description','salesdesk_url','status','last_verified'];
const txt=(v,n)=>String(v??'').trim().slice(0,n);
const hash=async s=>new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s)));
async function isAdmin(req,env){
  if(!env.ADMIN_PASSWORD)return false;
  const [a,b]=await Promise.all([hash(req.headers.get('x-admin')||''),hash(env.ADMIN_PASSWORD)]);
  return crypto.subtle.timingSafeEqual(a,b);
}
async function vehicles(db,where){
  const {results}=await db.prepare(`select v.*,(select json_group_array(id) from photos p where p.vehicle_id=v.id) images from vehicles v ${where} order by id desc`).all();
  return results.map(v=>({...v,images:JSON.parse(v.images)}));
}
export default{
  async fetch(req,env){
    const path=new URL(req.url).pathname,db=env.DB;
    const run=(q,...a)=>db.prepare(q).bind(...a).run();
    try{
      if(path.startsWith('/photo/')){
        const p=await db.prepare('select data from photos where id=?').bind(+path.slice(7)).first();
        return p?new Response(new Uint8Array(p.data),{headers:{'content-type':'image/jpeg','cache-control':'public,max-age=86400'}}):fail('Not found',404);
      }
      if(path==='/api/public_vehicles')return json(await vehicles(db,"where status in('available','reserved')"));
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
        if(!await db.prepare("select 1 from vehicles where id=? and status in('available','reserved')").bind(+p.vehicle_id).first())return fail('This vehicle is no longer listed.');
        if((await db.prepare("select count(*) n from enquiries where at>datetime('now','-1 hour')").first()).n>=60)return fail('We are busy right now. Please phone or WhatsApp us.',429);
        const r=await run('insert into enquiries(vehicle_id,name,mobile,email,preferred_contact,budget,finance,trade_in,message,source,consent_marketing) values(?,?,?,?,?,?,?,?,?,?,?)',
          +p.vehicle_id,name,mobile,txt(p.email,150),txt(p.preferred_contact,10),txt(p.budget,9),+(p.finance==='true'),+(p.trade_in==='true'),txt(p.message,1500),txt(p.source,20),+(p.consent_marketing==='true'));
        return json('ENQ-'+r.meta.last_row_id);
      }
      if(!path.startsWith('/api/admin/'))return fail('Not found',404);
      if(!await isAdmin(req,env))return fail('Wrong password',401);
      const act=path.slice(11);
      if(act==='data')return json({cars:await vehicles(db,''),enquiries:(await db.prepare("select e.*,v.make||' '||v.model car,(select count(*) from views w where w.vehicle_id=e.vehicle_id) car_views from enquiries e left join vehicles v on v.id=e.vehicle_id order by e.id desc limit 500").all()).results});
      if(act==='car'){
        const vals=FIELDS.map(f=>txt(b[f],f==='description'?3000:300)||null);
        if(b.salesdesk_url&&!/^https?:\/\//i.test(b.salesdesk_url))return fail('The SalesDesk link must start with https://');
        if(['available','reserved'].includes(b.status)&&!b.last_verified)return fail('Enter the date you checked availability.');
        if(b.id)await run(`update vehicles set ${FIELDS.map(f=>f+'=?').join()} where id=?`,...vals,+b.id);
        else{
          const r=await run(`insert into vehicles(${FIELDS.join()}) values(${FIELDS.map(()=>'?').join()})`,...vals);
          await run("update vehicles set stock_no='PPA-'||printf('%04d',id) where id=?",r.meta.last_row_id);
        }
      }else if(act==='photo'){
        const bytes=Uint8Array.from(atob(b.data),c=>c.charCodeAt(0));
        if(bytes.length>900000)return fail('Photo is too large');
        await run('insert into photos(vehicle_id,data) values(?,?)',+b.vehicle_id,bytes);
      }else if(act==='photo_delete')await run('delete from photos where id=?',+b.id);
      else if(act==='enquiry')await run('update enquiries set status=? where id=?',txt(b.status,20),+b.id);
      else if(act==='enquiry_delete')await run('delete from enquiries where id=?',+b.id);
      else return fail('Not found',404);
      return json(true);
    }catch(e){console.error(e);return fail('Something went wrong',500)}
  }
};
