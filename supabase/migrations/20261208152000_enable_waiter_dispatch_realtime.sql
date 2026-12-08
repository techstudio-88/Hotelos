do $$
begin
 if not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='menu_orders') then
  alter publication supabase_realtime add table public.menu_orders;
 end if;
 if not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='waiter_floor_presence') then
  alter publication supabase_realtime add table public.waiter_floor_presence;
 end if;
end $$;