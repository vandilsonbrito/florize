# Pedidos do dia Specification

**Approved**: 2027-01-01 - user: "sim"

A aprovação vale para a primeira entrega, descrita em "Entregas".

## Problem Statement

A equipe precisa saber o que montar em cada horário e em que ponto está cada pedido, muitas vezes com duas pessoas mexendo ao mesmo tempo. Sem uma lista única, um arranjo é esquecido ou feito duas vezes. Quando a loja não pode atender um pedido pago, precisa cancelar e devolver o dinheiro sem sair do painel.

## Goals

- [ ] A equipe vê todos os pedidos de uma data, por horário, com a próxima ação de cada um.
- [ ] Nenhuma mudança feita sobre uma tela antiga é aplicada.
- [ ] Só `owner` cancela, e o estorno é sempre integral, com a falha visível e a nova tentativa disponível.

## Out of Scope

| Feature | Reason |
| --- | --- |
| Execução do estorno no Asaas | É de `pagamento-asaas`. Aqui fica o pedido de estorno e a situação dele |
| Página do cliente e e-mails de confirmação, de cancelamento automático e de estorno concluído | São de `acompanhamento` |
| Menu do painel, sessão e tela "sem permissão" | São de `cadastro-e-login` |
| Mudar capacidade, bloquear horário e fechar data | É de `agenda-e-capacidade` |
| Lista que muda sozinha quando outra pessoa age | Tempo real é da v1.2 (ROADMAP) |
| Voltar o pedido a uma situação anterior, inclusive com "Desfazer" | A RN-17 só permite os caminhos do diagrama (AD-022) |
| Estorno parcial e cancelamento depois que o pedido saiu para entrega | RN-18 e RN-17 |
| Botão que abre o Asaas | Retirado (AD-009) |
| Buscar pedido por nome ou número | Nenhum requisito prevê |

---

## Assumptions & Open Questions

| Assumption / decision | Chosen default | Rationale | Confirmed? |
| --- | --- | --- | --- |
| Onde aparecem cancelados e expirados, e como descobrir um estorno que falhou em outra data | Filtro "Cancelados" fora de "Todos", com os dois, e aviso no topo para falhas de qualquer data | AD-023 | y |
| Nome do produto no resumo | Nome completo | AD-024, item 13 | y |
| Frase da tela de dia vazio | "Os pedidos aparecem aqui assim que são feitos." | AD-024, item 14 | y |
| Ação na linha do pedido que saiu para entrega | Botão "Concluir" | AD-024, item 15 | y |
| "Desfazer" depois de avançar a situação | Não existe; o aviso temporário só confirma | AD-022 | y |
| Texto do estorno com falha por saldo | "Tente de novo mais tarde." | AD-024, item 16 | y |
| Celular de quem recebe | Aparece no detalhe quando informado | AD-024, item 17 | y |
| Conteúdo da impressão | Ficha sem preços e cartão só com a mensagem | AD-024, item 62 | y |
| Quantos cartões imprimir quando o item tem quantidade 2 ou mais | Um cartão igual para cada arranjo | O item 38 pede um cartão em cada arranjo, e o 62 diz "um por item". Lendo "item" como arranjo, os dois são cumpridos | n - leitura que concilia os itens 38 e 62 |
| Ordem dentro do horário | O que falta fazer primeiro, depois o número. Pedidos sem pagamento ficam depois dos que têm trabalho a fazer, como na captura | AD-024, item 63 | y |
| Dia vazio já passado ou sem vagas | Sem a frase das vagas | AD-024, item 64 | y |
| Pedidos com a loja despublicada | Continuam no painel | AD-015, RN-27 | y |
| Quem vê o aviso de estorno com falha | `owner` e `staff`; só `owner` pode tentar de novo | A AD-023 não restringe o aviso, e os dois veem pedidos (REQUIREMENTS, seção 3) | y |

**Open questions:** none - all resolved or logged above.

---

## Entregas

| Entrega | O que tem | Critérios |
| --- | --- | --- |
| **1, agora** | Confirmar o pagamento na simulação, lista do dia, detalhe e avanço da situação | PEDI-01 a PEDI-45, PEDI-49 a PEDI-53, PEDI-85 a PEDI-89, PEDI-91, PEDI-94 a PEDI-98, PEDI-104 a PEDI-115 |
| Com `acompanhamento` | E-mail de saída para entrega, que leva a `/pedido/[token]`, uma página que ainda não existe. Feito em `acompanhamento`, como ACOM-55 a ACOM-57 | PEDI-46 a PEDI-48 |
| Com `pagamento-asaas` | Cancelar, estornar e avisar estorno com falha | PEDI-54 a PEDI-79, PEDI-90, PEDI-92, PEDI-93, PEDI-99 |
| Depois | Imprimir a ficha e o cartão | PEDI-80 a PEDI-84, PEDI-100 a PEDI-103 |

Na primeira entrega, os critérios que citam também cancelamento, estorno ou impressão valem só para a leitura e o avanço (PEDI-31, PEDI-32, PEDI-49, PEDI-104). Os botões "Cancelar pedido" e "Imprimir ficha e cartão" ainda não aparecem.

---

## User Stories

### P1: Confirmar o pagamento na simulação ⭐ MVP

**User Story**: Como visitante da demonstração, quero simular o pagamento aprovado para ver o pedido chegar à loja.

**Why P1**: Sem isso, todo pedido da demonstração expira e a loja não tem o que preparar. Atende RF-16, RN-10, RN-17, AD-053, AD-057.

**Acceptance Criteria**:

