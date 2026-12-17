-- Commission invoices (SPEC "Rechnungsmodul", decisions 25.11.2026 and Jan 17.12.2026).
-- When an order is accepted, Bionostix invoices the seller its commission: PDF built from a stored snapshot, number
-- like the Word invoices with P for portal (15022027-P1), payment by bank transfer within 14 days.
-- VAT: seller in Germany 19 %; seller in another EU country with VAT ID reverse charge; outside the EU not taxable.
-- An invoice never changes once issued; it is cancelled by a cancellation invoice (Stornorechnung) with its own number.

create or replace function public.is_eu_country(p text) returns boolean
language sql immutable set search_path = public as $$
  select p = any (array['Austria', 'Belgium', 'Bulgaria', 'Croatia', 'Cyprus', 'Czechia', 'Denmark', 'Estonia', 'Finland',
    'France', 'Germany', 'Greece', 'Hungary', 'Ireland', 'Italy', 'Latvia', 'Lithuania', 'Luxembourg', 'Malta', 'Netherlands',
    'Poland', 'Portugal', 'Romania', 'Slovakia', 'Slovenia', 'Spain', 'Sweden']);
$$;

-- Running document number without the admin check, for numbers issued by the database itself (e.g. at acceptance)
create or replace function public.document_number_internal(p_kind text, p_day date default current_date) returns text
language plpgsql security definer set search_path = public as $$
declare v_no integer;
begin
  insert into document_numbers (day, kind, last_no) values (p_day, p_kind, 1)
  on conflict (day, kind) do update set last_no = document_numbers.last_no + 1
  returning last_no into v_no;
  return to_char(p_day, 'DDMMYYYY') || '-' || p_kind || v_no;
end $$;
revoke execute on function public.document_number_internal(text, date) from public, anon, authenticated;

create or replace function public.next_document_number(p_kind text, p_day date default current_date) returns text
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'admins only'; end if;
  return public.document_number_internal(p_kind, p_day);
end $$;

create table public.invoices (
  id uuid primary key default gen_random_uuid(),
  number text not null unique,
  kind text not null check (kind in ('commission', 'cancellation')),
  company_id uuid not null references public.companies(id),
  order_id uuid references public.market_orders(id) on delete set null,
  cancels_invoice_id uuid references public.invoices(id),
  invoice_date date not null default current_date,
  due_date date,
  net_eur numeric(12,2) not null,
  vat_mode text not null check (vat_mode in ('de_vat', 'reverse_charge', 'not_taxable')),
  vat_eur numeric(12,2) not null,
  total_eur numeric(12,2) not null,
  customer jsonb not null,   -- seller's name, address, country, VAT ID at the time of the invoice
  details jsonb not null,    -- order number, product, quantity, unit price, order value, commission rate
  paid_at timestamptz,
  cancelled_at timestamptz,
  emailed_at timestamptz,
  created_at timestamptz not null default now()
);
create unique index invoices_one_commission_per_order on public.invoices (order_id) where kind = 'commission';
create index on public.invoices (company_id);
create index on public.invoices (invoice_date);
alter table public.invoices enable row level security;
create policy invoices_admin_read on public.invoices for select using (public.is_admin());
revoke all on public.invoices from anon;
revoke insert, update, delete, truncate on public.invoices from authenticated;

-- Issues the commission invoice for an accepted order (once). Returns the invoice id, or null without commission.
create or replace function public.create_commission_invoice_internal(p_order uuid) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  o market_orders%rowtype;
  c companies%rowtype;
  v_mode text;
  v_vat numeric;
  v_id uuid;
