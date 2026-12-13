-- Motoboy: cadastro por loja e taxa somada quando a loja escolhe quem levou o pedido.
-- Rode antes de publicar o site. Fica desligado até a loja ligar em Configurações (motoboy_ativo).

create table if not exists couriers (
  id         uuid primary key default gen_random_uuid(),
  store_id   uuid not null references stores(id) on delete cascade,
  name       text not null check (length(trim(name)) >= 2),
  whatsapp   text not null default '',
  pix_key    text not null default '',
  active     boolean not null default true,
  created_at timestamptz not null default now()
);
create index if not exists couriers_store_idx on couriers (store_id);
alter table couriers enable row level security;
drop policy if exists "admin total" on couriers;
create policy "admin total" on couriers for all using (is_store_admin(store_id)) with check (is_store_admin(store_id));
grant select, insert, update, delete on couriers to authenticated;
revoke all on couriers from anon;

-- Sem "on delete": motoboy com entrega não é apagado, só desativado.
alter table bookings
  add column if not exists courier_id uuid references couriers(id),
  add column if not exists courier_fee numeric(10,2),
  add column if not exists courier_paid_at timestamptz;
create index if not exists bookings_courier_idx on bookings (courier_id) where courier_id is not null;

-- As regras ficam no banco, para não depender da tela.
create or replace function regras_do_motoboy() returns trigger
language plpgsql set search_path = public as $$
declare v_antes uuid;
begin
  if tg_op = 'UPDATE' then
    v_antes := old.courier_id;
    if old.courier_paid_at is not null and new.courier_id is distinct from old.courier_id then
      raise exception 'motoboy_pago';
    end if;
  end if;

  if new.courier_id is null then
    new.courier_fee := null;
    new.courier_paid_at := null;
  elsif new.courier_id is distinct from v_antes then
    if new.zone_id is null then raise exception 'motoboy_sem_entrega'; end if;
    perform 1 from couriers where id = new.courier_id and store_id = new.store_id and active;
    if not found then raise exception 'motoboy_invalido'; end if;
    -- a taxa do bairro agora, mesmo que o cliente tenha ganhado entrega grátis
    select fee into new.courier_fee from delivery_zones where id = new.zone_id;
  else
    new.courier_fee := old.courier_fee; -- o valor não se edita
  end if;
  return new;
end $$;

drop trigger if exists bookings_motoboy on bookings;
create trigger bookings_motoboy before insert or update on bookings for each row execute function regras_do_motoboy();

revoke execute on function regras_do_motoboy() from public, anon, authenticated;
