-- PixelPro Auto Desk: database schema. Run once in the Supabase SQL editor on a new project.
create sequence vehicle_no; create sequence enquiry_no; create sequence referral_no;

create table users(id uuid primary key references auth.users on delete cascade, email text,
  role text not null default 'none' check(role in('admin','broker','none')), created_at timestamptz default now());
create table brokers(id bigint generated always as identity primary key, user_id uuid unique references users on delete set null,
  name text not null, phone text, email text, created_at timestamptz default now());

create table system_settings(id int primary key default 1 check(id=1),
  stale_days int not null default 7 check(stale_days>0), attribution_days int not null default 30 check(attribution_days>0),
  unanswered_hours int not null default 4 check(unanswered_hours>0), followup_days int not null default 14 check(followup_days>0),
  phone text default '065 197 1461', whatsapp text default '27651971461', email text default 'pixelprotechsolutions@proton.me',
  public_base_url text default 'https://pixelprotechsolutions.co.za');
insert into system_settings default values;

create table dealerships(id bigint generated always as identity primary key, name text not null, address text, province text,
  contact_person text, phone text, email text, website text, stock_brands text,
  relationship_status text not null default 'prospect' check(relationship_status in('prospect','contacted','interested','agreement_pending','active_partner','inactive','declined')),
  last_contacted date, notes text, created_at timestamptz default now());
create table dealership_contacts(id bigint generated always as identity primary key, dealership_id bigint not null references dealerships on delete cascade,
  name text not null, role text, phone text, email text);
create table commission_agreements(id bigint generated always as identity primary key, dealership_id bigint not null references dealerships,
  model text not null check(model in('fixed','percentage','negotiated','custom')), fixed_amount numeric(12,2) check(fixed_amount>0),
  percentage numeric(6,3) check(percentage>0 and percentage<=100), terms text, payment_terms_days int check(payment_terms_days>=0),
  start_date date, end_date date, document_path text,
  status text not null default 'draft' check(status in('draft','approved','ended')), approved_at timestamptz, approved_by uuid,
  created_at timestamptz default now());

create table vehicles(id bigint generated always as identity primary key,
  stock_no text unique not null default 'PPA-'||lpad(nextval('vehicle_no')::text,4,'0'),
  make text not null, model text not null, variant text, year int not null check(year between 1900 and 2100),
  price numeric(12,2) not null check(price>0), mileage int check(mileage>=0), engine_capacity text, engine_type text, fuel_type text,
  power text, torque text, transmission text, drivetrain text, body_type text, exterior_colour text, interior_colour text,
  doors int check(doors between 1 and 9), seats int check(seats between 1 and 60), condition text, vat_status text,
  dealership_id bigint references dealerships, location text, description text, listing_source text,
  salesdesk_url text check(salesdesk_url ~* '^https?://'), dealer_url text check(dealer_url ~* '^https?://'), public_url text check(public_url ~* '^https?://'),
  status text not null default 'unavailable' check(status in('available','reserved','sold','unavailable','archived')),
  date_added date not null default current_date, last_verified date, updated_at timestamptz default now());
create table vehicle_images(id bigint generated always as identity primary key, vehicle_id bigint not null references vehicles on delete cascade,
  path text not null, sort int not null default 0);
create table vehicle_views(id bigint generated always as identity primary key, vehicle_id bigint not null references vehicles on delete cascade,
  source text not null, visitor_ref text, created_at timestamptz not null default now());

create table buyers(id bigint generated always as identity primary key, name text not null, mobile text, email text,
  mobile_norm text, email_norm text, created_at timestamptz default now());
