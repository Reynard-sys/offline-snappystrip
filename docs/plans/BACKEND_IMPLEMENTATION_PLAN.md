# Snapstrip Backend Implementation Plan

Updated on July 14, 2026.

This file is the current backend source of truth. Older placeholder steps were removed because the backend is now partially implemented and the remaining work is mostly provider setup, live QA, and production hardening.

## Current Status

Build target: Next.js App Router route handlers.

Storage target:

- Temporary final images and videos: Cloudflare R2 temp bucket.
- Authenticated custom uploaded strip designs: Cloudflare R2 collection bucket.
- Metadata, auth, saved collection rows, email jobs, and expiring download links: Supabase.
- Email delivery: Nodemailer SMTP.

Cost target:

- Do not upload every source photo.
- Upload only final outputs that need a backend link.
- Keep direct downloads local.
- Send image-only email directly as an attachment when no QR/video backend asset exists.
- When video is enabled, email sends one message with the photo attached and the video as an expiring link.
- Delete temporary R2 files through expiration cleanup.
- Keep saved account custom design strips persistent only for authenticated users.

## Implemented

### Auth

Files:

- `src/lib/supabase/client.ts`
- `src/lib/supabase/server.ts`
- `src/app/auth/callback/route.ts`
- `src/hooks/use-auth-user.ts`
- `src/components/ui/not-logged-in-modal.tsx`
- `src/components/save/mobile/page.tsx`

Implemented behavior:

- Supabase custom UI auth is wired.
- Google login works through the custom modal button.
- Login/register modal can switch tabs.
- Save to Account opens the login modal when the user is not authenticated.
- Auth callback exchanges the Supabase code and redirects back into the app.

### Database Schema

Files:

- `supabase/migrations/001_backend_core.sql`
- `supabase/migrations/002_direct_email_attachments.sql`
- `supabase/migrations/003_combined_video_email.sql`

Implemented tables:

- `media_assets`
- `download_links`
- `email_jobs`
- `saved_strips`

Implemented policies:

- `saved_strips` has owner-based RLS policies.
- Backend routes use the Supabase service role for controlled writes.

### R2 Helpers

File:

- `src/lib/backend/r2.ts`

Implemented helpers:

- Lazy R2 client initialization.
- Temp and collection bucket lookup.
- Presigned upload URL creation.
- Presigned download URL creation.
- Server-side object upload fallback.
- Object download as `Buffer` for email attachments.
- Object delete.
- Object copy helper.

### Upload Backend

Files:

- `src/app/api/media/upload-url/route.ts`
- `src/app/api/media/upload/route.ts`
- `src/lib/backend/schemas.ts`
- `src/lib/backend/constants.ts`

Implemented behavior:

- `/api/media/upload-url` creates the `media_assets` row and returns a presigned R2 upload URL.
- `/api/media/upload` accepts multipart upload through the app server as a fallback when direct R2 upload fails.
- Temporary final images expire after 12 hours.
- Temporary videos expire after 12 hours.
- Custom uploaded design strip files are persistent.
- `replaceAssetId` reuses one backend asset for the same download session after edits or retakes.
- Failed upload preparation now marks the new asset row as deleted instead of leaving an active orphan.
- Failed server-side fallback upload now marks the new asset row as deleted.

### Download Links and QR

Files:

- `src/app/api/download-links/route.ts`
- `src/app/d/[token]/route.ts`
- `src/app/d/[token]/expired/page.tsx`
- `src/components/download/mobile/page.tsx`
- `src/components/qr/mobile/page.tsx`

Implemented behavior:

- QR links point to `/d/[token]`, not raw R2 URLs.
- Photo QR uploads the final rendered photo to R2, stores only the hashed app download token in Supabase, and encodes the app URL in the QR.
- Video QR uploads the final rendered video to R2 only when QR is requested.
- `/d/[token]` renders an image/video preview page backed by a short-lived signed R2 URL.
- `/d/[token]/file` validates the same Supabase token and redirects to a fresh signed R2 download URL.
- Download tokens are hashed in the database.
- The app validates token expiry before creating a short-lived R2 download redirect.
- Expired links redirect to the expired download page.
- QR creation uploads only the final selected output.
- The app enters `/qr` only after upload, app download link creation, and QR image generation succeed.
- Returning from `/qr` and tapping QR again reuses the existing QR for the same session/output.
- Returning from `/qr` to `/download` skips the curtain and strip print intro.
- Download link creation is rate-limited per asset: `MAX_DOWNLOAD_LINKS_PER_ASSET_PER_HOUR`.

### Email

Files:

- `src/app/api/email/send/route.ts`
- `src/lib/backend/email.ts`
- `src/lib/backend/tokens.ts`
- `src/lib/backend/constants.ts`

Implemented behavior:

- Image-only email can send the rendered image directly as a Nodemailer attachment.
- Direct image email does not upload to R2 when no backend asset already exists.
- If QR already created an image asset, email can reuse that stored asset and attach it from R2.
- When video is enabled, email sends the picture as an attachment and adds the video download link in the same email.
- Video email uploads only the final video file because the video link needs backend storage.
- Video email does not upload the picture when it can attach the rendered photo directly.
- Video email link points to `/d/[token]`.
- Recipient emails are hashed before storage.
- Each `downloadSessionId` can send at most two successful or queued emails.
- Email job metadata expires after 12 hours.

