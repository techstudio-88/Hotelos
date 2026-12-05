-- Keep the customer-facing menu and room-service ordering behind the property's Menu module switch.
-- Turning Menu off in Property Admin hides the public menu and rejects new guest orders.
create or replace function public.get_public_hotel_menu(p_slug text) returns jsonb
language sql stable security definer set search_path=public as $$
 select jsonb_build_object('property',jsonb_build_object('name',p.name,'city',p.city,'slug',p.slug,'currency',p.currency),
 'categories',coalesce((select jsonb_agg(jsonb_build_object('id',c.id,'name',c.name,'description',c.description,'cover_image_url',c.cover_image_url,'sort_order',c.sort_order,
 'items',coalesce((select jsonb_agg(jsonb_build_object('id',i.id,'name',i.name,'description',i.description,'price',i.price,'compare_at_price',i.compare_at_price,'media',i.media,'ingredients',i.ingredients,'dietary_tags',i.dietary_tags,'is_featured',i.is_featured,'prep_minutes',i.prep_minutes,'spicy_level',i.spicy_level,
 'modifier_groups',coalesce((select jsonb_agg(jsonb_build_object('id',g.id,'name',g.name,'is_required',g.is_required,'min_select',g.min_select,'max_select',g.max_select,'options',coalesce((select jsonb_agg(jsonb_build_object('id',o.id,'name',o.name,'price_delta',o.price_delta) order by o.sort_order) from public.menu_modifier_options o where o.group_id=g.id and o.is_active),'[]'::jsonb)) order by g.sort_order) from public.menu_modifier_groups g where g.menu_item_id=i.id and g.is_active),'[]'::jsonb)) order by i.is_featured desc,i.sort_order,i.name) from public.menu_items i where i.category_id=c.id and i.is_available),'[]'::jsonb)) order by c.sort_order,c.name) from public.menu_categories c where c.property_id=p.id and c.is_active),'[]'::jsonb))
 from public.properties p where lower(p.slug)=lower(trim(p_slug)) and exists(select 1 from public.property_modules pm where pm.property_id=p.id and pm.module_key='menu' and pm.enabled) limit 1;
$$;
revoke all on function public.get_public_hotel_menu(text) from public;
grant execute on function public.get_public_hotel_menu(text) to anon,authenticated;

create or replace function public.guard_hotel_menu_module_before_order() returns trigger
language plpgsql security definer set search_path=public as $$
begin
 if not exists(select 1 from public.property_modules pm where pm.property_id=new.property_id and pm.module_key='menu' and pm.enabled) then
  raise exception 'This hotel's customer menu is currently unavailable. Please contact the front desk.';
 end if;
 return new;
end; $$;
revoke all on function public.guard_hotel_menu_module_before_order() from public,anon,authenticated;
drop trigger if exists hotel_menu_module_guard on public.menu_orders;
create trigger hotel_menu_module_guard before insert on public.menu_orders for each row execute function public.guard_hotel_menu_module_before_order();
