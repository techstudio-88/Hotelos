alter table public.order_tracking_events
  add column if not exists eta_minutes integer
  check (eta_minutes is null or eta_minutes between 0 and 240);
