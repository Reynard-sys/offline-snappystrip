# Snapstrip Hourly Cleanup Cron Tutorial

Updated on July 14, 2026.

This tutorial shows how to keep Snapstrip temp media cleanup running hourly while staying on Vercel Hobby.

The goal:

- Keep Snapstrip image/video links invalid after 12 hours.
- Delete expired temporary files from Cloudflare R2 close to hourly.
- Keep Vercel Hobby deploys valid by using only one Vercel cron run per day.
- Use a Cloudflare Worker Cron Trigger as the real hourly scheduler.
- Keep R2 object lifecycle as a safety net.

## Why This Is Needed

Vercel Hobby cron jobs can only run once per day. Hourly cron expressions like `0 * * * *` will fail deployment on Hobby.

Snapstrip already protects downloads at request time:

- `/d/[token]` checks Supabase before returning a signed R2 URL.
- `download_links.expires_at` expires after 12 hours.
- `media_assets.expires_at` expires after 12 hours.

That means expired links stop working even if R2 physical deletion runs late. The scheduler only controls when expired R2 objects are physically removed.

Recommended setup:

1. Cloudflare Worker Cron Trigger runs hourly.
2. Vercel Cron runs daily as a backup.
3. R2 object lifecycle deletes old `temp/` objects as a final safety net.

## Source References

- Vercel Cron usage and Hobby limit: https://vercel.com/docs/cron-jobs/usage-and-pricing
- Vercel cron security with `CRON_SECRET`: https://vercel.com/docs/cron-jobs/manage-cron-jobs#securing-cron-jobs
- Cloudflare Worker Cron Triggers: https://developers.cloudflare.com/workers/configuration/cron-triggers/
- Cloudflare Workers limits: https://developers.cloudflare.com/workers/platform/limits/
- Cloudflare R2 object lifecycles: https://developers.cloudflare.com/r2/buckets/object-lifecycles/

## Current Snapstrip Cleanup Route

Snapstrip already has this route:

```txt
src/app/api/cleanup/expired/route.ts
```

It supports both:

```txt
GET /api/cleanup/expired
POST /api/cleanup/expired
```

It requires:

```http
Authorization: Bearer YOUR_CRON_SECRET
```

It reads the secret from:

```txt
CRON_SECRET
```

with fallback support for:

```txt
CLEANUP_CRON_SECRET
```

Prefer using `CRON_SECRET` everywhere because Vercel automatically sends it as the `Authorization` header for Vercel cron invocations.

## Part 1: Generate One Cleanup Secret

Create one long random secret.

Requirements:

- At least 32 characters.
- Not reused anywhere else.
- Never committed to Git.
- Same value in Vercel and Cloudflare Worker secrets.

Example format:

```txt
snapstrip_cleanup_very_long_random_value_here
```

Do not use that example value. Generate your own.

## Part 2: Configure Vercel Environment Variables

In Vercel:

1. Open your Snapstrip project.
2. Go to Settings.
3. Go to Environment Variables.
4. Add:

```txt
CRON_SECRET=your_long_random_secret
```

5. Apply it to Production.
6. Also apply it to Preview if you want cron testing on preview deployments.
7. Redeploy after adding it.

Keep your existing backend env vars too:

```txt
NEXT_PUBLIC_SUPABASE_URL
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
SUPABASE_SERVICE_ROLE_KEY
R2_ACCOUNT_ID
R2_ACCESS_KEY_ID
R2_SECRET_ACCESS_KEY
R2_BUCKET_TEMP
R2_BUCKET_COLLECTION
DOWNLOAD_TOKEN_SECRET
STRIP_CONFIG_ENCRYPTION_SECRET
EMAIL_HASH_SECRET
SMTP_HOST
SMTP_PORT
SMTP_USER
SMTP_PASS
SMTP_FROM
NEXT_PUBLIC_APP_URL
```

## Part 3: Change Vercel Cron To Daily Backup

Open:

```txt
vercel.json
```

Use a once-per-day schedule only:

```json
{
  "crons": [
    {
      "path": "/api/cleanup/expired",
      "schedule": "0 16 * * *"
    }
  ]
}
```

Notes:

- Vercel cron uses UTC.
- `0 16 * * *` means once per day at 16:00 UTC.
- You can choose any hour.
- Do not use `0 * * * *` on Vercel Hobby.
- Vercel will send `Authorization: Bearer $CRON_SECRET` automatically if `CRON_SECRET` exists in the project env vars.

Deploy after changing `vercel.json`.

