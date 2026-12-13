-- Loja fechada não recebe pedido. Cada loja define opens_at e closes_at (HH:MM, horário de Brasília).
-- closes_at menor que opens_at = passa da meia-noite. Iguais, vazios ou inválidos = sempre aberta.
-- A mesma regra está em src/lib/horario.ts, que só antecipa o aviso na tela.

insert into settings (store_id, key, value, is_public)
select s.id, h.key, h.value, true from stores s, (values ('opens_at', '10:00'), ('closes_at', '23:00')) h(key, value)
on conflict (store_id, key) do nothing;

-- p_agora só existe para os testes.
create or replace function loja_aberta(p_store uuid, p_agora timestamp default null) returns boolean
language sql stable set search_path = public as $$
  select case
    when a is null or f is null or a !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$' or f !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$' then true
    when a = f then true
    when a < f then t >= a::time and t < f::time
    else t >= a::time or t < f::time
  end
  from (select
    (select value from settings where store_id = p_store and key = 'opens_at') as a,
    (select value from settings where store_id = p_store and key = 'closes_at') as f,
    coalesce(p_agora, now() at time zone 'America/Sao_Paulo')::time as t) h
$$;

-- No próprio banco, para valer com qualquer versão do site. O erro desfaz o pedido inteiro.
create or replace function exigir_loja_aberta() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if not loja_aberta(new.store_id) then raise exception 'loja_fechada'; end if;
  return new;
end $$;

drop trigger if exists bookings_loja_aberta on bookings;
create trigger bookings_loja_aberta before insert on bookings for each row execute function exigir_loja_aberta();

revoke execute on function loja_aberta(uuid, timestamp), exigir_loja_aberta() from public, anon, authenticated;