create table enquiries(id bigint generated always as identity primary key,
  ref text unique not null default 'ENQ-'||lpad(nextval('enquiry_no')::text,5,'0'),
  buyer_id bigint not null references buyers on delete cascade, vehicle_id bigint references vehicles,
  source text not null default 'direct' check(source in('website','facebook','whatsapp','salesdesk','direct','other')),
  salesdesk_url text, listing_url text, received_at timestamptz not null default now(),
  consent_contact boolean not null default false, consent_marketing boolean not null default false,
  preferred_contact text, budget numeric(12,2), finance_required boolean default false, trade_in boolean default false, notes text,
  broker_id bigint references brokers,
  status text not null default 'new' check(status in('new','contact_attempted','contacted','qualified','referred','negotiation','sale_confirmed','lost','invalid','follow_up')),
  follow_up_on date);
create table referrals(id bigint generated always as identity primary key,
  ref text unique not null default 'REF-'||lpad(nextval('referral_no')::text,5,'0'),
  enquiry_id bigint not null unique references enquiries on delete cascade, buyer_id bigint references buyers on delete cascade,
  vehicle_id bigint references vehicles, dealership_id bigint references dealerships, broker_id bigint references brokers,
  source text, listing_url text, referral_date date,
  status text not null default 'captured' check(status in('captured','sent','acknowledged','disputed','closed')),
  evidence text, evidence_path text, salesdesk_ref text, dealer_ack_on date, dealer_ack_by text,
  validity_days int not null default 30 check(validity_days>0), expires_on date, created_at timestamptz default now());
create table sales(id bigint generated always as identity primary key, referral_id bigint not null unique references referrals,
  enquiry_id bigint references enquiries, vehicle_id bigint references vehicles, buyer_id bigint references buyers,
  dealership_id bigint references dealerships, agreement_id bigint references commission_agreements,
  stage text not null default 'new_buyer' check(stage in('new_buyer','qualified','referral_sent','dealer_acknowledged','negotiation','deposit_reported','sale_completed','commission_pending','commission_approved','commission_paid','lost')),
  selling_price numeric(12,2) check(selling_price>0), sale_date date, confirmed_at timestamptz, confirmed_by uuid,
  confirmation_method text check(confirmation_method in('dealer_written','dealer_invoice','sale_document','verified_integration')),
  dealer_confirmed_by text, evidence_note text, evidence_path text, notes text, created_at timestamptz default now());
create table commissions(id bigint generated always as identity primary key, sale_id bigint not null unique references sales,
  vehicle_id bigint references vehicles, buyer_id bigint references buyers, dealership_id bigint references dealerships,
  referral_id bigint references referrals, agreement_id bigint references commission_agreements,
  selling_price numeric(12,2), method text, percentage numeric(6,3), amount numeric(12,2) check(amount>0),
  status text not null default 'awaiting_dealer' check(status in('not_eligible','awaiting_sale','awaiting_dealer','approved','invoice_pending','payment_pending','partially_paid','paid','disputed','cancelled')),
  invoice_ref text, due_date date, payment_date date, payment_ref text, approved_at timestamptz, created_at timestamptz default now());
create table payments(id bigint generated always as identity primary key, commission_id bigint not null references commissions,
  amount numeric(12,2) not null check(amount>0), paid_on date not null default current_date, reference text not null, created_at timestamptz default now());
create table marketing_content(id bigint generated always as identity primary key, vehicle_id bigint references vehicles on delete cascade,
  kind text not null, body text not null, created_at timestamptz default now());
create table notifications(id bigint generated always as identity primary key, title text not null, due_on date not null default current_date,
  done boolean not null default false, created_at timestamptz default now());
create table activity_logs(id bigint generated always as identity primary key, at timestamptz default now(), user_id uuid,
  action text, table_name text, row_id text, changes jsonb);

create function my_role() returns text language sql stable security definer set search_path=public as $$ select coalesce((select role from users where id=auth.uid()),'none') $$;
create function is_staff() returns boolean language sql stable as $$ select my_role() in('admin','broker') $$;
create function sa_today() returns date language sql stable as $$ select (now() at time zone 'Africa/Johannesburg')::date $$;

