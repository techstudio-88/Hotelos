alter table public.properties add column if not exists legal_name text;
alter table public.properties add column if not exists gstin text;
alter table public.properties add column if not exists gst_state_code text;
alter table public.properties add column if not exists gst_tax_mode text not null default 'intra_state'
  check(gst_tax_mode in('intra_state','inter_state'));
alter table public.folio_items add column if not exists hsn_sac text;
alter table public.folios add column if not exists buyer_gstin text;