-- Tighten HotelOS trial enforcement for all write paths and seed the project owner admin on first sign-in.
create or replace function public.has_hotel_role(p_property_id uuid,p_roles text[])
returns boolean language sql stable security definer set search_path=public as $$
 select exists(
  select 1 from public.hotel_members hm
  join public.hotel_subscriptions hs on hs.property_id=hm.property_id
  where hm.property_id=p_property_id and hm.user_id=(select auth.uid()) and hm.is_active=true
   and hm.role=any(p_roles)
   and ((hs.status='trialing' and coalesce(hs.trial_ends_at,hs.current_period_end)>now())
    or (hs.status='active' and (hs.current_period_end is null or hs.current_period_end>now())))
 );
$$;
revoke all on function public.has_hotel_role(uuid,text[]) from public,anon;
grant execute on function public.has_hotel_role(uuid,text[]) to authenticated;

drop policy if exists "active hotel plans are readable" on public.hotel_subscription_plans;
create policy "active hotel plans are readable" on public.hotel_subscription_plans
for select to authenticated using(is_active or public.is_hotel_platform_admin());

create or replace function public.seed_hotel_platform_admin()
returns trigger language plpgsql security definer set search_path=public,auth as $$
begin
 if lower(coalesce(new.email,''))='priyanshuagrawal88599@gmail.com' then
  insert into public.hotel_platform_admins(user_id,email)
  values(new.id,new.email)
  on conflict(user_id) do update set email=excluded.email;
 end if;
 return new;
end;
$$;
revoke all on function public.seed_hotel_platform_admin() from public,anon,authenticated;
drop trigger if exists seed_hotel_platform_admin_after_auth on auth.users;
create trigger seed_hotel_platform_admin_after_auth
after insert or update of email on auth.users
for each row execute function public.seed_hotel_platform_admin();
