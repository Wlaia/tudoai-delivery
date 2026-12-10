-- Festa para hoje ou amanhã: não há sinal e saldo, o pagamento é do valor total.
create or replace function pedido_urgente(d date) returns boolean language sql stable set search_path = public as $$
  select d <= (now() at time zone 'America/Sao_Paulo')::date + 1
$$;

create or replace function cobrar_total_se_urgente() returns trigger language plpgsql set search_path = public as $$
begin
  if new.status in ('pendente', 'aguardando_sinal') and not new.deposit_paid and pedido_urgente(new.event_date) then
    new.deposit_amount := new.total;
  end if;
  return new;
end $$;

drop trigger if exists bookings_valor_total on bookings;
create trigger bookings_valor_total before insert or update on bookings
  for each row execute function cobrar_total_se_urgente();

-- pedidos antigos que chegam à véspera sem pagar (o update dispara o gatilho acima)
create or replace function aplicar_valor_total() returns void language sql security definer set search_path = public as $$
  update bookings set deposit_amount = total
  where status in ('pendente', 'aguardando_sinal') and not deposit_paid and deposit_amount < total and pedido_urgente(event_date)
$$;

create or replace function notificacoes_do_dia(p_hoje date)
returns table (booking_id uuid, kind text, title text, body text, url text)
language sql stable set search_path = public as $$
  with b as (
    select bk.*, split_part(c.name, ' ', 1) as nome,
      (bk.created_at at time zone 'America/Sao_Paulo')::date as criado,
      (select (max(e.created_at) at time zone 'America/Sao_Paulo')::date from booking_events e
        where e.booking_id = bk.id and e.to_status = 'aguardando_sinal') as aceito,
      bk.total - case when bk.deposit_paid then bk.deposit_amount else 0 end as falta
    from bookings bk join customers c on c.id = bk.customer_id
  ), a as (
    select id, 'sem_resposta' as kind, 'Pedido sem resposta' as title,
      nome || ' ainda espera resposta (festa em ' || to_char(event_date, 'DD/MM') || ')' as body from b
      where status = 'pendente' and criado <= p_hoje - notif_num('sem_resposta_dias', 1) and event_date >= p_hoje
    union all
    select id, 'sinal', 'Cobrar o sinal', nome || ' ainda não pagou o sinal (festa em ' || to_char(event_date, 'DD/MM') || ')' from b
      where status = 'aguardando_sinal' and not deposit_paid and deposit_amount < total and aceito <= p_hoje - notif_num('sinal_dias', 2) and event_date >= p_hoje
    union all
    select id, 'saldo', 'Cobrar o saldo', 'Falta R$ ' || translate(to_char(falta, 'FM999,990.00'), ',.', '.,') || ' de ' || nome || ' (festa em ' || to_char(event_date, 'DD/MM') || ')' from b
      where status = 'confirmado' and not balance_paid and falta > 0 and event_date - p_hoje between 0 and notif_num('saldo_dias', 1)
    union all
    select id, 'saldo', 'Cobrar o valor total', nome || ' precisa pagar tudo (festa em ' || to_char(event_date, 'DD/MM') || ')' from b
      where status = 'aguardando_sinal' and not deposit_paid and total > 0 and deposit_amount >= total and event_date - p_hoje between 0 and 1
    union all
    select id, 'vespera', 'Festa amanhã', nome || ' às ' || to_char(event_time, 'HH24:MI') || ' · ' || address from b
      where status = 'confirmado' and event_date = p_hoje + 1
    union all
    select id, 'pos', 'Agradecer a festa', 'Agradeça ' || nome || ' e peça um depoimento' from b
      where status in ('confirmado', 'realizado')
        and event_date between p_hoje - notif_num('pos_dias', 1) - 3 and p_hoje - notif_num('pos_dias', 1)
  )
  select a.id, a.kind, a.title, a.body, '/admin/pedidos/' || a.id from a
  where notif_ligada(a.kind)
    and not exists (select 1 from notification_log l where l.booking_id = a.id and l.kind = a.kind)
$$;

revoke execute on function cobrar_total_se_urgente(), aplicar_valor_total() from public, anon, authenticated;

select aplicar_valor_total();

do $$ begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule('bmq-total', '1 * * * *', 'select public.aplicar_valor_total()');
  end if;
end $$;
