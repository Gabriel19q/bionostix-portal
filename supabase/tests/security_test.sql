-- Security and workflow checks. Every failed expectation raises an exception.
\set ON_ERROR_STOP 1

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'admin@bionostix.de'),
  ('00000000-0000-0000-0000-00000000000c', 'buyer@sanicura.example'),
  ('00000000-0000-0000-0000-00000000000d', 'buyer@importer.example'),
  ('00000000-0000-0000-0000-00000000000e', 'pending@applicant.example');
update public.profiles set role = 'admin' where id = '00000000-0000-0000-0000-00000000000a';

create or replace function pg_temp.as_user(u text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claim.sub', u, false);
end $$;

create or replace function pg_temp.expect_error(sql text, label text) returns void language plpgsql as $$
begin
  execute sql;
  raise exception 'FAIL (should have been refused): %', label;
exception when others then
  if sqlerrm like 'FAIL%' then raise; end if;
  raise notice 'ok refused: % (%)', label, sqlerrm;
end $$;

create or replace function pg_temp.expect(cond boolean, label text) returns void language plpgsql as $$
begin
  if not cond then raise exception 'FAIL: %', label; end if;
  raise notice 'ok: %', label;
end $$;

-- Applicants request access ---------------------------------------------------
set role authenticated;
select pg_temp.as_user('00000000-0000-0000-0000-00000000000c');
select public.apply_for_access('Sanicura', 'Germany', 'Somewhere 1', 'eu_wholesaler', 'Buyer C', '+49 7151 123456');
select pg_temp.expect_error($$select public.apply_for_access('Again', 'DE', null, 'eu_wholesaler', null, null)$$, 'second application');
select pg_temp.as_user('00000000-0000-0000-0000-00000000000d');
select pg_temp.expect_error($$select public.apply_for_access('Iraq Importer', 'Iraq', null, 'importer', 'Buyer D', '0176 123456')$$, 'phone without country code');
select public.apply_for_access('Iraq Importer', 'Iraq', null, 'importer', 'Buyer D', '+964 770 123 4567');
select pg_temp.as_user('00000000-0000-0000-0000-00000000000e');
select public.apply_for_access('Pending Co', 'Lebanon', null, 'importer', 'Buyer E', '+961 1 234567');
reset role;

-- Admin approves and lists stock ----------------------------------------------
set role authenticated;
select pg_temp.as_user('00000000-0000-0000-0000-00000000000a');
select pg_temp.expect((select count(*) from public.companies) = 3, 'admin sees all companies');
update public.companies set status = 'approved', verified_on = current_date, license_expires_on = current_date + 365,
  customer_group_id = (select id from public.customer_groups where name = 'EU Wholesale')
  where name = 'Sanicura';
update public.companies set status = 'approved', verified_on = current_date,
  customer_group_id = (select id from public.customer_groups where name = 'Export MENA')
  where name = 'Iraq Importer';
insert into public.manufacturers (name, country) values ('Test Pharma', 'Germany');
insert into public.products (trade_name, active_ingredient, strength, pack_size, manufacturer_id)
  select 'Testamol', 'paracetamol', '500 mg', '20 tablets', id from public.manufacturers;
insert into public.offers (product_id, batch, expiry_date, available_qty, moq, purchase_price, coa_available)
  select id, 'B001', current_date + 400, 1000, 10, 10.00, true from public.products;
insert into public.offers (product_id, batch, expiry_date, available_qty, moq, purchase_price)
  select id, 'B000-EXPIRED', current_date - 1, 50, 1, 9.00 from public.products;
insert into public.products (trade_name, manufacturer_id)
  select 'Upon Request Product', id from public.manufacturers;
insert into public.offers (product_id, moq)
  select id, 100 from public.products where trade_name = 'Upon Request Product';
reset role;

-- Approved EU customer -------------------------------------------------------
set role authenticated;
select pg_temp.as_user('00000000-0000-0000-0000-00000000000c');
select pg_temp.expect((select count(*) from public.offers) = 0, 'customer cannot read offers table');
select pg_temp.expect((select count(*) from public.companies) = 0, 'customer cannot read companies table');
select pg_temp.expect((select count(*) from public.get_catalog()) = 2, 'catalog hides expired batch, shows on-request row');
select pg_temp.expect((select unit_price is null and available_qty is null and expiry_date is null and batch = ''
  from public.get_catalog() where trade_name = 'Upon Request Product'), 'on-request row has no price, qty, expiry, batch');
select pg_temp.expect((select unit_price from public.get_catalog() where batch = 'B001') = 10.80, 'EU price = 10.00 + 8%');
select pg_temp.expect((select coa_available from public.get_catalog() where batch = 'B001'), 'customer sees COA availability');
select pg_temp.expect_error($$select purchase_price from public.get_catalog()$$, 'purchase price not in catalog');
select pg_temp.expect((select can_request from public.get_my_company()), 'approved company can request');
select pg_temp.expect_error($$update public.profiles set role = 'admin' where id = auth.uid()$$, 'self-promotion to admin');
select pg_temp.expect_error($$update public.profiles set company_id = null where id = auth.uid()$$, 'changing own company');
select pg_temp.expect_error(
  $$select public.submit_request(jsonb_build_array(jsonb_build_object('offer_id', (select offer_id from public.get_catalog() where batch = 'B001'), 'qty', 5)), null, 'Germany', current_date + 30)$$,
  'quantity below MOQ');
select pg_temp.expect_error(
  $$select public.submit_request(jsonb_build_array(jsonb_build_object('offer_id', (select offer_id from public.get_catalog() where batch = 'B001'), 'qty', 5000)), null, 'Germany', current_date + 30)$$,
  'quantity above available stock');
select pg_temp.expect_error(
  $$select public.submit_request(jsonb_build_array(
      jsonb_build_object('offer_id', (select offer_id from public.get_catalog() where batch = 'B001'), 'qty', 20),
      jsonb_build_object('offer_id', (select offer_id from public.get_catalog() where batch = 'B001'), 'qty', 20)), null, 'Germany', current_date + 30)$$,
  'same batch twice');
select pg_temp.expect_error(
  $$select public.submit_request(jsonb_build_array(jsonb_build_object('offer_id', (select offer_id from public.get_catalog() where batch = 'B001'), 'qty', 20)), null, 'Germany', null)$$,
  'delivery deadline missing');
select pg_temp.expect_error(
  $$select public.submit_request(jsonb_build_array(jsonb_build_object('offer_id', (select offer_id from public.get_catalog() where batch = 'B001'), 'qty', 20)), null, 'Germany', current_date)$$,
  'delivery deadline not in the future');
select pg_temp.expect_error(
  $$select public.submit_request(jsonb_build_array(jsonb_build_object('offer_id', (select offer_id from public.get_catalog() where batch = 'B001'), 'qty', 20)), null, '', current_date + 30)$$,
  'delivery country missing');
select public.submit_request(
  jsonb_build_array(jsonb_build_object('offer_id', (select offer_id from public.get_catalog() where batch = 'B001'), 'qty', 20,
    'min_expiry', (current_date + 400)::text)),
  'Please confirm by Friday', 'Germany', current_date + 30);
select pg_temp.expect((select delivery_deadline from public.get_my_requests()) = current_date + 30, 'delivery deadline stored');
select pg_temp.expect((select min_expiry_date is null from public.get_my_request_items()), 'min expiry ignored where batch has an expiry date');
select pg_temp.expect((select unit_price_snapshot from public.get_my_request_items()) = 10.80, 'price snapshot stored');
select pg_temp.expect((select count(*) from public.request_item_costs) = 0, 'customer cannot read cost snapshot');
select pg_temp.expect((select count(*) from public.get_my_request_history()) = 1, 'history logged on create');
-- A direct UPDATE is not an error under RLS, it just affects no rows
update public.requests set status = 'completed';
select pg_temp.expect((select status from public.get_my_requests()) = 'new', 'direct status update has no effect');
reset role;

-- Other customer sees own prices and nothing of Sanicura ------------------------
set role authenticated;
select pg_temp.as_user('00000000-0000-0000-0000-00000000000d');
select pg_temp.expect((select unit_price from public.get_catalog() where batch = 'B001') = 11.50, 'MENA price = 10.00 + 15%');
select pg_temp.expect((select count(*) from public.get_my_requests()) = 0, 'cannot see other company requests');
select pg_temp.expect((select count(*) from public.get_my_request_items()) = 0, 'cannot see other company items');
reset role;

-- Pending applicant -----------------------------------------------------------
set role authenticated;
select pg_temp.as_user('00000000-0000-0000-0000-00000000000e');
select pg_temp.expect((select count(*) from public.get_catalog()) = 0, 'pending applicant sees no catalog');
select pg_temp.expect(not (select can_request from public.get_my_company()), 'pending applicant cannot request');
select pg_temp.expect_error(
  $$select public.submit_request(jsonb_build_array(jsonb_build_object('offer_id', gen_random_uuid(), 'qty', 20)), null, 'Lebanon', current_date + 30)$$,
  'pending applicant submits request');
reset role;

-- Workflow: changes proposed -> customer accepts = order confirmed -> no more cancelling
set role authenticated;
select pg_temp.as_user('00000000-0000-0000-0000-00000000000c');
select pg_temp.expect_error($$select public.admin_set_request_status((select id from public.get_my_requests()), 'changes_proposed')$$, 'customer uses admin function');
select pg_temp.expect_error($$select public.customer_respond((select id from public.get_my_requests()), true)$$, 'accept before changes are proposed');
select pg_temp.as_user('00000000-0000-0000-0000-00000000000a');
select public.admin_set_request_status((select id from public.requests), 'in_review');
select public.admin_set_request_status((select id from public.requests), 'changes_proposed', 'Only 15 packs available');
select pg_temp.as_user('00000000-0000-0000-0000-00000000000c');
select public.customer_respond((select id from public.get_my_requests()), true);
select pg_temp.expect((select status from public.get_my_requests()) = 'changes_accepted', 'customer accepted changes');
select pg_temp.expect((select count(*) from public.get_my_request_history()) = 4, 'four history entries');
select pg_temp.expect((select note from public.get_my_request_history() where new_status = 'changes_proposed') = 'Only 15 packs available', 'admin note stored');
select pg_temp.expect(
  (select array_agg(new_status::text order by created_at, id) from public.get_my_request_history())
    = array['new', 'in_review', 'changes_proposed', 'changes_accepted'],
  'history in time order');
select pg_temp.expect(
  (select count(distinct created_at) from public.get_my_request_history()) = 4, 'every history entry has its own timestamp');
-- Proforma = order confirmation: needs the payment deadline and the uploaded proforma
select pg_temp.as_user('00000000-0000-0000-0000-00000000000a');
select pg_temp.expect_error($$select public.admin_set_request_status((select id from public.requests), 'proforma_sent')$$, 'proforma without payment deadline');
update public.requests set payment_due_date = current_date + 3;
select pg_temp.expect_error($$select public.admin_set_request_status((select id from public.requests), 'proforma_sent')$$, 'proforma without document');
insert into public.documents (storage_path, file_name, doc_type, request_id)
  select 'request/' || id || '/pi.pdf', 'pi.pdf', 'proforma', id from public.requests;
select public.admin_set_request_status((select id from public.requests), 'proforma_sent');
select pg_temp.as_user('00000000-0000-0000-0000-00000000000c');
select pg_temp.expect((select payment_due_date from public.get_my_requests()) = current_date + 3, 'customer sees payment deadline');
select pg_temp.expect_error($$select public.customer_respond((select id from public.get_my_requests()), false)$$, 'cancel after proforma (order confirmation)');
reset role;

-- Storage ---------------------------------------------------------------------
set role authenticated;
select pg_temp.as_user('00000000-0000-0000-0000-00000000000c');
insert into storage.objects (bucket_id, name)
  values ('documents', 'company/' || public.my_company_id() || '/licence.pdf');
select public.add_company_document('company/' || public.my_company_id() || '/licence.pdf', 'licence.pdf', 'license');
select pg_temp.expect_error(
  $$insert into storage.objects (bucket_id, name) values ('documents', 'company/' || gen_random_uuid() || '/x.pdf')$$,
  'upload into another company folder');
select pg_temp.expect_error(
  $$select public.add_company_document('company/' || gen_random_uuid() || '/x.pdf', 'x.pdf', 'license')$$,
  'register document of another company');
select pg_temp.expect_error(
  $$select public.add_company_document('company/' || public.my_company_id() || '/p.pdf', 'p.pdf', 'proforma')$$,
  'customer registers a proforma');
select pg_temp.expect((select count(*) from public.get_my_documents() where company_id is not null) = 1, 'customer sees own document');
reset role;

-- Request documents: admin uploads a proforma, only the requesting company can read it
set role authenticated;
select pg_temp.as_user('00000000-0000-0000-0000-00000000000a');
insert into storage.objects (bucket_id, name)
  select 'documents', 'request/' || id || '/proforma.pdf' from public.requests limit 1;
select pg_temp.as_user('00000000-0000-0000-0000-00000000000c');
select pg_temp.expect((select count(*) from storage.objects where name like 'request/%') = 1, 'customer reads own request document');
select pg_temp.as_user('00000000-0000-0000-0000-00000000000d');
select pg_temp.expect((select count(*) from storage.objects where name like 'request/%') = 0, 'other customer cannot read it');
select pg_temp.expect((select count(*) from storage.objects where name like 'company/%') = 0, 'other customer cannot read licence');
reset role;

-- On-request rows can be requested: no stock limit, MOQ still applies, price stays open
-- The on-request product is sold by Bionostix Germany, Testamol by Sanicura (default): one order is split per seller
set role authenticated;
select pg_temp.as_user('00000000-0000-0000-0000-00000000000a');
update public.products set seller = 'bionostix_germany' where trade_name = 'Upon Request Product';
select pg_temp.as_user('00000000-0000-0000-0000-00000000000d');
select pg_temp.expect((select seller from public.get_catalog() where batch = 'B001') = 'sanicura', 'catalog shows seller, default Sanicura');
select pg_temp.expect_error(
  $$select public.submit_request(jsonb_build_array(jsonb_build_object('offer_id', (select offer_id from public.get_catalog() where trade_name = 'Upon Request Product'), 'qty', 50)), null, 'Iraq', current_date + 30)$$,
  'on-request row below MOQ');
select pg_temp.expect_error(
  $$select public.submit_request(jsonb_build_array(jsonb_build_object(
    'offer_id', (select offer_id from public.get_catalog() where trade_name = 'Upon Request Product'), 'qty', 5000,
    'min_expiry', current_date::text)), null, 'Iraq', current_date + 30)$$,
  'minimum expiry in the past');
select pg_temp.expect(array_length(public.submit_request(jsonb_build_array(
  jsonb_build_object('offer_id', (select offer_id from public.get_catalog() where trade_name = 'Upon Request Product'), 'qty', 5000,
    'min_expiry', (current_date + 365)::text),
  jsonb_build_object('offer_id', (select offer_id from public.get_catalog() where batch = 'B001'), 'qty', 20)),
  null, 'Iraq', current_date + 30), 1) = 2, 'mixed sellers: two request ids returned');
select pg_temp.expect((select count(distinct product_id) from public.get_my_request_items()) = 2, 'request lines carry the product');
select pg_temp.expect((select count(*) from public.get_my_requests()) = 2, 'one request per seller');
select pg_temp.expect((select array_agg(seller::text order by seller::text) from public.get_my_requests())
  = array['bionostix_germany', 'sanicura'], 'each request carries its seller');
select pg_temp.expect((select count(*) from public.get_my_request_items()) = 2, 'every line in exactly one request');
select pg_temp.expect((select min_expiry_date from public.get_my_request_items() where trade_name = 'Upon Request Product') = current_date + 365, 'min expiry stored for line without expiry date');
select pg_temp.expect((select unit_price_snapshot is null from public.get_my_request_items() where trade_name = 'Upon Request Product'), 'on-request price stays open');
reset role;

-- Usage tracking
set role authenticated;
select pg_temp.as_user('00000000-0000-0000-0000-00000000000c');
select public.log_activity('login');
select public.log_activity('view_catalog', '/portal');
select public.log_activity('export', '/portal', '{"rows": 12}'::jsonb);
select pg_temp.expect_error($$select public.log_activity('hack')$$, 'unknown activity event');
select pg_temp.expect((select count(*) from public.activity_log) = 0, 'customer cannot read activity log');
select pg_temp.expect((select count(*) from public.admin_activity_overview()) = 0, 'customer gets no overview');
select pg_temp.expect_error($$insert into public.activity_log (user_id, event) values (auth.uid(), 'login')$$, 'customer cannot insert directly');
select pg_temp.as_user('00000000-0000-0000-0000-00000000000a');
select public.log_activity('view_catalog');
select pg_temp.expect((select count(*) from public.activity_log) = 3, 'admin activity is not logged, customer activity is');
select pg_temp.expect((select visits_30d from public.admin_activity_overview() where email = 'buyer@sanicura.example') = 1, 'three events = one visit');
select pg_temp.expect((select exports_30d from public.admin_activity_overview() where email = 'buyer@sanicura.example') = 1, 'export counted');
reset role;
set role anon;
select pg_temp.expect_error($$select public.log_activity('login')$$, 'anon cannot log');
reset role;

-- Assigning users to companies
set role authenticated;
select pg_temp.as_user('00000000-0000-0000-0000-00000000000e');
select pg_temp.expect_error($$select public.admin_assign_user_company(auth.uid(), (select id from public.get_my_company()))$$, 'customer cannot assign users');
select pg_temp.as_user('00000000-0000-0000-0000-00000000000a');
select public.admin_assign_user_company('00000000-0000-0000-0000-00000000000e', (select id from public.companies where name = 'Sanicura'));
select pg_temp.expect_error($$select public.admin_assign_user_company('00000000-0000-0000-0000-00000000000a', (select id from public.companies where name = 'Sanicura'))$$, 'admin not assignable to a company');
select pg_temp.as_user('00000000-0000-0000-0000-00000000000e');
select pg_temp.expect((select name from public.get_my_company()) = 'Sanicura', 'moved user now belongs to Sanicura');
select pg_temp.expect((select count(*) from public.get_my_requests()) = 1, 'and sees Sanicura requests');
reset role;

-- Markets per offer and offer validity (18 Nov 2026) ------------------------------------------
set role authenticated;
select pg_temp.as_user('00000000-0000-0000-0000-00000000000a');
insert into public.products (trade_name, manufacturer_id, seller)
  select 'Market Product', id, 'bionostix_germany' from public.manufacturers where name = 'Test Pharma';
insert into public.offers (product_id, batch, expiry_date, available_qty, moq, purchase_price, market_mode, market_countries, valid_until)
  select p.id, v.batch, current_date + 200, 100, 1, 5.00, v.mode, v.countries, v.valid
  from public.products p,
       (values ('M-ONLY-IRAQ', 'only', array['Iraq'], null::date),
               ('M-EXCEPT-DE', 'except', array['Germany'], null::date),
               ('M-OFFER-EXPIRED', 'all', '{}'::text[], current_date - 1),
               ('M-VALID', 'all', '{}'::text[], current_date + 10)) as v(batch, mode, countries, valid)
  where p.trade_name = 'Market Product';
reset role;
create temp table market_ids as select batch, id from public.offers where batch like 'M-%';
grant select on market_ids to authenticated;

set role authenticated;
select pg_temp.as_user('00000000-0000-0000-0000-00000000000c'); -- Sanicura, Germany
select pg_temp.expect((select array_agg(batch order by batch) from public.get_catalog() where trade_name = 'Market Product')
  = array['M-VALID'], 'German buyer: only-Iraq, except-Germany and expired offers are hidden');
select pg_temp.expect((select valid_until from public.get_catalog() where batch = 'M-VALID') = current_date + 10, 'catalog shows valid until');
select pg_temp.expect_error($$select market_countries from public.get_catalog()$$, 'market list stays internal');
select pg_temp.expect_error($$select public.submit_request(jsonb_build_array(jsonb_build_object(
  'offer_id', (select id from market_ids where batch = 'M-EXCEPT-DE'), 'qty', 5)), null, 'Iraq', current_date + 30)$$,
  'German buyer cannot order an offer excluded for Germany (even with another delivery country)');
select pg_temp.expect_error($$select public.submit_request(jsonb_build_array(jsonb_build_object(
  'offer_id', (select id from market_ids where batch = 'M-OFFER-EXPIRED'), 'qty', 5)), null, 'Germany', current_date + 30)$$,
  'offer past its validity cannot be ordered');

select pg_temp.as_user('00000000-0000-0000-0000-00000000000d'); -- Iraq Importer
select pg_temp.expect((select array_agg(batch order by batch) from public.get_catalog() where trade_name = 'Market Product')
  = array['M-EXCEPT-DE', 'M-ONLY-IRAQ', 'M-VALID'], 'Iraqi buyer sees offers allowed for Iraq');
select pg_temp.expect_error($$select public.submit_request(jsonb_build_array(jsonb_build_object(
  'offer_id', (select id from market_ids where batch = 'M-EXCEPT-DE'), 'qty', 5)), null, 'Germany', current_date + 30)$$,
  'delivery into an excluded country is refused');
select pg_temp.expect_error($$select public.submit_request(jsonb_build_array(jsonb_build_object(
  'offer_id', (select id from market_ids where batch = 'M-ONLY-IRAQ'), 'qty', 5)), null, 'Lebanon', current_date + 30)$$,
  'delivery outside the allowed countries is refused');
select pg_temp.expect(array_length(public.submit_request(jsonb_build_array(jsonb_build_object(
  'offer_id', (select id from market_ids where batch = 'M-ONLY-IRAQ'), 'qty', 5)), null, 'Iraq', current_date + 30), 1) = 1,
  'delivery into an allowed country works');
reset role;

-- Sourcing requests (18 Nov 2026) -------------------------------------------------------------------
insert into auth.users (id, email) values ('00000000-0000-0000-0000-00000000000f', 'pending2@applicant.example');
set role authenticated;
select pg_temp.as_user('00000000-0000-0000-0000-00000000000f');
select public.apply_for_access('Pending Two', 'Jordan', null, 'importer', 'Buyer F', '+962 6 1234567');
select pg_temp.expect_error($$select public.submit_sourcing_request('Product X', null, null, null, null, 'Jordan')$$,
  'unapproved company cannot send sourcing requests');

select pg_temp.as_user('00000000-0000-0000-0000-00000000000c');
select pg_temp.expect(public.submit_sourcing_request('Metformin 1000 mg', E'Tender list:\n1. Metformin 1000 mg x 180', '5,000 packs', 'max. EUR 4', current_date + 60, 'Germany') is not null,
  'approved customer sends a sourcing request');
select public.log_activity('submit_sourcing', '/portal/sourcing');
select pg_temp.expect((select count(*) from public.get_my_sourcing_requests()) = 1, 'customer sees own sourcing request');
select pg_temp.expect((select number like 'SRC-%' and status = 'open' from public.get_my_sourcing_requests()), 'numbered and open');
select pg_temp.expect((select count(*) from public.sourcing_requests) = 0, 'customer cannot read the sourcing table');
select pg_temp.expect_error($$select internal_note from public.get_my_sourcing_requests()$$, 'internal note not exposed');
select pg_temp.expect_error($$insert into public.sourcing_requests (company_id, product, delivery_country) values ((select id from public.get_my_company()), 'x', 'Germany')$$,
  'customer cannot insert directly');
select pg_temp.expect_error($$select public.submit_sourcing_request('  ', null, null, null, null, 'Germany')$$, 'product required');
select pg_temp.expect_error($$select public.submit_sourcing_request('X', null, null, null, current_date, 'Germany')$$, 'needed-by date in the past');

select pg_temp.as_user('00000000-0000-0000-0000-00000000000d');
select pg_temp.expect((select count(*) from public.get_my_sourcing_requests()) = 0, 'other company does not see it');

select pg_temp.as_user('00000000-0000-0000-0000-00000000000a');
update public.sourcing_requests set status = 'offered', reply = 'We can offer 5,000 packs.', internal_note = 'cost EUR 2.10';
select pg_temp.as_user('00000000-0000-0000-0000-00000000000c');
select pg_temp.expect((select status = 'offered' and reply = 'We can offer 5,000 packs.' from public.get_my_sourcing_requests()),
  'customer sees status and reply');
reset role;
set role anon;
select pg_temp.expect_error($$select public.submit_sourcing_request('X', null, null, null, null, 'Germany')$$, 'anon sends sourcing request');
select pg_temp.expect_error($$select * from public.get_my_sourcing_requests()$$, 'anon reads sourcing requests');
reset role;

-- Anonymous visitors ------------------------------------------------------------
set role anon;
select pg_temp.expect_error($$select * from public.get_catalog()$$, 'anon reads catalog');
select pg_temp.expect_error($$select * from public.products$$, 'anon reads products');
select pg_temp.expect_error($$select public.submit_request('[]'::jsonb, null, 'Germany', current_date + 30)$$, 'anon submits request');
reset role;


-- Internal helpers are not callable anonymously ------------------------------------
set role anon;
select pg_temp.expect_error($$select public.is_admin()$$, 'anon calls is_admin');
select pg_temp.expect_error($$select public.get_my_company()$$, 'anon calls get_my_company');
reset role;

-- Marketplace registration (stage 1a) -----------------------------------------
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000f1', 'seller@example.test'),
  ('00000000-0000-0000-0000-0000000000f2', 'buyer2@example.test');
set role authenticated;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000f1');
select pg_temp.expect_error($$select public.apply_for_access_v2('{"name":"Seller Co","contact_name":"S","phone":"+49 711 123456","wants_buy":true,"version":"t1","sites":[{"country":"Germany"}],"buy_categories":["pharma"],"consents":{"terms":true,"confidentiality":true}}'::jsonb)$$, 'buyer without accepting the buyer terms');
select pg_temp.expect_error($$select public.apply_for_access_v2('{"name":"Seller Co","contact_name":"S","phone":"+49 711 123456","wants_sell":true,"version":"t1","sites":[{"country":"Germany"}],"sell_categories":["ivd"],"seller_description":"EU wholesaler with broad portfolio","consents":{"terms":true,"confidentiality":true,"commission":true}}'::jsonb)$$, 'IVD seller without IVDR confirmation');
select pg_temp.expect_error($$select public.apply_for_access_v2('{"name":"Seller Co","contact_name":"S","phone":"+49 711 123456","wants_sell":true,"version":"t1","sites":[],"sell_categories":["pharma"],"seller_description":"EU wholesaler with broad portfolio","consents":{"terms":true,"confidentiality":true,"commission":true}}'::jsonb)$$, 'no site');
select pg_temp.expect_error($$select public.apply_for_access_v2('{"name":"Seller Co","contact_name":"S","phone":"+49 711 123456","wants_sell":true,"version":"t1","sites":[{"country":"Germany"}],"sell_categories":["weapons"],"seller_description":"EU wholesaler with broad portfolio","consents":{"terms":true,"confidentiality":true,"commission":true}}'::jsonb)$$, 'unknown category');
select public.apply_for_access_v2('{"name":"Seller Co","contact_name":"S","phone":"+49 711 123456","wants_buy":true,"wants_sell":true,"version":"t1","sites":[{"country":"Germany","address":"A 1"},{"country":"Austria"}],"buy_categories":["pharma"],"sell_categories":["pharma","ivd","supplements"],"ivdr_confirmed":true,"seller_description":"EU wholesaler with broad portfolio","consents":{"terms":true,"confidentiality":true,"buyer_terms":true,"newsletter":true}}'::jsonb);
select pg_temp.expect((public.get_my_account() -> 'company' ->> 'seller_code') ~ '^#[0-9]{5}$', 'seller gets anonymous number #12345');
select pg_temp.expect((public.get_my_account() -> 'company' ->> 'company_no') = (public.get_my_account() -> 'company' ->> 'seller_code'), 'seller: company number = seller number');
select pg_temp.expect(jsonb_array_length(public.get_my_account() -> 'sites') = 2, 'two sites stored');
select pg_temp.expect(jsonb_array_length(public.get_my_account() -> 'categories') = 4, 'four categories stored (1 buy, 3 sell)');
select pg_temp.expect(public.get_my_account() ->> 'newsletter' = 'pending', 'newsletter waits for double opt-in');
select pg_temp.expect(not public.confirm_newsletter('00000000-0000-0000-0000-000000000000'), 'wrong newsletter token does nothing');
select pg_temp.expect(public.confirm_newsletter(public.get_newsletter_token()), 'newsletter confirmed with token');
select pg_temp.expect(public.get_my_account() ->> 'newsletter' = 'confirmed', 'newsletter shows confirmed');
select pg_temp.expect((public.get_my_account() -> 'company' ->> 'commission_pct') is null, 'commission hidden until approved');
select pg_temp.expect((select count(*) from public.consents) = 0, 'consents table invisible to applicant');
select pg_temp.expect((select count(*) from public.company_sites) = 0, 'sites table invisible to applicant');
select pg_temp.expect_error($$select public.add_company_document_v2('company/00000000-0000-0000-0000-000000000000/x.pdf','x.pdf','wholesale_licence')$$, 'document in foreign folder');
select pg_temp.expect_error($$select public.add_company_document_v2('company/' || public.my_company_id() || '/x.pdf','x.pdf','passport')$$, 'unknown document kind');
select public.add_company_document_v2('company/' || public.my_company_id() || '/x.pdf', 'x.pdf', 'wholesale_licence',
  ((public.get_my_account() -> 'sites' -> 0 ->> 'id'))::uuid, 'pharma');
select pg_temp.expect(jsonb_array_length(public.get_my_account() -> 'documents') = 1, 'document registered');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000f2');
select public.apply_for_access_v2('{"name":"Buyer Two","contact_name":"B","phone":"+964 770 1234567","wants_buy":true,"version":"t1","sites":[{"country":"Iraq"}],"buy_categories":["pharma","supplements"],"consents":{"terms":true,"confidentiality":true,"buyer_terms":true}}'::jsonb);
select pg_temp.expect((public.get_my_account() -> 'company' ->> 'seller_code') is null, 'buyer has no seller code');
select pg_temp.expect((public.get_my_account() -> 'company' ->> 'company_no') ~ '^#[0-9]{5}$', 'buyer has a company number #12345');
select pg_temp.expect(public.get_my_account() ->> 'newsletter' is null, 'no newsletter consent without tick');
select pg_temp.expect_error($$select public.apply_for_access_v2('{"name":"X","contact_name":"B","phone":"+964 770 1234567","wants_buy":true,"version":"t1","sites":[{"country":"Iraq"}],"consents":{"terms":true,"confidentiality":true}}'::jsonb)$$, 'second application of buyer');
reset role;
create temp table other_site as select s.id from public.company_sites s join public.companies c on c.id = s.company_id where c.name = 'Seller Co' limit 1;
grant select on other_site to authenticated;
set role authenticated;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000f2');
select pg_temp.expect_error($$select public.add_company_document_v2('company/' || public.my_company_id() || '/y.pdf','y.pdf','import_licence',(select id from other_site))$$, 'site of another company');
reset role;
select pg_temp.expect((select count(*) from public.consents where kind = 'commission') = 0, 'seller terms are not accepted at registration');
select pg_temp.expect((select count(*) from public.consents where kind = 'buyer_terms') = 2, 'buyer terms accepted by both buyers at registration');
select pg_temp.expect((select count(*) from public.consents where kind = 'newsletter' and confirmed_at is not null) = 1, 'newsletter consent confirmed once');
set role anon;
select pg_temp.expect_error($$select public.get_my_account()$$, 'anon cannot call get_my_account');
select pg_temp.expect_error($$select public.apply_for_access_v2('{}'::jsonb)$$, 'anon cannot apply');
reset role;
update public.consents set confirmed_at = null where kind = 'newsletter';
create temp table seller_token as select confirm_token from public.consents where kind = 'newsletter';
grant select on seller_token to authenticated;
set role authenticated;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000f2');
select pg_temp.expect(not public.confirm_newsletter((select confirm_token from seller_token)), 'cannot confirm another user''s newsletter');
reset role;
select pg_temp.expect((select confirmed_at from public.consents where kind = 'newsletter') is null, 'foreign token left unconfirmed');

-- Marketplace settings (stage 1b) ------------------------------------------------
insert into public.app_settings (key, value) values ('standard_commission_pct', '3');
update public.companies set sell_status = 'approved' where name = 'Seller Co';
set role authenticated;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000f1');
select pg_temp.expect((public.get_my_account() -> 'company' ->> 'commission_pct') is null, 'no rate before Bionostix enters the agreed one');
select pg_temp.expect((select count(*) from public.app_settings) = 0, 'settings invisible to sellers');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000f2');
select pg_temp.expect((public.get_my_account() -> 'company' ->> 'commission_pct') is null, 'buyer never sees a commission');
reset role;
update public.companies set commission_pct = 2.5 where name = 'Seller Co';
set role authenticated;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000f1');
select pg_temp.expect((public.get_my_account() -> 'company' ->> 'commission_pct')::numeric = 2.5, 'seller sees the individually agreed rate');
reset role;

-- Marketplace listings (stage 1c) ------------------------------------------------
update public.companies set status = 'approved' where name = 'Seller Co';
update public.company_categories set status = 'approved'
  where role = 'sell' and category in ('pharma', 'supplements') and company_id = (select id from public.companies where name = 'Seller Co');
create temp table good_offer as select '{"category":"pharma","product_name":"Paracetamol 500 mg tablets","brand":"Examplamol",
  "active_ingredients":"Paracetamol 500 mg","dosage_form":"Tablet","units_per_pack":20,"unit":"tablets",
  "packaging_language":"German","quantity":1000,"price":1.2,"expiry_date":"2030-05-31","incoterm":"EXW",
  "incoterm_place":"Hamburg","valid_until":"2030-01-01","ship_mode":"except","ship_countries":["Russia"],
  "documents_available":["CoA","CPP"],"country_prices":[{"country":"Iraq","price":1.1}]}'::jsonb as o;
