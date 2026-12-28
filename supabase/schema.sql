-- ZENO CHATTING HUB v3
-- Run this complete script in Supabase SQL Editor.
-- This is designed to upgrade the original v1 schema safely.

create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text unique not null,
  display_name text not null default 'ZENO User',
  avatar_url text,
  role text not null default 'user'
    check (role in ('user','moderator','admin','owner')),
  is_banned boolean not null default false,
  created_at timestamptz not null default now()
);

alter table public.profiles
  add column if not exists is_banned boolean not null default false;

create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  sender_id uuid not null references public.profiles(id) on delete cascade,
  receiver_id uuid not null references public.profiles(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 5000),
  created_at timestamptz not null default now(),
  constraint no_self_message check (sender_id <> receiver_id)
);

create index if not exists messages_pair_created
  on public.messages(sender_id, receiver_id, created_at);

create index if not exists profiles_username_search
  on public.profiles(username);

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  requested_username text;
  safe_username text;
  requested_name text;
begin
  requested_username := lower(coalesce(nullif(new.raw_user_meta_data->>'username',''), ''));
  if requested_username !~ '^[a-z0-9_]{3,24}$' then
    requested_username := 'user_' || substr(replace(new.id::text, '-', ''), 1, 12);
  end if;

  safe_username := requested_username;
  if exists (select 1 from public.profiles p where p.username = safe_username) then
    safe_username := safe_username || '_' || substr(replace(new.id::text, '-', ''), 1, 5);
  end if;

  requested_name := left(coalesce(nullif(trim(new.raw_user_meta_data->>'display_name'), ''), safe_username), 40);

  insert into public.profiles(id, username, display_name)
  values(new.id, safe_username, requested_name);

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute procedure public.handle_new_user();

-- Existing users from the earlier version remain in place.
-- Their profiles and roles are not overwritten by this backfill.
insert into public.profiles(id, username, display_name)
select
  u.id,
  'user_' || substr(replace(u.id::text, '-', ''), 1, 12),
  coalesce(nullif(trim(u.raw_user_meta_data->>'display_name'), ''), 'ZENO User')
from auth.users u
where not exists (select 1 from public.profiles p where p.id = u.id)
on conflict (id) do nothing;

create or replace function public.zeno_is_active()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid()) and p.is_banned = false
  );
$$;

create or replace function public.zeno_is_staff()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid())
      and p.role in ('owner','admin','moderator')
      and p.is_banned = false
  );
$$;

create or replace function public.zeno_is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid())
      and p.role in ('owner','admin')
      and p.is_banned = false
  );
$$;

create or replace function public.admin_set_user_role(target_user_id uuid, new_role text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor_role text;
  target_role text;
begin
  select role into actor_role from public.profiles
    where id = (select auth.uid()) and is_banned = false;
  if actor_role is null or actor_role not in ('owner','admin') then
    raise exception 'Not authorized to change account roles';
  end if;

  if new_role not in ('user','moderator','admin') then
    raise exception 'Invalid role';
  end if;

  select role into target_role from public.profiles where id = target_user_id;
  if target_role is null then raise exception 'Account not found'; end if;
  if target_role = 'owner' then raise exception 'Owner role cannot be changed here'; end if;
  if actor_role = 'admin' and new_role = 'admin' then
    raise exception 'Only the owner can grant admin access';
  end if;

  update public.profiles set role = new_role where id = target_user_id;
end;
$$;

create or replace function public.admin_set_user_banned(target_user_id uuid, should_ban boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor_role text;
  target_role text;
begin
  select role into actor_role from public.profiles
    where id = (select auth.uid()) and is_banned = false;
  if actor_role is null or actor_role not in ('owner','admin') then
    raise exception 'Not authorized to restrict accounts';
  end if;

  select role into target_role from public.profiles where id = target_user_id;
  if target_role is null then raise exception 'Account not found'; end if;
  if target_role = 'owner' then raise exception 'Owner account cannot be restricted here'; end if;

  update public.profiles set is_banned = should_ban where id = target_user_id;
end;
$$;

alter table public.profiles enable row level security;
alter table public.messages enable row level security;

drop policy if exists "Profiles visible to signed in users" on public.profiles;
drop policy if exists "Profiles readable by authenticated users" on public.profiles;
create policy "Profiles readable by authenticated users"
on public.profiles for select to authenticated
using (
  (select auth.uid()) = id
  or (
    public.zeno_is_active()
    and (is_banned = false or public.zeno_is_staff())
  )
);

-- No browser-side profile UPDATE policy is granted in this release.
-- Sensitive role and restriction changes are only available through the RPCs below.
drop policy if exists "Users update own safe profile fields" on public.profiles;

drop policy if exists "Participants read messages" on public.messages;
create policy "Participants read messages"
on public.messages for select to authenticated
using (
  ((select auth.uid()) = sender_id or (select auth.uid()) = receiver_id)
  and exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid()) and p.is_banned = false
  )
);

drop policy if exists "Users send as themselves" on public.messages;
create policy "Users send as themselves"
on public.messages for insert to authenticated
with check (
  (select auth.uid()) = sender_id
  and sender_id <> receiver_id
  and exists (select 1 from public.profiles p where p.id = sender_id and p.is_banned = false)
  and exists (select 1 from public.profiles p where p.id = receiver_id and p.is_banned = false)
);

revoke all on function public.admin_set_user_role(uuid, text) from public;
revoke all on function public.admin_set_user_banned(uuid, boolean) from public;
grant execute on function public.admin_set_user_role(uuid, text) to authenticated;
grant execute on function public.admin_set_user_banned(uuid, boolean) to authenticated;
grant execute on function public.zeno_is_active() to authenticated;\ngrant execute on function public.zeno_is_staff() to authenticated;
grant execute on function public.zeno_is_admin() to authenticated;

-- Add messages to Supabase Realtime only if not already published.
do $$
begin
  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'messages'
  ) then
    alter publication supabase_realtime add table public.messages;
  end if;
end $$;

-- After creating your account, set the first owner with the SQL in OWNER_SETUP.md.
