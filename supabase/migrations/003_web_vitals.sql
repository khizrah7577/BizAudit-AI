-- Optional: storage for real-visitor speed measurements (INP, LCP, CLS) sent by /vitals.js.
-- Run once in the Supabase SQL editor. Audits work without it and then show "Field data unavailable".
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
