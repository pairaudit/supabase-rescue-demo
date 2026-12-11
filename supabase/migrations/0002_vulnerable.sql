-- 0002: INTENTIONALLY VULNERABLE (C1..C4). Local demo only.

-- Helpers visible to signed-in users.
grant select on public.organizations to authenticated;
create policy org_select_members on public.organizations for select to authenticated
  using (exists (select 1 from public.org_memberships m where m.org_id = organizations.id and m.user_id = auth.uid()));

grant select on public.org_memberships to authenticated;
create policy memberships_select_own on public.org_memberships for select to authenticated
  using (user_id = auth.uid());

-- C4 (part): profiles.role is updatable by its owner (table-level UPDATE, no column restriction).
grant select, update on public.profiles to authenticated;
create policy profiles_select_own on public.profiles for select to authenticated using (id = auth.uid());
create policy profiles_update_own on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

-- C1: anon and every signed-in user can read every tenant's invoices.
grant select on public.invoices to anon, authenticated;
create policy invoices_select_all on public.invoices for select to anon, authenticated using (true);

grant insert, update on public.invoices to authenticated;
create policy invoices_insert_member on public.invoices for insert to authenticated
  with check (exists (select 1 from public.org_memberships m where m.org_id = invoices.org_id and m.user_id = auth.uid()));

-- C2: members may update their org's invoices, but the new row is not checked.
-- NOTE: in Postgres an omitted WITH CHECK defaults to USING, which would block the move,
-- so the flaw is seeded as an explicit permissive WITH CHECK (true) (the real-world equivalent
-- is another permissive policy that ORs in).
create policy invoices_update_member on public.invoices for update to authenticated
  using (exists (select 1 from public.org_memberships m where m.org_id = invoices.org_id and m.user_id = auth.uid()))
  with check (true);

-- C4: "admin" is read from user-editable JWT metadata and from profiles.role (self-updatable).
create policy invoices_update_admin on public.invoices for update to authenticated
  using (
    (auth.jwt() -> 'user_metadata' ->> 'role') = 'admin'
    or exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin')
  )
  with check (true);

-- C3: SECURITY DEFINER, no membership check, no search_path, executable by anon.
create function public.get_org_revenue(target_org_id uuid)
returns bigint
language sql
security definer
as $$
  select coalesce(sum(amount_cents), 0)::bigint from public.invoices where org_id = target_org_id;
$$;
grant execute on function public.get_org_revenue(uuid) to anon, authenticated, service_role;
