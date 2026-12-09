-- Pix: identificador de cobrança (para casar com um webhook no futuro) e dados do recebedor no pedido.
alter table bookings add column if not exists deposit_txid text generated always as (left(token, 25)) stored;
alter table bookings add column if not exists deposit_method text not null default 'pix_manual';

create or replace function get_booking_by_token(p_token text) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'status', b.status, 'event_date', b.event_date, 'event_time', b.event_time,
    'address', b.address, 'total', b.total, 'delivery_fee', b.delivery_fee,
    'deposit_amount', b.deposit_amount, 'deposit_paid', b.deposit_paid,
    'decline_reason', b.decline_reason, 'customer_name', c.name, 'txid', b.deposit_txid,
    'items', (select coalesce(jsonb_agg(jsonb_build_object('name', bi.name,'qty', bi.qty,'unit_price', bi.unit_price)), '[]'::jsonb)
                from booking_items bi where bi.booking_id = b.id),
    -- dados do Pix só aparecem depois que a proprietária aceitou
    'pix_key',  case when b.status in ('aguardando_sinal','confirmado') then (select value from settings where key = 'pix_key') end,
    'pix_name', case when b.status in ('aguardando_sinal','confirmado') then (select value from settings where key = 'pix_name') end,
    'pix_city', case when b.status in ('aguardando_sinal','confirmado') then (select value from settings where key = 'pix_city') end
  )
  from bookings b join customers c on c.id = b.customer_id
  where b.token = p_token
$$;
