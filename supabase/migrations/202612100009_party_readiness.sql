-- Decision-room compatibility reports and final refinements. Run after 008.
begin;
create table public.aq_session_checks (
 session_id uuid not null,app_id bigint not null,user_id uuid not null references auth.users(id) on delete cascade,
 platform text not null check(char_length(platform) between 1 and 60),
 platform_ok boolean,ram_ok boolean,storage_ok boolean,
 checked_at timestamptz not null default now(),
 primary key(session_id,app_id,user_id),
 foreign key(session_id,app_id) references public.aq_session_games on delete cascade
);
alter table public.aq_session_checks enable row level security;
revoke all on public.aq_session_checks from public,anon,authenticated;
create function public.aq_session_check(p_session uuid,p_app bigint,p_platform text,p_platform_ok boolean,p_ram_ok boolean,p_storage_ok boolean) returns void
language plpgsql security definer set search_path='' as $$
declare me uuid:=auth.uid(); s public.aq_sessions%rowtype;
begin
 select * into s from public.aq_sessions where id=p_session;
 if not found or not public.aq_member(s.party_id) then raise exception 'Session not authorized'; end if;
 if s.status not in('voting','scheduled') then raise exception 'Session closed'; end if;
 insert into public.aq_session_checks(session_id,app_id,user_id,platform,platform_ok,ram_ok,storage_ok)
 values(p_session,p_app,me,p_platform,p_platform_ok,p_ram_ok,p_storage_ok)
 on conflict(session_id,app_id,user_id) do update set platform=excluded.platform,platform_ok=excluded.platform_ok,ram_ok=excluded.ram_ok,storage_ok=excluded.storage_ok,checked_at=now();
end;$$;
create or replace function public.aq_session_state(p_session uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare s public.aq_sessions%rowtype;
begin
 select * into s from public.aq_sessions where id=p_session;
 if not found or not public.aq_member(s.party_id) then raise exception 'Session not authorized'; end if;
 return jsonb_build_object('session',to_jsonb(s),
 'games',coalesce((select jsonb_agg(to_jsonb(g) order by g.app_id) from public.aq_session_games g where session_id=p_session),'[]'::jsonb),
 'votes',coalesce((select jsonb_agg(to_jsonb(v)) from public.aq_session_votes v join public.aq_party_members m on m.party_id=s.party_id and m.user_id=v.user_id and m.accepted where v.session_id=p_session),'[]'::jsonb),
 'rsvp',coalesce((select jsonb_agg(to_jsonb(r)) from public.aq_session_rsvp r join public.aq_party_members m on m.party_id=s.party_id and m.user_id=r.user_id and m.accepted where r.session_id=p_session),'[]'::jsonb),
 'reviews',coalesce((select jsonb_agg(to_jsonb(r)) from public.aq_session_reviews r join public.aq_party_members m on m.party_id=s.party_id and m.user_id=r.user_id and m.accepted where r.session_id=p_session),'[]'::jsonb),
 'checks',coalesce((select jsonb_agg(to_jsonb(c)) from public.aq_session_checks c join public.aq_party_members m on m.party_id=s.party_id and m.user_id=c.user_id and m.accepted where c.session_id=p_session),'[]'::jsonb),
 'wishlist',coalesce((select jsonb_agg(to_jsonb(w)) from public.aq_wishlist w join public.aq_party_members m on m.party_id=s.party_id and m.user_id=w.user_id and m.accepted),'[]'::jsonb));
end;$$;

create or replace function public.aq_session_action(p_session uuid,p_action text,p_app bigint default null,p_name text default null,p_choice text default null,p_reason text default null,p_rating integer default null) returns void
language plpgsql security definer set search_path='' as $$
declare me uuid:=auth.uid(); s public.aq_sessions%rowtype; owner uuid;
begin
 select * into s from public.aq_sessions where id=p_session for update;
 if not found or not public.aq_member(s.party_id) then raise exception 'Session not authorized'; end if;
 select owner_id into owner from public.aq_parties where id=s.party_id;
 if p_action='nominate' then
 if s.status<>'voting' then raise exception 'Voting closed'; end if;
 if (select count(*) from public.aq_session_games where session_id=p_session)>=30 then raise exception 'Maximum 30 nominations'; end if;
 insert into public.aq_session_games values(p_session,p_app,left(trim(p_name),150)) on conflict do nothing;
 elsif p_action='vote' then
 if s.status<>'voting' then raise exception 'Voting closed'; end if;
 insert into public.aq_session_votes values(p_session,p_app,me,p_choice,p_reason) on conflict(session_id,app_id,user_id) do update set choice=excluded.choice,reason=excluded.reason;
 elsif p_action='rsvp' then
 if s.status not in('voting','scheduled') then raise exception 'Session closed'; end if;
 insert into public.aq_session_rsvp values(p_session,me,p_choice) on conflict(session_id,user_id) do update set answer=excluded.answer;
 elsif p_action in('choose','complete','cancel') then
 if me<>s.host_id and me<>owner then raise exception 'Only host or party owner'; end if;
 if p_action='choose' then
 if s.status<>'voting' or not exists(select 1 from public.aq_session_games where session_id=p_session and app_id=p_app) then raise exception 'Choose a nominated game during voting'; end if;
 update public.aq_sessions set winner=p_app,status='scheduled' where id=p_session;
 elsif p_action='complete' then
 if s.status<>'scheduled' then raise exception 'Choose a game first'; end if;
 update public.aq_sessions set status='completed' where id=p_session;
 else
 if s.status not in('voting','scheduled') then raise exception 'Session already closed'; end if;
 update public.aq_sessions set status='cancelled' where id=p_session;
 end if;
 elsif p_action='review' then
 if s.status<>'completed' or s.winner is null then raise exception 'Complete session first'; end if;
 insert into public.aq_session_reviews values(p_session,me,p_rating) on conflict(session_id,user_id) do update set rating=excluded.rating;
 insert into public.aq_party_votes(party_id,user_id,app_id,choice,reason) values(s.party_id,me,s.winner,case when p_rating>=4 then 'yes' when p_rating<=2 then 'no' else 'maybe' end,case when p_rating<=2 then 'taste' else null end) on conflict(party_id,user_id,app_id) do update set choice=excluded.choice,reason=excluded.reason;
 else raise exception 'Unknown action'; end if;
end;$$;

create or replace function public.aq_find_user(p_username text) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare me uuid:=auth.uid();
begin
 if me is null then raise exception 'Sign in first'; end if;
 return (select jsonb_build_object('id',id,'username',username,'name',display_name) from public.profiles where username=lower(trim(p_username)) and id<>me and not public.aq_blocked(me,id));
end;$$;

revoke all on function public.aq_session_check(uuid,bigint,text,boolean,boolean,boolean) from public,anon,authenticated;
grant execute on function public.aq_session_check(uuid,bigint,text,boolean,boolean,boolean) to authenticated;
NOTIFY pgrst,'reload schema';
commit;
