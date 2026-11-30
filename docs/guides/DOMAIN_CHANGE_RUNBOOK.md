# SnappyStrip Domain Change Runbook

Last reviewed: July 27, 2026

This runbook covers changing the public SnappyStrip URL from an old origin such
as `https://old.example.com` to a new origin such as
`https://snappystrip.example.com`.

Use an origin with the scheme and hostname, but no trailing slash:

```text
OLD_ORIGIN=https://old.example.com
NEW_ORIGIN=https://snappystrip.example.com
```

Decide first whether the canonical URL uses the apex domain or `www`. Treat
those as different origins. Redirect the non-canonical hostname to the
canonical one and include both origins temporarily in external allowlists
during the migration.

## Quick Change Matrix

| System | Required change | Project-specific value |
| --- | --- | --- |
| Hosting/Vercel | Add the new domain and DNS records | `NEW_ORIGIN` |
| Production environment | Update `NEXT_PUBLIC_APP_URL` and redeploy | `NEW_ORIGIN` |
| Application email code | Replace the hard-coded Vercel URL | `src/lib/backend/email.ts` |
| Supabase Auth | Update Site URL | `NEW_ORIGIN` |
| Supabase Auth | Add redirect URL | `NEW_ORIGIN/auth/callback` |
| Cloudflare R2 | Add the exact new browser origin to CORS | `NEW_ORIGIN` |
| Cloudflare Worker | Update cleanup endpoint and redeploy | `NEW_ORIGIN/api/cleanup/expired` |
| Google OAuth | Usually keep the Supabase callback URI | Supabase provider callback URL |
| Google OAuth | Add new JS origin only if one is configured | `NEW_ORIGIN` |
| Google consent screen | Add/verify the new apex domain when applicable | `example.com` |

## 1. Changes In This Repository

### Production application URL

`src/lib/backend/http.ts` uses `NEXT_PUBLIC_APP_URL` to build QR, email, and
public download links.

Update the variable in the hosting provider's Production environment:

```env
NEXT_PUBLIC_APP_URL=https://snappystrip.example.com
```

Also update the local value only when local testing should use the new public
domain:

```text
.env.local
```

Keep `.env.example` generic or replace its example if the repository should
document the real production URL:

```text
.env.example
```

`NEXT_PUBLIC_` variables are embedded during the Next.js build. Redeploy after
changing the value. Changing only the runtime variable without rebuilding can
leave client-side code on the old value.

### Hard-coded email URLs

The email implementation currently bypasses `NEXT_PUBLIC_APP_URL` in two
places:

```text
src/lib/backend/email.ts
```

Change:

- `SNAP_AGAIN_URL`
- The `@font-face` URL for `/fonts/HappySchool.ttf`

The current hard-coded host is `https://snappystrip-mu.vercel.app/`.

Recommended permanent fix: remove the hard-coded constant and use the
`homeUrl` already passed into the email functions. Build the font URL from that
same validated base URL. Until that refactor is made, every domain migration
must update this file manually.

### Cloudflare cleanup Worker target

Update:

```text
cloudflare-cleanup-cron/wrangler.toml
```

Set:

```toml
[vars]
CLEANUP_URL = "https://snappystrip.example.com/api/cleanup/expired"
```

Deploy from the Worker directory:

```powershell
cd cloudflare-cleanup-cron
npx wrangler deploy
```

Do not put `CRON_SECRET` in `wrangler.toml`. Keep it as a Worker secret:

```powershell
npx wrangler secret put CRON_SECRET
```

The Worker secret and the application's `CRON_SECRET` must be identical. A
domain change does not require rotating it, although rotation is reasonable
during a planned security maintenance window.

### Documentation references

These files contain the old Vercel URL or domain examples. They do not control
production behavior, but updating them prevents future confusion:

```text
CLOUDFLARE_CLEANUP_CRON_TUTORIAL.md
BACKEND_QA_SECURITY_CHECKLIST.md
BACKEND_IMPLEMENTATION_PLAN.md
```

### Values that normally do not change

