-- PIN novo com 6 números (sem os óbvios) e chave de sessão no lugar do PIN guardado no aparelho.
-- Rode ANTES de publicar o site novo: o site antigo continua funcionando com esta migration.
-- Quem já tem PIN de 4 ou 5 números continua entrando com ele.

-- null = PIN aceito. A mesma regra está em src/lib/pin.ts, que só antecipa o aviso.
create or replace function problema_pin(p_pin text, p_whats text) returns text language sql immutable as $$
  select case
    when coalesce(p_pin,'') !~ '^[0-9]{6}$' then 'pin_invalido'
    when p_pin ~ '^([0-9])\1{5}$' or p_pin ~ '^([0-9]{2})\1\1$' or p_pin ~ '^([0-9]{3})\1$'
      or position(p_pin in '01234567890') > 0 or position(p_pin in '09876543210') > 0
      or p_pin = right(coalesce(p_whats,''), 6) then 'pin_fraco'
  end
$$;

-- Só o resumo (hash) da chave fica no banco.
create table if not exists customer_sessions (
  token_hash  text primary key,
  customer_id uuid not null references customers(id) on delete cascade,
  expires_at  timestamptz not null default now() + interval '90 days'
);
create index if not exists customer_sessions_customer_idx on customer_sessions (customer_id);
alter table customer_sessions enable row level security; -- sem policy: só as funções usam
revoke all on customer_sessions from anon, authenticated;

create or replace function nova_sessao(p_customer uuid) returns text
language plpgsql set search_path = public, extensions as $$
declare v_token text := encode(gen_random_bytes(32), 'hex');
begin
  delete from customer_sessions where customer_id = p_customer and expires_at < now();
  insert into customer_sessions (token_hash, customer_id) values (encode(digest(v_token, 'sha256'), 'hex'), p_customer);
  return v_token;
end $$;

-- Conta dona da chave nesta loja (null se não vale). Cada uso renova os 90 dias.
create or replace function conta_da_sessao(p_store uuid, p_session text) returns uuid
language sql set search_path = public, extensions as $$
  update customer_sessions s set expires_at = now() + interval '90 days'
  from customers c, stores l
  where s.token_hash = encode(digest(coalesce(p_session,''), 'sha256'), 'hex') and s.expires_at > now()
    and c.id = s.customer_id and c.store_id = p_store and l.id = p_store and l.active
  returning c.id
$$;

-- Dados salvos e últimos 20 pedidos de uma conta
create or replace function dados_cliente(p_customer uuid) returns jsonb
language sql stable set search_path = public as $$
  select jsonb_build_object(
    'customer', jsonb_build_object('id', c.id, 'name', c.name, 'whatsapp', c.whatsapp, 'zone_id', c.default_zone_id,
      'address', c.default_address, 'numero', c.default_numero, 'ref', c.default_ref),
    'orders', (select coalesce(jsonb_agg(o order by o.created_at desc), '[]'::jsonb) from (
      select b.token, b.status, b.event_date, b.event_time, b.address, b.total, b.delivery_fee,
             b.payment_method, b.change_for, b.created_at,
             (select coalesce(jsonb_agg(jsonb_build_object('name', bi.name, 'qty', bi.qty, 'unit_price', bi.unit_price, 'details', bi.details)), '[]'::jsonb)
              from booking_items bi where bi.booking_id = b.id) as items
      from bookings b where b.store_id = c.store_id and b.customer_id = c.id
      order by b.created_at desc limit 20) o))
  from customers c where c.id = p_customer
$$;

create or replace function register_customer(
  p_store uuid, p_name text, p_whatsapp text, p_pin text, p_zone uuid default null,
  p_address text default '', p_numero text default '', p_ref text default ''
) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare
  v_store uuid;
  v_whats text := norm_whats(p_whatsapp);
  v_cust uuid;
