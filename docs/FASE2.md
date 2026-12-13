# Fase 2 — ideias para depois

Nada disto é necessário para vender hoje; entra conforme o uso mostrar a dor.

1. **WhatsApp oficial (API):** enviar confirmações e lembretes sozinho, sem abrir a conversa. *As confirmações já saem sozinhas pela Evolution API (não oficial, ver README); faltam os lembretes e a API oficial.*
2. **Pix com confirmação automática:** cobrança dinâmica de um provedor (webhook) para marcar o sinal como pago sem conferência manual.
3. **Assinatura digital do contrato** (aceite com data/hora e IP, ou assinatura certificada).
4. **Vários usuários** (equipe/funcionárias) com permissões diferentes: só agenda, só financeiro etc.
5. **Relatórios avançados:** itens mais pedidos, faturamento por mês/categoria, taxa de aceite, origem dos clientes.
6. **Modelo B (formal)** como tema alternativo escolhido por configuração.
7. **Edição pelo painel** de pacotes e bairros/taxas (hoje só itens e categorias; o resto é por SQL).
8. **Fotos otimizadas** (várias resoluções) e galeria "eventos realizados" com as fotos do Instagram.
9. **Avaliação pós-evento** que vira depoimento aprovado pela proprietária.
10. **Cupom/desconto** e preço por temporada.

## Publicação das opções de produto
Rodar `supabase/migrations/0008_opcoes.sql` no Supabase **antes** de publicar o site (o site anterior continua funcionando com ela).
Ainda sem decisão da cliente: sinal fixo de R$ 500 e quitação 7 dias antes (hoje o sinal é % do total).
