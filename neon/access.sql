-- Access rules for the Neon database, ported from the Supabase project (anon -> anonymous).
-- Run once as the database owner, after Neon Auth and the Data API are enabled.
begin;

-- Old Supabase user ids stay in the rows; the new logins have new ids, so these links cannot be enforced.
do $$ declare c record; begin
  for c in select conrelid::regclass t, conname from pg_constraint
           where contype='f' and confrelid = to_regclass('supabase_auth_stub.users')
  loop execute format('alter table %s drop constraint %I', c.t, c.conname); end loop;
end $$;

create schema if not exists private;
grant usage on schema private to authenticated, anonymous;
grant usage on schema public to authenticated, anonymous;

create or replace function private.frankiflow_is_admin() returns boolean
language sql stable security definer set search_path to '' as $$
  select exists (select 1 from public.pricing_admin_users a
    where a.user_id = (select auth.uid())::uuid and a.active and a.role = 'admin');
$$;
create or replace function public.frankiflow_admin_access_check() returns boolean
language sql stable security definer set search_path to '' as $$ select private.frankiflow_is_admin(); $$;

-- Replaces the Supabase "pricing-admin" edge function.
create or replace function public.frankiflow_private_billing() returns json
language plpgsql stable security definer set search_path to '' as $$
begin
  if not private.frankiflow_is_admin() then raise exception 'Admin access required' using errcode = '42501'; end if;
  return (select row_to_json(b) from (select payment_terms, account_holder, bank_name, bic, iban, street_address, updated_at
    from public.private_billing_details where id = 1) b);
end $$;
create or replace function public.reserve_invoice_number() returns text
language plpgsql security definer set search_path to '' as $$
declare v text;
begin
  if not private.frankiflow_is_admin() then raise exception 'Admin access required' using errcode = '42501'; end if;
  update public.invoice_number_settings set next_number = next_number + 1, updated_at = now() where id = 1
    returning prefix || lpad((next_number - 1)::text, padding, '0') into v;
  if v is null then raise exception 'Invoice number settings missing'; end if;
  return v;
end $$;

create or replace function private.frankiflow_touch_updated_at() returns trigger
language plpgsql set search_path to '' as $$ begin new.updated_at = now(); return new; end $$;

do $$ declare t text; begin
  foreach t in array array['frankiflow_clients','frankiflow_employees','frankiflow_jobs','frankiflow_job_checklist_items',
    'frankiflow_service_proofs','pricing_config','private_billing_details'] loop
    execute format('create or replace trigger %I before update on public.%I for each row execute function private.frankiflow_touch_updated_at()', t || '_touch', t);
  end loop;
  foreach t in array array['admin_security','admin_sessions','frankiflow_checklists','frankiflow_clients','frankiflow_copy',
    'frankiflow_email_events','frankiflow_employees','frankiflow_gallery','frankiflow_job_checklist_items','frankiflow_jobs',
    'frankiflow_payments','frankiflow_quote_requests','frankiflow_service_proofs','frankiflow_site_settings',
    'frankiflow_testimonials','invoice_number_settings','pricing_admin_users','pricing_config','private_billing_details'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anonymous, authenticated', t);
  end loop;
  -- Signed-in admins.
  foreach t in array array['frankiflow_checklists','frankiflow_clients','frankiflow_copy','frankiflow_employees','frankiflow_gallery',
    'frankiflow_job_checklist_items','frankiflow_jobs','frankiflow_payments','frankiflow_quote_requests','frankiflow_service_proofs',
    'frankiflow_site_settings','frankiflow_testimonials','pricing_config'] loop
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('create policy %I on public.%I for all to authenticated using (private.frankiflow_is_admin()) with check (private.frankiflow_is_admin())', t || '_admin', t);
  end loop;
end $$;

grant select on public.frankiflow_email_events, public.pricing_admin_users to authenticated;
create policy frankiflow_email_events_admin_read on public.frankiflow_email_events for select to authenticated using (private.frankiflow_is_admin());
create policy frankiflow_admin_users_self_read on public.pricing_admin_users for select to authenticated using (user_id = (select auth.uid())::uuid and active);

-- Website visitors (signed in or not).
grant select on public.frankiflow_checklists, public.frankiflow_copy, public.frankiflow_gallery, public.frankiflow_site_settings,
  public.frankiflow_testimonials, public.pricing_config to anonymous, authenticated;
create policy frankiflow_public_checklists_read on public.frankiflow_checklists for select to anonymous, authenticated using (true);
create policy frankiflow_copy_public_read on public.frankiflow_copy for select to anonymous, authenticated using (true);
create policy frankiflow_public_site_settings_read on public.frankiflow_site_settings for select to anonymous, authenticated using (true);
create policy frankiflow_public_gallery_read on public.frankiflow_gallery for select to anonymous, authenticated using (active);
create policy frankiflow_public_testimonials_read on public.frankiflow_testimonials for select to anonymous, authenticated using (published);
create policy public_can_read_public_config on public.pricing_config for select to anonymous, authenticated using (is_public);
grant insert on public.frankiflow_quote_requests to anonymous;
create policy frankiflow_public_quote_insert on public.frankiflow_quote_requests for insert to anonymous, authenticated
  with check (status = 'new' and privacy_accepted);

revoke execute on function public.frankiflow_private_billing(), public.reserve_invoice_number() from public;
grant execute on function public.frankiflow_private_billing(), public.reserve_invoice_number() to authenticated;
grant execute on function public.frankiflow_admin_access_check() to anonymous, authenticated;
grant execute on function private.frankiflow_is_admin() to anonymous, authenticated;

notify pgrst, 'reload schema';
commit;
