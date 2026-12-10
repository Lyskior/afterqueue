-- Prevent accidental same-name parties per owner; keep all existing data.
-- Can be rerun. Requires social migration 002.
begin;
create or replace function public.aq_create_party(p_name text) returns uuid
language plpgsql security definer set search_path='' as $$
declare me uuid:=auth.uid(); new_id uuid; clean_name text:=trim(coalesce(p_name,'')); name_key text;
begin
 if me is null or not exists(select 1 from public.profiles where id=me and username is not null) then raise exception 'Set a username first'; end if;
 if char_length(clean_name) not between 1 and 60 then raise exception 'Party name must be 1–60 characters'; end if;
 name_key:=lower(regexp_replace(clean_name,'[[:space:]]+',' ','g'));
 -- Serialize creates for this owner, including retries from multiple tabs.
 perform pg_advisory_xact_lock(hashtextextended(me::text,8610));
 select id into new_id from public.aq_parties
 where owner_id=me and lower(regexp_replace(trim(name),'[[:space:]]+',' ','g'))=name_key
 order by created_at asc,id asc limit 1;
 if found then
   insert into public.aq_party_members(party_id,user_id,accepted) values(new_id,me,true)
   on conflict(party_id,user_id) do update set accepted=true;
   return new_id;
 end if;
 insert into public.aq_parties(owner_id,name) values(me,clean_name) returning id into new_id;
 insert into public.aq_party_members(party_id,user_id,accepted) values(new_id,me,true);
 return new_id;
end;$$;
revoke all on function public.aq_create_party(text) from public,anon,authenticated;
grant execute on function public.aq_create_party(text) to authenticated;
notify pgrst,'reload schema';
commit;
