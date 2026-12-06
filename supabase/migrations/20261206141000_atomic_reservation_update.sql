-- Safe reservation edits: lock the reservation and target room, then re-check overlap.
create or replace function public.update_reservation(
  p_property_id uuid,
  p_reservation_id uuid,
  p_guest_name text,
  p_room_id uuid,
  p_check_in date,
  p_check_out date
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_guest_id uuid;
  v_old_room_id uuid;
  v_status text;
  v_room_status text;
  v_rate numeric;
  v_code text;
  v_total numeric;
begin
  if auth.uid() is null or not public.has_hotel_role(
    p_property_id, array['owner','manager','front_desk']
  ) then raise exception 'You do not have permission to edit reservations'; end if;
  if length(trim(coalesce(p_guest_name,''))) < 2 then raise exception 'Guest name must contain at least two characters'; end if;
  if p_check_in is null or p_check_out is null or p_check_out <= p_check_in then raise exception 'Check-out must be after check-in'; end if;

  select guest_id, room_id, status, confirmation_code
    into v_guest_id, v_old_room_id, v_status, v_code
    from public.reservations
   where id = p_reservation_id and property_id = p_property_id
   for update;
  if not found then raise exception 'Reservation not found'; end if;
  if v_status in ('cancelled','checked_out','no_show') then raise exception 'Closed reservations cannot be edited'; end if;

  perform 1 from public.rooms
   where property_id = p_property_id and id in (v_old_room_id, p_room_id)
   order by id for update;

  select r.status, coalesce(r.rate_override, rt.base_rate, 0)
    into v_room_status, v_rate
    from public.rooms r left join public.room_types rt on rt.id = r.room_type_id
   where r.id = p_room_id and r.property_id = p_property_id;
  if not found then raise exception 'Room not found for this property'; end if;
  if p_room_id <> v_old_room_id and v_room_status not in ('available','reserved') then
    raise exception 'The selected room is not available';
  end if;

  if exists (
    select 1 from public.reservations other
     where other.property_id = p_property_id and other.room_id = p_room_id
       and other.id <> p_reservation_id
       and other.status not in ('cancelled','checked_out','no_show')
       and other.check_in < p_check_out and other.check_out > p_check_in
  ) then raise exception 'The selected room already has a reservation for these dates'; end if;

  update public.guests set full_name = trim(p_guest_name), updated_at = now()
   where id = v_guest_id and property_id = p_property_id;
  v_total := round(v_rate * (p_check_out - p_check_in), 2);
  update public.reservations
     set room_id = p_room_id, check_in = p_check_in, check_out = p_check_out,
         total_amount = v_total, updated_at = now()
   where id = p_reservation_id and property_id = p_property_id;

  if v_old_room_id is distinct from p_room_id then
    update public.rooms old_room set status = 'available', updated_at = now()
     where old_room.id = v_old_room_id and old_room.property_id = p_property_id
       and not exists (
         select 1 from public.reservations active
          where active.room_id = old_room.id and active.property_id = p_property_id
            and active.status not in ('cancelled','checked_out','no_show')
            and active.check_in <= current_date and active.check_out > current_date
       );
    update public.rooms set status = 'reserved', updated_at = now()
     where id = p_room_id and property_id = p_property_id;
  end if;

  return jsonb_build_object('id',p_reservation_id,'confirmation_code',v_code,'total_amount',v_total);
end;
$$;
revoke all on function public.update_reservation(uuid,uuid,text,uuid,date,date) from public, anon;
grant execute on function public.update_reservation(uuid,uuid,text,uuid,date,date) to authenticated;