Do not change these merely because the public app domain changed:

- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
- `SUPABASE_SERVICE_ROLE_KEY`
- `R2_ACCOUNT_ID`
- `R2_ACCESS_KEY_ID`
- `R2_SECRET_ACCESS_KEY`
- `R2_BUCKET_TEMP`
- `R2_BUCKET_COLLECTION`
- Download, encryption, email-hash, SMTP, and cron secrets

`R2_PUBLIC_BASE_URL` exists in `.env.local` but is not referenced by the
current source code. It has no effect on the current application. Update it
only if future code starts using it or an R2 public/custom domain is changed.

## 2. Hosting And DNS

The current deployment appears to use Vercel.

1. Add the new hostname under the Vercel project's Domains settings.
2. Create the DNS records Vercel supplies.
3. Wait for domain verification and TLS certificate issuance.
4. Set `NEXT_PUBLIC_APP_URL=NEW_ORIGIN` for Production.
5. Redeploy the Production deployment.
6. Keep the old domain attached and redirect it to the new canonical domain.
7. Do not remove the old domain until authentication links, QR links, emails,
   and scheduled cleanup have been verified.

If Cloudflare manages DNS, add the records Vercel requests. Follow Vercel's
current proxying recommendation for the specific record. Avoid inventing a
CNAME target.

Official references:

