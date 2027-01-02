# Acompanhamento do pedido Specification

**Approved**: 2027-01-02 - user: "sim, aprovo a spec, pode montar o plano"

A aprovação vale para a primeira entrega, descrita em "Entregas".

## Problem Statement

Depois de pagar, o cliente não tem login e não sabe como anda o pedido. Sem um lugar para consultar, ele liga para a loja no meio da produção. Esta feature entrega uma página com link secreto e os e-mails que o sistema envia por conta própria.

## Goals

- [ ] O cliente vê itens, horário e situação do pedido só com o link, sem login.
- [ ] Todo pedido confirmado, cancelado pelo sistema ou com estorno concluído gera um e-mail ao comprador com o link.
- [ ] Um link alterado não revela nada, nem que o pedido existe.

## Out of Scope

| Feature | Reason |
| --- | --- |
| Situações de pagamento em confirmação na volta do Asaas e Pix atrasado | São de `pagamento-asaas`, em `/loja/[slug]/pagamento/[token]` |
| E-mail de cancelamento feito pela loja | É de `pedidos-do-dia` |
| Outbox, worker, novas tentativas e serviço de envio de e-mail | São de `equipe-e-senha` (AD-011) |
| Página que muda sozinha quando a loja avança o pedido | Tempo real é da v1.2 (ROADMAP) |
| E-mail quando a reserva expira sem pagamento | O RF-22 prevê só confirmação, saída para entrega, cancelamento e estorno concluído |
| Cliente cancelar ou alterar o pedido pela página | Nenhum requisito prevê; ele fala com a loja |

---

## Assumptions & Open Questions

| Assumption / decision | Chosen default | Rationale | Confirmed? |
| --- | --- | --- | --- |
| Validade do link do pedido | Não vence na v1.0 | AD-024, item 60 | y |
| Página do pedido com a loja despublicada | Continua abrindo | AD-015, RN-27 | y |
| O que o cliente vê com o estorno em `refund_failed` | "Estorno falhou" com "Falar com a loja" | AD-024, item 55 | y |
| E-mail quando o estorno é concluído | Enviar em todo estorno. `pagamento-asaas` agenda, e esta spec define o conteúdo | AD-024, item 54, e RF-22 | y |
| Nome da loja na página | Mostrar em texto | AD-024, item 11 | y |
| Frase "Algo mudou? Fale com a loja antes de sair para entrega." | Só em entrega ainda não despachada; o botão aparece sempre | AD-024, item 12 | y |
| Situações sem captura: `confirmed`, `ready`, `out_for_delivery`, `completed` e `cancelled` | Mesma composição da captura, com o componente Situacao e a linha do tempo do design system | AD-010: telas sem imagem são descritas pelo comportamento | y |
| Partes feitas agora | Página, WhatsApp, dois e-mails e tela de pedido confirmado. Cancelamento e estorno ficam com `pagamento-asaas` | AD-060 | y |
| Frase "Enviamos aqui o link para acompanhar o pedido." na simulação | Volta a aparecer | AD-061 | y |
| Títulos e frases das situações sem captura | Os da tabela em "Textos de cada situação" | AD-062 | y |
| Mudança do pedido pelo link na simulação | "Simular pagamento aprovado" é a única, e só existe com o pagamento simulado | AD-057 | y |

**Open questions:** none - all resolved or logged above.

---

## Entregas

| Entrega | O que tem | Critérios |
| --- | --- | --- |
| **1, agora** | Página do pedido, "Falar com a loja", e-mails de confirmação e de saída para entrega, tela de pedido confirmado | ACOM-01 a ACOM-11, ACOM-13 a ACOM-32, ACOM-37 a ACOM-44, ACOM-48 a ACOM-58 |
| Com `pagamento-asaas` | Situação "Cancelado" e e-mails de cancelamento e de estorno | ACOM-12, ACOM-33 a ACOM-36, ACOM-45 a ACOM-47 |

Na primeira entrega, os critérios que citam também `cancelled` valem para as outras situações (ACOM-24, ACOM-44).

---

## User Stories

