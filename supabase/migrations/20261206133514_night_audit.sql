create table if not exists public.night_audit_runs(
 id uuid primary key default gen_random_uuid(),
 property_id uuid not null references public.properties(id) on delete cascade,
 business_date date not null,
 run_by uuid not null references auth.users(id),
 run_at timestamptz not null default now(),
 snapshot jsonb not null default '{}'::jsonb,
 unique(property_id,business_date)
);
alter table public.night_audit_runs enable row level security;
grant select,insert,update on public.night_audit_runs to authenticated;
create policy "finance reads night audit" on public.night_audit_runs for select to authenticated
using(public.has_hotel_role(property_id,array['owner','manager','finance']));
create policy "finance writes night audit" on public.night_audit_runs for insert to authenticated
with check(public.has_hotel_role(property_id,array['owner','manager','finance']) and run_by=auth.uid());
create policy "finance updates night audit" on public.night_audit_runs for update to authenticated
using(public.has_hotel_role(property_id,array['owner','manager','finance']))
with check(public.has_hotel_role(property_id,array['owner','manager','finance']) and run_by=auth.uid());

create or replace function public.run_night_audit(p_property_id uuid,p_business_date date)
returns jsonb language plpgsql security invoker set search_path=public as $$
declare v_tz text;v_start timestamptz;v_end timestamptz;v_snapshot jsonb;v_id uuid;
begin
 if auth.uid() is null or not public.has_hotel_role(p_property_id,array['owner','manager','finance']) then
  raise exception 'Finance or management permission required';
 end if;
 if p_business_date is null then raise exception 'Business date is required'; end if;
 select timezone into v_tz from public.properties where id=p_property_id;
 if not found then raise exception 'Property not found'; end if;
 v_start:=p_business_date::timestamp at time zone coalesce(v_tz,'Asia/Kolkata');
 v_end:=(p_business_date+1)::timestamp at time zone coalesce(v_tz,'Asia/Kolkata');
 v_snapshot:=jsonb_build_object(
  'business_date',p_business_date,
  'rooms_total',(select count(*) from public.rooms where property_id=p_property_id),
  'occupied_rooms',(select count(*) from public.reservations where property_id=p_property_id and check_in<=p_business_date and check_out>p_business_date and status in('confirmed','reserved','checked_in')),
  'arrivals',(select count(*) from public.reservations where property_id=p_property_id and check_in=p_business_date and status not in('cancelled','no_show')),
  'departures',(select count(*) from public.reservations where property_id=p_property_id and check_out=p_business_date and status not in('cancelled','no_show','checked_out')),
  'paid_total',(select coalesce(sum(amount),0) from public.payments where property_id=p_property_id and status='paid' and paid_at>=v_start and paid_at<v_end),
  'cash_total',(select coalesce(sum(amount),0) from public.payments where property_id=p_property_id and status='paid' and method='cash' and paid_at>=v_start and paid_at<v_end),
  'upi_total',(select coalesce(sum(amount),0) from public.payments where property_id=p_property_id and status='paid' and method in('upi','bank_transfer') and paid_at>=v_start and paid_at<v_end),
  'pending_total',(select coalesce(sum(amount),0) from public.payments where property_id=p_property_id and status in('pending','under_review') and created_at>=v_start and created_at<v_end),
  'open_housekeeping',(select count(*) from public.housekeeping_tasks where property_id=p_property_id and status not in('completed','cancelled')),
  'open_maintenance',(select count(*) from public.maintenance_requests where property_id=p_property_id and status not in('completed','cancelled','closed'))
 );
 insert into public.night_audit_runs(property_id,business_date,run_by,snapshot)
 values(p_property_id,p_business_date,auth.uid(),v_snapshot)
 on conflict(property_id,business_date) do update set run_by=excluded.run_by,run_at=now(),snapshot=excluded.snapshot
 returning id into v_id;
 insert into public.audit_logs(property_id,actor_id,action,entity_type,entity_id,details)
 values(p_property_id,auth.uid(),'night_audit.completed','night_audit_run',v_id,v_snapshot);
 return v_snapshot||jsonb_build_object('id',v_id,'run_at',now());
end; $$;
revoke all on function public.run_night_audit(uuid,date) from public,anon;
grant execute on function public.run_night_audit(uuid,date) to authenticated;
