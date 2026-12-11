-- Multi-tenant: múltiplos estabelecimentos (bares, depósitos, lanchonetes, deliverys)
-- compartilhando o mesmo banco com isolamento por store_id e RLS.

create table if not exists stores (
  id                 uuid primary key default gen_random_uuid(),
  slug               text not null unique,
  name               text not null,
  segment            text not null default 'geral',
  custom_domain      text unique,
  active             boolean not null default true,
  same_day_order     boolean not null default true,
  min_order          numeric(10,2) not null default 20 check (min_order >= 0),
  free_delivery_from numeric(10,2) not null default 80 check (free_delivery_from >= 0),
  created_at         timestamptz not null default now()
);

create table if not exists store_members (
  store_id   uuid not null references stores(id) on delete cascade,
  user_id    uuid not null,
  role       text not null default 'owner' check (role in ('owner','staff')),
  created_at timestamptz not null default now(),
  primary key (store_id, user_id)
);

-- Loja padrão para migrar dados existentes
insert into stores (slug, name, segment, active, same_day_order, min_order, free_delivery_from)
values ('tudoai', 'TudoAi Delivery', 'geral', true, true, 20, 80)
on conflict (slug) do nothing;

-- Migra admins existentes para a loja padrão
insert into store_members (store_id, user_id, role)
select (select id from stores where slug = 'tudoai'), user_id, 'owner'
from admins
on conflict (store_id, user_id) do nothing;

-- Adiciona store_id nas tabelas de negócio e preenche com a loja padrão
do $$
declare
  v_default uuid := (select id from stores where slug = 'tudoai');
  t text;
begin
  foreach t in array array[
    'categories','items','packages','delivery_zones','customers',
    'bookings','blocked_dates','message_templates','settings',
    'testimonials','gallery','push_subscriptions'
  ] loop
    execute format('alter table %I add column if not exists store_id uuid references stores(id) on delete cascade', t);
    execute format('update %I set store_id = $1 where store_id is null', t) using v_default;
    execute format('alter table %I alter column store_id set not null', t);
    execute format('create index if not exists %I on %I (store_id)', t || '_store_id_idx', t);
  end loop;
end $$;

-- Ajusta chaves únicas e primárias para incluir store_id
alter table categories drop constraint if exists categories_slug_key;
alter table categories add constraint categories_store_slug_key unique (store_id, slug);

alter table settings drop constraint if exists settings_pkey;
alter table settings add primary key (store_id, key);

alter table message_templates drop constraint if exists message_templates_pkey;
alter table message_templates add primary key (store_id, key);

-- Função de autorização por loja
create or replace function is_store_admin(p_store uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from store_members
    where store_id = p_store and user_id = auth.uid()
  )
$$;

-- Mantém is_admin() verificando se o usuário é membro de ao menos uma loja
create or replace function is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from store_members where user_id = auth.uid())
$$;

-- RLS para stores e store_members
alter table stores enable row level security;
alter table store_members enable row level security;

drop policy if exists "publico le lojas ativas" on stores;
create policy "publico le lojas ativas" on stores for select using (active);

drop policy if exists "admin edita propria loja" on stores;
create policy "admin edita propria loja" on stores for update
  using (is_store_admin(id)) with check (is_store_admin(id));

drop policy if exists "membro ve seus vinculos" on store_members;
create policy "membro ve seus vinculos" on store_members for select
  using (user_id = auth.uid() or is_store_admin(store_id));

-- Recria políticas públicas e admin por store_id
drop policy if exists "publico le categorias" on categories;
create policy "publico le categorias" on categories for select
  using (active and exists (select 1 from stores s where s.id = store_id and s.active));

drop policy if exists "publico le itens" on items;
create policy "publico le itens" on items for select
  using (active and exists (select 1 from stores s where s.id = store_id and s.active));

drop policy if exists "publico le pacotes" on packages;
create policy "publico le pacotes" on packages for select
  using (active and exists (select 1 from stores s where s.id = store_id and s.active));

drop policy if exists "publico le bairros" on delivery_zones;
create policy "publico le bairros" on delivery_zones for select
  using (active and exists (select 1 from stores s where s.id = store_id and s.active));

drop policy if exists "publico le depoimentos" on testimonials;
create policy "publico le depoimentos" on testimonials for select
  using (approved and exists (select 1 from stores s where s.id = store_id and s.active));