### P1: Ver o andamento pelo link ⭐ MVP

**User Story**: Como cliente, quero abrir um link com o andamento para não precisar ligar para a loja.

**Why P1**: É a única forma de o cliente acompanhar, já que não há login. Atende RF-18, US-10, RN-01, RNF-04.

**Acceptance Criteria**:

1. WHEN o cliente abre `/pedido/[token]` de um pedido em `in_preparation` THEN a web SHALL mostrar a tela de `.specs/features/acompanhamento/captures/vitrine-07-acompanhamento.png`. `ACOM-01` (RF-18, US-10) Substituído por MARC-72 e MARC-73 (marca-da-loja).
2. WHEN o cliente abre `/pedido/[token]` de um pedido em `confirmed`, `ready`, `out_for_delivery` ou `completed` THEN a web SHALL mostrar a situação atual com o texto do componente Situacao, o número do pedido, o dia, o horário, os itens e o total pago. `ACOM-02` (RF-18, US-10)
3. WHERE o pedido é para entrega, a web SHALL mostrar as etapas "Pagamento confirmado", "Em preparo", "Pronto", "Saiu para entrega" e "Entregue", nessa ordem. `ACOM-03` (RF-18, RN-17)
4. WHERE o pedido é para retirada, a web SHALL mostrar as etapas "Pagamento confirmado", "Em preparo", "Pronto para retirar" e "Retirado", nessa ordem. `ACOM-04` (RF-18, RN-17)
5. The web SHALL mostrar data e hora em cada etapa concluída e na atual, no fuso da loja. `ACOM-05` (RNF-10)
6. The web SHALL marcar só a etapa atual com `aria-current="step"`. `ACOM-06` (RNF-07)
7. WHERE o pedido é para entrega, a web SHALL mostrar o nome do destinatário e o bairro, sem rua, número, complemento, CEP ou telefone. `ACOM-07` (RNF-06, US-10)
8. WHERE o pedido é para retirada, a web SHALL mostrar o endereço de retirada da loja. `ACOM-08` (RF-18)
9. WHEN um item tem mensagem de cartão THEN a web SHALL mostrar que há cartão, sem mostrar o texto da mensagem. `ACOM-09` (RNF-06)
10. WHEN um item tem mais de uma unidade THEN a web SHALL mostrar a quantidade ao lado do nome. `ACOM-10` (US-10)
11. The web SHALL mostrar o nome e o preço dos itens como estavam na compra, mesmo que o produto tenha mudado. `ACOM-11` (RN-11)
12. WHEN o pedido está em `cancelled` THEN a web SHALL mostrar a situação "Cancelado", ao lado a situação do estorno ("Estorno solicitado", "Estorno concluído" ou "Estorno falhou") e o valor do estorno. `ACOM-12` (RF-18, RF-21, AD-024)
13. WHEN o pedido está em `pending_payment` ou `expired` THEN a web SHALL levar o cliente à página de pagamento do mesmo pedido, em `pagamento-asaas`. `ACOM-13` (RF-18)
14. IF o token foi alterado, está incompleto ou não existe THEN a web SHALL responder 404 com a página não encontrada, sem citar pedido ou loja. `ACOM-14` (US-10, RN-01)
15. The banco SHALL guardar só o hash do token do pedido. `ACOM-15` (RNF-04)
16. The página do pedido SHALL pedir aos buscadores que não a indexem. `ACOM-16` (RNF-06)
17. WHEN o cliente sai da página por um link externo THEN a web SHALL omitir o endereço de origem, que contém o token. `ACOM-17` (RNF-04)
18. The api SHALL aceitar esse link só para leitura, com a única exceção da aprovação simulada do pagamento. `ACOM-18` (RF-18, AD-057)
19. IF a busca do pedido falha por erro no servidor ou falta de conexão THEN a web SHALL dizer que não conseguiu carregar o pedido e oferecer nova tentativa. `ACOM-19` (RNF-07)
20. WHILE a busca está em andamento, a web SHALL mostrar o componente de carregamento do design system. `ACOM-20` (RNF-07)
21. WHILE a janela tem mais de 560 px de largura, a web SHALL manter o conteúdo em uma coluna central de até 560 px. `ACOM-21` (RNF-07) Substituído por MARC-48 e MARC-49 (marca-da-loja).
22. The web SHALL mostrar o nome da loja em texto na página do pedido. `ACOM-40` (AD-002, AD-024) Substituído por MARC-70 (marca-da-loja).
23. The link do pedido SHALL continuar abrindo o pedido sem prazo de validade na v1.0. `ACOM-41` (RF-18, AD-024)
24. WHILE a loja está despublicada, a web SHALL continuar abrindo `/pedido/[token]`. `ACOM-42` (RN-27, AD-015)
25. WHEN o cliente abre `/pedido/[token]` THEN a web SHALL mostrar o título e a frase da tabela "Textos de cada situação" para aquela situação e forma de receber. `ACOM-58` (RF-18, AD-062)

