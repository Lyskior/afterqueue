-- Presence, genre-based discovery, safety and chat helpers. Run after 007.
begin;
alter table public.profiles add column if not exists steam_import_id text check(steam_import_id is null or steam_import_id ~ '^[0-9]{17}$');
alter table public.profiles add column if not exists steam_synced_at timestamptz;
create table public.aq_player_signals(user_id uuid primary key references auth.users(id) on delete cascade default auth.uid(), tags text[] not null default '{}' check(cardinality(tags)<=24), updated_at timestamptz not null default now());
create table public.aq_presence(user_id uuid primary key references auth.users(id) on delete cascade, looking boolean not null default false,last_seen timestamptz not null default now());
create table public.aq_blocks(blocker uuid not null references auth.users(id) on delete cascade, blocked uuid not null references auth.users(id) on delete cascade,primary key(blocker,blocked),check(blocker<>blocked));
create table public.aq_reports(id bigint generated always as identity primary key, reporter uuid not null references auth.users(id) on delete cascade,target uuid not null references auth.users(id) on delete cascade,reason text not null check(char_length(trim(reason)) between 3 and 1000),created_at timestamptz not null default now(),check(reporter<>target));
create table public.aq_typing(user_id uuid not null references auth.users(id) on delete cascade,kind text not null check(kind in('dm','party')),channel_id uuid not null,expires_at timestamptz not null,primary key(user_id,kind,channel_id));
alter table public.aq_player_signals enable row level security;
alter table public.aq_presence enable row level security;
alter table public.aq_blocks enable row level security;
alter table public.aq_reports enable row level security;
alter table public.aq_typing enable row level security;
revoke all on public.aq_player_signals,public.aq_presence,public.aq_blocks,public.aq_reports,public.aq_typing from public,anon,authenticated;
grant select,insert,update,delete on public.aq_player_signals to authenticated;
create policy "Own signal vector" on public.aq_player_signals for all to authenticated using(auth.uid()=user_id) with check(auth.uid()=user_id);
create function public.aq_blocked(a uuid,b uuid) returns boolean language sql stable security definer set search_path='' as $$
select exists(select 1 from public.aq_blocks x where (x.blocker=a and x.blocked=b) or (x.blocker=b and x.blocked=a));
$$;
create function public.aq_safety_action(p_target uuid,p_action text,p_reason text default null) returns void language plpgsql security definer set search_path='' as $$
declare me uuid:=auth.uid();
begin
 if me is null or p_target is null or p_target=me or not exists(select 1 from public.profiles where id=p_target) then raise exception 'Invalid player'; end if;
 if p_action='block' then
 insert into public.aq_blocks values(me,p_target) on conflict do nothing;
 delete from public.aq_friendships where a=least(me,p_target) and b=greatest(me,p_target);
 elsif p_action='unblock' then delete from public.aq_blocks where blocker=me and blocked=p_target;
 elsif p_action='report' then
 if p_reason is null or char_length(trim(p_reason)) not between 3 and 1000 then raise exception 'Provide a report reason'; end if;
 if (select count(*) from public.aq_reports where reporter=me and created_at>now()-interval '1 hour')>=10 then raise exception 'Report limit reached'; end if;
 insert into public.aq_reports(reporter,target,reason) values(me,p_target,trim(p_reason));
 else raise exception 'Unknown action'; end if;
end;$$;
create function public.aq_heartbeat(p_looking boolean default null) returns void language plpgsql security definer set search_path='' as $$
declare me uuid:=auth.uid();
begin
 if me is null then raise exception 'Sign in first'; end if;
 insert into public.aq_presence values(me,coalesce(p_looking,false),now()) on conflict(user_id) do update set looking=coalesce(p_looking,public.aq_presence.looking),last_seen=now();
end;$$;
create function public.aq_social_extras() returns jsonb language plpgsql stable security definer set search_path='' as $$
declare me uuid:=auth.uid();
begin
 if me is null then raise exception 'Sign in first'; end if;
 return jsonb_build_object('looking',coalesce((select looking from public.aq_presence where user_id=me),false),
 'friends',coalesce((select jsonb_agg(jsonb_build_object('id',p.user_id,'online',p.last_seen>now()-interval '2 minutes','looking',p.looking)) from public.aq_presence p join public.aq_friendships f on f.a=least(me,p.user_id) and f.b=greatest(me,p.user_id) and f.accepted),'[]'::jsonb),
 'blocked',coalesce((select jsonb_agg(jsonb_build_object('id',p.id,'name',p.display_name,'username',p.username)) from public.aq_blocks b join public.profiles p on p.id=b.blocked where b.blocker=me),'[]'::jsonb));