drop policy if exists "publico le config publica" on settings;
create policy "publico le config publica" on settings for select
  using (is_public and exists (select 1 from stores s where s.id = store_id and s.active));

drop policy if exists "publico le galeria" on gallery;
create policy "publico le galeria" on gallery for select
  using (exists (select 1 from stores s where s.id = store_id and s.active));

-- Admin por store_id
do $$
declare t text;
begin
  foreach t in array array[
    'categories','items','packages','delivery_zones','customers',
    'bookings','blocked_dates','message_templates','settings',
    'testimonials','gallery','push_subscriptions'
  ] loop
    execute format('drop policy if exists "admin total" on %I', t);
    execute format('create policy "admin total" on %I for all using (is_store_admin(store_id)) with check (is_store_admin(store_id))', t);
  end loop;
end $$;

-- package_items, booking_items, booking_events herdam acesso pelo pai
drop policy if exists "admin total" on package_items;
create policy "admin total" on package_items for all
  using (exists (select 1 from packages p where p.id = package_id and is_store_admin(p.store_id)))
  with check (exists (select 1 from packages p where p.id = package_id and is_store_admin(p.store_id)));

drop policy if exists "admin total" on booking_items;
create policy "admin total" on booking_items for all
  using (exists (select 1 from bookings b where b.id = booking_id and is_store_admin(b.store_id)))
  with check (exists (select 1 from bookings b where b.id = booking_id and is_store_admin(b.store_id)));

drop policy if exists "admin total" on booking_events;
create policy "admin total" on booking_events for all
  using (exists (select 1 from bookings b where b.id = booking_id and is_store_admin(b.store_id)))
  with check (exists (select 1 from bookings b where b.id = booking_id and is_store_admin(b.store_id)));

-- Storage: cada loja grava na pasta <store_id>/...
drop policy if exists "fotos: admin envia" on storage.objects;
create policy "fotos: admin envia" on storage.objects for insert
  with check (
    bucket_id = 'fotos'
    and (storage.foldername(name))[1] ~* '^[0-9a-f-]{36}$'
    and public.is_store_admin(((storage.foldername(name))[1])::uuid)
  );

drop policy if exists "fotos: admin altera" on storage.objects;
create policy "fotos: admin altera" on storage.objects for update
  using (
    bucket_id = 'fotos'
    and (storage.foldername(name))[1] ~* '^[0-9a-f-]{36}$'
    and public.is_store_admin(((storage.foldername(name))[1])::uuid)
  );

drop policy if exists "fotos: admin apaga" on storage.objects;
create policy "fotos: admin apaga" on storage.objects for delete
  using (
    bucket_id = 'fotos'
    and (storage.foldername(name))[1] ~* '^[0-9a-f-]{36}$'
    and public.is_store_admin(((storage.foldername(name))[1])::uuid)
  );

-- Disponibilidade filtrada por loja
drop function if exists availability_for_date(date);
create or replace function availability_for_date(p_day date, p_store uuid default null)
returns table (item_id uuid, available int)
language sql stable security definer set search_path = public as $$
  select i.id, item_available_qty(i.id, p_day)
  from items i
  where i.active
    and i.store_id = coalesce(p_store, (select id from stores where slug = 'tudoai'))
$$;

-- Criação de pedido com isolamento por store_id e regras da loja (pedido mínimo, frete grátis, mesmo dia)
drop function if exists create_booking(text,text,date,time,text,uuid,int,text,jsonb,text);
create or replace function create_booking(
  p_name text, p_whatsapp text, p_date date, p_time time, p_address text,
  p_zone uuid, p_guests int, p_notes text, p_items jsonb, p_honeypot text default '',
  p_store uuid default null
) returns text
language plpgsql security definer set timezone = 'America/Sao_Paulo'
set search_path = public as $$
declare
  v_store stores%rowtype;
  v_cust uuid; v_book uuid; v_token text; el jsonb; v_qty int;
  v_items_total numeric(10,2) := 0; v_fee numeric(10,2) := 0; v_pct numeric := 30; v_fixo numeric := 0; v_buffet numeric := 0;
  v_item items%rowtype; v_pkg packages%rowtype;
  v_price numeric(10,2); v_people numeric; v_det text[]; g jsonb; v_chosen jsonb; v_n int; v_names text;
