-- Run after migrations 002 and 003.
begin;
alter table public.profiles alter column preview_visibility set default 'everyone';
-- Existing settings are preserved, including intentional private choices.
alter table public.profiles add column if not exists steam_avatar_url text check (steam_avatar_url is null or (char_length(steam_avatar_url)<=500 and steam_avatar_url ~ '^https://avatars\.((akamai|fastly|cloudflare)\.)?steamstatic\.com/[a-zA-Z0-9_./-]+$'));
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
  where p.id<>me and p.username is not null and strpos(p.username,q)>0
  order by rank,p.username limit 8
 ) r),'[]'::jsonb);
end;$$;
create or replace function public.aq_profile_preview(p_target uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare me uuid:=auth.uid(); target public.profiles%rowtype; relationship text:='none'; allowed boolean;
begin
 if me is null then raise exception 'Sign in first'; end if;
 if not exists(select 1 from public.profiles where id=me and username is not null) then raise exception 'Set a username first'; end if;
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

create or replace function public.aq_social_state() returns jsonb language plpgsql stable security definer set search_path='' as $$
declare me uuid:=auth.uid();
begin
 if me is null then raise exception 'Sign in first'; end if;
 return jsonb_build_object(
 'username',(select username from public.profiles where id=me),
 'friends',coalesce((select jsonb_agg(jsonb_build_object('id',p.id,'name',p.display_name,'username',p.username,'avatar_url',p.steam_avatar_url,'accepted',f.accepted,'outgoing',f.requested_by=me)) from public.aq_friendships f join public.profiles p on p.id=case when f.a=me then f.b else f.a end where me in(f.a,f.b)),'[]'::jsonb),
 'parties',coalesce((select jsonb_agg(jsonb_build_object('id',t.id,'name',t.name,'owner',t.owner_id,'accepted',m.accepted)) from public.aq_party_members m join public.aq_parties t on t.id=m.party_id where m.user_id=me),'[]'::jsonb));
end;$$;

create or replace function public.aq_party_snapshot(p_party uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare me uuid:=auth.uid(); owner uuid;
begin
 if me is null or not exists(select 1 from public.aq_party_members where party_id=p_party and user_id=me and accepted) then raise exception 'Join this party first'; end if;
 select owner_id into owner from public.aq_parties where id=p_party;
 return jsonb_build_object(
 'members',coalesce((select jsonb_agg(jsonb_build_object('id',p.id,'name',p.display_name,'username',p.username,'avatar_url',p.steam_avatar_url,'accepted',m.accepted)) from public.aq_party_members m join public.profiles p on p.id=m.user_id where m.party_id=p_party and (m.accepted or owner=me)),'[]'::jsonb),
 'library',coalesce((select jsonb_agg(jsonb_build_object('user_id',l.user_id,'game_key',l.game_key,'platform',l.platform,'hours_played',l.hours_played,'favorite',l.favorite)) from public.user_library l join public.aq_party_members m on m.user_id=l.user_id where m.party_id=p_party and m.accepted),'[]'::jsonb),
 'votes',coalesce((select jsonb_agg(jsonb_build_object('user_id',v.user_id,'app_id',v.app_id,'choice',v.choice,'reason',v.reason)) from public.aq_party_votes v join public.aq_party_members m on m.party_id=v.party_id and m.user_id=v.user_id where v.party_id=p_party and m.accepted),'[]'::jsonb));
end;$$;

revoke all on function public.aq_search_users(text),public.aq_profile_preview(uuid),public.aq_social_state(),public.aq_party_snapshot(uuid) from public,anon,authenticated;
grant execute on function public.aq_search_users(text),public.aq_profile_preview(uuid),public.aq_social_state(),public.aq_party_snapshot(uuid) to authenticated;
commit;
