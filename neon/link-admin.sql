-- Makes an existing Neon Auth user a FrankiFlow admin: psql ... -v email=you@example.com -f neon/link-admin.sql
insert into public.pricing_admin_users (user_id, email, role, active)
select id::uuid, email, 'admin', true from neon_auth."user" where lower(email) = lower(:'email')
on conflict (user_id) do update set email = excluded.email, role = 'admin', active = true, updated_at = now();
