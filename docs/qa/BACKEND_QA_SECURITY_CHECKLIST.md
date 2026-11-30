# Snapstrip Backend QA and Security Checklist

Updated on July 14, 2026.

Use this file to verify the backend end to end. It includes setup checks, happy-path QA, negative/security tests, privacy checks, and what is still not implemented.

## Current Backend Status

Working locally:

- Supabase metadata writes for media assets, download links, email jobs, and saved collection strips.
- Cloudflare R2 uploads/downloads for QR and video/email flows.
- Nodemailer email sending.
- QR page generation.
- QR scan target preview page at `/d/[token]`.
- Real file download route at `/d/[token]/file`.
- Authenticated collection save/load.

Expected local limitation:

- QR scans will still open `localhost:3000` while `NEXT_PUBLIC_APP_URL=http://localhost:3000`.
- For phone testing before deployment, use a LAN URL in `.env.local`, for example `http://192.168.x.x:3000`.
- For production, set `NEXT_PUBLIC_APP_URL=https://your-domain.com`.

## Still Not Implemented

These are not blockers for local backend QA, but they matter before launch.

1. Production deploy and public domain QA.
2. Production `NEXT_PUBLIC_APP_URL` verification.
3. Production cleanup cron verification.
4. Monitoring or alerting for failed cleanup/upload/email.
5. Admin dashboard/view for expired but not deleted assets.
6. Optional R2 lifecycle rules as a backup cleanup layer.
7. Optional encryption backfill for any old plaintext `saved_strips.final_strip_config` rows created before config encryption existed.
8. Server-side video rendering fallback for browsers that cannot produce MP4 with `MediaRecorder`.

## Required Files To Know

Backend routes:

- `src/app/api/media/upload-url/route.ts`
- `src/app/api/media/upload/route.ts`
- `src/app/api/download-links/route.ts`
- `src/app/api/email/send/route.ts`
- `src/app/api/cleanup/expired/route.ts`
- `src/app/api/collection/save/route.ts`
- `src/app/api/collection/route.ts`
- `src/app/api/collection/[id]/route.ts`
- `src/app/d/[token]/page.tsx`
- `src/app/d/[token]/file/route.ts`
- `src/app/d/[token]/expired/page.tsx`

Backend helpers:

- `src/lib/backend/constants.ts`
- `src/lib/backend/download-link.ts`
- `src/lib/backend/email.ts`
- `src/lib/backend/encryption.ts`
- `src/lib/backend/r2.ts`
- `src/lib/backend/schemas.ts`
- `src/lib/backend/strip-config.ts`
- `src/lib/backend/supabase-admin.ts`
- `src/lib/backend/tokens.ts`

Frontend paths that trigger backend:

- `src/components/download/mobile/page.tsx`
- `src/components/qr/mobile/page.tsx`
- `src/components/save/mobile/page.tsx`
- `src/components/ui/collection-container.tsx`

Database migrations:

- `supabase/migrations/001_backend_core.sql`
- `supabase/migrations/002_direct_email_attachments.sql`
- `supabase/migrations/003_combined_video_email.sql`

## Step 1: Verify Environment Variables

Check `.env.local`.

Required:

```env
NEXT_PUBLIC_APP_URL=http://localhost:3000

NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=
SUPABASE_SERVICE_ROLE_KEY=

R2_ACCOUNT_ID=
R2_ACCESS_KEY_ID=
R2_SECRET_ACCESS_KEY=
R2_BUCKET_TEMP=
R2_BUCKET_COLLECTION=

DOWNLOAD_TOKEN_SECRET=
STRIP_CONFIG_ENCRYPTION_SECRET=
EMAIL_HASH_SECRET=
CRON_SECRET=

SMTP_HOST=
SMTP_PORT=587
SMTP_USER=
SMTP_PASS=
SMTP_FROM=
```

Security checks:

1. `SUPABASE_SERVICE_ROLE_KEY` must not start with `NEXT_PUBLIC_`.
2. `R2_SECRET_ACCESS_KEY` must not start with `NEXT_PUBLIC_`.
3. `DOWNLOAD_TOKEN_SECRET`, `STRIP_CONFIG_ENCRYPTION_SECRET`, `EMAIL_HASH_SECRET`, and `CRON_SECRET` should be long random strings.
4. `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` is okay to expose.
5. Restart the dev server after changing env values.

## Step 2: Verify Supabase Migrations

