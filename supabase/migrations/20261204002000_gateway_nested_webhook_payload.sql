create or replace function public.process_gateway_webhook_event(
  p_event_id text,
  p_event_sequence bigint,
  p_event_type text,
  p_gateway_order_id text,
  p_payload jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare inserted_count integer := 0;
begin
  insert into public.gateway_webhook_events(event_id,event_sequence,event_type,gateway_order_id,payload)
  values(p_event_id,p_event_sequence,p_event_type,p_gateway_order_id,p_payload)
  on conflict(event_id) do nothing;
  get diagnostics inserted_count = row_count;
  if inserted_count = 0 then
    return jsonb_build_object('received',true,'duplicate',true);
  end if;

  if p_event_type = 'order.paid' then
    update public.payments
    set status = 'paid',
        gateway_transaction_id = coalesce(
          p_payload->'data'->>'utr',
          p_payload->'data'->>'transaction_id',
          p_payload->>'utr',
          p_payload->>'transaction_id',
          gateway_transaction_id
        ),
        paid_at = now()
    where gateway_order_id = p_gateway_order_id;
  elsif p_event_type = 'order.expired' then
    update public.payments set status = 'expired'
    where gateway_order_id = p_gateway_order_id and status <> 'paid';
  elsif p_event_type = 'order.failed' then
    update public.payments set status = 'failed'
    where gateway_order_id = p_gateway_order_id and status <> 'paid';
  end if;

  return jsonb_build_object('received',true,'duplicate',false);
end;
$$;
revoke all on function public.process_gateway_webhook_event(text,bigint,text,text,jsonb) from public, anon, authenticated;
grant execute on function public.process_gateway_webhook_event(text,bigint,text,text,jsonb) to service_role;
