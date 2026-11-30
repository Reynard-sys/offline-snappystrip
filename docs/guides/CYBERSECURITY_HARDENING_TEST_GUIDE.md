# Cybersecurity Hardening Test Guide

This guide verifies the security changes for:

- signed, short-lived, asset-bound sessions;
- one/two-use download links;
- anonymous asset ownership;
- application and edge rate limiting;
- redirect/path validation;
- generic public errors, request IDs, safe validation details, and redacted logs;
- production dependency security.

Run destructive or high-volume tests only against a local or isolated staging
environment. Do not use real recipient email addresses.

## 1. Prerequisites

1. Install dependencies:

   ```powershell
   npm install
   ```

2. Configure the environment variables in `.env.local`.

   `NEXT_PUBLIC_APP_URL` must be the exact application origin, for example:

   ```dotenv
   NEXT_PUBLIC_APP_URL=http://localhost:3000
   ```

   The security tests also require valid Supabase, R2, email, and secret
   configuration.

3. Apply the database migration:

   ```text
   supabase/migrations/004_security_hardening.sql
   ```

   Apply it through the Supabase SQL editor or the project's normal migration
   deployment workflow.

4. For deployed edge testing, publish the provider rules described in
   `SECURITY_DEPLOYMENT.md`.

5. Start the application:

   ```powershell
   npm run dev
   ```

## 2. Automated Baseline Checks

Run these before manual testing:

```powershell
npx next typegen
npx tsc --noEmit --pretty false
npm run build
npm audit --omit=dev --audit-level=high
```

Expected results:

- route type generation succeeds;
- TypeScript reports no errors;
- the production build succeeds;
- the production dependency audit reports `found 0 vulnerabilities`.

The repository-wide `npm run lint` currently includes unrelated existing
errors. To lint only the security-related files, run:

```powershell
npx eslint `
  src/lib/backend/http.ts `
  src/lib/backend/tokens.ts `
  src/lib/backend/creator-session.ts `
  src/lib/backend/rate-limit.ts `
  src/lib/backend/edge-rate-limit.ts `
  src/lib/backend/download-link.ts `
  src/lib/backend/schemas.ts `
  src/stores/photobooth-session-store.tsx `
  src/components/download/desktop/page.tsx `
  src/components/download/mobile/page.tsx `
  src/components/download/tablet/page.tsx `
  src/app/auth/callback/route.ts `
  src/app/api/media/upload/route.ts `
  src/app/api/media/upload-url/route.ts `
  src/app/api/download-links/route.ts `
  src/app/api/email/send/route.ts `
  'src/app/d/[token]/file/route.ts'
```

Expected result: no errors or warnings.

## 3. Database Migration Verification

In the Supabase SQL editor, confirm the new columns exist:

```sql
select
  column_name
from information_schema.columns
where table_schema = 'public'
  and (
    (table_name = 'media_assets' and column_name = 'creator_session_hash')
    or
    (
      table_name = 'download_links'
      and column_name in (
        'signed_session_hash',
        'requester_ip_hash',
        'recipient_email_hash'
      )
    )
  )
order by column_name;
```

Expected result: four rows.

Confirm the functions exist:

```sql
select routine_name
from information_schema.routines
where routine_schema = 'public'
  and routine_name in (
    'consume_security_rate_limit',
    'consume_download_link'
  )
order by routine_name;
```

Expected result: two rows.

## 4. Upload and Anonymous Creator Binding

### 4.1 Create an anonymous asset

1. Open a private/incognito browser window.
2. Complete a normal photo-strip flow.
3. On the download screen, generate a QR code or send a test email so the
   final image is uploaded.
4. In browser developer tools, inspect the response from:

   ```text
   POST /api/media/upload-url
   ```

Expected results:

- status is `200`;
- the response includes `assetId`, `assetSessionToken`, `uploadUrl`, and
  `expiresAt`;
- the browser receives a `snapstrip_creator_session` cookie;
- the cookie is `HttpOnly`, `SameSite=Lax`, and `Secure` in production;
- `assetSessionToken` contains no reusable database or storage credentials.

In Supabase, inspect the asset:

```sql
select
  id,
  owner_id,
  creator_session_hash,
  media_type,
  expires_at
