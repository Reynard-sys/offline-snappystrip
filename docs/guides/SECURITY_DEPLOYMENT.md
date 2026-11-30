# Security deployment requirements

Apply `supabase/migrations/004_security_hardening.sql` before deploying the
application changes. The migration adds anonymous creator bindings, download
session metadata, atomic one/two-use link consumption, and distributed
rate-limit counters.

## Upload edge rate limit

The application calls the Vercel Firewall rate-limit ID `media-upload` from
both `/api/media/upload` and `/api/media/upload-url`. In the Vercel project
Firewall, publish an `@vercel/firewall` rule with that ID, keyed by IP, using a
fixed window of 30 requests per minute.

If Cloudflare proxies the application domain, publish an HTTP rate-limiting
rule in the `http_ratelimit` phase with:

```text
Expression:
(http.request.method eq "POST" and
 http.request.uri.path in {"/api/media/upload" "/api/media/upload-url"})

Characteristics:
cf.colo.id, ip.src

Threshold:
30 requests per 60 seconds

Action:
block for 60 seconds with status 429
```

The Supabase-backed application limiter remains active behind either provider,
so edge configuration is defense in depth rather than the only enforcement.
