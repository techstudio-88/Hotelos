create or replace function public.save_property_upi_id(p_property_id uuid,p_upi_id text)
returns boolean
language plpgsql
security definer
set search_path=public
as $$
begin
 if auth.uid() is null or not public.has_hotel_role(p_property_id,array['owner']) then
  raise exception 'Owner permission required';
 end if;
 if p_upi_id is null or trim(p_upi_id)!~'^[A-Za-z0-9._-]{2,100}@[A-Za-z0-9]{2,40}$' then
  raise exception 'Enter a valid merchant UPI ID';
 end if;
 insert into public.property_payment_settings(property_id,upi_id)
 values(p_property_id,lower(trim(p_upi_id)))
 on conflict(property_id) do update set upi_id=excluded.upi_id,updated_at=now();
 insert into public.audit_logs(property_id,actor_id,action,entity_type,details)
 values(p_property_id,auth.uid(),'payment.merchant_upi_updated','property_payment_settings','{}'::jsonb);
 return true;
end;
$$;
revoke all on function public.save_property_upi_id(uuid,text) from public,anon;
grant execute on function public.save_property_upi_id(uuid,text) to authenticated;

create or replace function public.get_property_upi_id(p_property_id uuid)
returns text
language plpgsql
stable
security definer
set search_path=public
as $$
declare result text;
begin
 if auth.uid() is null or not public.has_hotel_role(p_property_id,array['owner','manager','front_desk','finance']) then
  raise exception 'Property payment access required';
 end if;
 select upi_id into result from public.property_payment_settings where property_id=p_property_id;
 return result;
end;
$$;
revoke all on function public.get_property_upi_id(uuid) from public,anon;
grant execute on function public.get_property_upi_id(uuid) to authenticated;
