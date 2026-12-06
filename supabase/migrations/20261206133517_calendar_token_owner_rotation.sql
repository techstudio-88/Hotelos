drop policy if exists "owners manage calendar feed tokens" on public.property_calendar_tokens;
create policy "owners read calendar feed tokens" on public.property_calendar_tokens for select to authenticated
using(public.has_hotel_role(property_id,array['owner']));
create policy "owners create calendar feed tokens" on public.property_calendar_tokens for insert to authenticated
with check(public.has_hotel_role(property_id,array['owner']) and created_by=auth.uid());
create policy "owners rotate calendar feed tokens" on public.property_calendar_tokens for update to authenticated
using(public.has_hotel_role(property_id,array['owner']))
with check(public.has_hotel_role(property_id,array['owner']));
