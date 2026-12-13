-- Descontos: cupom e promoção no item. Rode antes de publicar o site.
-- Ficam desligados até a loja ligar em Configurações (descontos_ativo).

create table if not exists coupons (
  id                uuid primary key default gen_random_uuid(),
  store_id          uuid not null references stores(id) on delete cascade,
  code              text not null check (code ~ '^[A-Z0-9]{3,20}$'),
  kind              text not null check (kind in ('percent','valor')),
  value             numeric(10,2) not null check (value > 0),
  min_order         numeric(10,2) not null default 0 check (min_order >= 0),
  valid_until       date,
  max_uses          int check (max_uses > 0),
  once_per_customer boolean not null default false,
  active            boolean not null default true,
  created_at        timestamptz not null default now(),
  unique (store_id, code),
  check (kind <> 'percent' or value <= 100)
);
alter table coupons enable row level security;
drop policy if exists "admin total" on coupons;
create policy "admin total" on coupons for all using (is_store_admin(store_id)) with check (is_store_admin(store_id));
grant select, insert, update, delete on coupons to authenticated;
revoke all on coupons from anon;

alter table items
  add column if not exists promo_price numeric(10,2) check (promo_price >= 0),
  add column if not exists promo_percent numeric(5,2) check (promo_percent > 0 and promo_percent <= 90),
  add column if not exists promo_until date;

-- Sem "on delete": cupom já usado não é apagado, só desativado.
alter table bookings
  add column if not exists coupon_id uuid references coupons(id),
  add column if not exists coupon_code text,
  add column if not exists discount numeric(10,2) not null default 0;
create index if not exists bookings_coupon_idx on bookings (coupon_id) where coupon_id is not null;

create or replace function descontos_ligados(p_store uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select value = 'on' from settings where store_id = p_store and key = 'descontos_ativo'), false)
$$;

create or replace function com_percentual(p_preco numeric, p_pct numeric) returns numeric
language sql immutable as $$ select round(p_preco * (100 - coalesce(p_pct, 0)) / 100, 2) $$;

-- Valor do desconto para um subtotal, ou o motivo da recusa.
create or replace function desconto_do_cupom(p_store uuid, p_code text, p_itens numeric) returns numeric
language plpgsql stable security definer set timezone = 'America/Sao_Paulo' set search_path = public as $$
declare c coupons%rowtype;
begin
  select * into c from coupons where store_id = p_store and code = upper(trim(coalesce(p_code,''))) and active;
  if not found or not descontos_ligados(p_store) or c.valid_until < current_date then raise exception 'cupom_invalido'; end if;
  if c.max_uses is not null and (select count(*) from bookings b
      where b.coupon_id = c.id and b.status not in ('recusado','cancelado')) >= c.max_uses then
    raise exception 'cupom_esgotado';
  end if;
  if p_itens < c.min_order then raise exception 'cupom_minimo'; end if;
  return least(case when c.kind = 'percent' then round(p_itens * c.value / 100, 2) else c.value end, p_itens);
end $$;

create or replace function cupom_ja_usado(p_cupom uuid, p_whats text, p_menos uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from bookings b join customers c on c.id = b.customer_id
    where b.coupon_id = p_cupom and b.id <> p_menos and c.whatsapp = p_whats and b.status not in ('recusado','cancelado'))
$$;

-- Prévia na sacola: responde só sobre o código digitado.
create or replace function simular_cupom(p_store uuid, p_code text, p_itens numeric) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('codigo', upper(trim(p_code)), 'desconto', desconto_do_cupom(p_store, p_code, p_itens))
$$;

drop function create_booking(text,text,date,time,text,uuid,int,text,jsonb,text,uuid,text,numeric,text,boolean,text,text,text,text);
drop function criar_pedido_base(text,text,date,time,text,uuid,int,text,jsonb,text,uuid,text,numeric,text,boolean,text,text,text);

