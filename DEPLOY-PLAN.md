# Deploy and rollback plan (do not run until the build is approved)

## Before
1. Unzip into its own new folder. Run every command from that folder.
2. In Cloudflare: Workers > pixelpro-auto-desk > Settings > Builds. If a GitHub repository is connected, stop: a GitHub upload would deploy by itself.
3. Back up again, outside this folder:
```
cd ~/auto-desk-backup
npx wrangler d1 export pixelpro-desk --remote --output=before-deploy.sql
npx wrangler d1 time-travel info pixelpro-desk
npx wrangler deployments list --name pixelpro-auto-desk
```
Write down the bookmark and the current version ID. If the database has cars by then, also run backup.py from that folder.

## Deploy (from the unzipped folder)
4. Upgrade the database, once only. Running it twice stops with "duplicate column".
```
npx wrangler d1 execute pixelpro-desk --remote --file=migration.sql
```
5. Publish the Worker. The -c part matters: without it you publish the test config.
```
npx wrangler deploy -c wrangler.production.jsonc
```
6. Check:
```
curl -s -w '\nHTTP %{http_code}\n' https://pixelpro-auto-desk.acouvex-ai.workers.dev/api/public_vehicles
curl -s -o /dev/null -w '%{http_code}\n' https://pixelpro-auto-desk.acouvex-ai.workers.dev/worker.js
```
Expect [] with HTTP 200, then 404. Sign in at /admin.html and open Import CSV. Do not apply the sample files: there is no delete-car button.
7. Only then upload common.js (and the other changed files, to keep the repo in step) to GitHub. Open the GitHub cars.html link: it should land on the Worker.

## Rollback
- Code: `npx wrangler rollback VERSION_ID --name pixelpro-auto-desk` using the ID from step 3. On 29 December it was 2297927c-9c30-41bd-90cc-4a4a53ec49ee.
- GitHub: re-upload the previous common.js.
- Database: leave it. The upgrade only adds things, and the old code works with it.
- Only if data is damaged: `npx wrangler d1 time-travel restore pixelpro-desk --bookmark=BOOKMARK`. This erases everything saved after the bookmark (7 days of history on the free plan).

## First real car (needs written SalesDesk permission for photos)
Open its page in a private window, press Enquire on SalesDesk, and confirm the form names PixelPro. Do not send it.

## Known limits
- A SalesDesk link contains the dealer's name, so visitors can see it. Check descriptions for dealer names too.
- The login lock is per internet address and also locks you out for 15 minutes.
- No delete-car button (unchanged).
- The importer never sets a car to available. You do that after checking it.