end;$$;
create function public.aq_chat_typing(p_peer uuid default null,p_party uuid default null,p_active boolean default true) returns void language plpgsql security definer set search_path='' as $$
declare me uuid:=auth.uid(); k text:=case when p_party is null then 'dm' else 'party' end;
begin
 if not public.aq_can_chat(p_peer,p_party) then raise exception 'Chat not authorized'; end if;
 if p_active then insert into public.aq_typing values(me,k,coalesce(p_party,p_peer),now()+interval '7 seconds') on conflict(user_id,kind,channel_id) do update set expires_at=excluded.expires_at;
 else delete from public.aq_typing where user_id=me and kind=k and channel_id=coalesce(p_party,p_peer); end if;
end;$$;
create function public.aq_chat_typers(p_peer uuid default null,p_party uuid default null) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare me uuid:=auth.uid();
begin
 if not public.aq_can_chat(p_peer,p_party) then raise exception 'Chat not authorized'; end if;
 return coalesce((select jsonb_agg(p.display_name) from public.aq_typing t join public.profiles p on p.id=t.user_id where t.user_id<>me and t.expires_at>now() and not public.aq_blocked(me,t.user_id) and ((p_peer is not null and t.kind='dm' and t.user_id=p_peer and t.channel_id=me) or (p_party is not null and t.kind='party' and t.channel_id=p_party and exists(select 1 from public.aq_party_members m where m.party_id=p_party and m.user_id=t.user_id and m.accepted)))),'[]'::jsonb);