- [Vercel environment variables](https://vercel.com/docs/environment-variables)
- [Vercel deployment environments](https://vercel.com/docs/deployments/environments)

## 3. Supabase

Open the Supabase project used by `NEXT_PUBLIC_SUPABASE_URL`.

### Auth URL Configuration

Go to Authentication, then URL Configuration.

Set:

```text
Site URL: https://snappystrip.example.com
```

Add:

```text
https://snappystrip.example.com/auth/callback
```

Keep these temporarily during rollout:

```text
https://old.example.com/auth/callback
http://localhost:3000/auth/callback
```

Use exact production redirect URLs instead of a broad wildcard. Preview
deployment wildcards should be separate and as narrow as possible.

The project generates redirects from:

```text
src/components/ui/not-logged-in-modal.tsx
```

It uses `window.location.origin + "/auth/callback"`, so the new browser origin
must be present in Supabase's Redirect URLs list.

Password-reset emails also route through `/auth/callback?type=recovery`, then
the app redirects to `/reset-password?recovery=1` after Supabase exchanges the
auth code. You should not need a separate `/reset-password` redirect allowlist
entry unless this flow changes.

### Email templates

Review confirmation and password-reset templates. Templates that use
`{{ .SiteURL }}` will follow the Site URL. Templates that use
`{{ .RedirectTo }}` will follow the application's `redirectTo` value.

Search custom templates for the old hostname and replace it. Test both:

- New-account email confirmation
- Password-reset email

Official reference:

- [Supabase redirect URL configuration](https://supabase.com/docs/guides/auth/redirect-urls)

## 4. Cloudflare R2

The app creates presigned R2 upload URLs from the browser. Presigned URLs still
need a matching R2 CORS policy.

Apply the policy to every bucket that receives browser requests:

- The bucket named by `R2_BUCKET_TEMP`
- The bucket named by `R2_BUCKET_COLLECTION`

In Cloudflare Dashboard, go to R2 Object Storage, select the bucket, open
Settings, then edit the CORS policy.

Example:

```json
[
  {
    "AllowedOrigins": [
      "https://snappystrip.example.com"
    ],
    "AllowedMethods": [
      "GET",
      "HEAD",
      "PUT"
    ],
    "AllowedHeaders": [
      "Content-Type"
    ],
    "ExposeHeaders": [
      "ETag"
    ],
    "MaxAgeSeconds": 3600
  }
]
```

Important:

- Origins must match exactly.
- Do not include a trailing slash.
- Do not use `*` with private browser uploads.
- Add `https://www.example.com` separately if it can serve the app.
- Keep localhost only in development-oriented policies.
- Remove the old production origin after the migration window.

If an R2 custom domain is also changing, reconnect it under the bucket's
Custom Domains settings. The current application uses private R2 API endpoints
and presigned URLs, so changing the app domain alone does not require an R2
custom domain.

Official references:

- [Cloudflare R2 CORS](https://developers.cloudflare.com/r2/buckets/cors/)
- [Cloudflare R2 custom domains](https://developers.cloudflare.com/r2/buckets/public-buckets/)

## 5. Google Cloud Console

SnappyStrip delegates Google login to Supabase. There are two redirect layers:

```text
Google -> Supabase Auth callback -> SnappyStrip /auth/callback
```

### OAuth client redirect URI

In Google Cloud Console, open Google Auth Platform, then Clients, then the Web
client used by Supabase.

The Authorized redirect URI should normally remain the Supabase callback:

```text
https://<supabase-project-ref>.supabase.co/auth/v1/callback
```

Copy the exact callback shown on Supabase's Google provider page. Do not replace
this with the SnappyStrip `/auth/callback` URL. The public app domain change
usually does not alter Google's redirect URI.

Change Google's redirect URI only if the Supabase project or Supabase custom
auth domain also changes.

### Authorized JavaScript origins

Supabase's server-mediated flow may not require a SnappyStrip JavaScript
origin. If the OAuth client already lists app origins, add:

```text
https://snappystrip.example.com
```

Keep the old origin during the migration, then remove it after verification.
Never include a path in an authorized JavaScript origin.

### Consent screen and authorized domains

If the new app uses a different apex domain, review Google Auth Platform:

- Branding home page
- Privacy policy URL
- Terms of service URL
- Authorized domains

Add and verify the new apex domain when Google requires it. Update published
links that still point to the old domain.

Official references:

- [Supabase Google login setup](https://supabase.com/docs/guides/auth/social-login/auth-google)
- [Google OAuth web-server configuration](https://developers.google.com/identity/protocols/oauth2/web-server)

## 6. Safe Migration Order

1. Add the new domain to hosting and finish DNS/TLS validation.
2. Add the new Supabase redirect URL without removing the old one.
3. Add the new origin to both R2 CORS policies.
4. Update Google origins/branding only where applicable.
5. Update `NEXT_PUBLIC_APP_URL`, email hard-coded URLs, and Worker
   `CLEANUP_URL`.
6. Redeploy the Next.js application.
7. Redeploy the Cloudflare Worker.
8. Test the new domain.
9. Redirect the old domain to the new domain.
10. After a stable migration window, remove obsolete redirect and CORS entries.

## 7. Verification Checklist

- [ ] New domain has a valid TLS certificate.
- [ ] The non-canonical hostname redirects to the canonical hostname.
- [ ] `NEXT_PUBLIC_APP_URL` is the exact HTTPS origin.
- [ ] A production redeploy happened after the environment change.
- [ ] Google login returns to `NEW_ORIGIN/auth/callback`.
- [ ] Email/password registration confirmation works.
- [ ] Password reset returns to the new domain.
- [ ] Temporary image and video uploads work.
- [ ] Custom design uploads work for a logged-in user.
- [ ] QR links begin with the new domain.
- [ ] Email download links begin with the new domain.
- [ ] "Snap Another Strip" in emails opens the new domain.
- [ ] The email font URL no longer references the old host.
- [ ] The Cloudflare cleanup Worker calls the new domain successfully.
- [ ] The Vercel cron still receives an authorized response.
- [ ] The old origin is removed from R2 and Supabase only after verification.

## 8. Rollback

Keep the old domain, old Supabase redirect URL, and old R2 CORS origin active
until the new deployment is proven. If rollback is required:

1. Restore `NEXT_PUBLIC_APP_URL=OLD_ORIGIN`.
2. Restore the email URL constant and font host.
3. Redeploy the app.
4. Restore the Worker `CLEANUP_URL` and redeploy it.
5. Point the canonical redirect back to the old domain.

Do not rotate or replace Supabase, R2, SMTP, or cryptographic secrets as part
of a simple URL rollback.
