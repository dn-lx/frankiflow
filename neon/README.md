# Neon database (branch `develop`)

Neon project `frankiflow`. The `develop` site uses the database branch `develop`, the live site uses `main`.

| Was (Supabase) | Now |
| --- | --- |
| Database + access rules | Neon Data API, `neon/access.sql` |
| Auth | Neon Auth via `netlify/functions/neon-auth.mjs` |
| Storage `frankiflow-media` (was empty) | Netlify Blobs via `netlify/functions/media.mjs`, 4 MB per image |
| `pricing-admin` function | database functions `frankiflow_private_billing`, `reserve_invoice_number` |
| `frankiflow-email` function | `netlify/functions/frankiflow-email.mjs` |
| Realtime | reload when the tab becomes visible again |
| `frankiflow-analytics` function | `netlify/functions/analytics.mjs` at `/api/analytics` |

## To finish before testing everything

1. Netlify environment variables, for the `develop` branch only: `DATABASE_URL` (owner connection string of the
   Neon `develop` branch) and `RESEND_API_KEY`. Without them enquiries are saved but no email is sent.
2. Create the admin user in Neon Console > Auth (branch `develop`), then run `neon/link-admin.sql -v email=...`.

## Page statistics

The admin panel "Statistik" works without any setup: `/api/analytics` adds every visit to a daily summary in Netlify Blobs (store `frankiflow-visits`, see `netlify/lib/visits.mjs`), separately for the live site and the develop site. Nothing is stored in Neon.

To also send page views and events to PostHog, set `POSTHOG_PROJECT_KEY` in Netlify (and `POSTHOG_HOST` if the PostHog project is not in the EU).
