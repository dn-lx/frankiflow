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

1. Netlify environment variables, one value per site: `DATABASE_URL` and `RESEND_API_KEY`. `DATABASE_URL` is the owner
   connection string of the Neon branch `develop` for the `develop` site and of the Neon branch `main` for the live site.
   The build stops if it belongs to another branch than `NEXT_PUBLIC_NEON_DATA_API_URL`. Until January 2027 the live site
   used the `develop` value, so live enquiries were saved but no email was sent.
2. Create the admin user in Neon Console > Auth (branch `develop`), then run `neon/link-admin.sql -v email=...`.

## Page statistics

The admin panel "Statistik" works without any setup: `/api/analytics` adds every visit to a daily summary in Netlify Blobs (store `frankiflow-visits`, see `netlify/lib/visits.mjs`), separately for the live site and the develop site. Nothing is stored in Neon.

To also send page views and events to PostHog, set `POSTHOG_PROJECT_KEY` in Netlify (and `POSTHOG_HOST` if the PostHog project is not in the EU).
