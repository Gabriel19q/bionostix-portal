-- Unfinished uploads (11.12.2026): a buyer or seller can keep the rows of an uploaded list that are not complete yet
-- and continue later. One saved list per company and kind. Complete rows are submitted the normal way
-- (save_listings / save_product_requests); this table only holds the work in progress, nothing here is visible to others.
create table public.upload_drafts (
  company_id uuid not null references public.companies (id) on delete cascade,
  kind text not null check (kind in ('listings', 'requests')),
  data jsonb not null,
  row_count integer not null,
  updated_by uuid references auth.users (id) on delete set null,
  updated_at timestamptz not null default now(),
  primary key (company_id, kind)
);
alter table public.upload_drafts enable row level security;
create policy "admins read upload drafts" on public.upload_drafts for select using (public.is_admin());

-- Saves the caller's unfinished rows; an empty list deletes them. Returns the number of saved rows.
create or replace function public.save_upload_draft(p_kind text, p_data jsonb) returns integer
language plpgsql security definer set search_path = public as $$
declare
  v_company uuid := case p_kind when 'listings' then my_seller_company() when 'requests' then my_buyer_company() end;
  v_n integer;
begin
  if p_kind not in ('listings', 'requests') then raise exception 'invalid kind'; end if;
  if v_company is null then raise exception 'access not active'; end if;
  if jsonb_typeof(p_data) <> 'array' then raise exception 'invalid data'; end if;
  v_n := jsonb_array_length(p_data);
  if v_n > 2000 then raise exception 'at most 2000 rows'; end if;
  if pg_column_size(p_data) > 5000000 then raise exception 'list too large'; end if;
  if v_n = 0 then
    delete from upload_drafts where company_id = v_company and kind = p_kind;
    return 0;
  end if;
  insert into upload_drafts (company_id, kind, data, row_count, updated_by, updated_at)
  values (v_company, p_kind, p_data, v_n, auth.uid(), now())
  on conflict (company_id, kind) do update
    set data = excluded.data, row_count = excluded.row_count, updated_by = excluded.updated_by, updated_at = now();
  return v_n;
end $$;

-- The caller's unfinished rows: {rows, updated_at, data} or null
create or replace function public.get_upload_draft(p_kind text) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('rows', d.row_count, 'updated_at', d.updated_at, 'data', d.data)
  from upload_drafts d
  where d.kind = p_kind
    and d.company_id = case p_kind when 'listings' then my_seller_company() when 'requests' then my_buyer_company() end;
$$;

revoke all on public.upload_drafts from anon;
revoke insert, update, delete, truncate on public.upload_drafts from authenticated;
revoke execute on function public.save_upload_draft(text, jsonb), public.get_upload_draft(text) from public, anon;
grant execute on function public.save_upload_draft(text, jsonb), public.get_upload_draft(text) to authenticated;
