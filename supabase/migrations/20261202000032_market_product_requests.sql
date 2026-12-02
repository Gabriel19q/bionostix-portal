-- Product requests visible to sellers (decision 02.12.2026): every approved seller sees the open product requests of
-- other companies in the categories it is approved to sell, so wholesalers can make offers. The buyer stays anonymous
-- (no company name, user or e-mail); target price and countries are shown. Applies to all open requests, no opt-out.
-- Never returned: Bionostix reply to the buyer, internal note, company or profile data.
create or replace function public.get_market_product_requests() returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', s.id, 'number', s.number, 'product_name', s.product, 'note', s.details, 'needed_by', s.needed_by,
    'delivery_country', s.delivery_country, 'buyer_country', c.country, 'category', s.category,
    'active_ingredients', s.active_ingredients, 'dosage_form', s.dosage_form, 'test_parameter', s.test_parameter,
    'method', s.method, 'product_type', s.product_type, 'size_variant', s.size_variant,
    'units_per_pack', s.units_per_pack, 'unit', s.unit, 'quantity', s.quantity_packs,
    'quantity_text', s.quantity, 'target_price', s.target_price_eur, 'target_price_text', s.target_price,
    'order_type', s.order_type, 'delivery_schedule', s.delivery_schedule, 'partial_deliveries', s.partial_deliveries,
    'registration_planned', s.registration_planned, 'required_documents', s.required_documents,
    'created_at', s.created_at) order by s.created_at desc), '[]'::jsonb)
  from sourcing_requests s
  join companies c on c.id = s.company_id
  where my_seller_company() is not null
    and s.company_id <> my_seller_company()
    and s.status in ('open', 'in_progress', 'offered')
    and (s.category is null or exists (
      select 1 from company_categories k
      where k.company_id = my_seller_company() and k.role = 'sell' and k.category = s.category and k.status = 'approved'));
$$;

revoke execute on function public.get_market_product_requests() from public, anon;
grant execute on function public.get_market_product_requests() to authenticated;
