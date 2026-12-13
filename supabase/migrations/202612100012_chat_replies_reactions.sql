-- Run after 011; persistent message replies/reactions.
begin;
alter table public.aq_messages add column if not exists reply_to bigint references public.aq_messages(id) on delete set null;
create table if not exists public.aq_message_reactions (
 message_id bigint not null references public.aq_messages(id) on delete cascade,
 user_id uuid not null references auth.users(id) on delete cascade,
 reaction text not null check(reaction in('like','fire','laugh','ready')),
 primary key(message_id,user_id,reaction)
);
alter table public.aq_message_reactions enable row level security;
revoke all on public.aq_message_reactions from public,anon,authenticated;
create or replace function public.aq_message_visible(p_message bigint,p_peer uuid,p_party uuid) returns boolean
language sql stable security definer set search_path='' as $$
 select public.aq_can_chat(p_peer,p_party) and exists(
 select 1 from public.aq_messages m where m.id=p_message and not public.aq_blocked(auth.uid(),m.sender_id)
 and ((p_party is not null and m.party_id=p_party) or (p_peer is not null and m.party_id is null and ((m.sender_id=auth.uid() and m.recipient_id=p_peer) or (m.sender_id=p_peer and m.recipient_id=auth.uid()))))
 );
$$;
create or replace function public.aq_chat_send_reply(p_body text,p_peer uuid default null,p_party uuid default null,p_reply bigint default null) returns bigint
language plpgsql security definer set search_path='' as $$
declare mid bigint;
begin
 if p_reply is not null and not public.aq_message_visible(p_reply,p_peer,p_party) then raise exception 'Reply target unavailable'; end if;
 mid:=public.aq_chat_send(p_body,p_peer,p_party);
 if p_reply is not null then update public.aq_messages set reply_to=p_reply where id=mid; end if;
 return mid;
end;$$;
create or replace function public.aq_chat_react(p_message bigint,p_reaction text,p_peer uuid default null,p_party uuid default null) returns void
language plpgsql security definer set search_path='' as $$
declare me uuid:=auth.uid();
begin
 if not public.aq_message_visible(p_message,p_peer,p_party) then raise exception 'Message unavailable'; end if;
 if p_reaction is null or p_reaction not in('like','fire','laugh','ready') then raise exception 'Unknown reaction'; end if;
 perform pg_advisory_xact_lock(hashtextextended(me::text||':'||p_message::text||':'||p_reaction,811));
 delete from public.aq_message_reactions where message_id=p_message and user_id=me and reaction=p_reaction;
 if not found then insert into public.aq_message_reactions values(p_message,me,p_reaction) on conflict do nothing; end if;
end;$$;
create or replace function public.aq_chat_read(p_peer uuid default null,p_party uuid default null,p_before bigint default null) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare me uuid:=auth.uid();
begin
 if not public.aq_can_chat(p_peer,p_party) then raise exception 'Chat requires an accepted friendship or party membership'; end if;
 return coalesce((select jsonb_agg(to_jsonb(r) order by r.id) from (
 select m.id,m.sender_id,m.body,m.created_at,coalesce(p.display_name,'Player') as sender_name,m.reply_to,
 case when m.reply_to is not null and public.aq_message_visible(m.reply_to,p_peer,p_party)
 then (select jsonb_build_object('sender',coalesce(u.display_name,'Player'),'body',left(reply.body,160)) from public.aq_messages reply left join public.profiles u on u.id=reply.sender_id where reply.id=m.reply_to) else null end as reply,
 coalesce((select jsonb_agg(to_jsonb(x) order by x.reaction) from (select a.reaction,count(*) as count,bool_or(a.user_id=me) as mine
 from public.aq_message_reactions a where a.message_id=m.id and not public.aq_blocked(me,a.user_id)
 and (p_party is null or exists(select 1 from public.aq_party_members pm where pm.party_id=p_party and pm.user_id=a.user_id and pm.accepted))
 group by a.reaction)x),'[]'::jsonb) as reactions
 from public.aq_messages m left join public.profiles p on p.id=m.sender_id
 where not public.aq_blocked(me,m.sender_id) and (p_before is null or m.id<p_before) and ((p_party is not null and m.party_id=p_party) or (p_peer is not null and m.party_id is null and ((m.sender_id=me and m.recipient_id=p_peer) or (m.sender_id=p_peer and m.recipient_id=me))))
 order by m.id desc limit 50
 ) r),'[]'::jsonb);
end;$$;
create or replace function public.aq_profile_banner(p_target uuid) returns text
language sql stable security definer set search_path='' as $$
 select p.banner_style from public.profiles p where auth.uid() is not null and p.id=p_target and not public.aq_blocked(auth.uid(),p.id)
 and (p.id=auth.uid() or p.preview_visibility='everyone' or (p.preview_visibility='friends' and exists(select 1 from public.aq_friendships f where f.a=least(auth.uid(),p.id) and f.b=greatest(auth.uid(),p.id) and f.accepted)));
$$;
revoke all on function public.aq_message_visible(bigint,uuid,uuid),public.aq_chat_send_reply(text,uuid,uuid,bigint),public.aq_chat_react(bigint,text,uuid,uuid),public.aq_chat_read(uuid,uuid,bigint),public.aq_profile_banner(uuid) from public,anon,authenticated;
grant execute on function public.aq_chat_send_reply(text,uuid,uuid,bigint),public.aq_chat_react(bigint,text,uuid,uuid),public.aq_chat_read(uuid,uuid,bigint),public.aq_profile_banner(uuid) to authenticated;
notify pgrst,'reload schema';
commit;