from media_assets
where id = '<ASSET_ID>';
```

Expected results:

- `owner_id` is `null`;
- `creator_session_hash` is populated;
- only a hash is stored, not the cookie or action token.

### 4.2 Test cross-session access rejection

1. Copy the anonymous `assetId`.
2. Open a different browser profile or a second incognito session. It must not
   share cookies with the first session.
3. In its developer console, run:

   ```javascript
   await fetch("/api/download-links", {
     method: "POST",
     headers: { "Content-Type": "application/json" },
     body: JSON.stringify({
       assetId: "<ASSET_ID>",
       purpose: "qr"
     })
   }).then(async (response) => ({
     status: response.status,
     body: await response.json()
   }))
   ```

Expected results:

- status is `404`;
- no download URL is returned;
- the public response does not reveal whether the asset exists.

Repeat the request in the original creator browser.

Expected result: status `200` with a signed download URL.

### 4.3 Test anonymous replacement rejection

In the second browser profile, attempt to replace the asset:

```javascript
await fetch("/api/media/upload-url", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({
    mediaType: "final_image",
    mimeType: "image/jpeg",
    sizeBytes: 1024,
    source: "render",
    replaceAssetId: "<ASSET_ID>"
  })
}).then(async (response) => ({
  status: response.status,
  body: await response.json()
}))
```

Expected result: status `403` or `404`, with no upload URL.

## 5. Signed Asset Session Tests

Capture a valid `assetSessionToken` returned by an upload.

### 5.1 Tampered token

Submit an email request after changing one character at the end of the token:

```javascript
await fetch("/api/email/send", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({
    assetId: "<ASSET_ID>",
    assetSessionToken: "<TAMPERED_TOKEN>",
    recipientEmail: "security-test@example.com",
    deviceTimeZone: "UTC",
    stripMode: "Standard 3"
  })
}).then(async (response) => ({
  status: response.status,
  body: await response.json()
}))
```

Expected result: status `401`.

### 5.2 Token bound to a different asset

Create two assets, A and B. Send an email request containing asset A's ID and
asset B's session token.

Expected result: status `401`.

### 5.3 Expired token

For a practical staging test, temporarily lower
`ASSET_SESSION_TTL_SECONDS` to 10 seconds, restart the server, create an asset,
wait at least 11 seconds, and submit the email request.

Expected result: status `401`.

Restore the TTL immediately after this test.

## 6. Email Rate Limits

Use a non-delivering test mailbox or SMTP sandbox.

1. Create one final-image asset.
2. Send it twice from the download screen using the same asset session.
3. Attempt a third send.

Expected results:

- the first two requests are accepted;
- the third request returns `429`;
- changing the old client-generated `downloadSessionId` is impossible because
  the API no longer accepts it as the security identity;
- rate-limit rows contain only hashes.

Inspect the email jobs:

```sql
select
  asset_id,
  download_session_id,
  recipient_email_hash,
  status,
  created_at
from email_jobs
where asset_id = '<ASSET_ID>'
order by created_at desc;
```

Expected results:

- `download_session_id` is a server-derived hash;
- `recipient_email_hash` is populated;
- plaintext recipient addresses and action tokens are not stored there.

Also verify:

- repeated requests from one IP eventually return `429`;
- repeated sends to one recipient eventually return `429`;
- creating a new client-side random string does not reset any limit;
- a token for another asset cannot reset the original asset's limit.

## 7. Download Token and Usage Tests

### 7.1 Inspect the created link

Generate a QR download link and query Supabase:

```sql
select
  asset_id,
  purpose,
  expires_at,
  used_count,
  max_uses,
  signed_session_hash,
  requester_ip_hash,
  recipient_email_hash
from download_links
where asset_id = '<ASSET_ID>'
order by created_at desc
limit 1;
```

Expected results:

- `max_uses` is `2` for QR/email links and `1` for direct links;
- `signed_session_hash` is populated;
- `requester_ip_hash` is populated;
- the raw signed token is not stored.

### 7.2 Verify atomic usage enforcement

1. Open the generated download page.
2. Click the file download twice.
3. Attempt a third file download.

Expected results:

- no more than two file requests succeed;
- the third request redirects to the expired page;
- `used_count` never exceeds `max_uses`.

For a concurrency test, copy the `/file` URL and run:

```powershell
$downloadFileUrl = "https://staging.example.com/d/<TOKEN>/file"
1..10 | ForEach-Object {
  Start-Job -ScriptBlock {
    param($url)
    curl.exe -s -o NUL -w "%{http_code}`n" $url
  } -ArgumentList $downloadFileUrl
} | Receive-Job -Wait -AutoRemoveJob
```

Then check:

```sql
select used_count, max_uses
from download_links
where asset_id = '<ASSET_ID>'
order by created_at desc
limit 1;
```

Expected result: `used_count` is never greater than `max_uses`, even when
requests arrive concurrently.

## 8. Application Rate-Limit Tests

Application rate limits are stored in Supabase and work across server
instances. Run these tests only in staging because they create rate-limit
events and may temporarily block the test session.

After generating traffic, inspect:

```sql
select
  dimension,
  count(*) as event_count,
  min(created_at) as first_event,
  max(created_at) as last_event
from security_rate_limit_events
where created_at >= now() - interval '1 hour'
group by dimension
order by dimension;
```

Expected dimensions include the applicable values from:

```text
ip
recipient
asset
creator_session
download_session
```

Expected results:

- values are stored as hashes;
- requests over a configured limit return `429`;
- the limit remains effective when requests reach different application
  instances.

## 9. Vercel or Cloudflare Edge Rate-Limit Tests

These checks must run against a deployed environment with the provider rule
published. Local development intentionally does not call Vercel Firewall.

Send 31 requests across both endpoints so the shared rule is tested:

```powershell
$baseUrl = "https://staging.example.com"