grant select on good_offer to authenticated;
set role authenticated;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000f2');
select pg_temp.expect_error($$select public.save_listings(jsonb_build_array((select o from good_offer)))$$, 'buyer cannot list offers');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000f1');
select pg_temp.expect_error($$select public.save_listings(jsonb_build_array((select o from good_offer)))$$, 'no publishing before the commission is confirmed');
select pg_temp.expect_error($$select public.confirm_my_commission(2.5)$$, 'old confirmation function no longer callable');
select pg_temp.expect_error($$select public.accept_seller_terms(2.0, 't1')$$, 'only the rate entered by Bionostix can be confirmed');
select pg_temp.expect_error($$select public.accept_seller_terms(2.5, '')$$, 'seller terms need a version');
select public.accept_seller_terms(2.5, 't1');
select pg_temp.expect((public.get_my_account() -> 'company' ->> 'commission_confirmed')::boolean, 'seller confirmed the commission');
select pg_temp.expect(public.save_listings(jsonb_build_array((select o from good_offer))) = 1, 'approved seller saves an offer');
select pg_temp.expect(jsonb_array_length(public.get_my_listings()) = 1, 'seller sees own offer');
select pg_temp.expect((public.get_my_listings() -> 0 -> 'country_prices' -> 0 ->> 'price')::numeric = 1.1, 'country price stored');
select pg_temp.expect_error($$select public.save_listings(jsonb_build_array((select o from good_offer) || '{"category":"ivd"}'))$$, 'category not approved');
select pg_temp.expect_error($$select public.save_listings(jsonb_build_array((select o from good_offer) - 'active_ingredients'))$$, 'pharma without ingredients');
select pg_temp.expect_error($$select public.save_listings(jsonb_build_array((select o from good_offer) || '{"dosage_form":"Other"}'))$$, 'Other without description');
select pg_temp.expect_error($$select public.save_listings(jsonb_build_array((select o from good_offer) || '{"min_shelf_life_months":24}'))$$, 'two expiry values');
select pg_temp.expect_error($$select public.save_listings(jsonb_build_array((select o from good_offer) || '{"expiry_date":"2020-01-01"}'))$$, 'expired product');
select pg_temp.expect_error($$select public.save_listings(jsonb_build_array((select o from good_offer) || '{"price":0}'))$$, 'zero price');
select pg_temp.expect_error($$select public.save_listings(jsonb_build_array((select o from good_offer) || '{"documents_available":["Passport"]}'))$$, 'unknown document');
select pg_temp.expect_error($$select public.save_listings(jsonb_build_array((select o from good_offer) || '{"buyers_mode":"only","buyers_countries":[]}'))$$, 'only-rule without countries');
select pg_temp.expect(public.save_listings(jsonb_build_array((select o from good_offer) || jsonb_build_object('id', public.get_my_listings() -> 0 ->> 'id', 'quantity', 500))) = 1, 'seller updates own offer');
select pg_temp.expect((public.get_my_listings() -> 0 ->> 'quantity')::int = 500 and jsonb_array_length(public.get_my_listings()) = 1, 'update did not duplicate');
-- Sales terms per listing (03.12.2026)
select pg_temp.expect_error($$select public.save_listings(jsonb_build_array((select o from good_offer) || '{"payment_terms":"Pay whenever"}'))$$, 'unknown payment terms refused');
select pg_temp.expect_error($$select public.save_listings(jsonb_build_array((select o from good_offer) || '{"payment_terms":"Other"}'))$$, 'payment terms Other without description');
select pg_temp.expect_error($$select public.save_listings(jsonb_build_array((select o from good_offer) || '{"warranty_months":0}'))$$, 'claims for defects at least 1 month');
select pg_temp.expect_error($$select public.save_listings(jsonb_build_array((select o from good_offer) || '{"warranty_months":61}'))$$, 'claims for defects at most 60 months');
select pg_temp.expect(public.save_listings(jsonb_build_array((select o from good_offer) || jsonb_build_object('id', public.get_my_listings() -> 0 ->> 'id', 'quantity', 500,
  'payment_terms', 'Net 30 days', 'partial_deliveries', false, 'warranty_months', 24, 'other_terms', 'Delivery on EUR pallets'))) = 1, 'seller saves sales terms');