### Video Backend Behavior

Files:

- `src/lib/render-strip-video.ts`
- `src/components/download/mobile/page.tsx`
- `src/components/photobooth/mobile/page.tsx`
- `src/stores/photobooth-session-store.tsx`

Implemented behavior:

- The final downloadable video is rendered client-side as one strip file.
- The selected filter is applied to video rendering.
- Final video target is MP4 with silent audio.
- Direct video download stays local and does not upload.
- QR/email uploads the final video file only when QR or Email is requested.
- Editing after download replaces the existing uploaded video asset for that session instead of creating endless new files.
- Retakes clear stale QR state and force a fresh backend output.

### Account Collection

Files:

- `src/app/api/collection/save/route.ts`
- `src/app/api/collection/route.ts`
- `src/app/api/collection/[id]/route.ts`
- `src/lib/backend/strip-config.ts`
- `src/lib/backend/encryption.ts`
- `src/components/ui/collection-container.tsx`

Implemented behavior:

- Authenticated users can save a finished strip to their account collection.
- Saved collection rows include the full final strip config: mode, editor mode, strip transform, slots, shapes, filters, border settings, and custom design asset references.
- Saved configs reject `blob:`, `data:`, `http://`, and `https://` values before saving.
- New saved configs are encrypted inside the existing `final_strip_config` JSONB column.
- Older plaintext saved configs still load.
- Collection load decrypts the saved config server-side.
- Custom uploaded design URLs are not stored in config. The backend injects a fresh short-lived signed URL when loading the collection.
- Deleting the last saved strip that references a custom design deletes the R2 object and marks the media asset deleted.

### Cleanup

Files:

- `src/app/api/cleanup/expired/route.ts`
- `vercel.json`

Implemented behavior:

- Cleanup deletes expired temp R2 objects.
- Cleanup marks expired media assets as deleted.
- Cleanup deletes expired download links.
- Cleanup deletes expired email job metadata.
- Cleanup accepts `Authorization: Bearer <CRON_SECRET>`.
- `CLEANUP_CRON_SECRET` still works as a fallback.
- `vercel.json` points cron to `/api/cleanup/expired`.

## Current Environment Variables

Set these in `.env.local` and production:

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

Notes:

- `DOWNLOAD_TOKEN_SECRET`, `EMAIL_HASH_SECRET`, `STRIP_CONFIG_ENCRYPTION_SECRET`, and `CRON_SECRET` should be long random strings.
- `STRIP_CONFIG_ENCRYPTION_SECRET` can be omitted only if `DOWNLOAD_TOKEN_SECRET` exists, but a separate secret is better.
- `CLEANUP_CRON_SECRET` is still supported for older local env files, but `CRON_SECRET` is the Vercel convention.

## Remaining Work

### 1. Apply or Verify Supabase Migrations

Files to use:

- `supabase/migrations/001_backend_core.sql`
- `supabase/migrations/002_direct_email_attachments.sql`
- `supabase/migrations/003_combined_video_email.sql`

What to do:

1. Open the Supabase SQL editor.
2. Run `001_backend_core.sql`.
3. Run `002_direct_email_attachments.sql`.
4. Run `003_combined_video_email.sql`.
5. Verify these tables exist:
   - `media_assets`
   - `download_links`
   - `email_jobs`
   - `saved_strips`
6. Verify `email_jobs.asset_id` is nullable.
7. Verify `email_jobs.delivery_mode` accepts `image_attachment_video_link`.

Why:

- `/api/email/send` direct image attachments create `email_jobs` rows without an R2 asset.
- `/api/email/send` combined photo/video emails create one `email_jobs` row for the attached image plus video link.

### 2. Configure Supabase Auth

Supabase dashboard:

1. Enable Email/password auth.
2. Enable Google OAuth.
3. Add local redirect URL:

```txt
http://localhost:3000/auth/callback
```

4. Add production redirect URL:

```txt
https://your-domain.com/auth/callback
```

5. Put the Supabase project values in `.env.local`.

QA:

1. Open the app.
2. Open the login modal.
3. Click Continue with Google.
4. Confirm the callback returns into the app.
5. Confirm Save to Account no longer opens the login modal after login.

### 3. Configure R2 Buckets

Cloudflare R2:

1. Create the temp bucket named by `R2_BUCKET_TEMP`.
2. Create the collection bucket named by `R2_BUCKET_COLLECTION`.
3. Create an R2 API token with object read/write/delete permission for both buckets.
4. Put `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, and `R2_SECRET_ACCESS_KEY` in env.

Recommended R2 CORS for direct browser uploads:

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

Why:

- Direct presigned upload is cheaper for server bandwidth.
- `/api/media/upload` exists as a fallback, but relying on it for all uploads makes the app server handle the file body.

### 4. Configure SMTP

Env values:

- `SMTP_HOST`
- `SMTP_PORT`
- `SMTP_USER`
- `SMTP_PASS`
- `SMTP_FROM`

QA:

1. Finish an image strip.
2. Send image email before creating QR.
3. Confirm the email includes the image as an attachment.
4. Confirm no `media_assets` row was created for that image-only email path.
5. Enable video.
6. Send video email.
7. Confirm the same email contains the picture attachment and a `/d/[token]` video link.
8. Confirm only the video was uploaded for that combined email path.

### 5. Configure Cleanup Cron

Files:

- `src/app/api/cleanup/expired/route.ts`
- `vercel.json`

Current schedule:

```json
{
  "path": "/api/cleanup/expired",
  "schedule": "0 * * * *"
}
```

Important:

- Hourly cleanup gives tighter R2 deletion.
- Vercel Hobby cron is more limited than Pro. If the hourly schedule does not run on your plan, switch to daily cleanup or use another scheduler to call the same route.
- Even if cleanup runs later, `/d/[token]` rejects expired links at request time.

Manual test:

```bash
curl -H "Authorization: Bearer YOUR_CRON_SECRET" http://localhost:3000/api/cleanup/expired
```

Expected:

- Unauthorized without the header.
- JSON cleanup counts with the header.

### 6. Live-Test QR

Flow:

1. Create a strip.
2. Click QR.
3. Confirm `/qr` opens only after the QR is visible.
4. Scan the QR.
5. Confirm the scanned URL is `/d/[token]`.
6. Confirm the browser redirects to a signed R2 download.
7. Edit the strip and create QR again.
8. Confirm the same session replaces the previous backend asset instead of creating multiple active assets.
9. Confirm Go Back returns to `/download` without the curtain/print animation.

### 7. Live-Test Video

Flow:

1. Enable video.
2. Capture a session.
3. Download directly.
4. Confirm direct download does not create a `media_assets` row.
5. Create QR.
6. Confirm one video asset is uploaded.
7. Scan QR and download.
8. Confirm output is MP4.
9. Edit or retake.
10. Create QR again.
11. Confirm the existing video asset row is replaced for that session.

Risk to verify:

- Browser MP4 `MediaRecorder` support varies by device.
- If a target mobile browser cannot render MP4 client-side, the fallback would be a server-side video composition worker. That is intentionally not implemented yet because it increases cost.

### 8. Add Monitoring Before Launch

Not implemented yet:

- Structured logs for upload failures.
- Structured logs for cleanup failures.
- Admin visibility for expired-but-not-deleted assets.
- Alerting when cleanup fails for more than one day.
- Basic counters for QR creations, uploads, emails sent, and email failures.

Recommended low-cost first version:

1. Keep route errors readable in Vercel logs.
2. Add a simple Supabase SQL view for expired active assets:

```sql
select id, media_type, bucket, object_key, expires_at
from media_assets
where expires_at is not null
  and expires_at <= now()
  and deleted_at is null;
```

3. Check that view during QA.

### 9. Optional Privacy Hardening

Implemented:

- Download tokens are hashed.
- Recipient emails are hashed.
- R2 object keys are private server-generated paths.
- Saved configs reject public/local URLs.
- New saved configs are encrypted at rest.

Not implemented yet:

- Encrypting `email_jobs` recipient email reversibly is not needed because the app never needs to read the real email after send.
- Encrypting all database columns is not needed for restore behavior and would make querying harder.
- Existing plaintext saved configs from earlier QA are not automatically backfilled.

Optional backfill later:

1. Add a one-off admin script.
2. Read each `saved_strips.final_strip_config`.
3. If it is not encrypted, encrypt it with `encryptJsonValue`.
4. Update the row.

## Final Backend QA Checklist

Run this before launch:

1. `npm run build` passes.
2. Supabase Google login works.
3. Email/password login works, if enabled.
4. Save to Account saves a strip when logged in.
5. Collection reload restores custom uploaded strip config and signed custom design URL.
6. Direct image download creates no backend asset.
7. Direct video download creates no backend asset.
8. Image-only email before QR creates no backend asset.
9. QR image creates one temp image asset.
10. QR video creates one temp video asset.
11. Video email creates one temp video asset and sends one email with the picture attached plus a video link.
12. Email limit blocks the third email for the same download session.
13. Expired `/d/[token]` links redirect to expired page.
14. Cleanup route rejects missing or wrong authorization.
15. Cleanup route deletes expired temp R2 objects with the correct secret.
16. Editing after QR/video upload replaces the session asset.
17. R2 temp bucket has no long-lived final image/video objects after cleanup.
18. R2 collection bucket keeps authenticated custom uploaded design strip files.

## Current Architecture Rule

Use backend storage only when the app needs a URL that survives outside the browser:

- QR: upload final output, create `/d/[token]`.
- Video email: attach the rendered picture directly, upload final video, email `/d/[token]` for the video in the same message.
- Image email without QR: no upload, attach directly.
- Direct download: no upload.
- Authenticated saved custom design: upload persistent custom design file and encrypted config.
