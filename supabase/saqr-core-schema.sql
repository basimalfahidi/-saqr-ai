-- SAQR AI current core Supabase schema baseline.
-- This is an idempotent setup snapshot for a fresh project. Existing installations
-- should use the tracked migrations and compare their schema before applying changes.
-- Daily quota storage is maintained separately in saqr-daily-usage.sql.

create table if not exists public.conversations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null default 'محادثة جديدة',
  pinned boolean not null default false,
  archived boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('user', 'assistant')),
  content text not null default '',
  attachments jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  avatar_url text,
  plan text not null default 'free' check (plan in ('free', 'plus', 'pro')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.user_preferences (
  user_id uuid primary key references auth.users(id) on delete cascade,
  theme text not null default 'system' check (theme in ('light', 'dark', 'system')),
  language text not null default 'ar-SA' check (language = 'ar-SA'),
  memory_enabled boolean not null default true,
  preferences jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

create table if not exists public.saqr_user_data (
  user_id uuid not null references auth.users(id) on delete cascade,
  data_key text not null check (data_key in ('tasks','notes','projects','habits','goals','decks','expenses','tracker','settings')),
  data jsonb not null default 'null'::jsonb,
  updated_at timestamptz not null default now(),
  primary key (user_id, data_key)
);

create index if not exists conversations_user_updated_idx
  on public.conversations (user_id, updated_at desc);
create index if not exists messages_conversation_created_idx
  on public.messages (conversation_id, created_at asc);
create index if not exists messages_user_id_idx
  on public.messages (user_id);

alter table public.conversations enable row level security;
alter table public.messages enable row level security;
alter table public.profiles enable row level security;
alter table public.user_preferences enable row level security;
alter table public.saqr_user_data enable row level security;

drop policy if exists conversations_manage_own on public.conversations;
create policy conversations_manage_own on public.conversations
for all to authenticated
using ((select auth.uid()) = user_id)
with check ((select auth.uid()) = user_id);

drop policy if exists messages_select_own on public.messages;
create policy messages_select_own on public.messages
for select to authenticated
using ((select auth.uid()) = user_id);

drop policy if exists messages_insert_own on public.messages;
create policy messages_insert_own on public.messages
for insert to authenticated
with check (
  (select auth.uid()) = user_id
  and exists (
    select 1 from public.conversations c
    where c.id = messages.conversation_id
      and c.user_id = (select auth.uid())
  )
);

drop policy if exists messages_delete_own on public.messages;
create policy messages_delete_own on public.messages
for delete to authenticated
using ((select auth.uid()) = user_id);

drop policy if exists profiles_select_own on public.profiles;
create policy profiles_select_own on public.profiles
for select to authenticated
using ((select auth.uid()) = id);

drop policy if exists profiles_update_own on public.profiles;
create policy profiles_update_own on public.profiles
for update to authenticated
using ((select auth.uid()) = id)
with check ((select auth.uid()) = id);

drop policy if exists preferences_manage_own on public.user_preferences;
create policy preferences_manage_own on public.user_preferences
for all to authenticated
using ((select auth.uid()) = user_id)
with check ((select auth.uid()) = user_id);

drop policy if exists "SAQR users manage own account data" on public.saqr_user_data;
create policy "SAQR users manage own account data" on public.saqr_user_data
for all to authenticated
using ((select auth.uid()) = user_id)
with check ((select auth.uid()) = user_id);

revoke all on public.conversations, public.messages, public.profiles, public.user_preferences, public.saqr_user_data from anon;
grant select, insert on public.conversations to authenticated;
grant select, insert on public.messages to authenticated;
grant select, update on public.profiles to authenticated;
grant select, insert, update, delete on public.user_preferences to authenticated;
grant select, insert, update, delete on public.saqr_user_data to authenticated;

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists conversations_set_updated_at on public.conversations;
create trigger conversations_set_updated_at
before update on public.conversations
for each row execute function public.set_updated_at();

create or replace function public.saqr_touch_conversation()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  update public.conversations
     set updated_at = now()
   where id = new.conversation_id
     and user_id = new.user_id;
  return new;
end;
$$;

drop trigger if exists saqr_touch_conversation_after_message on public.messages;
create trigger saqr_touch_conversation_after_message
after insert on public.messages
for each row execute function public.saqr_touch_conversation();
