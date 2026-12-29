-- Upgrades a version 1 database. It only adds things; the old ai_recommendations table is kept but no longer used.
alter table public.audit_checks add column if not exists effort text check (effort in ('Quick','Moderate','Involved'));
create table if not exists public.audit_scores (
  audit_id uuid primary key references public.audits(id) on delete cascade,
  overall int, performance int, seo int, mobile int, accessibility int, security int,
  coverage int not null, created_at timestamptz not null default now()
);
alter table public.audit_scores enable row level security;
drop policy if exists own_scores on public.audit_scores;
create policy own_scores on public.audit_scores for select to authenticated
  using (exists (select 1 from public.audits a where a.id = audit_id and a.user_id = auth.uid()));