create function on_auth_user() returns trigger language plpgsql security definer set search_path=public as $$
begin insert into users(id,email) values(new.id,new.email) on conflict do nothing; return new; end $$;
create trigger on_auth_user after insert on auth.users for each row execute function on_auth_user();
create function make_admin(p_email text) returns text language plpgsql security definer set search_path=public as $$
declare u uuid; begin
  select id into u from auth.users where lower(email)=lower(p_email);
  if u is null then raise exception 'No login exists for %. Create it under Authentication > Users first.',p_email; end if;
  insert into users(id,email,role) values(u,p_email,'admin') on conflict(id) do update set role='admin';
  insert into brokers(user_id,name,email) values(u,split_part(p_email,'@',1),p_email) on conflict(user_id) do nothing;
  return 'Administrator ready: '||p_email; end $$;

-- Business rules. These run in the database, so no screen or script can skip them.
create function vehicle_rules() returns trigger language plpgsql as $$
begin new.updated_at=now();
  if new.status in('available','reserved') and new.last_verified is null then
    raise exception 'Record the date you verified availability before marking a vehicle available or reserved.'; end if;
  if new.last_verified>sa_today() then raise exception 'Verification date cannot be in the future.'; end if;
  return new; end $$;
create trigger vehicle_rules before insert or update on vehicles for each row execute function vehicle_rules();

create function partner_rules() returns trigger language plpgsql as $$
begin if new.relationship_status='active_partner' and not exists(select 1 from commission_agreements where dealership_id=new.id and status='approved') then
  raise exception 'A dealership cannot be an active partner without an approved commission agreement.'; end if; return new; end $$;
create trigger partner_rules before insert or update on dealerships for each row execute function partner_rules();

create function agreement_rules() returns trigger language plpgsql as $$
begin
  if tg_op='UPDATE' and old.status in('approved','ended') then
    if (new.dealership_id,new.model,new.fixed_amount,new.percentage,new.document_path) is distinct from (old.dealership_id,old.model,old.fixed_amount,old.percentage,old.document_path)
       or new.status='draft' then raise exception 'Approved agreements are locked. End this one and create a new agreement.'; end if;
  end if;
  if new.status='approved' and (tg_op='INSERT' or old.status<>'approved') then
    if my_role()<>'admin' then raise exception 'Only an administrator can approve an agreement.'; end if;
    if coalesce(new.document_path,'')='' then raise exception 'Upload the signed or written agreement before approving it.'; end if;
    if new.model='fixed' and new.fixed_amount is null then raise exception 'Enter the fixed commission amount.'; end if;
    if new.model='percentage' and new.percentage is null then raise exception 'Enter the agreed percentage.'; end if;
    new.approved_at=now(); new.approved_by=auth.uid();
  end if; return new; end $$;
create trigger agreement_rules before insert or update on commission_agreements for each row execute function agreement_rules();

create function referral_rules() returns trigger language plpgsql as $$
declare e enquiries; begin
  select * into e from enquiries where id=new.enquiry_id;
  new.buyer_id=e.buyer_id; new.vehicle_id=e.vehicle_id;
  if tg_op='UPDATE' then new.source=old.source; new.listing_url=old.listing_url; end if;
  if new.dealership_id is null then select dealership_id into new.dealership_id from vehicles where id=e.vehicle_id; end if;
  if new.status in('sent','acknowledged') then
    if new.dealership_id is null then raise exception 'Choose the dealership before sending a referral.'; end if;
    if not e.consent_contact then raise exception 'The buyer has not consented to their details being shared.'; end if;
    new.referral_date=coalesce(new.referral_date,sa_today());
  end if;
  if new.status='acknowledged' and (new.dealer_ack_on is null or coalesce(trim(new.dealer_ack_by),'')='') then
    raise exception 'Record who at the dealership acknowledged the referral and on what date.'; end if;
  new.expires_on=coalesce(new.referral_date,(e.received_at at time zone 'Africa/Johannesburg')::date)+new.validity_days;
  return new; end $$;