select pg_temp.expect(public.get_my_listings() -> 0 ->> 'payment_terms' = 'Net 30 days' and (public.get_my_listings() -> 0 ->> 'warranty_months')::int = 24, 'sales terms stored');
select pg_temp.expect((select count(*) from public.listings) = 0, 'listings table invisible to sellers');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000f2');
select pg_temp.expect(jsonb_array_length(public.get_my_listings()) = 0, 'buyer sees no seller offers here');
reset role;
create temp table seller_offer as select id from public.listings limit 1;
grant select on seller_offer to authenticated;
insert into auth.users (id, email) values ('00000000-0000-0000-0000-0000000000f3', 'seller2@example.test');
set role authenticated;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000f3');
select public.apply_for_access_v2('{"name":"Seller Two","contact_name":"S2","phone":"+49 711 654321","wants_sell":true,"version":"t1","sites":[{"country":"Germany"}],"sell_categories":["pharma"],"seller_description":"Another EU wholesaler for tests","consents":{"terms":true,"confidentiality":true,"commission":true}}'::jsonb);
reset role;
update public.companies set status = 'approved', sell_status = 'approved', commission_pct = 3, commission_confirmed_pct = 3 where name = 'Seller Two';
update public.company_categories set status = 'approved' where company_id = (select id from public.companies where name = 'Seller Two');
set role authenticated;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000f3');
select pg_temp.expect_error($$select public.save_listings(jsonb_build_array((select o from good_offer) || jsonb_build_object('id', (select id from seller_offer))))$$, 'cannot overwrite another seller''s offer');
select pg_temp.expect(public.end_listings(array[(select id from seller_offer)]) = 0, 'cannot end another seller''s offer');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000f1');
select pg_temp.expect(public.end_listings(array[(select id from seller_offer)]) = 1, 'seller ends own offer');
reset role;
select pg_temp.expect((select status from public.listings limit 1) = 'ended', 'offer marked ended');

