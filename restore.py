# Turns the files saved by backup.py into restore.sql. Run it inside the backup folder.
import json, os, sys

os.umask(0o077)
CAR = 'id stock_no make model variant year price mileage transmission fuel_type body_type location description salesdesk_url status date_added last_verified condition colour source_key engine_capacity engine_type power torque drivetrain interior_colour doors seats vat_status'.split()
PRIVATE = 'seller_name seller_stock_no registration vin photo_permission_ref'.split()
ENQ = 'id vehicle_id name mobile email preferred_contact budget finance trade_in message source consent_marketing status at'.split()

def q(v):
    if v is None: return 'NULL'
    if isinstance(v, (bool, int, float)): return str(int(v) if isinstance(v, bool) else v)
    return "'" + str(v).replace('\x00', '').replace("'", "''") + "'"

def insert(table, row):
    return 'insert into %s(%s) values(%s);' % (table, ','.join(row), ','.join(q(v) for v in row.values()))

data = json.load(open('admin-data.json', encoding='utf-8'))
extra = set()
out = []
photos = 0
for car in data['cars']:
    extra |= set(car) - set(CAR) - set(PRIVATE) - {'images'}
    out.append(insert('vehicles', {k: car[k] for k in CAR if car.get(k) is not None}))
    private = {k: car[k] for k in PRIVATE if car.get(k) is not None}
    if private:
        out.append(insert('vehicle_private', {'vehicle_id': car['id'], **private}))
    for pid in car['images']:
        raw = open('photo-%s.jpg' % pid, 'rb').read()
        # D1 limits the length of one statement, so each photo goes in as pieces.
        parts = [raw[i:i + 40000].hex() for i in range(0, len(raw), 40000)]
        out.append("insert into photos(id,vehicle_id,data) values(%d,%d,x'%s');" % (int(pid), int(car['id']), parts[0]))
        out += ["update photos set data=cast(data||x'%s' as blob) where id=%d;" % (p, int(pid)) for p in parts[1:]]
        photos += 1
for e in data['enquiries']:
    out.append(insert('enquiries', {k: e[k] for k in ENQ if e.get(k) is not None}))

if extra:
    sys.exit('Stopped. These car fields would be lost: ' + ', '.join(sorted(extra)))
open('restore.sql', 'w', encoding='utf-8').write('\n'.join(out) + '\n')
print(len(data['cars']), 'cars,', photos, 'photos,', len(data['enquiries']), 'enquiries written to restore.sql')
