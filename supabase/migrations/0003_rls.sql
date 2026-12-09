-- Row Level Security: RLS ligado em TODAS as tabelas.
-- O público só lê o catálogo e chama as funções seguras; o resto é só do admin.

alter table categories        enable row level security;
alter table items             enable row level security;
alter table packages          enable row level security;
alter table package_items     enable row level security;
alter table delivery_zones    enable row level security;
alter table customers         enable row level security;
alter table bookings          enable row level security;
alter table booking_items     enable row level security;
alter table blocked_dates     enable row level security;
alter table booking_events    enable row level security;
alter table message_templates enable row level security;
alter table settings          enable row level security;
alter table testimonials      enable row level security;
alter table admins            enable row level security;

-- Leitura pública (somente o que está ativo/aprovado/público)
create policy "publico le categorias" on categories     for select using (active);
create policy "publico le itens"      on items          for select using (active);
create policy "publico le pacotes"    on packages       for select using (active);
create policy "publico le pacote_itens" on package_items for select
  using (exists (select 1 from packages p where p.id = package_id and p.active));
create policy "publico le bairros"    on delivery_zones for select using (active);
create policy "publico le depoimentos" on testimonials  for select using (approved);
create policy "publico le config publica" on settings   for select using (is_public);

-- Admin: acesso total a tudo
do $$
declare t text;
begin
  foreach t in array array['categories','items','packages','package_items','delivery_zones',
    'customers','bookings','booking_items','blocked_dates','booking_events',
    'message_templates','settings','testimonials'] loop
    execute format('create policy "admin total" on %I for all using (is_admin()) with check (is_admin())', t);
  end loop;
end $$;

-- admins: ninguém lê nem altera pela API (só pelo SQL Editor)
-- (sem policy = sem acesso)

-- Permissões das funções: só o necessário para o público
revoke all on function reserved_qty(uuid,date,uuid), item_available_qty(uuid,date,uuid),
  assert_booking_available(uuid) from public;
grant execute on function availability_for_date(date), get_booking_by_token(text),
  create_booking(text,text,date,time,text,uuid,int,text,jsonb,text) to anon, authenticated;
grant execute on function is_admin() to authenticated;