**Textos de cada situação**

| Situação | Título | Frase na entrega | Frase na retirada |
| --- | --- | --- | --- |
| `confirmed` | Seu pedido está confirmado | A entrega chega sexta, 7 de maio, entre 10h e 12h. | Retire sexta, 7 de maio, entre 10h e 12h. |
| `in_preparation` | Estamos montando seus arranjos | A entrega sai para chegar sexta, 7 de maio, entre 10h e 12h. | Retire sexta, 7 de maio, entre 10h e 12h. |
| `ready` | Seus arranjos estão prontos; na retirada, "Seus arranjos estão prontos para retirar" | A entrega sai para chegar sexta, 7 de maio, entre 10h e 12h. | Retire sexta, 7 de maio, entre 10h e 12h. |
| `out_for_delivery` | Suas flores saíram para entrega | A entrega chega sexta, 7 de maio, entre 10h e 12h. | Não existe |
| `completed` | Seu pedido foi entregue; na retirada, "Seu pedido foi retirado" | Obrigado por comprar na Casa Jacinta. | Obrigado por comprar na Casa Jacinta. |

No dia do pedido, "hoje" entra no lugar da data (ACOM-39).

**Independent Test**: abrir o link de um pedido em preparo sem login; trocar um caractere do token e receber 404.

---

### P1: Falar com a loja ⭐ MVP

**User Story**: Como cliente, quero chamar a loja pelo WhatsApp para resolver uma mudança sem procurar o contato.

**Why P1**: É o único canal com a loja (AD-003). Atende RF-18.

**Acceptance Criteria**:

1. WHEN o cliente toca em "Falar com a loja" THEN a web SHALL abrir uma conversa no WhatsApp com o telefone atual da loja, no formato internacional com o código 55. `ACOM-22` (RF-18, AD-003)
2. The conversa SHALL abrir com um texto pronto que contém "pedido" e o número do pedido, sem token, endereço ou mensagem do cartão. `ACOM-23` (AD-003, RNF-06)
3. WHILE o pedido está em qualquer situação mostrada em `/pedido/[token]`, a web SHALL manter o botão "Falar com a loja". `ACOM-24` (RF-18)
4. WHEN a loja muda o telefone em Configurações THEN a web SHALL usar o número novo na próxima abertura da página. `ACOM-25` (RF-05, AD-002)
5. WHERE o pedido é para entrega, WHILE está em `confirmed`, `in_preparation` ou `ready`, a web SHALL mostrar "Algo mudou? Fale com a loja antes de sair para entrega." `ACOM-43` (RF-18, AD-024)
6. IF o pedido é para retirada, ou está em `out_for_delivery`, `completed` ou `cancelled`, THEN a web SHALL omitir essa frase. `ACOM-44` (RF-18, AD-024)

**Independent Test**: tocar no botão no celular e no computador e ver a conversa com o número da loja e o número do pedido escrito.

---

### P1: Receber a confirmação por e-mail ⭐ MVP

**User Story**: Como cliente, quero receber o link do pedido por e-mail para voltar a ele quando quiser.

**Why P1**: O e-mail é o que leva o link ao cliente. Atende RF-22, US-10.

**Acceptance Criteria**:

1. WHEN o pedido passa a `confirmed`, no prazo ou com atraso, THEN o worker SHALL enviar ao e-mail do comprador uma mensagem com número do pedido, nome da loja, itens, dia, horário, entrega ou retirada, total pago e link `/pedido/[token]`. `ACOM-26` (RF-22, US-10)
2. The sistema SHALL enviar os e-mails do pedido só ao comprador, nunca ao destinatário. `ACOM-27` (RF-22)
3. The sistema SHALL refazer o link no momento do envio, sem gravar o token na tarefa nem nos logs. `ACOM-28` (RNF-04, RNF-06)
4. IF o pedido já está em `cancelled` quando a tarefa é executada THEN o worker SHALL encerrar a tarefa sem enviar a confirmação. `ACOM-29` (RF-22, RN-17)
5. IF o envio falha THEN o worker SHALL manter a situação do pedido e tentar de novo com espera crescente. `ACOM-30` (RF-22)
6. IF o limite de tentativas acaba THEN o worker SHALL gerar um alerta com o ID da tarefa, sem o e-mail do cliente. `ACOM-31` (RNF-06)
7. IF uma tarefa de e-mail já marcada como concluída é encontrada de novo THEN o worker SHALL encerrá-la sem enviar outra mensagem. `ACOM-32` (RF-22)

**Independent Test**: confirmar um pedido no ambiente local, ver um e-mail no Mailpit e abrir o link dele.

---

### P1: Saber que o pedido saiu para entrega ⭐ MVP

**User Story**: Como cliente, quero ser avisado quando o pedido sair para entrega para combinar com quem recebe.

**Why P1**: É o aviso que o cliente mais espera. Atende RF-22. Entrega os critérios PEDI-46 a PEDI-48 de `pedidos-do-dia`.

**Acceptance Criteria**:

1. WHEN o pedido passa a `out_for_delivery` THEN a api SHALL agendar, na mesma transação, um único e-mail ao comprador. `ACOM-55` (RF-22, PEDI-46)
2. The e-mail de saída para entrega SHALL conter o número do pedido, o nome da loja, o horário combinado e o link `/pedido/[token]`. `ACOM-56` (RF-22, PEDI-47)
3. IF o envio desse e-mail falha THEN o worker SHALL manter a situação do pedido e tentar de novo. `ACOM-57` (RF-22, PEDI-48)

**Independent Test**: marcar uma entrega como saída no painel e ver um e-mail no Mailpit.

---

### P1: Ver o pedido confirmado depois de pagar ⭐ MVP

**User Story**: Como cliente, quero ver o resumo do pedido assim que o pagamento é aprovado para saber que deu certo e como acompanhar.

**Why P1**: É a passagem da compra para o acompanhamento. Atende RF-16, RF-18. Entrega os critérios PAGA-50 a PAGA-53 e PAGA-55 de `pagamento-asaas` e substitui a tela simples de PEDI-112.

**Acceptance Criteria**:

1. WHEN o pedido está em `confirmed` THEN a página de pagamento SHALL mostrar a tela de `.specs/features/acompanhamento/captures/vitrine-06b-pagamento-confirmado.png`, com as mudanças de "Differences from the source". `ACOM-48` (RF-16, PAGA-50) Substituído por MARC-68 e MARC-69 (marca-da-loja).
2. WHERE o pedido é para retirada, WHEN está em `confirmed` a web SHALL mostrar nessa tela o dia, o horário e o endereço de retirada da loja, sem a linha "Entrega" nos valores. `ACOM-49` (RF-16, PAGA-51)
3. WHEN o cliente toca em "Acompanhar pedido" THEN a web SHALL abrir `/pedido/[token]` do mesmo pedido. `ACOM-50` (RF-18, PAGA-52)
4. WHEN o cliente toca em "Voltar para a loja" THEN a web SHALL abrir `/loja/[slug]`. `ACOM-51` (RF-10, PAGA-53)
5. WHEN a página de pagamento encontra o pedido em `in_preparation`, `ready`, `out_for_delivery` ou `completed` THEN a web SHALL levar o cliente a `/pedido/[token]`. `ACOM-52` (RF-18, PAGA-55)
6. WHILE o pagamento é simulado, a tela de pedido confirmado SHALL mostrar "Pagamento simulado. Nada foi cobrado." `ACOM-53` (AD-057)
7. The etapa "Seus dados" SHALL mostrar "Enviamos aqui o link para acompanhar o pedido." abaixo do e-mail, também com o pagamento simulado. `ACOM-54` (AD-061)