create trigger referral_rules before insert or update on referrals for each row execute function referral_rules();

create function referral_sync() returns trigger language plpgsql as $$
begin if new.status in('sent','acknowledged') then
  update enquiries set status='referred' where id=new.enquiry_id and status in('new','contact_attempted','contacted','qualified','follow_up'); end if; return new; end $$;
create trigger referral_sync after insert or update on referrals for each row execute function referral_sync();

create function sale_rules() returns trigger language plpgsql as $$
declare r referrals; done boolean; begin
  select * into r from referrals where id=new.referral_id;
  new.enquiry_id=r.enquiry_id; new.buyer_id=r.buyer_id; new.vehicle_id=r.vehicle_id; new.dealership_id=r.dealership_id;
  if new.vehicle_id is null then raise exception 'A deal must be linked to a vehicle listing.'; end if;
  if new.agreement_id is not null and not exists(select 1 from commission_agreements where id=new.agreement_id and dealership_id=new.dealership_id) then
    raise exception 'That agreement belongs to a different dealership.'; end if;
  if tg_op='UPDATE' and old.confirmed_at is not null then
    if (new.referral_id,new.selling_price,new.sale_date,new.evidence_note,new.evidence_path,new.confirmation_method,new.dealer_confirmed_by)
       is distinct from (old.referral_id,old.selling_price,old.sale_date,old.evidence_note,old.evidence_path,old.confirmation_method,old.dealer_confirmed_by)
      then raise exception 'A confirmed sale is locked. Dispute or cancel the commission instead.'; end if;
    if new.stage not in('sale_completed','commission_pending','commission_approved','commission_paid') then
      raise exception 'A confirmed sale cannot move back to an earlier stage.'; end if;
    if old.agreement_id is not null and new.agreement_id is distinct from old.agreement_id then raise exception 'The agreement on a confirmed sale is locked.'; end if;
    new.confirmed_at=old.confirmed_at; new.confirmed_by=old.confirmed_by; return new;
  end if;
  done := new.stage in('sale_completed','commission_pending','commission_approved','commission_paid');
  if new.stage in('commission_approved','commission_paid') and pg_trigger_depth()<2 then
    raise exception 'Commission stages are set by the Commission Ledger, not by hand.'; end if;
  if done then
    if new.selling_price is null or new.sale_date is null or new.confirmation_method is null or coalesce(trim(new.dealer_confirmed_by),'')=''
       or (coalesce(new.evidence_path,'')='' and length(coalesce(trim(new.evidence_note),''))<15) then
      raise exception 'Cannot confirm: need selling price, sale date, method, dealer contact, and evidence (a file or a note of 15+ characters).'; end if;
    if new.sale_date>sa_today() then raise exception 'Sale date cannot be in the future.'; end if;
    new.confirmed_at=now(); new.confirmed_by=auth.uid();
  else new.confirmed_at=null; new.confirmed_by=null; end if;
  return new; end $$;
create trigger sale_rules before insert or update on sales for each row execute function sale_rules();

create function sale_sync() returns trigger language plpgsql as $$
begin if new.confirmed_at is not null and (tg_op='INSERT' or old.confirmed_at is null) then
  update enquiries set status='sale_confirmed' where id=new.enquiry_id;
  update vehicles set status='sold' where id=new.vehicle_id;
end if; return new; end $$;
create trigger sale_sync after insert or update on sales for each row execute function sale_sync();

