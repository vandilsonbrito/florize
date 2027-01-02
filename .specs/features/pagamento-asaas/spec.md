# Pagamento com Asaas Specification

## Problem Statement

O cliente paga com Pix em uma página de outro sistema, o Asaas, enquanto a vaga fica reservada por 20 minutos. O aviso do pagamento pode chegar repetido, fora de ordem, tarde ou nunca. Sem um caminho definido para cada caso, a loja prepara um pedido não pago ou fica com o dinheiro de um pedido que não vai atender.

## Goals

- [ ] Todo Pix aprovado de um pedido termina em pedido confirmado ou em estorno solicitado, sem exceção.
- [ ] Nenhuma cobrança é estornada mais de uma vez, mesmo com repetição de tarefa, queda do worker ou aviso duplicado.
- [ ] O cliente sabe, sem ligar para a loja, se o pagamento está em confirmação, confirmado ou em devolução.

## Out of Scope

| Feature | Reason |
| --- | --- |
| Criar o pedido, reservar a vaga, idempotência da compra, expirar o pedido e criar o provedor de pagamento falso | É de `checkout-e-reserva`. Esta spec acrescenta a consulta ao Asaas antes de expirar e amplia o provedor falso |
| Tela "Sua reserva de 20 minutos terminou" | É de `checkout-e-reserva` |
| Tela de pedido confirmado e caminho dela para o acompanhamento (PAGA-50 a PAGA-53 e PAGA-55) | Feitos antes, em `acompanhamento`, como ACOM-48 a ACOM-52 (AD-060) |
| Página `/pedido/[token]` e conteúdo dos e-mails de confirmação, de cancelamento pelo sistema e de estorno concluído | É de `acompanhamento`. Aqui só se agenda o envio |
| Botões "Cancelar pedido" e "Tentar estorno de novo" do painel | É de `pedidos-do-dia`. Aqui fica a execução do estorno no Asaas |
| Infraestrutura da outbox, novas tentativas e `dead_at` | É de `equipe-e-senha` (AD-011) |
| Cartão de crédito, estorno parcial e repasse por loja | Fora da v1.0 (ROADMAP, RN-18, ADR 0005) |
| Dinheiro real | A v1.0 usa uma única conta sandbox (ADR 0005) |

---

## Assumptions & Open Questions

| Assumption / decision | Chosen default | Rationale | Confirmed? |
| --- | --- | --- | --- |
| Título da confirmação, porque o pedido não guarda gênero | "As flores de Célia estão garantidas." ou "Suas flores estão garantidas." quando a pessoa compra para si | AD-024, item 9 | y |
| Texto do Pix atrasado sem vaga | "O horário não estava mais disponível." em todos os casos | AD-024, item 10 | y |
| Nome da loja nas páginas de pagamento | Mostrar em texto | AD-024, item 11 | y |
| E-mail quando o estorno é concluído | Enviar em todo estorno. Esta spec agenda, e `acompanhamento` define o conteúdo | AD-024, item 54, e RF-22 | y |
| O que o cliente vê com o estorno em `refund_failed` | "Estorno falhou" com "Falar com a loja" | AD-024, item 55 | y |
| Tentativas de estorno esgotadas por falha de rede | Passar a `refund_failed`, com alerta e nova tentativa pela loja | AD-024, item 56 | y |
| Estorno feito direto na conta do Asaas, com o pedido ativo | Só gerar alerta | AD-024, item 57 | y |
| Quando apagar o carrinho e os dados do comprador | Quando o pedido é mostrado como confirmado | AD-024, itens 52 e 58 | y |
| Reabrir a página de um pedido já confirmado | Apagar só na primeira vez, para não perder um carrinho novo | Consequência do item 58 | y |
| Destino da seta "Voltar" | Página da loja, sem cancelar o pedido | AD-024, item 59 | y |
| Link de pagamento depois que a loja troca o endereço online | Abre pelo token, com os dados atuais da loja do pedido | AD-015, RN-27 | y |
| Páginas de pagamento com a loja despublicada | Continuam abrindo | AD-015, RN-27 | y |
| Dados enviados ao Asaas | Nenhum dado pessoal | AD-024, item 61 | y |
| Dois pedidos do mesmo comprador, ambos pagáveis | Cada um segue o próprio caminho | AD-017 | y |
| Tempo limite para criar o checkout | 10 segundos | AD-024, item 53 | y |
| Tempo até a página mudar sozinha | Até 10 segundos após a mudança no servidor | A tela promete mudar sozinha; tempo real só entra na v1.2 | n - escolha técnica, conferida no Design |
| Código HTTP quando o Asaas falha ao criar o checkout | 503 com `payment_provider_unavailable` | Distingue falha do provedor de falta de vaga, que é 409 | n - escolha técnica, conferida no Design |
| Número de tentativas das tarefas e tempo limite das consultas do worker | Definidos no Design e nos testes da etapa 6 | SYSTEM_DESIGN, seção 12 | n - escolha técnica, conferida no Design |

**Open questions:** none - all resolved or logged above.

### Confirmar no sandbox

Nada desta tabela é fato até o teste da etapa 6. Os critérios valem nos dois resultados.

| Ponto | Origem | Se o sandbox não confirmar |
| --- | --- | --- |
| O sandbox envia `CHECKOUT_PAID` ao confirmar a cobrança | ADR 0005 | A consulta antes de expirar ainda confirma os pagos (PAGA-38); o ADR 0005 é revisto |
| `PAYMENT_REFUNDED` informa a sessão do checkout | ADR 0005 | O pedido é localizado pelo ID da cobrança (PAGA-89) |
| Como obter, a partir do checkout, o ID, o valor e a situação da cobrança, e quais situações significam "pago" | ADR 0005: os eventos do Checkout não documentam o ID do pagamento | Sem essa consulta, nenhum pedido pode ser confirmado: o ADR 0005 é revisto |
| O checkout aceita endereços de volta para pagamento, desistência e prazo vencido | Levantado nesta spec | O cliente volta pelo link do e-mail ou pelo navegador |

---

## User Stories

