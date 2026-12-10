-- Decision rooms and scheduling. Run after migration 006.
begin;
create table public.aq_sessions (
 id uuid primary key default gen_random_uuid(),
 party_id uuid not null references public.aq_parties(id) on delete cascade,
 host_id uuid not null references auth.users(id) on delete cascade,
 title text not null check(char_length(title) between 1 and 80),
 starts_at timestamptz not null,
 budget numeric check(budget>=0 and budget<=10000),
 status text not null default 'voting' check(status in('voting','scheduled','completed','cancelled')),
 winner bigint,
 created_at timestamptz not null default now()
);
create table public.aq_session_games (
 session_id uuid not null references public.aq_sessions(id) on delete cascade,
 app_id bigint not null check(app_id between 1 and 4294967295),
 name text not null check(char_length(name) between 1 and 150),
 primary key(session_id,app_id)
);
create table public.aq_session_votes (
 session_id uuid not null,app_id bigint not null,user_id uuid not null references auth.users(id) on delete cascade,
 choice text not null check(choice in('yes','maybe','no')),
 reason text check(reason in('taste','budget','hardware','time','other')),
 primary key(session_id,app_id,user_id),foreign key(session_id,app_id) references public.aq_session_games on delete cascade
);
create table public.aq_session_rsvp (
 session_id uuid not null references public.aq_sessions(id) on delete cascade,
 user_id uuid not null references auth.users(id) on delete cascade,
 answer text not null check(answer in('going','maybe','unavailable')),
 primary key(session_id,user_id)
);
create table public.aq_session_reviews (
 session_id uuid not null references public.aq_sessions(id) on delete cascade,
 user_id uuid not null references auth.users(id) on delete cascade,
 rating integer not null check(rating between 1 and 5),
 primary key(session_id,user_id)
);
create table public.aq_wishlist (
 user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
 app_id bigint not null check(app_id between 1 and 4294967295),
 name text not null check(char_length(name) between 1 and 150),
 primary key(user_id,app_id)
);
alter table public.aq_sessions enable row level security;
alter table public.aq_session_games enable row level security;
alter table public.aq_session_votes enable row level security;
alter table public.aq_session_rsvp enable row level security;
alter table public.aq_session_reviews enable row level security;
alter table public.aq_wishlist enable row level security;
revoke all on public.aq_sessions,public.aq_session_games,public.aq_session_votes,public.aq_session_rsvp,public.aq_session_reviews,public.aq_wishlist from public,anon,authenticated;
grant select,insert,update,delete on public.aq_wishlist to authenticated;
create policy "Own wishlist" on public.aq_wishlist for all to authenticated using (auth.uid()=user_id) with check(auth.uid()=user_id);
create index aq_sessions_party_idx on public.aq_sessions(party_id,starts_at desc);
create function public.aq_member(p_party uuid) returns boolean language sql stable security definer set search_path='' as $$
 select auth.uid() is not null and exists(select 1 from public.aq_party_members where party_id=p_party and user_id=auth.uid() and accepted);
$$;
create function public.aq_sessions_list(p_party uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if not public.aq_member(p_party) then raise exception 'Join party first'; end if;
 return coalesce((select jsonb_agg(to_jsonb(s) order by s.starts_at desc) from (select * from public.aq_sessions where party_id=p_party order by starts_at desc limit 30)s),'[]'::jsonb);
end;$$;
create function public.aq_session_create(p_party uuid,p_title text,p_starts timestamptz,p_budget numeric default null) returns uuid language plpgsql security definer set search_path='' as $$
declare me uuid:=auth.uid(); sid uuid;
begin
 if not public.aq_member(p_party) then raise exception 'Join party first'; end if;
 if p_starts is null or p_starts<now()-interval '5 minutes' then raise exception 'Choose a current or future start time'; end if;
 insert into public.aq_sessions(party_id,host_id,title,starts_at,budget) values(p_party,me,trim(p_title),p_starts,p_budget) returning id into sid;
 insert into public.aq_session_rsvp values(sid,me,'going');
 return sid;
end;$$;
create function public.aq_session_state(p_session uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare s public.aq_sessions%rowtype;
begin
 select * into s from public.aq_sessions where id=p_session;
 if not found or not public.aq_member(s.party_id) then raise exception 'Session not authorized'; end if;
 return jsonb_build_object('session',to_jsonb(s),
 'games',coalesce((select jsonb_agg(to_jsonb(g) order by g.app_id) from public.aq_session_games g where session_id=p_session),'[]'::jsonb),
 'votes',coalesce((select jsonb_agg(to_jsonb(v)) from public.aq_session_votes v join public.aq_party_members m on m.party_id=s.party_id and m.user_id=v.user_id and m.accepted where v.session_id=p_session),'[]'::jsonb),
 'rsvp',coalesce((select jsonb_agg(to_jsonb(r)) from public.aq_session_rsvp r join public.aq_party_members m on m.party_id=s.party_id and m.user_id=r.user_id and m.accepted where r.session_id=p_session),'[]'::jsonb),
 'reviews',coalesce((select jsonb_agg(to_jsonb(r)) from public.aq_session_reviews r join public.aq_party_members m on m.party_id=s.party_id and m.user_id=r.user_id and m.accepted where r.session_id=p_session),'[]'::jsonb),
 'wishlist',coalesce((select jsonb_agg(to_jsonb(w)) from public.aq_wishlist w join public.aq_party_members m on m.party_id=s.party_id and m.user_id=w.user_id and m.accepted),'[]'::jsonb));
end;$$;
create function public.aq_session_action(p_session uuid,p_action text,p_app bigint default null,p_name text default null,p_choice text default null,p_reason text default null,p_rating integer default null) returns void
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
 if p_rating>=4 then insert into public.aq_party_votes(party_id,user_id,app_id,choice,reason) values(s.party_id,me,s.winner,'yes',null) on conflict(party_id,user_id,app_id) do update set choice='yes',reason=null; end if;
 else raise exception 'Unknown action'; end if;
end;$$;
revoke all on function public.aq_member(uuid),public.aq_sessions_list(uuid),public.aq_session_create(uuid,text,timestamptz,numeric),public.aq_session_state(uuid),public.aq_session_action(uuid,text,bigint,text,text,text,integer) from public,anon,authenticated;
grant execute on function public.aq_sessions_list(uuid),public.aq_session_create(uuid,text,timestamptz,numeric),public.aq_session_state(uuid),public.aq_session_action(uuid,text,bigint,text,text,text,integer) to authenticated;
NOTIFY pgrst,'reload schema';
commit;
