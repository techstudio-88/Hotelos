create or replace function public.rotate_payment_webhook_secret(p_property_id uuid)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  s text := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
begin
  if auth.uid() is null or not public.has_hotel_role(p_property_id, array['owner']) then
    raise exception 'Owner permission required';
  end if;
  insert into public.property_payment_settings(property_id, webhook_secret_hash)
  values (p_property_id, encode(sha256(convert_to(s, 'utf8')), 'hex'))
  on conflict (property_id) do update
    set webhook_secret_hash = excluded.webhook_secret_hash, updated_at = now();
  insert into public.audit_logs(property_id, actor_id, action, entity_type, details)
  values (p_property_id, auth.uid(), 'payment.webhook_secret_rotated', 'property_payment_settings', '{}'::jsonb);
  return s;
end;
$$;
revoke all on function public.rotate_payment_webhook_secret(uuid) from public, anon;
grant execute on function public.rotate_payment_webhook_secret(uuid) to authenticated, service_role;