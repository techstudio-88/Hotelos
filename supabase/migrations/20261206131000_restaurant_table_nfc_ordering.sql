
create table if not exists public.hotel_tables(
 id uuid primary key default gen_random_uuid(),
 property_id uuid not null references public.properties(id) on delete cascade,
 table_number text not null,
 area text not null default 'Main dining',
 status text not null default 'available' check(status in('available','occupied','reserved','out_of_service')),
 is_active boolean not null default true,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 unique(property_id,table_number)
);
create index if not exists hotel_tables_property_area_idx on public.hotel_tables(property_id,area,table_number);
alter table public.hotel_tables enable row level security;
grant select,insert,update,delete on public.hotel_tables to authenticated;
drop policy if exists "hotel members read dining tables" on public.hotel_tables;
create policy "hotel members read dining tables" on public.hotel_tables for select to authenticated using(public.is_hotel_member(property_id));
drop policy if exists "restaurant teams manage dining tables" on public.hotel_tables;
create policy "restaurant teams manage dining tables" on public.hotel_tables for all to authenticated using(public.has_hotel_role(property_id,array['owner','manager','restaurant'])) with check(public.has_hotel_role(property_id,array['owner','manager','restaurant']));

create or replace function public.create_table_menu_order(
 p_slug text,
 p_table_number text,
 p_guest_name text,
 p_items jsonb,
 p_notes text default null
) returns jsonb
language plpgsql
security definer
set search_path=public
as $$
declare
 v_property uuid;v_table uuid;v_order uuid;v_code text;v_item jsonb;v_menu_item public.menu_items%rowtype;
 v_group record;v_qty integer;v_extra numeric(12,2);v_options jsonb;v_unit numeric(12,2);v_subtotal numeric(12,2):=0;
 v_line numeric(12,2);v_selected_count integer;v_raw_count integer;v_tax_rate numeric(6,3):=0;v_tax numeric(12,2):=0;
begin
 if length(trim(coalesce(p_table_number,'')))<1 then raise exception 'A valid dining table number is required';end if;
 if jsonb_typeof(p_items)<>'array' or jsonb_array_length(p_items)<1 or jsonb_array_length(p_items)>30 then raise exception 'Your bag is empty or contains too many items';end if;
 select p.id into v_property from public.properties p where lower(p.slug)=lower(trim(p_slug)) limit 1;
 if v_property is null then raise exception 'Hotel menu not found';end if;
 if not exists(select 1 from public.property_modules pm where pm.property_id=v_property and pm.module_key='menu' and pm.enabled) then raise exception 'Restaurant ordering is currently unavailable';end if;
 select t.id into v_table from public.hotel_tables t where t.property_id=v_property and lower(t.table_number)=lower(trim(p_table_number)) and t.is_active and t.status<>'out_of_service' limit 1;
 if v_table is null then raise exception 'This table is not active. Please ask a team member for assistance.';end if;
 v_code:='TB-'||upper(substr(replace(gen_random_uuid()::text,'-',''),1,8));
 insert into public.menu_orders(property_id,order_code,guest_name,notes,source)
 values(v_property,v_code,coalesce(nullif(trim(p_guest_name),''),'Table '||trim(p_table_number)),left(coalesce(p_notes,''),1000),'restaurant') returning id into v_order;
 for v_item in select * from jsonb_array_elements(p_items) loop
  select * into v_menu_item from public.menu_items where id=(v_item->>'item_id')::uuid and property_id=v_property and is_available;
  if v_menu_item.id is null then raise exception 'One of the selected menu items is no longer available';end if;
  v_qty:=greatest(1,least(20,coalesce((v_item->>'quantity')::integer,1)));
  v_raw_count:=jsonb_array_length(coalesce(v_item->'options','[]'::jsonb));
  for v_group in select * from public.menu_modifier_groups where menu_item_id=v_menu_item.id and is_active loop
   select count(*) into v_selected_count from jsonb_array_elements(coalesce(v_item->'options','[]'::jsonb)) x
    join public.menu_modifier_options o on o.id=(x->>'option_id')::uuid and o.group_id=v_group.id and o.is_active;
   if v_group.is_required and v_selected_count<greatest(v_group.min_select,1) then raise exception 'Please complete the required choice: %',v_group.name;end if;
   if v_selected_count>v_group.max_select then raise exception 'Too many choices selected for %',v_group.name;end if;
  end loop;
  select coalesce(sum(o.price_delta),0),coalesce(jsonb_agg(jsonb_build_object('id',o.id,'name',o.name,'price_delta',o.price_delta)),'[]'::jsonb)
   into v_extra,v_options from jsonb_array_elements(coalesce(v_item->'options','[]'::jsonb)) x
   join public.menu_modifier_options o on o.id=(x->>'option_id')::uuid and o.is_active
   join public.menu_modifier_groups g on g.id=o.group_id and g.menu_item_id=v_menu_item.id and g.is_active;
  if v_raw_count<>jsonb_array_length(v_options) then raise exception 'One of the selected customisations is not valid';end if;
  v_unit:=v_menu_item.price+v_extra;v_line:=v_unit*v_qty;v_subtotal:=v_subtotal+v_line;
  insert into public.menu_order_items(order_id,menu_item_id,item_name_snapshot,quantity,unit_price,selected_options,line_total)
  values(v_order,v_menu_item.id,v_menu_item.name,v_qty,v_unit,v_options,v_line);
 end loop;
 select coalesce(tax_rate,0) into v_tax_rate from public.property_settings where property_id=v_property;
 v_tax:=round(v_subtotal*v_tax_rate/100,2);
 update public.menu_orders set subtotal=v_subtotal,tax_total=v_tax,total=v_subtotal+v_tax,updated_at=now() where id=v_order;
 return jsonb_build_object('ok',true,'order_id',v_order,'order_code',v_code,'total',v_subtotal+v_tax,'status','received','table_number',trim(p_table_number));
end;
$$;
revoke all on function public.create_table_menu_order(text,text,text,jsonb,text) from public;
grant execute on function public.create_table_menu_order(text,text,text,jsonb,text) to anon,authenticated;