Run migrations in this order:

1. `supabase/migrations/001_backend_core.sql`
2. `supabase/migrations/002_direct_email_attachments.sql`
3. `supabase/migrations/003_combined_video_email.sql`

Then run this in Supabase SQL editor:

```sql
select table_name
from information_schema.tables
where table_schema = 'public'
  and table_name in ('media_assets', 'download_links', 'email_jobs', 'saved_strips')
order by table_name;
```

Expected:

- `download_links`
- `email_jobs`
- `media_assets`
- `saved_strips`

Check direct email attachment support:

```sql
select column_name, is_nullable
from information_schema.columns
where table_schema = 'public'
  and table_name = 'email_jobs'
  and column_name = 'asset_id';
```

Expected:

- `asset_id` is nullable.

Check combined image plus video email support:

```sql
insert into email_jobs (
  asset_id,
  download_session_id,
  recipient_email_hash,
  delivery_mode,
  status,
  delete_after
) values (
  null,
  'schema-check-session',
  'schema-check-hash',
  'image_attachment_video_link',
  'failed',
  now()
);

delete from email_jobs
where download_session_id = 'schema-check-session';
```

Expected:

- Insert succeeds.
- Delete succeeds.

## Step 3: Verify Supabase Auth

Supabase dashboard:

1. Enable Google provider.
2. Enable Email/password if you want email/password login.
3. Add local redirect URL:

```txt
http://localhost:3000/auth/callback
```

4. Add production redirect URL when deployed:

```txt
https://your-domain.com/auth/callback
```

Local QA:

1. Open the app.
2. Open the login modal.
3. Click Google login.
4. Confirm the browser returns to the app.
5. Go to Save page.
6. Confirm Save to Account no longer opens the login modal.

Security guard checked:

- Server routes still call `getCurrentUser()` before protected collection actions.

## Step 4: Verify R2 Setup

R2 buckets:

- Temp bucket: value of `R2_BUCKET_TEMP`.
- Persistent collection bucket: value of `R2_BUCKET_COLLECTION`.

Recommended CORS for direct browser uploads:

```json
[
  {
    "AllowedOrigins": [
      "http://localhost:3000",
      "https://your-domain.com"
    ],
    "AllowedMethods": ["GET", "PUT", "HEAD"],
    "AllowedHeaders": ["content-type"],
    "ExposeHeaders": ["etag"],
    "MaxAgeSeconds": 3600
  }
]
```

R2 API token permissions:

1. Object read.
2. Object write.
3. Object delete.
4. Scope only to the buckets Snapstrip needs.

Security guard checked:

- Raw R2 object keys are stored server-side in Supabase only.
- The client receives opaque `assetId` values and signed URLs only when needed.

## Step 5: Verify Local Build

Run:

```bash
npm run build
```

Expected:

- Build passes.
- Dynamic routes include:
  - `/api/media/upload-url`
  - `/api/media/upload`
  - `/api/download-links`
  - `/api/email/send`
  - `/api/cleanup/expired`
  - `/api/collection`
  - `/d/[token]`
  - `/d/[token]/file`

Known warning:

- Multiple lockfile workspace-root warning can appear. It is not a backend failure.

## Step 6: Verify Direct Image Download Does Not Upload

Flow:

1. Create a normal photo strip.
2. On Download page, click direct Download.
3. Do not click QR.
4. Do not send email.

SQL check:

```sql
select id, media_type, source, created_at
from media_assets
order by created_at desc
limit 5;
```

Expected:

- No new `final_image` row from direct download.

Cost guard checked:

- Direct image download is local browser-only.

## Step 7: Verify Direct Video Download Does Not Upload

Flow:

1. Enable video.
2. Capture a photobooth session.
3. On Download page, choose direct video download.
4. Do not click QR.
5. Do not send email.

SQL check:

```sql
select id, media_type, source, created_at
from media_assets
where media_type = 'video'
order by created_at desc
limit 5;
```

Expected:

- No new `video` row from direct video download.

Cost guard checked:

- Direct video download is local browser-only.

## Step 8: Verify Image QR Uploads One Final Image

Flow:

1. Create a normal image strip.
2. Click QR.
3. Wait until `/qr` opens.
4. Scan the QR or open the stored `downloadUrl`.

SQL check:

```sql
select id, media_type, source, expires_at, deleted_at, created_at
from media_assets
order by created_at desc
limit 5;
```

