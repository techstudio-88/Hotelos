-- Floor-aware waiter dispatch tracking for HotelOS.
-- Uses explicit staff check-ins/status updates; does not pretend indoor GPS is available.
alter table public.menu_orders
  add column if not exists assigned_waiter_id uuid references auth.users(id) on delete set null,
  add column if not exists service_floor text,
  add column if not exists service_status text not null default 'not_dispatched'
    check (service_status in ('not_dispatched','to_kitchen','preparing','on_the_way','arrived','delivered')),
  add column if not exists service_eta_minutes integer
    check (service_eta_minutes is null or service_eta_minutes between 0 and 240),
  add column if not exists service_updated_at timestamptz;

create index if not exists menu_orders_waiter_dispatch_idx
  on public.menu_orders(property_id,assigned_waiter_id,service_status,created_at desc);

create table if not exists public.waiter_floor_presence (
  id uuid primary key default gen_random_uuid(),
  property_id uuid not null references public.properties(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  current_floor text not null,
  current_area text,
  activity text not null default 'available'
    check (activity in ('available','to_kitchen','collecting_order','on_the_way','at_guest_room','break')),
  eta_minutes integer check (eta_minutes is null or eta_minutes between 0 and 240),
  updated_at timestamptz not null default now(),
  unique(property_id,user_id)
);
create index if not exists waiter_floor_presence_property_idx
  on public.waiter_floor_presence(property_id,updated_at desc);
alter table public.waiter_floor_presence enable row level security;
grant select,insert,update on public.waiter_floor_presence to authenticated;
drop policy if exists "hotel teams read waiter floor presence" on public.waiter_floor_presence;
create policy "hotel teams read waiter floor presence"
  on public.waiter_floor_presence for select to authenticated
  using (public.has_hotel_role(property_id,array['owner','manager','restaurant','kitchen']));
drop policy if exists "waiters update own floor presence" on public.waiter_floor_presence;
create policy "waiters update own floor presence"
  on public.waiter_floor_presence for insert to authenticated
  with check (user_id=(select auth.uid()) and public.has_hotel_role(property_id,array['owner','manager','restaurant']));
drop policy if exists "waiters edit own floor presence" on public.waiter_floor_presence;
create policy "waiters edit own floor presence"
  on public.waiter_floor_presence for update to authenticated
  using (user_id=(select auth.uid()) and public.has_hotel_role(property_id,array['owner','manager','restaurant']))
  with check (user_id=(select auth.uid()) and public.has_hotel_role(property_id,array['owner','manager','restaurant']));
