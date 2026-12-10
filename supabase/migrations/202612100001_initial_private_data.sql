-- AfterQueue initial private account data. Run once in a fresh Supabase project.
-- Party sharing and invitations are deliberately deferred to a separate migration.
begin;
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null check (char_length(display_name) between 1 and 60),
  created_at timestamptz not null default now()
);
create table public.user_library (
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  game_key text not null check (char_length(game_key) between 1 and 128),
  platform text not null check (char_length(platform) between 1 and 60),
  source text not null default 'manual' check (source in ('manual','steam')),
  hours_played numeric not null default 0 check (hours_played >= 0),
  favorite boolean not null default false,
  created_at timestamptz not null default now(),
  primary key (user_id, game_key, platform)
);
create table public.devices (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  name text not null check (char_length(name) between 1 and 80),
  platform text not null,
  cpu text,
  gpu text,
  ram_gb numeric check (ram_gb >= 0),
  free_storage_gb numeric check (free_storage_gb >= 0),
  created_at timestamptz not null default now()
);
create table public.game_votes (
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  game_key text not null,
  choice text not null check (choice in ('yes','no','maybe','played')),
  reason text check (reason in ('taste','budget','hardware','time','other')),
  updated_at timestamptz not null default now(),
  primary key (user_id, game_key)
);
alter table public.profiles enable row level security;
alter table public.user_library enable row level security;
alter table public.devices enable row level security;
alter table public.game_votes enable row level security;
revoke all on public.profiles,public.user_library,public.devices,public.game_votes from anon, authenticated;
grant select,insert,update,delete on public.profiles,public.user_library,public.devices,public.game_votes to authenticated;
create policy "Own profile only" on public.profiles for all to authenticated using ((select auth.uid()) = id) with check ((select auth.uid()) = id);
create policy "Own library only" on public.user_library for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "Own devices only" on public.devices for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "Own votes only" on public.game_votes for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create index devices_user_id_idx on public.devices(user_id);
commit;
