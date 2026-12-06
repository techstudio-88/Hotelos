create table if not exists public.property_calendar_tokens(
 id uuid primary key default gen_random_uuid(),
 property_id uuid not null references public.properties(id) on delete cascade,
 token_hash text not null,
 created_by uuid not null references auth.users(id),
 created_at timestamptz not null default now(),
 revoked_at timestamptz
);
create index if not exists property_calendar_tokens_active_idx on public.property_calendar_tokens(property_id,revoked_at);
alter table public.property_calendar_tokens enable row level security;
grant select,insert,update on public.property_calendar_tokens to authenticated;
create policy "owners manage calendar feed tokens" on public.property_calendar_tokens for all to authenticated
using(public.has_hotel_role(property_id,array['owner']))
with check(public.has_hotel_role(property_id,array['owner']) and created_by=auth.uid());
create or replace function public.rotate_property_calendar_token(p_property_id uuid)
returns text language plpgsql security invoker set search_path=public as $$
declare token_value text:=encode(gen_random_bytes(32),'hex');
begin
 if auth.uid() is null or not public.has_hotel_role(p_property_id,array['owner']) then raise exception 'Owner permission required'; end if;
 update public.property_calendar_tokens set revoked_at=now() where property_id=p_property_id and revoked_at is null;
 insert into public.property_calendar_tokens(property_id,token_hash,created_by)
 values(p_property_id,encode(sha256(convert_to(token_value,'utf8')),'hex'),auth.uid());
 insert into public.audit_logs(property_id,actor_id,action,entity_type,details)
 values(p_property_id,auth.uid(),'calendar_feed.token_rotated','property_calendar_tokens','{}'::jsonb);
 return token_value;
end; $$;
revoke all on function public.rotate_property_calendar_token(uuid) from public,anon;
grant execute on function public.rotate_property_calendar_token(uuid) to authenticated;