**Independent Test**: simular o pagamento de uma entrega e de uma retirada, ver o resumo de cada uma e chegar ao acompanhamento pelo botão.

---

### P1: Saber que o sistema cancelou o pedido ⭐ MVP

**User Story**: Como cliente, quero ser avisado quando o sistema cancelar meu pedido pago para saber que o dinheiro volta.

**Why P1**: O cliente pagou e pode já ter fechado a página. Atende RF-22, RN-14, RN-21.

**Acceptance Criteria**:

1. WHEN o sistema cancela um pedido com motivo `paid_too_late` THEN o worker SHALL enviar ao comprador um e-mail que diz que o Pix chegou depois do prazo, que o pedido foi cancelado e que a devolução foi solicitada. `ACOM-33` (RF-22, RN-14)
2. WHEN o sistema cancela um pedido com motivo `amount_mismatch` THEN o worker SHALL enviar ao comprador um e-mail que diz que o valor recebido é diferente do total, que o pedido foi cancelado e que a devolução foi solicitada. `ACOM-34` (RF-22, RN-21)
3. The e-mail de cancelamento SHALL conter o número do pedido, o nome da loja, o valor recebido que será devolvido e o link `/pedido/[token]`. `ACOM-35` (RF-22)
4. IF o pedido foi cancelado com motivo `owner_request` THEN o worker SHALL deixar o envio para a regra de `pedidos-do-dia`, resultando em um único e-mail de cancelamento. `ACOM-36` (RF-22)

**Independent Test**: provocar um pagamento atrasado sem vaga e outro com valor diferente e ver no Mailpit um e-mail para cada, com o motivo certo.

---

### P1: Saber que o dinheiro voltou ⭐ MVP

**User Story**: Como cliente, quero ser avisado quando o estorno for concluído para conferir minha conta.

**Why P1**: A tela do Pix atrasado promete esse aviso, e o cliente pode já ter fechado a página. Atende RF-22, RF-21.

**Acceptance Criteria**:

1. WHEN o pagamento passa a `refunded` THEN o worker SHALL enviar ao comprador um único e-mail de estorno concluído, tanto em cancelamento pelo sistema quanto pela loja. `ACOM-45` (RF-22, AD-024)
2. The e-mail de estorno concluído SHALL conter o número do pedido, o nome da loja, o valor devolvido e o link `/pedido/[token]`. `ACOM-46` (RF-22, AD-024)
3. WHILE o pagamento está em `refund_pending` ou `refund_failed`, o sistema SHALL reter esse e-mail. `ACOM-47` (RF-22)

**Independent Test**: com o provedor falso, concluir o estorno de um pedido cancelado pela loja e de um cancelado pelo sistema e ver no Mailpit um e-mail para cada.

---

## Edge Cases

- IF o produto de um item foi arquivado ou perdeu a foto THEN a web SHALL mostrar o item com o nome da compra e um espaço neutro no lugar da foto. `ACOM-37` (RN-11)
- IF o comprador digitou um e-mail que não existe THEN o sistema SHALL manter o pedido e a página funcionando normalmente. `ACOM-38` (RF-22)
- WHEN o horário do pedido é no dia atual da loja THEN a web SHALL escrever "hoje" no lugar da data. `ACOM-39` (RNF-10)

## Implicit-Requirement Dimensions