### P1: Pagar na página do Asaas ⭐ MVP

**User Story**: Como cliente, quero abrir a página de Pix do meu pedido para pagar sem informar CPF à loja.

**Why P1**: Sem cobrança não há pedido confirmado. Atende RF-15, US-09, RN-10, RN-20.

**Acceptance Criteria**:

1. WHEN um pedido em `pending_payment` é criado com a vaga reservada THEN a api SHALL criar no Asaas um checkout só de Pix com valor igual ao `total_cents` do pedido. `PAGA-01` (RF-15, RN-11)
2. The prazo do checkout SHALL ser `min(15, minutos restantes da reserva - 5)`, em minutos inteiros arredondados para baixo e nunca menor que 10. `PAGA-02` (RN-10)
3. IF restam menos de 15 minutos de reserva e o pedido não tem checkout THEN a api SHALL encerrar a tentativa sem chamar o Asaas. `PAGA-03` (RN-10)
4. WHEN o Asaas devolve o ID e a URL do checkout THEN a api SHALL gravar, na mesma transação, o pagamento em `pending` com valor, URL e prazo, e a ligação entre checkout, loja e pedido. `PAGA-04` (RF-15, RN-01)
5. WHEN o checkout está gravado THEN a web SHALL levar o cliente para a URL do Asaas. `PAGA-05` (RF-15, US-09)
6. The Florize SHALL manter CPF e dados bancários fora de formulários, banco e logs. `PAGA-06` (RN-20, US-09)
7. WHEN a mesma compra é repetida e já existe checkout THEN a api SHALL devolver a mesma URL sem criar outro checkout no Asaas. `PAGA-07` (RN-15)
8. IF duas requisições simultâneas criam checkouts para o mesmo pedido THEN a api SHALL manter um só e devolver a URL dele às duas. `PAGA-08` (RN-15)
9. WHEN um checkout criado não é o mantido pelo pedido THEN a api SHALL pedir ao Asaas o cancelamento dele. `PAGA-09` (RN-15)
10. IF o pedido deixou de estar em `pending_payment` enquanto o checkout era criado THEN a api SHALL pedir o cancelamento do checkout ao Asaas e não devolver a URL ao cliente. `PAGA-10` (RN-10)
11. IF o Asaas responde com erro ou não responde em 10 segundos THEN a api SHALL responder 503 com o código `payment_provider_unavailable`, mantendo o pedido em `pending_payment` com as vagas reservadas. `PAGA-11` (RF-15, AD-024)
12. The checkout SHALL ser criado com `/loja/[slug]/pagamento/[token]` como endereço de volta para pagamento, desistência e prazo vencido (confirmar no sandbox). `PAGA-12` (RF-15)
13. The api SHALL enviar ao Asaas só valor, descrição com o número do pedido, prazo e endereços de volta, sem nome, e-mail, telefone, endereço ou mensagem do cartão. `PAGA-98` (RN-20, RNF-06, AD-024)
14. WHERE o ambiente é local ou de teste, o provedor falso de `checkout-e-reserva` SHALL permitir simular também valor diferente, pagamento depois do prazo, estorno aceito, estorno recusado por saldo, estorno recusado por outro motivo e estorno sem resposta. `PAGA-99` (US-09, US-13)

**Independent Test**: criar um pedido em uma loja de teste, tocar em "Pagar com Pix" e ver a página do Asaas com o valor do pedido.

---

### P1: Receber os avisos do Asaas ⭐ MVP

**User Story**: Como loja, quero que os avisos de pagamento sejam registrados uma única vez para que nenhum se perca nem conte em dobro.

**Why P1**: É a porta de entrada da confirmação e do estorno. Atende RF-16, RN-13, RNF-02, RNF-06.

**Acceptance Criteria**:

1. WHEN chega um aviso com token válido e ID de evento novo THEN a api SHALL gravar o evento e a tarefa do worker na mesma transação. `PAGA-13` (RF-16)
2. WHEN o evento foi gravado THEN a api SHALL responder 200. `PAGA-14` (RF-16)
3. The api SHALL responder ao aviso em até 1 segundo, sem consultar o Asaas nem alterar o pedido durante a requisição. `PAGA-15` (RNF-02)
4. IF o token do cabeçalho falta ou é diferente do configurado THEN a api SHALL responder 401 sem gravar nada. `PAGA-16` (RN-13)
5. The api SHALL comparar o token do aviso em tempo constante. `PAGA-17` (RN-13)
6. IF o ID do evento já foi gravado THEN a api SHALL responder 200 sem criar outra tarefa. `PAGA-18` (US-09)
7. IF um aviso autenticado chega sem ID ou sem tipo de evento THEN a api SHALL responder 400 sem gravar nada. `PAGA-19` (RF-16)
8. IF o banco está fora THEN a api SHALL responder 503, para que o Asaas reenvie o aviso. `PAGA-20` (RF-16)
9. WHEN o tipo do evento não é `CHECKOUT_PAID`, `CHECKOUT_EXPIRED`, `CHECKOUT_CANCELED`, `PAYMENT_REFUNDED` nem `PAYMENT_REFUND_DENIED` THEN o worker SHALL marcar o evento como `ignored` sem alterar pedido ou pagamento. `PAGA-21` (RF-16)
10. IF o checkout do aviso ainda não está ligado a um pedido THEN o worker SHALL manter o evento pendente e tentar de novo mais tarde. `PAGA-22` (RF-16)
11. IF o limite de tentativas acaba sem que o checkout seja encontrado THEN o worker SHALL marcar o evento como `unmatched`. `PAGA-23` (RF-16)
12. WHEN um `CHECKOUT_PAID` é marcado como `unmatched` THEN o worker SHALL gerar um alerta. `PAGA-24` (RF-16)
13. The registro do aviso SHALL conter só identificadores, tipo, horários e resultado, sem o corpo recebido e sem dados pessoais. `PAGA-25` (RNF-06, RN-20)

**Independent Test**: enviar o mesmo aviso duas vezes e conferir duas respostas 200, um evento e uma tarefa.

---

### P1: Confirmar o pedido pago ⭐ MVP

