-- ============================================================
-- NANNU PRIVATE SPACE — Supabase Schema + Strict 2-User Security
-- Run this once in your Supabase SQL Editor.
-- ============================================================

-- 1. Authorized Email Whitelist (ONLY these 2 emails can ever read/write!)
--    Replace the placeholders below with your exact 2 email addresses.
create table if not exists public.allowed_users (
  email text primary key,
  display_name text not null,
  created_at timestamptz not null default now()
);

-- TODO: Replace with your real emails before running!
insert into public.allowed_users (email, display_name)
values
  ('YOUR_EMAIL@example.com', 'You'),
  ('HER_EMAIL@example.com', 'Nannu')
on conflict (email) do nothing;

-- Helper function: checks if the signed-in user is in the 2-person whitelist
create or replace function public.is_authorized_member()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.allowed_users
    where lower(email) = lower(coalesce(auth.jwt() ->> 'email', ''))
  );
$$;

alter table public.allowed_users enable row level security;

-- Lock down whitelist table completely (no client read/write needed)
drop policy if exists "deny_all_allowed_users" on public.allowed_users;
create policy "deny_all_allowed_users"
  on public.allowed_users
  for all
  using (false)
  with check (false);

-- 2. Profiles table (metadata is encrypted client-side in encrypted_meta)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text unique,
  display_name text not null default 'Member',
  avatar_url text,
  encrypted_meta text,
  last_seen timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

drop policy if exists "authorized_read_profiles" on public.profiles;
create policy "authorized_read_profiles"
  on public.profiles
  for select
  using (auth.role() = 'authenticated' and public.is_authorized_member());

drop policy if exists "authorized_insert_own_profile" on public.profiles;
create policy "authorized_insert_own_profile"
  on public.profiles
  for insert
  with check (auth.uid() = id and public.is_authorized_member());

drop policy if exists "authorized_update_own_profile" on public.profiles;
create policy "authorized_update_own_profile"
  on public.profiles
  for update
  using (auth.uid() = id and public.is_authorized_member())
  with check (auth.uid() = id and public.is_authorized_member());

-- Auto-create profile row when one of the 2 authorized users is created
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  allowed_name text;
begin
  select display_name into allowed_name
  from public.allowed_users
  where lower(email) = lower(new.email);

  if allowed_name is null then
    raise exception 'Unauthorized email: this is a private 2-person app.';
  end if;

  insert into public.profiles (id, username, display_name)
  values (
    new.id,
    split_part(new.email, '@', 1),
    allowed_name
  )
  on conflict (id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row
  execute function public.handle_new_user();

-- 3. Messages table (ciphertext ONLY — server never sees plaintext!)
create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  sender_id uuid not null references auth.users(id) on delete cascade,
  ciphertext text not null,
  reactions jsonb not null default '{}'::jsonb,
  seen_by uuid[] not null default '{}'::uuid[],
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists messages_created_at_idx on public.messages (created_at asc);

alter table public.messages enable row level security;

drop policy if exists "authorized_read_messages" on public.messages;
create policy "authorized_read_messages"
  on public.messages
  for select
  using (auth.role() = 'authenticated' and public.is_authorized_member());

drop policy if exists "authorized_insert_messages" on public.messages;
create policy "authorized_insert_messages"
  on public.messages
  for insert
  with check (auth.uid() = sender_id and public.is_authorized_member());

drop policy if exists "authorized_update_messages" on public.messages;
create policy "authorized_update_messages"
  on public.messages
  for update
  using (auth.role() = 'authenticated' and public.is_authorized_member())
  with check (auth.role() = 'authenticated' and public.is_authorized_member());

-- Enable Realtime updates for messages & profiles
alter publication supabase_realtime add table public.messages;
alter publication supabase_realtime add table public.profiles;

-- 4. Private Storage Bucket for E2EE Photos & Voice Notes (1 GB free)
insert into storage.buckets (id, name, public)
values ('encrypted-media', 'encrypted-media', false)
on conflict (id) do nothing;

drop policy if exists "authorized_upload_encrypted_media" on storage.objects;
create policy "authorized_upload_encrypted_media"
  on storage.objects
  for insert
  with check (
    bucket_id = 'encrypted-media'
    and auth.role() = 'authenticated'
    and public.is_authorized_member()
  );

drop policy if exists "authorized_read_encrypted_media" on storage.objects;
create policy "authorized_read_encrypted_media"
  on storage.objects
  for select
  using (
    bucket_id = 'encrypted-media'
    and auth.role() = 'authenticated'
    and public.is_authorized_member()
  );

drop policy if exists "authorized_delete_own_media" on storage.objects;
create policy "authorized_delete_own_media"
  on storage.objects
  for delete
  using (
    bucket_id = 'encrypted-media'
    and auth.uid() = owner
    and public.is_authorized_member()
  );
