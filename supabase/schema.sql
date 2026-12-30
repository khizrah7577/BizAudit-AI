-- New installation: run once in the Supabase SQL editor.
-- Already ran the version 1 schema? Run migrations/002_rule_engine.sql instead.
create table public.users (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  created_at timestamptz not null default now()
);
create table public.websites (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.users(id) on delete cascade,
  domain text not null,
  created_at timestamptz not null default now()
);
create table public.audits (
  id uuid primary key,
  website_id uuid not null references public.websites(id) on delete cascade,
  user_id uuid references public.users(id) on delete cascade,
  url text not null,
  status text not null check (status in ('queued','running','completed','failed')),
  error text,
  result jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table public.audit_checks (
  id bigint generated always as identity primary key,
  audit_id uuid not null references public.audits(id) on delete cascade,
  category text not null, key text not null, title text not null, description text not null,
  why_it_matters text not null, priority text not null check (priority in ('Critical','High','Medium','Low')),
  solution text not null,
  effort text check (effort in ('Quick','Moderate','Involved'))
);
create table public.performance_metrics (
  id bigint generated always as identity primary key,
  audit_id uuid not null references public.audits(id) on delete cascade,
  strategy text not null check (strategy in ('mobile','desktop')),
  score int, lcp_ms numeric, cls numeric, inp_ms numeric, fcp_ms numeric, tbt_ms numeric, error text
);
create table public.audit_scores (
  audit_id uuid primary key references public.audits(id) on delete cascade,
  overall int, performance int, seo int, mobile int, accessibility int, security int,
  coverage int not null, created_at timestamptz not null default now()
);
create table public.reports (
  id bigint generated always as identity primary key,
  audit_id uuid not null references public.audits(id) on delete cascade,
  format text not null default 'pdf', created_at timestamptz not null default now()
);
create index on public.audits (user_id, created_at desc);
create index on public.websites (domain);
create index on public.audit_checks (audit_id);
create index on public.performance_metrics (audit_id);
create index on public.reports (audit_id);

create function public.handle_new_user() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.users (id, email) values (new.id, new.email) on conflict do nothing;
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();
insert into public.users (id, email) select id, email from auth.users on conflict do nothing;

-- Row level security: signed-in users can only READ their own rows. Only the backend
-- (service-role key, which bypasses RLS) can write. Guests have no direct access.
alter table public.users enable row level security;
alter table public.websites enable row level security;
alter table public.audits enable row level security;
alter table public.audit_checks enable row level security;
alter table public.performance_metrics enable row level security;
alter table public.audit_scores enable row level security;
alter table public.reports enable row level security;

create policy own_user on public.users for select to authenticated using (id = auth.uid());
create policy own_sites on public.websites for select to authenticated using (user_id = auth.uid());
create policy own_audits on public.audits for select to authenticated using (user_id = auth.uid());
create policy own_checks on public.audit_checks for select to authenticated
  using (exists (select 1 from public.audits a where a.id = audit_id and a.user_id = auth.uid()));
create policy own_metrics on public.performance_metrics for select to authenticated
  using (exists (select 1 from public.audits a where a.id = audit_id and a.user_id = auth.uid()));
create policy own_scores on public.audit_scores for select to authenticated
  using (exists (select 1 from public.audits a where a.id = audit_id and a.user_id = auth.uid()));
create policy own_reports on public.reports for select to authenticated
  using (exists (select 1 from public.audits a where a.id = audit_id and a.user_id = auth.uid()));

-- Explicit API access, independent of the project's default. Guests (anon) get nothing, signed-in users
-- can only read (filtered by the policies above), and the backend's secret key can read and write.
revoke all on public.users, public.websites, public.audits, public.audit_checks,
  public.performance_metrics, public.audit_scores, public.reports from anon, authenticated;
grant usage on schema public to authenticated, service_role;
grant select on public.users, public.websites, public.audits, public.audit_checks,
  public.performance_metrics, public.audit_scores, public.reports to authenticated;
grant select, insert, update, delete on public.users, public.websites, public.audits, public.audit_checks,
  public.performance_metrics, public.audit_scores, public.reports to service_role;
revoke execute on function public.handle_new_user() from public, anon, authenticated;

-- Optional: storage for real-visitor speed measurements (INP, LCP, CLS) sent by /vitals.js.
create table if not exists public.web_vitals (
  id text primary key,
  page text not null,
  device text not null check (device in ('mobile','desktop')),
  metric text not null check (metric in ('INP','LCP','CLS')),
  value numeric not null check (value >= 0),
  created_at timestamptz not null default now()
);
create index if not exists web_vitals_lookup on public.web_vitals (page, device, metric, created_at desc);
create index if not exists web_vitals_age on public.web_vitals (created_at);

-- Only the backend's secret key may read or write.
alter table public.web_vitals enable row level security;
revoke all on public.web_vitals from anon, authenticated;
grant select, insert, update, delete on public.web_vitals to service_role;