1. WHILE o pagamento é simulado, o pedido está em `pending_payment` e o prazo de pagamento não terminou, a web SHALL mostrar na página de pagamento o botão "Simular pagamento aprovado". `PEDI-105` (AD-057)
2. WHEN o cliente toca nesse botão THEN a api SHALL gravar na mesma transação o pedido em `confirmed`, o pagamento em `paid` e um registro no histórico com a situação anterior, a nova, o horário e o sistema como autor. `PEDI-106` (AD-057, RN-17)
3. WHEN o pedido passa a `confirmed` THEN a api SHALL manter as vagas que ele já ocupava, sem somar nem devolver. `PEDI-107` (RN-02, RN-03)
4. IF o pagamento não é simulado THEN a api SHALL responder 404 a essa ação, sem alterar o pedido. `PEDI-108` (AD-057, RN-13)
5. IF o pedido expirou, não tem página de pagamento ou o prazo de pagamento terminou THEN a api SHALL responder 409 a essa ação, sem alterar o pedido. `PEDI-109` (RN-10)
6. WHEN a confirmação é pedida de novo, em sequência ou ao mesmo tempo, THEN a api SHALL responder com sucesso e manter um só registro de confirmação no histórico. `PEDI-110` (RN-17)
7. WHEN a confirmação e a expiração disputam o mesmo pedido THEN o sistema SHALL aplicar só uma delas, e as vagas ocupadas do horário SHALL continuar iguais à soma dos pedidos que as ocupam. `PEDI-111` (RN-03, RN-10)
8. WHEN o pedido está em `confirmed` ou em uma situação posterior THEN a página de pagamento SHALL mostrar "Seu pedido está confirmado", o número, o total, "Pagamento simulado. Nada foi cobrado." enquanto for simulado, e "Voltar para a loja", e parar de consultar a api. `PEDI-112` (AD-057)
9. WHEN a página encontra pela primeira vez, naquele navegador, o pedido confirmado THEN a web SHALL esvaziar o carrinho daquela loja e apagar os dados do comprador e o horário escolhido. `PEDI-113` (AD-024, itens 52 e 58)
10. WHEN a página de um pedido que já foi mostrado como confirmado é aberta de novo THEN a web SHALL manter o carrinho que a pessoa montou depois. `PEDI-114` (AD-024, item 58)
11. IF a confirmação falha THEN a web SHALL manter a página de espera e dizer que não foi possível simular o pagamento. `PEDI-115` (RF-16)

**Independent Test**: comprar, tocar no botão e ver o pedido confirmado na lista do dia; deixar outro pedido vencer e ver que a ação é recusada.

---

### P1: Ver o que preparar no dia ⭐ MVP

**User Story**: Como funcionário, quero ver os pedidos do dia por horário para organizar a produção.

**Why P1**: É a tela de trabalho da loja. Atende RF-19, US-11, RN-01, RN-02, RNF-03.

**Acceptance Criteria**:

1. WHEN uma pessoa da equipe abre Pedidos THEN a web SHALL mostrar os pedidos da data atual, no fuso da loja, na tela de `.specs/features/pedidos-do-dia/captures/painel-02-pedidos-do-dia.png`, com as mudanças de "Differences from the source". `PEDI-01` (RF-19, US-11)
2. The web SHALL agrupar os pedidos pelo horário reservado, em ordem de início. `PEDI-02` (RF-19, US-11)
3. The web SHALL mostrar em cada linha o número, a quantidade de arranjos, os produtos, se há cartão, o destinatário, entrega com bairro ou retirada, e a situação. `PEDI-03` (RF-19)
4. The web SHALL mostrar em cada horário as vagas ocupadas e a capacidade daquela data, contando os pedidos em `pending_payment`. `PEDI-04` (RN-02, RN-03)
5. WHEN as vagas ocupadas de um horário igualam a capacidade THEN a web SHALL mostrar "Esgotado" nesse horário. `PEDI-05` (RN-03)
6. The total "arranjos para preparar" SHALL somar só os arranjos dos pedidos em `confirmed` e `in_preparation` da data. `PEDI-06` (RF-19, RN-02)
7. The web SHALL mostrar ao lado do total a quantidade por produto desses mesmos pedidos, com o nome completo gravado na compra. `PEDI-07` (RF-19, RN-11, AD-024)
8. WHILE um pedido está em `pending_payment`, a web SHALL mostrar "Reservado até" com o fim da reserva, sem botão de ação na linha. `PEDI-08` (RF-19, RN-10)
9. WHEN a pessoa toca em "Dia anterior", "Próximo dia" ou "Hoje" THEN a web SHALL mostrar os pedidos da data escolhida. `PEDI-09` (RF-19, US-11)
10. WHEN a pessoa toca em "Atualizar" THEN a web SHALL buscar os pedidos de novo e trocar a hora de "Atualizado às". `PEDI-10` (RF-19)
11. WHEN a pessoa toca em um filtro de situação THEN a web SHALL mostrar só os pedidos daquela situação, com um filtro ativo por vez. `PEDI-11` (RF-19)
12. The filtros SHALL mostrar entre parênteses a quantidade de pedidos da data em cada um, inclusive "Cancelados". `PEDI-12` (RF-19, AD-023)
13. IF o filtro escolhido não tem pedidos THEN a web SHALL dizer que não há pedidos nessa situação e manter os filtros disponíveis. `PEDI-13` (RF-19)
14. The api SHALL entregar os pedidos em blocos de até 100 itens. `PEDI-14` (RNF-03, AD-007)
15. WHEN a data tem mais de 100 pedidos THEN a web SHALL carregar todos os blocos em sequência, sem botão de página. `PEDI-15` (AD-007)
16. WHEN a pessoa toca no número de um pedido THEN a web SHALL abrir o detalhe dele. `PEDI-16` (RF-19)
17. WHEN a data não tem nenhum pedido, nem cancelado ou expirado, THEN a web SHALL mostrar a tela de `.specs/features/pedidos-do-dia/captures/estado-painel-dia-sem-pedidos.png`, com a soma das vagas livres dos horários abertos e sem bloqueio da data. `PEDI-17` (RF-19)
18. WHEN a pessoa toca em "Ver agenda" THEN a web SHALL abrir a aba "Por data" da Agenda na data mostrada. `PEDI-18` (RF-08, AD-005)
19. IF a busca dos pedidos falha depois de uma carga anterior THEN a web SHALL mostrar a tela de `.specs/features/pedidos-do-dia/captures/estado-painel-erro.png`, com a hora da última carga que deu certo. `PEDI-19` (RF-19)
20. IF a primeira busca falha THEN a web SHALL mostrar a mesma tela sem citar hora. `PEDI-20` (RF-19)
21. WHEN a pessoa toca em "Tentar de novo" THEN a web SHALL repetir a busca da mesma data. `PEDI-21` (RF-19)
22. WHILE a busca está em andamento, a web SHALL mostrar o componente de carregamento do design system. `PEDI-22` (RNF-07)
23. The api SHALL devolver só pedidos da loja do vínculo ativo da pessoa, sem aceitar a loja no corpo ou no endereço da requisição. `PEDI-23` (RN-01)
24. IF a requisição chega sem sessão válida THEN a api SHALL responder 401. `PEDI-24` (RF-02)
25. WHEN a pessoa toca no filtro "Cancelados" THEN a web SHALL mostrar os pedidos da data em `cancelled` e em `expired`, cada um com a situação dele e a do estorno, quando houver. `PEDI-90` (RF-19, AD-023)
26. The filtro "Todos" SHALL deixar de fora, na lista e na contagem, os pedidos em `cancelled` e em `expired`. `PEDI-91` (AD-023)
27. WHILE a loja tem ao menos um pagamento em `refund_failed`, de qualquer data, a web SHALL mostrar no topo de Pedidos um aviso com a quantidade de estornos com falha, também em uma data sem pedidos. `PEDI-92` (US-13, AD-023)
28. WHEN a pessoa usa esse aviso THEN a web SHALL permitir abrir o detalhe de cada pedido com estorno em falha. `PEDI-93` (US-13, AD-023)
29. The web SHALL ordenar os pedidos de cada horário primeiro pela situação, na ordem `confirmed`, `in_preparation`, `ready`, `out_for_delivery`, `pending_payment` e `completed`, e depois pelo número, do menor para o maior. `PEDI-94` (RF-19, AD-024)
30. WHEN a tela de dia sem pedidos aparece THEN a web SHALL dizer "Os pedidos aparecem aqui assim que são feitos." `PEDI-95` (RF-19, AD-024)
31. IF a data sem pedidos já passou ou não tem vagas abertas THEN a web SHALL omitir a frase sobre vagas abertas. `PEDI-96` (RF-19, AD-024)

