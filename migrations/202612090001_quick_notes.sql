create table if not exists public.quick_notes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  client_id text not null default gen_random_uuid()::text,
  title text not null default '' check (char_length(title) <= 80),
  content text not null check (char_length(content) between 1 and 20000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.quick_notes
  add column if not exists client_id text;

update public.quick_notes
set client_id = id::text
where client_id is null;

alter table public.quick_notes
  alter column client_id set not null;

create index if not exists quick_notes_user_updated_idx
  on public.quick_notes (user_id, updated_at desc);

create unique index if not exists quick_notes_user_client_id_key
  on public.quick_notes (user_id, client_id);

alter table public.quick_notes enable row level security;

grant select, insert, update, delete on public.quick_notes to authenticated;

drop policy if exists "Users can read their own quick notes" on public.quick_notes;
create policy "Users can read their own quick notes"
  on public.quick_notes for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Users can create their own quick notes" on public.quick_notes;
create policy "Users can create their own quick notes"
  on public.quick_notes for insert to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users can update their own quick notes" on public.quick_notes;
create policy "Users can update their own quick notes"
  on public.quick_notes for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users can delete their own quick notes" on public.quick_notes;
create policy "Users can delete their own quick notes"
  on public.quick_notes for delete to authenticated
  using ((select auth.uid()) = user_id);
