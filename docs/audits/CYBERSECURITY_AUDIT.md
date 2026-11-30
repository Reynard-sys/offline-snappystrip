# SnappyStrip Cybersecurity Audit

Audit date: July 27, 2026

## Executive Summary

SnappyStrip has several good security foundations: private R2 objects,
short-lived signed URLs, HMAC-hashed public download tokens, AES-GCM encryption
for saved strip configuration, Supabase user verification on account routes,
owner filters on collection operations, RLS on database tables, and server-only
service credentials.

The current production posture is not yet ready to be considered hardened.
The highest risks are:

1. Known high-severity vulnerabilities in the installed Next.js dependency
   chain.
2. An email endpoint that can be used as an unauthenticated relay because its
   limit key is fully chosen by the client.
3. Anonymous upload endpoints with no durable rate limit and a presigned path
   that does not enforce the declared upload size.
4. Multipart bodies are parsed before application size checks, creating a
   memory and availability risk.
5. User-controlled files are returned from the primary application origin
   using a client-declared MIME type without file-signature validation or
   `nosniff`.

These should be addressed before a high-traffic launch.

## Scope And Method

Reviewed:

- Next.js App Router pages and Route Handlers
- Supabase browser, server, and service-role usage
- Supabase SQL migrations and RLS policies
- R2 upload, download, replacement, and cleanup flows
- Public download tokens
- Email delivery and rate limiting
- OAuth callback handling
- Client-side login and password-reset controls
- Environment-variable handling
- Cloudflare scheduled cleanup Worker
- Dependency advisories through `npm audit --omit=dev`
- Next.js security header configuration

Not performed:

- Live penetration testing against production
- Supabase dashboard or production policy inspection
- Cloudflare, Vercel, Google, SMTP, or DNS account inspection
- Secret-value inspection or credential testing
- Malware scanning of uploaded samples
- Source-history secret scanning with a dedicated scanner

Findings are based on the repository state and package advisories available on
the audit date. Dashboard configuration can strengthen or weaken this posture.

## Risk Summary

| ID | Severity | Finding |
| --- | --- | --- |
| H-01 | High | Installed Next.js dependency chain has known vulnerabilities |
| H-02 | High | Email send limit is bypassable and enables unauthenticated relay abuse |
| H-03 | High | Anonymous upload creation is unthrottled and presigned size is not enforced |
| H-04 | High | Multipart uploads are buffered before application size validation |
| H-05 | High | Uploaded content is trusted by MIME and served from the app origin |
| M-01 | Medium | OAuth callback permits a backslash-based open redirect |
| M-02 | Medium | Anonymous media assets can be replaced without creator authorization |
| M-03 | Medium | Internal backend errors are returned to clients |
| M-04 | Medium | Baseline browser security headers and CSP are absent |
| M-05 | Medium | Authenticated mutations lack explicit Origin/CSRF validation |
| M-06 | Medium | Login and password-reset throttles are client-side only |
| M-07 | Medium | Rate-limit checks are non-atomic |
| M-08 | Medium | Encryption can reuse the download-token secret and has no key version |
| L-01 | Low | Generated development logs are tracked |
| L-02 | Low | Domain-dependent email links are hard-coded |
| L-03 | Low | No automated security regression suite is present |

## High-Severity Findings

### H-01: Known vulnerable Next.js dependency chain

Evidence:

```text
package.json
next: 16.2.9
```

`npm audit --omit=dev` reports three high-severity vulnerable packages:

- `next`
- Next's bundled `postcss`
- `sharp`/libvips

The audit recommends upgrading Next.js to `16.2.12`, which is a non-major
update. The Next.js advisories include authorization bypass and denial of
service in affected configurations. Sharp's advisory includes inherited
libvips memory-safety vulnerabilities, which matters because this application
processes images.

Impact:

- Framework authorization bypass in affected deployments
- Application denial of service
- Image-processing memory corruption or denial of service
- Exposure to additional fixed Next.js issues listed by the package audit

