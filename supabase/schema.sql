begin;
create table if not exists public.race_results (
  id bigint generated always as identity primary key,
  room text not null check (char_length(room) = 6),
  race_id text not null,
  nick text not null check (char_length(nick) between 1 and 16),
  vehicle text not null,
  time_ms integer not null check (time_ms between 5000 and 3600000),
  created_at timestamptz not null default now()
);
alter table race_results enable row level security;
drop policy if exists "anyone can read" on race_results;
create policy "anyone can read" on race_results for select using (true);
drop policy if exists "anyone can insert" on race_results;
create policy "anyone can insert" on race_results for insert with check (true);
create index if not exists race_results_times on race_results (room, race_id, time_ms);
revoke all on table race_results from public, anon, authenticated;
grant select, insert on table race_results to anon, authenticated;
commit;