Expected:

- One new `media_assets` row:
  - `media_type = 'final_image'`
  - `source = 'render'`
  - `expires_at` is about 12 hours later
  - `deleted_at is null`

Download link check:

```sql
select id, token_hash, purpose, expires_at, used_count, created_at
from download_links
order by created_at desc
limit 5;
```

Expected:

- One new `download_links` row:
  - `purpose = 'qr'`
  - `token_hash` exists
  - raw token is not stored

Privacy guard checked:

- QR contains app URL `/d/[token]`, not raw R2 URL.

## Step 9: Verify QR Preview Page

Flow:

1. Scan QR or open `/d/[token]`.
2. Confirm the page shows an image or video preview.
3. Confirm the browser URL is still the app URL, not R2.
4. Click Download.

Expected:

- `/d/[token]` shows preview.
- `/d/[token]/file` redirects to a signed R2 URL only when Download is clicked.
- File downloads correctly.

SQL check after clicking Download:

```sql
select used_count, max_uses
from download_links
order by created_at desc
limit 5;
```

Expected:

- `used_count` increases after the file route is used.

Security guard checked:

- Signed R2 URL is short-lived and generated server-side.
- Expired or invalid tokens redirect to `/d/[token]/expired`.

## Step 10: Verify QR Reuse Does Not Duplicate Supabase Rows

Flow:

1. Create a strip.
2. Click QR.
3. Count latest rows in `download_links`.
4. Click Go Back on `/qr`.
5. Click QR again without editing, retaking, or replacing.
6. Count latest rows again.

SQL count:

```sql
select count(*) as qr_links
from download_links
where purpose = 'qr';
```

Expected:

- Count does not increase on the second QR tap.
- The app reuses the existing `qrDownload` state.

Then test invalidation:

1. Edit the strip, retake, or replace a photo.
2. Click QR again.

Expected:

- A fresh QR/link can be created because the output signature changed.

Cost guard checked:

- Same session/output does not create duplicate Supabase download links.

## Step 11: Verify Image Email Without QR Does Not Upload

Flow:

1. Create a normal image strip.
2. Do not click QR.
3. Send email.

Expected email:

- One email arrives.
- Picture is attached.

SQL check:

```sql
select id, media_type, created_at
from media_assets
order by created_at desc
limit 5;
```

Expected:

- No new `final_image` media asset for this image-only email path.

Email job check:

```sql
select asset_id, delivery_mode, status, delete_after, recipient_email_hash
from email_jobs
order by created_at desc
limit 5;
```

Expected:

- `asset_id is null`
- `delivery_mode = 'image_attachment'`
- `recipient_email_hash` is filled
- raw email is not stored

Cost/privacy guard checked:

- Image-only email attaches directly and stores only hashed email metadata.

## Step 12: Verify Image Email After QR Reuses Stored Image

Flow:

1. Create image strip.
2. Click QR first.
3. Go back to Download.
4. Send email.

Expected:

- Email arrives with image attachment.
- The app may reuse the already-uploaded image asset.
- It should not need to upload another duplicate image for email.

SQL check:

```sql
select media_type, count(*)
from media_assets
where created_at > now() - interval '15 minutes'
group by media_type;
```

Expected:

- No duplicate final image asset for the same unchanged output.

## Step 13: Verify Video Email Sends Picture Plus Video Link

Flow:

1. Enable video.
2. Capture a photobooth session.
3. On Download page, send email.

Expected email:

- Picture is attached.
- Same email contains a `/d/[token]` video link.
- Video is not attached.

SQL checks:

```sql
select media_type, source, expires_at, created_at
from media_assets
order by created_at desc
limit 10;
```

Expected:

- One new `video` asset.
- No new image asset unless QR was already created.
- Video `expires_at` is about 12 hours later.

```sql
select asset_id, download_link_id, delivery_mode, status, delete_after
from email_jobs
order by created_at desc
limit 5;
```

Expected:

- `delivery_mode = 'image_attachment_video_link'`
- `asset_id` points to the video asset.
- `download_link_id` points to the video link.

Cost guard checked:

- Combined video email uploads only the final video file.
- Picture is attached directly.

## Step 14: Verify Email Limit

Flow:

1. In one Download page session, send email once.
2. Send email second time.
3. Try to send email third time.

Expected:

- First two sends can work.
- Third send is blocked.

SQL check:

```sql
select download_session_id, count(*) as jobs
from email_jobs
where status in ('queued', 'sent')
group by download_session_id
order by jobs desc
limit 5;
```

Guard checked:

- Backend enforces `MAX_EMAILS_PER_DOWNLOAD_SESSION = 2`.
- This is not only a frontend disabled-button rule.

## Step 15: Verify Video QR

Flow:

1. Enable video.
2. Capture a session.
3. Click QR.
4. Scan QR or open `/d/[token]`.
5. Confirm video preview is visible.
6. Click Download.

Expected:

- One video asset is uploaded to R2.
- `/d/[token]` shows video preview.
- `/d/[token]/file` downloads MP4.
- Video expires after about 12 hours.

SQL check:

```sql
select media_type, mime_type, source, expires_at, deleted_at
from media_assets
order by created_at desc
limit 5;
```

Expected:

- `media_type = 'video'`
- `mime_type = 'video/mp4'`
- `source = 'video'`
- `deleted_at is null`

## Step 16: Verify Edit/Retake Replacement Guard

Flow:

1. Create QR for image or video.
2. Go back to Download.
3. Edit, retake, or replace a photo.
4. Create QR again.

Expected:

- The app should replace the current backend asset for that session when possible.
- It should not create endless active assets for one session.

SQL check:

```sql
select id, media_type, object_key, expires_at, deleted_at, created_at
from media_assets
order by created_at desc
limit 10;
```

Guard checked:

- `replaceAssetId` is used for temp image/video asset replacement.
- Custom design assets cannot be replaced through temporary upload paths.

## Step 17: Verify Upload Validation Guards

Check code values in `src/lib/backend/constants.ts`:

- `MAX_FINAL_IMAGE_BYTES`
- `MAX_VIDEO_BYTES`
- `MAX_CUSTOM_DESIGN_BYTES`
- `FINAL_IMAGE_MIME_TYPES`
- `VIDEO_MIME_TYPES`
- `CUSTOM_DESIGN_MIME_TYPES`

Manual negative tests:

1. Try uploading a final image with unsupported MIME type.
2. Try uploading a video over `MAX_VIDEO_BYTES`.
3. Try replacing a video asset with an image media type.
4. Try using `replaceAssetId` for a custom design upload.

Expected:

- Backend rejects the request with a JSON error.

Guards checked:

- MIME allowlist.
- File size limit.
- Source/media type match.
- Replacement media type match.
- No custom design replacement through temp upload route.

## Step 18: Verify Collection Save Requires Login

Flow:

1. Log out.
2. Go to Save page.
3. Click Save to Account.

Expected:

- Login modal opens.
- No `saved_strips` row is created.

SQL check:

```sql
select id, owner_id, name, created_at
from saved_strips
order by created_at desc
limit 5;
```

Guard checked:

- `/api/collection/save` requires authenticated user server-side.

## Step 19: Verify Authenticated Collection Save

Flow:

1. Log in.
2. Create a strip.
3. Save to account.
4. Open collection.
5. Reload page.
6. Confirm saved strip still appears.

SQL check:

```sql
select id, owner_id, name, editor_mode, selected_mode, custom_design_asset_id, created_at
from saved_strips
order by created_at desc
limit 5;
```

Expected:

- `owner_id` is the authenticated Supabase user.
- Row persists with no expiration.

## Step 20: Verify Custom Uploaded Design Persistence

Flow:

1. Log in.
2. Create or upload a custom strip design.
3. Save it to account.
4. Reload collection.
5. Open the saved strip.

Expected:

- Custom strip design reloads.
- Slot sizes, shapes, transform/zoom, border, filter, and config restore.

SQL check:

```sql
select id, owner_id, media_type, source, expires_at, deleted_at
from media_assets
where media_type = 'custom_design'
order by created_at desc
limit 5;
```

Expected:

- `media_type = 'custom_design'`
- `source = 'custom_design'`
- `expires_at is null`
- `deleted_at is null`

Guard checked:

- Custom uploaded design is persistent only for authenticated collection saves.

## Step 21: Verify Saved Config Privacy

SQL check:

```sql
select final_strip_config
from saved_strips
order by created_at desc
limit 3;
```

Expected for new saves:

- Config is an encrypted envelope.
- It should include `__snapstripEncrypted`.
- It should not contain `blob:`, `data:`, `http://`, or `https://`.

Negative test:

1. Try to save a config containing `blob:`, `data:`, `http://`, or `https://`.
2. Use the UI if possible, or a manual API call if needed.

Expected:

- `/api/collection/save` rejects it.

Guards checked:

- `containsUnsafeClientUrl` prevents local/signed/public URLs from being saved.
- `encryptJsonValue` encrypts new saved configs.

## Step 22: Verify Collection Delete Cleans Custom Design Asset

Flow:

1. Save a custom uploaded design strip.
2. Delete that saved strip from collection.
3. If no other saved strip uses the same custom design asset, inspect R2 and Supabase.

SQL check:

```sql
select id, media_type, deleted_at
from media_assets
where media_type = 'custom_design'
order by created_at desc
limit 5;
```

Expected:

- The asset row is marked `deleted_at` when no saved strip references it.
- R2 object is deleted.

Guard checked:

- Persistent custom design files are removed when no collection row references them.

## Step 23: Verify Cleanup Route Auth

Without secret:

```bash
curl http://localhost:3000/api/cleanup/expired
```

Expected:

- `401 Unauthorized`.

With wrong secret:

```bash
curl -H "Authorization: Bearer wrong-secret" http://localhost:3000/api/cleanup/expired
```

Expected:

- `401 Unauthorized`.

With correct secret:

```bash
curl -H "Authorization: Bearer YOUR_CRON_SECRET" http://localhost:3000/api/cleanup/expired
```

Expected:

- JSON response like:

```json
{
  "deletedObjects": 0,
  "markedAssets": 0,
  "deletedLinks": 0,
  "deletedEmailJobs": 0
}
```

Guard checked:

- Cleanup requires `CRON_SECRET` or fallback `CLEANUP_CRON_SECRET`.

## Step 24: Verify Cleanup Deletes Expired Temp Assets

Manual setup in Supabase SQL editor:

```sql
update media_assets
set expires_at = now() - interval '1 minute'
where media_type in ('final_image', 'video')
  and deleted_at is null
  and id = 'PASTE_TEST_ASSET_ID';
```

Run cleanup with correct secret.

SQL check:

```sql
select id, media_type, expires_at, deleted_at
from media_assets
where id = 'PASTE_TEST_ASSET_ID';
```

Expected:

- `deleted_at` is no longer null.
- R2 object is deleted.

Also check:

```sql
select count(*) as expired_active_assets
from media_assets
where expires_at is not null
  and expires_at <= now()
  and deleted_at is null;
```

Expected:

- `expired_active_assets = 0` after cleanup catches up.

## Step 25: Verify Expired Download Token Behavior

Manual setup:

```sql
update download_links
set expires_at = now() - interval '1 minute'
where id = 'PASTE_TEST_DOWNLOAD_LINK_ID';
```

Flow:

1. Open the old `/d/[token]` URL.

Expected:

- Browser redirects to `/d/[token]/expired`.
- No preview is shown.
- No R2 signed URL is issued.

Guard checked:

- Expiration is enforced at request time, not only by cron.

## Step 26: Verify Download Link Rate Limit

The backend limit is:

```ts
MAX_DOWNLOAD_LINKS_PER_ASSET_PER_HOUR = 20
```

Manual test:

1. Use one uploaded backend asset.
2. Try to create more than 20 download links for that same `assetId` within one hour.

Expected:

- The 21st request returns `429`.

Guard checked:

- One asset cannot generate unlimited QR/email/direct links in a short window.

## Step 27: Verify Token and Email Hashing

Download token check:

```sql
select token_hash
from download_links
order by created_at desc
limit 5;
```

Expected:

- Only hashes are stored.
- Raw `/d/[token]` values are not stored.

Email hash check:

```sql
select recipient_email_hash, recipient_email_encrypted
from email_jobs
order by created_at desc
limit 5;
```

Expected:

- `recipient_email_hash` is filled.
- `recipient_email_encrypted` can stay null.
- Raw recipient email is not stored.

Privacy guard checked:

- Token and email identifiers are hashed before database storage.

## Step 28: Verify R2 URL Privacy

Search saved collection configs:

```sql
select id, final_strip_config::text
from saved_strips
where final_strip_config::text like '%http%'
   or final_strip_config::text like '%blob:%'
   or final_strip_config::text like '%data:%'
order by created_at desc;
```

Expected:

- No rows for new saves.

Search app responses manually:

1. Open collection.
2. Inspect network response for `/api/collection`.
3. Confirm any custom design image URL is a short-lived signed URL.
4. Confirm raw R2 `object_key` is not returned.

Guard checked:

- App exposes temporary signed URLs, not permanent R2 object keys.

## Step 29: Verify R2 Buckets After Full Flow

After testing:

1. Open R2 temp bucket.
2. Confirm final image/video objects exist only for QR/video email paths.
3. Open R2 collection bucket.
4. Confirm only authenticated custom design strip files are stored there.

Expected:

- Temp bucket has expiring final outputs.
- Collection bucket has persistent custom design files only.
- No source camera/upload photos are stored individually.

Cost guard checked:

- Upload only final outputs, never every source photo.

## Step 30: Production Deployment Checks

After deployment:

1. Set production `NEXT_PUBLIC_APP_URL=https://your-domain.com`.
2. Add production Supabase Auth redirect URL:

```txt
https://your-domain.com/auth/callback
```

3. Add production R2 CORS origin:

```txt
https://your-domain.com
```

4. Set all production environment variables.
5. Deploy.
6. Create QR in production.
7. Scan QR from a phone.

Expected:

- QR opens `https://your-domain.com/d/[token]`.
- Preview page loads.
- Download button works.
- No localhost appears.

## Step 31: Production Cron Checks

Vercel cron config:

```json
{
  "crons": [
    {
      "path": "/api/cleanup/expired",
      "schedule": "0 * * * *"
    }
  ]
}
```

Production checks:

1. Confirm `CRON_SECRET` is set in Vercel.
2. Confirm `/api/cleanup/expired` rejects requests without the secret.
3. Confirm Vercel cron runs in production logs.
4. Confirm expired temp assets are deleted from R2.

Note:

- If your Vercel plan does not support hourly cron, use daily cleanup or another scheduler.
- The app still blocks expired links even if cron runs late.

## Step 32: Final Launch Checklist

Check every item before launch:

1. `npm run build` passes.
2. Supabase migrations `001`, `002`, and `003` are applied.
3. Google auth works.
4. Save to Account requires login.
5. Authenticated collection save/load works.
6. Custom uploaded design configs restore correctly.
7. Direct image download creates no backend asset.
8. Direct video download creates no backend asset.
9. Image-only email before QR creates no backend asset.
10. Video email creates one video asset and one combined email.
11. QR image creates one image asset and one download link.
12. QR video creates one video asset and one download link.
13. QR reuse does not duplicate download links for the same unchanged output.
14. `/d/[token]` preview works for image.
15. `/d/[token]` preview works for video.
16. `/d/[token]/file` downloads the file.
17. Expired token redirects to expired page.
18. Cleanup route is secret-protected.
19. Cleanup deletes expired R2 temp objects.
20. Email send limit blocks the third send per session.
21. Download link rate limit blocks excessive link creation per asset.
22. Download tokens are hashed.
23. Recipient emails are hashed.
24. Saved configs are encrypted.
25. Saved configs do not store URLs.
26. R2 object keys are not exposed to the client.
27. Production QR does not use localhost.
28. Production cron is verified.
29. Monitoring plan exists for cleanup/email/upload failures.

## Quick SQL Dashboard Queries

Recent assets:

```sql
select id, owner_id, media_type, source, mime_type, size_bytes, expires_at, deleted_at, created_at
from media_assets
order by created_at desc
limit 20;
```

Recent links:

```sql
select id, asset_id, owner_id, purpose, expires_at, used_count, max_uses, created_at
from download_links
order by created_at desc
limit 20;
```

Recent email jobs:

```sql
select id, asset_id, download_link_id, download_session_id, delivery_mode, status, delete_after, sent_at, created_at
from email_jobs
order by created_at desc
limit 20;
```

Saved strips:

```sql
select id, owner_id, name, editor_mode, selected_mode, custom_design_asset_id, created_at, updated_at
from saved_strips
order by created_at desc
limit 20;
```

Expired active assets that cleanup still needs to process:

```sql
select id, media_type, bucket, object_key, expires_at
from media_assets
where expires_at is not null
  and expires_at <= now()
  and deleted_at is null
order by expires_at asc;
```

Potential privacy issue check:

```sql
select id
from saved_strips
where final_strip_config::text like '%http%'
   or final_strip_config::text like '%blob:%'
   or final_strip_config::text like '%data:%';
```

Expected:

- No rows for new saved strips.