create function commission_rules() returns trigger language plpgsql as $$
declare s sales; a commission_agreements; r referrals; paid numeric; begin
  select * into s from sales where id=new.sale_id;
  if tg_op='UPDATE' and new.sale_id<>old.sale_id then raise exception 'A commission cannot be moved to another sale.'; end if;
  new.vehicle_id=s.vehicle_id; new.buyer_id=s.buyer_id; new.dealership_id=s.dealership_id; new.referral_id=s.referral_id;
  new.agreement_id=s.agreement_id; new.selling_price=s.selling_price;
  select * into a from commission_agreements where id=s.agreement_id;
  select * into r from referrals where id=s.referral_id;
  select coalesce(sum(amount),0) into paid from payments where commission_id=new.id;
  new.method=a.model; new.percentage=case when a.model='percentage' then a.percentage end;
  if tg_op='UPDATE' and old.approved_at is not null then
    new.amount=old.amount; new.approved_at=old.approved_at;
  else
    new.approved_at=null;
    if a.model='percentage' then new.amount=round(s.selling_price*a.percentage/100,2);
    elsif a.model='fixed' then new.amount=a.fixed_amount; end if;
  end if;
  if new.status in('approved','invoice_pending','payment_pending','partially_paid','paid') then
    if s.confirmed_at is null then raise exception 'Commission cannot become payable: the sale is not confirmed.'; end if;
    if new.approved_at is null then
      if a.id is null or a.status<>'approved' then raise exception 'Commission cannot become payable: no approved agreement is linked to this sale.'; end if;
      if (a.start_date is not null and s.sale_date<a.start_date) or (a.end_date is not null and s.sale_date>a.end_date) then raise exception 'The sale date falls outside the agreement period.'; end if;
      if r.referral_date is null then raise exception 'The referral was never sent to the dealership.'; end if;
      if s.sale_date<r.referral_date or s.sale_date>r.expires_on then raise exception 'The sale date falls outside the referral validity period.'; end if;
      if new.amount is null then raise exception 'Enter the agreed commission amount.'; end if;
      new.approved_at=now();
      if new.due_date is null and a.payment_terms_days is not null then new.due_date=sa_today()+a.payment_terms_days; end if;
    end if;
  end if;
  if new.status='paid' and paid<new.amount then raise exception 'Record the payments first. Status becomes Paid automatically.'; end if;
  if new.status='partially_paid' and (paid<=0 or paid>=new.amount) then raise exception 'Partially paid is set by recording a part payment.'; end if;
  if paid>0 and new.status in('cancelled','not_eligible','awaiting_sale','awaiting_dealer','approved','invoice_pending','payment_pending') then
    raise exception 'This commission already has payments recorded. Use Disputed if there is a problem.'; end if;
  return new; end $$;
create trigger commission_rules before insert or update on commissions for each row execute function commission_rules();

create function commission_sync() returns trigger language plpgsql as $$
begin
  update sales set stage=case when new.status='paid' then 'commission_paid'
    when new.approved_at is not null and new.status not in('disputed','cancelled') then 'commission_approved' else 'commission_pending' end
  where id=new.sale_id and confirmed_at is not null;
  return new; end $$;
create trigger commission_sync after insert or update on commissions for each row execute function commission_sync();

create function payment_rules() returns trigger language plpgsql as $$
declare c commissions; paid numeric; cid bigint; begin
  cid := case when tg_op='DELETE' then old.commission_id else new.commission_id end;
  select * into c from commissions where id=cid for update;
  select coalesce(sum(amount),0) into paid from payments where commission_id=cid;
  if tg_when='BEFORE' then
    if c.approved_at is null or c.status not in('approved','invoice_pending','payment_pending','partially_paid') then
      raise exception 'Payments can only be recorded against an approved, unpaid commission.'; end if;
    if paid+new.amount>c.amount then raise exception 'Payment exceeds the outstanding balance of R%.',c.amount-paid; end if;
    return new;
  end if;
  update commissions set status=case when paid>=c.amount then 'paid' when paid>0 then 'partially_paid' else 'payment_pending' end,
    payment_date=(select max(paid_on) from payments where commission_id=cid),
    payment_ref=(select string_agg(reference,', ') from payments where commission_id=cid) where id=cid;
  return null; end $$;
create trigger payment_check before insert on payments for each row execute function payment_rules();
create trigger payment_apply after insert on payments for each row execute function payment_rules();