**Independent Test**: com pedidos em três horários e um aguardando pagamento, abrir a data e conferir grupos, contagens e total de arranjos.

---

### P1: Abrir o detalhe do pedido ⭐ MVP

**User Story**: Como funcionário, quero ver tudo de um pedido para montar e entregar sem perguntar a ninguém.

**Why P1**: A lista não mostra mensagem nem endereço. Atende RF-19, US-11, RN-01, RN-11.

**Acceptance Criteria**:

1. WHEN uma pessoa da equipe abre um pedido em `confirmed` THEN a web SHALL mostrar a tela de `.specs/features/pedidos-do-dia/captures/painel-03-detalhe-do-pedido.png`. `PEDI-25` (RF-19, US-11)
2. The web SHALL mostrar a mensagem do cartão inteira junto do item, ou "Sem mensagem". `PEDI-26` (US-11)
3. The web SHALL mostrar nome, preço, taxa e total gravados na compra. `PEDI-27` (RN-11)
4. The histórico SHALL mostrar cada mudança com data, hora e autor, da mais recente para a mais antiga. `PEDI-28` (RN-17)
5. WHERE o pedido é para retirada, a web SHALL mostrar "Retirada" e o nome de quem retira no lugar do endereço de entrega, sem a taxa. `PEDI-29` (RF-19, AD-024)
6. WHEN a pessoa toca em "Voltar aos pedidos" THEN a web SHALL voltar à lista na data do pedido. `PEDI-30` (RF-19)
7. IF o pedido pertence a outra loja ou não existe THEN a api SHALL responder 404, igual nos dois casos, à leitura, à mudança de situação e, quando a pessoa é `owner`, ao cancelamento e ao novo pedido de estorno. `PEDI-31` (RN-01, US-11)
8. WHILE o pedido está em `pending_payment`, `expired`, `cancelled` ou `completed`, a web SHALL omitir "Cancelar pedido" e a ação de avançar. `PEDI-32` (RN-17)
9. The logs do painel SHALL registrar o ID do pedido e da pessoa, sem nome, contato, endereço ou mensagem do cartão. `PEDI-33` (RNF-06)
10. WHEN o celular de quem recebe ou retira foi informado na compra THEN a web SHALL mostrá-lo junto do nome dessa pessoa. `PEDI-97` (RF-19, AD-024)

**Independent Test**: abrir um pedido com dois itens, um com mensagem; abrir o endereço dele com a sessão de outra loja e receber 404.

---

### P1: Avançar a situação do pedido ⭐ MVP

**User Story**: Como funcionário, quero avançar o status para a equipe e o cliente saberem a situação.

**Why P1**: É o que move a produção. Atende RF-20, RF-22, US-12, RN-17.

**Acceptance Criteria**:

1. WHEN a pessoa toca em "Iniciar preparo" em um pedido em `confirmed` THEN a api SHALL passar o pedido a `in_preparation`. `PEDI-34` (RF-20, RN-17)
2. WHEN a pessoa toca em "Marcar pronto", na lista, ou "Marcar como pronto", no detalhe, em um pedido em `in_preparation` THEN a api SHALL passar o pedido a `ready`. `PEDI-35` (RF-20, RN-17)
3. WHERE o pedido é para entrega, WHEN a pessoa toca em "Marcar saída", na lista, ou "Marcar saída para entrega", no detalhe, com o pedido em `ready` a api SHALL passar o pedido a `out_for_delivery`. `PEDI-36` (RF-20, RN-17)
4. WHERE o pedido é para retirada, WHEN a pessoa toca em "Entregar", na lista, ou "Concluir pedido", no detalhe, com o pedido em `ready` a api SHALL passar o pedido a `completed`. `PEDI-37` (RF-20, RN-17)
5. WHEN a pessoa toca em "Concluir", na lista, ou "Concluir pedido", no detalhe, em um pedido em `out_for_delivery` THEN a api SHALL passar o pedido a `completed`. `PEDI-38` (RF-20, RN-17, AD-024)
6. WHERE o pedido é para retirada, a web SHALL omitir qualquer opção de saída para entrega. `PEDI-39` (US-12)
7. IF a mudança pedida não está no diagrama da RN-17 THEN a api SHALL responder 409 sem alterar o pedido. `PEDI-40` (RN-17)
8. WHEN a situação muda THEN a api SHALL gravar na mesma transação a situação nova e um registro no histórico com situação anterior, nova, autor e horário. `PEDI-41` (RN-17)
9. WHEN a mudança é aceita THEN a web SHALL mostrar a situação nova e a próxima ação sem recarregar a página. `PEDI-42` (RF-20)
10. The api SHALL aceitar o avanço de situação de `owner` e de `staff`. `PEDI-43` (RF-20)
11. WHILE a mudança está sendo enviada, a web SHALL impedir um segundo toque no mesmo botão. `PEDI-44` (RF-20)
12. IF o envio falha por erro no servidor ou falta de conexão THEN a web SHALL manter a situação anterior na tela e dizer que a mudança não foi aplicada. `PEDI-45` (RF-20)
13. WHEN o pedido passa a `out_for_delivery` THEN a api SHALL agendar, na mesma transação, um único e-mail ao comprador. `PEDI-46` (RF-22)
14. The e-mail de saída para entrega SHALL conter o número do pedido, o nome da loja, o horário combinado e o link `/pedido/[token]`. `PEDI-47` (RF-22)
15. IF o envio desse e-mail falha THEN o worker SHALL manter a situação do pedido e tentar de novo. `PEDI-48` (RF-22)
16. WHEN a mudança de situação é aceita THEN a web SHALL mostrar um aviso temporário que confirma a ação, some em 8 segundos e não tem "Desfazer". `PEDI-98` (AD-007, AD-022)

**Independent Test**: levar um pedido de entrega e um de retirada até `completed`, conferir o histórico dos dois e ver no Mailpit um e-mail só do primeiro.

---

### P1: Não aplicar mudança feita sobre tela antiga ⭐ MVP

**User Story**: Como funcionário, quero saber quando outra pessoa já mexeu no pedido para não refazer nem desfazer o trabalho dela.

**Why P1**: Duas pessoas usam o painel ao mesmo tempo. Atende RF-20, RF-21, US-12, RN-17.

**Acceptance Criteria**:

1. The web SHALL enviar com cada mudança, cancelamento ou novo pedido de estorno a versão do pedido que estava na tela. `PEDI-49` (US-12)
2. IF a versão enviada é diferente da atual THEN a api SHALL responder 409 com a situação atual, quem a mudou e quando, sem aplicar a ação. `PEDI-50` (US-12, RN-17)
3. WHEN a web recebe essa resposta no detalhe THEN a web SHALL mostrar a tela de `.specs/features/pedidos-do-dia/captures/estado-painel-situacao-ja-alterada.png`, com a pessoa, a ação e a hora reais. `PEDI-51` (US-12)
4. WHEN a web recebe essa resposta na lista THEN a web SHALL atualizar a linha do pedido e mostrar quem fez a mudança, qual foi e quando. `PEDI-52` (US-12)
5. WHEN duas pessoas enviam a mesma mudança ao mesmo tempo THEN a api SHALL aplicar uma, responder 409 à outra e gravar um só registro no histórico. `PEDI-53` (US-12, RN-17)
6. IF o preparo começou depois que a dona ou o dono abriu a janela de cancelamento THEN a api SHALL recusar o cancelamento com 409, sem mexer no pedido, nas vagas ou no pagamento. `PEDI-54` (RN-19, US-12)

**Independent Test**: abrir o mesmo pedido em duas janelas, avançar em uma e tentar na outra.

---

### P1: Cancelar e estornar ⭐ MVP

**User Story**: Como `owner`, quero cancelar um pedido pago para devolver o dinheiro quando não puder atender.

**Why P1**: Sem isso, um pedido impossível fica sem solução. Atende RF-21, RF-22, US-13, RN-18, RN-19.

**Acceptance Criteria**:

