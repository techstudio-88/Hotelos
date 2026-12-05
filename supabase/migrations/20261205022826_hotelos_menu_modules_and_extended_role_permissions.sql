-- Default HotelOS modules and permissions for all workspace roles.
alter table public.property_role_permissions drop constraint if exists property_role_permissions_role_check;
alter table public.property_role_permissions add constraint property_role_permissions_role_check check(role in('manager','front_desk','housekeeping','finance','maintenance','staff','restaurant','kitchen','concierge','hr'));
create or replace function public.initialize_hotel_property_defaults() returns trigger language plpgsql security definer set search_path=public as $$
begin
 insert into public.property_settings(property_id,brand_name) values(new.id,new.name) on conflict(property_id) do nothing;
 insert into public.property_modules(property_id,module_key,label,enabled,sort_order) values
 (new.id,'overview','Overview',true,10),(new.id,'reservations','Reservations',true,20),(new.id,'rooms','Rooms & room types',true,30),(new.id,'front_desk','Front desk',true,40),(new.id,'guests','Guest CRM',true,50),(new.id,'housekeeping','Housekeeping',true,60),(new.id,'maintenance','Maintenance',true,70),(new.id,'guest_requests','Guest requests',true,80),(new.id,'services','Guest services',true,90),(new.id,'folios','Guest folios',true,100),(new.id,'staff','Staff & shifts',true,110),(new.id,'inventory','Inventory',true,120),(new.id,'procurement','Vendors & procurement',true,130),(new.id,'rate_plans','Rates & packages',true,140),(new.id,'lost_found','Lost & found',true,150),(new.id,'reports','Reports & insights',true,160),(new.id,'admin','Property customization',true,170),(new.id,'menu','Menu & room service',true,180),(new.id,'concierge','Concierge & experiences',true,190),(new.id,'hr','People & attendance',true,200) on conflict(property_id,module_key) do nothing;
 insert into public.property_role_permissions(property_id,role,module_key,can_view,can_create,can_update,can_delete)
 select new.id,r.role,m.module_key,r.role='manager' or m.module_key=any(r.view_modules),r.role='manager' or m.module_key=any(r.write_modules),r.role='manager' or m.module_key=any(r.write_modules),r.role='manager'
 from (values
 ('manager',array['overview','reservations','rooms','front_desk','guests','housekeeping','maintenance','guest_requests','services','folios','staff','inventory','procurement','rate_plans','lost_found','reports','admin','menu','concierge','hr']::text[],array['overview','reservations','rooms','front_desk','guests','housekeeping','maintenance','guest_requests','services','folios','staff','inventory','procurement','rate_plans','lost_found','reports','admin','menu','concierge','hr']::text[]),
 ('front_desk',array['overview','reservations','rooms','front_desk','guests','guest_requests','services','folios','reports','menu']::text[],array['reservations','rooms','front_desk','guests','guest_requests','services','folios']::text[]),
 ('housekeeping',array['overview','rooms','housekeeping','guest_requests']::text[],array['housekeeping','guest_requests']::text[]),
 ('finance',array['overview','folios','reports','procurement','reservations']::text[],array['folios','procurement']::text[]),
 ('maintenance',array['overview','rooms','maintenance','inventory','guest_requests']::text[],array['maintenance','inventory','guest_requests']::text[]),
 ('staff',array['overview','guest_requests','services','housekeeping']::text[],array['guest_requests','services','housekeeping']::text[]),
 ('restaurant',array['overview','menu','services','guest_requests']::text[],array['menu','services','guest_requests']::text[]),
 ('kitchen',array['overview','menu','services']::text[],array['menu','services']::text[]),
 ('concierge',array['overview','guests','guest_requests','services','lost_found','concierge']::text[],array['guest_requests','services','lost_found','concierge']::text[]),
 ('hr',array['overview','staff','hr']::text[],array['staff','hr']::text[])
 ) r(role,view_modules,write_modules) cross join (select unnest(array['overview','reservations','rooms','front_desk','guests','housekeeping','maintenance','guest_requests','services','folios','staff','inventory','procurement','rate_plans','lost_found','reports','admin','menu','concierge','hr']::text[]) module_key) m
 on conflict(property_id,role,module_key) do nothing;
 return new;