create view commission_ledger with(security_invoker=true) as
  select c.*, coalesce(p.paid,0) paid,
    case when c.approved_at is null or c.status='cancelled' then 0 else c.amount-coalesce(p.paid,0) end outstanding
  from commissions c left join (select commission_id,sum(amount) paid from payments group by 1) p on p.commission_id=c.id;

create view alerts with(security_invoker=true) as
  select 'New enquiry' kind, e.ref||' received' detail, 'enquiries' section, e.id row_id from enquiries e where e.status='new'
  union all select 'Unanswered lead', e.ref||' is still unanswered','enquiries',e.id from enquiries e, system_settings s where e.status='new' and e.received_at<now()-make_interval(hours=>s.unanswered_hours)
  union all select 'Follow-up due', ref||' follow-up is due','enquiries',id from enquiries where follow_up_on<=sa_today() and status not in('lost','invalid','sale_confirmed')
  union all select 'Referral awaiting acknowledgement', ref||' sent '||referral_date,'referrals',id from referrals where status='sent'
  union all select 'Disputed referral', ref,'referrals',id from referrals where status='disputed'
  union all select 'Dealership follow-up', d.name,'dealerships',d.id from dealerships d, system_settings s where d.relationship_status in('contacted','interested','agreement_pending','active_partner') and coalesce(d.last_contacted,date '2000-01-01')<sa_today()-s.followup_days
  union all select 'Check availability', v.stock_no||' '||v.make||' '||v.model,'inventory',v.id from vehicles v, system_settings s where v.status in('available','reserved') and v.last_verified<sa_today()-s.stale_days
  union all select 'Commission awaiting approval', 'Commission #'||id,'commissions',id from commissions where status='awaiting_dealer'
  union all select 'Commission overdue', 'Commission #'||id||' was due '||due_date,'commissions',id from commissions where due_date<sa_today() and status in('approved','invoice_pending','payment_pending','partially_paid')
  union all select 'Disputed commission','Commission #'||id,'commissions',id from commissions where status='disputed'
  union all select 'Reminder', title,'dashboard',id from notifications where not done and due_on<=sa_today();

-- Public access: visitors never touch a table. They can only call these functions.
create function public_vehicles() returns json language sql stable security definer set search_path=public as $$
  select coalesce(json_agg(t order by t.date_added desc, t.id desc),'[]') from (
    select v.id,v.stock_no,make,model,variant,year,price,mileage,engine_capacity,engine_type,fuel_type,power,torque,transmission,drivetrain,
      body_type,exterior_colour,interior_colour,doors,seats,condition,vat_status,location,description,salesdesk_url,status,date_added,last_verified,
      coalesce((select json_agg(path order by sort,id) from vehicle_images i where i.vehicle_id=v.id),'[]') images
    from vehicles v where status in('available','reserved')) t $$;
create function public_contact() returns json language sql stable security definer set search_path=public as $$
  select json_build_object('phone',phone,'whatsapp',whatsapp,'email',email,'attribution_days',attribution_days) from system_settings $$;
create function clean_source(s text) returns text language sql immutable as $$ select case when s in('website','facebook','whatsapp','salesdesk','direct','other') then s else 'other' end $$;
create function record_view(p_vehicle bigint, p_source text, p_visitor text) returns void language plpgsql security definer set search_path=public as $$
begin
  if not exists(select 1 from vehicles where id=p_vehicle and status in('available','reserved')) then return; end if;
  if exists(select 1 from vehicle_views where vehicle_id=p_vehicle and visitor_ref=left(p_visitor,60) and created_at>now()-interval '30 minutes') then return; end if;
  insert into vehicle_views(vehicle_id,source,visitor_ref) values(p_vehicle,clean_source(p_source),left(p_visitor,60)); end $$;