begin
  if coalesce(p_honeypot,'') <> '' then raise exception 'invalido'; end if;

  if p_store is null then
    select * into v_store from stores where slug = 'tudoai' and active;
  else
    select * into v_store from stores where id = p_store and active;
  end if;
  if not found then raise exception 'loja_invalida'; end if;

  if length(trim(coalesce(p_name,''))) < 2 then raise exception 'nome_invalido'; end if;
  if regexp_replace(coalesce(p_whatsapp,''), '\D', '', 'g') !~ '^(55)?[1-9][0-9]9?[0-9]{8}$' then
    raise exception 'whatsapp_invalido';
  end if;
  if p_date is null
     or (v_store.same_day_order and p_date < current_date)
     or (not v_store.same_day_order and p_date <= current_date) then
    raise exception 'data_invalida';
  end if;
  if length(trim(coalesce(p_address,''))) < 3 then raise exception 'endereco_invalido'; end if;
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'pedido_vazio';
  end if;

  insert into customers (store_id, name, whatsapp)
  values (v_store.id, left(trim(p_name),120), regexp_replace(p_whatsapp, '\D', '', 'g'))
  returning id into v_cust;

  v_token := replace(gen_random_uuid()::text,'-','') || replace(gen_random_uuid()::text,'-','');

  if p_zone is not null then
    select fee into v_fee from delivery_zones where id = p_zone and store_id = v_store.id and active;
    if not found then raise exception 'bairro_invalido'; end if;
  end if;

  insert into bookings (store_id, token, customer_id, event_date, event_time, address, zone_id, guests, notes, delivery_fee)
  values (v_store.id, v_token, v_cust, p_date, p_time, left(trim(p_address),300), p_zone, p_guests,
          left(coalesce(p_notes,''),1000), coalesce(v_fee,0))
  returning id into v_book;

  for el in select * from jsonb_array_elements(p_items) loop
    v_qty := (el->>'qty')::int;
    if v_qty is null or v_qty < 1 or v_qty > 50 then raise exception 'quantidade_invalida'; end if;

    if not el ? 'item_id' then
      select * into v_pkg from packages where id = (el->>'package_id')::uuid and store_id = v_store.id and active;
      if not found then raise exception 'pacote_invalido'; end if;
      insert into booking_items (booking_id, package_id, name, qty, unit_price)
      values (v_book, v_pkg.id, v_pkg.name, v_qty, v_pkg.price);
      v_items_total := v_items_total + v_pkg.price * v_qty;
      continue;
    end if;

    select * into v_item from items where id = (el->>'item_id')::uuid and store_id = v_store.id and active;
    if not found then raise exception 'item_invalido'; end if;
    if v_qty < v_item.min_qty then raise exception 'quantidade_minima'; end if;
    v_price := v_item.price;
    v_det := '{}';

    if v_item.price_mode in ('pessoas', 'por_pessoa') then
      if v_qty <> 1 then raise exception 'quantidade_invalida'; end if;
      if jsonb_typeof(el->'people') is distinct from 'number' then raise exception 'pessoas_invalidas'; end if;
      v_people := (el->>'people')::numeric;
      if v_people <> trunc(v_people) or v_people < coalesce(v_item.min_people, 1) then raise exception 'pessoas_invalidas'; end if;
      select (f->>'price')::numeric into v_price from jsonb_array_elements(v_item.price_table) f
        where (f->>'people')::numeric >= v_people order by (f->>'people')::numeric limit 1;
      if v_price is null then raise exception 'pessoas_invalidas'; end if;
      if v_item.price_mode = 'por_pessoa' then v_price := round(v_price * v_people, 2); end if;
      v_det := array_append(v_det, v_people::int || ' pessoas');
    elsif v_item.price_mode = 'tamanho' then
      select (f->>'price')::numeric into v_price from jsonb_array_elements(v_item.price_table) f
        where f->>'label' = el->>'size' limit 1;
      if v_price is null then raise exception 'tamanho_invalido'; end if;
      v_det := array_append(v_det, 'Tamanho: ' || (el->>'size'));
    end if;

    if jsonb_typeof(coalesce(el->'choices', '{}'::jsonb)) <> 'object' then raise exception 'escolha_invalida'; end if;
    if exists (select 1 from jsonb_object_keys(coalesce(el->'choices', '{}'::jsonb)) k
                where not exists (select 1 from jsonb_array_elements(v_item.choice_groups) x where x->>'name' = k)) then
      raise exception 'escolha_invalida';
    end if;
    for g in select * from jsonb_array_elements(v_item.choice_groups) loop
      v_chosen := coalesce(el->'choices'->(g->>'name'), '[]'::jsonb);
      if jsonb_typeof(v_chosen) <> 'array' then raise exception 'escolha_invalida'; end if;
      v_n := jsonb_array_length(v_chosen);
      select string_agg(o.v, ', ' order by o.i) into v_names
        from jsonb_array_elements_text(g->'options') with ordinality o(v, i) where v_chosen ? o.v;
      if v_n <> (select count(*) from jsonb_array_elements_text(g->'options') o(v) where v_chosen ? o.v)
         or v_n < (g->>'min')::int
         or v_n > least(coalesce((g->'max_by_size'->>coalesce(el->>'size', ''))::int, (g->>'max')::int) * case when (g->>'per_unit')::boolean then v_qty else 1 end,
                        jsonb_array_length(g->'options')) then
        raise exception 'escolha_invalida';
      end if;
      v_price := v_price + coalesce((select sum((g->'extras'->>o.v)::numeric)
        from jsonb_array_elements_text(g->'options') o(v) where v_chosen ? o.v), 0);
      if v_names is not null then v_det := array_append(v_det, (g->>'name') || ': ' || v_names); end if;
    end loop;

    insert into booking_items (booking_id, item_id, name, qty, unit_price, details)
    values (v_book, v_item.id, v_item.name, v_qty, v_price, array_to_string(v_det, ' · '));
    v_items_total := v_items_total + v_price * v_qty;
  end loop;

  if v_store.min_order > 0 and v_items_total < v_store.min_order then
    raise exception 'pedido_minimo';
  end if;

  if v_store.free_delivery_from > 0 and v_items_total >= v_store.free_delivery_from then
    v_fee := 0;
  end if;

  perform assert_booking_available(v_book);

  select coalesce((select value::numeric from settings where store_id = v_store.id and key = 'deposit_percent'), 30) into v_pct;
  select coalesce((select value::numeric from settings where store_id = v_store.id and key = 'deposit_buffet'), 500) into v_fixo;
  select coalesce(sum(bi.unit_price * bi.qty), 0) into v_buffet
    from booking_items bi
   where bi.booking_id = v_book and exists (
     select 1 from items i join categories c on c.id = i.category_id
      where c.slug = 'buffet' and c.store_id = v_store.id
        and (i.id = bi.item_id or i.id in (select pi.item_id from package_items pi where pi.package_id = bi.package_id)));

  update bookings set items_total = v_items_total,
         delivery_fee = coalesce(v_fee, 0),
         total = v_items_total + coalesce(v_fee, 0),
         deposit_amount = case when v_fixo > 0 and v_buffet > 0
                               then least(v_fixo, v_buffet) + round((v_items_total - v_buffet) * v_pct / 100, 2)
                               else round((v_items_total + coalesce(v_fee, 0)) * v_pct / 100, 2) end
   where id = v_book;

  insert into booking_events (booking_id, to_status, note) values (v_book, 'pendente', 'Pedido criado');
  return v_token;
