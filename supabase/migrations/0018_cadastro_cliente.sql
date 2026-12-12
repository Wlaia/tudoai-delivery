-- Cadastro básico opcional de clientes por loja (WhatsApp + PIN de 4-6 dígitos),
-- endereço salvo e histórico de pedidos, mantendo o checkout sem registro.

create extension if not exists pgcrypto with schema extensions;

alter table customers
  add column if not exists pin_hash text,
  add column if not exists default_zone_id uuid references delivery_zones(id),
  add column if not exists default_address text not null default '',
  add column if not exists default_numero text not null default '',
  add column if not exists default_ref text not null default '';

create unique index if not exists customers_store_whatsapp_reg_idx
  on customers (store_id, whatsapp)
  where pin_hash is not null;

-- Normaliza telefone para comparar com ou sem DDI 55
create or replace function norm_whats(p_w text) returns text
language sql immutable as $$
  select case
    when length(regexp_replace(coalesce(p_w,''), '\D', '', 'g')) in (12, 13)
         and regexp_replace(coalesce(p_w,''), '\D', '', 'g') like '55%'
      then substr(regexp_replace(coalesce(p_w,''), '\D', '', 'g'), 3)
    else regexp_replace(coalesce(p_w,''), '\D', '', 'g')
  end
$$;

-- Cadastro de cliente na loja
create or replace function register_customer(
  p_store uuid,
  p_name text,
  p_whatsapp text,
  p_pin text,
  p_zone uuid default null,
  p_address text default '',
  p_numero text default '',
  p_ref text default ''
) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare
  v_store uuid;
  v_whats text := norm_whats(p_whatsapp);
  v_cust customers%rowtype;
begin
  select id into v_store from stores where id = coalesce(p_store, (select id from stores where slug = 'tudoai')) and active;
  if not found then raise exception 'loja_invalida'; end if;
  if length(trim(coalesce(p_name,''))) < 2 then raise exception 'nome_invalido'; end if;
  if v_whats !~ '^[1-9][0-9]9?[0-9]{8}$' then raise exception 'whatsapp_invalido'; end if;
  if coalesce(p_pin,'') !~ '^\d{4,6}$' then raise exception 'pin_invalido'; end if;

  if exists (select 1 from customers where store_id = v_store and whatsapp = v_whats and pin_hash is not null) then
    raise exception 'cliente_ja_cadastrado';
  end if;

  insert into customers (store_id, name, whatsapp, pin_hash, default_zone_id, default_address, default_numero, default_ref)
  values (
    v_store,
    left(trim(p_name), 120),
    v_whats,
    crypt(p_pin, gen_salt('bf')),
    p_zone,
    left(trim(coalesce(p_address,'')), 200),
    left(trim(coalesce(p_numero,'')), 30),
    left(trim(coalesce(p_ref,'')), 120)
  )
  returning * into v_cust;

  return jsonb_build_object(
    'id', v_cust.id,
    'name', v_cust.name,
    'whatsapp', v_cust.whatsapp,
    'zone_id', v_cust.default_zone_id,
    'address', v_cust.default_address,
    'numero', v_cust.default_numero,
    'ref', v_cust.default_ref
  );
end $$;

-- Login por telefone + PIN: retorna dados salvos e últimos 20 pedidos na loja
create or replace function login_customer(
  p_store uuid,
  p_whatsapp text,
  p_pin text
) returns jsonb
language plpgsql stable security definer set search_path = public, extensions as $$
declare
  v_store uuid;
  v_whats text := norm_whats(p_whatsapp);
  v_cust customers%rowtype;
  v_orders jsonb;
begin
  select id into v_store from stores where id = coalesce(p_store, (select id from stores where slug = 'tudoai')) and active;
  if not found then raise exception 'loja_invalida'; end if;

  select * into v_cust
  from customers
  where store_id = v_store and whatsapp = v_whats and pin_hash is not null
  limit 1;

  if not found or v_cust.pin_hash <> crypt(coalesce(p_pin,''), v_cust.pin_hash) then
    raise exception 'credenciais_invalidas';
  end if;

  select coalesce(jsonb_agg(o order by o.created_at desc), '[]'::jsonb) into v_orders
  from (
    select b.token, b.status, b.event_date, b.event_time, b.address, b.total, b.delivery_fee,
           b.payment_method, b.change_for, b.created_at,
           (select coalesce(jsonb_agg(jsonb_build_object('name', bi.name, 'qty', bi.qty, 'unit_price', bi.unit_price, 'details', bi.details)), '[]'::jsonb)
            from booking_items bi where bi.booking_id = b.id) as items
    from bookings b
    where b.store_id = v_store and b.customer_id = v_cust.id
    order by b.created_at desc
    limit 20
  ) o;

  return jsonb_build_object(
    'customer', jsonb_build_object(
      'id', v_cust.id,
      'name', v_cust.name,
      'whatsapp', v_cust.whatsapp,
      'zone_id', v_cust.default_zone_id,
      'address', v_cust.default_address,
      'numero', v_cust.default_numero,
      'ref', v_cust.default_ref
    ),
    'orders', v_orders
  );