-- Registration on one page: application in metadata, files in pending/<user>/ --------
insert into auth.users (id, email, raw_user_meta_data) values ('00000000-0000-0000-0000-0000000000f4', 'onepage@example.test',
  '{"full_name":"One Page","application":{"name":"One Page Co","contact_name":"O","phone":"+49 711 777777","wants_buy":true,"wants_sell":true,"version":"t1","sites":[{"country":"Germany"},{"country":"Iraq"}],"buy_categories":["pharma"],"sell_categories":["supplements"],"consents":{"terms":true,"confidentiality":true,"buyer_terms":true}}}');
insert into auth.users (id, email, email_confirmed_at) values ('00000000-0000-0000-0000-0000000000f5', 'old@example.test', now());
set role anon;
insert into storage.objects (bucket_id, name) values ('documents', 'pending/00000000-0000-0000-0000-0000000000f4/wholesale_licence__1__pharma__1700000000-licence.pdf');
insert into storage.objects (bucket_id, name) values ('documents', 'pending/00000000-0000-0000-0000-0000000000f4/registry_extract__x__x__1700000001-register.pdf');
select pg_temp.expect_error($$insert into storage.objects (bucket_id, name) values ('documents', 'pending/00000000-0000-0000-0000-0000000000f5/x__x__x__1-a.pdf')$$, 'no pending upload for confirmed accounts');
select pg_temp.expect_error($$insert into storage.objects (bucket_id, name) values ('documents', 'company/00000000-0000-0000-0000-0000000000f4/a.pdf')$$, 'anon cannot upload into company folders');
select pg_temp.expect_error($$select public.claim_pending_application()$$, 'anon cannot claim');
reset role;
set role authenticated;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000f5');
select pg_temp.expect(public.claim_pending_application() is null, 'nothing to claim without application');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000f4');
select pg_temp.expect(public.claim_pending_application() is not null, 'application claimed after sign-in');
select pg_temp.expect(jsonb_array_length(public.get_my_account() -> 'documents') = 2, 'pending files registered');
select pg_temp.expect((select count(*) from jsonb_array_elements(public.get_my_account() -> 'documents') d
  where d ->> 'kind' = 'wholesale_licence' and d ->> 'site_id' = public.get_my_account() -> 'sites' -> 1 ->> 'id') = 1, 'licence linked to second site');
select pg_temp.expect(public.claim_pending_application() is null, 'claim only once');
reset role;
select pg_temp.expect((select raw_user_meta_data ? 'application' from auth.users where id = '00000000-0000-0000-0000-0000000000f4') = false, 'application removed from metadata');
set role authenticated;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000f1');
select pg_temp.expect(public.save_listings(jsonb_build_array((select o from good_offer) || '{"product_name":"Paracetamol 500 mg tablets","name_on_pack":"Paracetamol 500 mg Tabletten"}')) = 1, 'offer with name on pack saved');
select pg_temp.expect(exists (select 1 from jsonb_array_elements(public.get_my_listings()) l where l ->> 'name_on_pack' = 'Paracetamol 500 mg Tabletten'), 'name on pack returned');
reset role;

-- Admin prepares offers for a seller (drafts) ------------------------------------
create temp table seller_co as select id from public.companies where name = 'Seller Co';
grant select on seller_co to authenticated;
set role authenticated;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000f1');
select pg_temp.expect_error($$select public.admin_prepare_listings((select id from seller_co), jsonb_build_array((select o from good_offer)))$$, 'seller cannot use admin import');
select pg_temp.expect_error($$select public.save_listings_for((select id from seller_co), jsonb_build_array((select o from good_offer)), 'active')$$, 'internal save function not callable');
select pg_temp.as_user('00000000-0000-0000-0000-00000000000a');
select pg_temp.expect(public.admin_prepare_listings((select id from seller_co), jsonb_build_array((select o from good_offer) || '{"product_name":"Draft offer"}')) = 1, 'admin prepares a draft for the seller');
select pg_temp.expect((select status from public.listings where product_name = 'Draft offer') = 'draft', 'prepared offer is a draft');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000f1');
select pg_temp.expect(public.save_listings(jsonb_build_array((select o from good_offer) || jsonb_build_object('id', (select l ->> 'id' from jsonb_array_elements(public.get_my_listings()) l where l ->> 'product_name' = 'Draft offer'), 'product_name', 'Draft offer'))) = 1, 'seller publishes the draft');
reset role;
select pg_temp.expect((select status from public.listings where product_name = 'Draft offer') = 'active', 'draft is now active');

-- Stage 2a: buyer catalog, product requests, matches -------------------------------
update public.companies set status = 'approved', buy_status = 'approved' where name = 'Buyer Two';
update public.company_categories set status = 'approved' where company_id = (select id from public.companies where name = 'Buyer Two');
insert into public.listings (seller_company_id, category, product_name, brand, active_ingredients, dosage_form, units_per_pack, unit,
  packaging_language, quantity, price, expiry_date, incoterm, incoterm_place, valid_until, buyers_mode, buyers_countries)
select id, 'pharma', 'Germany-only offer', 'X', 'Paracetamol 500 mg', 'Tablet', 20, 'tablets', 'Germany', 10, 2, current_date + 400,
  'EXW', 'Hamburg', current_date + 30, 'only', '{Germany}' from public.companies where name = 'Seller Co';
