-- Run after migration 005. Per-user read cursors, authorized notification summaries.
begin;
create table if not exists public.aq_chat_reads (
 user_id uuid not null references auth.users(id) on delete cascade,
 kind text not null check(kind in ('dm','party')),
 channel_id uuid not null,
 last_read_id bigint not null default 0 check(last_read_id>=0),
 primary key(user_id,kind,channel_id)
);
alter table public.aq_chat_reads enable row level security;
revoke all on public.aq_chat_reads from public,anon,authenticated;
create index if not exists aq_messages_recipient_idx on public.aq_messages(recipient_id,id desc) where party_id is null;
create or replace function public.aq_chat_mark_read(p_last_id bigint,p_peer uuid default null,p_party uuid default null) returns void
language plpgsql security definer set search_path='' as $$
declare me uuid:=auth.uid(); k text:=case when p_party is null then 'dm' else 'party' end; cid uuid:=coalesce(p_party,p_peer); observed bigint;
begin
 if not public.aq_can_chat(p_peer,p_party) then raise exception 'Chat not authorized'; end if;
 select max(m.id) into observed from public.aq_messages m
 where m.id<=p_last_id and ((p_party is not null and m.party_id=p_party) or (p_peer is not null and m.party_id is null and ((m.sender_id=me and m.recipient_id=p_peer) or (m.sender_id=p_peer and m.recipient_id=me))));
 if observed is null then return; end if;
 insert into public.aq_chat_reads(user_id,kind,channel_id,last_read_id) values(me,k,cid,observed)
 on conflict(user_id,kind,channel_id) do update set last_read_id=greatest(public.aq_chat_reads.last_read_id,excluded.last_read_id);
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
 where m.id>coalesce(r.last_read_id,0)
 ), counts as (
 select kind,channel_id,count(*) as unread,max(id) as latest_id from incoming group by kind,channel_id
 ) select jsonb_agg(jsonb_build_object('kind',i.kind,'id',i.channel_id,'name',i.name,'avatar_url',i.avatar_url,'unread',c.unread,'preview',i.preview,'sender_name',i.sender_name,'created_at',i.created_at) order by i.id desc)
 from counts c join incoming i on i.kind=c.kind and i.channel_id=c.channel_id and i.id=c.latest_id),'[]'::jsonb);
end;$$;
revoke all on function public.aq_chat_mark_read(bigint,uuid,uuid),public.aq_chat_notifications() from public,anon,authenticated;
grant execute on function public.aq_chat_mark_read(bigint,uuid,uuid),public.aq_chat_notifications() to authenticated;
NOTIFY pgrst, 'reload schema';
commit;
