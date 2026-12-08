drop policy if exists "hotel teams read waiter floor presence" on public.waiter_floor_presence;
create policy "hotel teams read waiter floor presence"
 on public.waiter_floor_presence for select to authenticated
 using (public.has_hotel_role(property_id,array['owner','manager','restaurant','kitchen','staff']));
drop policy if exists "waiters update own floor presence" on public.waiter_floor_presence;
create policy "waiters update own floor presence"
 on public.waiter_floor_presence for insert to authenticated
 with check (user_id=(select auth.uid()) and public.has_hotel_role(property_id,array['owner','manager','restaurant','staff']));
drop policy if exists "waiters edit own floor presence" on public.waiter_floor_presence;
create policy "waiters edit own floor presence"
 on public.waiter_floor_presence for update to authenticated
 using (user_id=(select auth.uid()) and public.has_hotel_role(property_id,array['owner','manager','restaurant','staff']))
 with check (user_id=(select auth.uid()) and public.has_hotel_role(property_id,array['owner','manager','restaurant','staff']));
drop policy if exists "staff read their assigned orders" on public.menu_orders;
create policy "staff read their assigned orders" on public.menu_orders for select to authenticated
 using (assigned_waiter_id=(select auth.uid()) and public.has_hotel_role(property_id,array['staff']));
