create table if not exists public.android_apps (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 120),
  apk_path text not null unique,
  icon_path text not null,
  apk_size_bytes bigint not null check (apk_size_bytes > 0),
  created_by uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.android_apps enable row level security;
drop policy if exists "android_apps_public_read" on public.android_apps;
create policy "android_apps_public_read" on public.android_apps for select using (true);
drop policy if exists "android_apps_owner_insert" on public.android_apps;
create policy "android_apps_owner_insert" on public.android_apps for insert to authenticated
with check (auth.uid() = '3da2624d-d1cc-49e9-a536-ed8c0c480779'::uuid and created_by = auth.uid());
drop policy if exists "android_apps_owner_update" on public.android_apps;
create policy "android_apps_owner_update" on public.android_apps for update to authenticated
using (auth.uid() = '3da2624d-d1cc-49e9-a536-ed8c0c480779'::uuid)
with check (auth.uid() = '3da2624d-d1cc-49e9-a536-ed8c0c480779'::uuid);
drop policy if exists "android_apps_owner_delete" on public.android_apps;
create policy "android_apps_owner_delete" on public.android_apps for delete to authenticated
using (auth.uid() = '3da2624d-d1cc-49e9-a536-ed8c0c480779'::uuid);
grant select on public.android_apps to anon, authenticated;
grant insert, update, delete on public.android_apps to authenticated;
