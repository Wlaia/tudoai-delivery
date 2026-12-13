# Motoboy: cadastro e taxas a pagar

Primeira de três partes (depois: descontos, depois cashback). Cada uma tem seu próprio liga/desliga por loja.

## Para que serve
A loja cadastra os motoboys, marca quem levou cada entrega e sabe quanto deve a cada um.

## Como funciona
1. **Ligar:** em Mais → Configurações, "Usar motoboys". Começa desligado. Desligado, o painel fica como hoje.
2. **Cadastrar:** tela Mais → Motoboys, com nome, WhatsApp, chave Pix (opcional) e ativo/inativo. Motoboy com entregas não é apagado, só desativado.
3. **Sair para entrega:** ao tocar no botão, a loja escolhe o motoboy. A taxa soma na hora. Há a opção "Sem motoboy" para quando a própria loja entrega.
4. **Trocar:** no detalhe do pedido dá para trocar o motoboy enquanto a taxa não foi paga.
5. **Fechar a conta:** a tela Motoboys mostra, para cada um, quantas entregas e quanto está a pagar, com a lista. "Marcar como pago" baixa tudo o que está em aberto. Há o histórico do que foi pago no mês.

## Regras
- A taxa do motoboy é a **taxa do bairro** no momento em que ele pega a entrega, mesmo quando o cliente ganhou entrega grátis.
- Mudar a taxa de um bairro depois não muda o que já foi somado.
- Pedido de retirada no local não pede motoboy.
- Pedido cancelado ou recusado não entra na conta do motoboy.
- Motoboy de uma loja não aparece nem pode ser usado em outra.
- O cliente não vê nada disso.

## Fora desta parte
- Tela ou login próprio do motoboy.
- Valor fixo ou percentual diferente por motoboy, diária e gorjeta.
- Pagamento automático por Pix.

## Caminhos considerados
| Caminho | Troca |
|---|---|
| **Guardar motoboy, taxa e data de pagamento no próprio pedido** (escolhido) | Simples, e o total é sempre a soma dos pedidos |
| Um extrato separado, com lançamentos de crédito e pagamento | Permite adiantamento e ajuste manual, mas é mais uma coisa para manter batendo com os pedidos |

## Como será feito
- Tabela `couriers` por loja, visível só para os membros da loja.
- Em `bookings`: `courier_id`, `courier_fee`, `courier_paid_at`.
- O banco preenche `courier_fee` com a taxa do bairro e recusa motoboy de outra loja, para não depender da tela.
- Configuração `motoboy_ativo` por loja.
- Testes de banco para as regras acima e de tela para o liga/desliga.
