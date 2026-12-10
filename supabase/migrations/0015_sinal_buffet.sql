-- Buffet: sinal de R$ 500 (configurável) + percentual dos outros itens; a regra de valor total na véspera continua valendo (gatilho).
insert into settings (key, value, is_public) values ('deposit_buffet', '500', true) on conflict (key) do nothing;

create or replace function create_booking(
  p_name text, p_whatsapp text, p_date date, p_time time, p_address text,
  p_zone uuid, p_guests int, p_notes text, p_items jsonb, p_honeypot text default ''
) returns text
language plpgsql security definer set timezone = 'America/Sao_Paulo'
set search_path = public as $$
declare
  v_cust uuid; v_book uuid; v_token text; el jsonb; v_qty int;
  v_items_total numeric(10,2) := 0; v_fee numeric(10,2) := 0; v_pct numeric := 30; v_fixo numeric := 0; v_buffet numeric := 0;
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

    if v_item.price_mode in ('pessoas', 'por_pessoa') then
      if v_qty <> 1 then raise exception 'quantidade_invalida'; end if;
      if jsonb_typeof(el->'people') is distinct from 'number' then raise exception 'pessoas_invalidas'; end if;
      v_people := (el->>'people')::numeric;
      if v_people <> trunc(v_people) or v_people < coalesce(v_item.min_people, 1) then raise exception 'pessoas_invalidas'; end if;
      select (f->>'price')::numeric into v_price from jsonb_array_elements(v_item.price_table) f
        where (f->>'people')::numeric >= v_people order by (f->>'people')::numeric limit 1;
      if v_price is null then raise exception 'pessoas_invalidas'; end if;
      -- por pessoa: a linha guarda o valor de cada uma e o máximo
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
      -- repetida ou inexistente: o total marcado não bate com o que foi reconhecido
      if v_n <> (select count(*) from jsonb_array_elements_text(g->'options') o(v) where v_chosen ? o.v)
         or v_n < (g->>'min')::int
         or v_n > least(coalesce((g->'max_by_size'->>coalesce(el->>'size', ''))::int, (g->>'max')::int) * case when (g->>'per_unit')::boolean then v_qty else 1 end,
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
  -- pedido com buffet: fixo pelo buffet (avulso ou em pacote) + percentual dos outros itens
  select coalesce((select value::numeric from settings where key = 'deposit_buffet'), 500) into v_fixo;
  select coalesce(sum(bi.unit_price * bi.qty), 0) into v_buffet
    from booking_items bi
   where bi.booking_id = v_book and exists (
     select 1 from items i join categories c on c.id = i.category_id
      where c.slug = 'buffet'
        and (i.id = bi.item_id or i.id in (select pi.item_id from package_items pi where pi.package_id = bi.package_id)));
  update bookings set items_total = v_items_total, total = v_items_total + coalesce(v_fee,0),
         deposit_amount = case when v_fixo > 0 and v_buffet > 0
                               then least(v_fixo, v_buffet) + round((v_items_total - v_buffet) * v_pct / 100, 2)
                               else round((v_items_total + coalesce(v_fee,0)) * v_pct / 100, 2) end
   where id = v_book;

  insert into booking_events (booking_id, to_status, note) values (v_book, 'pendente', 'Pré-reserva criada');
  return v_token;
end $$;