1..16 | ForEach-Object {
  curl.exe `
    -s `
    -o NUL `
    -w "/api/media/upload-url %{http_code}`n" `
    -X POST `
    -H "Content-Type: application/json" `
    --data "{}" `
    "$baseUrl/api/media/upload-url"
}

1..15 | ForEach-Object {
  curl.exe `
    -s `
    -o NUL `
    -w "/api/media/upload %{http_code}`n" `
    -X POST `
    -F "mediaType=final_image" `
    "$baseUrl/api/media/upload"
}
```

Expected results:

- requests under the edge threshold reach the application and normally return
  a validation `400`;
- a request over the threshold returns `429`;
- provider firewall logs show the `media-upload` rule or its Cloudflare
  equivalent;
- both upload paths contribute to the same IP quota;
- the blocked request does not execute the route's upload logic.

Run the same test from another source IP.

Expected result: the second IP has an independent edge quota.

## 10. Redirect and Origin Validation

With the local server running, use `curl.exe -I` and inspect the `Location`
header.

Valid same-origin path:

```powershell
curl.exe -I "http://localhost:3000/auth/callback?next=%2Fsave%3Ffrom%3Dtest"
```

Expected location:

```text
http://localhost:3000/save?from=test
```

Test each unsafe value:

```powershell
$unsafeValues = @(
  "https://evil.example/path",
  "//evil.example/path",
  "/safe\evil",
  "/%2f%2fevil.example",
  "/%5cevil",
  "/%0d%0aLocation:%20https://evil.example",
  "javascript:alert(1)",
  "https://user@localhost:3000/save"
)

foreach ($value in $unsafeValues) {
  $encoded = [System.Uri]::EscapeDataString($value)
  curl.exe -s -I "http://localhost:3000/auth/callback?next=$encoded" |
    Select-String -Pattern "^location:"
}
```

Expected result for every unsafe value:

```text
Location: http://localhost:3000/save
```

Also send a request with a spoofed `Host` or forwarded-host header.

Expected result: redirects still use the exact `NEXT_PUBLIC_APP_URL` origin.

## 11. Public Error and Logging Tests

### 11.1 Safe 4xx validation error

```powershell
curl.exe -i `
  -X POST `
  -H "Content-Type: application/json" `
  --data '{"assetId":"not-a-uuid","purpose":"qr"}' `
  "http://localhost:3000/api/download-links"
```

Expected results:

- status is `400`;
- response includes `error`, `requestId`, and safe schema `details`;
- the `X-Request-Id` header matches the body request ID;
- response includes `Cache-Control: no-store`;
- no stack, secret, database message, token, cookie, or storage URL appears.

### 11.2 Generic 5xx error

In an isolated local environment only:

1. Temporarily set an invalid Supabase service-role key or remove a required
   backend variable.
2. Restart the server.
3. call an affected API route.

Expected public response:

```json
{
  "error": "The request could not be completed.",
  "requestId": "<UUID>"
}
```

Expected server log:

- one JSON log event;
- matching `requestId`;
- internal error context;
- secrets, credentials, cookies, tokens, signed query parameters, and
  authorization values replaced with `[REDACTED]`.

Restore the environment variable immediately after the test.

### 11.3 Validation-detail boundary

Verify that:

- safe Zod schema failures include `details`;
- authentication, authorization, rate-limit, not-found, and server errors do
  not include internal `details`;
- database and R2 error messages never appear in public 5xx responses.

## 12. Cleanup

After staging tests:

1. Restore any temporarily changed TTL or environment value.
2. Delete test assets and email jobs through the normal cleanup process.
3. Allow temporary rate-limit windows to expire.
4. Remove test recipient data from the SMTP sandbox.
5. Confirm no raw token, cookie, IP address, or email address was written to
   Supabase or application logs.

Do not manually delete production security events while an active rate-limit
window is being enforced.

## 13. Acceptance Checklist

- [ ] Migration `004_security_hardening.sql` is applied.
- [ ] Anonymous assets contain `creator_session_hash`.
- [ ] A second browser cannot replace or share an anonymous asset by ID.
- [ ] Upload responses contain signed asset-session tokens.
- [ ] Tampered, expired, and cross-asset tokens are rejected.
- [ ] Email sends stop after the signed session/asset limit.
- [ ] Download links expire after their configured one/two uses.
- [ ] Concurrent file requests cannot exceed `max_uses`.
- [ ] Rate limits work by IP, recipient, asset, creator session, and signed session.
- [ ] Both upload endpoints are limited at the provider edge.
- [ ] Unsafe redirect paths always fall back to `/save`.
- [ ] 5xx responses are generic and include request IDs.
- [ ] Only safe schema errors expose validation details.
- [ ] Internal structured logs redact secrets.
- [ ] Focused ESLint, TypeScript, build, and production audit pass.