end;$$;
do $$ declare p record; begin
 for p in select id,name from public.properties loop
  insert into public.property_settings(property_id,brand_name) values(p.id,p.name) on conflict(property_id) do nothing;
  insert into public.property_modules(property_id,module_key,label,enabled,sort_order) select p.id,x.module_key,x.label,true,x.sort_order from (values
  ('overview','Overview',10),('reservations','Reservations',20),('rooms','Rooms & room types',30),('front_desk','Front desk',40),('guests','Guest CRM',50),('housekeeping','Housekeeping',60),('maintenance','Maintenance',70),('guest_requests','Guest requests',80),('services','Guest services',90),('folios','Guest folios',100),('staff','Staff & shifts',110),('inventory','Inventory',120),('procurement','Vendors & procurement',130),('rate_plans','Rates & packages',140),('lost_found','Lost & found',150),('reports','Reports & insights',160),('admin','Property customization',170),('menu','Menu & room service',180),('concierge','Concierge & experiences',190),('hr','People & attendance',200)) x(module_key,label,sort_order) on conflict(property_id,module_key) do nothing;
 end loop;end $$;


do $$ declare p record; begin
 for p in select id from public.properties loop
  insert into public.property_role_permissions(property_id,role,module_key,can_view,can_create,can_update,can_delete)
  select p.id,r.role,m.module_key,r.role='manager' or m.module_key=any(r.view_modules),r.role='manager' or m.module_key=any(r.write_modules),r.role='manager' or m.module_key=any(r.write_modules),r.role='manager'
  from (values
   ('manager',array['overview','reservations','rooms','front_desk','guests','housekeeping','maintenance','guest_requests','services','folios','staff','inventory','procurement','rate_plans','lost_found','reports','admin','menu','concierge','hr']::text[],array['overview','reservations','rooms','front_desk','guests','housekeeping','maintenance','guest_requests','services','folios','staff','inventory','procurement','rate_plans','lost_found','reports','admin','menu','concierge','hr']::text[]),
   ('front_desk',array['overview','reservations','rooms','front_desk','guests','guest_requests','services','folios','reports','menu']::text[],array['reservations','rooms','front_desk','guests','guest_requests','services','folios']::text[]),
   ('housekeeping',array['overview','rooms','housekeeping','guest_requests']::text[],array['housekeeping','guest_requests']::text[]),
   ('finance',array['overview','folios','reports','procurement','reservations']::text[],array['folios','procurement']::text[]),
   ('maintenance',array['overview','rooms','maintenance','inventory','guest_requests']::text[],array['maintenance','inventory','guest_requests']::text[]),
   ('staff',array['overview','guest_requests','services','housekeeping']::text[],array['guest_requests','services','housekeeping']::text[]),
   ('restaurant',array['overview','menu','services','guest_requests']::text[],array['menu','services','guest_requests']::text[]),
   ('kitchen',array['overview','menu','services']::text[],array['menu','services']::text[]),
   ('concierge',array['overview','guests','guest_requests','services','lost_found','concierge']::text[],array['guest_requests','services','lost_found','concierge']::text[]),
   ('hr',array['overview','staff','hr']::text[],array['staff','hr']::text[])
  ) r(role,view_modules,write_modules)
  cross join (select unnest(array['overview','reservations','rooms','front_desk','guests','housekeeping','maintenance','guest_requests','services','folios','staff','inventory','procurement','rate_plans','lost_found','reports','admin','menu','concierge','hr']::text[]) module_key) m
  on conflict(property_id,role,module_key) do nothing;
 end loop;
end $$;
