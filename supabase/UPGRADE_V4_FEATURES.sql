-- ZENO v4 additive migration. SAFE: does not drop or reset existing tables/data.
-- Run once in Supabase SQL Editor after deploying the matching app files.

alter table public.profiles
  add column if not exists bio text not null default '',
  add column if not exists font_style text not null default 'default';

alter table public.messages
  add column if not exists edited_at timestamptz,
  add column if not exists is_pinned boolean not null default false,
  add column if not exists is_starred boolean not null default false,
  add column if not exists forwarded_from uuid references public.messages(id) on delete set null,
  add column if not exists reply_to uuid references public.messages(id) on delete set null;

-- Users may update only their own profile. Role and ban fields remain protected by column grants.
drop policy if exists "Users update own safe profile fields" on public.profiles;
create policy "Users update own safe profile fields"
on public.profiles for update to authenticated
using (id = (select auth.uid()) and is_banned = false)
with check (id = (select auth.uid()) and is_banned = false);
revoke update on public.profiles from authenticated;
grant update (username, display_name, avatar_url, bio, font_style) on public.profiles to authenticated;

-- Message participants can update/delete only messages they sent.
drop policy if exists "Sender edits own messages" on public.messages;
create policy "Sender edits own messages" on public.messages
for update to authenticated using (sender_id = (select auth.uid()))
with check (sender_id = (select auth.uid()));
drop policy if exists "Sender deletes own messages" on public.messages;
create policy "Sender deletes own messages" on public.messages
for delete to authenticated using (sender_id = (select auth.uid()));

create table if not exists public.message_reactions (
  id uuid primary key default gen_random_uuid(),
  message_id uuid not null references public.messages(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  emoji text not null check (char_length(emoji) between 1 and 12),
  created_at timestamptz not null default now(),
  unique(message_id, user_id)
);
create index if not exists message_reactions_message_idx on public.message_reactions(message_id);
alter table public.message_reactions enable row level security;
drop policy if exists "Chat participants read reactions" on public.message_reactions;
create policy "Chat participants read reactions" on public.message_reactions for select to authenticated
using (exists (select 1 from public.messages m where m.id = message_id and (m.sender_id = (select auth.uid()) or m.receiver_id = (select auth.uid()))));
drop policy if exists "Users manage own reactions" on public.message_reactions;
create policy "Users manage own reactions" on public.message_reactions for all to authenticated
using (user_id = (select auth.uid()) and exists (select 1 from public.messages m where m.id = message_id and (m.sender_id = (select auth.uid()) or m.receiver_id = (select auth.uid()))))
with check (user_id = (select auth.uid()) and exists (select 1 from public.messages m where m.id = message_id and (m.sender_id = (select auth.uid()) or m.receiver_id = (select auth.uid()))));

-- Storage bucket for profile photos. Existing bucket is left untouched if already present.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('zeno-avatars', 'zeno-avatars', true, 5242880, array['image/jpeg','image/png','image/webp'])
on conflict (id) do nothing;
drop policy if exists "Public can view ZENO avatars" on storage.objects;
create policy "Public can view ZENO avatars" on storage.objects for select
using (bucket_id = 'zeno-avatars');
drop policy if exists "Users upload own ZENO avatar" on storage.objects;
create policy "Users upload own ZENO avatar" on storage.objects for insert to authenticated
with check (bucket_id = 'zeno-avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
drop policy if exists "Users update own ZENO avatar" on storage.objects;
create policy "Users update own ZENO avatar" on storage.objects for update to authenticated
using (bucket_id = 'zeno-avatars' and (storage.foldername(name))[1] = (select auth.uid())::text)
with check (bucket_id = 'zeno-avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
drop policy if exists "Users delete own ZENO avatar" on storage.objects;
create policy "Users delete own ZENO avatar" on storage.objects for delete to authenticated
using (bucket_id = 'zeno-avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- Realtime reactions are optional; app refreshes reactions on chat open if publication isn't enabled.