create temp table buyer_req as select '{"category":"pharma","product_name":"Paracetamol 500 mg tablets","active_ingredients":"Paracetamol 500 mg","dosage_form":"Tablet","units_per_pack":20,"quantity":500,"delivery_country":"Iraq","order_type":"one_time","registration_planned":false}'::jsonb
  || jsonb_build_object('needed_by', current_date + 60) as o;
grant select on buyer_req to authenticated;
create temp table buyer_co as select id from public.companies where name = 'Buyer Two';
grant select on buyer_co to authenticated;
set role authenticated;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000f2');
select pg_temp.expect(jsonb_array_length(public.get_market_catalog()) >= 1, 'approved buyer sees offers');
select pg_temp.expect(not exists (select 1 from jsonb_array_elements(public.get_market_catalog()) x where x ->> 'product_name' = 'Germany-only offer'), 'offer for German buyers hidden from Iraqi buyer');
select pg_temp.expect(not exists (select 1 from jsonb_array_elements(public.get_market_catalog()) x where x ? 'seller_company_id' or x ? 'buyers_countries' or x ? 'ship_countries'), 'no seller id or country lists for buyers');
select pg_temp.expect((select (x ->> 'price')::numeric from jsonb_array_elements(public.get_market_catalog()) x where x ->> 'product_name' = 'Paracetamol 500 mg tablets' limit 1) = 1.2, 'one price per offer (country prices no longer applied)');
select pg_temp.expect((select x ->> 'seller_code' from jsonb_array_elements(public.get_market_catalog()) x limit 1) ~ '^#[0-9]{5}$', 'seller shown only by number');
select pg_temp.expect((select x ->> 'payment_terms' from jsonb_array_elements(public.get_market_catalog()) x where x ->> 'product_name' = 'Paracetamol 500 mg tablets' and x ->> 'warranty_months' = '24' limit 1) = 'Net 30 days', 'buyer sees the sales terms of an offer');
select pg_temp.expect(public.save_product_requests(jsonb_build_array((select o from buyer_req),
  (select o from buyer_req) || '{"product_name":"Paracetamol 1000","active_ingredients":"Paracetamol 1000 mg"}')) = 2, 'buyer saves product requests');
select pg_temp.expect((select count(*) from jsonb_array_elements(public.get_my_request_matches()) x where x ->> 'kind' = 'exact') >= 1, 'exact match found');
select pg_temp.expect((select count(*) from jsonb_array_elements(public.get_my_request_matches()) x where x ->> 'kind' = 'similar') >= 1, 'similar match (other strength) found');
select pg_temp.expect_error($$select public.save_product_requests(jsonb_build_array((select o from buyer_req) - 'active_ingredients'))$$, 'pharma request needs ingredients');
select pg_temp.expect_error($$select public.save_product_requests(jsonb_build_array((select o from buyer_req) - 'order_type'))$$, 'request needs order type');
select pg_temp.expect_error($$select public.save_product_requests(jsonb_build_array((select o from buyer_req) || '{"order_type":"annual"}'))$$, 'annual quantity needs delivery schedule');
select pg_temp.expect_error($$select public.save_product_requests(jsonb_build_array((select o from buyer_req) - 'registration_planned'))$$, 'request needs registration answer');
select pg_temp.expect_error($$select public.save_product_requests(jsonb_build_array((select o from buyer_req) - 'needed_by'))$$, 'request needs delivery date');
select pg_temp.expect_error($$select public.save_product_requests(jsonb_build_array((select o from buyer_req) || '{"required_documents":["Secret file"]}'))$$, 'unknown required document refused');
select pg_temp.expect(public.save_product_requests(jsonb_build_array((select o from buyer_req) || '{"product_name":"Annual tender","order_type":"annual","delivery_schedule":"quarterly","registration_planned":true,"required_documents":["CoA","GMP certificate"]}')) = 1, 'annual request with documents saved');
select pg_temp.expect_error($$select public.save_product_requests(jsonb_build_array((select o from buyer_req) || '{"category":"ivd","test_parameter":"HbA1c"}'))$$, 'no search request in a category not approved for the buyer');
select pg_temp.expect((select x ->> 'delivery_schedule' = 'quarterly' and (x -> 'required_documents') ? 'GMP certificate'
  from jsonb_array_elements(public.get_my_product_requests()) x where x ->> 'product_name' = 'Annual tender'), 'buyer reads order terms back');
select pg_temp.expect(public.close_product_requests(array[(select (x ->> 'id')::uuid from jsonb_array_elements(public.get_my_product_requests()) x limit 1)]) = 1, 'buyer closes a request');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000f3');
select pg_temp.expect(jsonb_array_length(public.get_market_catalog()) = 0, 'seller-only company sees no buyer catalog');
select pg_temp.expect_error($$select public.save_product_requests(jsonb_build_array((select o from buyer_req)))$$, 'seller-only company cannot request');
select pg_temp.expect_error($$select public.admin_prepare_product_requests((select id from buyer_co), jsonb_build_array((select o from buyer_req)))$$, 'non-admin cannot prepare requests');
select pg_temp.as_user('00000000-0000-0000-0000-00000000000a');
select pg_temp.expect(public.admin_prepare_product_requests((select id from buyer_co), jsonb_build_array((select o from buyer_req) || '{"product_name":"Prepared request"}')) = 1, 'admin prepares a request for the buyer');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000f2');
select pg_temp.expect((select x ->> 'status' from jsonb_array_elements(public.get_my_product_requests()) x where x ->> 'product_name' = 'Prepared request') = 'draft', 'buyer sees prepared draft');
select pg_temp.expect(not exists (select 1 from jsonb_array_elements(public.get_my_request_matches()) m
  join jsonb_array_elements(public.get_my_product_requests()) r on r ->> 'id' = m ->> 'request_id' where r ->> 'status' = 'draft'), 'drafts get no matches yet');
select pg_temp.expect(public.save_product_requests(jsonb_build_array((select o from buyer_req) || jsonb_build_object('id', (select x ->> 'id' from jsonb_array_elements(public.get_my_product_requests()) x where x ->> 'product_name' = 'Prepared request'), 'product_name', 'Prepared request'))) = 1, 'buyer confirms the draft');
select pg_temp.expect((select x ->> 'status' from jsonb_array_elements(public.get_my_product_requests()) x where x ->> 'product_name' = 'Prepared request') = 'open', 'confirmed request is open');
-- Product requests visible to sellers (02.12.2026): anonymous buyer, only approved sell categories, never own or drafts
select pg_temp.expect(jsonb_array_length(public.get_market_product_requests()) = 0, 'buyer-only company sees no market requests');
select pg_temp.expect(cardinality(public.claim_new_request_matches()) = 0, 'buyer-only company records no matches');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000f3');
select pg_temp.expect(exists (select 1 from jsonb_array_elements(public.get_market_product_requests()) x where x ->> 'product_name' = 'Paracetamol 500 mg tablets'), 'seller sees open product requests of buyers');
-- New matches are recorded once for the buyer e-mail; the seller gets only opaque ids
select pg_temp.expect(cardinality(public.claim_new_request_matches()) = 0, 'no matches without own offers');
select pg_temp.expect(public.save_listings(jsonb_build_array((select o from good_offer))) = 1, 'second seller adds a matching offer');
select pg_temp.expect(cardinality(public.claim_new_request_matches()) >= 1, 'new matches of the seller offers recorded');
select pg_temp.expect(cardinality(public.claim_new_request_matches()) = 0, 'each match is announced only once');
select pg_temp.expect_error($$select * from public.request_match_notices$$, 'seller cannot read match notices');
select pg_temp.expect_error($$select public.request_listing_match(null::public.sourcing_requests, null::public.listings)$$, 'match helper not callable by customers');
select pg_temp.expect(not exists (select 1 from jsonb_array_elements(public.get_market_product_requests()) x
  where x ? 'company_id' or x ? 'company_name' or x ? 'email' or x ? 'created_by' or x ? 'reply' or x ? 'internal_note'), 'buyer anonymous, no reply or internal note for sellers');
select pg_temp.expect((select bool_and(x ->> 'buyer_country' = 'Iraq' and x ? 'target_price') from jsonb_array_elements(public.get_market_product_requests()) x
  where x ->> 'product_name' = 'Paracetamol 500 mg tablets'), 'seller sees buyer country and target price');
select pg_temp.expect(not exists (select 1 from jsonb_array_elements(public.get_market_product_requests()) x where (x ->> 'category') is not null
  and (x ->> 'category') not in (select category::text from public.get_my_account() a, jsonb_to_recordset(a -> 'categories') k(role text, category text, status text) where role = 'sell' and status = 'approved')),
  'only categories the seller is approved for');
reset role;
update public.company_categories set status = 'applied' where role = 'sell' and company_id = (select company_id from public.profiles where id = '00000000-0000-0000-0000-0000000000f3');
set role authenticated;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000f3');
select pg_temp.expect(not exists (select 1 from jsonb_array_elements(public.get_market_product_requests()) x where x ->> 'category' = 'pharma'), 'no requests of categories not approved for selling');
reset role;
update public.company_categories set status = 'approved' where role = 'sell' and company_id = (select company_id from public.profiles where id = '00000000-0000-0000-0000-0000000000f3');
set role authenticated;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000f2');
reset role;

-- Stage 2c: orders between buyer and seller ---------------------------------------------------
create temp table order_offer as select id from public.listings
  where product_name = 'Paracetamol 500 mg tablets' and status = 'active' and quantity >= 100 order by created_at limit 1;
grant select on order_offer to authenticated;
create temp table order_req as select jsonb_build_object('listing_id', (select id from order_offer), 'quantity', 100,
  'delivery_country', 'Iraq', 'needed_by', current_date + 30, 'required_documents', '["CoA"]'::jsonb, 'comment', 'Please ship fast') as o;
