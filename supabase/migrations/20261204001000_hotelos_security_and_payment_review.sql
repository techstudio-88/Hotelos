-- Restrict membership administration to owners and provide an audited payment-review path.
drop policy if exists "owner creates property" on public.properties;
drop policy if exists "owners manage hotel membership" on public.hotel_members;
create policy "owners manage hotel membership" on public.hotel_members
  for all to authenticated
  using (public.has_hotel_role(property_id,array['owner']))
  with check (public.has_hotel_role(property_id,array['owner']));

create or replace function public.review_payment_submission(
  p_submission_id uuid,
  p_approve boolean,
  p_note text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  target_property uuid;
  target_payment uuid;
  target_status text;
begin
  select p.property_id, s.payment_id
    into target_property, target_payment
  from public.payment_submissions s
  join public.payments p on p.id = s.payment_id
  where s.id = p_submission_id
  for update of s;

  if target_property is null then
    raise exception 'Payment submission not found';
  end if;
  if not public.has_hotel_role(target_property,array['owner','manager','finance']) then
    raise exception 'Finance permission required';
  end if;

  target_status := case when p_approve then 'approved' else 'rejected' end;
  update public.payment_submissions
  set status = target_status,
      reviewed_by = auth.uid(),
      reviewed_at = now(),
      review_note = p_note
  where id = p_submission_id;

  if p_approve then
    update public.payments
    set status = 'paid', paid_at = now()
    where id = target_payment and status in ('pending','under_review');
  else
    update public.payments
    set status = 'failed'
    where id = target_payment and status in ('pending','under_review');
  end if;

  insert into public.audit_logs(property_id,actor_id,action,entity_type,entity_id,details)
  values(target_property,auth.uid(),case when p_approve then 'payment.approved' else 'payment.rejected' end,
    'payment_submission',p_submission_id,jsonb_build_object('payment_id',target_payment,'note',p_note));

  return jsonb_build_object('ok',true,'status',target_status);
end;
$$;
revoke all on function public.review_payment_submission(uuid,boolean,text) from public, anon;
grant execute on function public.review_payment_submission(uuid,boolean,text) to authenticated;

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
        gateway_transaction_id = coalesce(p_payload->>'utr',p_payload->>'transaction_id'),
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