1. WHEN `owner` toca em "Cancelar pedido" THEN a web SHALL abrir uma janela com a pergunta "Cancelar o pedido [número]?", o valor do estorno, o nome do comprador, o efeito nas vagas, a frase "Não dá para desfazer." e os botões "Cancelar e estornar" e "Manter pedido". `PEDI-55` (RF-21)
2. WHILE o pedido está em `confirmed`, a janela SHALL dizer quantas vagas serão liberadas e de qual horário. `PEDI-56` (RN-19)
3. WHILE o pedido está em `in_preparation` ou `ready`, a janela SHALL dizer que as vagas não voltam porque o preparo já começou. `PEDI-57` (RN-19)
4. WHEN a janela abre THEN a web SHALL colocar o foco em "Manter pedido". `PEDI-58` (RNF-07)
5. WHEN `owner` toca em "Manter pedido" ou usa Esc THEN a web SHALL fechar a janela sem alterar o pedido. `PEDI-59` (RF-21)
6. WHEN `owner` confirma o cancelamento de um pedido em `confirmed`, `in_preparation` ou `ready` THEN a api SHALL gravar na mesma transação o pedido em `cancelled` com motivo `owner_request`, o pagamento em `refund_pending` e a tarefa de estorno integral. `PEDI-60` (RF-21, RN-18, US-13)
7. WHEN o pedido cancelado estava em `confirmed` THEN a api SHALL devolver todas as vagas dele ao horário, uma única vez, na mesma transação. `PEDI-61` (RN-19, US-13)
8. WHEN o pedido cancelado estava em `in_preparation` ou `ready` THEN a api SHALL manter as vagas dele ocupadas. `PEDI-62` (RN-19, US-13)
9. WHEN o cancelamento é aceito THEN a web SHALL mostrar as situações "Cancelado" e "Estorno solicitado" lado a lado. `PEDI-63` (RF-21)
10. IF `staff` pede o cancelamento THEN a api SHALL responder 403 sem alterar nada, com a mesma resposta quer o pedido exista ou não. `PEDI-64` (RN-18)
11. WHERE a pessoa é `staff`, a web SHALL omitir o botão "Cancelar pedido". `PEDI-65` (RN-18)
12. IF o pedido está em `pending_payment`, `out_for_delivery`, `completed`, `expired` ou `cancelled` THEN a api SHALL recusar o cancelamento com 409. `PEDI-66` (RN-17)
13. IF o mesmo cancelamento é enviado duas vezes THEN a api SHALL aplicar só o primeiro, com uma devolução de vagas e uma tarefa de estorno. `PEDI-67` (RF-21, RN-19)
14. WHEN `owner` cancela um pedido THEN a api SHALL agendar, na mesma transação, um único e-mail ao comprador. `PEDI-68` (RF-22)
15. The e-mail de cancelamento pela loja SHALL conter o número do pedido, o nome da loja, o valor a devolver, a informação de que o estorno foi solicitado e o link `/pedido/[token]`. `PEDI-69` (RF-22)

**Independent Test**: cancelar um pedido confirmado e ver as vagas voltarem; cancelar um em preparo e ver que não voltam.

---

### P1: Tentar o estorno de novo ⭐ MVP

**User Story**: Como `owner`, quero ver quando um estorno falhou e tentar de novo para o cliente receber o dinheiro.

**Why P1**: O dinheiro é do cliente e ninguém mais pode resolver. Atende RF-21, US-13, RN-18.

**Acceptance Criteria**:

1. WHEN `owner` abre um pedido com pagamento em `refund_failed` por saldo insuficiente THEN a web SHALL mostrar a tela de `.specs/features/pedidos-do-dia/captures/estado-painel-estorno-com-falha.png`, sem o botão "Abrir o Asaas" e com "Tente de novo mais tarde." no lugar de "Confira o saldo no Asaas e tente de novo." `PEDI-70` (US-13, AD-009, AD-024)
2. IF o Asaas recusou o estorno por outro motivo THEN a web SHALL dizer que ele recusou a devolução, sem citar saldo. `PEDI-71` (US-13)
3. WHEN `owner` toca em "Tentar estorno de novo" THEN a api SHALL gravar na mesma transação o pagamento em `refund_pending` e uma nova tarefa de estorno integral. `PEDI-72` (US-13, RN-18)
4. WHEN o novo pedido é aceito THEN a web SHALL trocar "Estorno falhou" por "Estorno solicitado" e esconder o botão. `PEDI-73` (US-13)
5. IF o botão é tocado duas vezes THEN a api SHALL criar uma só tarefa de estorno. `PEDI-74` (RF-21)
6. IF o pagamento não está em `refund_failed` THEN a api SHALL recusar o novo pedido com 409. `PEDI-75` (RF-21)
7. IF `staff` pede o estorno de novo THEN a api SHALL responder 403 sem criar tarefa, com a mesma resposta quer o pedido exista ou não. `PEDI-76` (RN-18)
8. WHERE a pessoa é `staff`, a web SHALL mostrar a situação "Estorno falhou" sem o botão "Tentar estorno de novo". `PEDI-77` (RN-18)
9. The histórico SHALL mostrar cada pedido de estorno com autor e horário, e cada falha com horário. `PEDI-78` (US-13, RN-17)
10. The tentativa SHALL valer também para pedidos cancelados pelo sistema com motivo `paid_too_late` ou `amount_mismatch`. `PEDI-79` (RN-14, RN-21)
11. IF o estorno falhou porque o Asaas não respondeu THEN a web SHALL dizer que não foi possível concluir a devolução, sem dizer que o Asaas a recusou, e manter "Tentar estorno de novo" para `owner`. `PEDI-99` (US-13, AD-024)

**Independent Test**: com o provedor falso recusando por saldo, cancelar um pedido, ver a falha, liberar o provedor e tentar de novo.

---

### P2: Imprimir a ficha e o cartão

**User Story**: Como funcionário, quero imprimir a ficha e o cartão do pedido para levar à bancada e à entrega.

**Why P2**: Ajuda muito, mas a loja consegue operar olhando a tela. Atende RF-19, AD-009.

**Acceptance Criteria**:

1. WHEN uma pessoa da equipe toca em "Imprimir ficha e cartão" THEN a web SHALL abrir a impressão do navegador com a ficha e os cartões daquele pedido. `PEDI-80` (RF-19, AD-009)
2. The impressão SHALL deixar de fora o menu, os botões e o histórico do painel. `PEDI-81` (RF-19)
3. WHEN nenhum item do pedido tem mensagem THEN a web SHALL imprimir só a ficha. `PEDI-82` (RF-19)
4. The web SHALL oferecer a impressão a `owner` e a `staff`. `PEDI-83` (RF-19)
5. WHEN a mensagem do cartão tem 200 caracteres THEN a impressão SHALL mostrá-la inteira. `PEDI-84` (AD-007)
6. The ficha SHALL conter número do pedido, dia, horário, itens com quantidade, mensagens, nome de quem recebe ou retira e, na entrega, o endereço. `PEDI-100` (RF-19, AD-024)
7. The ficha SHALL deixar de fora preços, taxa e total. `PEDI-101` (AD-024)
8. The cartão SHALL conter só a mensagem. `PEDI-102` (AD-024)
9. WHEN um item com mensagem tem quantidade 2 ou mais THEN a web SHALL imprimir um cartão igual para cada arranjo. `PEDI-103` (AD-024)

**Independent Test**: imprimir em PDF um pedido com mensagem e outro sem.

---

## Edge Cases

- WHEN a pessoa que fez uma mudança já saiu da equipe THEN o histórico SHALL continuar mostrando o nome dela. `PEDI-85` (RN-17)
- IF a pessoa perde o vínculo com a loja enquanto a tela está aberta THEN a api SHALL responder 403 à próxima ação dela sem alterar o pedido. `PEDI-86` (RN-01, US-02)
- WHEN o horário de um pedido foi bloqueado ou a data foi fechada THEN a web SHALL continuar mostrando o pedido na lista da data. `PEDI-87` (RN-06)
- IF um dos blocos da lista falha ao carregar THEN a web SHALL mostrar o erro com "Tentar de novo", sem apresentar totais parciais como completos. `PEDI-88` (RNF-03)
- WHEN um nome de produto, bairro ou pessoa não cabe na coluna THEN a web SHALL quebrar o texto em linhas, sem cortar. `PEDI-89` (RNF-07)
- WHILE a loja está despublicada, o sistema SHALL manter a lista, o avanço, o cancelamento e a impressão dos pedidos já feitos. `PEDI-104` (RN-27, AD-015)

## Implicit-Requirement Dimensions

| Dimension | Coverage |
| --- | --- |
| Input validation & bounds | PEDI-14, PEDI-40, PEDI-84 |
| Failure / partial-failure states | PEDI-19, PEDI-20, PEDI-45, PEDI-88 |
| Idempotency / retry / duplicate handling | PEDI-44, PEDI-67, PEDI-74 |
| Auth boundaries & rate limits | PEDI-23, PEDI-24, PEDI-31, PEDI-64, PEDI-76. Limite de tentativas: N/A because o RNF-05 cobre login, recuperação de senha e checkout, e o painel exige sessão |
| Concurrency / ordering | PEDI-50, PEDI-53, PEDI-54 |
| Data lifecycle / expiry | N/A because pedidos não são apagados na v1.0, e o prazo de retenção está em aberto em REQUIREMENTS, seção 6 |
| Observability | PEDI-33, PEDI-41, PEDI-78 |
| External-dependency failure | PEDI-48, PEDI-70, PEDI-99. A falha do Asaas em si é de `pagamento-asaas` |
| State-transition integrity | PEDI-40, PEDI-66, PEDI-75 |

---

## Requirement Traceability

