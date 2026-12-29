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
const configured=()=>window.DB||!CONFIG.url.includes('YOUR-PROJECT');

// Data layer. Everything that talks to the backend is here.
function makeDB(keepLogin){
  if(window.DB) return window.DB;
  const sb=supabase.createClient(CONFIG.url,CONFIG.anonKey,{auth:{persistSession:keepLogin,autoRefreshToken:keepLogin,storageKey:keepLogin?'autodesk-admin':'autodesk-public'}});
  const ok=({data,error})=>{if(error)throw new Error(error.message);return data};
  return {
    async list(t,{order='id',asc=false}={}){let all=[];for(let i=0;;i+=1000){const d=ok(await sb.from(t).select('*').order(order,{ascending:asc}).range(i,i+999));all=all.concat(d);if(d.length<1000)return all}},
    async insert(t,row){return ok(await sb.from(t).insert(row).select().single())},
    async update(t,id,row){return ok(await sb.from(t).update(row).eq('id',id).select().single())},
    async remove(t,id){const d=ok(await sb.from(t).delete().eq('id',id).select());if(!d.length)throw new Error('Not deleted. Only an administrator can delete this.')},
    async rpc(f,args){return ok(await sb.rpc(f,args))},
    async upload(b,path,file){ok(await sb.storage.from(b).upload(path,file,{contentType:file.type}));return path},
    async removeFile(b,path){ok(await sb.storage.from(b).remove([path]))},
    photoUrl:p=>sb.storage.from('vehicle-photos').getPublicUrl(p).data.publicUrl,
    async docUrl(p){return ok(await sb.storage.from('documents').createSignedUrl(p,120)).signedUrl},
    async user(){return (await sb.auth.getSession()).data.session?.user||null},
    async signIn(email,password){ok(await sb.auth.signInWithPassword({email,password}))},
    async signOut(){await sb.auth.signOut()},
    async setPassword(password){ok(await sb.auth.updateUser({password}))}
  };
}