| Dimension | Coverage |
| --- | --- |
| Input validation & bounds | ACOM-14 |
| Failure / partial-failure states | ACOM-19, ACOM-30, ACOM-38, ACOM-57 |
| Idempotency / retry / duplicate handling | ACOM-32, ACOM-36, ACOM-45, ACOM-55. Em uma queda rara entre enviar e registrar, um e-mail repetido é aceito (ADR 0007) |
| Auth boundaries & rate limits | ACOM-14, ACOM-18, ACOM-15. Limite de tentativas: N/A because o RNF-05 não inclui esta página e o token não pode ser adivinhado na prática |
| Concurrency / ordering | ACOM-29 |
| Data lifecycle / expiry | ACOM-41. Apagar dados antigos: N/A because o prazo de retenção está em aberto em REQUIREMENTS, seção 6 |
| Observability | ACOM-31, ACOM-28 |
| External-dependency failure | ACOM-30. WhatsApp: N/A because é só um link, sem API (AD-003) |
| State-transition integrity | ACOM-18, ACOM-13, ACOM-29, ACOM-52 |

---

## Requirement Traceability

| Requirement ID | Story | Phase | Status |
| --- | --- | --- | --- |
| ACOM-01 | P1: Ver o andamento pelo link | T6 | Verified |
| ACOM-02 | P1: Ver o andamento pelo link | T6 | Verified |
| ACOM-03 | P1: Ver o andamento pelo link | T5 | Verified |
| ACOM-04 | P1: Ver o andamento pelo link | T5 | Verified |
| ACOM-05 | P1: Ver o andamento pelo link | T6 | Verified |
| ACOM-06 | P1: Ver o andamento pelo link | T6 | Verified |
| ACOM-07 | P1: Ver o andamento pelo link | T6 | Verified |
| ACOM-08 | P1: Ver o andamento pelo link | T6 | Verified |
| ACOM-09 | P1: Ver o andamento pelo link | T6 | Verified |
| ACOM-10 | P1: Ver o andamento pelo link | T6 | Verified |
| ACOM-11 | P1: Ver o andamento pelo link | T1 | Verified |
| ACOM-12 | P1: Ver o andamento pelo link | - | Later |
| ACOM-13 | P1: Ver o andamento pelo link | T6 | Verified |
| ACOM-14 | P1: Ver o andamento pelo link | T6 | Verified |
| ACOM-15 | P1: Ver o andamento pelo link | T1 | Verified |
| ACOM-16 | P1: Ver o andamento pelo link | T6 | Verified |
| ACOM-17 | P1: Ver o andamento pelo link | T6 | Verified |
| ACOM-18 | P1: Ver o andamento pelo link | T1 | Verified |
| ACOM-19 | P1: Ver o andamento pelo link | T6 | Verified |
| ACOM-20 | P1: Ver o andamento pelo link | T6 | Verified |
| ACOM-21 | P1: Ver o andamento pelo link | T6 | Verified |
| ACOM-22 | P1: Falar com a loja | T6 | Verified |
| ACOM-23 | P1: Falar com a loja | T5 | Verified |
| ACOM-24 | P1: Falar com a loja | T6 | Verified |
| ACOM-25 | P1: Falar com a loja | T1 | Verified |
| ACOM-26 | P1: Receber a confirmação por e-mail | T3 | Verified |
| ACOM-27 | P1: Receber a confirmação por e-mail | T3 | Verified |
| ACOM-28 | P1: Receber a confirmação por e-mail | T3 | Verified |
| ACOM-29 | P1: Receber a confirmação por e-mail | T2 | Verified |
| ACOM-30 | P1: Receber a confirmação por e-mail | T3 | Verified |
| ACOM-31 | P1: Receber a confirmação por e-mail | T3 | Verified |
| ACOM-32 | P1: Receber a confirmação por e-mail | T3 | Verified |
| ACOM-33 | P1: Saber que o sistema cancelou o pedido | - | Later |
| ACOM-34 | P1: Saber que o sistema cancelou o pedido | - | Later |
| ACOM-35 | P1: Saber que o sistema cancelou o pedido | - | Later |
| ACOM-36 | P1: Saber que o sistema cancelou o pedido | - | Later |
| ACOM-37 | Edge Cases | T6 | Verified |
| ACOM-38 | Edge Cases | T3 | Verified |
| ACOM-39 | Edge Cases | T5 | Verified |
| ACOM-40 | P1: Ver o andamento pelo link | T6 | Verified |
| ACOM-41 | P1: Ver o andamento pelo link | T1 | Verified |
| ACOM-42 | P1: Ver o andamento pelo link | T1 | Verified |
| ACOM-43 | P1: Falar com a loja | T5 | Verified |
| ACOM-44 | P1: Falar com a loja | T5 | Verified |
| ACOM-45 | P1: Saber que o dinheiro voltou | - | Later |
| ACOM-46 | P1: Saber que o dinheiro voltou | - | Later |
| ACOM-47 | P1: Saber que o dinheiro voltou | - | Later |
| ACOM-48 | P1: Ver o pedido confirmado depois de pagar | T7 | Verified |
| ACOM-49 | P1: Ver o pedido confirmado depois de pagar | T7 | Verified |
| ACOM-50 | P1: Ver o pedido confirmado depois de pagar | T7 | Verified |
| ACOM-51 | P1: Ver o pedido confirmado depois de pagar | T7 | Verified |
| ACOM-52 | P1: Ver o pedido confirmado depois de pagar | T7 | Verified |
| ACOM-53 | P1: Ver o pedido confirmado depois de pagar | T7 | Verified |
| ACOM-54 | P1: Ver o pedido confirmado depois de pagar | T8 | Verified |
| ACOM-55 | P1: Saber que o pedido saiu para entrega | T4 | Verified |
| ACOM-56 | P1: Saber que o pedido saiu para entrega | T4 | Verified |
| ACOM-57 | P1: Saber que o pedido saiu para entrega | T4 | Verified |
| ACOM-58 | P1: Ver o andamento pelo link | T5 | Verified |

