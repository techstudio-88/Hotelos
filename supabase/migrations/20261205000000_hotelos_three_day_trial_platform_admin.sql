-- HotelOS SaaS subscriptions, 3-day trial enforcement and platform admin.
create table if not exists public.hotel_subscription_plans (
 id uuid primary key default gen_random_uuid(), code text not null unique, name text not null,
 trial_days integer not null default 0 check(trial_days between 0 and 365),
 monthly_price numeric(12,2) not null default 0 check(monthly_price>=0),
 features jsonb not null default '[]'::jsonb, is_active boolean not null default true,
 created_at timestamptz not null default now()
);
insert into public.hotel_subscription_plans(code,name,trial_days,monthly_price,features)
values('trial','3-day free trial',3,0,'["Reservations","Front desk","Rooms & housekeeping","Guest CRM","Reports","Property customization"]'::jsonb)
on conflict(code) do update set name=excluded.name,trial_days=3,features=excluded.features,is_active=true;
create table if not exists public.hotel_subscriptions (
 id uuid primary key default gen_random_uuid(), property_id uuid not null unique references public.properties(id) on delete cascade,
 plan_id uuid not null references public.hotel_subscription_plans(id),
 status text not null default 'trialing' check(status in('trialing','active','expired','suspended')),
 started_at timestamptz not null default now(), trial_ends_at timestamptz, current_period_end timestamptz,
 updated_at timestamptz not null default now(), created_at timestamptz not null default now()
);
create index if not exists hotel_subscriptions_status_end_idx on public.hotel_subscriptions(status,current_period_end);
create table if not exists public.hotel_platform_admins (
 user_id uuid primary key references auth.users(id) on delete cascade, email text not null, created_at timestamptz not null default now()
);
alter table public.hotel_subscription_plans enable row level security;
alter table public.hotel_subscriptions enable row level security;
alter table public.hotel_platform_admins enable row level security;
create or replace function public.is_hotel_platform_admin()
returns boolean language sql stable security definer set search_path=public as $$
 select exists(select 1 from public.hotel_platform_admins a where a.user_id=(select auth.uid()));
$$;
revoke all on function public.is_hotel_platform_admin() from public,anon;
grant execute on function public.is_hotel_platform_admin() to authenticated;
drop policy if exists "active hotel plans are readable" on public.hotel_subscription_plans;
create policy "active hotel plans are readable" on public.hotel_subscription_plans for select to anon,authenticated using(is_active or public.is_hotel_platform_admin());
drop policy if exists "platform admins manage hotel plans" on public.hotel_subscription_plans;
create policy "platform admins manage hotel plans" on public.hotel_subscription_plans for all to authenticated using(public.is_hotel_platform_admin()) with check(public.is_hotel_platform_admin());
drop policy if exists "members and platform admins read hotel subscriptions" on public.hotel_subscriptions;
create policy "members and platform admins read hotel subscriptions" on public.hotel_subscriptions for select to authenticated using(
 public.is_hotel_platform_admin() or exists(select 1 from public.hotel_members m where m.property_id=hotel_subscriptions.property_id and m.user_id=(select auth.uid()) and m.is_active)
);
drop policy if exists "platform admins manage hotel subscriptions" on public.hotel_subscriptions;
create policy "platform admins manage hotel subscriptions" on public.hotel_subscriptions for all to authenticated using(public.is_hotel_platform_admin()) with check(public.is_hotel_platform_admin());
drop policy if exists "platform admins read all properties" on public.properties;
create policy "platform admins read all properties" on public.properties for select to authenticated using(public.is_hotel_platform_admin());
create or replace function public.is_hotel_member(p_property_id uuid)
returns boolean language sql stable security definer set search_path=public as $$
 select exists(select 1 from public.hotel_members hm join public.hotel_subscriptions hs on hs.property_id=hm.property_id
  where hm.property_id=p_property_id and hm.user_id=(select auth.uid()) and hm.is_active=true
  and ((hs.status='trialing' and coalesce(hs.trial_ends_at,hs.current_period_end)>now())
    or (hs.status='active' and (hs.current_period_end is null or hs.current_period_end>now()))));
