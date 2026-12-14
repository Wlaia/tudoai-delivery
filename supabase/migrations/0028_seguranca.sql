-- Isolamento entre lojas, limite de pedidos e campos da loja que só a plataforma muda.
-- Rode antes de publicar o site. Não apaga dados, o site antigo continua funcionando e pode rodar mais de uma vez.

-- ---------- Estoque e bloqueio de data valem só dentro da loja do produto ----------
create or replace function reserved_qty(p_item uuid, p_day date, p_exclude uuid default null)
returns int language sql stable security definer set search_path = public as $$
  select coalesce(sum(q), 0)::int from (
    select bi.qty as q
      from booking_items bi join bookings b on b.id = bi.booking_id
      join items i on i.id = bi.item_id and i.store_id = b.store_id
     where bi.item_id = p_item and b.event_date = p_day
       and b.status in ('aguardando_sinal','confirmado')
       and b.id is distinct from p_exclude
    union all
    select bi.qty * pi.qty
      from booking_items bi
      join package_items pi on pi.package_id = bi.package_id
      join bookings b on b.id = bi.booking_id
      join items i on i.id = pi.item_id and i.store_id = b.store_id
     where pi.item_id = p_item and b.event_date = p_day
       and b.status in ('aguardando_sinal','confirmado')
       and b.id is distinct from p_exclude
  ) s
$$;

create or replace function item_available_qty(p_item uuid, p_day date, p_exclude uuid default null)
returns int language sql stable security definer set search_path = public as $$
  select case
    when exists (select 1 from blocked_dates d join items i on i.id = p_item and i.store_id = d.store_id
                  where d.day = p_day and (d.item_id is null or d.item_id = p_item)) then 0
    else greatest(0, (select stock from items where id = p_item)
                     - reserved_qty(p_item, p_day, p_exclude))
  end
$$;

create index if not exists booking_items_booking_idx on booking_items (booking_id);
create index if not exists booking_items_item_idx on booking_items (item_id);
create index if not exists bookings_store_created_idx on bookings (store_id, created_at);

-- ---------- Nada aponta para registro de outra loja ----------
-- Só barra quando o registro apontado existe e é de outra loja; o resto fica com as chaves estrangeiras.
create or replace function exigir_mesma_loja() returns trigger
language plpgsql security definer set search_path = public as $$
declare n jsonb := to_jsonb(new); v_loja uuid; r record; v_outra boolean;
begin
  v_loja := case tg_table_name
    when 'package_items' then (select store_id from packages where id = (n->>'package_id')::uuid)
    when 'booking_items' then (select store_id from bookings where id = (n->>'booking_id')::uuid)
    else (n->>'store_id')::uuid end;
  for r in select * from (values
      ('item_id', 'items'), ('package_id', 'packages'), ('category_id', 'categories'), ('zone_id', 'delivery_zones'),
      ('default_zone_id', 'delivery_zones'), ('customer_id', 'customers'), ('sector_id', 'print_sectors')) t(coluna, tabela)
  loop
    continue when n->>r.coluna is null or (tg_table_name = 'package_items' and r.coluna = 'package_id');
    execute format('select exists (select 1 from %I where id = $1 and store_id <> $2)', r.tabela)
      into v_outra using (n->>r.coluna)::uuid, v_loja;
    if v_outra then raise exception 'outra_loja'; end if;
  end loop;
  return new;
end $$;

do $$
declare r record;
begin
  for r in select * from (values
      ('blocked_dates', 'store_id, item_id'), ('package_items', 'package_id, item_id'),
      ('booking_items', 'booking_id, item_id, package_id'), ('items', 'store_id, category_id, sector_id'),
      ('packages', 'store_id, sector_id'), ('bookings', 'store_id, zone_id, customer_id'),
      ('customers', 'store_id, default_zone_id')) t(tabela, colunas)
  loop
    execute format('drop trigger if exists %I on %I', r.tabela || '_mesma_loja', r.tabela);
    execute format('create trigger %I before insert or update of %s on %I for each row execute function exigir_mesma_loja()',
      r.tabela || '_mesma_loja', r.colunas, r.tabela);
  end loop;
end $$;

-- ---------- Endereço, domínio e ativação da loja só pelo SQL Editor ----------
-- security invoker de propósito: current_user precisa ser o papel da API.
create or replace function proteger_loja() returns trigger
language plpgsql set search_path = public as $$
begin
  if current_user in ('anon', 'authenticated')
     and (new.slug, new.custom_domain, new.active) is distinct from (old.slug, old.custom_domain, old.active) then
    raise exception 'campo_restrito';
  end if;
  return new;
end $$;

drop trigger if exists stores_campos_restritos on stores;
create trigger stores_campos_restritos before update on stores for each row execute function proteger_loja();

-- ---------- Limite de pedidos do público ----------
-- A loja logada não entra no limite. Erros: pedido_grande e muitos_pedidos.
create or replace function exigir_limite_de_pedidos(p_store uuid, p_whats text, p_items jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare v_loja uuid := coalesce(p_store, (select id from stores where slug = 'tudoai'));
begin
  if is_store_admin(v_loja) then return; end if;
  if jsonb_typeof(p_items) = 'array' and jsonb_array_length(p_items) > 60 then raise exception 'pedido_grande'; end if;
  -- pedidos simultâneos do mesmo número esperam a vez, para a contagem valer
  perform pg_advisory_xact_lock(hashtextextended('pedido:' || v_loja::text || ':' || p_whats, 0));
  if (select count(*) filter (where b.created_at > now() - interval '10 minutes') >= 8 or count(*) >= 20
        from bookings b join customers c on c.id = b.customer_id
       where b.store_id = v_loja and b.created_at > now() - interval '24 hours' and c.whatsapp = p_whats) then
    raise exception 'muitos_pedidos';
  end if;
  -- teto da loja: segura quem troca de número a cada pedido
  if (select count(*) from bookings where store_id = v_loja and created_at > now() - interval '10 minutes') >= 100 then
    raise exception 'muitos_pedidos';
  end if;
end $$;

-- Igual ao da 0024, com a conferência do limite no começo.
create or replace function create_booking(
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
  perform exigir_limite_de_pedidos(p_store, norm_whats(p_whatsapp), p_items);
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

revoke execute on function exigir_mesma_loja(), proteger_loja(), exigir_limite_de_pedidos(uuid, text, jsonb),
  reserved_qty(uuid, date, uuid), item_available_qty(uuid, date, uuid) from public, anon, authenticated;

-- ---------- Fotos: só imagem, até 8 MB ----------
do $$ begin
  if exists (select 1 from information_schema.columns
              where table_schema = 'storage' and table_name = 'buckets' and column_name = 'allowed_mime_types') then
    update storage.buckets set file_size_limit = 8388608,
      allowed_mime_types = array['image/jpeg','image/png','image/webp','image/gif','image/avif','image/heic','image/heif']
     where id = 'fotos';
  end if;
end $$;
