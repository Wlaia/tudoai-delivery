-- Bucket público "fotos": qualquer um vê, só o admin envia/apaga.
insert into storage.buckets (id, name, public) values ('fotos', 'fotos', true)
on conflict (id) do nothing;

create policy "fotos: leitura publica" on storage.objects for select using (bucket_id = 'fotos');
create policy "fotos: admin envia" on storage.objects for insert with check (bucket_id = 'fotos' and public.is_admin());
create policy "fotos: admin altera" on storage.objects for update using (bucket_id = 'fotos' and public.is_admin());
create policy "fotos: admin apaga" on storage.objects for delete using (bucket_id = 'fotos' and public.is_admin());
