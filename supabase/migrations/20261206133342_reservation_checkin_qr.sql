create or replace function public.check_in_reservation(p_property_id uuid,p_reservation_id uuid)
returns jsonb
language plpgsql
security invoker
set search_path=public
as $$
declare v_room_id uuid;v_status text;v_room_status text;v_code text;
begin
 if auth.uid() is null or not public.has_hotel_role(p_property_id,array['owner','manager','front_desk']) then
  raise exception 'Front desk permission required';
 end if;
 select room_id,status,confirmation_code into v_room_id,v_status,v_code
 from public.reservations where id=p_reservation_id and property_id=p_property_id for update;
 if not found then raise exception 'Reservation not found'; end if;
 if v_status='checked_in' then return jsonb_build_object('id',p_reservation_id,'confirmation_code',v_code,'status','checked_in','already_checked_in',true); end if;
 if v_status not in('confirmed','reserved') then raise exception 'Only confirmed reservations can be checked in'; end if;
 select status into v_room_status from public.rooms where id=v_room_id and property_id=p_property_id for update;
 if not found then raise exception 'Assigned room no longer exists'; end if;
 if v_room_status not in('available','reserved') then raise exception 'Room is not ready for check-in'; end if;
 update public.reservations set status='checked_in',updated_at=now() where id=p_reservation_id and property_id=p_property_id;
 update public.rooms set status='occupied',updated_at=now() where id=v_room_id and property_id=p_property_id;
 insert into public.audit_logs(property_id,actor_id,action,entity_type,entity_id,details)
 values(p_property_id,auth.uid(),'reservation.checked_in','reservation',p_reservation_id,jsonb_build_object('confirmation_code',v_code));
 return jsonb_build_object('id',p_reservation_id,'confirmation_code',v_code,'status','checked_in','already_checked_in',false);
end; $$;
revoke all on function public.check_in_reservation(uuid,uuid) from public,anon;
grant execute on function public.check_in_reservation(uuid,uuid) to authenticated;