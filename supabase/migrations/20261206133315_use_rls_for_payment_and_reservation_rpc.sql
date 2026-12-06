grant select,insert,update on public.property_payment_settings to authenticated;

drop policy if exists "finance reads payment settings" on public.property_payment_settings;
create policy "property finance reads payment settings"
on public.property_payment_settings for select to authenticated
using (public.has_hotel_role(property_id,array['owner','manager','finance','front_desk']));

create policy "owners insert payment settings"
on public.property_payment_settings for insert to authenticated
with check (public.has_hotel_role(property_id,array['owner']));

create policy "owners update payment settings"
on public.property_payment_settings for update to authenticated
using (public.has_hotel_role(property_id,array['owner']))
with check (public.has_hotel_role(property_id,array['owner']));

create or replace function public.get_property_upi_id(p_property_id uuid)
returns text language plpgsql stable security invoker set search_path=public as $$
declare result text;
begin
 if auth.uid() is null or not public.has_hotel_role(p_property_id,array['owner','manager','front_desk','finance']) then
  raise exception 'Property payment access required';
 end if;
 select upi_id into result from public.property_payment_settings where property_id=p_property_id;
 return result;
end; $$;

create or replace function public.save_property_upi_id(p_property_id uuid,p_upi_id text)
returns boolean language plpgsql security invoker set search_path=public as $$
begin
 if auth.uid() is null or not public.has_hotel_role(p_property_id,array['owner']) then raise exception 'Owner permission required'; end if;
 if p_upi_id is null or trim(p_upi_id)!~'^[A-Za-z0-9._-]{2,100}@[A-Za-z0-9]{2,40}$' then raise exception 'Enter a valid merchant UPI ID'; end if;
 insert into public.property_payment_settings(property_id,upi_id)
 values(p_property_id,lower(trim(p_upi_id)))
 on conflict(property_id) do update set upi_id=excluded.upi_id,updated_at=now();
 insert into public.audit_logs(property_id,actor_id,action,entity_type,details)
 values(p_property_id,auth.uid(),'payment.merchant_upi_updated','property_payment_settings','{}'::jsonb);
 return true;
end; $$;

create or replace function public.rotate_payment_webhook_secret(p_property_id uuid)
returns text language plpgsql security invoker set search_path=public as $$
declare s text := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
begin
 if auth.uid() is null or not public.has_hotel_role(p_property_id,array['owner']) then raise exception 'Owner permission required'; end if;
 insert into public.property_payment_settings(property_id,webhook_secret_hash)
 values(p_property_id,encode(sha256(convert_to(s,'utf8')),'hex'))
 on conflict(property_id) do update set webhook_secret_hash=excluded.webhook_secret_hash,updated_at=now();
 insert into public.audit_logs(property_id,actor_id,action,entity_type,details)
 values(p_property_id,auth.uid(),'payment.webhook_secret_rotated','property_payment_settings','{}'::jsonb);
 return s;
end; $$;

create or replace function public.create_reservation(
 p_property_id uuid,p_guest_name text,p_room_id uuid,p_check_in date,p_check_out date
) returns jsonb language plpgsql security invoker set search_path=public as $$
declare v_room_status text;v_rate numeric;v_guest_id uuid;v_reservation_id uuid;v_code text;v_total numeric;
begin
 if auth.uid() is null or not public.has_hotel_role(p_property_id,array['owner','manager','front_desk']) then raise exception 'You do not have permission to create reservations'; end if;
 if length(trim(coalesce(p_guest_name,'')))<2 then raise exception 'Guest name must contain at least two characters'; end if;
 if p_check_in is null or p_check_out is null or p_check_out<=p_check_in then raise exception 'Check-out must be after check-in'; end if;
 select r.status,coalesce(r.rate_override,rt.base_rate,0) into v_room_status,v_rate
 from public.rooms r left join public.room_types rt on rt.id=r.room_type_id where r.id=p_room_id and r.property_id=p_property_id for update of r;
 if not found then raise exception 'Room not found for this property'; end if;
 if v_room_status not in('available','reserved') then raise exception 'This room is not available for reservation'; end if;
 if exists(select 1 from public.reservations x where x.property_id=p_property_id and x.room_id=p_room_id and x.status not in('cancelled','checked_out','no_show') and x.check_in<p_check_out and x.check_out>p_check_in) then raise exception 'This room already has a reservation for the selected dates'; end if;
 v_total:=round(v_rate*(p_check_out-p_check_in),2);
 insert into public.guests(property_id,full_name) values(p_property_id,trim(p_guest_name)) returning id into v_guest_id;
 v_code:='HOS-'||upper(substr(encode(gen_random_bytes(8),'hex'),1,8));
 insert into public.reservations(property_id,guest_id,room_id,confirmation_code,check_in,check_out,status,total_amount,created_by)
 values(p_property_id,v_guest_id,p_room_id,v_code,p_check_in,p_check_out,'confirmed',v_total,auth.uid()) returning id into v_reservation_id;
 update public.rooms set status='reserved',updated_at=now() where id=p_room_id and property_id=p_property_id;
 return jsonb_build_object('id',v_reservation_id,'confirmation_code',v_code,'total_amount',v_total);
end; $$;