## Part 4: Test The Snapstrip Cleanup Route Directly

After your app is deployed, test unauthorized access first.

PowerShell:

```powershell
Invoke-WebRequest -Uri "https://snappystrip-mu.vercel.app/api/cleanup/expired" -Method GET
```

Expected:

```txt
401 Unauthorized
```

Then test with the secret.

PowerShell:

```powershell
$secret = "297da6a1e8987562a27f6a6878577929b44ea15311407392de86d7158571b1cb"

try {
  Invoke-RestMethod `
    -Uri "https://snappystrip-mu.vercel.app/api/cleanup/expired" `
    -Method GET `
    -Headers @{ Authorization = "Bearer $secret" }
} catch {
  $reader = New-Object System.IO.StreamReader($_.Exception.Response.GetResponseStream())
  $reader.ReadToEnd()
}
```

Expected JSON shape:

```json
{
  "deletedObjects": 0,
  "markedAssets": 0,
  "deletedLinks": 0,
  "deletedEmailJobs": 0
}
```

The counts can be higher than `0` if expired rows already exist.

If this request fails, fix the Snapstrip deployment before creating the Worker.

## Part 5: Create A Cloudflare Worker Project

You can create this as a small separate folder outside the Next.js app, or inside the repo as `cloudflare-cleanup-cron/`.

Recommended folder:

```txt
cloudflare-cleanup-cron/
```

From PowerShell:

```powershell
mkdir cloudflare-cleanup-cron
cd cloudflare-cleanup-cron
npm init -y
npm install -D wrangler typescript
mkdir src
```

## Part 6: Add `wrangler.toml`

Create:

```txt
cloudflare-cleanup-cron/wrangler.toml
```

Put:

```toml
name = "snapstrip-cleanup-cron"
main = "src/index.ts"
compatibility_date = "2026-07-14"

[triggers]
crons = ["0 * * * *"]

[vars]
CLEANUP_URL = "https://your-domain.com/api/cleanup/expired"
```

Replace:

```txt
https://your-domain.com
```

with your real deployed Snapstrip domain.

Do not put `CRON_SECRET` in `wrangler.toml`. It must be a Worker secret.

## Part 7: Add The Worker Code

Create:

```txt
cloudflare-cleanup-cron/src/index.ts
```

Put:

```ts
export interface Env {
  CLEANUP_URL: string;
  CRON_SECRET: string;
}

async function callCleanup(env: Env) {
  if (!env.CLEANUP_URL) {
    throw new Error("Missing CLEANUP_URL.");
  }

  if (!env.CRON_SECRET) {
    throw new Error("Missing CRON_SECRET.");
  }

  const response = await fetch(env.CLEANUP_URL, {
    method: "GET",
    headers: {
      Authorization: `Bearer ${env.CRON_SECRET}`,
    },
  });

  const bodyText = await response.text();

  if (!response.ok) {
    throw new Error(`Cleanup failed with ${response.status}: ${bodyText}`);
  }

  console.log(`Cleanup succeeded: ${bodyText}`);
}

