# Suposições

- Projeto separado do LAAS, em `C:\Dados\Projetos\bem-me-quer-festas-eventos` (suposição minha).
- Categorias iniciais vêm dos destaques do Instagram: Plataforma 360, Carretinha, Futebol de sabão, Buffet, Doces finos, Bolos, Salgados, Produção, Delivery.
- Todos os preços, itens e pacotes são "exemplo" e editáveis no painel.
- Fotos do Instagram não foram baixadas; placeholders até ela enviar pelo painel.
- Cidades da taxa de deslocamento: Angra dos Reis, Paraty, Mangaratiba, com valores de exemplo.
- Fase 5: o evento no calendário (.ics) dura 4 horas por padrão, em horário local (sem fuso), porque o pedido só guarda o horário de início.
- Lembretes: 2 a 7 dias antes (confirmar), 1 dia antes (véspera) e 1 a 3 dias depois (agradecimento). "Marcar como enviado" grava no histórico do pedido.
- Depoimentos entram pelo painel (a proprietária cola o que a cliente mandou) e só aparecem no site depois de aprovados.
- O txid do Pix é o início do token do pedido (coluna `deposit_txid`), para um futuro webhook casar o pagamento com o pedido.
- A logo original chegou só como imagem na conversa; a flor foi redesenhada em SVG (`src/components/Flor.tsx`, `public/favicon.svg`). Para usar o arquivo oficial, salve em `public/logo.png`.