end $$;

-- Atualiza create_booking para vincular ao cliente autenticado (via p_pin) ou cadastrar novo PIN opcional
drop function if exists create_booking(text,text,date,time,text,uuid,int,text,jsonb,text,uuid,text,numeric);
create or replace function create_booking(
  p_name text, p_whatsapp text, p_date date, p_time time, p_address text,
  p_zone uuid, p_guests int, p_notes text, p_items jsonb, p_honeypot text default '',
  p_store uuid default null, p_payment_method text default 'pix_maquininha',
  p_change_for numeric default null, p_pin text default null,
  p_save_pin boolean default false, p_raw_address text default '',
  p_raw_numero text default '', p_raw_ref text default ''
) returns text
language plpgsql security definer set timezone = 'America/Sao_Paulo'
set search_path = public, extensions as $$
declare
  v_store stores%rowtype;
  v_date date;
  v_time time;
  v_whats text := norm_whats(p_whatsapp);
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
  if v_whats !~ '^[1-9][0-9]9?[0-9]{8}$' then
    raise exception 'whatsapp_invalido';
  end if;

  v_date := coalesce(p_date, (now() at time zone 'America/Sao_Paulo')::date);
  v_time := coalesce(p_time, (now() at time zone 'America/Sao_Paulo')::time(0));

  if (v_store.same_day_order and v_date < current_date)
     or (not v_store.same_day_order and v_date <= current_date) then
    raise exception 'data_invalida';
  end if;
  if length(trim(coalesce(p_address,''))) < 3 then raise exception 'endereco_invalido'; end if;
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'pedido_vazio';
  end if;
  if coalesce(p_payment_method, 'pix_maquininha') not in ('pix_maquininha','credito','debito','dinheiro','pix_online') then
    raise exception 'pagamento_invalido';
  end if;

  -- Se passou PIN, tenta vincular ao cliente cadastrado ou criar cadastro novo
  if coalesce(p_pin,'') <> '' then
    select id into v_cust from customers
    where store_id = v_store.id and whatsapp = v_whats and pin_hash is not null
      and pin_hash = crypt(p_pin, pin_hash)
    limit 1;

    if v_cust is not null then
      if coalesce(p_raw_address,'') <> '' then
        update customers set
          name = left(trim(p_name), 120),
          default_zone_id = coalesce(p_zone, default_zone_id),
          default_address = left(trim(p_raw_address), 200),
          default_numero = left(trim(coalesce(p_raw_numero,'')), 30),
          default_ref = left(trim(coalesce(p_raw_ref,'')), 120)
        where id = v_cust;
      end if;
    elsif p_save_pin and p_pin ~ '^\d{4,6}$' then
      if not exists (select 1 from customers where store_id = v_store.id and whatsapp = v_whats and pin_hash is not null) then
        insert into customers (store_id, name, whatsapp, pin_hash, default_zone_id, default_address, default_numero, default_ref)
        values (v_store.id, left(trim(p_name),120), v_whats, crypt(p_pin, gen_salt('bf')),
                p_zone, left(trim(coalesce(p_raw_address,'')),200), left(trim(coalesce(p_raw_numero,'')),30), left(trim(coalesce(p_raw_ref,'')),120))
        returning id into v_cust;
      end if;
    end if;
  end if;

  if v_cust is null then
    insert into customers (store_id, name, whatsapp)
    values (v_store.id, left(trim(p_name),120), v_whats)
    returning id into v_cust;
  end if;

  v_token := replace(gen_random_uuid()::text,'-','') || replace(gen_random_uuid()::text,'-','');

  if p_zone is not null then
    select fee into v_fee from delivery_zones where id = p_zone and store_id = v_store.id and active;
    if not found then raise exception 'bairro_invalido'; end if;
  end if;

  insert into bookings (store_id, token, customer_id, event_date, event_time, address, zone_id, guests, notes, delivery_fee, payment_method, change_for)
  values (v_store.id, v_token, v_cust, v_date, v_time, left(trim(p_address),300), p_zone, p_guests,
          left(coalesce(p_notes,''),1000), coalesce(v_fee,0),
          coalesce(p_payment_method, 'pix_maquininha'),
          case when p_payment_method = 'dinheiro' and p_change_for is not null and p_change_for > 0 then p_change_for else null end)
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

grant execute on function register_customer(uuid,text,text,text,uuid,text,text,text) to anon, authenticated;
grant execute on function login_customer(uuid,text,text) to anon, authenticated;
grant execute on function create_booking(text,text,date,time,text,uuid,int,text,jsonb,text,uuid,text,numeric,text,boolean,text,text,text) to anon, authenticated;