begin
  select * into o from market_orders where id = p_order;
  if o.id is null or o.accepted_at is null then raise exception 'order not accepted'; end if;
  select id into v_id from invoices where order_id = p_order and kind = 'commission';
  if v_id is not null then return v_id; end if;
  if coalesce(o.commission_eur, 0) <= 0 then return null; end if;
  select * into c from companies where id = o.seller_company_id;
  v_mode := case
    when c.country = 'Germany' then 'de_vat'
    when is_eu_country(c.country) and nullif(trim(c.vat_id), '') is not null then 'reverse_charge'
    when is_eu_country(c.country) then 'de_vat'
    else 'not_taxable' end;
  v_vat := case when v_mode = 'de_vat' then round(o.commission_eur * 0.19, 2) else 0 end;
  insert into invoices (number, kind, company_id, order_id, invoice_date, due_date, net_eur, vat_mode, vat_eur, total_eur,
    customer, details)
  values (document_number_internal('P'), 'commission', c.id, o.id, current_date, current_date + 14, o.commission_eur, v_mode,
    v_vat, o.commission_eur + v_vat,
    jsonb_build_object('name', c.name, 'address', c.address, 'country', c.country, 'vat_id', c.vat_id,
      'seller_code', c.seller_code),
    jsonb_build_object('order_number', o.number, 'product', o.product ->> 'product_name', 'quantity', o.quantity,
      'unit_price', o.unit_price, 'order_value', round(o.quantity * o.unit_price, 2), 'commission_pct', o.commission_pct,
      'accepted_at', o.accepted_at))
  returning id into v_id;
  return v_id;
end $$;
revoke execute on function public.create_commission_invoice_internal(uuid) from public, anon, authenticated;

-- Acceptance = contract: fix price, quantity and commission, reserve the stock, issue the commission invoice
create or replace function public.accept_order_internal(p_order uuid, p_qty integer, p_price numeric, p_actor text) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_pct numeric;
  v_seller uuid;
  v_listing uuid;
begin
  select seller_company_id, listing_id into v_seller, v_listing from market_orders where id = p_order;
  select coalesce(c.commission_pct, (select (value #>> '{}')::numeric from app_settings where key = 'standard_commission_pct'), 0)
    into v_pct from companies c where c.id = v_seller;
  update market_orders set status = 'accepted', quantity = p_qty, unit_price = p_price, accepted_at = now(),
    commission_pct = v_pct, commission_eur = round(p_qty * p_price * v_pct / 100, 2)
  where id = p_order;
  update listings set quantity = greatest(quantity - p_qty, 0), updated_at = now() where id = v_listing;
  perform order_event(p_order, p_actor, 'accepted');
  perform create_commission_invoice_internal(p_order);
end $$;

-- Seller: own invoices and credit notes ("My account → Invoices")
create or replace function public.get_my_invoices() returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(x order by x ->> 'date' desc, x ->> 'number' desc), '[]'::jsonb) from (
    select jsonb_build_object('type', i.kind, 'number', i.number, 'date', i.invoice_date, 'due_date', i.due_date,
      'order_number', i.details ->> 'order_number', 'total_eur', i.total_eur,
      'status', case when i.cancelled_at is not null then 'cancelled' when i.kind = 'cancellation' then 'cancellation'
                     when i.paid_at is not null then 'paid' else 'open' end) x
    from invoices i where i.company_id = public.my_company_id()
    union all
    select jsonb_build_object('type', 'credit_note', 'number', w.credit_note_number, 'date', w.credit_note_date,
      'due_date', null, 'order_number', null, 'total_eur', w.total_eur,
      'status', case when w.paid_out_at is not null then 'paid' else 'open' end)
    from referral_rewards w where w.referrer_company_id = public.my_company_id() and w.credit_note_number is not null
  ) s;
$$;
revoke execute on function public.get_my_invoices() from public, anon;
grant execute on function public.get_my_invoices() to authenticated;

-- One own invoice with everything needed for the PDF
create or replace function public.get_my_invoice(p_number text) returns jsonb
language sql stable security definer set search_path = public as $$
  select to_jsonb(i) - 'company_id' - 'order_id' - 'cancels_invoice_id' - 'emailed_at'
    || jsonb_build_object('cancels_number', (select number from invoices k where k.id = i.cancels_invoice_id))
  from invoices i where i.number = p_number and i.company_id = public.my_company_id();
$$;
revoke execute on function public.get_my_invoice(text) from public, anon;
grant execute on function public.get_my_invoice(text) to authenticated;

-- Admin: all invoices of a month (null: all), newest first
create or replace function public.admin_list_invoices(p_month date default null) returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'admins only'; end if;
  return coalesce((select jsonb_agg(to_jsonb(i) || jsonb_build_object('company', c.name,
      'cancels_number', (select number from invoices k where k.id = i.cancels_invoice_id))
      order by i.invoice_date desc, i.created_at desc)
    from invoices i join companies c on c.id = i.company_id
    where p_month is null or date_trunc('month', i.invoice_date) = date_trunc('month', p_month)), '[]'::jsonb);
end $$;
revoke execute on function public.admin_list_invoices(date) from public, anon;
grant execute on function public.admin_list_invoices(date) to authenticated;

-- Admin: accepted orders with commission but without invoice (e.g. accepted before 17.12.2026), and issuing one
create or replace function public.admin_orders_without_invoice() returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'admins only'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', o.id, 'number', o.number, 'seller', c.name,
      'accepted_at', o.accepted_at, 'commission_eur', o.commission_eur) order by o.accepted_at)
    from market_orders o join companies c on c.id = o.seller_company_id
    where o.accepted_at is not null and o.status in ('accepted', 'paid', 'shipped', 'completed')
      and coalesce(o.commission_eur, 0) > 0
      and not exists (select 1 from invoices i where i.order_id = o.id and i.kind = 'commission')), '[]'::jsonb);
