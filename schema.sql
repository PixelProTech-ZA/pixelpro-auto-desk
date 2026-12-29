create table if not exists vehicles(id integer primary key autoincrement, stock_no text unique, make text not null, model text not null,
  variant text, year int not null, price real not null check(price>0), mileage int, transmission text, fuel_type text, body_type text,
  location text, description text, salesdesk_url text, status text not null default 'available' check(status in('available','reserved','sold','unavailable')),
  date_added text default (date('now','+2 hours')), last_verified text);
create table if not exists photos(id integer primary key autoincrement, vehicle_id int not null, data blob not null);
create table if not exists views(vehicle_id int, visitor text, source text, at text default (datetime('now')));
create table if not exists enquiries(id integer primary key autoincrement, vehicle_id int, name text, mobile text, email text, preferred_contact text,
  budget text, finance int, trade_in int, message text, source text, consent_marketing int, status text default 'new', at text default (datetime('now')));