**User Story**: Como cliente, quero que meu pedido seja confirmado quando o Pix cair para ter certeza da entrega.

**Why P1**: É o objetivo da compra. Atende RF-16, US-09, RN-13, RN-17.

**Acceptance Criteria**:

1. WHEN o worker processa um `CHECKOUT_PAID` THEN o worker SHALL consultar a cobrança no Asaas antes de alterar o pedido. `PAGA-26` (RN-13)
2. WHEN a consulta mostra a cobrança paga com valor igual ao do pedido, e o pedido está em `pending_payment`, THEN o worker SHALL gravar na mesma transação o pedido em `confirmed` e o pagamento em `paid`, com valor recebido e horário. `PAGA-27` (RF-16, US-09)
3. WHEN um pedido passa de `pending_payment` para `confirmed` THEN o sistema SHALL manter as vagas que ele já ocupava, sem somar outras. `PAGA-28` (RN-02, RN-03)
4. WHEN um pedido é confirmado THEN o worker SHALL registrar no histórico a situação anterior, a nova, o horário e o sistema como autor. `PAGA-29` (RN-17)
5. WHEN um pedido é confirmado THEN o worker SHALL agendar, na mesma transação, um único e-mail de confirmação. `PAGA-30` (RF-22)
6. IF a consulta mostra que a cobrança não foi paga THEN o worker SHALL manter pedido e pagamento como estão e tentar de novo mais tarde. `PAGA-31` (RN-13)
7. IF o Asaas não responde à consulta THEN o worker SHALL manter pedido e pagamento como estão e tentar de novo mais tarde. `PAGA-32` (RN-13)
8. IF um segundo `CHECKOUT_PAID` do mesmo checkout é processado THEN o worker SHALL manter um só registro de confirmação no histórico e um só e-mail agendado. `PAGA-33` (US-09)
9. WHEN `CHECKOUT_EXPIRED` ou `CHECKOUT_CANCELED` é processado com o pagamento em `pending` THEN o worker SHALL passar o pagamento a `expired`, mantendo o pedido em `pending_payment` e as vagas até o fim dos 20 minutos. `PAGA-34` (RN-10)
10. IF `CHECKOUT_EXPIRED` ou `CHECKOUT_CANCELED` é processado depois que o pagamento saiu de `pending` THEN o worker SHALL marcar o evento como `ignored`. `PAGA-35` (RN-13)
11. WHEN `CHECKOUT_PAID` é processado depois de `CHECKOUT_EXPIRED`, com o pedido ainda em `pending_payment`, THEN o worker SHALL confirmar o pedido pelas mesmas regras de PAGA-27. `PAGA-36` (RF-16)
12. WHEN o prazo de 20 minutos de um pedido termina THEN o worker SHALL consultar o Asaas antes de expirar o pedido. `PAGA-37` (RF-17, RN-10)
13. WHEN essa consulta mostra a cobrança paga com valor igual ao do pedido THEN o worker SHALL confirmar o pedido em vez de expirar, mesmo sem ter recebido aviso. `PAGA-38` (RF-16)
14. IF essa consulta mostra a cobrança não paga, ou o Asaas não responde, THEN o worker SHALL seguir com a expiração definida em `checkout-e-reserva`. `PAGA-39` (RF-17)
15. IF o navegador volta do Asaas sem pagamento confirmado pelo provedor THEN o sistema SHALL manter o pedido em `pending_payment`. `PAGA-40` (RN-13, US-09)
16. WHEN dois pedidos do mesmo comprador são pagos THEN o worker SHALL resolver cada um pelas próprias regras, sem cancelar nem estornar um por causa do outro. `PAGA-100` (AD-017, RF-16)

**Independent Test**: confirmar a cobrança no sandbox e ver o pedido em `confirmed`; repetir com os avisos desligados e ver a confirmação ao fim dos 20 minutos.

---

### P1: Ver a situação do pagamento ao voltar do Asaas ⭐ MVP

**User Story**: Como cliente, quero ver se o meu Pix já foi confirmado para saber se preciso fazer algo.

**Why P1**: Voltar do Asaas não significa pago, e o cliente precisa entender isso. Atende RF-15, RF-16, US-09, RNF-07.

**Acceptance Criteria**:

1. WHEN o cliente volta do Asaas com o pedido em `pending_payment` THEN a web SHALL mostrar a tela de `.specs/features/pagamento-asaas/captures/vitrine-06a-pagamento-em-confirmacao.png`. `PAGA-41` (RF-16)
2. WHILE a página está aberta com o pedido em `pending_payment`, WHEN a situação muda no servidor THEN a web SHALL mostrar a nova situação em até 10 segundos, sem ação do cliente. `PAGA-42` (RF-16)
3. WHEN o cliente toca em "Ver se já confirmou" THEN a web SHALL buscar a situação atual no servidor e mostrar a tela correspondente. `PAGA-43` (RF-16)
4. IF o pedido continua em `pending_payment` depois desse toque THEN a web SHALL manter a tela e avisar, também ao leitor de tela, que o pagamento ainda não chegou. `PAGA-44` (RNF-07)
5. WHEN o cliente toca em "Ainda não paguei, abrir o Pix" THEN a web SHALL abrir a URL do checkout já criado. `PAGA-45` (RF-15)
6. WHILE o prazo de pagamento terminou e o pedido está em `pending_payment`, a web SHALL esconder o botão "Ainda não paguei, abrir o Pix" e continuar em confirmação. `PAGA-46` (RN-10)
7. The web SHALL mostrar os prazos "Pague até" e "reservado até" com os valores do servidor, no fuso da loja. `PAGA-47` (RN-10, RNF-10)
8. WHEN faltam 5 minutos para o prazo de pagamento THEN a web SHALL avisar o tempo restante em uma região `aria-live`. `PAGA-48` (RNF-07)
9. WHEN falta 1 minuto para o prazo de pagamento THEN a web SHALL avisar o tempo restante em uma região `aria-live`. `PAGA-49` (RNF-07)
10. WHEN o pedido está em `confirmed` THEN a web SHALL mostrar a tela de `.specs/features/pagamento-asaas/captures/vitrine-06b-pagamento-confirmado.png`, com as mudanças de texto de "Differences from the source". `PAGA-50` (RF-16, AD-024)
11. WHERE o pedido é para retirada, WHEN está em `confirmed` a web SHALL mostrar o dia, o horário e o endereço de retirada da loja, sem a linha "Entrega" nos valores. `PAGA-51` (RF-16, RN-07)
12. WHEN o cliente toca em "Acompanhar pedido" THEN a web SHALL abrir `/pedido/[token]` do mesmo pedido. `PAGA-52` (RF-18)
13. WHEN o cliente toca em "Voltar para a loja" THEN a web SHALL abrir `/loja/[slug]`. `PAGA-53` (RF-10)
14. WHEN o pedido está em `expired` THEN a web SHALL mostrar a tela de reserva expirada definida em `checkout-e-reserva`. `PAGA-54` (RF-17)
15. WHEN o pedido está em `in_preparation`, `ready`, `out_for_delivery`, `completed` ou foi cancelado pela loja THEN a web SHALL levar o cliente a `/pedido/[token]`. `PAGA-55` (RF-18)
16. IF o token foi alterado, está incompleto ou não existe THEN a web SHALL responder 404, qualquer que seja o endereço de loja usado. `PAGA-56` (RN-01)
17. IF a busca da situação falha THEN a web SHALL manter a última situação mostrada, dizer que não conseguiu atualizar e oferecer nova tentativa. `PAGA-57` (RNF-07)
18. WHILE a primeira busca da situação está em andamento, a web SHALL mostrar o componente de carregamento do design system. `PAGA-58` (RNF-07)
19. WHILE a janela tem mais de 560 px de largura, a web SHALL manter o conteúdo em uma coluna central de até 560 px. `PAGA-59` (RNF-07) Substituído por MARC-48 e MARC-49 (marca-da-loja).
20. WHEN o pedido está em `confirmed` e o nome de quem recebe ou retira é diferente do nome do comprador THEN a web SHALL mostrar o título "As flores de [primeiro nome] estão garantidas." `PAGA-101` (RF-16, AD-024)
21. WHEN o pedido está em `confirmed` e o nome de quem recebe ou retira é igual ao do comprador THEN a web SHALL mostrar o título "Suas flores estão garantidas." `PAGA-102` (RF-16, AD-024)
22. The web SHALL mostrar o nome da loja em texto em todas as situações da página de pagamento. `PAGA-103` (AD-002, AD-024) Substituído por MARC-70 (marca-da-loja).
23. WHEN o cliente toca em "Voltar" THEN a web SHALL abrir `/loja/[slug]`, mantendo o pedido, a reserva e o checkout como estão. `PAGA-104` (RN-17, AD-024)
24. WHEN a página de pagamento encontra pela primeira vez, naquele navegador, o pedido em `confirmed` ou em uma situação posterior do preparo THEN a web SHALL esvaziar o carrinho daquela loja. `PAGA-105` (RF-12, AD-024)
25. WHEN a página de pagamento encontra pela primeira vez, naquele navegador, o pedido em `confirmed` ou em uma situação posterior do preparo THEN a web SHALL apagar os dados do comprador e do destinatário guardados no navegador. `PAGA-106` (RNF-06, AD-024)
26. WHILE o pedido está em `pending_payment`, `expired` ou `cancelled`, a web SHALL manter o carrinho e os dados guardados no navegador. `PAGA-107` (RF-12, AD-024)
27. WHILE a loja está despublicada, a web SHALL continuar abrindo `/loja/[slug]/pagamento/[token]` dos pedidos já feitos. `PAGA-108` (RN-27, AD-015)
28. WHEN o token é válido e o endereço da loja no link é antigo ou diferente do atual THEN a web SHALL encontrar o pedido só pelo token e abrir a página com os dados atuais da loja do pedido. `PAGA-117` (RN-27, AD-015)
29. The botões da página de pagamento que levam à loja SHALL usar o endereço atual da loja do pedido. `PAGA-118` (RN-27, AD-015)

**Independent Test**: abrir a página de um pedido não pago, confirmar a cobrança no sandbox e ver a tela mudar sozinha para confirmado.

---

### P1: Resolver o Pix que chega depois do prazo ⭐ MVP

**User Story**: Como cliente que pagou tarde, quero receber as flores se ainda houver vaga, ou o dinheiro de volta, para não ficar no prejuízo.

**Why P1**: É o caso em que o dinheiro poderia ficar sem destino. Atende US-09, RN-14, RF-16, RF-21.

**Acceptance Criteria**:

1. WHEN um pagamento com valor igual ao do pedido é confirmado pelo Asaas e o pedido está em `expired` THEN o worker SHALL tentar ocupar de novo, no mesmo horário, as vagas de todos os arranjos. `PAGA-60` (RN-14)
2. WHEN o horário ainda não começou no fuso da loja, está aberto, sem bloqueio e com vagas para o pedido inteiro THEN o worker SHALL gravar na mesma transação as vagas ocupadas, o pedido em `confirmed` e o pagamento em `paid`. `PAGA-61` (RN-14, RN-03)
3. The tentativa de recuperar a vaga SHALL ignorar a antecedência mínima da loja. `PAGA-62` (RN-14, RN-04)
4. IF o horário já começou, foi fechado, foi bloqueado ou não tem vagas para o pedido inteiro THEN o worker SHALL gravar na mesma transação o pedido em `cancelled` com motivo `paid_too_late`, o pagamento em `refund_pending` e a tarefa de estorno. `PAGA-63` (RN-14, US-09)
5. WHEN dois pedidos expirados e pagos disputam a última vaga THEN o sistema SHALL confirmar exatamente um e cancelar o outro com estorno solicitado. `PAGA-64` (RN-03, RN-14)
6. IF o aviso de um pagamento atrasado já resolvido é processado de novo THEN o worker SHALL manter pedido, vagas e estorno como estão. `PAGA-65` (US-09)
7. WHEN o worker cancela um pedido por pagamento atrasado THEN o worker SHALL agendar, na mesma transação, um único e-mail de cancelamento. `PAGA-66` (RF-22)
8. WHEN o cliente abre a página de um pedido cancelado com motivo `paid_too_late` THEN a web SHALL mostrar a tela de `.specs/features/pagamento-asaas/captures/estado-vitrine-pago-com-atraso.png`, com o valor recebido e os horários reais de cada etapa. `PAGA-67` (RN-14, US-09)
9. WHEN o pagamento passa a `refunded` THEN a web SHALL mostrar a etiqueta "Estorno concluído" e a etapa "Dinheiro de volta" como feita, com data e hora. `PAGA-68` (RN-14)
10. WHEN o cliente toca em "Tentar outro horário" THEN a web SHALL abrir `/loja/[slug]/horario`. `PAGA-69` (RF-13)
11. WHEN o cliente toca em "Falar com a loja" THEN a web SHALL abrir uma conversa no WhatsApp com o telefone da loja e o número do pedido já escrito. `PAGA-70` (RF-18, AD-003)
12. WHEN a web mostra um pedido cancelado com motivo `paid_too_late` THEN a web SHALL dizer "O horário não estava mais disponível." em todos os casos, sem citar o motivo exato. `PAGA-109` (RN-14, AD-024)

