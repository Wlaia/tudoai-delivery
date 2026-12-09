-- No Supabase, anon/authenticated recebem EXECUTE em funções novas por padrão (não só via PUBLIC).
-- Funções internas não devem ser chamáveis pela API; as públicas continuam liberadas (0003).
revoke execute on function reserved_qty(uuid,date,uuid), item_available_qty(uuid,date,uuid),
  assert_booking_available(uuid), log_booking_status() from anon, authenticated;
