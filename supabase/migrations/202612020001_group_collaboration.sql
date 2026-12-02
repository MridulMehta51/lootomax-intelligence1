-- Lotto Max Intelligence: authenticated group collaboration foundation
-- Apply this migration only to a Supabase project dedicated to this application.
-- No lottery purchase, payment, identity verification or prize-claim processing is implemented.

create extension if not exists pgcrypto with schema extensions;

create or replace function public.lmi_valid_line(p_numbers integer[])
returns boolean
language sql immutable
set search_path = public
as $$
  select coalesce(
    cardinality(p_numbers) = 7
    and (select count(distinct n) = 7 and bool_and(n between 1 and 52) from unnest(p_numbers) as t(n))
    and p_numbers = (select array_agg(n order by n) from unnest(p_numbers) as t(n)),
    false
  );
$$;

create table if not exists public.lmi_groups (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 80),
  owner_id uuid not null references auth.users(id) on delete cascade,
  invite_code text not null unique default encode(extensions.gen_random_bytes(24), 'hex'),
  line_price_cad numeric(10,2) not null default 0 check (line_price_cad >= 0),
  prize_estimate_cad numeric(14,2) not null default 0 check (prize_estimate_cad >= 0),
  shares_finalized boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.lmi_group_members (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.lmi_groups(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  display_name text not null check (char_length(display_name) between 1 and 48),
  share_percent numeric(5,2) not null default 0 check (share_percent between 0 and 100),
  joined_at timestamptz not null default now(),
  unique (group_id, user_id)
);

create table if not exists public.lmi_group_lines (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.lmi_groups(id) on delete cascade,
  numbers integer[] not null check (public.lmi_valid_line(numbers)),
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  unique (group_id, numbers)
);

create table if not exists public.lmi_group_events (
  id bigint generated always as identity primary key,
  group_id uuid not null references public.lmi_groups(id) on delete cascade,
  actor_id uuid references auth.users(id) on delete set null,
  event_type text not null check (event_type in ('member_joined','line_added','line_removed','share_changed','shares_finalized','group_updated')),
  event_data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists lmi_group_members_user_idx on public.lmi_group_members(user_id, group_id);
create index if not exists lmi_group_lines_group_idx on public.lmi_group_lines(group_id);
create index if not exists lmi_group_events_group_idx on public.lmi_group_events(group_id, created_at desc);

create or replace function public.lmi_is_group_member(p_group_id uuid)
returns boolean
language sql stable security definer
set search_path = public
as $$
  select exists (
    select 1 from public.lmi_group_members m
    where m.group_id = p_group_id and m.user_id = auth.uid()
  );
$$;

create or replace function public.lmi_is_group_owner(p_group_id uuid)
returns boolean
language sql stable security definer
set search_path = public
as $$
  select exists (
    select 1 from public.lmi_groups g
    where g.id = p_group_id and g.owner_id = auth.uid()
  );
$$;

revoke all on function public.lmi_valid_line(integer[]) from public;\nrevoke all on function public.lmi_add_group_owner_member() from public;\ngrant execute on function public.lmi_valid_line(integer[]) to authenticated;\nrevoke all on function public.lmi_is_group_member(uuid) from public;
revoke all on function public.lmi_is_group_owner(uuid) from public;
grant execute on function public.lmi_is_group_member(uuid) to authenticated;
grant execute on function public.lmi_is_group_owner(uuid) to authenticated;

create or replace function public.lmi_add_group_owner_member()
returns trigger
language plpgsql security definer
set search_path = public
as $$
begin
  insert into public.lmi_group_members(group_id, user_id, display_name, share_percent)
  values (new.id, new.owner_id, left(coalesce(nullif(coalesce(nullif(current_setting('request.jwt.claims', true),''),'{}')::jsonb->>'email',''), 'Group owner'),48), 100);
  return new;
end;
$$;

drop trigger if exists lmi_group_owner_member on public.lmi_groups;
create trigger lmi_group_owner_member
after insert on public.lmi_groups
for each row execute function public.lmi_add_group_owner_member();


create or replace function public.lmi_create_group(p_name text, p_line_price_cad numeric default 0, p_prize_estimate_cad numeric default 0)
returns table(group_id uuid, invite_code text)
language plpgsql security definer
set search_path = public
as $
declare v_group public.lmi_groups%rowtype;
begin
  if auth.uid() is null then raise exception 'Sign in before creating a group'; end if;
  if p_name is null or char_length(trim(p_name)) not between 1 and 80 then raise exception 'Group name must be between 1 and 80 characters'; end if;
  if p_line_price_cad < 0 or p_prize_estimate_cad < 0 then raise exception 'Amounts cannot be negative'; end if;
  insert into public.lmi_groups(name,owner_id,line_price_cad,prize_estimate_cad)
  values(trim(p_name),auth.uid(),coalesce(p_line_price_cad,0),coalesce(p_prize_estimate_cad,0))
  returning * into v_group;
  return query select v_group.id,v_group.invite_code;
end;
$;

create or replace function public.lmi_join_group(p_invite_code text, p_display_name text)
returns table(group_id uuid, group_name text, member_id uuid)
language plpgsql security definer
set search_path = public
as $$
declare
  v_group public.lmi_groups%rowtype;
  v_member_id uuid;
  v_user_id uuid := auth.uid();
begin
  if v_user_id is null then
    raise exception 'Sign in before joining a group';
  end if;
  if p_display_name is null or char_length(trim(p_display_name)) not between 1 and 48 then
    raise exception 'Display name must be between 1 and 48 characters';
  end if;
  select * into v_group from public.lmi_groups where invite_code = p_invite_code;
  if not found then
    raise exception 'Invitation not found or expired';
  end if;
  insert into public.lmi_group_members(group_id,user_id,display_name,share_percent)
  values(v_group.id,v_user_id,trim(p_display_name),0)
  on conflict(group_id,user_id) do nothing;
  select id into v_member_id from public.lmi_group_members
  where public.lmi_group_members.group_id=v_group.id and user_id=v_user_id;
  insert into public.lmi_group_events(group_id,actor_id,event_type,event_data)
  values(v_group.id,v_user_id,'member_joined',jsonb_build_object('display_name',trim(p_display_name)));
  return query select v_group.id,v_group.name,v_member_id;
end;
$$;

create or replace function public.lmi_set_member_share(p_member_id uuid, p_share numeric)
returns void
language plpgsql security definer
set search_path = public
as $$
declare v_group_id uuid;
begin
  if p_share < 0 or p_share > 100 then raise exception 'Share must be between 0 and 100'; end if;
  select group_id into v_group_id from public.lmi_group_members where id=p_member_id;
  if v_group_id is null or not public.lmi_is_group_owner(v_group_id) then
    raise exception 'Only the group owner can update member shares';
  end if;
  update public.lmi_group_members set share_percent=round(p_share,2) where id=p_member_id;
  update public.lmi_groups set shares_finalized=false,updated_at=now() where id=v_group_id;
  insert into public.lmi_group_events(group_id,actor_id,event_type,event_data)
  values(v_group_id,auth.uid(),'share_changed',jsonb_build_object('member_id',p_member_id,'share_percent',p_share));
end;
$$;

create or replace function public.lmi_finalize_group_shares(p_group_id uuid)
returns void
language plpgsql security definer
set search_path = public
as $$
declare v_total numeric;
begin
  if not public.lmi_is_group_owner(p_group_id) then raise exception 'Only the group owner can finalize shares'; end if;
  select coalesce(sum(share_percent),0) into v_total from public.lmi_group_members where group_id=p_group_id;
  if abs(v_total-100) > 0.01 then raise exception 'Member shares must total exactly 100 percent'; end if;
  update public.lmi_groups set shares_finalized=true,updated_at=now() where id=p_group_id;
  insert into public.lmi_group_events(group_id,actor_id,event_type)
  values(p_group_id,auth.uid(),'shares_finalized');
end;
$$;

alter table public.lmi_groups enable row level security;
alter table public.lmi_group_members enable row level security;
alter table public.lmi_group_lines enable row level security;
alter table public.lmi_group_events enable row level security;

drop policy if exists "Members can view their groups" on public.lmi_groups;
create policy "Members can view their groups" on public.lmi_groups
for select to authenticated using (public.lmi_is_group_member(id));
drop policy if exists "Owners can update their groups" on public.lmi_groups;
create policy "Owners can update their groups" on public.lmi_groups
for update to authenticated using (owner_id=auth.uid()) with check (owner_id=auth.uid());

drop policy if exists "Group members can view members" on public.lmi_group_members;
create policy "Group members can view members" on public.lmi_group_members
for select to authenticated using (public.lmi_is_group_member(group_id));
drop policy if exists "Owners can manage member shares" on public.lmi_group_members;
create policy "Owners can manage member shares" on public.lmi_group_members
for update to authenticated using (public.lmi_is_group_owner(group_id)) with check (public.lmi_is_group_owner(group_id));

drop policy if exists "Group members can view lines" on public.lmi_group_lines;
create policy "Group members can view lines" on public.lmi_group_lines
for select to authenticated using (public.lmi_is_group_member(group_id));
drop policy if exists "Owners can add lines" on public.lmi_group_lines;
create policy "Owners can add lines" on public.lmi_group_lines
for insert to authenticated with check (public.lmi_is_group_owner(group_id) and created_by=auth.uid());
drop policy if exists "Owners can remove lines" on public.lmi_group_lines;
create policy "Owners can remove lines" on public.lmi_group_lines
for delete to authenticated using (public.lmi_is_group_owner(group_id));

drop policy if exists "Group members can view events" on public.lmi_group_events;
create policy "Group members can view events" on public.lmi_group_events
for select to authenticated using (public.lmi_is_group_member(group_id));

revoke all on public.lmi_groups, public.lmi_group_members, public.lmi_group_lines, public.lmi_group_events from anon;
grant select, update on public.lmi_groups to authenticated;
grant select, update on public.lmi_group_members to authenticated;
grant select, insert, delete on public.lmi_group_lines to authenticated;
grant select on public.lmi_group_events to authenticated;
revoke all on function public.lmi_create_group(text,numeric,numeric) from public;\nrevoke all on function public.lmi_join_group(text,text) from public;\nrevoke all on function public.lmi_set_member_share(uuid,numeric) from public;\nrevoke all on function public.lmi_finalize_group_shares(uuid) from public;\ngrant execute on function public.lmi_create_group(text,numeric,numeric) to authenticated;\ngrant execute on function public.lmi_join_group(text,text) to authenticated;
grant execute on function public.lmi_set_member_share(uuid,numeric) to authenticated;
grant execute on function public.lmi_finalize_group_shares(uuid) to authenticated;
