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
