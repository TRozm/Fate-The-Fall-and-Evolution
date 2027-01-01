-- One campaign per Supabase project. Create players in Authentication.
create table public.party (
  id uuid primary key references auth.users(id),
  dm boolean not null default false
);
create table public.sheets (
  id uuid primary key,
  owner_id uuid not null default auth.uid() references public.party(id),
  sheet jsonb not null,
  revision bigint not null default 1
);
alter table public.party enable row level security;
alter table public.sheets enable row level security;
revoke all on public.party, public.sheets from anon, authenticated;
grant select on public.party, public.sheets to authenticated;
grant insert(id,sheet), update(sheet,revision) on public.sheets to authenticated;
create policy self on public.party for select to authenticated using (id=auth.uid());
create policy read_party on public.sheets for select to authenticated using
 (owner_id=auth.uid() or exists(select from public.party where dm));
create policy add_self on public.sheets for insert to authenticated with check
 (owner_id=auth.uid() and exists(select from public.party where id=auth.uid()));
create policy edit_party on public.sheets for update to authenticated using
 (owner_id=auth.uid() or exists(select from public.party where dm));

-- Existing campaigns can run just these two statements once.
grant delete on public.sheets to authenticated;
create policy delete_sheet on public.sheets for delete to authenticated using
 (owner_id=auth.uid() or exists(select from public.party where dm));