create function submit_enquiry(p jsonb) returns text language plpgsql security definer set search_path=public as $$
declare v vehicles; b bigint; e enquiries; w vehicle_views; m text; em text; src text; url text; days int; br bigint; nm text; note text;
begin
  if coalesce(p->>'website_hp','')<>'' then return 'received'; end if;
  nm := left(trim(p->>'name'),100); m := regexp_replace(coalesce(p->>'mobile',''),'\D','','g'); em := lower(left(trim(coalesce(p->>'email','')),150));
  if m ~ '^27' then m := '0'||substr(m,3); end if;
  if length(coalesce(nm,''))<2 then raise exception 'Please enter your name.'; end if;
  if length(m) not between 9 and 15 then raise exception 'Please enter a valid mobile number.'; end if;
  if em<>'' and em !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'Please check the email address.'; end if;
  if coalesce(p->>'consent_contact','')<>'true' then raise exception 'We need your consent to contact you about this enquiry.'; end if;
  select * into v from vehicles where id=(p->>'vehicle_id')::bigint and status in('available','reserved');
  if v.id is null then raise exception 'This vehicle is no longer listed.'; end if;
  if (select count(*) from enquiries where received_at>now()-interval '1 hour')>=60 then raise exception 'We are busy right now. Please phone or WhatsApp us.'; end if;
  select attribution_days,public_base_url into days,url from system_settings;
  url := rtrim(url,'/')||'/car.html?id='||v.stock_no;
  select * into w from vehicle_views where vehicle_id=v.id and visitor_ref=left(p->>'visitor',60) and created_at>now()-make_interval(days=>days) order by created_at limit 1;
  src := coalesce(w.source, clean_source(coalesce(p->>'source','website')));
  note := left(coalesce(p->>'message',''),1500);
  -- Match on mobile AND name so that nobody can attach themselves to another person's record.
  select id into b from buyers where mobile_norm=m and lower(name)=lower(nm) limit 1;
  if b is null then insert into buyers(name,mobile,email,mobile_norm,email_norm) values(nm,left(p->>'mobile',30),nullif(em,''),m,nullif(em,'')) returning id into b; end if;
  select * into e from enquiries where buyer_id=b and vehicle_id=v.id and status not in('lost','invalid','sale_confirmed') and received_at>now()-make_interval(days=>days) limit 1;
  if e.id is not null then
    update enquiries set notes=left(concat_ws(E'\n',notes,'Repeat enquiry '||sa_today()||': '||note),8000) where id=e.id; return 'received';
  end if;
  select id into br from brokers order by id limit 1;
  insert into enquiries(buyer_id,vehicle_id,source,salesdesk_url,listing_url,consent_contact,consent_marketing,preferred_contact,budget,finance_required,trade_in,notes,broker_id)
  values(b,v.id,src,v.salesdesk_url,url,true,coalesce(p->>'consent_marketing','')='true',
    case when p->>'preferred_contact' in('phone','whatsapp','email') then p->>'preferred_contact' else 'whatsapp' end,
    case when p->>'budget' ~ '^\d{1,9}$' then (p->>'budget')::numeric end, coalesce(p->>'finance','')='true', coalesce(p->>'trade_in','')='true', note, br)
  returning * into e;
  insert into referrals(enquiry_id,dealership_id,broker_id,source,listing_url,validity_days,evidence)
  values(e.id,v.dealership_id,br,src,url,days,
    case when w.id is not null then 'First-party record: listing '||v.stock_no||' opened '||to_char(w.created_at at time zone 'Africa/Johannesburg','YYYY-MM-DD HH24:MI')||' (source: '||w.source||'); enquiry submitted through the showroom.'
    else 'Enquiry submitted through the showroom for '||v.stock_no||'. No earlier listing view recorded.' end)
  on conflict(enquiry_id) do update set evidence=excluded.evidence, dealership_id=excluded.dealership_id;
  return e.ref; end $$;

