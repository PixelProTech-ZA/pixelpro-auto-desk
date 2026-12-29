# PixelPro Auto Desk: setup and handover

## Set up (once)
1. Create a project at supabase.com. Note the region: hosting outside South Africa is a cross-border transfer under POPIA.
2. SQL Editor: paste all of `schema.sql` and run it.
3. Authentication > Sign In / Providers: turn OFF "Allow new users to sign up".
4. Authentication > Users > Add user: your email and a strong password (12+ characters).
5. SQL Editor: `select make_admin('you@example.com');`
6. Project Settings > API: copy the project URL and the anon (publishable) key into `config.js`. Never use the service_role/secret key.
7. Upload every file (except `schema.sql` and `SETUP.md`) into the same folder as your website's `index.html`. HTTPS is required. None of the files replaces your `index.html`.
8. Point "Browse cars for sale" at `cars.html`. Set the website address in Settings.

## Daily use
- Admin: `/admin.html`. Public showroom: `/cars.html`.
- Order of work: Dealership > Vehicle > Enquiry > Referral (Sent, then Acknowledged) > Deal > Sale completed with evidence > Commission > Approved > Payments.
- 12 SalesDesk cars: CSV template in Vehicle Inventory, then Import. A row marked available needs a last_verified date (YYYY-MM-DD).
- Extra broker: add the user in Supabase, then give them the broker role in Settings.

## Structure
| File | Purpose |
|---|---|
| schema.sql | Tables, business rules, row-level security, storage buckets |
| admin.html, admin.js, admin-tools.js | Admin desk |
| cars.html, car.html, public.js | Showroom, vehicle page, enquiry form |
| cars-fx.css, cars-fx.js | Showroom animation (delete the two tags in the HTML to switch off) |
| cars-privacy.html | Privacy policy DRAFT |
| common.js, config.js, app.css, supabase.js, logo.png | Shared |

## Security
- Visitors cannot read any table; they can only call four functions (vehicle feed, contact details, record a view, submit enquiry).
- Admin and broker roles; only admins approve agreements, change roles, delete records and read the audit log.
- Vehicle photos are public. Agreements and evidence are private.
- Turn on two-factor login for your Supabase account.

## Backups
Settings > Download backup exports the records as JSON. It does not include uploaded files and there is no one-click restore. Check what your Supabase plan backs up.

## Tested, and not tested
Tested in a headless Chromium browser against this schema in an embedded Postgres, with a stand-in for Supabase login, API and storage. NOT tested against a live Supabase project or your web host. Do one full run-through after setup with a test vehicle and enquiry.

## Limitations
- No SalesDesk or CarWiz integration. No dealer feeds.
- No automatic email, SMS or WhatsApp. Notifications appear inside the desk only.
- Social media link previews do not show each car (pages are rendered in the browser). Search indexing may be slower for the same reason.
- Spam protection is basic (hidden field, hourly limit). Page view counts can be inflated by bots.
- Payments cannot be edited or reversed in the app; a mistake needs a correction in the Supabase table editor.
- Buyer deletion is manual, including the 12-month retention promise in the privacy draft. Buyers with deal records cannot be deleted in the app.
- Comparison is limited to 3 cars.
- Phase 4 (dealer portals, commission sharing, mobile app, reconciliation) is not built.
- Photo storage for 150 cars at about 20 photos each is roughly 0.75 GB; check your plan's limit.

## Before launch
- Have the privacy policy reviewed, and register your Information Officer with the Information Regulator.
- Fix the SalesDesk profile name: it reads "PixelPro Auto Des".
