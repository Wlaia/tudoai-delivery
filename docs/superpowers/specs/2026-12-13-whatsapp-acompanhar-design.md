# Cliente inicia a conversa no WhatsApp

Aprovado em 13/12/2026: avisos só para quem tocar no botão.

- O botão do pedido vira "Acompanhar meu pedido no WhatsApp", abre o número conectado com
  "Quero acompanhar meu pedido nº ABC123".
- O sistema recebe a mensagem (webhook da Evolution → função `whatsapp-receber`) e responde com a situação e o resumo.
  Só responde ao telefone do pedido (8 últimos dígitos), pedidos dos últimos 2 dias, no máximo 1 resposta por minuto.
- Só quem escreveu recebe os avisos seguintes, no número de onde escreveu. "Pedido recebido" automático deixa de existir.
- Como o resumo vai na resposta, o aviso de "em preparo" fica curto, com a previsão.
- O aviso ao motoboy não muda.

## Abordagens
Resposta automática por webhook (escolhida) × só trocar o texto do botão (o "recebido" sairia antes de o cliente escrever).

## Plano
1. Migration 0027 (testes em tests/db/whatsapp.test.ts). 2. Textos e funções enviar/receber/conexao (tests/unit).
3. Botão e telas. 4. Publicar: migration, arquivos das funções, site; abrir uma vez a tela do WhatsApp para registrar o webhook.