grant select on order_req to authenticated;
create temp table ord (id uuid);
grant all on ord to authenticated;
create temp table ord2 (id uuid);
grant all on ord2 to authenticated;
set role authenticated;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000f2');
select pg_temp.expect_error($$select public.submit_order((select o from order_req) || '{"delivery_country":"Russia"}')$$, 'no order to a blocked ship-to country');
select pg_temp.expect_error($$select public.submit_order((select o from order_req) || '{"quantity":999999}')$$, 'no order above available quantity');
select pg_temp.expect_error($$select public.submit_order((select o from order_req) || '{"required_documents":["Secret file"]}')$$, 'unknown document in request refused');
insert into ord select public.submit_order((select o from order_req));
select pg_temp.expect((select count(*) from ord) = 1, 'buyer sends a binding request');
select pg_temp.expect((public.get_my_order((select id from ord)) -> 'product' ->> 'payment_terms') = 'Net 30 days', 'sales terms stored in the order with the offer');
select pg_temp.expect((public.get_my_order((select id from ord)) ->> 'unit_price')::numeric = 1.2 and (public.get_my_order((select id from ord)) ->> 'price_proposed')::boolean = false, 'order uses the offer price');
select pg_temp.expect_error($$select public.submit_order((select o from order_req) || '{"proposed_price":1.5}')$$, 'price proposal must be below the offer price');
insert into ord2 select public.submit_order((select o from order_req) || '{"proposed_price":1.0}');
select pg_temp.expect((public.get_my_order((select id from ord2)) ->> 'unit_price')::numeric = 1.0 and (public.get_my_order((select id from ord2)) ->> 'offer_price')::numeric = 1.2, 'buyer proposes a lower price');
select public.withdraw_order((select id from ord2));
reset role;
update public.listings set accepts_price_proposals = false where id = (select id from order_offer);
set role authenticated;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000f2');
select pg_temp.expect_error($$select public.submit_order((select o from order_req) || '{"proposed_price":1.0}')$$, 'no price proposal when the seller does not accept them');
reset role;
update public.listings set accepts_price_proposals = true where id = (select id from order_offer);
set role authenticated;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000f2');
select pg_temp.expect((public.get_my_order((select id from ord)) -> 'seller' ->> 'name') is null, 'buyer does not see the seller name before the invoice');
select pg_temp.expect((public.get_my_order((select id from ord)) ->> 'final_destination') is null, 'final destination may stay unspecified');
select pg_temp.expect(not (public.get_my_order((select id from ord)) ? 'commission_pct') and not (public.get_my_order((select id from ord)) ? 'commission_eur'), 'buyer never sees the commission');
select pg_temp.expect_error($$select public.respond_to_order((select id from ord), 'accept')$$, 'buyer cannot accept own request');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000f3');
select pg_temp.expect(public.get_my_order((select id from ord)) is null, 'other company cannot read the order');
select pg_temp.expect_error($$select public.respond_to_order((select id from ord), 'accept')$$, 'other company cannot answer the order');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000f1');
select pg_temp.expect((public.get_my_order((select id from ord)) -> 'buyer' ->> 'name') is null, 'seller does not see the buyer name before acceptance');
select pg_temp.expect((public.get_my_order((select id from ord)) -> 'buyer' ->> 'country') = 'Iraq', 'seller sees the buyer country');
select pg_temp.expect_error($$select public.add_order_document((select id from ord), 'order/' || (select id from ord) || '/x.pdf', 'x.pdf', 'invoice')$$, 'no documents before acceptance');
select public.respond_to_order((select id from ord), 'counter', '{"quantity":80,"price":1.15,"note":"Only 80 left"}');
select pg_temp.expect((public.get_my_order((select id from ord)) ->> 'status') = 'countered', 'seller makes a counter-offer');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000f2');
select public.answer_counter_offer((select id from ord), true);
select pg_temp.expect((public.get_my_order((select id from ord)) ->> 'status') = 'accepted' and (public.get_my_order((select id from ord)) ->> 'quantity')::int = 80, 'buyer accepts the counter-offer');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000f1');
select pg_temp.expect((public.get_my_order((select id from ord)) -> 'buyer' ->> 'name') = 'Buyer Two', 'seller sees the buyer after acceptance');
reset role;
select pg_temp.expect((select commission_pct = 2.5 and commission_eur = round(80 * 1.15 * 2.5 / 100, 2) from public.market_orders where id = (select id from ord)), 'commission fixed at acceptance');
insert into storage.objects (bucket_id, name) select 'documents', 'order/' || id || '/1-invoice.pdf' from ord;
set role authenticated;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000f1');
select public.add_order_document((select id from ord), 'order/' || (select id from ord) || '/1-invoice.pdf', 'invoice.pdf', 'invoice');
select public.set_order_progress((select id from ord), 'shipped', 'DHL 123');
select pg_temp.expect_error($$select public.set_order_progress((select id from ord), 'paid')$$, 'status only moves forward');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000f2');
select pg_temp.expect((public.get_my_order((select id from ord)) -> 'seller' ->> 'name') = 'Seller Co', 'buyer learns the seller with the invoice');
select pg_temp.expect(public.is_order_party((select id::text from ord)), 'buyer may read the order files');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000f3');
select pg_temp.expect(not public.is_order_party((select id::text from ord)), 'other company may not read the order files');
select pg_temp.expect(not public.can_see_buyer_files((select id::text from buyer_co)), 'other company may not read the buyer licences');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000f1');
select pg_temp.expect(public.can_see_buyer_files((select id::text from buyer_co)), 'seller of an accepted order may read the buyer licences');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000f2');
insert into ord select public.submit_order((select o from order_req));
select public.withdraw_order((select (x ->> 'id')::uuid from jsonb_array_elements(public.get_my_orders()) x where x ->> 'status' = 'requested'));
select pg_temp.expect_error($$select public.withdraw_order((select (x ->> 'id')::uuid from jsonb_array_elements(public.get_my_orders()) x where x ->> 'status' = 'shipped'))$$, 'accepted order cannot be withdrawn');
select pg_temp.expect((select count(*) from jsonb_array_elements(public.get_my_orders())) = 3, 'buyer lists own orders');
reset role;

-- My company (02.12.2026): address change, colleagues, contact person --------------------------
insert into public.app_settings (key, value) values ('default_contact_rep', '{"name":"Default Rep","email":"rep@example.test"}')
  on conflict (key) do update set value = excluded.value;
set role authenticated;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000f2');
select public.update_my_company_address('New Street 1, 12345 Erbil');
select pg_temp.expect((public.get_my_account() -> 'contact_rep' ->> 'name') = 'Default Rep', 'customer sees the default contact person');
select pg_temp.expect(not exists (select 1 from jsonb_array_elements(public.get_my_company_users()) u where u ->> 'email' = 'seller@example.test'), 'colleague list shows only own company');
select pg_temp.expect_error($$select public.update_my_company_address('')$$, 'address must not be empty');
reset role;
select pg_temp.expect((select address from public.companies where name = 'Buyer Two') = 'New Street 1, 12345 Erbil', 'customer changed own address');
select pg_temp.expect((select address from public.companies where name = 'Seller Co') is distinct from 'New Street 1, 12345 Erbil', 'other company address unchanged');
update public.companies set contact_rep = '{"name":"Own Rep"}' where name = 'Buyer Two';
set role authenticated;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000f2');
select pg_temp.expect((public.get_my_account() -> 'contact_rep' ->> 'name') = 'Own Rep', 'contact person per company overrides the default');
reset role;

-- Own company files (02.12.2026): application files may be opened by the own company only
insert into public.documents (storage_path, file_name, doc_type, kind, company_id)
  select 'pending/test-user/wholesale_licence__0__pharma__1-licence.pdf', 'licence.pdf', 'license', 'wholesale_licence', id
  from public.companies where name = 'Seller Co';
set role authenticated;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000f1');
select pg_temp.expect(public.is_my_company_file('pending/test-user/wholesale_licence__0__pharma__1-licence.pdf'), 'company may open its own application file');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000f2');
select pg_temp.expect(not public.is_my_company_file('pending/test-user/wholesale_licence__0__pharma__1-licence.pdf'), 'other company may not open the file');
reset role;

-- Listings made for one search request (02.12.2026): only that buyer, optionally public, direct confirmation ------------
update public.companies set buy_status = 'approved' where name = 'Seller Co';
update public.company_categories set status = 'approved' where role = 'buy' and company_id = (select id from public.companies where name = 'Seller Co');
create temp table priv_req as select id, number from public.sourcing_requests
  where company_id = (select id from buyer_co) and product = 'Paracetamol 500 mg tablets' and status = 'open' limit 1;
create temp table closed_req as select id from public.sourcing_requests where company_id = (select id from buyer_co) and status = 'closed' limit 1;
grant select on priv_req, closed_req to authenticated;
create temp table ord3 (id uuid);
grant all on ord3 to authenticated;
set role authenticated;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000f3');
select pg_temp.expect(public.save_listings(jsonb_build_array((select o from good_offer) || jsonb_build_object('product_name', 'Private for request',
  'for_request_id', (select id from priv_req), 'public', false, 'price', 1.3))) = 1, 'seller makes a listing for one search request');
select pg_temp.expect((select (l ->> 'public')::boolean = false and l ->> 'for_request_number' = (select number from priv_req)
  from jsonb_array_elements(public.get_my_listings()) l where l ->> 'product_name' = 'Private for request'), 'seller sees the listing as private with the request number');
select pg_temp.expect_error($$select public.save_listings(jsonb_build_array((select o from good_offer) || jsonb_build_object('for_request_id', (select id from closed_req))))$$, 'no listing for a closed search request');
select pg_temp.expect(public.save_listings(jsonb_build_array((select o from good_offer) || jsonb_build_object('product_name', 'Public for request',
  'for_request_id', (select id from priv_req), 'public', true, 'price', 1.25))) = 1, 'seller makes a public listing for a search request');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000f1');
select pg_temp.expect(not exists (select 1 from jsonb_array_elements(public.get_market_catalog()) x where x ->> 'product_name' = 'Private for request'), 'other buyers do not see the private listing');
select pg_temp.expect(exists (select 1 from jsonb_array_elements(public.get_market_catalog()) x where x ->> 'product_name' = 'Public for request'
  and (x ->> 'direct_confirm')::boolean = false), 'other buyers see the public listing, without direct confirmation');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000f2');
select pg_temp.expect((select (x ->> 'direct_confirm')::boolean and x ->> 'for_your_request' = (select number from priv_req)
  from jsonb_array_elements(public.get_market_catalog()) x where x ->> 'product_name' = 'Private for request'), 'buyer of the request sees the private listing');
select pg_temp.expect(exists (select 1 from jsonb_array_elements(public.get_my_request_matches()) m where m ->> 'request_id' = (select id::text from priv_req)
  and m -> 'offer' ->> 'product_name' = 'Private for request' and m ->> 'kind' = 'exact'), 'listing for the request is an exact match');
insert into ord3 select public.submit_order(jsonb_build_object('listing_id', (select (x ->> 'id') from jsonb_array_elements(public.get_market_catalog()) x
  where x ->> 'product_name' = 'Private for request'), 'quantity', 50, 'delivery_country', 'Iraq', 'required_documents', '["CoA"]'::jsonb));
select pg_temp.expect((public.get_my_order((select id from ord3)) ->> 'status') = 'accepted' and (public.get_my_order((select id from ord3)) ->> 'unit_price')::numeric = 1.3, 'buyer confirms directly: contract concluded at the listed price');
select pg_temp.expect(not (public.get_my_order((select id from ord3)) -> 'product' ? 'for_your_request'), 'order copy holds no request link');
select pg_temp.expect((public.get_my_order(public.submit_order(jsonb_build_object('listing_id', (select (x ->> 'id') from jsonb_array_elements(public.get_market_catalog()) x
  where x ->> 'product_name' = 'Private for request'), 'quantity', 50, 'delivery_country', 'Iraq', 'proposed_price', 1.2))) ->> 'status') = 'requested', 'price proposal goes the normal way as a request');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000f3');
select pg_temp.expect((public.get_my_order((select id from ord3)) -> 'buyer' ->> 'name') = 'Buyer Two', 'seller sees the buyer once the order is confirmed');
reset role;
select pg_temp.expect((select commission_pct is not null and commission_eur = round(50 * 1.3 * commission_pct / 100, 2) and accepted_at is not null
  from public.market_orders where id = (select id from ord3)), 'commission fixed at direct confirmation');

