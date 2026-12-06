CREATE OR REPLACE FUNCTION public.restore_hotel_property_backup(p_property_id uuid, p_backup jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  v_table text;
  v_rows jsonb;
  v_set_clause text;
  v_count integer;
  v_total integer := 0;
  v_tables text[] := array[
    'properties','property_settings','property_modules','property_role_permissions','hotel_tables',
    'room_types','rooms','guests','reservations','folios','folio_items','payments',
    'staff_profiles','housekeeping_tasks','inventory_items','rate_plans','vendors',
    'purchase_orders','purchase_order_items','service_catalog','service_orders',
    'maintenance_requests','guest_requests','room_blocks','staff_shifts','lost_and_found',
    'menu_categories','menu_items','menu_modifier_groups','menu_modifier_options',
    'menu_orders','menu_order_items','hotel_intelligence_records','hotel_notifications'
  ];
begin
  if auth.uid() is null then
    raise exception 'Sign in before restoring a property backup';
  end if;
  if not public.has_hotel_role(p_property_id, array['owner']) then
    raise exception 'Only the property owner can restore a backup';
  end if;
  if p_backup is null
     or p_backup->>'format' <> 'hotelos-property-backup'
     or (p_backup->>'version')::integer <> 1
     or p_backup->>'property_id' <> p_property_id::text
     or jsonb_typeof(p_backup->'tables') <> 'object' then
    raise exception 'Backup file is invalid or belongs to a different property';
  end if;

  for v_table in select jsonb_object_keys(p_backup->'tables') loop
    if not (v_table = any(v_tables)) then
      raise exception 'Backup contains an unsupported table: %', v_table;
    end if;
  end loop;

  foreach v_table in array v_tables loop
    v_rows := p_backup->'tables'->v_table;
    if v_rows is null then
      continue;
    end if;
    if jsonb_typeof(v_rows) <> 'array' then
      raise exception 'Backup table % must contain an array', v_table;
    end if;
    v_count := jsonb_array_length(v_rows);
    if v_count = 0 then
      continue;
    end if;

    if v_table = 'properties' then
      if exists(select 1 from jsonb_array_elements(v_rows) x where x->>'id' <> p_property_id::text) then
        raise exception 'Backup property identity does not match the active property';
      end if;
    elsif v_table = 'folio_items' then
      if exists(select 1 from jsonb_array_elements(v_rows) x where not exists(select 1 from public.folios f where f.id=(x->>'folio_id')::uuid and f.property_id=p_property_id)) then
        raise exception 'Backup contains folio items outside this property';
      end if;
    elsif v_table = 'purchase_order_items' then
      if exists(select 1 from jsonb_array_elements(v_rows) x where not exists(select 1 from public.purchase_orders p where p.id=(x->>'purchase_order_id')::uuid and p.property_id=p_property_id)) then
        raise exception 'Backup contains purchase items outside this property';
      end if;
    elsif v_table = 'menu_modifier_options' then
      if exists(select 1 from jsonb_array_elements(v_rows) x where not exists(select 1 from public.menu_modifier_groups g where g.id=(x->>'group_id')::uuid and g.property_id=p_property_id)) then
        raise exception 'Backup contains menu options outside this property';
      end if;
    elsif v_table = 'menu_order_items' then
      if exists(select 1 from jsonb_array_elements(v_rows) x where not exists(select 1 from public.menu_orders o where o.id=(x->>'order_id')::uuid and o.property_id=p_property_id)) then
        raise exception 'Backup contains order items outside this property';
      end if;
    elsif exists(select 1 from jsonb_array_elements(v_rows) x where coalesce(x->>'property_id','') <> p_property_id::text) then
      raise exception 'Backup contains records outside this property in table %', v_table;
    end if;

    select string_agg(format('%I = EXCLUDED.%I', column_name, column_name), ', ')
      into v_set_clause
    from information_schema.columns
    where table_schema='public' and table_name=v_table
      and column_name <> 'id'
      and is_generated='NEVER'
      and is_identity='NO';

    if v_set_clause is null then
      raise exception 'Table % cannot be restored safely', v_table;
    end if;

    execute format(
      'insert into public.%I select * from jsonb_populate_recordset(null::public.%I, $1) on conflict (id) do update set %s',
      v_table, v_table, v_set_clause
    ) using v_rows;

    v_total := v_total + v_count;
  end loop;

  insert into public.admin_activity_log(property_id,actor_id,action,target_type,details)
  values(p_property_id,auth.uid(),'property_backup_restored','property_backup',
    jsonb_build_object('records_merged',v_total,'format_version',1));

  return jsonb_build_object('ok',true,'records_merged',v_total,'mode','merge');
end;
$function$;