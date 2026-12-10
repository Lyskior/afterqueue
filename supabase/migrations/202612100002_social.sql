-- AfterQueue social workspace. Run after the initial migration.
begin;
alter table public.profiles add column if not exists username text;
alter table public.profiles add constraint aq_username_format check (username is null or username ~ '^[a-z0-9_]{3,24}$');
create unique index aq_username_unique on public.profiles(username) where username is not null;
create table public.aq_friendships (
 a uuid not null references auth.users(id) on delete cascade,
 b uuid not null references auth.users(id) on delete cascade,
 requested_by uuid not null references auth.users(id) on delete cascade,
 accepted boolean not null default false,
 created_at timestamptz not null default now(),
 primary key(a,b), check(a<b),check(requested_by in(a,b))
);
create table public.aq_parties (
 id uuid primary key default gen_random_uuid(),
 owner_id uuid not null references auth.users(id) on delete cascade,
 name text not null check(char_length(name) between 1 and 60),
 created_at timestamptz not null default now()
);
create table public.aq_party_members (
 party_id uuid not null references public.aq_parties(id) on delete cascade,
 user_id uuid not null references auth.users(id) on delete cascade,
 accepted boolean not null default false,
 primary key(party_id,user_id)
);
create table public.aq_party_votes (
 party_id uuid not null references public.aq_parties(id) on delete cascade,
 user_id uuid not null references auth.users(id) on delete cascade,
 app_id bigint not null check(app_id between 1 and 4294967295),
 choice text not null check(choice in('yes','no','maybe')),
 reason text check(reason in('taste','budget','hardware','time','other')),
 primary key(party_id,user_id,app_id)
);
alter table public.aq_friendships enable row level security;
alter table public.aq_parties enable row level security;
alter table public.aq_party_members enable row level security;
alter table public.aq_party_votes enable row level security;
revoke all on public.aq_friendships,public.aq_parties,public.aq_party_members,public.aq_party_votes from anon,authenticated;
-- All shared data is accessed through explicitly authorized RPCs; private-table policies remain unchanged.
create function public.aq_social_state() returns jsonb language plpgsql stable security definer set search_path='' as $$
declare me uuid:=auth.uid();
begin
 if me is null then raise exception 'Sign in first'; end if;
 return jsonb_build_object(
 'username',(select username from public.profiles where id=me),
 'friends',coalesce((select jsonb_agg(jsonb_build_object('id',p.id,'name',p.display_name,'username',p.username,'accepted',f.accepted,'outgoing',f.requested_by=me)) from public.aq_friendships f join public.profiles p on p.id=case when f.a=me then f.b else f.a end where me in(f.a,f.b)),'[]'::jsonb),
 'parties',coalesce((select jsonb_agg(jsonb_build_object('id',t.id,'name',t.name,'owner',t.owner_id,'accepted',m.accepted)) from public.aq_party_members m join public.aq_parties t on t.id=m.party_id where m.user_id=me),'[]'::jsonb));
end;$$;
create function public.aq_find_user(p_username text) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare me uuid:=auth.uid();
begin
 if me is null then raise exception 'Sign in first'; end if;
 return (select jsonb_build_object('id',id,'username',username,'name',display_name) from public.profiles where username=lower(trim(p_username)) and id<>me);
end;$$;
create function public.aq_friend_action(p_target uuid,p_action text) returns void language plpgsql security definer set search_path='' as $$
declare me uuid:=auth.uid(); lo uuid; hi uuid;
begin
 if me is null or p_target is null or p_target=me then raise exception 'Invalid friend'; end if;
 lo:=least(me,p_target);hi:=greatest(me,p_target);
 if p_action='request' then
 if not exists(select 1 from public.profiles where id=me and username is not null) or not exists(select 1 from public.profiles where id=p_target and username is not null) then raise exception 'Both users need usernames'; end if;
 insert into public.aq_friendships(a,b,requested_by) values(lo,hi,me) on conflict do nothing;
 elsif p_action='accept' then
 update public.aq_friendships set accepted=true where a=lo and b=hi and requested_by=p_target and not accepted;
 if not found then raise exception 'No incoming request'; end if;
 elsif p_action='remove' then delete from public.aq_friendships where a=lo and b=hi;
 else raise exception 'Invalid action'; end if;
