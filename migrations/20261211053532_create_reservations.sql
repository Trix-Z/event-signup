-- One reservation per signed-in user; each user can only see and change their own.
create table public.reservations (
  id bigint generated always as identity primary key,
  owner_id text not null default auth.uid() unique,
  full_name text not null check (char_length(full_name) between 1 and 120),
  guests int not null default 1 check (guests between 1 and 4),
  note text check (note is null or char_length(note) <= 500),
  created_at timestamptz not null default now()
);

alter table public.reservations enable row level security;

create policy "own_select" on public.reservations for select to authenticated
  using ((select auth.uid()) = owner_id);
create policy "own_insert" on public.reservations for insert to authenticated
  with check ((select auth.uid()) = owner_id);
create policy "own_update" on public.reservations for update to authenticated
  using ((select auth.uid()) = owner_id) with check ((select auth.uid()) = owner_id);
create policy "own_delete" on public.reservations for delete to authenticated
  using ((select auth.uid()) = owner_id);

grant select, insert, update, delete on public.reservations to authenticated;