| Requirement ID | Story | Phase | Status |
| --- | --- | --- | --- |
| PEDI-01 | P1: Ver o que preparar no dia | T9 | Verified |
| PEDI-02 | P1: Ver o que preparar no dia | T8 | Verified |
| PEDI-03 | P1: Ver o que preparar no dia | T9 | Verified |
| PEDI-04 | P1: Ver o que preparar no dia | T8 | Verified |
| PEDI-05 | P1: Ver o que preparar no dia | T8 | Verified |
| PEDI-06 | P1: Ver o que preparar no dia | T8 | Verified |
| PEDI-07 | P1: Ver o que preparar no dia | T8 | Verified |
| PEDI-08 | P1: Ver o que preparar no dia | T9 | Verified |
| PEDI-09 | P1: Ver o que preparar no dia | T10 | Verified |
| PEDI-10 | P1: Ver o que preparar no dia | T9 | Verified |
| PEDI-11 | P1: Ver o que preparar no dia | T8 | Verified |
| PEDI-12 | P1: Ver o que preparar no dia | T8 | Verified |
| PEDI-13 | P1: Ver o que preparar no dia | T10 | Verified |
| PEDI-14 | P1: Ver o que preparar no dia | T4 | Verified |
| PEDI-15 | P1: Ver o que preparar no dia | T9 | Verified |
| PEDI-16 | P1: Ver o que preparar no dia | T10 | Verified |
| PEDI-17 | P1: Ver o que preparar no dia | T9 | Verified |
| PEDI-18 | P1: Ver o que preparar no dia | T10 | Verified |
| PEDI-19 | P1: Ver o que preparar no dia | T9 | Verified |
| PEDI-20 | P1: Ver o que preparar no dia | T9 | Verified |
| PEDI-21 | P1: Ver o que preparar no dia | T9 | Verified |
| PEDI-22 | P1: Ver o que preparar no dia | T9 | Verified |
| PEDI-23 | P1: Ver o que preparar no dia | T4 | Verified |
| PEDI-24 | P1: Ver o que preparar no dia | T4 | Verified |
| PEDI-25 | P1: Abrir o detalhe do pedido | T11 | Verified |
| PEDI-26 | P1: Abrir o detalhe do pedido | T11 | Verified |
| PEDI-27 | P1: Abrir o detalhe do pedido | T11 | Verified |
| PEDI-28 | P1: Abrir o detalhe do pedido | T11 | Verified |
| PEDI-29 | P1: Abrir o detalhe do pedido | T11 | Verified |
| PEDI-30 | P1: Abrir o detalhe do pedido | T11 | Verified |
| PEDI-31 | P1: Abrir o detalhe do pedido | T5 | Verified |
| PEDI-32 | P1: Abrir o detalhe do pedido | T11 | Verified |
| PEDI-33 | P1: Abrir o detalhe do pedido | T5 | Verified |
| PEDI-34 | P1: Avançar a situação do pedido | T6 | Verified |
| PEDI-35 | P1: Avançar a situação do pedido | T6 | Verified |
| PEDI-36 | P1: Avançar a situação do pedido | T6 | Verified |
| PEDI-37 | P1: Avançar a situação do pedido | T6 | Verified |
| PEDI-38 | P1: Avançar a situação do pedido | T6 | Verified |
| PEDI-39 | P1: Avançar a situação do pedido | T12 | Verified |
| PEDI-40 | P1: Avançar a situação do pedido | T6 | Verified |
| PEDI-41 | P1: Avançar a situação do pedido | T6 | Verified |
| PEDI-42 | P1: Avançar a situação do pedido | T12 | Verified |
| PEDI-43 | P1: Avançar a situação do pedido | T6 | Verified |
| PEDI-44 | P1: Avançar a situação do pedido | T12 | Verified |
| PEDI-45 | P1: Avançar a situação do pedido | T12 | Verified |
| PEDI-46 | P1: Avançar a situação do pedido | - | Later |
| PEDI-47 | P1: Avançar a situação do pedido | - | Later |
| PEDI-48 | P1: Avançar a situação do pedido | - | Later |
| PEDI-49 | P1: Não aplicar mudança feita sobre tela antiga | T12 | Verified |
| PEDI-50 | P1: Não aplicar mudança feita sobre tela antiga | T6 | Verified |
| PEDI-51 | P1: Não aplicar mudança feita sobre tela antiga | T12 | Verified |
| PEDI-52 | P1: Não aplicar mudança feita sobre tela antiga | T12 | Verified |
| PEDI-53 | P1: Não aplicar mudança feita sobre tela antiga | T6 | Verified |
| PEDI-54 | P1: Não aplicar mudança feita sobre tela antiga | - | Later |
| PEDI-55 | P1: Cancelar e estornar | - | Later |
| PEDI-56 | P1: Cancelar e estornar | - | Later |
| PEDI-57 | P1: Cancelar e estornar | - | Later |
| PEDI-58 | P1: Cancelar e estornar | - | Later |
| PEDI-59 | P1: Cancelar e estornar | - | Later |
| PEDI-60 | P1: Cancelar e estornar | - | Later |
| PEDI-61 | P1: Cancelar e estornar | - | Later |
| PEDI-62 | P1: Cancelar e estornar | - | Later |
| PEDI-63 | P1: Cancelar e estornar | - | Later |
| PEDI-64 | P1: Cancelar e estornar | - | Later |
| PEDI-65 | P1: Cancelar e estornar | - | Later |
| PEDI-66 | P1: Cancelar e estornar | - | Later |
| PEDI-67 | P1: Cancelar e estornar | - | Later |
| PEDI-68 | P1: Cancelar e estornar | - | Later |
| PEDI-69 | P1: Cancelar e estornar | - | Later |
| PEDI-70 | P1: Tentar o estorno de novo | - | Later |
| PEDI-71 | P1: Tentar o estorno de novo | - | Later |
| PEDI-72 | P1: Tentar o estorno de novo | - | Later |
| PEDI-73 | P1: Tentar o estorno de novo | - | Later |
| PEDI-74 | P1: Tentar o estorno de novo | - | Later |
| PEDI-75 | P1: Tentar o estorno de novo | - | Later |
| PEDI-76 | P1: Tentar o estorno de novo | - | Later |
| PEDI-77 | P1: Tentar o estorno de novo | - | Later |
| PEDI-78 | P1: Tentar o estorno de novo | - | Later |
| PEDI-79 | P1: Tentar o estorno de novo | - | Later |
| PEDI-80 | P2: Imprimir a ficha e o cartão | - | Later |
| PEDI-81 | P2: Imprimir a ficha e o cartão | - | Later |
| PEDI-82 | P2: Imprimir a ficha e o cartão | - | Later |
| PEDI-83 | P2: Imprimir a ficha e o cartão | - | Later |
| PEDI-84 | P2: Imprimir a ficha e o cartão | - | Later |
| PEDI-85 | Edge Cases | T5 | Verified |
| PEDI-86 | Edge Cases | T6 | Verified |
| PEDI-87 | Edge Cases | T4 | Verified |
| PEDI-88 | Edge Cases | T9 | Verified |
| PEDI-89 | Edge Cases | T9 | Verified |
| PEDI-90 | P1: Ver o que preparar no dia | - | Later |
| PEDI-91 | P1: Ver o que preparar no dia | T8 | Verified |
| PEDI-92 | P1: Ver o que preparar no dia | - | Later |
| PEDI-93 | P1: Ver o que preparar no dia | - | Later |
| PEDI-94 | P1: Ver o que preparar no dia | T8 | Verified |
| PEDI-95 | P1: Ver o que preparar no dia | T9 | Verified |
| PEDI-96 | P1: Ver o que preparar no dia | T9 | Verified |
| PEDI-97 | P1: Abrir o detalhe do pedido | T11 | Verified |
| PEDI-98 | P1: Avançar a situação do pedido | T12 | Verified |
| PEDI-99 | P1: Tentar o estorno de novo | - | Later |
| PEDI-100 | P2: Imprimir a ficha e o cartão | - | Later |
| PEDI-101 | P2: Imprimir a ficha e o cartão | - | Later |
| PEDI-102 | P2: Imprimir a ficha e o cartão | - | Later |
| PEDI-103 | P2: Imprimir a ficha e o cartão | - | Later |
| PEDI-104 | Edge Cases | T6 | Verified |
| PEDI-105 | P1: Confirmar o pagamento na simulação | T7 | Verified |
| PEDI-106 | P1: Confirmar o pagamento na simulação | T2 | Verified |
| PEDI-107 | P1: Confirmar o pagamento na simulação | T2 | Verified |
| PEDI-108 | P1: Confirmar o pagamento na simulação | T3 | Verified |
| PEDI-109 | P1: Confirmar o pagamento na simulação | T2 | Verified |
| PEDI-110 | P1: Confirmar o pagamento na simulação | T2 | Verified |
| PEDI-111 | P1: Confirmar o pagamento na simulação | T2 | Verified |
| PEDI-112 | P1: Confirmar o pagamento na simulação | T7 | Verified |
| PEDI-113 | P1: Confirmar o pagamento na simulação | T7 | Verified |
| PEDI-114 | P1: Confirmar o pagamento na simulação | T7 | Verified |
| PEDI-115 | P1: Confirmar o pagamento na simulação | T7 | Verified |

