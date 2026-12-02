-- Required documents in a request (decision 02.12.2026): the buyer may tick every document type, not only those the
-- seller listed under "Documents available on request". The seller sees them and confirms, declines or counters.
create or replace function public.submit_order(p jsonb) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_buyer uuid := my_buyer_company();
  l listings;
  v_qty integer;
  v_delivery text := trim(coalesce(p ->> 'delivery_country', ''));
  v_final text := nullif(trim(coalesce(p ->> 'final_destination', '')), '');
  v_needed date := nullif(p ->> 'needed_by', '')::date;
  v_docs text[];
  v_offer jsonb;
  v_id uuid;
  v_proposal numeric := nullif(p ->> 'proposed_price', '')::numeric;
begin
  if v_buyer is null then raise exception 'not an approved buyer'; end if;
  if (select count(*) from market_orders where buyer_company_id = v_buyer and created_at > now() - interval '1 day') >= 100 then
    raise exception 'too many requests today';
  end if;
  select * into l from listings where id = nullif(p ->> 'listing_id', '')::uuid;
  if l.id is null or not listing_visible_to(l, v_buyer) then raise exception 'offer not available'; end if;
  v_qty := (p ->> 'quantity')::integer;
  if v_qty is null or v_qty <= 0 then raise exception 'quantity missing'; end if;
  if v_qty > l.quantity then raise exception 'more than available'; end if;
  if l.moq is not null and v_qty < l.moq then raise exception 'below minimum order quantity'; end if;
  if v_delivery = '' then raise exception 'delivery country missing'; end if;
  if not country_allowed(l.ship_mode, l.ship_countries, v_delivery)
     or (v_final is not null and not country_allowed(l.ship_mode, l.ship_countries, v_final)) then
    raise exception 'offer cannot be shipped to this country';
  end if;
  if v_needed is not null and v_needed <= current_date then raise exception 'date must be in the future'; end if;
  v_docs := array(select jsonb_array_elements_text(coalesce(p -> 'required_documents', '[]')));
  -- Buyers may ask for any document type; the seller confirms (or declines / counters) when answering
  if exists (select 1 from unnest(v_docs) d where not (d = any(array['CoA', 'CPP', 'FSC', 'GMP certificate',
      'Registration dossier', 'Stability data', 'Declaration of conformity / CE certificate', 'ISO 13485 certificate',
      'Certificate of origin', 'Other']))) then
    raise exception 'unknown document';
  end if;
  if v_proposal is not null then
    if not l.accepts_price_proposals then raise exception 'seller does not accept price proposals'; end if;
    if v_proposal <= 0 or v_proposal >= l.price then raise exception 'price proposal must be below the offer price'; end if;
  end if;
  v_offer := listing_for_buyer(l, v_buyer);
  insert into market_orders (listing_id, buyer_company_id, seller_company_id, created_by, category, product, unit_price,
    offer_price, price_proposed, quantity, delivery_country, final_destination, needed_by, required_documents, comment)
  values (l.id, v_buyer, l.seller_company_id, auth.uid(), l.category, v_offer - 'seller_country',
    coalesce(round(v_proposal, 2), l.price), l.price, v_proposal is not null,
    v_qty, left(v_delivery, 100), left(v_final, 100), v_needed, v_docs, left(nullif(trim(p ->> 'comment'), ''), 2000))
  returning id into v_id;
  perform order_event(v_id, 'buyer', 'requested');
  return v_id;
end $$;
