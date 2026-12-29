# Test report, 29 December 2026
Run on Cloudflare's local runtime (wrangler 4.177.0) with a local database and Chromium. Sample records only. Live Worker and database untouched.

## Result: 42 of 42 passed
| Area | What was checked |
|---|---|
| Upgrade | Existing record survives the migration |
| Exposure | Server code, SQL, config, backup script and templates cannot be downloaded |
| Importer | Preview writes nothing; 2 new, 3 held (missing price, unclear price, repeat); new cars start unavailable and unverified; re-import adds nothing; changes are unticked until approved; blank cells keep old values |
| Photos | Matched by prefix; unknown file rejected; no double upload; refused without permission reference; hidden cars' photos need admin |
| Admin | Verification date not pre-filled; cannot publish without it; duplicate and look-alike links refused; login locks after 5 wrong passwords |
| Attribution | SalesDesk cars keep the full ?ref= link; no form, phone or WhatsApp on their pages; server refuses a direct enquiry for them |
| Existing features | Enquiry form still works for non-SalesDesk cars |
| Connection | GitHub address redirects and keeps ?id= and src= |
| Privacy | Public feed contains no seller, VIN, registration or permission data |
| Layout | Desktop 1280 px and phone 390 px, no sideways scroll on the pages checked |

Bug found and fixed during testing: the importer raised an error if the chosen file was cleared.
Separate check: the current live Worker code can still save and list cars on the upgraded database.

## Not tested
- Deployment to Cloudflare, and free-plan limits (the importer applies 10 rows per request to stay inside them)
- Real SalesDesk attribution
- Firefox, Safari or a physical phone