create or replace function public.update_reservation(
 p_property_id uuid,p_reservation_id uuid,p_guest_name text,p_room_id uuid,p_check_in date,p_check_out date
) returns jsonb language plpgsql security invoker set search_path=public as $$
declare v_guest_id uuid;v_old_room_id uuid;v_status text;v_room_status text;v_rate numeric;v_code text;v_total numeric;
begin
 if auth.uid() is null or not public.has_hotel_role(p_property_id,array['owner','manager','front_desk']) then raise exception 'You do not have permission to edit reservations'; end if;
 if length(trim(coalesce(p_guest_name,'')))<2 then raise exception 'Guest name must contain at least two characters'; end if;
 if p_check_in is null or p_check_out is null or p_check_out<=p_check_in then raise exception 'Check-out must be after check-in'; end if;
 select guest_id,room_id,status,confirmation_code into v_guest_id,v_old_room_id,v_status,v_code from public.reservations where id=p_reservation_id and property_id=p_property_id for update;
 if not found then raise exception 'Reservation not found'; end if;
 if v_status in('cancelled','checked_out','no_show') then raise exception 'Closed reservations cannot be edited'; end if;
 perform 1 from public.rooms where property_id=p_property_id and id in(v_old_room_id,p_room_id) order by id for update;
 select r.status,coalesce(r.rate_override,rt.base_rate,0) into v_room_status,v_rate from public.rooms r left join public.room_types rt on rt.id=r.room_type_id where r.id=p_room_id and r.property_id=p_property_id;
 if not found then raise exception 'Room not found for this property'; end if;
 if p_room_id<>v_old_room_id and v_room_status not in('available','reserved') then raise exception 'The selected room is not available'; end if;
 if exists(select 1 from public.reservations x where x.property_id=p_property_id and x.room_id=p_room_id and x.id<>p_reservation_id and x.status not in('cancelled','checked_out','no_show') and x.check_in<p_check_out and x.check_out>p_check_in) then raise exception 'The selected room already has a reservation for these dates'; end if;
 update public.guests set full_name=trim(p_guest_name),updated_at=now() where id=v_guest_id and property_id=p_property_id;
 v_total:=round(v_rate*(p_check_out-p_check_in),2);
 update public.reservations set room_id=p_room_id,check_in=p_check_in,check_out=p_check_out,total_amount=v_total,updated_at=now() where id=p_reservation_id and property_id=p_property_id;
 if v_old_room_id is distinct from p_room_id then
  update public.rooms old_room set status='available',updated_at=now() where old_room.id=v_old_room_id and old_room.property_id=p_property_id
  and not exists(select 1 from public.reservations active where active.room_id=old_room.id and active.property_id=p_property_id and active.status not in('cancelled','checked_out','no_show') and active.check_in<=current_date and active.check_out>current_date);
  update public.rooms set status='reserved',updated_at=now() where id=p_room_id and property_id=p_property_id;
 end if;
 return jsonb_build_object('id',p_reservation_id,'confirmation_code',v_code,'total_amount',v_total);
end; $$;

create or replace function public.hotelos_check_webhook_secret(p_property_id uuid,p_secret text)
returns boolean language sql stable security invoker set search_path=public as $$
 select coalesce((select webhook_secret_hash=encode(sha256(convert_to(coalesce(p_secret,''),'utf8')),'hex')
 from public.property_payment_settings where property_id=p_property_id and auto_verify),false);
$$;
create or replace function public.hotelos_auto_match_payments(p_property_id uuid)
returns integer language plpgsql security invoker set search_path=public as $$
declare r record;n integer:=0;
begin
 for r in
  select c.id as credit_id,candidate.submission_id,candidate.payment_id,c.utr
  from public.payment_bank_credits c
  cross join lateral (
   select (array_agg(s.id))[1] submission_id,(array_agg(s.payment_id))[1] payment_id
   from public.payment_submissions s join public.payments p on p.id=s.payment_id and p.property_id=c.property_id
   where upper(trim(s.utr))=upper(trim(c.utr)) and s.status='pending_review' and p.status in('pending','under_review')
   and p.amount=c.amount and c.received_at>=p.created_at-interval '5 minutes' and c.received_at<=p.created_at+interval '45 minutes'
   having count(*)=1
  ) candidate
  where c.property_id=p_property_id and c.status='unmatched'
  for update of c skip locked
 loop
  update public.payment_submissions set status='approved',reviewed_at=now(),review_note='Auto-verified from bank credit alert' where id=r.submission_id and status='pending_review';
  if not found then continue; end if;
  update public.payments set status='paid',paid_at=now(),gateway_transaction_id=coalesce(gateway_transaction_id,r.utr)
   where id=r.payment_id and property_id=p_property_id and status in('pending','under_review');
  if not found then update public.payment_submissions set status='pending_review',reviewed_at=null,review_note=null where id=r.submission_id;continue;end if;
  update public.payment_bank_credits set status='matched',matched_submission_id=r.submission_id where id=r.credit_id and status='unmatched';
  insert into public.audit_logs(property_id,actor_id,action,entity_type,entity_id,details) values(p_property_id,null,'payment.auto_verified','payment_submission',r.submission_id,jsonb_build_object('payment_id',r.payment_id,'credit_id',r.credit_id));
  n:=n+1;
 end loop;
 return n;
end; $$;

revoke all on function public.hotelos_check_webhook_secret(uuid,text) from public,anon,authenticated;
grant execute on function public.hotelos_check_webhook_secret(uuid,text) to service_role;
revoke all on function public.hotelos_auto_match_payments(uuid) from public,anon,authenticated;
grant execute on function public.hotelos_auto_match_payments(uuid) to service_role;
