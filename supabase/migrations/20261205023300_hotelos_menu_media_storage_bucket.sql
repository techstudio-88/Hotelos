-- Public guest-facing media with property-scoped upload and edit permissions.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('hotel-menu-media','hotel-menu-media',true,52428800,array['image/jpeg','image/png','image/webp','image/avif','model/gltf-binary','model/gltf+json'])
on conflict(id) do update set public=true,file_size_limit=excluded.file_size_limit,allowed_mime_types=excluded.allowed_mime_types;
create policy "public can view hotel menu media" on storage.objects for select to anon,authenticated using(bucket_id='hotel-menu-media');
create policy "hotel restaurant teams upload menu media" on storage.objects for insert to authenticated with check(bucket_id='hotel-menu-media' and public.has_hotel_role((storage.foldername(name))[1]::uuid,array['owner','manager','restaurant']));
create policy "hotel restaurant teams update menu media" on storage.objects for update to authenticated using(bucket_id='hotel-menu-media' and public.has_hotel_role((storage.foldername(name))[1]::uuid,array['owner','manager','restaurant'])) with check(bucket_id='hotel-menu-media' and public.has_hotel_role((storage.foldername(name))[1]::uuid,array['owner','manager','restaurant']));
create policy "hotel restaurant teams delete menu media" on storage.objects for delete to authenticated using(bucket_id='hotel-menu-media' and public.has_hotel_role((storage.foldername(name))[1]::uuid,array['owner','manager','restaurant']));