end;$$;
create function public.aq_chat_common_games(p_peer uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare me uuid:=auth.uid();
begin
 if not public.aq_can_chat(p_peer,null) then raise exception 'Chat not authorized'; end if;
 if not exists(select 1 from public.profiles where id=p_peer and preview_visibility in('friends','everyone')) then return '[]'::jsonb; end if;
 return coalesce((select jsonb_agg(g.id) from (select substring(a.game_key from 7)::bigint as id from public.user_library a join public.user_library b on b.game_key=a.game_key and b.user_id=p_peer where a.user_id=me and a.game_key ~ '^steam:[0-9]{1,10}$' group by a.game_key order by max(a.hours_played+b.hours_played) desc limit 3)g),'[]'::jsonb);
end;$$;
create or replace function public.aq_recommended_friends() returns jsonb language plpgsql stable security definer set search_path='' as $$
declare me uuid:=auth.uid();
begin
 if me is null then raise exception 'Sign in first'; end if;
 if not exists(select 1 from public.profiles where id=me and username is not null) then raise exception 'Set a username first'; end if;
 return coalesce((with own as (
 select game_key,max(1+ln(1+hours_played)+case when favorite then 2 else 0 end) as w from public.user_library where user_id=me and game_key ~ '^steam:[0-9]{1,10}$' group by game_key
 union all select v.game_key,3::numeric from public.game_votes v where v.user_id=me and v.choice='yes' and v.game_key ~ '^steam:[0-9]{1,10}$' and not exists(select 1 from public.user_library l where l.user_id=me and l.game_key=v.game_key)
 ), eligible as (
 select p.id,p.display_name,p.username,p.steam_avatar_url from public.profiles p where p.id<>me and p.username is not null and p.preview_visibility='everyone' and not public.aq_blocked(me,p.id) and not exists(select 1 from public.aq_friendships f where f.a=least(me,p.id) and f.b=greatest(me,p.id))
 ), shared as (
 select l.user_id,l.game_key,max(least(o.w,1+ln(1+l.hours_played)+case when l.favorite then 2 else 0 end)) as w from own o join public.user_library l on l.game_key=o.game_key join eligible e on e.id=l.user_id group by l.user_id,l.game_key
 ), games as (
 select user_id,count(*) as shared_count,sum(w) as strength,(array_agg(substring(game_key from 7)::bigint order by w desc,game_key))[1:4] as game_ids from shared group by user_id
 ), tagmatches as (
 select e.id,coalesce((select array_agg(distinct t order by t) from unnest(coalesce(o.tags,'{}')) t where t=any(coalesce(p.tags,'{}'))),'{}') as common_tags,
 coalesce((select count(distinct t) from unnest(coalesce(o.tags,'{}')||coalesce(p.tags,'{}')) t),0) as union_size
 from eligible e left join public.aq_player_signals p on p.user_id=e.id left join public.aq_player_signals o on o.user_id=me
 ), ranked as (
 select e.*,coalesce(g.shared_count,0) as shared_count,coalesce(g.game_ids,'{}') as game_ids,t.common_tags,
 coalesce(g.strength,0)+6.0*cardinality(t.common_tags)/greatest(t.union_size,1) as strength,
 coalesce(pr.looking,false) and pr.last_seen>now()-interval '2 minutes' as looking
 from eligible e join tagmatches t on t.id=e.id left join games g on g.user_id=e.id left join public.aq_presence pr on pr.user_id=e.id
 where coalesce(g.shared_count,0)>0 or cardinality(t.common_tags)>=2 order by strength desc,e.id limit 16
 ) select jsonb_agg(jsonb_build_object('id',id,'name',display_name,'username',username,'avatar_url',steam_avatar_url,'shared_count',shared_count,'game_ids',game_ids,'common_tags',common_tags,'looking',coalesce(looking,false)) order by strength desc,id) from ranked),'[]'::jsonb);
end;$$;
create or replace function public.aq_search_users(p_query text) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare me uuid:=auth.uid(); q text:=lower(trim(coalesce(p_query,'')));
begin
 if me is null then raise exception 'Sign in first'; end if;
 if char_length(q)<2 or char_length(q)>24 or q !~ '^[a-z0-9_]+$' then return '[]'::jsonb; end if;
 if not exists(select 1 from public.profiles where id=me and username is not null) then raise exception 'Set a username first'; end if;
 return coalesce((select jsonb_agg(to_jsonb(r) order by r.rank,r.username) from (
  select p.id,p.username,p.display_name as name,p.steam_avatar_url as avatar_url,case when p.username=q then 0 when strpos(p.username,q)=1 then 1 else 2 end as rank,
   case when f.accepted then 'friends' when f.requested_by=me then 'outgoing' when f.requested_by=p.id then 'incoming' else 'none' end as relationship
  from public.profiles p left join public.aq_friendships f on f.a=least(me,p.id) and f.b=greatest(me,p.id)
  where p.id<>me and not public.aq_blocked(me,p.id) and p.username is not null and strpos(p.username,q)>0
  order by rank,p.username limit 8
 ) r),'[]'::jsonb);
end;$$;

create or replace function public.aq_profile_preview(p_target uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare me uuid:=auth.uid(); target public.profiles%rowtype; relationship text:='none'; allowed boolean;
begin
 if me is null then raise exception 'Sign in first'; end if;
 if not exists(select 1 from public.profiles where id=me and username is not null) then raise exception 'Set a username first'; end if;
 if public.aq_blocked(me,p_target) then raise exception 'Profile unavailable'; end if;
 select * into target from public.profiles where id=p_target and username is not null;
 if not found then raise exception 'Player not found'; end if;
 select case when accepted then 'friends' when requested_by=me then 'outgoing' else 'incoming' end into relationship from public.aq_friendships where a=least(me,p_target) and b=greatest(me,p_target);
 relationship:=coalesce(relationship,'none');
 allowed:=me=p_target or target.preview_visibility='everyone' or (target.preview_visibility='friends' and relationship='friends');
 return jsonb_build_object('id',target.id,'name',target.display_name,'username',target.username,'bio',target.bio,'avatar_url',target.steam_avatar_url,
  'relationship',relationship,'visibility',target.preview_visibility,'library_shared',allowed,
  'library_count',case when allowed then (select count(distinct game_key) from public.user_library where user_id=p_target and game_key ~ '^steam:[0-9]+$') else null end,
  'library',case when allowed then coalesce((select jsonb_agg(to_jsonb(g) order by g.favorite desc,g.hours desc,g.id) from (
   select substring(game_key from 7)::bigint as id,max(hours_played) as hours,bool_or(favorite) as favorite
   from public.user_library where user_id=p_target and game_key ~ '^steam:[0-9]{1,10}$' group by game_key order by bool_or(favorite) desc,max(hours_played) desc,game_key
  ) g),'[]'::jsonb) else '[]'::jsonb end);
end;$$;


create or replace function public.aq_friend_action(p_target uuid,p_action text) returns void language plpgsql security definer set search_path='' as $$
declare me uuid:=auth.uid(); lo uuid; hi uuid;
begin
 if me is null or p_target is null or p_target=me then raise exception 'Invalid friend'; end if;
 lo:=least(me,p_target);hi:=greatest(me,p_target);
 if p_action in('request','accept') and public.aq_blocked(me,p_target) then raise exception 'Player unavailable'; end if;
 if p_action='request' then
 if not exists(select 1 from public.profiles where id=me and username is not null) or not exists(select 1 from public.profiles where id=p_target and username is not null) then raise exception 'Both users need usernames'; end if;
 insert into public.aq_friendships(a,b,requested_by) values(lo,hi,me) on conflict do nothing;
 elsif p_action='accept' then
 update public.aq_friendships set accepted=true where a=lo and b=hi and requested_by=p_target and not accepted;
 if not found then raise exception 'No incoming request'; end if;
 elsif p_action='remove' then delete from public.aq_friendships where a=lo and b=hi;
 else raise exception 'Invalid action'; end if;
end;$$;

create or replace function public.aq_party_action(p_party uuid,p_action text,p_target uuid default null) returns void language plpgsql security definer set search_path='' as $$
declare me uuid:=auth.uid(); party_owner uuid;
begin
 if me is null then raise exception 'Sign in first'; end if;
 select owner_id into party_owner from public.aq_parties where id=p_party;
 if not found then raise exception 'Party not found'; end if;
 if p_action='invite' then
 if party_owner<>me or p_target is null or public.aq_blocked(me,p_target) or not exists(select 1 from public.aq_friendships where a=least(me,p_target) and b=greatest(me,p_target) and accepted) then raise exception 'Only owners can invite accepted friends'; end if;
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

create or replace function public.aq_can_chat(p_peer uuid,p_party uuid) returns boolean
language sql stable security definer set search_path='' as $$
 select auth.uid() is not null and (
 (p_peer is not null and p_party is null and p_peer<>auth.uid() and not public.aq_blocked(auth.uid(),p_peer) and exists(select 1 from public.aq_friendships where a=least(auth.uid(),p_peer) and b=greatest(auth.uid(),p_peer) and accepted))
 or (p_peer is null and p_party is not null and exists(select 1 from public.aq_party_members where party_id=p_party and user_id=auth.uid() and accepted)));
$$;

create or replace function public.aq_chat_read(p_peer uuid default null,p_party uuid default null,p_before bigint default null) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare me uuid:=auth.uid();
begin
 if not public.aq_can_chat(p_peer,p_party) then raise exception 'Chat requires an accepted friendship or party membership'; end if;
 return coalesce((select jsonb_agg(to_jsonb(r) order by r.id) from (
 select m.id,m.sender_id,m.body,m.created_at,coalesce(p.display_name,'Player') as sender_name
 from public.aq_messages m left join public.profiles p on p.id=m.sender_id
 where not public.aq_blocked(me,m.sender_id) and (p_before is null or m.id<p_before) and ((p_party is not null and m.party_id=p_party) or (p_peer is not null and m.party_id is null and ((m.sender_id=me and m.recipient_id=p_peer) or (m.sender_id=p_peer and m.recipient_id=me))))
 order by m.id desc limit 50
 ) r),'[]'::jsonb);
end;$$;

create or replace function public.aq_chat_notifications() returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare me uuid:=auth.uid();
begin
 if me is null then raise exception 'Sign in first'; end if;
 return coalesce((with channels as (
 select 'dm'::text as kind,p.id as channel_id,p.display_name as name,p.steam_avatar_url as avatar_url
 from public.aq_friendships f join public.profiles p on p.id=case when f.a=me then f.b else f.a end where me in(f.a,f.b) and f.accepted
 union all
 select 'party',p.id,p.name,null::text from public.aq_party_members m join public.aq_parties p on p.id=m.party_id where m.user_id=me and m.accepted
 ), incoming as (
 select c.kind,c.channel_id,c.name,c.avatar_url,m.id,m.created_at,left(m.body,160) as preview,coalesce(p.display_name,'Player') as sender_name
 from channels c join public.aq_messages m on ((c.kind='dm' and m.party_id is null and m.sender_id=c.channel_id and m.recipient_id=me) or (c.kind='party' and m.party_id=c.channel_id and m.sender_id<>me))
 left join public.aq_chat_reads r on r.user_id=me and r.kind=c.kind and r.channel_id=c.channel_id
 left join public.profiles p on p.id=m.sender_id
 where m.id>coalesce(r.last_read_id,0) and not public.aq_blocked(me,m.sender_id)
 ), counts as (
 select kind,channel_id,count(*) as unread,max(id) as latest_id from incoming group by kind,channel_id
 ) select jsonb_agg(jsonb_build_object('kind',i.kind,'id',i.channel_id,'name',i.name,'avatar_url',i.avatar_url,'unread',c.unread,'preview',i.preview,'sender_name',i.sender_name,'created_at',i.created_at) order by i.id desc)
 from counts c join incoming i on i.kind=c.kind and i.channel_id=c.channel_id and i.id=c.latest_id),'[]'::jsonb);
end;$$;

revoke all on function public.aq_blocked(uuid,uuid),public.aq_safety_action(uuid,text,text),public.aq_heartbeat(boolean),public.aq_social_extras(),public.aq_chat_typing(uuid,uuid,boolean),public.aq_chat_typers(uuid,uuid),public.aq_chat_common_games(uuid) from public,anon,authenticated;
grant execute on function public.aq_safety_action(uuid,text,text),public.aq_heartbeat(boolean),public.aq_social_extras(),public.aq_chat_typing(uuid,uuid,boolean),public.aq_chat_typers(uuid,uuid),public.aq_chat_common_games(uuid) to authenticated;
NOTIFY pgrst,'reload schema';
commit;
