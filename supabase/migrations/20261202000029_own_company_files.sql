-- Customers may open every file registered for their own company (02.12.2026), including the files from the
-- application, which lie under pending/<user>/. Before, only files under company/<company>/ could be opened.
create or replace function public.is_my_company_file(p_name text) returns boolean
language sql stable security definer set search_path = public as $$
  select my_company_id() is not null
     and exists (select 1 from documents d where d.storage_path = p_name and d.company_id = my_company_id());
$$;
revoke execute on function public.is_my_company_file(text) from public, anon;
grant execute on function public.is_my_company_file(text) to authenticated;

create policy "documents own company files read" on storage.objects for select to authenticated
  using (bucket_id = 'documents' and public.is_my_company_file(name));
