-- 0001: schema for the "Client Invoice Portal". Grants to the API roles are stated explicitly
-- (Supabase default grants changed on 30 Oct 2026, so nothing here relies on them).

create table public.organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null
);

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text,
  role text not null default 'member'
);

create table public.org_memberships (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  org_id uuid not null references public.organizations (id) on delete cascade,
  role text not null default 'member' check (role in ('member', 'admin')),
  unique (user_id, org_id)
);

create table public.invoices (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations (id) on delete cascade,
  created_by uuid references auth.users (id),
  client_name text not null,
  amount_cents integer not null check (amount_cents >= 0),
  status text not null default 'draft' check (status in ('draft', 'sent', 'paid'))
);

create table public.webhook_events (
  id text primary key,
  received_at timestamptz not null default now()
);

alter table public.organizations enable row level security;
alter table public.profiles enable row level security;
alter table public.org_memberships enable row level security;
alter table public.invoices enable row level security;
alter table public.webhook_events enable row level security;

-- Start from nothing for the public-facing roles; later migrations grant what each state needs.
revoke all on all tables in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;
-- The secret key (service_role) needs explicit grants too.
grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;
