create table if not exists public.android_bulletin (
  id smallint primary key default 1 check (id = 1),
  message text not null default '',
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users(id) on delete set null
);
alter table public.android_bulletin enable row level security;
drop policy if exists "android_bulletin_public_read" on public.android_bulletin;
create policy "android_bulletin_public_read" on public.android_bulletin for select using (true);
drop policy if exists "android_bulletin_owner_insert" on public.android_bulletin;
create policy "android_bulletin_owner_insert" on public.android_bulletin for insert to authenticated
with check (auth.uid() = '3da2624d-d1cc-49e9-a536-ed8c0c480779'::uuid and updated_by = auth.uid());
drop policy if exists "android_bulletin_owner_update" on public.android_bulletin;
create policy "android_bulletin_owner_update" on public.android_bulletin for update to authenticated
using (auth.uid() = '3da2624d-d1cc-49e9-a536-ed8c0c480779'::uuid)
with check (auth.uid() = '3da2624d-d1cc-49e9-a536-ed8c0c480779'::uuid);
grant select on public.android_bulletin to anon, authenticated;
grant insert, update on public.android_bulletin to authenticated;
insert into public.android_bulletin(id,message) values (1,'') on conflict (id) do nothing;
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'android_bulletin'
  ) then
    alter publication supabase_realtime add table public.android_bulletin;
  end if;
end $$;