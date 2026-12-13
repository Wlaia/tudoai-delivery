# Descontos: cupom e promoção no item

Segunda de três partes (motoboy pronto; depois vem o cashback). Liga/desliga por loja: "Usar descontos", começa desligado.

## Para que serve
A loja atrai e traz de volta clientes com um código (cupom) e gira produtos baixando o preço no cardápio (promoção).

## Cupom
- **Loja:** tela Mais → Cupons. Código, desconto em % ou em R$, pedido mínimo, validade, limite total de usos, "1 vez por cliente" e ligado/desligado.
- **Cliente:** digita o código na sacola, toca em "Aplicar" e vê o desconto e o novo total antes de enviar.
- Um cupom por pedido.
- Pedido recusado ou cancelado devolve o uso.
- "1 vez por cliente" confere pelo WhatsApp do pedido. Como o número não é verificado, quem usar outro número consegue repetir.
- O pedido guarda o código e o valor descontado. Eles aparecem no painel, no cupom impresso e na tela de acompanhamento.

## Promoção no item
- **Loja:** no cadastro do item, "Preço promocional" (item de preço fixo) ou "% de desconto" (item por tamanho ou por pessoas), com data final opcional.
- **Cliente:** vê o preço antigo riscado e o novo.
- Passada a data final, o preço volta sozinho.
- Adicionais (borda, extras) e combos não entram na promoção.

## Como as contas se somam
1. Preço dos itens já com a promoção.
2. **Pedido mínimo e entrega grátis** usam esse valor, antes do cupom.
3. O cupom desconta sobre os itens, nunca sobre a taxa de entrega, e nunca passa do valor dos itens.
4. Total = itens − cupom + taxa. O sinal é calculado sobre esse total.

Cupom e promoção valem juntos. O motoboy continua recebendo a taxa do bairro inteira.

## Fora desta parte
- Desconto automático por valor, leve 3 pague 2 e cupom de entrega grátis.
- Cupom exclusivo de um cliente.
- Promoção por dia da semana ou horário.

## Caminhos considerados
| Caminho | Troca |
|---|---|
| **Tabela de cupons e campos de promoção no item** (escolhido) | Simples de usar e de conferir; um tipo novo de desconto exige mexer no sistema |
| Cadastro genérico de "regras de promoção" | Mais flexível, mas tela difícil para o lojista e muito mais para testar |

## Como será feito
- Tabela `coupons` por loja, visível só para os membros da loja. O cliente só consulta um código específico.
- Em `items`: `promo_price`, `promo_percent`, `promo_until`.
- Em `bookings`: `coupon_code`, `discount`.
- **O banco calcula o preço final.** A tela só mostra a prévia, e o que o cliente enviar de valor é ignorado.
- Configuração `descontos_ativo`, pública. Desligada, não há campo de cupom nem preço promocional.
- Testes de banco para as contas e os limites, e de tela para sacola e cardápio.