-- Buyer deletes a search request (11.12.2026): private listings for it end, public ones stay
set role authenticated;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000f1');
select pg_temp.expect(public.close_product_requests(array[(select id from priv_req)]) = 0, 'other company cannot close the request');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000f2');
select pg_temp.expect(public.close_product_requests(array[(select id from priv_req)]) = 1, 'buyer deletes the request');
select pg_temp.expect(public.close_product_requests(array[(select id from priv_req)]) = 0, 'deleting twice changes nothing');
select pg_temp.expect(not exists (select 1 from jsonb_array_elements(public.get_market_catalog()) x where x ->> 'product_name' = 'Private for request'), 'private listing gone for the buyer');
reset role;
select pg_temp.expect((select status from public.listings where product_name = 'Private for request') = 'ended', 'private listing for the deleted request ended');
select pg_temp.expect((select status from public.listings where product_name = 'Public for request') = 'active', 'public listing for the deleted request stays active');

-- Unfinished uploads (11.12.2026): only the own company, only with active access, never directly readable
set role authenticated;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000f2');
select pg_temp.expect(public.save_upload_draft('requests', '[{"category":"pharma","values":{"product_name":"Half done"}},{"category":"","values":{}}]') = 2, 'buyer keeps unfinished rows');
select pg_temp.expect((public.get_upload_draft('requests') ->> 'rows')::int = 2, 'buyer reads own unfinished rows');
select pg_temp.expect_error($$select public.save_upload_draft('listings', '[{}]')$$, 'buyer without seller access cannot keep listing rows');
select pg_temp.expect_error($$select public.save_upload_draft('other', '[{}]')$$, 'unknown kind refused');
select pg_temp.expect((select count(*) from public.upload_drafts) = 0, 'table not readable for customers');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000f1');
select pg_temp.expect(public.get_upload_draft('requests') is null, 'other company does not see the rows');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000f2');
select pg_temp.expect(public.save_upload_draft('requests', '[]') = 0, 'empty list saved');
select pg_temp.expect(public.get_upload_draft('requests') is null, 'empty list deletes the rows');
reset role;
set role anon;
select pg_temp.expect_error($$select public.get_upload_draft('requests')$$, 'no access without login');
reset role;

-- Commission agreed individually (02.12.2026): no rate at registration, a changed rate must be confirmed again
set role anon;
select pg_temp.expect_error($$select public.get_standard_commission()$$, 'standard rate not readable without login');
reset role;
select pg_temp.expect((select count(*) from public.consents where kind = 'commission_rate' and version = '2.50 %') = 1, 'confirmed rate stored as consent');
select pg_temp.expect((select count(*) from public.consents where kind = 'commission' and version = 't1') = 1, 'seller terms accepted after approval');
update public.companies set commission_pct = 2 where name = 'Seller Co';
set role authenticated;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000f1');
select pg_temp.expect(not (public.get_my_account() -> 'company' ->> 'commission_confirmed')::boolean, 'changed rate needs a new confirmation');
select pg_temp.expect_error($$select public.save_listings(jsonb_build_array((select o from good_offer)))$$, 'no publishing until the new rate is confirmed');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000f2');
select pg_temp.expect_error($$select public.accept_seller_terms(2, 't1')$$, 'buyer cannot accept seller terms or confirm a commission');
reset role;

-- EUDAMED SRN for IVD imports (03.12.2026): IVD from a seller outside the EEA delivered into the EEA needs the importer's SRN
update public.companies set country = 'Egypt' where name = 'Seller Two';
insert into public.company_categories (company_id, role, category, status)
select id, 'buy', 'ivd', 'approved' from public.companies where name = 'Buyer Two';
insert into public.listings (seller_company_id, category, product_name, brand, units_per_pack, unit,
  packaging_language, quantity, price, expiry_date, incoterm, incoterm_place, valid_until)
select id, 'ivd', 'Import IVD test', 'X', 25, 'tests', 'English', 100, 3, current_date + 400,
  'EXW', 'Cairo', current_date + 30 from public.companies where name = 'Seller Two';
create temp table ivd_req as select jsonb_build_object('listing_id', (select id from public.listings where product_name = 'Import IVD test'),
  'quantity', 10) as o;
grant select on ivd_req to authenticated;
create temp table ord4 (id uuid);
grant all on ord4 to authenticated;
set role authenticated;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000f2');
select pg_temp.expect_error($$select public.submit_order((select o from ivd_req) || '{"delivery_country":"Germany"}')$$, 'IVD import into the EEA needs the importer SRN');
select pg_temp.expect((public.get_my_order(public.submit_order((select o from ivd_req) || '{"delivery_country":"Iraq","importer_srn":"XX"}')) ->> 'importer_srn') is null,
  'no SRN needed or stored for delivery outside the EEA');
insert into ord4 select public.submit_order((select o from ivd_req) || '{"delivery_country":"Germany","importer_srn":"DE-IM-000012345"}');
select pg_temp.expect((public.get_my_order((select id from ord4)) ->> 'importer_srn') = 'DE-IM-000012345', 'buyer sees the importer SRN of the order');
select pg_temp.expect((public.get_my_account() -> 'company' ->> 'eudamed_srn') = 'DE-IM-000012345', 'SRN copied to the buyer company');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000f3');
select pg_temp.expect((public.get_my_order((select id from ord4)) ->> 'importer_srn') is null, 'seller does not see the SRN before the contract (buyer anonymous)');
reset role;

-- Rejected applicants: rejection time recorded for the deletion after 6 months (03.12.2026)
insert into public.companies (name, country, status) values ('Rejected Co', 'Germany', 'applied');
update public.companies set status = 'rejected' where name = 'Rejected Co';
select pg_temp.expect((select rejected_at is not null from public.companies where name = 'Rejected Co'), 'rejection time recorded');
update public.companies set status = 'applied' where name = 'Rejected Co';
select pg_temp.expect((select rejected_at is null from public.companies where name = 'Rejected Co'), 'rejection time cleared when no longer rejected');

-- Newsletter double opt-in at sign-up (11.12.2026): early consent, confirm and unsubscribe without signing in ------
insert into auth.users (id, email, raw_user_meta_data) values ('00000000-0000-0000-0000-0000000000f6', 'news@example.test',
  '{"full_name":"News Person","application":{"name":"News Co","contact_name":"N","phone":"+49 711 888888","wants_buy":true,"wants_sell":false,"version":"t1","sites":[{"country":"Germany"}],"buy_categories":["pharma"],"consents":{"terms":true,"confidentiality":true,"buyer_terms":true,"newsletter":true}}}');
-- the server (service role) records the consent and mails the link before the account is confirmed
insert into public.consents (user_id, kind, version, confirmation_sent_at) values ('00000000-0000-0000-0000-0000000000f6', 'newsletter', 't1', now());
create temp table news_token as select confirm_token from public.consents where user_id = '00000000-0000-0000-0000-0000000000f6';
grant select on news_token to anon, authenticated;
set role anon;
select pg_temp.expect_error($$select * from public.consents$$, 'anon cannot read consents');
select pg_temp.expect(not public.confirm_newsletter_token('00000000-0000-0000-0000-000000000000'), 'wrong token confirms nothing');
select pg_temp.expect(public.confirm_newsletter_token((select confirm_token from news_token)), 'newsletter confirmed without signing in');
select pg_temp.expect(public.confirm_newsletter_token((select confirm_token from news_token)), 'confirming twice still shows success');
reset role;
set role authenticated;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000f6');
select pg_temp.expect(public.claim_pending_application() is not null, 'application with newsletter claimed');
select pg_temp.expect(public.get_my_account() ->> 'newsletter' = 'confirmed', 'early confirmation kept after the claim');
select pg_temp.expect(public.get_newsletter_token() is null, 'no second confirmation email after the claim');
reset role;
select pg_temp.expect((select count(*) from public.consents where user_id = '00000000-0000-0000-0000-0000000000f6' and kind = 'newsletter') = 1, 'one newsletter consent, not two');
select pg_temp.expect((select company_id is not null from public.consents where user_id = '00000000-0000-0000-0000-0000000000f6' and kind = 'newsletter'), 'newsletter consent attached to the company');
set role anon;
select pg_temp.expect(public.unsubscribe_newsletter((select confirm_token from news_token)), 'unsubscribed with the link');
reset role;
select pg_temp.expect((select withdrawn_at is not null from public.consents where user_id = '00000000-0000-0000-0000-0000000000f6' and kind = 'newsletter'), 'withdrawal recorded');

-- Referral programme "Refer a partner" (17.12.2026) -----------------------------------------------------------------
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000a1', 'referrer@ref.example'),
  ('00000000-0000-0000-0000-0000000000a2', 'referred@ref.example'),
  ('00000000-0000-0000-0000-0000000000a3', 'other@ref.example');
insert into auth.users (id, email, raw_user_meta_data) values ('00000000-0000-0000-0000-0000000000a4', 'later@ref.example',
  '{"full_name":"Later","application":{"name":"Later Co","contact_name":"L","phone":"+49 711 777777","wants_buy":true,"version":"t1","sites":[{"country":"France"}],"buy_categories":["pharma"],"consents":{"terms":true,"confidentiality":true,"buyer_terms":true}},"referral_code":"WILLSET"}');
set role authenticated;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1');
select public.apply_for_access_v2('{"name":"Referrer Co","contact_name":"R","phone":"+49 711 111111","wants_sell":true,"version":"t1","sites":[{"country":"Germany"}],"sell_categories":["pharma"],"seller_description":"Referring wholesaler for tests","consents":{"terms":true,"confidentiality":true}}'::jsonb);
select pg_temp.expect(public.get_my_referrals() is null, 'no referral code before approval');
reset role;
update public.companies set status = 'approved', sell_status = 'approved', vat_id = 'DE123456789' where name = 'Referrer Co';
set role authenticated;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1');
create temp table ref_code as select public.get_my_referrals() ->> 'code' as code;
grant select on ref_code to anon, authenticated;
select pg_temp.expect((select code ~ '^[A-Z2-9]{8}$' from ref_code), 'approved company gets an 8-character code');
select pg_temp.expect(public.get_my_referrals() ->> 'code' = (select code from ref_code), 'code stays the same');
select pg_temp.expect(public.claim_my_referral((select code from ref_code)) is null, 'approved company cannot be referred, not even by itself');
select pg_temp.expect_error($$select public.admin_list_referrals()$$, 'customer cannot list all referrals');
select pg_temp.expect_error($$select public.next_document_number('G')$$, 'customer cannot draw document numbers');
reset role;
set role anon;
select pg_temp.expect(public.get_referrer_name((select lower(code) from ref_code)) = 'Referrer Co', 'invited-by name without signing in (case-insensitive)');
select pg_temp.expect(public.get_referrer_name('NOPE1234') is null, 'unknown code shows no name');
select pg_temp.expect_error($$select public.claim_my_referral('X')$$, 'anon cannot claim a referral');
select pg_temp.expect_error($$select public.get_my_referrals()$$, 'anon has no referral page');
reset role;
-- the referred company registers with the code
set role authenticated;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a2');
select public.apply_for_access_v2('{"name":"Referred Co","contact_name":"F","phone":"+33 1 23456789","wants_buy":true,"version":"t1","sites":[{"country":"France"}],"buy_categories":["pharma"],"consents":{"terms":true,"confidentiality":true,"buyer_terms":true}}'::jsonb);
select pg_temp.expect(public.claim_my_referral('WRONGCOD') is null, 'wrong code links nothing');
select pg_temp.expect(coalesce(public.claim_my_referral((select code from ref_code)), '') = 'Referrer Co', 'code links the new company');
select pg_temp.expect(public.claim_my_referral((select code from ref_code)) is null, 'second claim changes nothing');
select pg_temp.expect(public.get_my_account() -> 'company' ->> 'payout_iban' is null, 'no bank data in get_my_account');
reset role;
select pg_temp.expect((select referred_by = (select id from public.companies where name = 'Referrer Co') from public.companies where name = 'Referred Co'), 'referrer stored');
-- registration that waited for the email confirmation: the code comes from the saved application
update auth.users set raw_user_meta_data = jsonb_set(raw_user_meta_data, '{referral_code}', to_jsonb((select code from ref_code)))
  where id = '00000000-0000-0000-0000-0000000000a4';
