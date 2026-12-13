-- Live queue, opted-in activity, invite links, visual customization, and recap.
-- Requires migrations 001–010. Existing records preserved.
begin;
alter table public.profiles add column if not exists banner_style text not null default 'denim' check(banner_style in ('denim','blush','orbit','aurora'));
alter table public.profiles add column if not exists activity_shared boolean not null default false;
alter table public.aq_parties add column if not exists icon_style text not null default 'signal' check(icon_style in ('signal','orbit','bolt','shield','star'));
create table if not exists public.aq_queue (
 user_id uuid primary key references auth.users(id) on delete cascade,
 genre text not null check(char_length(genre)<=60), style text not null check(style in('casual','competitive','either')),
 party_size int not null check(party_size between 2 and 8), minutes int not null check(minutes in(30,60,90,120,180)),
 expires_at timestamptz not null, updated_at timestamptz not null default now()
);
create table if not exists public.aq_activity (
 id bigint generated always as identity primary key, user_id uuid not null references auth.users(id) on delete cascade,
 app_id bigint not null check(app_id between 1 and 4294967295), kind text not null check(kind in('added','favorite','played')),
 created_at timestamptz not null default now()
);
create index if not exists aq_activity_user_time on public.aq_activity(user_id,created_at desc);
create table if not exists public.aq_invite_links (
 party_id uuid primary key references public.aq_parties(id) on delete cascade,
 token uuid unique not null default gen_random_uuid(), expires_at timestamptz not null
);
create table if not exists public.aq_signal_history (
 user_id uuid not null references auth.users(id) on delete cascade, day date not null, tags text[] not null,
 primary key(user_id,day)
);
alter table public.aq_queue enable row level security;
alter table public.aq_activity enable row level security;
alter table public.aq_invite_links enable row level security;
alter table public.aq_signal_history enable row level security;
revoke all on public.aq_queue,public.aq_activity,public.aq_invite_links,public.aq_signal_history from public,anon,authenticated;
create or replace function public.aq_queue_action(p_action text,p_genre text default '',p_style text default 'either',p_size integer default 2,p_minutes integer default 60) returns void
language plpgsql security definer set search_path='' as $$
declare me uuid:=auth.uid();
begin
 if me is null then raise exception 'Sign in first'; end if;
 if p_action='leave' then delete from public.aq_queue where user_id=me; return; end if;
 if p_action<>'join' then raise exception 'Invalid queue action'; end if;
 if not exists(select 1 from public.profiles where id=me and username is not null and preview_visibility='everyone') then raise exception 'Set a username and enable All signed-in players before joining the public queue'; end if;
 insert into public.aq_queue(user_id,genre,style,party_size,minutes,expires_at) values(me,lower(trim(coalesce(p_genre,''))),p_style,p_size,p_minutes,now()+interval '15 minutes')
 on conflict(user_id) do update set genre=excluded.genre,style=excluded.style,party_size=excluded.party_size,minutes=excluded.minutes,expires_at=excluded.expires_at,updated_at=now();
end;$$;
create or replace function public.aq_queue_state() returns jsonb language plpgsql stable security definer set search_path='' as $$
declare me uuid:=auth.uid(); own public.aq_queue%rowtype;
begin
 if me is null then raise exception 'Sign in first'; end if;
 select * into own from public.aq_queue where user_id=me and expires_at>now();
 if not found or not exists(select 1 from public.profiles where id=me and preview_visibility='everyone') then return jsonb_build_object('entry',null,'matches','[]'::jsonb); end if;
 return jsonb_build_object('entry',to_jsonb(own),'matches',coalesce((select jsonb_agg(to_jsonb(r) order by r.score desc,r.id) from (
 select p.id,p.display_name as name,p.username,p.steam_avatar_url as avatar_url,q.genre,q.style,q.party_size,q.minutes,
 coalesce((select array_agg(distinct x order by x) from unnest(coalesce(m.tags,'{}'::text[])) x where x=any(coalesce(s.tags,'{}'::text[]))),'{}'::text[]) as common_tags,
 (case when q.genre=own.genre and q.genre<>'' then 4 else 0 end+case when q.style=own.style then 2 else 0 end+case when q.party_size=own.party_size then 2 else 0 end+least(q.minutes,own.minutes)::numeric/greatest(q.minutes,own.minutes)+coalesce((select count(distinct x) from unnest(coalesce(m.tags,'{}'::text[])) x where x=any(coalesce(s.tags,'{}'::text[]))),0)*.5) as score
 from public.aq_queue q join public.profiles p on p.id=q.user_id and p.preview_visibility='everyone' and p.username is not null
 left join public.aq_player_signals s on s.user_id=q.user_id left join public.aq_player_signals m on m.user_id=me
 where q.user_id<>me and q.expires_at>now() and not public.aq_blocked(me,q.user_id)
 and (own.style='either' or q.style='either' or own.style=q.style)
 and (own.genre='' or q.genre='' or q.genre=own.genre)
 and q.party_size=own.party_size and least(q.minutes,own.minutes)>=30
 order by score desc,p.id limit 20) r),'[]'::jsonb));
