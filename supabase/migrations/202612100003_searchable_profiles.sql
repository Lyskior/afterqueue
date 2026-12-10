-- AfterQueue searchable player profiles. Run after 202612100002_social.sql.
begin;
alter table public.profiles add column if not exists preview_visibility text not null default 'private' check(preview_visibility in ('private','friends','everyone'));
alter table public.profiles add column if not exists bio text not null default '' check(char_length(bio)<=240);
create index if not exists aq_username_prefix_idx on public.profiles(username text_pattern_ops) where username is not null;
create or replace function public.aq_search_users(p_query text) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare me uuid:=auth.uid(); q text:=lower(trim(coalesce(p_query,'')));
begin
 if me is null then raise exception 'Sign in first'; end if;
 if char_length(q)<2 or char_length(q)>24 or q !~ '^[a-z0-9_]+$' then return '[]'::jsonb; end if;
 if not exists(select 1 from public.profiles where id=me and username is not null) then raise exception 'Set a username first'; end if;
 return coalesce((select jsonb_agg(to_jsonb(r) order by r.rank,r.username) from (
  select p.id,p.username,p.display_name as name,case when p.username=q then 0 when strpos(p.username,q)=1 then 1 else 2 end as rank,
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
 return jsonb_build_object('id',target.id,'name',target.display_name,'username',target.username,'bio',target.bio,
  'relationship',relationship,'visibility',target.preview_visibility,'library_shared',allowed,
  'library_count',case when allowed then (select count(distinct game_key) from public.user_library where user_id=p_target and game_key ~ '^steam:[0-9]+$') else null end,
  'library',case when allowed then coalesce((select jsonb_agg(to_jsonb(g) order by g.favorite desc,g.hours desc,g.id) from (
   select substring(game_key from 7)::bigint as id,max(hours_played) as hours,bool_or(favorite) as favorite
   from public.user_library where user_id=p_target and game_key ~ '^steam:[0-9]{1,10}$' group by game_key order by bool_or(favorite) desc,max(hours_played) desc,game_key limit 12
  ) g),'[]'::jsonb) else '[]'::jsonb end);
end;$$;
revoke all on function public.aq_search_users(text),public.aq_profile_preview(uuid) from public,anon,authenticated;
grant execute on function public.aq_search_users(text),public.aq_profile_preview(uuid) to authenticated;
commit;
