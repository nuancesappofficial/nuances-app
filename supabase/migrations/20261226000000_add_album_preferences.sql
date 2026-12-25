-- One row per user: custom albums, names, emoji, colours and cover references.
-- Cover photos themselves live in the cached-images bucket under
-- <user_id>/album-covers/. updated_at is written by the app and doubles as the
-- revision checked before an update, so two phones cannot silently overwrite
-- each other.
create table if not exists public.album_preferences (
  user_id uuid primary key references auth.users(id) on delete cascade,
  data jsonb not null,
  updated_at timestamptz not null default now(),
  constraint album_preferences_data_is_object check (jsonb_typeof(data) = 'object'),
  constraint album_preferences_data_size check (octet_length(data::text) <= 262144)
);

alter table public.album_preferences enable row level security;

revoke all on table public.album_preferences from public, anon, authenticated;
grant select, insert, update on table public.album_preferences to authenticated;

drop policy if exists "Users can manage their own album preferences" on public.album_preferences;
create policy "Users can manage their own album preferences"
  on public.album_preferences
  for all
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