$$;
revoke all on function public.is_hotel_member(uuid) from public,anon;
grant execute on function public.is_hotel_member(uuid) to authenticated;
create or replace function public.create_hotel_property(p_name text,p_slug text,p_city text default null)
returns uuid language plpgsql security definer set search_path=public as $$
declare new_id uuid; trial_plan_id uuid; clean_name text:=left(trim(coalesce(p_name,'')),160);
begin
 if auth.uid() is null then raise exception 'Authentication required'; end if;
 if length(clean_name)<2 or length(trim(coalesce(p_slug,'')))<3 then raise exception 'Property name and slug are required'; end if;
 if exists(select 1 from public.hotel_members where user_id=auth.uid() and is_active=true) then raise exception 'This account already belongs to a hotel workspace'; end if;
 select id into trial_plan_id from public.hotel_subscription_plans where code='trial' and is_active=true limit 1;
 if trial_plan_id is null then raise exception 'The free trial is not configured. Contact HotelOS support.'; end if;
 insert into public.properties(name,slug,city,owner_id)
 values(clean_name,lower(regexp_replace(trim(p_slug),'[^a-zA-Z0-9-]+','-','g')),nullif(trim(coalesce(p_city,'')),''),auth.uid()) returning id into new_id;
 insert into public.hotel_members(property_id,user_id,role,display_name) values(new_id,auth.uid(),'owner',coalesce(auth.jwt()->>'email','Hotel owner'));
 insert into public.hotel_subscriptions(property_id,plan_id,status,started_at,trial_ends_at,current_period_end)
 values(new_id,trial_plan_id,'trialing',now(),now()+interval '3 days',now()+interval '3 days');
 return new_id;
end;
$$;
revoke all on function public.create_hotel_property(text,text,text) from public,anon;
grant execute on function public.create_hotel_property(text,text,text) to authenticated;
insert into public.hotel_subscriptions(property_id,plan_id,status,started_at,trial_ends_at,current_period_end)
select p.id,pl.id,case when p.created_at+interval '3 days'>now() then 'trialing' else 'expired' end,
 p.created_at,p.created_at+interval '3 days',p.created_at+interval '3 days'
from public.properties p cross join public.hotel_subscription_plans pl where pl.code='trial'
on conflict(property_id) do nothing;
create or replace function public.get_my_hotel_subscription()
returns jsonb language plpgsql stable security definer set search_path=public as $$
declare result jsonb;
begin
 if auth.uid() is null then raise exception 'Authentication required'; end if;
 select jsonb_build_object('property_id',p.id,'property_name',p.name,'status',hs.status,
  'trial_ends_at',hs.trial_ends_at,'current_period_end',hs.current_period_end,
  'is_platform_admin',public.is_hotel_platform_admin(),
  'has_access',((hs.status='trialing' and coalesce(hs.trial_ends_at,hs.current_period_end)>now())
   or (hs.status='active' and (hs.current_period_end is null or hs.current_period_end>now()))))
 into result from public.hotel_members hm join public.properties p on p.id=hm.property_id
 left join public.hotel_subscriptions hs on hs.property_id=p.id
 where hm.user_id=auth.uid() and hm.is_active=true order by hm.created_at desc limit 1;
 return coalesce(result,jsonb_build_object('is_platform_admin',public.is_hotel_platform_admin(),'has_access',false));
end;
$$;
revoke all on function public.get_my_hotel_subscription() from public,anon;
grant execute on function public.get_my_hotel_subscription() to authenticated;
create or replace function public.platform_set_hotel_subscription(p_property_id uuid,p_status text,p_days integer default 30)
returns void language plpgsql security definer set search_path=public as $$
begin
 if not public.is_hotel_platform_admin() then raise exception 'Platform administrator access required'; end if;
 if p_status not in('trialing','active','expired','suspended') then raise exception 'Invalid subscription status'; end if;
 if p_days<1 or p_days>3650 then raise exception 'Duration must be between 1 and 3650 days'; end if;
 update public.hotel_subscriptions set status=p_status,
  trial_ends_at=case when p_status='trialing' then now()+make_interval(days=>p_days) else trial_ends_at end,
  current_period_end=case when p_status in('trialing','active') then now()+make_interval(days=>p_days) else now() end,
  updated_at=now() where property_id=p_property_id;
 if not found then raise exception 'Subscription not found'; end if;
 insert into public.admin_activity_log(property_id,actor_id,action,target_type,details)
 values(p_property_id,auth.uid(),'subscription.status_changed','hotel_subscription',jsonb_build_object('status',p_status,'days',p_days));
end;
$$;
revoke all on function public.platform_set_hotel_subscription(uuid,text,integer) from public,anon;
grant execute on function public.platform_set_hotel_subscription(uuid,text,integer) to authenticated;
insert into public.hotel_platform_admins(user_id,email)
select id,email from auth.users where lower(email)='priyanshuagrawal88599@gmail.com'
on conflict(user_id) do nothing;