begin
  select id into v_store from stores where id = coalesce(p_store, (select id from stores where slug = 'tudoai')) and active;
  if not found then raise exception 'loja_invalida'; end if;
  if length(trim(coalesce(p_name,''))) < 2 then raise exception 'nome_invalido'; end if;
  if v_whats !~ '^[1-9][0-9]9?[0-9]{8}$' then raise exception 'whatsapp_invalido'; end if;
  if problema_pin(p_pin, v_whats) is not null then raise exception '%', problema_pin(p_pin, v_whats); end if;
  if exists (select 1 from customers where store_id = v_store and whatsapp = v_whats and pin_hash is not null) then
    raise exception 'cliente_ja_cadastrado';
  end if;

  insert into customers (store_id, name, whatsapp, pin_hash, default_zone_id, default_address, default_numero, default_ref)
  values (v_store, left(trim(p_name),120), v_whats, crypt(p_pin, gen_salt('bf')), p_zone,
          left(trim(coalesce(p_address,'')),200), left(trim(coalesce(p_numero,'')),30), left(trim(coalesce(p_ref,'')),120))
  returning id into v_cust;

  return (dados_cliente(v_cust)->'customer') || jsonb_build_object('session', nova_sessao(v_cust));
end $$;

create or replace function login_customer(p_store uuid, p_whatsapp text, p_pin text) returns jsonb
language plpgsql volatile security definer set search_path = public, extensions as $$
declare
  v_store uuid;
  v_situacao text; v_conta uuid;
begin
  select id into v_store from stores where id = coalesce(p_store, (select id from stores where slug = 'tudoai')) and active;
  if not found then raise exception 'loja_invalida'; end if;

  select situacao, conta into v_situacao, v_conta from verificar_pin(v_store, norm_whats(p_whatsapp), p_pin);
  if v_situacao = 'bloqueado' then return jsonb_build_object('error', 'pin_bloqueado'); end if;
  if v_situacao <> 'ok' then return jsonb_build_object('error', 'credenciais_invalidas'); end if;
  return dados_cliente(v_conta) || jsonb_build_object('session', nova_sessao(v_conta));
end $$;

create or replace function customer_history(p_store uuid, p_session text) returns jsonb
language plpgsql volatile security definer set search_path = public, extensions as $$
declare v_conta uuid := conta_da_sessao(p_store, p_session);
begin
  if v_conta is null then return jsonb_build_object('error', 'sessao_invalida'); end if;
  return dados_cliente(v_conta);
end $$;

create or replace function logout_customer(p_session text) returns void
language sql volatile security definer set search_path = public, extensions as $$
  delete from customer_sessions where token_hash = encode(digest(coalesce(p_session,''), 'sha256'), 'hex')
$$;

-- O create_booking da 0020 vira função interna; o novo aceita a chave de sessão e a usa depois do pedido criado.
alter function create_booking(text,text,date,time,text,uuid,int,text,jsonb,text,uuid,text,numeric,text,boolean,text,text,text)
  rename to criar_pedido_base;

create function create_booking(
  p_name text, p_whatsapp text, p_date date, p_time time, p_address text,
  p_zone uuid, p_guests int, p_notes text, p_items jsonb, p_honeypot text default '',
  p_store uuid default null, p_payment_method text default 'pix_maquininha',
  p_change_for numeric default null, p_pin text default null,
  p_save_pin boolean default false, p_raw_address text default '',
  p_raw_numero text default '', p_raw_ref text default '', p_session text default ''
) returns text
language plpgsql security definer set search_path = public, extensions as $$
declare
  v_token text; v_book bookings%rowtype; v_conta uuid;
  v_com_sessao boolean := coalesce(p_session,'') <> '';
begin
  v_token := criar_pedido_base(p_name, p_whatsapp, p_date, p_time, p_address, p_zone, p_guests, p_notes, p_items,
    p_honeypot, p_store, p_payment_method, p_change_for,
    case when v_com_sessao then '' else p_pin end,
    p_save_pin and problema_pin(p_pin, norm_whats(p_whatsapp)) is null, -- PIN fraco: o pedido sai, sem criar cadastro
    p_raw_address, p_raw_numero, p_raw_ref);

  if v_com_sessao then
    select * into v_book from bookings where token = v_token;
    v_conta := conta_da_sessao(v_book.store_id, p_session);
    if v_conta is not null then
      update bookings set customer_id = v_conta where id = v_book.id;
      delete from customers where id = v_book.customer_id;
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

revoke execute on function problema_pin(text,text), nova_sessao(uuid), conta_da_sessao(uuid,text), dados_cliente(uuid),
  criar_pedido_base(text,text,date,time,text,uuid,int,text,jsonb,text,uuid,text,numeric,text,boolean,text,text,text)
  from public, anon, authenticated;
grant execute on function customer_history(uuid,text), logout_customer(text),
  create_booking(text,text,date,time,text,uuid,int,text,jsonb,text,uuid,text,numeric,text,boolean,text,text,text,text)
  to anon, authenticated;
