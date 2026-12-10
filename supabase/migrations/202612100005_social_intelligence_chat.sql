-- Run after migrations 002 through 004. All chat data remains inaccessible to direct clients.
begin;
create table public.aq_messages (
 id bigint generated always as identity primary key,
 sender_id uuid not null references auth.users(id) on delete cascade,
 recipient_id uuid references auth.users(id) on delete cascade,
 party_id uuid references public.aq_parties(id) on delete cascade,
 body text not null check(char_length(trim(body)) between 1 and 2000),
 created_at timestamptz not null default now(),
 check ((recipient_id is not null and party_id is null and recipient_id<>sender_id) or (recipient_id is null and party_id is not null))
);
alter table public.aq_messages enable row level security;
revoke all on public.aq_messages from anon,authenticated;
create index aq_messages_dm_idx on public.aq_messages(sender_id,recipient_id,id desc) where party_id is null;
create index aq_messages_party_idx on public.aq_messages(party_id,id desc) where party_id is not null;
create index aq_messages_sender_time on public.aq_messages(sender_id,created_at);
create index if not exists aq_library_game_idx on public.user_library(game_key,user_id);
create function public.aq_can_chat(p_peer uuid,p_party uuid) returns boolean
language sql stable security definer set search_path='' as $$
 select auth.uid() is not null and (
 (p_peer is not null and p_party is null and p_peer<>auth.uid() and exists(select 1 from public.aq_friendships where a=least(auth.uid(),p_peer) and b=greatest(auth.uid(),p_peer) and accepted))
 or (p_peer is null and p_party is not null and exists(select 1 from public.aq_party_members where party_id=p_party and user_id=auth.uid() and accepted)));
$$;
create function public.aq_chat_read(p_peer uuid default null,p_party uuid default null,p_before bigint default null) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare me uuid:=auth.uid();
begin
 if not public.aq_can_chat(p_peer,p_party) then raise exception 'Chat requires an accepted friendship or party membership'; end if;
 return coalesce((select jsonb_agg(to_jsonb(r) order by r.id) from (
 select m.id,m.sender_id,m.body,m.created_at,coalesce(p.display_name,'Player') as sender_name
 from public.aq_messages m left join public.profiles p on p.id=m.sender_id
 where (p_before is null or m.id<p_before) and ((p_party is not null and m.party_id=p_party) or (p_peer is not null and m.party_id is null and ((m.sender_id=me and m.recipient_id=p_peer) or (m.sender_id=p_peer and m.recipient_id=me))))
 order by m.id desc limit 50
 ) r),'[]'::jsonb);
end;$$;
create function public.aq_chat_send(p_body text,p_peer uuid default null,p_party uuid default null) returns bigint
language plpgsql security definer set search_path='' as $$
declare me uuid:=auth.uid(); mid bigint;
begin
 if not public.aq_can_chat(p_peer,p_party) then raise exception 'Chat requires an accepted friendship or party membership'; end if;
 if p_body is null or char_length(trim(p_body)) not between 1 and 2000 then raise exception 'Message must be 1–2000 characters'; end if;
 perform pg_advisory_xact_lock(hashtextextended(me::text,42));
 if (select count(*) from public.aq_messages where sender_id=me and created_at>now()-interval '1 minute')>=20 then raise exception 'Too many messages. Try again in a minute.'; end if;
 insert into public.aq_messages(sender_id,recipient_id,party_id,body) values(me,p_peer,p_party,trim(p_body)) returning id into mid;
 return mid;
end;$$;
create function public.aq_recommended_friends() returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare me uuid:=auth.uid();
begin
 if me is null then raise exception 'Sign in first'; end if;
 if not exists(select 1 from public.profiles where id=me and username is not null) then raise exception 'Set a username first'; end if;
 return coalesce((with own as (
 select game_key, max(1+ln(1+hours_played)+case when favorite then 2 else 0 end) as w from public.user_library where user_id=me and game_key ~ '^steam:[0-9]{1,10}$' group by game_key
 union all
 select v.game_key,3::numeric from public.game_votes v where v.user_id=me and v.choice='yes' and v.game_key ~ '^steam:[0-9]{1,10}$' and not exists(select 1 from public.user_library l where l.user_id=me and l.game_key=v.game_key)
 ), shared as (
 select l.user_id,l.game_key, max(least(o.w,1+ln(1+l.hours_played)+case when l.favorite then 2 else 0 end)) as w
 from own o join public.user_library l on l.game_key=o.game_key
 join public.profiles p on p.id=l.user_id and p.preview_visibility='everyone' and p.username is not null
 where l.user_id<>me and not exists(select 1 from public.aq_friendships f where f.a=least(me,l.user_id) and f.b=greatest(me,l.user_id))
 group by l.user_id,l.game_key
 ), ranked as (
 select user_id,count(*) as shared_count,sum(w) as strength,(array_agg(substring(game_key from 7)::bigint order by w desc,game_key))[1:4] as game_ids
 from shared group by user_id order by strength desc,user_id limit 12
 ) select jsonb_agg(jsonb_build_object('id',p.id,'name',p.display_name,'username',p.username,'avatar_url',p.steam_avatar_url,'shared_count',r.shared_count,'game_ids',r.game_ids) order by r.strength desc,p.id) from ranked r join public.profiles p on p.id=r.user_id),'[]'::jsonb);
end;$$;
revoke all on function public.aq_can_chat(uuid,uuid),public.aq_chat_read(uuid,uuid,bigint),public.aq_chat_send(text,uuid,uuid),public.aq_recommended_friends() from public,anon,authenticated;
grant execute on function public.aq_chat_read(uuid,uuid,bigint),public.aq_chat_send(text,uuid,uuid),public.aq_recommended_friends() to authenticated;
commit;
