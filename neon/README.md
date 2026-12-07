# Neon database (branch `db-migration`)

Neon project `frankiflow`, database branch `db-migration` (a copy; the Neon `main` branch and Supabase are untouched).

| Was (Supabase) | Now |
| --- | --- |
| Database + access rules | Neon Data API, `neon/access.sql` |
| Auth | Neon Auth via `netlify/functions/neon-auth.mjs` |
| Storage `frankiflow-media` (was empty) | Netlify Blobs via `netlify/functions/media.mjs`, 4 MB per image |
| `pricing-admin` function | database functions `frankiflow_private_billing`, `reserve_invoice_number` |
| `frankiflow-email` function | `netlify/functions/frankiflow-email.mjs` |
| Realtime | reload when the tab becomes visible again |
| `frankiflow-analytics` function | **still on Supabase** |

## To finish before testing everything

1. Netlify environment variables, for the `db-migration` branch only: `DATABASE_URL` (owner connection string of the
   Neon `db-migration` branch) and `RESEND_API_KEY`. Without them enquiries are saved but no email is sent.
2. Create the admin user in Neon Console > Auth (branch `db-migration`), then run `neon/link-admin.sql -v email=...`.

## Before this reaches production

Point `public/assets/config.js` and `netlify/lib/neon.mjs` at the Neon `main` branch, run `access.sql` there and refresh the data.
