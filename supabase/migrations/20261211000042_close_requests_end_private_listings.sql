-- Buyer deletes (closes) search requests (11.12.2026):
-- listings a seller made only for this buyer's request (public = false) are ended at the same time,
-- so they no longer wait for an answer. Public listings made for the request stay active for all buyers.
-- The app e-mails the affected sellers (request number only, the buyer stays anonymous).
create or replace function public.close_product_requests(p_ids uuid[]) returns integer
language plpgsql security definer set search_path = public as $$
declare
  v_company uuid := my_buyer_company();
  v_closed uuid[];
begin
  if v_company is null then raise exception 'not an approved buyer'; end if;
  with c as (
    update sourcing_requests set status = 'closed'
    where id = any(p_ids) and company_id = v_company and status <> 'closed'
    returning id)
  select coalesce(array_agg(id), '{}') into v_closed from c;
  update listings set status = 'ended'
  where for_request_id = any(v_closed) and not public and status = 'active';
  return coalesce(array_length(v_closed, 1), 0);
end $$;
revoke execute on function public.close_product_requests(uuid[]) from public, anon;
grant execute on function public.close_product_requests(uuid[]) to authenticated;