**Independent Test**: deixar um pedido expirar, encher ou fechar o horário, pagar no sandbox e ver o cancelamento com estorno; repetir com vaga livre e ver a confirmação.

---

### P1: Recusar pagamento com valor diferente ⭐ MVP

**User Story**: Como loja, quero que um valor errado nunca confirme um pedido para não preparar flores pagas pela metade.

**Why P1**: Protege a loja e devolve o dinheiro do cliente. Atende US-09, RN-21, RN-19.

**Acceptance Criteria**:

1. IF o valor recebido é maior ou menor que o total do pedido em `pending_payment` THEN o worker SHALL gravar o pedido em `cancelled` com motivo `amount_mismatch`. `PAGA-71` (RN-21, US-09)
2. WHEN esse pedido ainda ocupava vagas THEN o worker SHALL devolvê-las uma única vez, na mesma transação do cancelamento. `PAGA-72` (RN-21, RN-03)
3. WHEN um pedido é cancelado por valor diferente THEN o worker SHALL gravar o valor recebido, passar o pagamento a `refund_pending` e agendar o estorno na mesma transação. `PAGA-73` (RN-21)
4. IF o valor recebido é diferente do total e o pedido está em `expired` THEN o worker SHALL cancelá-lo com motivo `amount_mismatch` e agendar o estorno, sem tentar ocupar a vaga de novo. `PAGA-74` (RN-21, RN-14)
5. WHEN um pedido é cancelado por valor diferente THEN o worker SHALL gerar um alerta com o ID do pedido, sem dados pessoais. `PAGA-75` (RNF-06)
6. WHEN um pedido é cancelado por valor diferente THEN o worker SHALL agendar, na mesma transação, um único e-mail de cancelamento. `PAGA-76` (RF-22)
7. WHEN o cliente abre a página de um pedido cancelado por valor diferente THEN a web SHALL mostrar que o pedido foi cancelado por esse motivo, o total do pedido, o valor recebido, a situação do estorno e o botão "Falar com a loja". `PAGA-77` (RN-21, AD-010)

**Independent Test**: com o provedor falso devolvendo um valor R$ 1,00 menor e depois R$ 1,00 maior, ver o cancelamento e o estorno do valor recebido.

---

### P1: Devolver o dinheiro uma única vez ⭐ MVP

**User Story**: Como loja, quero que cada estorno seja pedido uma só vez e tenha resultado conhecido para não devolver em dobro nem esquecer um cliente.

**Why P1**: Vale para atraso, valor diferente e cancelamento pela loja. Atende RF-21, RN-18, US-13.

**Acceptance Criteria**:

1. WHEN o worker inicia uma tarefa de estorno THEN o worker SHALL consultar no Asaas os estornos daquela cobrança antes de pedir outro. `PAGA-78` (RF-21)
2. IF a consulta mostra um estorno em andamento ou concluído THEN o worker SHALL usar a situação dele, sem pedir outro. `PAGA-79` (RF-21)
3. WHEN não há estorno em andamento nem concluído THEN o worker SHALL pedir o estorno integral do valor recebido. `PAGA-80` (RN-18, RN-21)
4. WHILE o Asaas aceitou o pedido e ainda não confirmou a devolução, o sistema SHALL manter o pagamento em `refund_pending`. `PAGA-81` (RF-21)
5. WHEN o Asaas confirma a devolução de um pagamento em `refund_pending` ou `refund_failed` THEN o worker SHALL passar o pagamento a `refunded` com data e hora. `PAGA-82` (RF-21)
6. IF o Asaas recusa o estorno na resposta THEN o worker SHALL passar o pagamento a `refund_failed` e guardar o motivo, distinguindo saldo insuficiente de outros. `PAGA-83` (US-13)
7. IF chega `PAYMENT_REFUND_DENIED` e a consulta confirma a recusa THEN o worker SHALL passar o pagamento a `refund_failed` e guardar o motivo. `PAGA-84` (US-13)
8. IF o worker cai ou perde a conexão depois de pedir o estorno THEN o worker SHALL retomar pela consulta de PAGA-78, resultando em um único estorno da cobrança no Asaas. `PAGA-85` (RF-21)
9. IF o mesmo `PAYMENT_REFUNDED` é processado de novo THEN o worker SHALL manter o pagamento como está. `PAGA-86` (RF-21)
10. IF um `PAYMENT_REFUND_DENIED` é processado com o pagamento já em `refunded` THEN o worker SHALL manter `refunded`. `PAGA-87` (RF-21)
11. WHEN a loja pede o estorno de novo em `pedidos-do-dia` THEN o worker SHALL executar o mesmo caminho, a partir da consulta de PAGA-78. `PAGA-88` (US-13)
12. WHEN chega um aviso de estorno THEN o worker SHALL localizar o pedido pelo checkout ou, se o aviso não o informar, pelo ID da cobrança (confirmar no sandbox). `PAGA-89` (RF-21)
13. WHEN um pagamento passa a `refunded`, por aviso ou por consulta, THEN o worker SHALL agendar, na mesma transação, um único e-mail de estorno concluído, qualquer que seja o motivo do cancelamento. `PAGA-110` (RF-22, AD-024)
14. WHEN o cliente abre a página de um pedido com pagamento em `refund_failed` THEN a web SHALL mostrar a etiqueta "Estorno falhou" e o botão "Falar com a loja". `PAGA-111` (RF-21, AD-024)
15. IF as tentativas de pedir o estorno acabam por falha de rede, sem recusa do Asaas, THEN o worker SHALL passar o pagamento a `refund_failed`, com um motivo diferente de recusa. `PAGA-112` (US-13, AD-024)
16. IF chega um aviso de estorno de um pagamento em `paid`, que o Florize não pediu para estornar, THEN o worker SHALL gerar um alerta e manter pedido e pagamento como estão. `PAGA-113` (RF-21, AD-024)

