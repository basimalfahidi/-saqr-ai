-- SAQR AI core account database schema.
-- Run once in Supabase SQL Editor before enabling cloud conversation sync.
-- All rows are scoped to the authenticated Supabase user through RLS.

create table if not exists public.conversations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title varchar(120) not null default 'محادثة جديدة',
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
  content text not null check (char_length(content) <= 20000),
  attachments jsonb not null default '[]'::jsonb check (jsonb_typeof(attachments) = 'array'),
  created_at timestamptz not null default now()
);

create index if not exists conversations_user_updated_idx
  on public.conversations (user_id, updated_at desc);
create index if not exists messages_conversation_created_idx
  on public.messages (conversation_id, created_at asc);
create index if not exists messages_user_created_idx
  on public.messages (user_id, created_at desc);

alter table public.conversations enable row level security;
alter table public.messages enable row level security;

drop policy if exists "SAQR users read own conversations" on public.conversations;
create policy "SAQR users read own conversations" on public.conversations
for select to authenticated
using (user_id = (select auth.uid()));

drop policy if exists "SAQR users create own conversations" on public.conversations;
create policy "SAQR users create own conversations" on public.conversations
for insert to authenticated
with check (user_id = (select auth.uid()));

drop policy if exists "SAQR users update own conversations" on public.conversations;
create policy "SAQR users update own conversations" on public.conversations
for update to authenticated
using (user_id = (select auth.uid()))
with check (user_id = (select auth.uid()));

drop policy if exists "SAQR users delete own conversations" on public.conversations;
create policy "SAQR users delete own conversations" on public.conversations
for delete to authenticated
using (user_id = (select auth.uid()));

drop policy if exists "SAQR users read own messages" on public.messages;
create policy "SAQR users read own messages" on public.messages
for select to authenticated
using (
  user_id = (select auth.uid())
  and exists (
    select 1 from public.conversations c
    where c.id = messages.conversation_id
      and c.user_id = (select auth.uid())
  )
);

drop policy if exists "SAQR users create own messages" on public.messages;
create policy "SAQR users create own messages" on public.messages
for insert to authenticated
with check (
  user_id = (select auth.uid())
  and exists (
    select 1 from public.conversations c
    where c.id = messages.conversation_id
      and c.user_id = (select auth.uid())
  )
);

revoke all on public.conversations from anon;
revoke all on public.messages from anon;
grant select, insert, update, delete on public.conversations to authenticated;
grant select, insert on public.messages to authenticated;

-- Keep conversation ordering fresh whenever a message is saved.
create or replace function public.saqr_touch_conversation()
returns trigger
language plpgsql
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
