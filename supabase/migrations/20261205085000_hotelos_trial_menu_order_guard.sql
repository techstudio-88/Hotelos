-- Enforce subscription state for public room-service order creation.
-- Member-side reads and writes are already gated by is_hotel_member(); this trigger
-- closes the SECURITY DEFINER guest-order path so an expired property cannot accept orders.
create or replace function public.enforce_hotel_subscription_for_menu_order()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if not exists (
    select 1
    from public.hotel_subscriptions hs
    where hs.property_id = new.property_id
      and (
        (hs.status = 'trialing' and coalesce(hs.trial_ends_at, hs.current_period_end) > now())
        or (hs.status = 'active' and (hs.current_period_end is null or hs.current_period_end > now()))
      )
  ) then
    raise exception 'This hotel workspace trial or subscription has expired. Contact the property administrator.';
  end if;

  if not exists (
    select 1 from public.property_modules pm
    where pm.property_id = new.property_id and pm.module_key = 'menu' and pm.enabled = true
  ) then
    raise exception 'The guest menu is currently unavailable for this property.';
  end if;

  return new;
end;
$$;

revoke all on function public.enforce_hotel_subscription_for_menu_order() from public, anon, authenticated;
drop trigger if exists enforce_hotel_subscription_before_menu_order on public.menu_orders;
create trigger enforce_hotel_subscription_before_menu_order
before insert on public.menu_orders
for each row execute function public.enforce_hotel_subscription_for_menu_order();

update public.hotel_subscription_plans
set features = '[
 "Overview","Reservations","Rooms & room types","Front desk","Guest CRM",
 "Housekeeping","Maintenance","Guest requests","Guest services","Guest folios",
 "Staff & shifts","Inventory","Vendors & procurement","Rates & packages",
 "Lost & found","Reports & insights","Property customization","Menu & room service",
 "Concierge & experiences","People & attendance"
]'::jsonb
where code = 'trial';