**Independent Test**: derrubar o worker logo após o pedido de estorno, religá-lo e conferir um único estorno no Asaas.

---

### P2: Perceber dinheiro sem solução

**User Story**: Como quem opera a plataforma, quero ver sinais de pagamento parado para agir antes de o cliente reclamar.

**Why P2**: O fluxo funciona sem isso, mas uma fila de avisos pausada passaria despercebida. Atende RNF-06 e SYSTEM_DESIGN, seção 9.

**Acceptance Criteria**:

1. WHEN um pedido é confirmado só pela consulta antes de expirar THEN o worker SHALL contar a ocorrência em um sinal próprio, que indica problema nos avisos. `PAGA-90` (RNF-06)
2. The sistema SHALL expor a quantidade de pagamentos em `refund_failed` e a idade do mais antigo em `refund_pending`. `PAGA-91` (RNF-06)
3. IF uma tarefa de pagamento ou estorno esgota as tentativas THEN o worker SHALL gerar um alerta com o ID da tarefa e do pedido. `PAGA-92` (RNF-06)
4. The logs de pagamento SHALL levar o ID de correlação do aviso até a tarefa, sem dados pessoais, token do pedido nem segredo do Asaas. `PAGA-93` (RNF-06)

**Independent Test**: desligar os avisos, pagar no sandbox e ver o sinal aumentar em 1 após os 20 minutos.

---

## Edge Cases

- WHEN a confirmação e a expiração disputam o mesmo pedido THEN o sistema SHALL aplicar uma de cada vez, terminando em um único estado e com vagas iguais à soma dos pedidos que as ocupam. `PAGA-94` (RN-03, RN-17)
- IF o worker cai com uma tarefa de pagamento em mãos THEN o sistema SHALL retomá-la depois que a trava vencer, sem repetir efeito já gravado. `PAGA-95` (RF-16)
- IF a api caiu entre a criação do checkout no Asaas e a gravação, WHEN a compra é repetida nos primeiros 5 minutos do pedido THEN a api SHALL criar outro checkout para o mesmo pedido. `PAGA-96` (RN-15)
- WHILE a fila de avisos do Asaas está pausada, o sistema SHALL continuar confirmando pedidos pagos pela consulta antes de expirar. `PAGA-97` (RF-16)
- WHEN o cliente reabre a página de um pedido que aquele navegador já mostrou confirmado THEN a web SHALL manter o carrinho montado depois. `PAGA-114` (RF-12)
- WHEN o carrinho de uma loja é esvaziado pela confirmação THEN a web SHALL manter os carrinhos das outras lojas. `PAGA-115` (RF-12, RN-01)
- WHILE a loja está despublicada, o sistema SHALL confirmar, recuperar a vaga, cancelar e estornar pedidos já feitos pelas mesmas regras. `PAGA-116` (RN-27, AD-015)
- IF o endereço antigo do link já pertence a outra loja THEN a web SHALL mostrar só a loja do pedido, sem nenhum dado da outra. `PAGA-119` (RN-01, AD-015)

## Implicit-Requirement Dimensions

| Dimension | Coverage |
| --- | --- |
| Input validation & bounds | PAGA-02, PAGA-19, PAGA-71 |
| Failure / partial-failure states | PAGA-11, PAGA-96, PAGA-85, PAGA-57, PAGA-112 |
| Idempotency / retry / duplicate handling | PAGA-07, PAGA-18, PAGA-33, PAGA-65, PAGA-79 |
| Auth boundaries & rate limits | PAGA-16, PAGA-56, PAGA-119. Limite de tentativas: N/A because a criação de pedido já é limitada em `checkout-e-reserva` e o token do link não pode ser adivinhado na prática |
| Concurrency / ordering | PAGA-08, PAGA-36, PAGA-64, PAGA-94, PAGA-100 |
| Data lifecycle / expiry | PAGA-02, PAGA-25, PAGA-105, PAGA-106. Limpeza de eventos antigos: N/A because o prazo de retenção está em aberto em REQUIREMENTS, seção 6 |
| Observability | PAGA-90 a PAGA-93, PAGA-113, PAGA-75, PAGA-24 |
| External-dependency failure | PAGA-11, PAGA-32, PAGA-39, PAGA-97 |
| State-transition integrity | PAGA-27, PAGA-35, PAGA-63, PAGA-87 |

---

## Requirement Traceability

