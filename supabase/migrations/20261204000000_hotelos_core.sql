create extension if not exists pgcrypto;

create table if not exists public.properties (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  property_type text not null default 'hotel',
  star_rating integer not null default 4 check (star_rating between 1 and 5),
  timezone text not null default 'Asia/Kolkata',
  currency text not null default 'INR',
  address text,
  city text,
  state text,
  country text not null default 'India',
  phone text,
  email text,
  owner_id uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.hotel_members (
  id uuid primary key default gen_random_uuid(),
  property_id uuid not null references public.properties(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('owner','manager','front_desk','housekeeping','finance','maintenance','staff')),
  display_name text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  unique(property_id,user_id)
);

create table if not exists public.room_types (
  id uuid primary key default gen_random_uuid(),
  property_id uuid not null references public.properties(id) on delete cascade,
  name text not null,
  description text,
  max_occupancy integer not null default 2 check (max_occupancy > 0),
  base_rate numeric(12,2) not null default 0 check (base_rate >= 0),
  amenities text[] not null default '{}',
  created_at timestamptz not null default now(),
  unique(property_id,name)
);

create table if not exists public.rooms (
  id uuid primary key default gen_random_uuid(),
  property_id uuid not null references public.properties(id) on delete cascade,
  room_type_id uuid references public.room_types(id) on delete set null,
  room_number text not null,
  floor text,
  status text not null default 'available' check (status in ('available','occupied','reserved','cleaning','maintenance','out_of_service')),
  rate_override numeric(12,2) check (rate_override is null or rate_override >= 0),
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(property_id,room_number)
);

create table if not exists public.guests (
  id uuid primary key default gen_random_uuid(),
  property_id uuid not null references public.properties(id) on delete cascade,
  full_name text not null,
  email text,
  phone text,
  nationality text,
  id_type text,
  id_last_four text,
  preferences text,
  vip boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.reservations (
  id uuid primary key default gen_random_uuid(),
  property_id uuid not null references public.properties(id) on delete cascade,
  guest_id uuid not null references public.guests(id) on delete restrict,
  room_id uuid references public.rooms(id) on delete set null,
  confirmation_code text not null,
  source text not null default 'direct',
  status text not null default 'confirmed' check (status in ('inquiry','pending','confirmed','checked_in','checked_out','cancelled','no_show')),
  check_in date not null,
  check_out date not null,
  adults integer not null default 1 check (adults > 0),
  children integer not null default 0 check (children >= 0),
  total_amount numeric(12,2) not null default 0 check (total_amount >= 0),
  special_requests text,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (check_out > check_in),
  unique(property_id,confirmation_code)
);

create table if not exists public.folios (
  id uuid primary key default gen_random_uuid(),
  property_id uuid not null references public.properties(id) on delete cascade,
  reservation_id uuid not null references public.reservations(id) on delete cascade,
  folio_number text not null,
  status text not null default 'open' check (status in ('open','closed','void')),
  subtotal numeric(12,2) not null default 0,
  tax_total numeric(12,2) not null default 0,
  grand_total numeric(12,2) not null default 0,
  created_at timestamptz not null default now(),
  unique(property_id,folio_number)
);

create table if not exists public.folio_items (
  id uuid primary key default gen_random_uuid(),
  folio_id uuid not null references public.folios(id) on delete cascade,
  description text not null,
  quantity numeric(10,2) not null default 1 check (quantity > 0),
  unit_price numeric(12,2) not null default 0 check (unit_price >= 0),
  tax_rate numeric(5,2) not null default 0 check (tax_rate >= 0),
  created_at timestamptz not null default now()
);

create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  property_id uuid not null references public.properties(id) on delete cascade,
  reservation_id uuid references public.reservations(id) on delete set null,
  folio_id uuid references public.folios(id) on delete set null,
  amount numeric(12,2) not null check (amount > 0),
  currency text not null default 'INR',
  method text not null default 'upi' check (method in ('upi','cash','card','bank_transfer','gateway')),
  status text not null default 'pending' check (status in ('pending','under_review','paid','failed','expired','refunded')),
  gateway_order_id text unique,
  gateway_transaction_id text,
  description text,
  created_by uuid references auth.users(id) on delete set null,
  paid_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.payment_submissions (
  id uuid primary key default gen_random_uuid(),
  payment_id uuid not null references public.payments(id) on delete cascade,
  utr text not null,
  submitted_by uuid not null references auth.users(id) on delete restrict,
  status text not null default 'pending_review' check (status in ('pending_review','approved','rejected')),
  reviewed_by uuid references auth.users(id) on delete set null,
  reviewed_at timestamptz,
  review_note text,
  created_at timestamptz not null default now(),
  unique(payment_id,utr)
);

create table if not exists public.housekeeping_tasks (
  id uuid primary key default gen_random_uuid(),
  property_id uuid not null references public.properties(id) on delete cascade,
  room_id uuid references public.rooms(id) on delete set null,
  task_type text not null default 'cleaning',
  priority text not null default 'normal' check (priority in ('low','normal','high','urgent')),
  status text not null default 'pending' check (status in ('pending','in_progress','completed','blocked')),
  assigned_to uuid references auth.users(id) on delete set null,
  due_at timestamptz,
  notes text,
  completed_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.staff_profiles (
  id uuid primary key default gen_random_uuid(),
  property_id uuid not null references public.properties(id) on delete cascade,
  user_id uuid references auth.users(id) on delete set null,
  full_name text not null,
  job_title text not null,
  phone text,
  shift_name text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  unique(property_id,user_id)
);

create table if not exists public.inventory_items (
  id uuid primary key default gen_random_uuid(),
  property_id uuid not null references public.properties(id) on delete cascade,
  name text not null,
  category text not null default 'general',
  unit text not null default 'unit',
  quantity numeric(12,2) not null default 0,
  reorder_level numeric(12,2) not null default 0,
  unit_cost numeric(12,2) not null default 0,
  updated_at timestamptz not null default now(),
  unique(property_id,name)
);

create table if not exists public.gateway_webhook_events (
  id uuid primary key default gen_random_uuid(),
  event_id text not null unique,
  event_sequence bigint not null default 0,
  event_type text not null,
  gateway_order_id text not null,
  payload jsonb not null,
  processed_at timestamptz not null default now()
);

create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  property_id uuid not null references public.properties(id) on delete cascade,
  actor_id uuid references auth.users(id) on delete set null,
  action text not null,
  entity_type text not null,
  entity_id uuid,
  details jsonb not null default '{}',
  created_at timestamptz not null default now()
);

create index if not exists hotel_members_user_idx on public.hotel_members(user_id,property_id) where is_active;
create index if not exists rooms_property_status_idx on public.rooms(property_id,status);
create index if not exists reservations_property_dates_idx on public.reservations(property_id,check_in,check_out);
create index if not exists reservations_property_status_idx on public.reservations(property_id,status);
create index if not exists guests_property_name_idx on public.guests(property_id,full_name);
create index if not exists payments_property_created_idx on public.payments(property_id,created_at desc);
create index if not exists housekeeping_property_status_idx on public.housekeeping_tasks(property_id,status,due_at);

create or replace function public.is_hotel_member(p_property_id uuid)
returns boolean
language sql stable security definer
set search_path = public
as $$
  select exists (
    select 1 from public.hotel_members hm
    where hm.property_id = p_property_id
      and hm.user_id = (select auth.uid())
      and hm.is_active = true
  );
$$;

create or replace function public.has_hotel_role(p_property_id uuid, p_roles text[])
returns boolean
language sql stable security definer
set search_path = public
as $$
  select exists (
    select 1 from public.hotel_members hm
    where hm.property_id = p_property_id
      and hm.user_id = (select auth.uid())
      and hm.is_active = true
      and hm.role = any(p_roles)
  );
$$;

create or replace function public.create_hotel_property(p_name text, p_slug text, p_city text default null)
returns uuid
language plpgsql security definer
set search_path = public
as $$
declare new_id uuid;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if length(trim(coalesce(p_name,''))) < 2 or length(trim(coalesce(p_slug,''))) < 3 then
    raise exception 'Property name and slug are required';
  end if;
  insert into public.properties(name,slug,city,owner_id)
  values (trim(p_name),lower(regexp_replace(trim(p_slug),'[^a-zA-Z0-9-]+','-','g')),p_city,auth.uid())
  returning id into new_id;
  insert into public.hotel_members(property_id,user_id,role,display_name)
  values(new_id,auth.uid(),'owner',coalesce(auth.jwt()->>'email','Hotel owner'));
  return new_id;
end;
$$;

revoke all on function public.create_hotel_property(text,text,text) from public, anon;
grant execute on function public.create_hotel_property(text,text,text) to authenticated;
revoke all on function public.is_hotel_member(uuid) from public, anon;
revoke all on function public.has_hotel_role(uuid,text[]) from public, anon;
grant execute on function public.is_hotel_member(uuid) to authenticated;
grant execute on function public.has_hotel_role(uuid,text[]) to authenticated;

alter table public.properties enable row level security;
alter table public.hotel_members enable row level security;
alter table public.room_types enable row level security;
alter table public.rooms enable row level security;
alter table public.guests enable row level security;
alter table public.reservations enable row level security;
alter table public.folios enable row level security;
alter table public.folio_items enable row level security;
alter table public.payments enable row level security;
alter table public.payment_submissions enable row level security;
alter table public.housekeeping_tasks enable row level security;
alter table public.staff_profiles enable row level security;
alter table public.inventory_items enable row level security;
alter table public.gateway_webhook_events enable row level security;
alter table public.audit_logs enable row level security;

drop policy if exists "property members can read property" on public.properties;
create policy "property members can read property" on public.properties for select to authenticated using (public.is_hotel_member(id));
drop policy if exists "owner creates property" on public.properties;
create policy "owner creates property" on public.properties for insert to authenticated with check (owner_id = (select auth.uid()));
drop policy if exists "owners and managers update property" on public.properties;
create policy "owners and managers update property" on public.properties for update to authenticated using (public.has_hotel_role(id,array['owner','manager'])) with check (public.has_hotel_role(id,array['owner','manager']));

drop policy if exists "members read hotel membership" on public.hotel_members;
create policy "members read hotel membership" on public.hotel_members for select to authenticated using (public.is_hotel_member(property_id));
drop policy if exists "owners manage hotel membership" on public.hotel_members;
create policy "owners manage hotel membership" on public.hotel_members for all to authenticated using (public.has_hotel_role(property_id,array['owner','manager'])) with check (public.has_hotel_role(property_id,array['owner','manager']));

drop policy if exists "members read room types" on public.room_types;
create policy "members read room types" on public.room_types for select to authenticated using (public.is_hotel_member(property_id));
drop policy if exists "managers manage room types" on public.room_types;
create policy "managers manage room types" on public.room_types for all to authenticated using (public.has_hotel_role(property_id,array['owner','manager'])) with check (public.has_hotel_role(property_id,array['owner','manager']));

drop policy if exists "members read rooms" on public.rooms;
create policy "members read rooms" on public.rooms for select to authenticated using (public.is_hotel_member(property_id));
drop policy if exists "front desk and managers manage rooms" on public.rooms;
create policy "front desk and managers manage rooms" on public.rooms for all to authenticated using (public.has_hotel_role(property_id,array['owner','manager','front_desk','maintenance'])) with check (public.has_hotel_role(property_id,array['owner','manager','front_desk','maintenance']));

drop policy if exists "members read guests" on public.guests;
create policy "members read guests" on public.guests for select to authenticated using (public.is_hotel_member(property_id));
drop policy if exists "front desk manages guests" on public.guests;
create policy "front desk manages guests" on public.guests for all to authenticated using (public.has_hotel_role(property_id,array['owner','manager','front_desk'])) with check (public.has_hotel_role(property_id,array['owner','manager','front_desk']));

drop policy if exists "members read reservations" on public.reservations;
create policy "members read reservations" on public.reservations for select to authenticated using (public.is_hotel_member(property_id));
drop policy if exists "front desk manages reservations" on public.reservations;
create policy "front desk manages reservations" on public.reservations for all to authenticated using (public.has_hotel_role(property_id,array['owner','manager','front_desk'])) with check (public.has_hotel_role(property_id,array['owner','manager','front_desk']));

drop policy if exists "members read folios" on public.folios;
create policy "members read folios" on public.folios for select to authenticated using (public.is_hotel_member(property_id));
drop policy if exists "finance manages folios" on public.folios;
create policy "finance manages folios" on public.folios for all to authenticated using (public.has_hotel_role(property_id,array['owner','manager','finance','front_desk'])) with check (public.has_hotel_role(property_id,array['owner','manager','finance','front_desk']));

drop policy if exists "members read folio items" on public.folio_items;
create policy "members read folio items" on public.folio_items for select to authenticated using (exists(select 1 from public.folios f where f.id=folio_id and public.is_hotel_member(f.property_id)));
drop policy if exists "finance manages folio items" on public.folio_items;
create policy "finance manages folio items" on public.folio_items for all to authenticated using (exists(select 1 from public.folios f where f.id=folio_id and public.has_hotel_role(f.property_id,array['owner','manager','finance','front_desk']))) with check (exists(select 1 from public.folios f where f.id=folio_id and public.has_hotel_role(f.property_id,array['owner','manager','finance','front_desk'])));

drop policy if exists "finance reads payments" on public.payments;
create policy "finance reads payments" on public.payments for select to authenticated using (public.has_hotel_role(property_id,array['owner','manager','finance','front_desk']));
drop policy if exists "finance manages payments" on public.payments;
create policy "finance manages payments" on public.payments for all to authenticated using (public.has_hotel_role(property_id,array['owner','manager','finance','front_desk'])) with check (public.has_hotel_role(property_id,array['owner','manager','finance','front_desk']));

drop policy if exists "submitters and finance read payment submissions" on public.payment_submissions;
create policy "submitters and finance read payment submissions" on public.payment_submissions for select to authenticated using (
  submitted_by = (select auth.uid()) or exists(select 1 from public.payments p where p.id=payment_id and public.has_hotel_role(p.property_id,array['owner','manager','finance']))
);
drop policy if exists "members submit payment references" on public.payment_submissions;
create policy "members submit payment references" on public.payment_submissions for insert to authenticated with check (
  submitted_by = (select auth.uid()) and exists(select 1 from public.payments p where p.id=payment_id and public.is_hotel_member(p.property_id))
);
drop policy if exists "finance reviews payment submissions" on public.payment_submissions;
create policy "finance reviews payment submissions" on public.payment_submissions for update to authenticated using (
  exists(select 1 from public.payments p where p.id=payment_id and public.has_hotel_role(p.property_id,array['owner','manager','finance']))
) with check (
  exists(select 1 from public.payments p where p.id=payment_id and public.has_hotel_role(p.property_id,array['owner','manager','finance']))
);

drop policy if exists "members read housekeeping" on public.housekeeping_tasks;
create policy "members read housekeeping" on public.housekeeping_tasks for select to authenticated using (public.is_hotel_member(property_id));
drop policy if exists "housekeeping manages tasks" on public.housekeeping_tasks;
create policy "housekeeping manages tasks" on public.housekeeping_tasks for all to authenticated using (public.has_hotel_role(property_id,array['owner','manager','housekeeping'])) with check (public.has_hotel_role(property_id,array['owner','manager','housekeeping']));

drop policy if exists "managers read staff" on public.staff_profiles;
create policy "managers read staff" on public.staff_profiles for select to authenticated using (public.is_hotel_member(property_id));
drop policy if exists "managers manage staff" on public.staff_profiles;
create policy "managers manage staff" on public.staff_profiles for all to authenticated using (public.has_hotel_role(property_id,array['owner','manager'])) with check (public.has_hotel_role(property_id,array['owner','manager']));

drop policy if exists "members read inventory" on public.inventory_items;
create policy "members read inventory" on public.inventory_items for select to authenticated using (public.is_hotel_member(property_id));
drop policy if exists "managers manage inventory" on public.inventory_items;
create policy "managers manage inventory" on public.inventory_items for all to authenticated using (public.has_hotel_role(property_id,array['owner','manager'])) with check (public.has_hotel_role(property_id,array['owner','manager']));

drop policy if exists "finance read audit logs" on public.audit_logs;
create policy "finance read audit logs" on public.audit_logs for select to authenticated using (public.has_hotel_role(property_id,array['owner','manager']));
drop policy if exists "members append audit logs" on public.audit_logs;
create policy "members append audit logs" on public.audit_logs for insert to authenticated with check (actor_id = (select auth.uid()) and public.is_hotel_member(property_id));

-- The gateway webhook table is intentionally service-role only. No authenticated or anon policy is created.
