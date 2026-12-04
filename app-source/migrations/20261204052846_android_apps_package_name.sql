alter table public.android_apps
  add column if not exists package_name text not null default '';

alter table public.android_apps
  drop constraint if exists android_apps_package_name_check;

alter table public.android_apps
  add constraint android_apps_package_name_check
  check (
    package_name = ''
    or (
      char_length(package_name) between 3 and 255
      and package_name ~ '^[A-Za-z0-9_]+(\.[A-Za-z0-9_]+)+$'
    )
  );