end;$$;
create or replace function public.aq_record_activity() returns trigger language plpgsql security definer set search_path='' as $$
declare aid bigint;
begin
 if new.game_key !~ '^steam:[0-9]{1,10}$' then return new; end if;
 if not exists(select 1 from public.profiles where id=new.user_id and activity_shared and preview_visibility<>'private') then return new; end if;
 aid:=substring(new.game_key from 7)::bigint;
 if aid not between 1 and 4294967295 then return new; end if;
 if tg_op='INSERT' then
 insert into public.aq_activity(user_id,app_id,kind) values(new.user_id,aid,'added');
 if new.favorite then insert into public.aq_activity(user_id,app_id,kind) values(new.user_id,aid,'favorite'); end if;
 elsif tg_op='UPDATE' then
 if new.favorite and not old.favorite then insert into public.aq_activity(user_id,app_id,kind) values(new.user_id,aid,'favorite'); end if;
 if new.hours_played>old.hours_played and not exists(select 1 from public.aq_activity a where a.user_id=new.user_id and a.app_id=aid and a.kind='played' and a.created_at>now()-interval '6 hours') then insert into public.aq_activity(user_id,app_id,kind) values(new.user_id,aid,'played'); end if;
 end if;
 return new;
end;$$;
drop trigger if exists aq_library_activity on public.user_library;
create trigger aq_library_activity after insert or update on public.user_library for each row execute function public.aq_record_activity();
create or replace function public.aq_activity_feed() returns jsonb language plpgsql stable security definer set search_path='' as $$
declare me uuid:=auth.uid();
begin
 if me is null then raise exception 'Sign in first'; end if;
 return coalesce((select jsonb_agg(to_jsonb(r) order by r.created_at desc,r.id desc) from (
 select a.id,a.user_id,a.app_id,a.kind,a.created_at,p.display_name as name,p.username,p.steam_avatar_url as avatar_url
 from public.aq_activity a join public.profiles p on p.id=a.user_id and p.activity_shared and p.preview_visibility in('friends','everyone')
 join public.aq_friendships f on f.a=least(me,a.user_id) and f.b=greatest(me,a.user_id) and f.accepted
 where a.created_at>now()-interval '30 days' and not public.aq_blocked(me,a.user_id)
 order by a.created_at desc,a.id desc limit 30) r),'[]'::jsonb);
end;$$;
create or replace function public.aq_party_custom(p_party uuid,p_icon text) returns void language plpgsql security definer set search_path='' as $$
begin
 update public.aq_parties set icon_style=p_icon where id=p_party and owner_id=auth.uid();
 if not found then raise exception 'Only the party owner can customize it'; end if;
end;$$;
create or replace function public.aq_party_invite_link(p_party uuid,p_revoke boolean default false) returns jsonb language plpgsql security definer set search_path='' as $$
declare link public.aq_invite_links%rowtype;
begin
 if not exists(select 1 from public.aq_parties where id=p_party and owner_id=auth.uid()) then raise exception 'Only the party owner can manage invite links'; end if;
 if p_revoke then delete from public.aq_invite_links where party_id=p_party; return null; end if;
 insert into public.aq_invite_links(party_id,token,expires_at) values(p_party,gen_random_uuid(),now()+interval '24 hours') on conflict(party_id) do update set token=excluded.token,expires_at=excluded.expires_at returning * into link;
 return to_jsonb(link);
