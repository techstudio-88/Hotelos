-- Tighten bank-credit auto matching: same property, exact UTR and amount,
-- one unambiguous pending submission, and a narrow credit/payment time window.
create or replace function public.hotelos_auto_match_payments(p_property_id uuid)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  r record;
  n integer := 0;
begin
  for r in
    select
      c.id as credit_id,
      candidate.submission_id,
      candidate.payment_id,
      c.utr
    from public.payment_bank_credits c
    cross join lateral (
      select
        (array_agg(s.id))[1] as submission_id,
        (array_agg(s.payment_id))[1] as payment_id
      from public.payment_submissions s
      join public.payments p
        on p.id = s.payment_id
       and p.property_id = c.property_id
      where upper(trim(s.utr)) = upper(trim(c.utr))
        and s.status = 'pending_review'
        and p.status in ('pending', 'under_review')
        and p.amount = c.amount
        and c.received_at >= p.created_at - interval '5 minutes'
        and c.received_at <= p.created_at + interval '45 minutes'
      having count(*) = 1
    ) candidate
    where c.property_id = p_property_id
      and c.status = 'unmatched'
    for update of c skip locked
  loop
    update public.payment_submissions
       set status = 'approved',
           reviewed_at = now(),
           review_note = 'Auto-verified from bank credit alert'
     where id = r.submission_id
       and status = 'pending_review';

    if not found then
      continue;
    end if;

    update public.payments
       set status = 'paid',
           paid_at = now(),
           gateway_transaction_id = coalesce(gateway_transaction_id, r.utr)
     where id = r.payment_id
       and property_id = p_property_id
       and status in ('pending', 'under_review');

    if not found then
      update public.payment_submissions
         set status = 'pending_review',
             reviewed_at = null,
             review_note = null
       where id = r.submission_id;
      continue;
    end if;

    update public.payment_bank_credits
       set status = 'matched',
           matched_submission_id = r.submission_id
     where id = r.credit_id
       and status = 'unmatched';

    insert into public.audit_logs(property_id, actor_id, action, entity_type, entity_id, details)
    values (
      p_property_id,
      null,
      'payment.auto_verified',
      'payment_submission',
      r.submission_id,
      jsonb_build_object('payment_id', r.payment_id, 'credit_id', r.credit_id)
    );
    n := n + 1;
  end loop;

  return n;
end;
$$;

revoke all on function public.hotelos_auto_match_payments(uuid) from public, anon, authenticated;
grant execute on function public.hotelos_auto_match_payments(uuid) to service_role;
