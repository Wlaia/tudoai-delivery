-- Regras por produto: tabela de preços (pessoas ou tamanho), mínimo e grupos de escolha.
-- Produto sem regra continua igual. As contas espelham src/lib/opcoes.ts; aqui é que vale.

alter table items
  add column if not exists price_mode text not null default 'fixo' check (price_mode in ('fixo','pessoas','tamanho')),
  add column if not exists price_table jsonb not null default '[]' check (jsonb_typeof(price_table) = 'array'),
  add column if not exists min_people int check (min_people > 0),
  add column if not exists unit_label text not null default '',
  add column if not exists min_qty int not null default 1 check (min_qty between 1 and 50),
  add column if not exists choice_groups jsonb not null default '[]' check (jsonb_typeof(choice_groups) = 'array');

alter table booking_items add column if not exists details text not null default '';

create or replace function create_booking(
  p_name text, p_whatsapp text, p_date date, p_time time, p_address text,
  p_zone uuid, p_guests int, p_notes text, p_items jsonb, p_honeypot text default ''
) returns text
language plpgsql security definer set search_path = public as $$
declare
  v_cust uuid; v_book uuid; v_token text; el jsonb; v_qty int;
  v_items_total numeric(10,2) := 0; v_fee numeric(10,2) := 0; v_pct numeric := 30;
  v_item items%rowtype; v_pkg packages%rowtype;
  v_price numeric(10,2); v_people numeric; v_det text[]; g jsonb; v_chosen jsonb; v_n int; v_names text;
begin
  if coalesce(p_honeypot,'') <> '' then raise exception 'invalido'; end if;
  if length(trim(coalesce(p_name,''))) < 2 then raise exception 'nome_invalido'; end if;
  if regexp_replace(coalesce(p_whatsapp,''), '\D', '', 'g') !~ '^(55)?[1-9][0-9]9?[0-9]{8}$' then
    raise exception 'whatsapp_invalido';
  end if;
  if p_date is null or p_date <= current_date then raise exception 'data_invalida'; end if;
  if length(trim(coalesce(p_address,''))) < 3 then raise exception 'endereco_invalido'; end if;
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'pedido_vazio';
  end if;

  insert into customers (name, whatsapp)
  values (left(trim(p_name),120), regexp_replace(p_whatsapp, '\D', '', 'g')) returning id into v_cust;

  v_token := replace(gen_random_uuid()::text,'-','') || replace(gen_random_uuid()::text,'-','');

  if p_zone is not null then
    select fee into v_fee from delivery_zones where id = p_zone and active;
    if not found then raise exception 'bairro_invalido'; end if;
  end if;

  insert into bookings (token, customer_id, event_date, event_time, address, zone_id, guests, notes, delivery_fee)
  values (v_token, v_cust, p_date, p_time, left(trim(p_address),300), p_zone, p_guests,
          left(coalesce(p_notes,''),1000), coalesce(v_fee,0))
  returning id into v_book;

  for el in select * from jsonb_array_elements(p_items) loop
    v_qty := (el->>'qty')::int;
    if v_qty is null or v_qty < 1 or v_qty > 50 then raise exception 'quantidade_invalida'; end if;

    if not el ? 'item_id' then
      select * into v_pkg from packages where id = (el->>'package_id')::uuid and active;
      if not found then raise exception 'pacote_invalido'; end if;
      insert into booking_items (booking_id, package_id, name, qty, unit_price)
      values (v_book, v_pkg.id, v_pkg.name, v_qty, v_pkg.price);
      v_items_total := v_items_total + v_pkg.price * v_qty;
      continue;
    end if;

    select * into v_item from items where id = (el->>'item_id')::uuid and active;
    if not found then raise exception 'item_invalido'; end if;
    if v_qty < v_item.min_qty then raise exception 'quantidade_minima'; end if;
    v_price := v_item.price;
    v_det := '{}';

    if v_item.price_mode = 'pessoas' then
      if v_qty <> 1 then raise exception 'quantidade_invalida'; end if;
      if jsonb_typeof(el->'people') is distinct from 'number' then raise exception 'pessoas_invalidas'; end if;
      v_people := (el->>'people')::numeric;
      if v_people <> trunc(v_people) or v_people < coalesce(v_item.min_people, 1) then raise exception 'pessoas_invalidas'; end if;
      select (f->>'price')::numeric into v_price from jsonb_array_elements(v_item.price_table) f
        where (f->>'people')::numeric >= v_people order by (f->>'people')::numeric limit 1;
      if v_price is null then raise exception 'pessoas_invalidas'; end if;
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
      -- repetida ou inexistente: o total marcado não bate com o que foi reconhecido
      if v_n <> (select count(*) from jsonb_array_elements_text(g->'options') o(v) where v_chosen ? o.v)
         or v_n < (g->>'min')::int
         or v_n > least((g->>'max')::int * case when (g->>'per_unit')::boolean then v_qty else 1 end,
                        jsonb_array_length(g->'options')) then
        raise exception 'escolha_invalida';
      end if;
      -- opções que somam valor: o valor vem do cadastro, nunca do navegador
      v_price := v_price + coalesce((select sum((g->'extras'->>o.v)::numeric)
        from jsonb_array_elements_text(g->'options') o(v) where v_chosen ? o.v), 0);
      if v_names is not null then v_det := array_append(v_det, (g->>'name') || ': ' || v_names); end if;
    end loop;

    insert into booking_items (booking_id, item_id, name, qty, unit_price, details)
    values (v_book, v_item.id, v_item.name, v_qty, v_price, array_to_string(v_det, ' · '));
    v_items_total := v_items_total + v_price * v_qty;
  end loop;

  perform assert_booking_available(v_book);

  select coalesce((select value::numeric from settings where key = 'deposit_percent'), 30) into v_pct;
  update bookings set items_total = v_items_total, total = v_items_total + coalesce(v_fee,0),
         deposit_amount = round((v_items_total + coalesce(v_fee,0)) * v_pct / 100, 2)
   where id = v_book;

  insert into booking_events (booking_id, to_status, note) values (v_book, 'pendente', 'Pré-reserva criada');
  return v_token;
end $$;

create or replace function get_booking_by_token(p_token text) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'status', b.status, 'event_date', b.event_date, 'event_time', b.event_time,
    'address', b.address, 'total', b.total, 'delivery_fee', b.delivery_fee,
    'deposit_amount', b.deposit_amount, 'deposit_paid', b.deposit_paid,
    'decline_reason', b.decline_reason, 'customer_name', c.name, 'txid', b.deposit_txid,
    'items', (select coalesce(jsonb_agg(jsonb_build_object('name', bi.name,'qty', bi.qty,'unit_price', bi.unit_price,'details', bi.details)), '[]'::jsonb)
                from booking_items bi where bi.booking_id = b.id),
    -- dados do Pix só aparecem depois que a proprietária aceitou
    'pix_key',  case when b.status in ('aguardando_sinal','confirmado') then (select value from settings where key = 'pix_key') end,
    'pix_name', case when b.status in ('aguardando_sinal','confirmado') then (select value from settings where key = 'pix_name') end,
    'pix_city', case when b.status in ('aguardando_sinal','confirmado') then (select value from settings where key = 'pix_city') end
  )
  from bookings b join customers c on c.id = b.customer_id
  where b.token = p_token
$$;