end;$$;
create or replace function public.aq_invite_preview(p_token uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare me uuid:=auth.uid(); result jsonb;
begin
 if me is null then raise exception 'Sign in first'; end if;
 select jsonb_build_object('id',p.id,'name',p.name,'owner',u.display_name,'members',(select count(*) from public.aq_party_members m where m.party_id=p.id and m.accepted)) into result
 from public.aq_invite_links l join public.aq_parties p on p.id=l.party_id join public.profiles u on u.id=p.owner_id where l.token=p_token and l.expires_at>now() and not public.aq_blocked(me,p.owner_id) and not exists(select 1 from public.aq_party_members m where m.party_id=p.id and m.accepted and public.aq_blocked(me,m.user_id));
 if result is null then raise exception 'Invitation expired or unavailable'; end if; return result;
end;$$;
create or replace function public.aq_invite_join(p_token uuid) returns uuid language plpgsql security definer set search_path='' as $$
declare me uuid:=auth.uid(); pid uuid; info jsonb;
begin
 if me is null or not exists(select 1 from public.profiles where id=me and username is not null) then raise exception 'Set a username before joining'; end if;
 select party_id into pid from public.aq_invite_links where token=p_token and expires_at>now() for update;
 if not found then raise exception 'Invitation expired or unavailable'; end if;
 info:=public.aq_invite_preview(p_token);
 if not exists(select 1 from public.aq_party_members where party_id=pid and user_id=me) and (select count(*) from public.aq_party_members where party_id=pid)>=32 then raise exception 'Party is full'; end if;
 insert into public.aq_party_members(party_id,user_id,accepted) values(pid,me,true) on conflict(party_id,user_id) do update set accepted=true;
 return pid;
end;$$;
create or replace function public.aq_record_signals() returns trigger language plpgsql security definer set search_path='' as $$
begin
 insert into public.aq_signal_history(user_id,day,tags) values(new.user_id,current_date,new.tags) on conflict(user_id,day) do update set tags=excluded.tags;
 delete from public.aq_signal_history where user_id=new.user_id and day<current_date-90;
 return new;
end;$$;
drop trigger if exists aq_signal_history_trigger on public.aq_player_signals;
create trigger aq_signal_history_trigger after insert or update on public.aq_player_signals for each row execute function public.aq_record_signals();
create or replace function public.aq_recap() returns jsonb language plpgsql stable security definer set search_path='' as $$
declare me uuid:=auth.uid();
begin
 if me is null then raise exception 'Sign in first'; end if;
 return jsonb_build_object('added',(select count(distinct game_key) from public.user_library where user_id=me and created_at>now()-interval '7 days'),
 'new_connections',(select count(*) from public.aq_friendships where me in(a,b) and accepted and created_at>now()-interval '7 days'),
 'completed',(select count(*) from public.aq_sessions s join public.aq_session_rsvp r on r.session_id=s.id and r.user_id=me and r.answer='going' where s.status='completed' and s.starts_at>now()-interval '7 days' and s.starts_at<=now() and exists(select 1 from public.aq_party_members m where m.party_id=s.party_id and m.user_id=me and m.accepted)),
 'ratings',(select count(*) from public.aq_session_reviews r join public.aq_sessions s on s.id=r.session_id where r.user_id=me and s.starts_at>now()-interval '7 days' and s.starts_at<=now()),
 'history',coalesce((select jsonb_agg(to_jsonb(h) order by h.day) from (select day,tags from public.aq_signal_history where user_id=me and day>=current_date-7 order by day)h),'[]'::jsonb));
end;$$;
revoke all on function public.aq_queue_action(text,text,text,integer,integer),public.aq_queue_state(),public.aq_record_activity(),public.aq_activity_feed(),public.aq_party_custom(uuid,text),public.aq_party_invite_link(uuid,boolean),public.aq_invite_preview(uuid),public.aq_invite_join(uuid),public.aq_record_signals(),public.aq_recap() from public,anon,authenticated;
grant execute on function public.aq_queue_action(text,text,text,integer,integer),public.aq_queue_state(),public.aq_activity_feed(),public.aq_party_custom(uuid,text),public.aq_party_invite_link(uuid,boolean),public.aq_invite_preview(uuid),public.aq_invite_join(uuid),public.aq_recap() to authenticated;
create or replace function public.aq_party_icon(p_party uuid) returns text language sql stable security definer set search_path='' as $$
select icon_style from public.aq_parties where id=p_party and public.aq_member(p_party);
$$;
revoke all on function public.aq_party_icon(uuid) from public,anon,authenticated;
grant execute on function public.aq_party_icon(uuid) to authenticated;
NOTIFY pgrst,'reload schema';
commit;
