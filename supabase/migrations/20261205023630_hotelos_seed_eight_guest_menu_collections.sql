-- Every new property starts with eight editable guest-menu collections.
create or replace function public.seed_hotel_menu_categories() returns trigger language plpgsql security definer set search_path=public as $$
begin
 insert into public.menu_categories(property_id,name,description,sort_order,is_active) values
 (new.id,'Breakfast','A thoughtful start to the day',10,true),(new.id,'Starters','Small plates and favourites',20,true),
 (new.id,'Main course','Comforting classics and signature plates',30,true),(new.id,'Breads & sides','Freshly prepared accompaniments',40,true),
 (new.id,'Desserts','A sweet finish',50,true),(new.id,'Beverages','Coffee, tea and refreshments',60,true),
 (new.id,'Healthy choices','Fresh and balanced selections',70,true),(new.id,'Chef specials','Seasonal selections from our kitchen',80,true)
 on conflict(property_id,name) do nothing;return new;
end;$$;
revoke all on function public.seed_hotel_menu_categories() from public,anon,authenticated;
drop trigger if exists hotel_menu_categories_after_property_insert on public.properties;
create trigger hotel_menu_categories_after_property_insert after insert on public.properties for each row execute function public.seed_hotel_menu_categories();
insert into public.menu_categories(property_id,name,description,sort_order,is_active)
select p.id,c.name,c.description,c.sort_order,true from public.properties p cross join (values
 ('Breakfast','A thoughtful start to the day',10),('Starters','Small plates and favourites',20),('Main course','Comforting classics and signature plates',30),('Breads & sides','Freshly prepared accompaniments',40),
 ('Desserts','A sweet finish',50),('Beverages','Coffee, tea and refreshments',60),('Healthy choices','Fresh and balanced selections',70),('Chef specials','Seasonal selections from our kitchen',80)
) c(name,description,sort_order) on conflict(property_id,name) do nothing;