| Requirement ID | Story | Phase | Status |
| --- | --- | --- | --- |
| PAGA-01 | P1: Pagar na página do Asaas | - | Pending |
| PAGA-02 | P1: Pagar na página do Asaas | - | Pending |
| PAGA-03 | P1: Pagar na página do Asaas | - | Pending |
| PAGA-04 | P1: Pagar na página do Asaas | - | Pending |
| PAGA-05 | P1: Pagar na página do Asaas | - | Pending |
| PAGA-06 | P1: Pagar na página do Asaas | - | Pending |
| PAGA-07 | P1: Pagar na página do Asaas | - | Pending |
| PAGA-08 | P1: Pagar na página do Asaas | - | Pending |
| PAGA-09 | P1: Pagar na página do Asaas | - | Pending |
| PAGA-10 | P1: Pagar na página do Asaas | - | Pending |
| PAGA-11 | P1: Pagar na página do Asaas | - | Pending |
| PAGA-12 | P1: Pagar na página do Asaas | - | Pending |
| PAGA-13 | P1: Receber os avisos do Asaas | - | Pending |
| PAGA-14 | P1: Receber os avisos do Asaas | - | Pending |
| PAGA-15 | P1: Receber os avisos do Asaas | - | Pending |
| PAGA-16 | P1: Receber os avisos do Asaas | - | Pending |
| PAGA-17 | P1: Receber os avisos do Asaas | - | Pending |
| PAGA-18 | P1: Receber os avisos do Asaas | - | Pending |
| PAGA-19 | P1: Receber os avisos do Asaas | - | Pending |
| PAGA-20 | P1: Receber os avisos do Asaas | - | Pending |
| PAGA-21 | P1: Receber os avisos do Asaas | - | Pending |
| PAGA-22 | P1: Receber os avisos do Asaas | - | Pending |
| PAGA-23 | P1: Receber os avisos do Asaas | - | Pending |
| PAGA-24 | P1: Receber os avisos do Asaas | - | Pending |
| PAGA-25 | P1: Receber os avisos do Asaas | - | Pending |
| PAGA-26 | P1: Confirmar o pedido pago | - | Pending |
| PAGA-27 | P1: Confirmar o pedido pago | - | Pending |
| PAGA-28 | P1: Confirmar o pedido pago | - | Pending |
| PAGA-29 | P1: Confirmar o pedido pago | - | Pending |
| PAGA-30 | P1: Confirmar o pedido pago | - | Pending |
| PAGA-31 | P1: Confirmar o pedido pago | - | Pending |
| PAGA-32 | P1: Confirmar o pedido pago | - | Pending |
| PAGA-33 | P1: Confirmar o pedido pago | - | Pending |
| PAGA-34 | P1: Confirmar o pedido pago | - | Pending |
| PAGA-35 | P1: Confirmar o pedido pago | - | Pending |
| PAGA-36 | P1: Confirmar o pedido pago | - | Pending |
| PAGA-37 | P1: Confirmar o pedido pago | - | Pending |
| PAGA-38 | P1: Confirmar o pedido pago | - | Pending |
| PAGA-39 | P1: Confirmar o pedido pago | - | Pending |
| PAGA-40 | P1: Confirmar o pedido pago | - | Pending |
| PAGA-41 | P1: Ver a situação do pagamento ao voltar do Asaas | - | Pending |
| PAGA-42 | P1: Ver a situação do pagamento ao voltar do Asaas | - | Pending |
| PAGA-43 | P1: Ver a situação do pagamento ao voltar do Asaas | - | Pending |
| PAGA-44 | P1: Ver a situação do pagamento ao voltar do Asaas | - | Pending |
| PAGA-45 | P1: Ver a situação do pagamento ao voltar do Asaas | - | Pending |
| PAGA-46 | P1: Ver a situação do pagamento ao voltar do Asaas | - | Pending |
| PAGA-47 | P1: Ver a situação do pagamento ao voltar do Asaas | - | Pending |
| PAGA-48 | P1: Ver a situação do pagamento ao voltar do Asaas | - | Pending |
| PAGA-49 | P1: Ver a situação do pagamento ao voltar do Asaas | - | Pending |
| PAGA-50 | P1: Ver a situação do pagamento ao voltar do Asaas | - | Pending |
| PAGA-51 | P1: Ver a situação do pagamento ao voltar do Asaas | - | Pending |
| PAGA-52 | P1: Ver a situação do pagamento ao voltar do Asaas | - | Pending |
| PAGA-53 | P1: Ver a situação do pagamento ao voltar do Asaas | - | Pending |
| PAGA-54 | P1: Ver a situação do pagamento ao voltar do Asaas | - | Pending |
| PAGA-55 | P1: Ver a situação do pagamento ao voltar do Asaas | - | Pending |
| PAGA-56 | P1: Ver a situação do pagamento ao voltar do Asaas | - | Pending |
| PAGA-57 | P1: Ver a situação do pagamento ao voltar do Asaas | - | Pending |
| PAGA-58 | P1: Ver a situação do pagamento ao voltar do Asaas | - | Pending |
| PAGA-59 | P1: Ver a situação do pagamento ao voltar do Asaas | - | Pending |
| PAGA-60 | P1: Resolver o Pix que chega depois do prazo | - | Pending |
| PAGA-61 | P1: Resolver o Pix que chega depois do prazo | - | Pending |
| PAGA-62 | P1: Resolver o Pix que chega depois do prazo | - | Pending |
| PAGA-63 | P1: Resolver o Pix que chega depois do prazo | - | Pending |
| PAGA-64 | P1: Resolver o Pix que chega depois do prazo | - | Pending |
| PAGA-65 | P1: Resolver o Pix que chega depois do prazo | - | Pending |
| PAGA-66 | P1: Resolver o Pix que chega depois do prazo | - | Pending |
| PAGA-67 | P1: Resolver o Pix que chega depois do prazo | - | Pending |
| PAGA-68 | P1: Resolver o Pix que chega depois do prazo | - | Pending |
| PAGA-69 | P1: Resolver o Pix que chega depois do prazo | - | Pending |
| PAGA-70 | P1: Resolver o Pix que chega depois do prazo | - | Pending |
| PAGA-71 | P1: Recusar pagamento com valor diferente | - | Pending |
| PAGA-72 | P1: Recusar pagamento com valor diferente | - | Pending |
| PAGA-73 | P1: Recusar pagamento com valor diferente | - | Pending |
| PAGA-74 | P1: Recusar pagamento com valor diferente | - | Pending |
| PAGA-75 | P1: Recusar pagamento com valor diferente | - | Pending |
| PAGA-76 | P1: Recusar pagamento com valor diferente | - | Pending |
| PAGA-77 | P1: Recusar pagamento com valor diferente | - | Pending |
| PAGA-78 | P1: Devolver o dinheiro uma única vez | - | Pending |
| PAGA-79 | P1: Devolver o dinheiro uma única vez | - | Pending |
| PAGA-80 | P1: Devolver o dinheiro uma única vez | - | Pending |
| PAGA-81 | P1: Devolver o dinheiro uma única vez | - | Pending |
| PAGA-82 | P1: Devolver o dinheiro uma única vez | - | Pending |
| PAGA-83 | P1: Devolver o dinheiro uma única vez | - | Pending |
| PAGA-84 | P1: Devolver o dinheiro uma única vez | - | Pending |
| PAGA-85 | P1: Devolver o dinheiro uma única vez | - | Pending |
| PAGA-86 | P1: Devolver o dinheiro uma única vez | - | Pending |
| PAGA-87 | P1: Devolver o dinheiro uma única vez | - | Pending |
| PAGA-88 | P1: Devolver o dinheiro uma única vez | - | Pending |
| PAGA-89 | P1: Devolver o dinheiro uma única vez | - | Pending |
| PAGA-90 | P2: Perceber dinheiro sem solução | - | Pending |
| PAGA-91 | P2: Perceber dinheiro sem solução | - | Pending |
| PAGA-92 | P2: Perceber dinheiro sem solução | - | Pending |
| PAGA-93 | P2: Perceber dinheiro sem solução | - | Pending |
| PAGA-94 | Edge Cases | - | Pending |
| PAGA-95 | Edge Cases | - | Pending |
| PAGA-96 | Edge Cases | - | Pending |
| PAGA-97 | Edge Cases | - | Pending |
| PAGA-98 | P1: Pagar na página do Asaas | - | Pending |
| PAGA-99 | P1: Pagar na página do Asaas | - | Pending |
| PAGA-100 | P1: Confirmar o pedido pago | - | Pending |
| PAGA-101 | P1: Ver a situação do pagamento ao voltar do Asaas | - | Pending |
| PAGA-102 | P1: Ver a situação do pagamento ao voltar do Asaas | - | Pending |
| PAGA-103 | P1: Ver a situação do pagamento ao voltar do Asaas | - | Pending |
| PAGA-104 | P1: Ver a situação do pagamento ao voltar do Asaas | - | Pending |
| PAGA-105 | P1: Ver a situação do pagamento ao voltar do Asaas | - | Pending |
| PAGA-106 | P1: Ver a situação do pagamento ao voltar do Asaas | - | Pending |
| PAGA-107 | P1: Ver a situação do pagamento ao voltar do Asaas | - | Pending |
| PAGA-108 | P1: Ver a situação do pagamento ao voltar do Asaas | - | Pending |
| PAGA-109 | P1: Resolver o Pix que chega depois do prazo | - | Pending |
| PAGA-110 | P1: Devolver o dinheiro uma única vez | - | Pending |
| PAGA-111 | P1: Devolver o dinheiro uma única vez | - | Pending |
| PAGA-112 | P1: Devolver o dinheiro uma única vez | - | Pending |
| PAGA-113 | P1: Devolver o dinheiro uma única vez | - | Pending |
| PAGA-114 | Edge Cases | - | Pending |
| PAGA-115 | Edge Cases | - | Pending |
| PAGA-116 | Edge Cases | - | Pending |
| PAGA-117 | P1: Ver a situação do pagamento ao voltar do Asaas | - | Pending |
| PAGA-118 | P1: Ver a situação do pagamento ao voltar do Asaas | - | Pending |
| PAGA-119 | Edge Cases | - | Pending |