export default {
  async scheduled(_controller, env, ctx) {
    ctx.waitUntil(callCleanup(env));
  },

  async fetch() {
    return new Response("Snapstrip cleanup cron is deployed.", {
      status: 200,
      headers: {
        "content-type": "text/plain; charset=utf-8",
      },
    });
  },
} satisfies ExportedHandler<Env>;
```

What this Worker does:

- Every hour, Cloudflare calls the `scheduled` handler.
- The Worker calls your deployed Snapstrip cleanup route.
- The Worker sends the same bearer secret your route already expects.
- No Supabase service role key is stored in Cloudflare.
- No R2 API key is stored in Cloudflare.

The Worker is only a scheduler. Snapstrip still owns cleanup logic.

## Part 8: Add Local Worker Secrets For Testing

Create:

```txt
cloudflare-cleanup-cron/.dev.vars
```

Put:

```env
CRON_SECRET=your_long_random_secret
```

Important:

- Do not commit `.dev.vars`.
- If this Worker folder is inside the Snapstrip repo, add `.dev.vars` to `.gitignore`.

Recommended `.gitignore` line:

```txt
.dev.vars
```

If you use a dedicated Worker repo, add `.dev.vars` to that repo's `.gitignore`.

## Part 9: Test The Worker Locally

Run:

```powershell
npx wrangler dev
```

In another PowerShell window, trigger the scheduled handler manually:

```powershell
Invoke-RestMethod "http://localhost:8787/cdn-cgi/handler/scheduled?format=json"
```

Expected:

```json
{
  "outcome": "ok",
  "noRetry": false
}
```

Also check the `wrangler dev` terminal logs.

Expected log:

```txt
Cleanup succeeded: {"deletedObjects":0,"markedAssets":0,"deletedLinks":0,"deletedEmailJobs":0}
```

Counts can be different if expired data exists.

## Part 10: Deploy The Worker

Log in to Cloudflare:

```powershell
npx wrangler login
```

Add the production secret:

```powershell
npx wrangler secret put CRON_SECRET
```

Paste the same value you added to Vercel.

Deploy:

```powershell
npx wrangler deploy
```

Expected:

- Worker deploy succeeds.
- Cron trigger is created.
- Cron expression is hourly: `0 * * * *`.

Cloudflare says Cron Trigger changes can take several minutes to propagate, up to about 15 minutes.

## Part 11: Verify Cloudflare Cron In Dashboard

In Cloudflare:

1. Go to Workers & Pages.
2. Select `snapstrip-cleanup-cron`.
3. Go to Settings.
4. Go to Triggers.
5. Confirm Cron Triggers includes:

```txt
0 * * * *
```

6. Go to Trigger Events or Cron Events.
7. Wait for the next hour if no event appears yet.

Notes:

- Cloudflare cron runs in UTC.
- Past Cron Events can take time to show for a new Worker.
- Logs should show `Cleanup succeeded`.

## Part 12: Verify Supabase Cleanup Result

In Supabase SQL Editor, check expired active assets:

```sql
select id, media_type, bucket, object_key, expires_at, deleted_at, created_at
from media_assets
where expires_at is not null
  and expires_at <= now()
  and deleted_at is null
order by expires_at asc;
```

Expected after a successful cleanup:

- Ideally no rows.
- If there are more than 100 rows, multiple hourly runs may be needed because the route currently processes up to 100 assets per run.

Check recent deleted assets:

```sql
select id, media_type, expires_at, deleted_at, created_at
from media_assets
where deleted_at is not null
order by deleted_at desc
limit 20;
```

Check expired links:

```sql
select id, expires_at, created_at
from download_links
where expires_at <= now()
order by expires_at asc
limit 20;
```

Expected:

- Expired links should disappear after cleanup.

Check expired email jobs:

```sql
select id, delete_after, created_at
from email_jobs
where delete_after <= now()
order by delete_after asc
limit 20;
```

Expected:

- Expired email jobs should disappear after cleanup.

## Part 13: Force A Safe Test Expiration

Use this only on a test asset.

1. Create a QR image or QR video.
2. In Supabase, copy the latest `media_assets.id`.
3. Force it expired:

```sql
update media_assets
set expires_at = now() - interval '1 minute'
where id = 'PASTE_TEST_ASSET_ID_HERE';
```

4. Trigger cleanup manually:

```powershell
Invoke-RestMethod `
  -Uri "https://your-domain.com/api/cleanup/expired" `
  -Method GET `
  -Headers @{ Authorization = "Bearer YOUR_CRON_SECRET" }
```

5. Check Supabase:

```sql
select id, expires_at, deleted_at
from media_assets
where id = 'PASTE_TEST_ASSET_ID_HERE';
```

Expected:

- `deleted_at` is no longer null.

6. Check R2 temp bucket:

- Open Cloudflare Dashboard.
- Go to R2.
- Open the temp bucket.
- Search for the object key if needed.

Expected:

- The test object is gone from R2.

## Part 14: Add R2 Lifecycle Safety Net

This does not replace the hourly cleanup route. It is only backup protection.

Use it only on the temp bucket.

Do not add this rule to:

```txt
R2_BUCKET_COLLECTION
```

because collection custom strip designs should not expire.

Dashboard steps:

1. Open Cloudflare Dashboard.
2. Go to R2.
3. Open the temp bucket named by `R2_BUCKET_TEMP`.
4. Go to Settings.
5. Find Object Lifecycle Rules.
6. Select Add rule.
7. Use a name like:

```txt
delete-temp-objects-after-1-day
```

8. Scope/prefix:

```txt
temp/
```

9. Action:

```txt
Delete objects
```

10. Age:

```txt
1 day
```

11. Save.

Notes:

- This does not enforce the exact 12-hour app rule.
- Snapstrip still blocks downloads after 12 hours through Supabase.
- R2 lifecycle is a storage safety net if scheduled cleanup fails.
- Cloudflare says lifecycle-deleted objects are typically removed within 24 hours of their expiration value, so do not depend on lifecycle for exact timing.

