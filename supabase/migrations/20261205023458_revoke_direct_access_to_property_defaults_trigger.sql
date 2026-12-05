-- Trigger-only function; prevent direct calls through the Data API.
revoke all on function public.initialize_hotel_property_defaults() from public,anon,authenticated;