end $$;

-- Consulta de pedido por token: lê configurações Pix da própria loja do pedido
create or replace function get_booking_by_token(p_token text) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'status', b.status, 'event_date', b.event_date, 'event_time', b.event_time,
    'address', b.address, 'total', b.total, 'delivery_fee', b.delivery_fee,
    'deposit_amount', b.deposit_amount, 'deposit_paid', b.deposit_paid,
    'decline_reason', b.decline_reason, 'customer_name', c.name, 'txid', b.deposit_txid,
    'items', (select coalesce(jsonb_agg(jsonb_build_object('name', bi.name,'qty', bi.qty,'unit_price', bi.unit_price,'details', bi.details)), '[]'::jsonb)
                from booking_items bi where bi.booking_id = b.id),
    'pix_key',  case when b.status in ('aguardando_sinal','confirmado') then (select value from settings where store_id = b.store_id and key = 'pix_key') end,
    'pix_name', case when b.status in ('aguardando_sinal','confirmado') then (select value from settings where store_id = b.store_id and key = 'pix_name') end,
    'pix_city', case when b.status in ('aguardando_sinal','confirmado') then (select value from settings where store_id = b.store_id and key = 'pix_city') end
  )
  from bookings b join customers c on c.id = b.customer_id
  where b.token = p_token
$$;

grant execute on function availability_for_date(date, uuid) to anon, authenticated;
grant execute on function create_booking(text,text,date,time,text,uuid,int,text,jsonb,text,uuid) to anon, authenticated;
grant execute on function is_store_admin(uuid) to authenticated;
