-- Funções de disponibilidade, reserva e histórico

create function is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from admins where user_id = auth.uid())
$$;

-- Quantidade já comprometida de um item numa data (avulso + dentro de pacotes).
-- Conta aguardando_sinal e confirmado; pendente ainda não segura estoque.
create function reserved_qty(p_item uuid, p_day date, p_exclude uuid default null)
returns int language sql stable security definer set search_path = public as $$
  select coalesce(sum(q), 0)::int from (
    select bi.qty as q
      from booking_items bi join bookings b on b.id = bi.booking_id
     where bi.item_id = p_item and b.event_date = p_day
       and b.status in ('aguardando_sinal','confirmado')
       and b.id is distinct from p_exclude
    union all
    select bi.qty * pi.qty
      from booking_items bi
      join package_items pi on pi.package_id = bi.package_id
      join bookings b on b.id = bi.booking_id
     where pi.item_id = p_item and b.event_date = p_day
       and b.status in ('aguardando_sinal','confirmado')
       and b.id is distinct from p_exclude
  ) s
$$;

create function item_available_qty(p_item uuid, p_day date, p_exclude uuid default null)
returns int language sql stable security definer set search_path = public as $$
  select case
    when exists (select 1 from blocked_dates d
                  where d.day = p_day and (d.item_id is null or d.item_id = p_item)) then 0
    else greatest(0, (select stock from items where id = p_item)
                     - reserved_qty(p_item, p_day, p_exclude))
  end
$$;

-- Público: disponibilidade de todos os itens ativos numa data
create function availability_for_date(p_day date)
returns table (item_id uuid, available int)
language sql stable security definer set search_path = public as $$
  select i.id, item_available_qty(i.id, p_day) from items i where i.active
$$;

-- Verifica (e trava) a disponibilidade de uma reserva; levanta erro se faltar estoque.
create function assert_booking_available(p_booking uuid) returns void
language plpgsql security definer set search_path = public as $$
declare r record; v_day date;
begin
  select event_date into v_day from bookings where id = p_booking;
  for r in
    select item_id, sum(need)::int as need from (
      select bi.item_id, bi.qty as need from booking_items bi
       where bi.booking_id = p_booking and bi.item_id is not null
      union all
      select pi.item_id, bi.qty * pi.qty from booking_items bi
        join package_items pi on pi.package_id = bi.package_id
       where bi.booking_id = p_booking
    ) n group by item_id order by item_id
  loop
    -- trava por item+data: pedidos simultâneos esperam um ao outro
    perform pg_advisory_xact_lock(hashtextextended(r.item_id::text || v_day::text, 0));
    if item_available_qty(r.item_id, v_day, p_booking) < r.need then
      raise exception 'indisponivel:%', (select name from items where id = r.item_id);
    end if;
  end loop;
end $$;

-- Público: cria a pré-reserva. p_items = [{"item_id":..,"qty":..}] e/ou [{"package_id":..,"qty":..}]
create function create_booking(
  p_name text, p_whatsapp text, p_date date, p_time time, p_address text,
  p_zone uuid, p_guests int, p_notes text, p_items jsonb, p_honeypot text default ''
) returns text
language plpgsql security definer set search_path = public as $$
declare
  v_cust uuid; v_book uuid; v_token text; el jsonb; v_qty int;
  v_items_total numeric(10,2) := 0; v_fee numeric(10,2) := 0; v_pct numeric := 30;
  v_row record;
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
    if el ? 'item_id' then
      select id, name, price into v_row from items where id = (el->>'item_id')::uuid and active;
      if not found then raise exception 'item_invalido'; end if;
      insert into booking_items (booking_id, item_id, name, qty, unit_price)
      values (v_book, v_row.id, v_row.name, v_qty, v_row.price);
    else
      select id, name, price into v_row from packages where id = (el->>'package_id')::uuid and active;
      if not found then raise exception 'pacote_invalido'; end if;
      insert into booking_items (booking_id, package_id, name, qty, unit_price)
      values (v_book, v_row.id, v_row.name, v_qty, v_row.price);
    end if;
    v_items_total := v_items_total + v_row.price * v_qty;
  end loop;

  perform assert_booking_available(v_book);

  select coalesce((select value::numeric from settings where key = 'deposit_percent'), 30) into v_pct;
  update bookings set items_total = v_items_total, total = v_items_total + coalesce(v_fee,0),
         deposit_amount = round((v_items_total + coalesce(v_fee,0)) * v_pct / 100, 2)
   where id = v_book;

  insert into booking_events (booking_id, to_status, note) values (v_book, 'pendente', 'Pré-reserva criada');
  return v_token;
end $$;

-- Público: um pedido pelo token (e só ele)
create function get_booking_by_token(p_token text) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'status', b.status, 'event_date', b.event_date, 'event_time', b.event_time,
    'address', b.address, 'total', b.total, 'delivery_fee', b.delivery_fee,
    'deposit_amount', b.deposit_amount, 'deposit_paid', b.deposit_paid,
    'decline_reason', b.decline_reason, 'customer_name', c.name,
    'items', (select coalesce(jsonb_agg(jsonb_build_object('name', bi.name,'qty', bi.qty,'unit_price', bi.unit_price)), '[]'::jsonb)
                from booking_items bi where bi.booking_id = b.id),
    -- chave Pix só aparece depois que a proprietária aceitou
    'pix_key', case when b.status in ('aguardando_sinal','confirmado')
                    then (select value from settings where key = 'pix_key') end
  )
  from bookings b join customers c on c.id = b.customer_id
  where b.token = p_token
$$;

-- Histórico automático + revalidação ao aceitar
create function log_booking_status() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.status is distinct from old.status then
    if new.status = 'aguardando_sinal' and old.status = 'pendente' then
      perform assert_booking_available(new.id);  -- evita aceitar dois pendentes conflitantes
    end if;
    insert into booking_events (booking_id, from_status, to_status, note)
    values (new.id, old.status, new.status, coalesce(new.decline_reason, ''));
  end if;
  return new;
end $$;

create trigger bookings_status_log before update on bookings
for each row execute function log_booking_status();
