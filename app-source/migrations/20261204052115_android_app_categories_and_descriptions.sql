create table if not exists public.android_app_categories (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  sort_order integer not null default 0,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  constraint android_app_categories_name_check
    check (char_length(btrim(name)) between 1 and 60)
);

alter table public.android_apps
  add column if not exists description text not null default '',
  add column if not exists category_id uuid references public.android_app_categories(id) on delete set null,
  add column if not exists updated_at timestamptz not null default now();

alter table public.android_apps
  drop constraint if exists android_apps_description_check;
alter table public.android_apps
  add constraint android_apps_description_check check (char_length(description) <= 2000);

create index if not exists android_apps_category_created_idx
  on public.android_apps (category_id, created_at desc);
create index if not exists android_app_categories_sort_idx
  on public.android_app_categories (sort_order, name);

alter table public.android_app_categories enable row level security;

drop policy if exists android_app_categories_public_read on public.android_app_categories;
create policy android_app_categories_public_read
  on public.android_app_categories for select to anon, authenticated
  using (true);

drop policy if exists android_app_categories_owner_insert on public.android_app_categories;
create policy android_app_categories_owner_insert
  on public.android_app_categories for insert to authenticated
  with check (auth.uid() = '3da2624d-d1cc-49e9-a536-ed8c0c480779'::uuid
    and (created_by is null or created_by = auth.uid()));

drop policy if exists android_app_categories_owner_update on public.android_app_categories;
create policy android_app_categories_owner_update
  on public.android_app_categories for update to authenticated
  using (auth.uid() = '3da2624d-d1cc-49e9-a536-ed8c0c480779'::uuid)
  with check (auth.uid() = '3da2624d-d1cc-49e9-a536-ed8c0c480779'::uuid);

drop policy if exists android_app_categories_owner_delete on public.android_app_categories;
create policy android_app_categories_owner_delete
  on public.android_app_categories for delete to authenticated
  using (auth.uid() = '3da2624d-d1cc-49e9-a536-ed8c0c480779'::uuid);

grant select on public.android_app_categories to anon, authenticated;
grant insert, update, delete on public.android_app_categories to authenticated;
grant select on public.android_apps to anon, authenticated;
grant update, insert, delete on public.android_apps to authenticated;

insert into public.android_app_categories (name, sort_order, created_by)
values ('General', 0, '3da2624d-d1cc-49e9-a536-ed8c0c480779'::uuid)
on conflict (name) do nothing;

update public.android_apps
set category_id = (
  select id from public.android_app_categories where name = 'General' limit 1
)
where category_id is null;

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'android_apps'
  ) then
    alter publication supabase_realtime add table public.android_apps;
  end if;
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'android_app_categories'
  ) then
    alter publication supabase_realtime add table public.android_app_categories;
  end if;
end
$$;