-- Manual enquiries (phone, WhatsApp, walk-in) get a referral record too.
create function manual_referral() returns trigger language plpgsql as $$
begin
  if auth.uid() is not null then
    insert into referrals(enquiry_id,source,listing_url,broker_id,validity_days,evidence)
    select new.id,new.source,new.listing_url,new.broker_id,attribution_days,'Entered manually by broker. Add supporting evidence.' from system_settings
    on conflict(enquiry_id) do nothing;
  end if; return new; end $$;
create trigger manual_referral after insert on enquiries for each row execute function manual_referral();

create function audit() returns trigger language plpgsql security definer set search_path=public as $$
declare j jsonb; o jsonb; begin
  j := to_jsonb(case when tg_op='DELETE' then old else new end);
  if tg_op='UPDATE' then o:=to_jsonb(old);
    select jsonb_object_agg(key,true) into o from jsonb_each(j) where value is distinct from o->key; end if;
  -- field names only, so deleted personal data does not live on in the log
  insert into activity_logs(user_id,action,table_name,row_id,changes) values(auth.uid(),tg_op,tg_table_name,j->>'id',o);
  return null; end $$;

do $$ declare t text; begin
  foreach t in array array['users','brokers','system_settings','dealerships','dealership_contacts','commission_agreements','vehicles','vehicle_images','vehicle_views','buyers','enquiries','referrals','sales','commissions','payments','marketing_content','notifications','activity_logs'] loop
    execute format('alter table %I enable row level security',t);
    execute format('revoke all on %I from anon',t);
    execute format('grant select,insert,update,delete on %I to authenticated',t);
  end loop;
  foreach t in array array['brokers','dealerships','dealership_contacts','commission_agreements','vehicles','vehicle_images','buyers','enquiries','referrals','sales','commissions','marketing_content','notifications'] loop
    execute format('create policy staff_read on %I for select to authenticated using(is_staff())',t);
    execute format('create policy staff_add on %I for insert to authenticated with check(is_staff())',t);
    execute format('create policy staff_edit on %I for update to authenticated using(is_staff()) with check(is_staff())',t);
  end loop;
  foreach t in array array['buyers','enquiries','vehicle_images','dealership_contacts','marketing_content','notifications'] loop
    execute format('create policy admin_delete on %I for delete to authenticated using(my_role()=''admin'')',t);
  end loop;
  foreach t in array array['dealerships','commission_agreements','vehicles','buyers','enquiries','referrals','sales','commissions','payments','users','system_settings'] loop
    execute format('create trigger audit after insert or update or delete on %I for each row execute function audit()',t);
  end loop;
end $$;
create policy read_self on users for select to authenticated using(id=auth.uid() or my_role()='admin');
create policy admin_edit on users for update to authenticated using(my_role()='admin') with check(my_role()='admin');
create policy staff_read on system_settings for select to authenticated using(is_staff());
create policy admin_edit on system_settings for update to authenticated using(my_role()='admin');
create policy staff_read on vehicle_views for select to authenticated using(is_staff());
create policy staff_read on payments for select to authenticated using(is_staff());
create policy staff_add on payments for insert to authenticated with check(is_staff());
create policy admin_read on activity_logs for select to authenticated using(my_role()='admin');
revoke all on commission_ledger, alerts from anon;
grant select on commission_ledger, alerts to authenticated;
grant usage on all sequences in schema public to authenticated;
revoke execute on function make_admin(text) from public, anon, authenticated;
grant execute on function public_vehicles(), public_contact(), record_view(bigint,text,text), submit_enquiry(jsonb) to anon, authenticated;

-- File storage: photos are public; agreements and evidence are private.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values
 ('vehicle-photos','vehicle-photos',true,5242880,array['image/jpeg','image/png','image/webp']),
 ('documents','documents',false,10485760,array['application/pdf','image/jpeg','image/png','image/webp']);
create policy staff_files on storage.objects for all to authenticated
  using(bucket_id in('vehicle-photos','documents') and public.is_staff()) with check(bucket_id in('vehicle-photos','documents') and public.is_staff());
