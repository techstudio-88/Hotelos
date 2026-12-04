-- Give every new HotelOS property a ready-to-use workspace.
create or replace function public.initialize_hotel_property_defaults()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.property_settings(property_id,brand_name)
  values(new.id,new.name)
  on conflict(property_id) do nothing;

  insert into public.property_modules(property_id,module_key,label,enabled,sort_order)
  values
    (new.id,'overview','Overview',true,10),
    (new.id,'reservations','Reservations',true,20),
    (new.id,'rooms','Rooms & room types',true,30),
    (new.id,'front_desk','Front desk',true,40),
    (new.id,'guests','Guest CRM',true,50),
    (new.id,'housekeeping','Housekeeping',true,60),
    (new.id,'maintenance','Maintenance',true,70),
    (new.id,'guest_requests','Guest requests',true,80),
    (new.id,'services','Guest services',true,90),
    (new.id,'folios','Guest folios',true,100),
    (new.id,'staff','Staff & shifts',true,110),
    (new.id,'inventory','Inventory',true,120),
    (new.id,'procurement','Vendors & procurement',true,130),
    (new.id,'rate_plans','Rates & packages',true,140),
    (new.id,'lost_found','Lost & found',true,150),
    (new.id,'reports','Reports & insights',true,160),
    (new.id,'admin','Property customization',true,170)
  on conflict(property_id,module_key) do nothing;

  insert into public.property_role_permissions(
    property_id,role,module_key,can_view,can_create,can_update,can_delete
  )
  select new.id, roles.role, modules.module_key,
    roles.role='manager' or modules.module_key=any(roles.view_modules),
    roles.role='manager' or modules.module_key=any(roles.write_modules),
    roles.role='manager' or modules.module_key=any(roles.write_modules),
    roles.role='manager'
  from (values
    ('manager',array['overview','reservations','rooms','front_desk','guests','housekeeping','maintenance','guest_requests','services','folios','staff','inventory','procurement','rate_plans','lost_found','reports','admin']::text[],array['overview','reservations','rooms','front_desk','guests','housekeeping','maintenance','guest_requests','services','folios','staff','inventory','procurement','rate_plans','lost_found','reports','admin']::text[]),
    ('front_desk',array['overview','reservations','rooms','front_desk','guests','guest_requests','services','folios','reports']::text[],array['reservations','rooms','front_desk','guests','guest_requests','services','folios']::text[]),
    ('housekeeping',array['overview','rooms','housekeeping','guest_requests']::text[],array['housekeeping','guest_requests']::text[]),
    ('finance',array['overview','folios','reports','procurement','reservations']::text[],array['folios','procurement']::text[]),
    ('maintenance',array['overview','rooms','maintenance','inventory','guest_requests']::text[],array['maintenance','inventory','guest_requests']::text[]),
    ('staff',array['overview','guest_requests','services','housekeeping']::text[],array['guest_requests','services','housekeeping']::text[])
  ) as roles(role,view_modules,write_modules)
  cross join (select unnest(array[
    'overview','reservations','rooms','front_desk','guests','housekeeping','maintenance',
    'guest_requests','services','folios','staff','inventory','procurement','rate_plans',
    'lost_found','reports','admin'
  ]::text[]) as module_key) modules
  on conflict(property_id,role,module_key) do nothing;

  return new;
end;
$$;

drop trigger if exists hotel_property_defaults_after_insert on public.properties;
create trigger hotel_property_defaults_after_insert
after insert on public.properties
for each row execute function public.initialize_hotel_property_defaults();

do $$
declare p record;
begin
  for p in select id,name from public.properties loop
    insert into public.property_settings(property_id,brand_name)
    values(p.id,p.name) on conflict(property_id) do nothing;
    insert into public.property_modules(property_id,module_key,label,enabled,sort_order)
    select p.id,x.module_key,x.label,true,x.sort_order
    from (values
      ('overview','Overview',10),('reservations','Reservations',20),('rooms','Rooms & room types',30),
      ('front_desk','Front desk',40),('guests','Guest CRM',50),('housekeeping','Housekeeping',60),
      ('maintenance','Maintenance',70),('guest_requests','Guest requests',80),('services','Guest services',90),
      ('folios','Guest folios',100),('staff','Staff & shifts',110),('inventory','Inventory',120),
      ('procurement','Vendors & procurement',130),('rate_plans','Rates & packages',140),
      ('lost_found','Lost & found',150),('reports','Reports & insights',160),('admin','Property customization',170)
    ) x(module_key,label,sort_order)
    on conflict(property_id,module_key) do nothing;
  end loop;
end;
$$;
