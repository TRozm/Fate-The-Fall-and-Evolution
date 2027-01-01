-- Safe to reapply to the original Fate Evolution schema.
begin;
create table if not exists public.party (
  id uuid primary key references auth.users(id),
  dm boolean not null default false
);
create table if not exists public.sheets (
  id uuid primary key,
  owner_id uuid not null default auth.uid() references public.party(id),
  sheet jsonb not null,
  revision bigint not null default 1
);
create index if not exists sheets_owner_idx on public.sheets(owner_id);
alter table public.party enable row level security;
alter table public.sheets enable row level security;
revoke all on public.party, public.sheets from public, anon, authenticated;
grant select on public.party, public.sheets to authenticated;
grant insert(id,sheet), update(sheet,revision), delete on public.sheets to authenticated;
drop policy if exists self on public.party;
drop policy if exists read_party on public.sheets;
drop policy if exists add_self on public.sheets;
drop policy if exists edit_party on public.sheets;
drop policy if exists delete_sheet on public.sheets;
drop policy if exists sheet_access on public.sheets;

create policy self on public.party for select to authenticated using (id=auth.uid());
-- The party policy exposes only the caller's own role. Legacy sheets are players.
create policy sheet_access on public.sheets for all to authenticated
using (exists (
  select 1 from public.party p where p.id=auth.uid() and
  (p.dm or (owner_id=p.id and coalesce(sheet->>'kind','player')='player'))
))
with check (exists (
  select 1 from public.party p where p.id=auth.uid() and
  (p.dm or (owner_id=p.id and coalesce(sheet->>'kind','player')='player'))
) and coalesce(sheet->>'kind','player') in ('player','npc','monster'));

-- Members can also read other players' characters. Only sheet_access grants writes.
drop policy if exists read_characters on public.sheets;
create policy read_characters on public.sheets for select to authenticated
using (
  coalesce(sheet->>'kind','player')='player'
  and exists (select 1 from public.party where id=auth.uid())
);

-- Append-only session chat and rolls. Keep history when a sheet is removed.
create table if not exists public.campaign_feed (
  seq bigint generated always as identity primary key,
  id uuid not null unique,
  author uuid not null default auth.uid(),
  created_at timestamptz not null default now(),
  actor text not null check (char_length(actor) between 1 and 120),
  category text not null check (category in ('roll','chat')),
  body text not null check (char_length(body) between 1 and 4000),
  attack integer,
  weapon integer check (weapon >= 0)
);
alter table public.campaign_feed enable row level security;
revoke all on public.campaign_feed from public, anon, authenticated;
grant select, insert(id,actor,category,body,attack,weapon) on public.campaign_feed to authenticated;
drop policy if exists feed_read on public.campaign_feed;
drop policy if exists feed_post on public.campaign_feed;
create policy feed_read on public.campaign_feed for select to authenticated
using (exists (select 1 from public.party where id=auth.uid()));
create policy feed_post on public.campaign_feed for insert to authenticated
with check (author=auth.uid() and exists (select 1 from public.party where id=auth.uid()));
commit;