Remediation:

1. Upgrade `next` and `eslint-config-next` together to at least `16.2.12`.
2. Regenerate `package-lock.json`.
3. Run build, lint, upload, image-rendering, auth, and download regression tests.
4. Run `npm audit --omit=dev` in CI and fail releases on high/critical findings.
5. Re-run the audit immediately before deployment because advisories change.

References:

- [Next.js middleware/proxy bypass advisory](https://github.com/advisories/GHSA-6gpp-xcg3-4w24)
- [Next.js App Router DoS advisory](https://github.com/advisories/GHSA-m99w-x7hq-7vfj)
- [Sharp/libvips advisory](https://github.com/advisories/GHSA-f88m-g3jw-g9cj)
- [PostCSS path traversal advisory](https://github.com/advisories/GHSA-r28c-9q8g-f849)

### H-02: Unauthenticated email relay and bypassable send limit

Evidence:

```text
src/app/api/email/send/route.ts:79
src/app/api/email/send/route.ts:83
src/app/api/email/send/route.ts:227
src/app/api/email/send/route.ts:270
src/app/api/email/send/route.ts:373
src/lib/backend/schemas.ts
```

`POST /api/email/send` does not require authentication, proof of possession of
an asset, CAPTCHA, or an unforgeable session token. The only application limit
is two messages per `downloadSessionId`. That ID is supplied by the caller and
only needs to be 8-128 characters long. An attacker can generate a fresh ID for
every request.

The direct multipart path also lets an attacker supply an image and any valid
recipient email address, turning the endpoint into a practical SMTP relay for
branded attachments.

Impact:

- Spam and phishing sent with the SnappyStrip brand
- SMTP account suspension and domain reputation damage
- R2, database, serverless, and email-provider cost abuse
- Denial of service against legitimate email delivery quotas

Remediation:

1. Issue a server-generated, signed, short-lived download-session token.
2. Bind the token to the media asset and enforce one or two uses server-side.
3. Add rate limits by IP, recipient hash, asset ID, and signed session ID.
4. Add a CAPTCHA or proof-of-work challenge for anonymous email sends.
5. Apply recipient and global daily quotas at the database/provider level.
6. Use a transaction or database function for atomic quota check-and-insert.
7. Add abuse monitoring and alerts for spikes, failures, and recipient spread.

### H-03: Anonymous uploads are unthrottled and signed size is not enforced

Evidence:

```text
src/app/api/media/upload-url/route.ts:109
src/app/api/media/upload-url/route.ts:213
src/lib/backend/r2.ts:55
src/lib/backend/r2.ts:71
```

Anonymous callers can create final-image and video asset records and receive
presigned R2 `PUT` URLs without a durable rate limit. The API checks the
client-declared `sizeBytes`, but the generated `PutObjectCommand` signs only the
bucket, key, and content type. It does not constrain the actual uploaded byte
count.

An attacker can declare a small allowed size and upload a much larger body
directly to R2, subject only to R2/platform limits.

Impact:

- Unbounded R2 storage and operation costs
- Supabase row creation abuse
- Cleanup backlog and operational denial of service
- Upload of content that violates expected size guarantees

Remediation:

1. Require an unforgeable server-issued session for anonymous render/video
   uploads.
2. Add per-IP, per-session, per-asset, and global creation quotas.
3. Prefer a mechanism that enforces content length, or upload through a
   streaming server endpoint with a hard byte limit.
4. After direct upload, verify the R2 object's actual `ContentLength` and
   content signature before marking it usable.
5. Introduce an upload state such as `pending -> verified -> available`.
6. Delete unverified objects and rows after a short timeout.
7. Apply Cloudflare/Vercel edge rate limiting to both upload endpoints.

### H-04: Multipart bodies are buffered before size validation

Evidence:

```text
src/app/api/media/upload/route.ts:86
src/app/api/email/send/route.ts:227
```

Both routes call `request.formData()` before checking `File.size`. The runtime
must parse and generally buffer the multipart request before the application
can reject an oversized file. Application constants such as 8 MB or 50 MB do
not protect memory before parsing.

Impact:

- Serverless memory exhaustion
- CPU and bandwidth consumption
- Request concurrency exhaustion
- Increased cost from deliberately oversized requests

Remediation:

1. Enforce request body size at the CDN/hosting edge before Next.js.
2. Check `Content-Length` as an early rejection signal, while recognizing it is
   not sufficient by itself.
3. Replace `request.formData()` for large media with a streaming multipart
   parser that aborts after the allowed bytes.
4. Keep large videos on a verified direct-to-R2 flow.
5. Add request timeouts and concurrency/rate limits.

### H-05: Uploaded bytes are trusted and served from the primary origin

Evidence:

```text
src/app/api/media/upload/route.ts
src/app/api/media/upload-url/route.ts
src/app/api/collection/assets/[assetId]/route.ts:55
src/app/api/collection/assets/[assetId]/route.ts:59
```

The server trusts `File.type` or a caller-provided MIME type. It does not check
file magic bytes, decode the image, or re-encode it. Persistent custom designs
are later served from `/api/collection/assets/[assetId]` on the main
application origin using the stored MIME value. The response lacks
`X-Content-Type-Options: nosniff` and does not force download.

An attacker with an account can store non-image or polyglot bytes labelled as
an allowed image type. Browser behavior varies by context, but serving
untrusted bytes from the session-bearing origin creates an avoidable stored
content/XSS boundary.

Impact:

- Stored same-origin content attacks
- Malformed-image attacks against browser or server decoders
- Content policy bypass and unsafe downloads

Remediation:

1. Validate magic bytes independently of filename and MIME.
2. Decode and re-encode uploaded images with a patched image library.
3. Strip metadata unless explicitly required.
4. Reject files that fail decoding or exceed pixel/dimension limits.
5. Add `X-Content-Type-Options: nosniff`.
6. Prefer a dedicated cookieless media origin for user-controlled content.
7. Use `Content-Disposition: attachment` where inline rendering is unnecessary.

## Medium-Severity Findings

### M-01: Backslash-based open redirect in auth callback

Evidence:

```text
src/lib/backend/http.ts:35
src/app/auth/callback/route.ts:11
src/app/auth/callback/route.ts:37
```

`isSafeRelativePath` accepts any value beginning with `/` except `//`. A value
such as `/\evil.example` passes that check. The URL parser treats backslashes
as path separators for special schemes and resolves it to
`https://evil.example/`.

Impact:

- Post-login phishing redirect
- Abuse of a trusted SnappyStrip login URL
- Possible OAuth/login-flow confusion

Remediation:

1. Parse the path against the expected application origin.
2. Require the parsed URL's `origin` to exactly equal the application origin.
3. Reject backslashes, control characters, encoded separators, credentials,
   and non-HTTP(S) schemes.
4. Prefer an allowlist of expected internal destinations.
5. Add tests for `/\evil.example`, `//evil.example`, encoded variants, and
   normal paths.

### M-02: Anonymous asset replacement lacks creator authorization

Evidence:

```text
src/app/api/media/upload-url/route.ts:126
src/app/api/media/upload-url/route.ts:147
src/app/api/media/upload/route.ts:138
src/app/api/media/upload/route.ts:159
```

Ownership is checked only for `custom_design`. Anonymous `final_image` and
`video` assets have `owner_id = null`, and any caller with the asset UUID can
request replacement.

Impact:

- Integrity loss if an asset ID leaks through logs, client state, analytics, or
  another vulnerability
- Replacement of content behind existing download/email links

Remediation:

- Bind anonymous assets to a signed creator/session token.
- Require that token for replacement and link creation.
- Consider immutable object keys and create a new asset for replacement.

### M-03: Internal error details are exposed

Evidence:

```text
src/lib/backend/http.ts:3
```

Many API routes pass Supabase, R2, SMTP, encryption, and configuration error
messages into `jsonError(..., details)`. Production clients can receive table,
constraint, provider, or missing-environment details.

Impact:

- Information disclosure useful for targeted attacks
- Accidental exposure of operational data
- Unstable internal messages becoming part of the public API

Remediation:

- Return a request ID and a generic public message.
- Log structured internal details server-side with secret redaction.
- Include validation details only for safe 4xx schema errors.

### M-04: Missing security headers and Content Security Policy

Evidence:

```text
next.config.ts
```

No project-wide headers are configured. At minimum, evaluate:

- `Content-Security-Policy`
- `Strict-Transport-Security`
- `X-Content-Type-Options: nosniff`
- `Referrer-Policy`
- `Permissions-Policy`
- Frame protection through CSP `frame-ancestors`

Impact:

- Larger blast radius for future XSS
- Clickjacking exposure
- MIME-sniffing risk
- Excessive browser capability and referrer exposure

Remediation:

1. Start with CSP in `Report-Only`.
2. Inventory required sources for Supabase, Google OAuth, Google Fonts, R2,
   blob media, inline styles, and the existing inline script.
3. Move toward nonce- or hash-based scripts instead of `unsafe-inline`.
4. Deploy the remaining headers globally through `next.config.ts`.
5. Set camera permissions narrowly while preserving `/photobooth`.

Reference:

- [Next.js headers configuration](https://nextjs.org/docs/app/api-reference/config/next-config-js/headers)
- [Next.js CSP guide](https://nextjs.org/docs/app/guides/content-security-policy)

### M-05: No explicit Origin/CSRF validation on authenticated mutations

Affected operations include:

```text
POST /api/auth/sign-out
POST /api/collection/save
PATCH/PUT/DELETE /api/collection/[id]
POST /api/media/upload
POST /api/media/upload-url
```

Supabase's cookie defaults and SameSite behavior provide some protection, but
the application does not explicitly reject unexpected `Origin` or `Sec-Fetch-
Site` values.

Remediation:

- Validate `Origin` against the configured application origin for
  cookie-authenticated state changes.
- Add a CSRF token where cross-site flows are required.
- Keep cookies `Secure`, `HttpOnly` where applicable, and appropriately
  `SameSite`.
- Test sibling-subdomain threats if untrusted subdomains exist.

### M-06: Login and password-reset controls are client-side only

Evidence:

```text
src/lib/login-attempt-limit.ts
src/lib/password-reset-cooldown.ts
src/components/ui/not-logged-in-modal.tsx
```

The limits are stored in `localStorage` and can be cleared or bypassed by
calling Supabase directly. They improve UX but are not security controls.

Remediation:

- Configure and verify Supabase Auth rate limits.
- Enable CAPTCHA for sign-up, sign-in, and password reset where supported.
- Avoid account-enumerating error differences.
- Monitor failed logins and reset abuse.

### M-07: Quota checks are non-atomic

Evidence:

```text
src/app/api/email/send/route.ts:79
src/app/api/download-links/route.ts:85
src/app/api/collection/save/route.ts:72
```

The application counts existing rows and inserts later. Concurrent requests
can pass the same check and exceed email, link, or collection limits.

Remediation:

- Enforce quotas in a database transaction or security-definer function.
- Add constraints where the data model permits.
- Use a durable rate-limit service for time-window counters.

### M-08: Cryptographic key reuse fallback and no rotation version

Evidence:

```text
src/lib/backend/encryption.ts:18
```

Saved-strip encryption falls back to `DOWNLOAD_TOKEN_SECRET` if
`STRIP_CONFIG_ENCRYPTION_SECRET` is absent. Reusing one secret for encryption
and HMAC violates key separation. Encrypted envelopes also have a format
version but no key ID, making rotation difficult.

Remediation:

- Require a dedicated encryption secret in production.
- Add a key identifier to the envelope.
- Support decrypt-with-old/encrypt-with-current during rotation.
- Store secrets in the hosting secret manager and document rotation/recovery.

## Low-Severity Findings

### L-01: Generated development logs are tracked

Evidence:

```text
.next-dev.log
.next-dev.err.log
```

These files are tracked by Git and contain local server/network information.
They should be generated artifacts.

Remediation:

- Remove them from version control.
- Add `.next-dev*.log` to `.gitignore`.
- Review their Git history before publishing the repository.

### L-02: Domain-dependent email links are hard-coded

Evidence:

```text
src/lib/backend/email.ts:12
src/lib/backend/email.ts:193
```

Email links and fonts point to the old Vercel hostname instead of using the
validated `homeUrl`. This is mainly operational, but stale trusted links are
useful for phishing after a domain migration or old-domain takeover.

Remediation:

- Build email URLs from one validated production origin.
- Keep ownership of the old hostname or redirect it indefinitely.

### L-03: No automated security regression suite

No focused tests were found for:

- Auth callback redirect validation
- Ownership and anonymous session binding
- Upload size and content-signature enforcement
- Email and download rate-limit races
- CSRF/Origin handling
- Security headers

Add unit and integration tests for these boundaries and run dependency audit,
secret scanning, and static analysis in CI.

## Verified Positive Controls

- `.env.local` is ignored and is not currently tracked.
- No real secret assignment was found in tracked non-document source files.
- Service-role, R2, SMTP, token, encryption, and cron secrets are not prefixed
  with `NEXT_PUBLIC_`.
- Account collection routes call Supabase `getUser()` and filter by `owner_id`.
- `saved_strips` has owner-based RLS policies.
- Other backend tables have RLS enabled with no public client policies.
- Public download tokens use 32 random bytes and are stored as HMAC hashes.
- Download links and temporary media have expirations and cleanup handling.
- R2 uses private API access and short-lived presigned URLs.
- Saved strip configuration uses authenticated AES-256-GCM encryption.
- Custom design source assets are excluded from public download links.
- User-provided strings inserted into email HTML are escaped.
- The cleanup endpoint requires a bearer secret.
- Saved strip configs reject embedded local, signed, and public URLs.

## Remediation Roadmap

### Within 24 hours

1. Upgrade Next.js to at least `16.2.12` and rerun `npm audit`.
2. Disable or edge-restrict anonymous email sending until durable limits exist.
3. Add edge rate limits to email, upload, and download-link endpoints.
4. Fix the auth callback open redirect.
5. Add `nosniff` to all responses, especially uploaded content.

### Within 7 days

1. Introduce signed anonymous session/asset capabilities.
2. Verify actual R2 object size and media signature before use.
3. Stream multipart bodies or enforce hard edge body limits.
4. Add atomic quota enforcement.
5. Stop returning internal error details.
6. Deploy HSTS, referrer, permissions, and frame protections.
7. Begin CSP Report-Only monitoring.

### Within 30 days

1. Re-encode all accepted images and enforce pixel limits.
2. Serve user content from a cookieless media origin.
3. Add CAPTCHA and verify Supabase Auth rate-limit settings.
4. Add cryptographic key versioning and a tested rotation procedure.
5. Add CI dependency audit, secret scanning, SAST, and security integration
   tests.
6. Conduct an authenticated dynamic penetration test against staging.

## Acceptance Criteria

The project should not be considered remediated until:

- `npm audit --omit=dev` has no high or critical findings accepted without a
  documented exception.
- Anonymous email and upload operations have durable, server-controlled
  quotas.
- Uploaded object size and file type are verified after upload.
- Oversized multipart requests are rejected before full buffering.
- Auth redirects are restricted to an exact same-origin allowlist.
- User-controlled files cannot execute on the session-bearing app origin.
- Security headers are verified on pages, APIs, auth callbacks, and downloads.
- Race tests demonstrate quotas hold under concurrent requests.
- Production Supabase, R2, Vercel, Cloudflare, SMTP, and Google settings have
  been reviewed separately from source code.
