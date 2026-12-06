CREATE OR REPLACE FUNCTION public.get_public_hotel_menu(p_slug text)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
 select jsonb_build_object('property',jsonb_build_object('name',p.name,'city',p.city,'slug',p.slug,'currency',p.currency),
 'categories',case when exists(select 1 from public.property_modules pm where pm.property_id=p.id and pm.module_key='menu' and pm.enabled) then coalesce((select jsonb_agg(jsonb_build_object('id',c.id,'name',c.name,'description',c.description,'cover_image_url',c.cover_image_url,'sort_order',c.sort_order,
 'items',coalesce((select jsonb_agg(jsonb_build_object('id',i.id,'name',i.name,'description',i.description,'price',i.price,'compare_at_price',i.compare_at_price,'media',i.media,'ingredients',i.ingredients,'dietary_tags',i.dietary_tags,'is_featured',i.is_featured,'prep_minutes',i.prep_minutes,'spicy_level',i.spicy_level,
 'modifier_groups',coalesce((select jsonb_agg(jsonb_build_object('id',g.id,'name',g.name,'is_required',g.is_required,'min_select',g.min_select,'max_select',g.max_select,'options',coalesce((select jsonb_agg(jsonb_build_object('id',o.id,'name',o.name,'price_delta',o.price_delta) order by o.sort_order) from public.menu_modifier_options o where o.group_id=g.id and o.is_active),'[]'::jsonb)) order by g.sort_order) from public.menu_modifier_groups g where g.menu_item_id=i.id and g.is_active),'[]'::jsonb)) order by i.is_featured desc,i.sort_order,i.name) from public.menu_items i where i.category_id=c.id and i.is_available),'[]'::jsonb)) order by c.sort_order,c.name) from public.menu_categories c where c.property_id=p.id and c.is_active),'[]'::jsonb) else '[]'::jsonb end)
 from public.properties p where lower(p.slug)=lower(trim(p_slug)) limit 1;
$function$;