set role authenticated;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a4');
select pg_temp.expect(public.claim_pending_application() is not null, 'pending application with code claimed');
select pg_temp.expect(coalesce(public.claim_my_referral(), '') = 'Referrer Co', 'code from the saved application links the company');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1');
select pg_temp.expect(jsonb_array_length(public.get_my_referrals() -> 'referrals') = 2, 'referrer sees both referred companies');
select pg_temp.expect((select bool_and(r ->> 'reward_eur' is null and not (r ->> 'first_transaction')::boolean) from jsonb_array_elements(public.get_my_referrals() -> 'referrals') r), 'no reward before a transaction');
select pg_temp.expect_error($$select public.save_payout_details('R', 'not an iban', null)$$, 'invalid IBAN refused');
select public.save_payout_details('Referrer Co', 'DE89 3704 0044 0532 0130 00', 'COBADEFFXXX');
select pg_temp.expect(public.get_my_referrals() -> 'payout_details' ->> 'iban_last4' = '3000', 'only the last digits of the IBAN are shown');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a2');
select pg_temp.expect_error($$select public.save_payout_details('F', 'FR7630006000011234567890189', null)$$, 'company under review cannot save bank details');
reset role;
-- first transaction of the referred company: 30,000 EUR -> reward 500 EUR
update public.companies set status = 'approved', buy_status = 'approved' where name = 'Referred Co';
insert into public.market_orders (buyer_company_id, seller_company_id, category, product, unit_price, quantity, delivery_country, final_destination, status, accepted_at, commission_pct, commission_eur)
select (select id from public.companies where name = 'Referred Co'), (select id from public.companies where name = 'Referrer Co'),
  'pharma', '{"trade_name":"Ref test"}', 300, 100, 'France', 'France', 'accepted', now(), 4, 1200;
set role authenticated;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1');
select pg_temp.expect((select (r ->> 'first_transaction')::boolean and r ->> 'reward_eur' is null from jsonb_array_elements(public.get_my_referrals() -> 'referrals') r where r ->> 'company' = 'Referred Co'), 'transaction shown, amount hidden until commission received');
select pg_temp.expect_error($$select public.admin_referral_commission_received((select id from public.companies where name = 'Referred Co'))$$, 'customer cannot release a reward');
select pg_temp.as_user('00000000-0000-0000-0000-00000000000a');
select pg_temp.expect_error($$select public.admin_referral_commission_received((select id from public.companies where name = 'Later Co'))$$, 'no reward without a transaction');
select pg_temp.expect((public.admin_referral_commission_received((select id from public.companies where name = 'Referred Co')) ->> 'reward_eur')::numeric = 500, 'reward 500 for 30,000 EUR');
select pg_temp.expect_error($$select public.admin_referral_commission_received((select id from public.companies where name = 'Referred Co'))$$, 'reward only once');
select pg_temp.expect_error($$select public.admin_referral_paid_out((select id from public.companies where name = 'Referred Co'))$$, 'no payout before the credit note');
select pg_temp.expect(public.admin_create_referral_credit_note((select id from public.companies where name = 'Referred Co'), 'transfer') = to_char(current_date, 'DDMMYYYY') || '-G1', 'credit note number with G');
select pg_temp.expect((select vat_mode = 'de_vat' and vat_eur = 95 and total_eur = 595 and supplier ->> 'iban' = 'DE89370400440532013000' from public.referral_rewards), '19 % VAT for a German referrer, bank data in the snapshot');
select pg_temp.expect_error($$select public.admin_create_referral_credit_note((select id from public.companies where name = 'Referred Co'), 'transfer')$$, 'credit note only once');
select pg_temp.expect_error($$select public.admin_set_referrer((select id from public.companies where name = 'Referred Co'), null)$$, 'referrer fixed once a reward exists');
select public.admin_referral_paid_out((select id from public.companies where name = 'Referred Co'));
select pg_temp.expect(public.next_document_number('P') = to_char(current_date, 'DDMMYYYY') || '-P' || ((select count(*) from public.invoices) + 1), 'portal invoices count separately');
select pg_temp.expect(public.next_document_number('G') = to_char(current_date, 'DDMMYYYY') || '-G2', 'running number of the day');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1');
select pg_temp.expect((select (r ->> 'reward_eur')::numeric = 500 and r ->> 'paid_out_at' is not null from jsonb_array_elements(public.get_my_referrals() -> 'referrals') r where r ->> 'company' = 'Referred Co'), 'referrer sees the paid reward');
select pg_temp.expect(public.get_my_credit_note(to_char(current_date, 'DDMMYYYY') || '-G1') ->> 'total_eur' = '595.00', 'referrer can open his credit note');
select pg_temp.expect(public.get_my_credit_note(to_char(current_date, 'DDMMYYYY') || '-G1') ->> 'order_value' is null, 'credit note does not reveal the order value to the referrer');
select pg_temp.expect((select count(*) from public.referral_rewards) = 0 and (select count(*) from public.document_numbers) = 0, 'customer cannot read rewards or number counters');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a2');
select pg_temp.expect(public.get_my_credit_note(to_char(current_date, 'DDMMYYYY') || '-G1') is null, 'other company cannot open the credit note');
reset role;
select pg_temp.expect(public.referral_reward_for(999) = 0 and public.referral_reward_for(1000) = 20 and public.referral_reward_for(9999.99) = 20
  and public.referral_reward_for(10000) = 200 and public.referral_reward_for(250000) = 5000 and public.referral_reward_for(10000000) = 5000, 'reward tiers');

-- Referral pop-up: only approved buyers, not at the first sign-in after approval but at the second, once
update public.companies set buy_status = 'applied' where name = 'Later Co';
set role authenticated;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1');
select pg_temp.expect(not public.referral_popup_on_login() and not public.referral_popup_on_login(), 'no pop-up for sellers without buyer access');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a4');
select pg_temp.expect(not public.referral_popup_on_login(), 'no pop-up before the buyer access is active');
reset role;
select pg_temp.expect((select referral_popup_armed_at is null from public.profiles where id = '00000000-0000-0000-0000-0000000000a4'), 'sign-ins before approval do not count');
update public.companies set status = 'approved', buy_status = 'approved' where name = 'Later Co';
set role authenticated;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a4');
select pg_temp.expect(not public.referral_popup_on_login(), 'no pop-up at the first sign-in as approved buyer');
select pg_temp.expect(public.referral_popup_on_login(), 'pop-up at the second sign-in');
select pg_temp.expect(public.referral_popup_on_login() and public.referral_popup_on_login(), 'pop-up at the third and fourth sign-in');
select pg_temp.expect(not public.referral_popup_on_login(), 'pop-up at most three times');
reset role;
update public.profiles set referral_popup_shown_at = null, referral_popup_count = 0 where id = '00000000-0000-0000-0000-0000000000a4';
set role authenticated;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a4');
select pg_temp.expect(public.referral_popup_on_login(), 'pop-up shown again after reset');
select public.referral_popup_done();
select pg_temp.expect(not public.referral_popup_on_login(), 'no more pop-ups after opening Refer a partner');
select pg_temp.expect_error($$update public.profiles set referral_popup_shown_at = null where id = auth.uid()$$, 'customer cannot reset the pop-up');
reset role;

-- Commission invoices (17.12.2026): issued at acceptance, seller sees only own invoices, cancellation by new invoice
create temp table ord1 as select o.id from public.market_orders o join ord on ord.id = o.id where o.accepted_at is not null order by o.accepted_at limit 1;
grant select on ord1 to authenticated;
select pg_temp.expect((select count(*) from public.invoices where order_id = (select id from ord1) and kind = 'commission') = 1, 'commission invoice issued at acceptance');
select pg_temp.expect((select count(*) from public.invoices where order_id = (select id from ord3) and kind = 'commission') = 1, 'commission invoice issued at direct confirmation');
select pg_temp.expect((select i.net_eur = o.commission_eur and i.due_date = i.invoice_date + 14 and i.number like '%-P%'
  and i.total_eur = i.net_eur + i.vat_eur and (i.vat_mode = 'de_vat') = (i.customer ->> 'country' = 'Germany' or (public.is_eu_country(i.customer ->> 'country') and coalesce(i.customer ->> 'vat_id', '') = ''))
  from public.invoices i join public.market_orders o on o.id = i.order_id where o.id = (select id from ord1)), 'invoice amounts, due date and VAT mode');
select pg_temp.expect(public.create_commission_invoice_internal((select id from ord1)) = (select id from public.invoices where order_id = (select id from ord1) and kind = 'commission'), 'only one invoice per order');
create temp table inv_no as select number from public.invoices where order_id = (select id from ord1) and kind = 'commission';
grant select on inv_no to authenticated;
set role authenticated;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000f1');
select pg_temp.expect(exists (select 1 from jsonb_array_elements(public.get_my_invoices()) x where x ->> 'number' = (select number from inv_no) and x ->> 'status' = 'open'), 'seller sees own invoice as open');
select pg_temp.expect((public.get_my_invoice((select number from inv_no)) -> 'details' ->> 'order_number') is not null, 'seller can open the invoice');
select pg_temp.expect((select count(*) from public.invoices) = 0, 'customer cannot read the invoices table');
select pg_temp.expect_error($$select public.admin_invoice_paid((select id from public.invoices limit 1), true)$$, 'customer cannot mark paid');
select pg_temp.expect_error($$select public.admin_list_invoices()$$, 'customer cannot list all invoices');
select pg_temp.expect_error($$select public.create_commission_invoice_internal((select id from ord1))$$, 'customer cannot issue invoices');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000f2');
select pg_temp.expect(public.get_my_invoice((select number from inv_no)) is null, 'buyer cannot open the commission invoice');
select pg_temp.expect(not exists (select 1 from jsonb_array_elements(public.get_my_invoices()) x where x ->> 'number' = (select number from inv_no)), 'buyer does not see the commission invoice');
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-00000000000a');
select pg_temp.expect(public.is_admin(), 'admin user for invoice tests');
select public.admin_invoice_paid((select id from public.invoices where number = (select number from inv_no)), true);
select pg_temp.expect((select paid_at is not null from public.invoices where number = (select number from inv_no)), 'admin marks paid');
select pg_temp.expect(public.admin_cancel_invoice((select id from public.invoices where number = (select number from inv_no))) like '%-P%', 'cancellation invoice gets its own number');
select pg_temp.expect((select total_eur = -(select total_eur from public.invoices where number = (select number from inv_no)) from public.invoices where kind = 'cancellation'), 'cancellation with negative amounts');
select pg_temp.expect_error($$select public.admin_cancel_invoice((select id from public.invoices where number = (select number from inv_no)))$$, 'cancelled only once');
select pg_temp.expect((select count(*) from jsonb_array_elements(public.admin_orders_without_invoice()) x where x ->> 'number' = (select number from public.market_orders where id = (select id from ord1))) = 0, 'orders with invoice are not listed as missing');