**Coverage:** 58 total, 50 na primeira entrega e em tarefas, 8 para depois (ver "Entregas")

---

## Differences from the source

| Source shows | Product shows | Confirmed |
| --- | --- | --- |
| Botão "Falar com a loja" sem destino definido | O botão abre o WhatsApp da loja com o número do pedido | y - AD-003 |
| A página não mostra o nome da loja | Nome da loja em texto | y - AD-024 |
| "Algo mudou? Fale com a loja antes de sair para entrega." sem condição | A frase aparece só em entrega ainda não despachada | y - AD-024 |
| `vitrine-06b-pagamento-confirmado`: "As flores da Célia estão garantidas." | "As flores de Célia estão garantidas.", ou "Suas flores estão garantidas." quando o comprador é quem recebe | y - AD-024 |
| `vitrine-06b-pagamento-confirmado` não mostra o nome da loja | Nome da loja em texto | y - AD-024 |
| `vitrine-06b-pagamento-confirmado` não fala em simulação | Aviso "Pagamento simulado. Nada foi cobrado." enquanto o pagamento é simulado | y - AD-057 |
| `vitrine-06b-pagamento-confirmado` mostra o e-mail inteiro do comprador | Parte do e-mail, como "ra•••@exemplo.com" | y - AD-063 |

## Sources

- `docs/product/REQUIREMENTS.md` e `USER_STORIES.md` - RF-18, RF-22, RN-14, RN-21 e US-10
- `docs/architecture/SYSTEM_DESIGN.md`, seções 5 a 9, e ADR 0007 - outbox, falhas e link com token
- `docs/design/design-system/componentes/LinhaDoTempo.md` e `Situacao.md` - etapas da entrega e da retirada e textos das situações
- ![vitrine-07-acompanhamento](captures/vitrine-07-acompanhamento.png) - binding - página do pedido em preparo, com entrega
- ![vitrine-06b-pagamento-confirmado](captures/vitrine-06b-pagamento-confirmado.png) - binding - pedido confirmado, em entrega

---

## Success Criteria

- [ ] O cliente chega do e-mail à situação do pedido com um toque, sem login.
- [ ] 100% dos links alterados no teste respondem 404 com a mesma página.
- [ ] Cada pedido do teste ponta a ponta gera um e-mail de confirmação ou um de cancelamento pelo sistema, com o motivo certo.
- [ ] A página passa no axe sem violações de nível AA.
