-- Grant platform-admin access only to the two explicitly designated HotelOS operator accounts after verified signup.
create or replace function public.seed_hotel_platform_admin()
returns trigger language plpgsql security definer set search_path=public,auth as $$
begin
 if lower(coalesce(new.email,'')) in ('priyanshuagrawal88599@gmail.com','agrawalsapna56154@gmail.com') then
  insert into public.hotel_platform_admins(user_id,email)
  values(new.id,new.email)
  on conflict(user_id) do update set email=excluded.email;
 end if;
 return new;
end;
$$;
revoke all on function public.seed_hotel_platform_admin() from public,anon,authenticated;
insert into public.hotel_platform_admins(user_id,email)
select id,email from auth.users
where lower(email) in ('priyanshuagrawal88599@gmail.com','agrawalsapna56154@gmail.com')
on conflict(user_id) do nothing;