## Part 15: Production Checklist

Before launch, confirm all of this:

1. `CRON_SECRET` exists in Vercel Production env vars.
2. `CRON_SECRET` exists as a Cloudflare Worker secret.
3. Both secrets have the same value.
4. `vercel.json` uses daily cron only.
5. Cloudflare Worker `wrangler.toml` uses hourly cron.
6. Worker `CLEANUP_URL` points to production, not localhost.
7. `GET /api/cleanup/expired` returns 401 without a secret.
8. `GET /api/cleanup/expired` returns JSON with the correct secret.
9. Cloudflare scheduled test returns `outcome = "ok"`.
10. Cloudflare dashboard shows hourly cron events.
11. Vercel dashboard shows daily cron events.
12. R2 lifecycle rule exists only on the temp bucket.
13. R2 lifecycle rule prefix is `temp/`.
14. R2 collection bucket has no expiration lifecycle rule.
15. Supabase expired active assets query returns no rows after cleanup catches up.

## Part 16: Troubleshooting

### Vercel Deployment Fails

Likely cause:

```txt
vercel.json still has an hourly cron expression.
```

Fix:

```json
{
  "crons": [
    {
      "path": "/api/cleanup/expired",
      "schedule": "0 16 * * *"
    }
  ]
}
```

Then redeploy.

### Cleanup Returns 401

Check:

1. Vercel has `CRON_SECRET`.
2. Cloudflare Worker has `CRON_SECRET`.
3. The secret values match exactly.
4. The Worker sends:

```http
Authorization: Bearer YOUR_CRON_SECRET
```

5. You are calling the deployed production URL, not localhost.

### Worker Local Scheduled Test Fails

Check:

1. `.dev.vars` exists.
2. `.dev.vars` contains `CRON_SECRET`.
3. `wrangler.toml` contains `CLEANUP_URL`.
4. `CLEANUP_URL` is reachable from your machine.
5. Your Snapstrip deployment has the backend env vars needed for Supabase and R2.

### Worker Deploys But Does Not Run Yet

Cloudflare cron trigger changes can take several minutes to propagate.

Check:

1. Worker > Settings > Triggers.
2. Cron expression is `0 * * * *`.
3. Worker > Trigger Events.
4. Worker logs.

Wait until the next UTC hour.

### Supabase Rows Expired But R2 Objects Still Exist

Check:

1. Did cleanup run successfully?
2. Does `media_assets.deleted_at` have a value?
3. Did the route return an error in Vercel logs?
4. Does the R2 API key in Vercel have delete permission?
5. Is the object in the temp bucket, not the collection bucket?

If cleanup failed for many rows, trigger the route manually with the secret, then inspect the response.

### More Than 100 Assets Are Expired

The cleanup route currently selects up to 100 expired assets per run.

If there is a backlog:

- Hourly cron will catch up over multiple runs.
- You can manually trigger the route multiple times.
- Later, increase the limit or make the cleanup route loop in batches.

## Part 17: Security Rules

Do:

- Use one strong `CRON_SECRET`.
- Store `CRON_SECRET` as a Vercel env var.
- Store `CRON_SECRET` as a Cloudflare Worker secret.
- Keep the cleanup route protected.
- Keep R2/Supabase service credentials only in Vercel.
- Rotate `CRON_SECRET` if it leaks.

Do not:

- Put `CRON_SECRET` in `wrangler.toml`.
- Put Supabase service role key in Cloudflare Worker.
- Put R2 access keys in Cloudflare Worker.
- Make `/api/cleanup/expired` public.
- Add R2 lifecycle expiration to the collection bucket.
- Depend on R2 lifecycle for exact 12-hour deletion.

## Final Architecture

```txt
Cloudflare Worker Cron
  every hour
  -> GET https://your-domain.com/api/cleanup/expired
  -> Authorization: Bearer CRON_SECRET
  -> Snapstrip cleanup route
  -> Supabase finds expired rows
  -> Snapstrip deletes expired R2 temp objects
  -> Snapstrip deletes expired download links and email jobs

Vercel Cron
  once per day on Hobby
  -> same cleanup route
  -> backup scheduler

R2 Lifecycle
  temp/ prefix only
  -> backup storage deletion

Download access
  expires at 12 hours through Supabase
  -> independent of physical R2 cleanup timing
```

Use this setup for production if you want hourly cleanup without paying for Vercel Pro.
