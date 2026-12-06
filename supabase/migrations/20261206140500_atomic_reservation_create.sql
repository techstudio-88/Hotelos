-- Create a reservation atomically, locking the room to prevent simultaneous double booking.
create or replace function public.create_reservation(
  p_property_id uuid,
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
  v_room_status text;
  v_rate numeric;
  v_guest_id uuid;
  v_reservation_id uuid;
  v_confirmation_code text;
  v_total numeric;
begin
  if auth.uid() is null or not public.has_hotel_role(
    p_property_id,
    array['owner','manager','front_desk']
  ) then
    raise exception 'You do not have permission to create reservations';
  end if;

  if length(trim(coalesce(p_guest_name,''))) < 2 then
    raise exception 'Guest name must contain at least two characters';
  end if;
  if p_check_in is null or p_check_out is null or p_check_out <= p_check_in then
    raise exception 'Check-out must be after check-in';
  end if;

  select r.status, coalesce(r.rate_override, rt.base_rate, 0)
    into v_room_status, v_rate
    from public.rooms r
    left join public.room_types rt on rt.id = r.room_type_id
   where r.id = p_room_id and r.property_id = p_property_id
   for update of r;

  if not found then raise exception 'Room not found for this property'; end if;
  if v_room_status not in ('available','reserved') then
    raise exception 'This room is not available for reservation';
  end if;

  if exists (
    select 1
      from public.reservations existing
     where existing.property_id = p_property_id
       and existing.room_id = p_room_id
       and existing.status not in ('cancelled','checked_out','no_show')
       and existing.check_in < p_check_out
       and existing.check_out > p_check_in
  ) then
    raise exception 'This room already has a reservation for the selected dates';
  end if;

  v_total := round(v_rate * (p_check_out - p_check_in), 2);
  insert into public.guests(property_id, full_name)
  values (p_property_id, trim(p_guest_name))
  returning id into v_guest_id;

  v_confirmation_code := 'HOS-' || upper(substr(encode(gen_random_bytes(8), 'hex'), 1, 8));
  insert into public.reservations(
    property_id, guest_id, room_id, confirmation_code, check_in, check_out,
    status, total_amount, created_by
  )
  values (
    p_property_id, v_guest_id, p_room_id, v_confirmation_code, p_check_in,
    p_check_out, 'confirmed', v_total, auth.uid()
  )
  returning id into v_reservation_id;

  update public.rooms
     set status = 'reserved', updated_at = now()
   where id = p_room_id and property_id = p_property_id;

  return jsonb_build_object(
    'id', v_reservation_id,
    'confirmation_code', v_confirmation_code,
    'total_amount', v_total
  );
end;
$$;

revoke all on function public.create_reservation(uuid,text,uuid,date,date) from public, anon;
grant execute on function public.create_reservation(uuid,text,uuid,date,date) to authenticated;
