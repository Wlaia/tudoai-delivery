# Regras por produto: tabela de preços, mínimo e escolhas

## Intenção
A cliente vende serviços com regras próprias. Quem visita o site precisa montar o
pedido e ver o valor na hora. A dona configura tudo no painel, sem programador.

## Caminhos considerados
1. **Regras genéricas configuradas em cada produto (escolhido).** Um cadastro só atende
   buffet, bolo, salgados e serviços futuros. O formulário do painel fica um pouco maior.
2. **Tela própria por categoria.** Mais sob medida, mas cada serviço novo vira programação.
3. **Campo de observação.** Barato, mas não calcula preço nem limita escolhas.

## As regras (todas opcionais; produto sem regra continua como hoje)
- **Tabela de preços** substitui o preço único:
  - por pessoas: linhas "até N pessoas = R$". O visitante digita o número e vale a
    primeira faixa que o comporta (80 pessoas -> "até 100"). Há um mínimo de pessoas;
    o máximo é a última faixa.
  - por tamanho: linhas "nome do tamanho = R$". O visitante escolhe um.
- **Unidade e mínimo:** rótulo da unidade ("cento") e quantidade mínima.
- **Grupos de escolha:** nome, mínimo, máximo e lista de opções, sem preço próprio
  (sabores, massa, recheio).

Na vitrine, produto com tabela mostra "a partir de" o menor valor.

## Exemplos
- Buffet: por pessoas, mínimo 30; 30 4.900 · 50 5.800 · 100 7.800 · 150 9.300 ·
  200 12.300 · 250 14.400.
- Salgados: unidade "cento", mínimo 1 (100 unidades); grupo "Sabores", de 1 a 4.
- Bolo: por tamanho; grupos "Massa" e "Recheio".

## O pedido
- As escolhas (tamanho, pessoas, sabores) aparecem no carrinho, na página do pedido,
  no painel, nas mensagens de WhatsApp e no contrato.
- Mesmo produto com escolhas diferentes vira linhas separadas.
- O banco recalcula o preço e confere as escolhas; o valor vindo do navegador é ignorado.
- Pedidos antigos continuam como estão.

## Decisões minhas (confira)
- Com mais de um cento, o limite de sabores acompanha: 2 centos, até 8 sabores.
  É só um teto: o limite real nunca passa do número de sabores cadastrados
  (com 5 sabores, no máximo 5). O mínimo continua 1, e a quantidade é dividida
  por igual entre os sabores escolhidos.
- O limite de recheios não muda com o tamanho do bolo.
- No buffet a quantidade é sempre 1.
- Estoque por dia continua valendo como hoje.

## Fora deste trabalho
- Escolhas dentro de pacotes (pacote segue com preço fixo).
- ~~Opção que soma valor~~ Incluída depois (cliente: topo de bolo cobrado à parte, R$ 35):
  escrita no cadastro como "Topo de bolo = 35,00" e somada a cada unidade. Recheios
  especiais e frutas sem valor definido ficam com "(valor a consultar)" no nome.
- Sinal fixo de R$ 500 e quitação 7 dias antes (hoje o sinal é % do total): confirmar
  com a cliente.

## A cargo de quem implementa
Formato das colunas no banco, desenho das telas e testes.