end;$$;
create function public.aq_create_party(p_name text) returns uuid language plpgsql security definer set search_path='' as $$
declare me uuid:=auth.uid(); new_id uuid;
begin
 if me is null or not exists(select 1 from public.profiles where id=me and username is not null) then raise exception 'Set a username first'; end if;
 insert into public.aq_parties(owner_id,name) values(me,trim(p_name)) returning id into new_id;
 insert into public.aq_party_members(party_id,user_id,accepted) values(new_id,me,true);
 return new_id;
end;$$;
create function public.aq_party_action(p_party uuid,p_action text,p_target uuid default null) returns void language plpgsql security definer set search_path='' as $$
declare me uuid:=auth.uid(); party_owner uuid;
begin
 if me is null then raise exception 'Sign in first'; end if;
 select owner_id into party_owner from public.aq_parties where id=p_party;
 if not found then raise exception 'Party not found'; end if;
 if p_action='invite' then
 if party_owner<>me or p_target is null or not exists(select 1 from public.aq_friendships where a=least(me,p_target) and b=greatest(me,p_target) and accepted) then raise exception 'Only owners can invite accepted friends'; end if;
 insert into public.aq_party_members(party_id,user_id) values(p_party,p_target) on conflict do nothing;
 elsif p_action='accept' then
 update public.aq_party_members set accepted=true where party_id=p_party and user_id=me;
 if not found then raise exception 'No invitation'; end if;
 elsif p_action='leave' then
 if party_owner=me then raise exception 'Owners must delete their party instead'; end if;
 delete from public.aq_party_votes where party_id=p_party and user_id=me;
 delete from public.aq_party_members where party_id=p_party and user_id=me;
 elsif p_action='remove' then
 if party_owner<>me or p_target is null or p_target=me then raise exception 'Not authorized'; end if;
 delete from public.aq_party_votes where party_id=p_party and user_id=p_target;
 delete from public.aq_party_members where party_id=p_party and user_id=p_target;
 elsif p_action='delete' then
 if party_owner<>me then raise exception 'Only the owner can delete'; end if;
 delete from public.aq_parties where id=p_party;
 else raise exception 'Invalid action'; end if;
end;$$;
create function public.aq_party_snapshot(p_party uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare me uuid:=auth.uid(); owner uuid;
begin
 if me is null or not exists(select 1 from public.aq_party_members where party_id=p_party and user_id=me and accepted) then raise exception 'Join this party first'; end if;
 select owner_id into owner from public.aq_parties where id=p_party;
 return jsonb_build_object(
 'members',coalesce((select jsonb_agg(jsonb_build_object('id',p.id,'name',p.display_name,'username',p.username,'accepted',m.accepted)) from public.aq_party_members m join public.profiles p on p.id=m.user_id where m.party_id=p_party and (m.accepted or owner=me)),'[]'::jsonb),
 'library',coalesce((select jsonb_agg(jsonb_build_object('user_id',l.user_id,'game_key',l.game_key,'platform',l.platform,'hours_played',l.hours_played,'favorite',l.favorite)) from public.user_library l join public.aq_party_members m on m.user_id=l.user_id where m.party_id=p_party and m.accepted),'[]'::jsonb),
 'votes',coalesce((select jsonb_agg(jsonb_build_object('user_id',v.user_id,'app_id',v.app_id,'choice',v.choice,'reason',v.reason)) from public.aq_party_votes v join public.aq_party_members m on m.party_id=v.party_id and m.user_id=v.user_id where v.party_id=p_party and m.accepted),'[]'::jsonb));
end;$$;
create function public.aq_party_vote(p_party uuid,p_app bigint,p_choice text,p_reason text default null) returns void language plpgsql security definer set search_path='' as $$
declare me uuid:=auth.uid();
begin
 if me is null or not exists(select 1 from public.aq_party_members where party_id=p_party and user_id=me and accepted) then raise exception 'Join this party first'; end if;
 insert into public.aq_party_votes(party_id,user_id,app_id,choice,reason) values(p_party,me,p_app,p_choice,p_reason) on conflict(party_id,user_id,app_id) do update set choice=excluded.choice,reason=excluded.reason;
end;$$;
revoke all on function public.aq_social_state(),public.aq_find_user(text),public.aq_friend_action(uuid,text),public.aq_create_party(text),public.aq_party_action(uuid,text,uuid),public.aq_party_snapshot(uuid),public.aq_party_vote(uuid,bigint,text,text) from public,anon,authenticated;
grant execute on function public.aq_social_state(),public.aq_find_user(text),public.aq_friend_action(uuid,text),public.aq_create_party(text),public.aq_party_action(uuid,text,uuid),public.aq_party_snapshot(uuid),public.aq_party_vote(uuid,bigint,text,text) to authenticated;
commit;