**Coverage:** 119 total, 0 mapped to tasks, 119 unmapped (a fase Tasks ainda não começou)

---

## Differences from the source

| Source shows | Product shows | Confirmed |
| --- | --- | --- |
| `estado-vitrine-pago-com-atraso`: botão "Falar com a loja" sem destino definido | O botão abre o WhatsApp da loja com o número do pedido | y - AD-003 |
| `vitrine-06b-pagamento-confirmado`: "As flores da Célia estão garantidas." | "As flores de Célia estão garantidas." ou "Suas flores estão garantidas." | y - AD-024 |
| `estado-vitrine-pago-com-atraso`: "O horário já tinha sido preenchido." | "O horário não estava mais disponível." | y - AD-024 |
| As três capturas não mostram o nome da loja | Nome da loja em texto | y - AD-024 |

## Sources

- `docs/product/REQUIREMENTS.md` e `USER_STORIES.md` - RF-15, RF-16, RN-10, RN-13, RN-14, RN-20, RN-21 e US-09
- `docs/architecture/ADR/0005-payments-asaas.md` - Asaas Checkout, consulta antes de confirmar e pontos a confirmar no sandbox
- `docs/architecture/ADR/0007-postgres-outbox.md` - tarefas com entrega ao menos uma vez
- `docs/architecture/SYSTEM_DESIGN.md`, seções 4 a 9, e `DATABASE_DESIGN.md`, seções 4, 5 e 7 - fluxos, falhas e estados do pagamento
- ![vitrine-06a-pagamento-em-confirmacao](captures/vitrine-06a-pagamento-em-confirmacao.png) - binding - volta do Asaas com o pagamento em confirmação
- ![vitrine-06b-pagamento-confirmado](captures/vitrine-06b-pagamento-confirmado.png) - binding - volta do Asaas com o pedido confirmado, em entrega
- ![estado-vitrine-pago-com-atraso](captures/estado-vitrine-pago-com-atraso.png) - binding - Pix pago depois do prazo e sem vaga, com estorno solicitado

---

## Success Criteria

- [ ] Em um teste com avisos duplicados, atrasados, perdidos e fora de ordem, 100% dos pagamentos aprovados terminam em `confirmed` ou com estorno solicitado.
- [ ] Nenhuma cobrança do teste tem mais de um estorno no Asaas.
- [ ] A compra completa funciona com o sandbox real, e cada ponto de "Confirmar no sandbox" tem resultado anotado.
- [ ] As páginas de pagamento passam no axe sem violações de nível AA.
