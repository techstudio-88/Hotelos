create or replace function public.get_guest_wifi_details(p_slug text,p_room_number text,p_confirmation_code text,p_guest_name text)
returns jsonb language plpgsql security definer set search_path=public as $$
declare v_property uuid; v_valid boolean; v_preferences jsonb; v_ssid text; v_password text;
begin
 if length(trim(coalesce(p_room_number,'')))<1 or length(trim(coalesce(p_confirmation_code,'')))<4 or length(trim(coalesce(p_guest_name,'')))<2 then raise exception 'Room number, guest name and booking code are required'; end if;
 select p.id into v_property from public.properties p where lower(p.slug)=lower(trim(p_slug)) and exists(select 1 from public.property_modules pm where pm.property_id=p.id and pm.module_key='menu' and pm.enabled) limit 1;
 if v_property is null then raise exception 'Hotel guest services are unavailable'; end if;
 select true into v_valid from public.reservations r join public.guests g on g.id=r.guest_id join public.rooms rm on rm.id=r.room_id
 where r.property_id=v_property and rm.room_number=trim(p_room_number) and upper(r.confirmation_code)=upper(trim(p_confirmation_code)) and lower(g.full_name)=lower(trim(p_guest_name)) and r.status='checked_in' and current_date>=r.check_in and current_date<r.check_out limit 1;
 if coalesce(v_valid,false) is not true then raise exception 'Stay could not be verified. Check your room, guest name and booking code with the front desk.'; end if;
 select ps.preferences into v_preferences from public.property_settings ps where ps.property_id=v_property limit 1;
 v_ssid:=nullif(trim(coalesce(v_preferences->>'guest_wifi_ssid','')),'');v_password:=nullif(trim(coalesce(v_preferences->>'guest_wifi_password','')),'');
 if v_ssid is null or v_password is null then raise exception 'Guest Wi-Fi details have not been configured by this hotel yet. Please contact the front desk.'; end if;
 return jsonb_build_object('ssid',v_ssid,'password',v_password);
end; $$;
revoke all on function public.get_guest_wifi_details(text,text,text,text) from public;
grant execute on function public.get_guest_wifi_details(text,text,text,text) to anon,authenticated;
