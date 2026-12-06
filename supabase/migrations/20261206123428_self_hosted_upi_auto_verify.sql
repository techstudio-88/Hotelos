-- Self-hosted UPI bank-credit matching. This migration was applied directly to
-- the connected Supabase project and is mirrored here to keep source migrations in sync.
create table if not exists public.property_payment_settings (
  property_id uuid primary key references public.properties(id) on delete cascade,
  upi_id text,
  auto_verify boolean not null default true,
  webhook_secret_hash text,
  updated_at timestamptz not null default now()
);

create table if not exists public.payment_bank_credits (
  id uuid primary key default gen_random_uuid(),
  property_id uuid not null references public.properties(id) on delete cascade,
  amount numeric not null check (amount > 0),
  utr text not null,
  raw_hash text not null,
  status text not null default 'unmatched' check (status in ('unmatched','matched','ignored')),
  matched_submission_id uuid references public.payment_submissions(id),
  received_at timestamptz not null default now(),
  constraint payment_bank_credits_property_id_utr_key unique (property_id, utr)
);

create index if not exists payment_bank_credits_unmatched_idx
  on public.payment_bank_credits(property_id,status);

alter table public.property_payment_settings enable row level security;
alter table public.payment_bank_credits enable row level security;

create or replace function public.rotate_payment_webhook_secret(p_property_id uuid)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  s text := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
begin
  if not public.has_hotel_role(p_property_id, array['owner']) then
    raise exception 'Owner permission required';
  end if;
  insert into public.property_payment_settings(property_id, webhook_secret_hash)
  values (p_property_id, encode(sha256(convert_to(s, 'utf8')), 'hex'))
  on conflict (property_id) do update
    set webhook_secret_hash = excluded.webhook_secret_hash, updated_at = now();
  insert into public.audit_logs(property_id, actor_id, action, entity_type, details)
  values (p_property_id, auth.uid(), 'payment.webhook_secret_rotated',
          'property_payment_settings', '{}'::jsonb);
  return s;
end;
$$;
revoke all on function public.rotate_payment_webhook_secret(uuid) from public, anon;
grant execute on function public.rotate_payment_webhook_secret(uuid) to authenticated, service_role;

create or replace function public.hotelos_check_webhook_secret(p_property_id uuid, p_secret text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce((
    select webhook_secret_hash = encode(sha256(convert_to(coalesce(p_secret,''), 'utf8')), 'hex')
    from public.property_payment_settings
    where property_id = p_property_id and auto_verify
  ), false);
$$;
revoke all on function public.hotelos_check_webhook_secret(uuid,text) from public, anon, authenticated;
grant execute on function public.hotelos_check_webhook_secret(uuid,text) to service_role;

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
    select c.id as credit_id, s.id as submission_id, s.payment_id, c.utr
    from public.payment_bank_credits c
    join public.payment_submissions s
      on upper(trim(s.utr)) = upper(trim(c.utr))
    join public.payments p
      on p.id = s.payment_id
     and p.property_id = c.property_id
     and p.amount = c.amount
    where c.property_id = p_property_id
      and c.status = 'unmatched'
      and s.status = 'pending_review'
      and p.status in ('pending','under_review')
    for update of c skip locked
  loop
    update public.payment_submissions
       set status = 'approved', reviewed_at = now(),
           review_note = 'Auto-verified from bank credit alert'
     where id = r.submission_id and status = 'pending_review';
    if not found then continue; end if;
    update public.payments
       set status = 'paid', paid_at = now(),
           gateway_transaction_id = coalesce(gateway_transaction_id, r.utr)
     where id = r.payment_id and property_id = p_property_id
       and status in ('pending','under_review');
    if not found then
      update public.payment_submissions
         set status = 'pending_review', reviewed_at = null, review_note = null
       where id = r.submission_id;
      continue;
    end if;
    update public.payment_bank_credits
       set status = 'matched', matched_submission_id = r.submission_id
     where id = r.credit_id and status = 'unmatched';
    insert into public.audit_logs(property_id, actor_id, action, entity_type, entity_id, details)
    values (p_property_id, null, 'payment.auto_verified', 'payment_submission',
            r.submission_id, jsonb_build_object('payment_id', r.payment_id, 'credit_id', r.credit_id));
    n := n + 1;
  end loop;
  return n;
end;
$$;
revoke all on function public.hotelos_auto_match_payments(uuid) from public, anon, authenticated;
grant execute on function public.hotelos_auto_match_payments(uuid) to service_role;

create or replace function public.get_payment_status(p_payment_id uuid)
returns text
language sql
stable
set search_path = public
as $$
  select status from public.payments where id = p_payment_id;
$$;

create or replace function public.hotelos_match_on_submission()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  pid uuid;
begin
  select property_id into pid from public.payments where id = new.payment_id;
  if pid is not null then
    perform public.hotelos_auto_match_payments(pid);
  end if;
  return new;
end;
$$;

drop trigger if exists hotelos_match_on_submission on public.payment_submissions;
create trigger hotelos_match_on_submission
after insert on public.payment_submissions
for each row execute function public.hotelos_match_on_submission();