create function criar_pedido_base(
  p_name text, p_whatsapp text, p_date date, p_time time, p_address text,
  p_zone uuid, p_guests int, p_notes text, p_items jsonb, p_honeypot text default '',
  p_store uuid default null, p_payment_method text default 'pix_maquininha',
  p_change_for numeric default null, p_pin text default null,
  p_save_pin boolean default false, p_raw_address text default '',
  p_raw_numero text default '', p_raw_ref text default '', p_coupon text default ''
) returns text
language plpgsql security definer set timezone = 'America/Sao_Paulo'
set search_path = public, extensions as $$
declare
  v_store stores%rowtype;
  v_date date;
  v_time time;
  v_whats text := norm_whats(p_whatsapp);
  v_cust uuid; v_situacao text; v_conta uuid; v_book uuid; v_token text; el jsonb; v_qty int;
  v_items_total numeric(10,2) := 0; v_fee numeric(10,2) := 0; v_pct numeric := 30; v_fixo numeric := 0; v_buffet numeric := 0;
  v_item items%rowtype; v_pkg packages%rowtype;
  v_price numeric(10,2); v_people numeric; v_det text[]; g jsonb; v_chosen jsonb; v_n int; v_names text;
  v_promo boolean; v_na_promo boolean; v_cupom coupons%rowtype; v_desconto numeric(10,2) := 0;
  v_codigo text := upper(trim(coalesce(p_coupon,'')));
begin
  if coalesce(p_honeypot,'') <> '' then raise exception 'invalido'; end if;

  if p_store is null then
    select * into v_store from stores where slug = 'tudoai' and active;
  else
    select * into v_store from stores where id = p_store and active;
  end if;
  if not found then raise exception 'loja_invalida'; end if;

  v_promo := descontos_ligados(v_store.id);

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

  insert into customers (store_id, name, whatsapp)
  values (v_store.id, left(trim(p_name),120), v_whats)
  returning id into v_cust;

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
    v_na_promo := v_promo and (v_item.promo_until is null or v_item.promo_until >= current_date);
    v_price := v_item.price;
    if v_na_promo and v_item.price_mode = 'fixo' and v_item.promo_price < v_item.price then v_price := v_item.promo_price; end if;
    v_det := '{}';

    if v_item.price_mode in ('pessoas', 'por_pessoa') then
      if v_qty <> 1 then raise exception 'quantidade_invalida'; end if;
      if jsonb_typeof(el->'people') is distinct from 'number' then raise exception 'pessoas_invalidas'; end if;
      v_people := (el->>'people')::numeric;
      if v_people <> trunc(v_people) or v_people < coalesce(v_item.min_people, 1) then raise exception 'pessoas_invalidas'; end if;
      select (f->>'price')::numeric into v_price from jsonb_array_elements(v_item.price_table) f
        where (f->>'people')::numeric >= v_people order by (f->>'people')::numeric limit 1;
      if v_price is null then raise exception 'pessoas_invalidas'; end if;
      if v_na_promo then v_price := com_percentual(v_price, v_item.promo_percent); end if;
      if v_item.price_mode = 'por_pessoa' then v_price := round(v_price * v_people, 2); end if;
      v_det := array_append(v_det, v_people::int || ' pessoas');
    elsif v_item.price_mode = 'tamanho' then
      select (f->>'price')::numeric into v_price from jsonb_array_elements(v_item.price_table) f
        where f->>'label' = el->>'size' limit 1;
      if v_price is null then raise exception 'tamanho_invalido'; end if;
      if v_na_promo then v_price := com_percentual(v_price, v_item.promo_percent); end if;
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

  if v_codigo <> '' then
    -- trava o cupom para dois pedidos ao mesmo tempo não passarem do limite
    select * into v_cupom from coupons where store_id = v_store.id and code = v_codigo for update;
    v_desconto := desconto_do_cupom(v_store.id, v_codigo, v_items_total);
    if v_cupom.once_per_customer and cupom_ja_usado(v_cupom.id, v_whats, v_book) then raise exception 'cupom_usado'; end if;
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
         discount = v_desconto,
         coupon_id = v_cupom.id,
         coupon_code = v_cupom.code,
         total = v_items_total - v_desconto + coalesce(v_fee, 0),
         deposit_amount = case when v_fixo > 0 and v_buffet > 0
                               then least(least(v_fixo, v_buffet) + round((v_items_total - v_buffet) * v_pct / 100, 2), v_items_total - v_desconto + coalesce(v_fee, 0))
                               else round((v_items_total - v_desconto + coalesce(v_fee, 0)) * v_pct / 100, 2) end
   where id = v_book;

  insert into booking_events (booking_id, to_status, note) values (v_book, 'pendente', 'Pedido criado');

  -- O PIN é conferido só aqui, depois de tudo validado: nada abaixo pode recusar o pedido.
  -- Se recusasse, a contagem de erros seria desfeita junto e o PIN poderia ser descoberto de graça.
  if coalesce(p_pin,'') <> '' then
    select situacao, conta into v_situacao, v_conta from verificar_pin(v_store.id, v_whats, p_pin);
    if v_situacao = 'ok' then
      update bookings set customer_id = v_conta where id = v_book;
      delete from customers where id = v_cust;
      if coalesce(p_raw_address,'') <> '' then
        update customers set
          name = left(trim(p_name), 120),
          default_zone_id = coalesce(p_zone, default_zone_id),
          default_address = left(trim(p_raw_address), 200),
          default_numero = left(trim(coalesce(p_raw_numero,'')), 30),
          default_ref = left(trim(coalesce(p_raw_ref,'')), 120)
        where id = v_conta;
      end if;
    elsif v_situacao = 'sem_conta' and p_save_pin and p_pin ~ '^\d{4,6}$' then
      update customers set
        pin_hash = crypt(p_pin, gen_salt('bf')),
        default_zone_id = p_zone,
        default_address = left(trim(coalesce(p_raw_address,'')), 200),
        default_numero = left(trim(coalesce(p_raw_numero,'')), 30),
        default_ref = left(trim(coalesce(p_raw_ref,'')), 120)
      where id = v_cust;
    end if;
  end if;
  return v_token;