**Coverage:** 115 total, 73 na primeira entrega e em tarefas, 42 para depois (ver "Entregas")

---

## Differences from the source

| Source shows | Product shows | Confirmed |
| --- | --- | --- |
| `estado-painel-estorno-com-falha`: botão "Abrir o Asaas" | Nada no lugar; fica só "Tentar estorno de novo" | y - AD-009 |
| `estado-painel-estorno-com-falha`: "Confira o saldo no Asaas e tente de novo." | "Tente de novo mais tarde." | y - AD-024 |
| `estado-painel-dia-sem-pedidos`: botão "Ver agenda" para a agenda única | O botão abre a aba "Por data" da Agenda | y - AD-005 |
| `estado-painel-dia-sem-pedidos`: "Os pedidos aparecem aqui assim que o pagamento é confirmado." | "Os pedidos aparecem aqui assim que são feitos." | y - AD-024 |
| `estado-painel-dia-sem-pedidos`: frase sobre vagas abertas em qualquer dia | A frase some em dia passado ou sem vagas | y - AD-024 |
| `painel-02-pedidos-do-dia`: seis situações nos filtros, além de "Todos" | Entra o filtro "Cancelados", fora de "Todos" | y - AD-023 |
| `painel-02-pedidos-do-dia`: nenhum aviso acima da lista | Aviso no topo quando há estorno com falha, de qualquer data | y - AD-023 |
| `painel-02-pedidos-do-dia`: nomes curtos no resumo, como "Astromélias" | Nome completo do produto | y - AD-024 |
| `painel-02-pedidos-do-dia`: linha "Saiu para entrega" sem botão | Botão "Concluir" | y - AD-024 |
| `painel-02-pedidos-do-dia`: pedidos do mesmo horário e situação fora da ordem do número | Ordem por situação e depois por número | y - AD-024 |
| `painel-03-detalhe-do-pedido`: "Destinatário" sem celular | Celular de quem recebe, quando informado | y - AD-024 |
| `painel-02-pedidos-do-dia` e `painel-03-detalhe-do-pedido`: papel "dona" e menu sem "Sair" | "Dona ou dono" e botão "Sair", definidos em `cadastro-e-login` | y - AD-024 |
| `painel-03-detalhe-do-pedido`: botões "Cancelar pedido" e "Imprimir ficha e cartão" | Não aparecem na primeira entrega | y - AD-058 |
| `painel-03-detalhe-do-pedido`: "pelo Asaas" na linha "Pagamento confirmado" do histórico | Só data e hora enquanto o pagamento é simulado | y - AD-057 |
| `estado-painel-dia-sem-pedidos`: só o aviso | A data, as setas, "Hoje" e "Atualizar" continuam acima do aviso | y - AD-059 |
| `estado-painel-situacao-ja-alterada`: só aviso, situação e linha do tempo | "Voltar aos pedidos" e o detalhe do pedido continuam na tela | y - AD-059 |

## Sources

- `docs/product/REQUIREMENTS.md` e `USER_STORIES.md` - RF-19 a RF-22, RN-17 a RN-19, permissões e US-11 a US-13
- `docs/architecture/SYSTEM_DESIGN.md`, seções 4.4 e 4.5, e `DATABASE_DESIGN.md`, seções 4, 5 e 7 - cancelamento, versão do pedido e devolução de vagas
- `docs/design/telas/painel-03-detalhe-do-pedido.html` - textos da janela de cancelamento e das próximas ações
- ![painel-02-pedidos-do-dia](captures/painel-02-pedidos-do-dia.png) - binding - lista do dia por horário
- ![painel-03-detalhe-do-pedido](captures/painel-03-detalhe-do-pedido.png) - binding - detalhe de um pedido confirmado, visto por `owner`
- ![estado-painel-situacao-ja-alterada](captures/estado-painel-situacao-ja-alterada.png) - binding - ação recusada porque outra pessoa já mudou o pedido
- ![estado-painel-estorno-com-falha](captures/estado-painel-estorno-com-falha.png) - binding - estorno recusado pelo provedor
- ![estado-painel-dia-sem-pedidos](captures/estado-painel-dia-sem-pedidos.png) - binding - data sem pedidos
- ![estado-painel-erro](captures/estado-painel-erro.png) - binding - falha ao atualizar os pedidos

---

## Success Criteria

- [ ] O teste ponta a ponta leva um pedido da confirmação à conclusão, em entrega e em retirada, e cancela outro com estorno.
- [ ] Em 20 rodadas com duas mudanças simultâneas no mesmo pedido, exatamente uma é aplicada em cada rodada.
- [ ] Depois de cada cancelamento do teste, as vagas ocupadas do horário são iguais à soma dos pedidos que as ocupam.
- [ ] As telas do painel desta spec passam no axe sem violações de nível AA.