CREATE OR REPLACE FUNCTION public.create_guest_menu_order(p_slug text, p_room_number text, p_confirmation_code text, p_guest_name text, p_items jsonb, p_notes text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
 v_property uuid; v_reservation uuid; v_room uuid; v_guest text; v_order uuid; v_code text; v_folio uuid;
 v_item jsonb; v_menu_item public.menu_items%rowtype; v_group record; v_qty integer; v_extra numeric(12,2);
 v_options jsonb; v_unit numeric(12,2); v_subtotal numeric(12,2):=0; v_line numeric(12,2);
 v_selected_count integer; v_raw_count integer; v_tax_rate numeric(6,3):=0; v_tax numeric(12,2):=0;
begin
 select p.id into v_property from public.properties p where lower(p.slug)=lower(trim(p_slug)) limit 1;
 if v_property is null then raise exception 'Hotel menu not found'; end if;
 if not exists(select 1 from public.property_modules pm where pm.property_id=v_property and pm.module_key='menu' and pm.enabled) then raise exception 'Room service is currently unavailable for this hotel'; end if;
 if length(trim(coalesce(p_room_number,'')))<1 or length(trim(coalesce(p_confirmation_code,'')))<4 or length(trim(coalesce(p_guest_name,'')))<2 then
  raise exception 'Room number, booking code and guest name are required';
 end if;
 select r.id,r.room_id,g.full_name into v_reservation,v_room,v_guest
 from public.reservations r join public.guests g on g.id=r.guest_id join public.rooms rm on rm.id=r.room_id
 where r.property_id=v_property and rm.room_number=trim(p_room_number)
  and upper(r.confirmation_code)=upper(trim(p_confirmation_code))
  and lower(g.full_name)=lower(trim(p_guest_name))
  and r.status='checked_in' and current_date>=r.check_in and current_date<r.check_out limit 1;
 if v_reservation is null then raise exception 'Stay could not be verified. Check the room number, guest name and booking code with the front desk.'; end if;
 if jsonb_typeof(p_items)<>'array' or jsonb_array_length(p_items)<1 or jsonb_array_length(p_items)>30 then raise exception 'Your bag is empty or contains too many items'; end if;
 v_code:='RM-'||upper(substr(replace(gen_random_uuid()::text,'-',''),1,8));
 insert into public.menu_orders(property_id,reservation_id,room_id,order_code,guest_name,notes,source)
 values(v_property,v_reservation,v_room,v_code,v_guest,left(coalesce(p_notes,''),1000),'room_service') returning id into v_order;
 for v_item in select * from jsonb_array_elements(p_items) loop
  select * into v_menu_item from public.menu_items where id=(v_item->>'item_id')::uuid and property_id=v_property and is_available;
  if v_menu_item.id is null then raise exception 'One of the selected menu items is no longer available'; end if;
  v_qty:=greatest(1,least(20,coalesce((v_item->>'quantity')::integer,1)));
  v_raw_count:=jsonb_array_length(coalesce(v_item->'options','[]'::jsonb));
  for v_group in select * from public.menu_modifier_groups where menu_item_id=v_menu_item.id and is_active loop
   select count(*) into v_selected_count
   from jsonb_array_elements(coalesce(v_item->'options','[]'::jsonb)) x
   join public.menu_modifier_options o on o.id=(x->>'option_id')::uuid and o.group_id=v_group.id and o.is_active;
   if v_group.is_required and v_selected_count<greatest(v_group.min_select,1) then raise exception 'Please complete the required choice: %',v_group.name; end if;
   if v_selected_count>v_group.max_select then raise exception 'Too many choices selected for %',v_group.name; end if;
  end loop;
  select coalesce(sum(o.price_delta),0),coalesce(jsonb_agg(jsonb_build_object('id',o.id,'name',o.name,'price_delta',o.price_delta)),'[]'::jsonb)
   into v_extra,v_options
   from jsonb_array_elements(coalesce(v_item->'options','[]'::jsonb)) x
   join public.menu_modifier_options o on o.id=(x->>'option_id')::uuid and o.is_active
   join public.menu_modifier_groups g on g.id=o.group_id and g.menu_item_id=v_menu_item.id and g.is_active;
  if v_raw_count<>jsonb_array_length(v_options) then raise exception 'One of the selected customisations is not valid'; end if;
  v_unit:=v_menu_item.price+v_extra; v_line:=v_unit*v_qty; v_subtotal:=v_subtotal+v_line;
  insert into public.menu_order_items(order_id,menu_item_id,item_name_snapshot,quantity,unit_price,selected_options,line_total)
  values(v_order,v_menu_item.id,v_menu_item.name,v_qty,v_unit,v_options,v_line);
 end loop;
 select coalesce(tax_rate,0) into v_tax_rate from public.property_settings where property_id=v_property;
 v_tax:=round(v_subtotal*v_tax_rate/100,2);
 select id into v_folio from public.folios where reservation_id=v_reservation and status='open' order by created_at desc limit 1;
 if v_folio is null then
  insert into public.folios(property_id,reservation_id,folio_number,status,subtotal,tax_total,grand_total)
  values(v_property,v_reservation,'FOL-'||upper(substr(replace(gen_random_uuid()::text,'-',''),1,10)),'open',0,0,0)
  returning id into v_folio;
 end if;
 insert into public.folio_items(folio_id,description,quantity,unit_price,tax_rate)
 select v_folio,item_name_snapshot,quantity,unit_price,v_tax_rate from public.menu_order_items where order_id=v_order;
 update public.folios set subtotal=subtotal+v_subtotal,tax_total=tax_total+v_tax,grand_total=grand_total+v_subtotal+v_tax where id=v_folio;
 update public.menu_orders set folio_id=v_folio,subtotal=v_subtotal,tax_total=v_tax,total=v_subtotal+v_tax,updated_at=now() where id=v_order;
 return jsonb_build_object('ok',true,'order_id',v_order,'order_code',v_code,'total',v_subtotal+v_tax,'status','received','folio_id',v_folio);
end;
$function$;

CREATE OR REPLACE FUNCTION public.get_guest_wifi_details(p_slug text, p_room_number text, p_confirmation_code text, p_guest_name text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_property uuid;
  v_valid boolean;
  v_preferences jsonb;
  v_ssid text;
  v_password text;
begin
  if length(trim(coalesce(p_room_number,''))) < 1
     or length(trim(coalesce(p_confirmation_code,''))) < 4
     or length(trim(coalesce(p_guest_name,''))) < 2 then
    raise exception 'Room number, guest name and booking code are required';
  end if;

  select p.id into v_property
  from public.properties p
  where lower(p.slug)=lower(trim(p_slug))
    and exists (
      select 1 from public.property_modules pm
      where pm.property_id=p.id and pm.module_key='menu' and pm.enabled
    )
  limit 1;

  if v_property is null then
    raise exception 'Hotel guest services are unavailable';
  end if;

  select true into v_valid
  from public.reservations r
  join public.guests g on g.id=r.guest_id
  join public.rooms rm on rm.id=r.room_id
  where r.property_id=v_property
    and rm.room_number=trim(p_room_number)
    and upper(r.confirmation_code)=upper(trim(p_confirmation_code))
    and lower(g.full_name)=lower(trim(p_guest_name))
    and r.status='checked_in'
    and current_date>=r.check_in
    and current_date<r.check_out
  limit 1;

  if coalesce(v_valid,false) is not true then
    raise exception 'Stay could not be verified. Check your room, guest name and booking code with the front desk.';
  end if;

  select ps.preferences into v_preferences
  from public.property_settings ps
  where ps.property_id=v_property
  limit 1;

  v_ssid := nullif(trim(coalesce(v_preferences->>'guest_wifi_ssid','')),'');
  v_password := nullif(trim(coalesce(v_preferences->>'guest_wifi_password','')),'');

  if v_ssid is null or v_password is null then
    raise exception 'Guest Wi-Fi details have not been configured by this hotel yet. Please contact the front desk.';
  end if;

  return jsonb_build_object('ssid',v_ssid,'password',v_password);
end;
$function$;