end $$;


create function create_booking(
  p_name text, p_whatsapp text, p_date date, p_time time, p_address text,
  p_zone uuid, p_guests int, p_notes text, p_items jsonb, p_honeypot text default '',
  p_store uuid default null, p_payment_method text default 'pix_maquininha',
  p_change_for numeric default null, p_pin text default null,
  p_save_pin boolean default false, p_raw_address text default '',
  p_raw_numero text default '', p_raw_ref text default '', p_session text default '', p_coupon text default ''
) returns text
language plpgsql security definer set timezone = 'America/Sao_Paulo' set search_path = public, extensions as $$
declare
  v_cupom coupons%rowtype; v_whats_conta text;
  v_token text; v_book bookings%rowtype; v_conta uuid;
  v_com_sessao boolean := coalesce(p_session,'') <> '';
begin
  v_token := criar_pedido_base(p_name, p_whatsapp, p_date, p_time, p_address, p_zone, p_guests, p_notes, p_items,
    p_honeypot, p_store, p_payment_method, p_change_for,
    case when v_com_sessao then '' else p_pin end,
    p_save_pin and problema_pin(p_pin, norm_whats(p_whatsapp)) is null, -- PIN fraco: o pedido sai, sem criar cadastro
    p_raw_address, p_raw_numero, p_raw_ref, p_coupon);

  if v_com_sessao then
    select * into v_book from bookings where token = v_token;
    v_conta := conta_da_sessao(v_book.store_id, p_session);
    if v_conta is not null then
      update bookings set customer_id = v_conta where id = v_book.id;
      delete from customers where id = v_book.customer_id;
      -- logado, o "1 vez por cliente" vale também para o número da conta
      select * into v_cupom from coupons where id = v_book.coupon_id;
      if v_cupom.once_per_customer then
        select whatsapp into v_whats_conta from customers where id = v_conta;
        if cupom_ja_usado(v_cupom.id, v_whats_conta, v_book.id) then raise exception 'cupom_usado'; end if;
      end if;
      if coalesce(p_raw_address,'') <> '' then
        update customers set
          name = left(trim(p_name), 120),
          default_zone_id = coalesce(p_zone, default_zone_id),
          default_address = left(trim(p_raw_address), 200),
          default_numero = left(trim(coalesce(p_raw_numero,'')), 30),
          default_ref = left(trim(coalesce(p_raw_ref,'')), 120)
        where id = v_conta;
      end if;
    end if;
  end if;
  return v_token;
end $$;

create or replace function get_booking_by_token(p_token text) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'status', b.status, 'event_date', b.event_date, 'event_time', b.event_time,
    'address', b.address, 'total', b.total, 'delivery_fee', b.delivery_fee,
    'discount', b.discount, 'coupon_code', b.coupon_code,
    'deposit_amount', b.deposit_amount, 'deposit_paid', b.deposit_paid,
    'payment_method', b.payment_method, 'change_for', b.change_for,
    'delivery_eta', coalesce((select value from settings where store_id = b.store_id and key = 'delivery_eta'), '30–50 min'),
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

revoke execute on function criar_pedido_base(text,text,date,time,text,uuid,int,text,jsonb,text,uuid,text,numeric,text,boolean,text,text,text,text),
  descontos_ligados(uuid), desconto_do_cupom(uuid,text,numeric), cupom_ja_usado(uuid,text,uuid)
  from public, anon, authenticated;
grant execute on function simular_cupom(uuid,text,numeric),
  create_booking(text,text,date,time,text,uuid,int,text,jsonb,text,uuid,text,numeric,text,boolean,text,text,text,text,text)
  to anon, authenticated;
