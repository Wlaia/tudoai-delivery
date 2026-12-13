# Notificações automáticas no WhatsApp: desenho

## Objetivo
A loja conecta o próprio número e o sistema avisa o cliente (e o motoboy) a cada etapa do pedido, sem abrir o WhatsApp à mão.

## Decisões (propostas, para o dono confirmar)
1. **Canal:** Evolution API, a mesma do VPS usada no SnapAgenda (não oficial). Risco: o WhatsApp pode banir o número da loja. A API oficial fica para depois.
2. **Número:** um por loja, conectado por QR Code no painel. Instância `tudoai-<store_id>`.
3. **Quem recebe:** o cliente do pedido e o motoboy escolhido. A loja continua com o aviso por push.
4. **Desligado por padrão.** A loja liga em Configurações e pode desligar cada mensagem.
5. Os botões manuais de WhatsApp continuam (são o plano B quando o número cai).

## Mensagens
| Tipo (`kind`) | Quando | Para |
|---|---|---|
| `pedido_recebido` | pedido criado | cliente |
| `em_preparo` | status → `aguardando_sinal` | cliente |
| `saiu_entrega` | status → `confirmado` (retirada usa o texto "pronto para retirada") | cliente |
| `entregue` | status → `realizado` | cliente |
| `recusado` | status → `recusado` | cliente |
| `cancelado` | status → `cancelado` | cliente |
| `motoboy` | `courier_id` definido ou trocado | motoboy |

## Regras
- Uma mensagem por (pedido, tipo, telefone): voltar e avançar o status não repete.
- Falha no WhatsApp nunca impede o pedido nem a mudança de status.
- Até 5 tentativas; mensagem com mais de 2 horas sem sair vira `ignorada` (não avisar "saiu para entrega" no dia seguinte).
- Antiabuso (qualquer um cria pedido com o telefone de outra pessoa): no máximo 1 `pedido_recebido` por telefone e loja a cada 10 minutos, e 200 mensagens por loja por dia.
- Entre um envio e outro há um intervalo (campo `delay` da Evolution).

## Fora do escopo
Responder mensagens (webhook), lembretes em massa, divulgação, aviso à própria loja por WhatsApp, API oficial.
