# Mensagens do WhatsApp com resumo do pedido

Aprovado em 13/12/2026 ("Sim, fazer assim").

- Ao aceitar o pedido (em preparo), a mensagem traz número, itens, pagamento (com troco), entrega (taxa, endereço,
  previsão a partir do aceite), desconto e total. Retirada não mostra taxa nem endereço.
- As demais mensagens são curtas, com o número do pedido. Nenhuma leva link.
- O número é o mesmo do painel: 6 primeiros caracteres do código do pedido.
- As mensagens que o cliente manda à loja pelo site também perdem o link.
- A imagem de prévia do site (public/og.jpg) era de outro negócio; passa a ter só a marca TudoAi.

## Abordagens
Resumo montado na função de envio e inserido pela variável {resumo} do modelo (escolhida: a loja continua podendo
editar o texto em volta) × texto fixo na função (perde a edição pelo painel).
