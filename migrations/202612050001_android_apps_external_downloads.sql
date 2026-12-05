-- Android catalog entries may use an external download URL without storing an APK in R2.
-- Keep apk_size_bytes at 0 for link-only entries.
alter table public.android_apps
  alter column apk_path drop not null;

alter table public.android_apps
  drop constraint if exists android_apps_apk_size_bytes_check;

alter table public.android_apps
  add constraint android_apps_apk_size_bytes_check
  check (apk_size_bytes >= 0);
