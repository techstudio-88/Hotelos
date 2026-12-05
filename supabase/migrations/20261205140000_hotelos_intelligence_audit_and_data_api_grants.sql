-- Operational evidence, property-scoped audit history, and explicit Data API grants.
grant select, insert, update, delete on public.hotel_intelligence_records to authenticated;

create table if not exists public.hotel_intelligence_audit_events (
  id uuid primary key default gen_random_uuid(),
  property_id uuid not null references public.properties(id) on delete cascade,
  record_id uuid,
  feature_key text not null,
  actor_id uuid,
  operation text not null check (operation in ('INSERT','UPDATE','DELETE')),
  before_data jsonb,
  after_data jsonb,
  occurred_at timestamptz not null default now()
);
create index if not exists hotel_intelligence_audit_property_time_idx
  on public.hotel_intelligence_audit_events(property_id, occurred_at desc);
alter table public.hotel_intelligence_audit_events enable row level security;
revoke all on public.hotel_intelligence_audit_events from anon, authenticated;
grant select on public.hotel_intelligence_audit_events to authenticated;
drop policy if exists "owners read intelligence audit events" on public.hotel_intelligence_audit_events;
create policy "owners read intelligence audit events"
  on public.hotel_intelligence_audit_events for select to authenticated
  using (public.has_hotel_role(property_id, array['owner','manager']));

create or replace function public.capture_hotel_intelligence_audit()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if TG_OP = 'DELETE' then
    insert into public.hotel_intelligence_audit_events(property_id, record_id, feature_key, actor_id, operation, before_data)
    values (OLD.property_id, OLD.id, OLD.feature_key, (select auth.uid()), TG_OP, to_jsonb(OLD));
    return OLD;
  elsif TG_OP = 'UPDATE' then
    insert into public.hotel_intelligence_audit_events(property_id, record_id, feature_key, actor_id, operation, before_data, after_data)
    values (NEW.property_id, NEW.id, NEW.feature_key, (select auth.uid()), TG_OP, to_jsonb(OLD), to_jsonb(NEW));
    return NEW;
  else
    insert into public.hotel_intelligence_audit_events(property_id, record_id, feature_key, actor_id, operation, after_data)
    values (NEW.property_id, NEW.id, NEW.feature_key, (select auth.uid()), TG_OP, to_jsonb(NEW));
    return NEW;
  end if;
end;
$$;
revoke all on function public.capture_hotel_intelligence_audit() from public, anon, authenticated;
drop trigger if exists hotel_intelligence_audit_capture on public.hotel_intelligence_records;
create trigger hotel_intelligence_audit_capture
after insert or update or delete on public.hotel_intelligence_records
for each row execute function public.capture_hotel_intelligence_audit();

alter table public.hotel_intelligence_records drop constraint if exists hotel_intelligence_payload_object;
alter table public.hotel_intelligence_records add constraint hotel_intelligence_payload_object
  check (jsonb_typeof(payload) = 'object' and pg_column_size(payload) <= 32768);
alter table public.hotel_intelligence_records drop constraint if exists hotel_intelligence_consent_guard;
alter table public.hotel_intelligence_records add constraint hotel_intelligence_consent_guard
  check (
    (feature_key <> 'stay-dna' or consent_status = 'granted')
    and (feature_key <> 'guest-privacy-and-trust-centre' or consent_status <> 'not_requested')
  );

-- Enforce the property's role permission matrix at the database boundary.
drop policy if exists "members read enabled intelligence records" on public.hotel_intelligence_records;
drop policy if exists "authorized teams create intelligence records" on public.hotel_intelligence_records;
drop policy if exists "authorized teams update intelligence records" on public.hotel_intelligence_records;
drop policy if exists "owners delete intelligence records" on public.hotel_intelligence_records;
drop policy if exists "role permissions read intelligence records" on public.hotel_intelligence_records;
drop policy if exists "role permissions create intelligence records" on public.hotel_intelligence_records;
drop policy if exists "role permissions update intelligence records" on public.hotel_intelligence_records;
drop policy if exists "role permissions delete intelligence records" on public.hotel_intelligence_records;

create policy "role permissions read intelligence records"
on public.hotel_intelligence_records for select to authenticated
using (
  public.is_hotel_member(property_id)
  and exists (select 1 from public.property_modules pm where pm.property_id=hotel_intelligence_records.property_id and pm.module_key=hotel_intelligence_records.suite_key and pm.enabled)
  and (public.has_hotel_role(property_id,array['owner','manager']) or exists (
    select 1 from public.hotel_members hm join public.property_role_permissions rp on rp.property_id=hm.property_id and rp.role=hm.role
    where hm.property_id=hotel_intelligence_records.property_id and hm.user_id=(select auth.uid()) and hm.is_active
      and rp.module_key=hotel_intelligence_records.suite_key and rp.can_view))
);
create policy "role permissions create intelligence records"
on public.hotel_intelligence_records for insert to authenticated
with check (
  created_by=(select auth.uid())
  and exists (select 1 from public.property_modules pm where pm.property_id=hotel_intelligence_records.property_id and pm.module_key=hotel_intelligence_records.suite_key and pm.enabled)
  and (public.has_hotel_role(property_id,array['owner','manager']) or exists (
    select 1 from public.hotel_members hm join public.property_role_permissions rp on rp.property_id=hm.property_id and rp.role=hm.role
    where hm.property_id=hotel_intelligence_records.property_id and hm.user_id=(select auth.uid()) and hm.is_active
      and rp.module_key=hotel_intelligence_records.suite_key and rp.can_create))
);
create policy "role permissions update intelligence records"
on public.hotel_intelligence_records for update to authenticated
using (
  public.is_hotel_member(property_id)
  and exists (select 1 from public.property_modules pm where pm.property_id=hotel_intelligence_records.property_id and pm.module_key=hotel_intelligence_records.suite_key and pm.enabled)
  and (public.has_hotel_role(property_id,array['owner','manager']) or exists (
    select 1 from public.hotel_members hm join public.property_role_permissions rp on rp.property_id=hm.property_id and rp.role=hm.role
    where hm.property_id=hotel_intelligence_records.property_id and hm.user_id=(select auth.uid()) and hm.is_active
      and rp.module_key=hotel_intelligence_records.suite_key and rp.can_update))
)
with check (
  public.is_hotel_member(property_id)
  and (public.has_hotel_role(property_id,array['owner','manager']) or exists (
    select 1 from public.hotel_members hm join public.property_role_permissions rp on rp.property_id=hm.property_id and rp.role=hm.role
    where hm.property_id=hotel_intelligence_records.property_id and hm.user_id=(select auth.uid()) and hm.is_active
      and rp.module_key=hotel_intelligence_records.suite_key and rp.can_update))
);
create policy "role permissions delete intelligence records"
on public.hotel_intelligence_records for delete to authenticated
using (
  public.has_hotel_role(property_id,array['owner','manager']) or exists (
    select 1 from public.hotel_members hm join public.property_role_permissions rp on rp.property_id=hm.property_id and rp.role=hm.role
    where hm.property_id=hotel_intelligence_records.property_id and hm.user_id=(select auth.uid()) and hm.is_active
      and rp.module_key=hotel_intelligence_records.suite_key and rp.can_delete)
);
