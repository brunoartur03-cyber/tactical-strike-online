-- Proposed v0.9 schema for a NEW, dedicated Supabase project.
-- Apply only after reviewing auth integration and retention policies.
begin;
create table public.player_profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null check (char_length(display_name) between 3 and 24),
  created_at timestamptz not null default now()
);
create table public.matches (
  id uuid primary key,
  map_id text not null,
  team_size smallint not null check (team_size between 1 and 5),
  ranked boolean not null default false,
  bots_present boolean not null,
  blue_rounds smallint not null check (blue_rounds >= 0),
  red_rounds smallint not null check (red_rounds >= 0),
  winner smallint not null check (winner in (0,1)),
  completed_at timestamptz not null default now(),
  check (not ranked or (not bots_present and team_size=5))
);
create table public.match_results (
  match_id uuid not null references public.matches(id) on delete cascade,
  player_id uuid not null references public.player_profiles(id) on delete cascade,
  team smallint not null check (team in (0,1)),
  kills integer not null check (kills >= 0),
  deaths integer not null check (deaths >= 0),
  assists integer not null check (assists >= 0),
  completed boolean not null default true,
  rating_delta integer not null default 0,
  primary key (match_id, player_id)
);
alter table public.player_profiles enable row level security;
alter table public.matches enable row level security;
alter table public.match_results enable row level security;
create policy own_profile on public.player_profiles for select to authenticated using (id=auth.uid());
create policy own_results on public.match_results for select to authenticated using (player_id=auth.uid());
create policy own_matches on public.matches for select to authenticated using (
  exists (select 1 from public.match_results r where r.match_id=matches.id and r.player_id=auth.uid())
);
revoke all on public.player_profiles, public.matches, public.match_results from anon, authenticated;
grant select on public.player_profiles, public.matches, public.match_results to authenticated;
-- No client-side insert/update/delete permissions. Trusted server persists verified results.
-- Only the nickname and competitive aggregate stats are public via a future rate-limited endpoint.
create index match_results_player on public.match_results(player_id);
create index matches_completed_at on public.matches(completed_at desc);
commit;