end $$;
revoke execute on function public.admin_orders_without_invoice() from public, anon;
grant execute on function public.admin_orders_without_invoice() to authenticated;

create or replace function public.admin_create_commission_invoice(p_order uuid) returns uuid
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'admins only'; end if;
  return public.create_commission_invoice_internal(p_order);
end $$;
revoke execute on function public.admin_create_commission_invoice(uuid) from public, anon;
grant execute on function public.admin_create_commission_invoice(uuid) to authenticated;

-- Admin: mark paid / not paid
create or replace function public.admin_invoice_paid(p_id uuid, p_paid boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'admins only'; end if;
  update invoices set paid_at = case when p_paid then coalesce(paid_at, now()) end
  where id = p_id and kind = 'commission' and cancelled_at is null;
  if not found then raise exception 'invoice not found or cancelled'; end if;
end $$;
revoke execute on function public.admin_invoice_paid(uuid, boolean) from public, anon;
grant execute on function public.admin_invoice_paid(uuid, boolean) to authenticated;

-- Admin: cancel an invoice with a cancellation invoice (negative amounts, own number). Returns its number.
create or replace function public.admin_cancel_invoice(p_id uuid) returns text
language plpgsql security definer set search_path = public as $$
declare
  i invoices%rowtype;
  v_number text;
begin
  if not public.is_admin() then raise exception 'admins only'; end if;
  select * into i from invoices where id = p_id for update;
  if i.id is null or i.kind <> 'commission' then raise exception 'invoice not found'; end if;
  if i.cancelled_at is not null then raise exception 'invoice already cancelled'; end if;
  v_number := document_number_internal('P');
  insert into invoices (number, kind, company_id, order_id, cancels_invoice_id, invoice_date, net_eur, vat_mode, vat_eur,
    total_eur, customer, details)
  values (v_number, 'cancellation', i.company_id, i.order_id, i.id, current_date, -i.net_eur, i.vat_mode, -i.vat_eur,
    -i.total_eur, i.customer, i.details);
  update invoices set cancelled_at = now() where id = i.id;
  return v_number;
end $$;
revoke execute on function public.admin_cancel_invoice(uuid) from public, anon;
grant execute on function public.admin_cancel_invoice(uuid) to authenticated;
