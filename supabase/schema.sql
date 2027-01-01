-- Race times (Supabase migration "race_results", run 2027-01-02). Saved by the real game only.
begin;
create table if not exists public.race_results (
  id bigint generated always as identity primary key,
  room text not null check (room ~ '^[A-Z0-9]{6}$'),
  race_id text not null check (char_length(race_id) between 1 and 80),
  nick text not null check (char_length(nick) between 1 and 16),
  vehicle text not null check (char_length(vehicle) between 1 and 20),
  time_ms integer not null check (time_ms between 5000 and 3600000),
  created_at timestamptz not null default now()
);
alter table public.race_results enable row level security;
drop policy if exists "anyone can read" on public.race_results;
create policy "anyone can read" on public.race_results for select to anon, authenticated using (true);
drop policy if exists "anyone can insert" on public.race_results;
create policy "anyone can insert" on public.race_results for insert to anon, authenticated with check (true);
create index if not exists race_results_times on public.race_results (race_id, time_ms);
revoke all on table public.race_results from public, anon, authenticated;
-- Room codes are never readable: with one a stranger could join a room that is being played.
grant select (id, race_id, nick, vehicle, time_ms, created_at) on public.race_results to anon, authenticated;
grant insert (room, race_id, nick, vehicle, time_ms) on public.race_results to anon, authenticated;
commit;
