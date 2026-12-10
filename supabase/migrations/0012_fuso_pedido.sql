-- O banco roda em UTC: depois das 21h "hoje" já era amanhã e o pedido para o dia seguinte era recusado.
alter function create_booking set timezone = 'America/Sao_Paulo';
