-- Pigeon of Generosity: check-ins table.
-- Run once in the Supabase SQL editor. Columns match the POST /api/checkin body exactly.

create table if not exists public.pigeon_checkins (
  id            uuid primary key default gen_random_uuid(),
  quest_id      text,
  team_name     text not null check (char_length(team_name) between 1 and 40),
  mode          text not null check (mode in ('solo', 'group')),
  org_ein       text not null check (org_ein in ('86-2548475', '11-3071518', '51-0189327')),
  org_name      text not null,
  quest_title   text,
  lane          text not null default 'Giving time' check (lane in ('Giving time', 'Finding a cause')),
  hours         numeric(5,2) not null check (hours >= 0.25 and hours <= 12),
  is_rehearsal  boolean not null default false,
  created_at    timestamptz not null default now()
);

create index if not exists pigeon_checkins_created_at_idx on public.pigeon_checkins (created_at desc);

-- Lock it down: only the server (service role) reads and writes.
alter table public.pigeon_checkins enable row level security;
revoke all on public.pigeon_checkins from anon, authenticated;
grant select, insert, delete on public.pigeon_checkins to service_role;

-- Handy view for eyeballing totals in the dashboard during the demo.
create or replace view public.pigeon_stats as
select
  count(*)                       as total_checkins,
  coalesce(sum(hours), 0)        as total_hours,
  max(created_at)                as last_checkin_at
from public.pigeon_checkins
where not is_rehearsal;
revoke all on public.pigeon_stats from anon, authenticated;
grant select on public.pigeon_stats to service_role;

-- ---------- Smoke test (run right after creating the table) ----------
-- insert into public.pigeon_checkins (team_name, mode, org_ein, org_name, quest_title, hours, is_rehearsal)
-- values ('Smoke Test', 'solo', '86-2548475', 'Astoria Food Pantry Inc', 'Smoke test', 1, true);
-- select * from public.pigeon_checkins order by created_at desc limit 5;

-- ---------- Before the demo: clear rehearsal rows ----------
-- delete from public.pigeon_checkins where is_rehearsal;
