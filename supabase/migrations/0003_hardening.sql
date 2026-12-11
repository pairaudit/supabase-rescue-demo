-- 0003: hardening. Forward-only fix for C1..C4 (C3 also touches the RPC). Grants stay explicit.

-- Helper schema: not listed in api.schemas, so it is not exposed through the Data API.
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;
grant usage on schema private to authenticated;

create function private.is_org_member(org uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.org_memberships m
    where m.org_id = org and m.user_id = (select auth.uid())
  );
$$;

create function private.is_org_admin(org uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.org_memberships m
    where m.org_id = org and m.user_id = (select auth.uid()) and m.role = 'admin'
  );
$$;

revoke all on function private.is_org_member(uuid) from public, anon;
revoke all on function private.is_org_admin(uuid) from public, anon;
grant execute on function private.is_org_member(uuid) to authenticated;
grant execute on function private.is_org_admin(uuid) to authenticated;

-- C1: anon loses all access; signed-in users read only their own org's invoices.
revoke select on public.invoices from anon;
drop policy invoices_select_all on public.invoices;
create policy invoices_select_member on public.invoices for select to authenticated
  using (private.is_org_member(org_id));

drop policy invoices_insert_member on public.invoices;
create policy invoices_insert_member on public.invoices for insert to authenticated
  with check (private.is_org_member(org_id));

-- C2: the updated row must still belong to an org the caller is a member of.
drop policy invoices_update_member on public.invoices;
create policy invoices_update_member on public.invoices for update to authenticated
  using (private.is_org_member(org_id))
  with check (private.is_org_member(org_id));

-- C4: admin is decided by org_memberships.role only; JWT user_metadata and profiles.role are ignored.
drop policy invoices_update_admin on public.invoices;
create policy invoices_update_admin on public.invoices for update to authenticated
  using (private.is_org_admin(org_id))
  with check (private.is_org_admin(org_id));

revoke update on public.profiles from authenticated;
grant update (full_name) on public.profiles to authenticated;

-- C3: membership check, empty search_path, no execute for anon/public.
create or replace function public.get_org_revenue(target_org_id uuid)
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not private.is_org_member(target_org_id) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  return (
    select coalesce(sum(i.amount_cents), 0)::bigint
    from public.invoices i
    where i.org_id = target_org_id
  );
end;
$$;
revoke execute on function public.get_org_revenue(uuid) from public, anon;
grant execute on function public.get_org_revenue(uuid) to authenticated, service_role;
