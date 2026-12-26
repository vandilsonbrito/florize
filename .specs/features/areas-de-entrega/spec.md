# Áreas de entrega Specification

**Approved**: 2026-12-26 - user: "aprovo as duas specs, pode seguir"

## Problem Statement

A floricultura cobra taxas diferentes por região e não entrega em toda a cidade. Sem uma regra clara, ela aceita um endereço que não atende ou cobra o frete errado. Esta spec cobre o cadastro das faixas de CEP no painel, o interruptor de retirada e a regra única que diz se um CEP é atendido e por quanto.

## Goals

- [ ] Todo CEP tem no máximo uma taxa por loja, mesmo com cadastros simultâneos.
- [ ] A pessoa com papel `owner` confere em segundos se um CEP é atendido, sem simular uma compra.
- [ ] O painel, a escolha de horário e o checkout usam a mesma regra e chegam ao mesmo resultado.

## Out of Scope

| Feature | Reason |
| --- | --- |
| Tela em que o cliente informa o CEP e escolhe entrega ou retirada | Pertence a `escolha-de-horario`, que usa a regra desta spec |
| Rua, bairro e cidade a partir do CEP | Vêm do ViaCEP, em `escolha-de-horario` (AD-008). A consulta nunca decide taxa nem atendimento (RN-26) |
| Recusar o pedido com CEP não atendido e copiar a taxa para o pedido | Pertencem a `checkout-e-reserva` (RN-11, RN-12) |
| Editar o endereço de retirada e publicar ou despublicar a loja | Pertencem a `configuracao-da-loja` (RN-23) |
| Taxa por distância, por bairro desenhado no mapa ou por valor do pedido | A v1.0 tem só taxa fixa por faixa de CEP (PRD, seção 5) |
| Excluir uma área | Nenhum requisito nem captura prevê. A loja desliga a área |
| Horários ou capacidade por área | Entrega e retirada usam a mesma capacidade (RN-07) |

---

## Assumptions & Open Questions

Decisões do usuário em 24/12/2026. "Item" é o número em `.specs/DETALHES-ACEITOS.md`, aceito pela AD-024.

| Assumption / decision | Chosen default | Rationale | Confirmed? |
| --- | --- | --- | --- |
| Desligar a última forma de entrega de uma loja publicada | Recusado, com explicação. A loja liga outra forma ou despublica antes | A vitrine nunca fica no ar sem forma de receber, nem sai do ar sem a loja perceber | y - AD-013 |
| Retirada ligada sem endereço | Aceita só em loja não publicada, e não conta como forma de entrega. Em loja publicada, ligar sem endereço é recusado | O cliente sempre sabe onde retirar | y - AD-014 |
| Taxa zero | Aceita | Permite entrega sem custo | y - AD-024, item 44 |
| Limites e padrões do cadastro | Nome até 60, taxa até R$ 999,99, área nova começa ligada, lista em ordem de cadastro | Todo campo externo precisa de um limite | y - AD-024, item 45 |
| Duas edições da mesma área | Vale a última, como nos produtos | O item 43 define essa regra para produtos; aqui ela é repetida para o painel se comportar igual | y - AD-024, item 43 |
| Ligar a retirada de uma loja publicada sem endereço | Recusado, com um link para Configurações, sem mudar de página sozinho | A pessoa entende o que falta e decide quando ir | y - AD-048 |
| Endereço público com a retirada ligada | O cartão "Retirada na loja" avisa | O endereço pode ser a casa da pessoa | y - AD-049 |

**Open questions:** none - all resolved or logged above

---

## User Stories

### P1: Cadastrar as áreas e taxas ⭐ MVP

**User Story**: Como `owner`, quero configurar faixas de CEP com taxa para cobrar o frete correto. *(US-05, RF-09, RN-12)*

**Why P1**: Sem área ativa, a loja não consegue oferecer entrega.

**Acceptance Criteria**:

1. WHEN `owner` abre "Áreas de entrega" THEN o sistema SHALL mostrar a tela como em `.specs/features/areas-de-entrega/captures/painel-06-areas-de-entrega.png`, com todas as áreas da loja, ligadas e desligadas. (RF-09) `AREA-01`
2. WHEN `owner` usa "Nova área" THEN o sistema SHALL permitir informar nome da área, CEP inicial, CEP final e taxa. (RF-09) `AREA-02`
3. WHEN `owner` usa "Editar" em uma área THEN o sistema SHALL permitir mudar os mesmos dados, já preenchidos com os valores atuais. (RF-09) `AREA-03`
4. WHEN `owner` salva dados válidos THEN o sistema SHALL gravar a área na loja da sessão e mostrá-la atualizada na lista. (RF-09, RN-01) `AREA-04`
5. WHEN `owner` desiste do cadastro ou da edição THEN o sistema SHALL voltar à lista sem mudar nada. (RF-09) `AREA-05`
6. WHEN `owner` desliga uma área e a loja não está publicada, tem outra área ligada ou tem a retirada ligada THEN o sistema SHALL parar de atender os CEPs dela na hora e mostrar "Desligado". (RF-09, RN-23) `AREA-06`
7. WHEN `owner` liga uma área cuja faixa não cruza com outra ligada THEN o sistema SHALL passar a atender os CEPs dela na hora e mostrar "Ligado". (RF-09) `AREA-07`
8. IF a faixa de uma área nova, editada ou religada cruza com a de outra área ligada da mesma loja THEN o sistema SHALL recusar, não mudar nada e dizer o nome e a faixa da área em conflito. (US-05, RN-12) `AREA-08`
9. IF dois cadastros simultâneos têm faixas que se cruzam THEN o sistema SHALL aceitar exatamente um. (RN-12) `AREA-09`
10. WHEN uma faixa começa no CEP seguinte ao fim de outra THEN o sistema SHALL aceitar as duas. (RN-12) `AREA-10`
11. WHILE uma área está desligada o sistema SHALL permitir que a faixa dela cruze com a de outras. (RN-12) `AREA-11`
12. IF um CEP informado não tem 8 números THEN o sistema SHALL não salvar e mostrar, no campo, que o CEP precisa de 8 números. (RF-09) `AREA-12`
13. IF o CEP inicial é maior que o final THEN o sistema SHALL não salvar e mostrar, no campo, que o CEP final deve ser igual ou maior que o inicial. (RF-09) `AREA-13`
14. IF o nome da área está vazio ou só tem espaços THEN o sistema SHALL não salvar e mostrar, no campo, o que falta. (RF-09) `AREA-14`
15. IF a taxa está vazia, não é um número, é negativa, é maior que R$ 999,99 ou tem mais de duas casas decimais THEN o sistema SHALL não salvar e mostrar, no campo, como corrigir. (RF-09, RNF-10, AD-024 item 45) `AREA-15`
16. WHEN `owner` salva a taxa "18,00" THEN o sistema SHALL guardar o inteiro 1800, em centavos. (RNF-10) `AREA-16`
17. WHEN a taxa ou a faixa muda, ou a área é desligada, THEN o sistema SHALL manter o endereço, a taxa e a situação dos pedidos existentes, o que é provado em `checkout-e-reserva`. (RN-11) `AREA-17`
18. IF a loja está publicada, a retirada está desligada e `owner` desliga a última área ligada THEN o sistema SHALL recusar com 409, manter "Ligado" e dizer que é preciso ligar a retirada ou outra área, ou despublicar a loja antes. (RN-23, AD-013) `AREA-59`
19. IF o nome da área tem mais de 60 caracteres THEN o sistema SHALL não salvar e dizer, no campo, que o limite é 60. (AD-024 item 45) `AREA-60`
20. WHEN o nome tem 60 caracteres e a taxa é R$ 999,99 THEN o sistema SHALL salvar a área. (AD-024 item 45) `AREA-61`
21. WHEN `owner` salva a taxa "0,00" THEN o sistema SHALL aceitar a área e atender os CEPs dela com taxa de R$ 0,00. (AD-024 item 44) `AREA-62`
22. WHEN `owner` salva uma área nova THEN o sistema SHALL criá-la ligada. (AD-024 item 45) `AREA-63`
23. The system SHALL listar as áreas na ordem em que foram cadastradas, sem mudar a posição ao editar, ligar ou desligar. (AD-024 item 45) `AREA-64`
24. WHEN duas edições da mesma área são salvas, uma depois da outra, THEN o sistema SHALL manter todos os dados da última, sem misturar as duas. (AD-024 item 43) `AREA-65`
25. WHEN `owner` salva a edição de uma área THEN o sistema SHALL manter a situação, ligada ou desligada, que ela tem no momento do salvamento. (RF-09) `AREA-75`
26. IF a taxa usa ponto nos centavos, como "18.00", THEN o sistema SHALL não salvar e dizer, no campo, para usar vírgula nos centavos. (RNF-10) `AREA-76`

**Independent Test**: Cadastrar 80420-000 a 80440-999, tentar 80440-999 a 80450-999 (recusada) e depois 80441-000 a 80450-999 (aceita).

---

### P1: Saber se um CEP é atendido e por quanto ⭐ MVP

**User Story**: Como cliente, quero saber a taxa do meu CEP para decidir entre entrega e retirada. *(US-05, RF-09, RN-12)*

**Why P1**: É a regra que `escolha-de-horario` e `checkout-e-reserva` consultam. Aqui se define o resultado, não a tela do cliente.

**Acceptance Criteria**:

1. WHEN o CEP está em uma área ligada da loja, incluindo o primeiro e o último CEP da faixa, THEN o sistema SHALL responder que é atendido, com o nome e a taxa dessa área. (US-05, RN-12) `AREA-18`
2. WHEN o CEP não está em nenhuma área ligada THEN o sistema SHALL responder que não é atendido e informar se a loja oferece retirada, isto é, se ela está ligada e tem endereço. (US-05, RN-12, AD-014) `AREA-19`
3. The system SHALL usar a mesma regra no teste do painel e na consulta da vitrine. A criação do pedido usa a mesma regra em `checkout-e-reserva`. (RN-11, RN-12) `AREA-20`
4. The system SHALL decidir atendimento e taxa só pelas áreas da loja, sem consultar o ViaCEP. (RN-26, AD-008) `AREA-21`
5. The system SHALL considerar somente as áreas da loja definida pelo endereço da vitrine ou pela sessão do painel. (RN-01, ADR 0003) `AREA-22`
6. IF a consulta pública é feita para uma loja não publicada ou inexistente THEN o sistema SHALL responder o mesmo 404. (US-06, RN-27) `AREA-23`
7. IF a consulta recebe um CEP sem 8 números THEN o sistema SHALL recusá-la como entrada inválida, sem responder que a região não é atendida. (RF-09) `AREA-24`
8. The system SHALL aceitar o CEP como 8 números ou como 5 números, hífen e 3 números, ignorar espaços nas pontas e recusar qualquer outro formato. (RF-09) `AREA-25`
9. The system SHALL limitar a resposta pública ao resultado do CEP consultado, sem listar as áreas da loja. (RN-01) `AREA-26`

**Independent Test**: Chamar a regra com o primeiro CEP, o último, um antes e um depois da faixa, em duas lojas com taxas diferentes.

---

### P1: Ligar ou desligar a retirada na loja ⭐ MVP

**User Story**: Como `owner`, quero dizer se aceito retirada para o cliente só ver o que eu ofereço. *(RF-05, RF-09, AD-009)*

**Why P1**: A retirada é uma das duas formas de receber, e publicar depende de ao menos uma (RN-23).

**Acceptance Criteria**:

1. The system SHALL mostrar no cartão "Retirada na loja" o endereço de retirada salvo em Configurações e o interruptor com "Ligado" ou "Desligado". (AD-009) `AREA-27`
2. WHEN `owner` liga a retirada com o endereço preenchido THEN o sistema SHALL mostrar "Ligado" e, se a loja estiver publicada, oferecê-la aos clientes na hora. (AD-009, AD-014) `AREA-28`
3. WHILE há ao menos uma área ligada, WHEN `owner` desliga a retirada o sistema SHALL informar, já na consulta de CEP seguinte, que a loja não oferece retirada. (AD-009) `AREA-29`
4. WHILE a loja não está publicada o sistema SHALL permitir desligar a retirada e todas as áreas. (RN-23, AD-013) `AREA-30`
5. WHEN a retirada é desligada THEN o sistema SHALL manter os pedidos de retirada existentes, o que é provado em `checkout-e-reserva`. (RN-06, RN-11) `AREA-31`
6. WHILE não há endereço de retirada salvo o sistema SHALL dizer no cartão que falta o endereço, que sem ele a retirada não conta como forma de entrega, e oferecer um caminho para Configurações. (AD-014) `AREA-32`
7. WHEN uma loja é criada THEN o sistema SHALL iniciá-la com a retirada ligada. (AD-010) `AREA-33`
8. IF a loja está publicada, não tem área ligada e `owner` desliga a retirada THEN o sistema SHALL recusar com 409, manter "Ligado" e dizer que é preciso ligar uma área ou despublicar a loja antes. (RN-23, AD-013) `AREA-66`
9. IF a loja está publicada, não tem endereço de retirada e `owner` liga a retirada THEN o sistema SHALL recusar com 409, manter "Desligado", dizer que falta o endereço e oferecer um link para Configurações. (RN-23, AD-014, AD-048) `AREA-67`
10. WHILE a loja não está publicada o sistema SHALL permitir ligar a retirada sem endereço. (RN-23, AD-014) `AREA-68`
11. IF a retirada e a última área ligada de uma loja publicada são desligadas ao mesmo tempo THEN o sistema SHALL aceitar no máximo uma das mudanças. (RN-23, AD-013) `AREA-69`
12. IF o endereço de retirada é apagado em Configurações no mesmo momento em que a retirada de uma loja publicada é ligada THEN o sistema SHALL aceitar no máximo uma das mudanças. (RN-23, AD-014, par da CONF-51) `AREA-70`
13. IF a loja é publicada no mesmo momento em que sua última forma de entrega é desligada THEN o sistema SHALL nunca terminar com a loja publicada e sem forma de entrega. (RN-23, AD-013) `AREA-71`
14. WHILE a loja publicada tem a retirada ligada e endereço salvo the system SHALL mostrar o endereço no rodapé da vitrine. (AD-024 item 5) `AREA-73`
15. WHILE a retirada está desligada ou sem endereço the system SHALL deixar o endereço fora do rodapé e da resposta pública da loja. (AD-024 item 5) `AREA-74`
16. The system SHALL dizer no cartão "Retirada na loja" que, com a retirada ligada, o endereço aparece na página da loja. (AD-049) `AREA-77`
17. The system SHALL dizer no campo "Endereço para retirada", em Configurações: "Só faz entrega? Desligue a retirada em Áreas de entrega.". (AD-050) `AREA-80`

**Independent Test**: Com uma área ligada, desligar a retirada e conferir que a consulta de um CEP não atendido informa retirada indisponível.

---

### P1: Limitar o acesso ao `owner` da loja ⭐ MVP

**User Story**: Como `owner`, quero que só eu mude taxas e áreas da minha loja para não cobrar frete errado. *(RN-01, REQUIREMENTS seção 3)*

**Why P1**: Isolamento entre lojas é objetivo da v1.0.

**Acceptance Criteria**:

1. IF `staff` abre o endereço de "Áreas de entrega" THEN o sistema SHALL mostrar a tela de acesso negado definida em `cadastro-e-login`, sem dados das áreas. (REQUIREMENTS seção 3) `AREA-34`
2. IF `staff` chama uma operação de áreas, de teste de CEP do painel ou de retirada THEN o sistema SHALL responder 403 e não mudar nada, mesmo que a área não exista ou seja de outra loja. (REQUIREMENTS seção 3) `AREA-35`
3. IF alguém sem sessão válida chama uma dessas operações THEN o sistema SHALL responder 401. (RF-02) `AREA-36`
4. IF `owner` pede para ver, editar, ligar ou desligar uma área de outra loja THEN o sistema SHALL responder o mesmo 404 de uma área inexistente e não mudar nada. (RN-01) `AREA-37`
5. WHEN duas lojas cadastram a mesma faixa de CEP THEN o sistema SHALL aceitar as duas. (RN-01) `AREA-38`
6. IF o vínculo da pessoa com a loja foi revogado THEN o sistema SHALL responder 403 a essas operações, antes de procurar a área. (RN-01) `AREA-72`

**Independent Test**: Com a sessão da loja A, repetir cada operação sobre uma área da loja B: todas respondem 404.

---

### P2: Testar um CEP no painel

**User Story**: Como `owner`, quero testar um CEP para conferir o que o cliente vai ver. *(RF-09, AD-009)*

**Why P2**: A entrega funciona sem o teste, mas ele evita erro de cadastro.

**Acceptance Criteria**:

1. WHEN `owner` completa 8 números em "Testar um CEP" THEN o sistema SHALL consultar a regra sem exigir outro toque. (AD-009) `AREA-39`
2. WHEN o CEP testado é atendido THEN o sistema SHALL mostrar o nome da área e a taxa. (US-05) `AREA-40`
3. WHILE a retirada está ligada e tem endereço, WHEN o CEP testado não é atendido o sistema SHALL mostrar "Não atendemos esta região. O cliente verá a opção de retirar na loja.". (US-05, AD-014) `AREA-41`
4. WHILE a retirada está desligada ou sem endereço, WHEN o CEP testado não é atendido o sistema SHALL mostrar "Não atendemos esta região.", sem citar a retirada. (US-05, AD-009, AD-014) `AREA-42`
5. WHILE o CEP digitado tem menos de 8 números o sistema SHALL não mostrar resultado. (AD-009) `AREA-43`
6. WHEN o CEP muda durante uma consulta THEN o sistema SHALL mostrar só o resultado do último CEP digitado. (AD-009) `AREA-44`
7. IF a consulta falha THEN o sistema SHALL dizer que não foi possível testar e permitir tentar de novo, sem afirmar que a região não é atendida. (AD-009) `AREA-45`
8. The system SHALL anunciar o resultado do teste a leitores de tela sem mover o foco. (RNF-07) `AREA-46`
9. WHEN uma área ou a retirada muda com um CEP completo no teste THEN o sistema SHALL consultar de novo e mostrar o resultado novo. (AD-009) `AREA-78`
10. WHEN o CEP passa a ter menos de 8 números com uma consulta em andamento THEN o sistema SHALL não mostrar o resultado dela. (AD-009) `AREA-79`

**Independent Test**: Testar um CEP atendido, um não atendido com a retirada ligada e o mesmo com ela desligada.

---

## Edge Cases

- WHEN um CEP começa com zero, como 01001-000, THEN o sistema SHALL aceitá-lo e mostrá-lo com os 8 números. `AREA-47`
- WHEN o CEP inicial é igual ao final THEN o sistema SHALL aceitar a área com um só CEP. `AREA-48`
- WHEN a loja não tem áreas THEN o sistema SHALL dizer que não há áreas cadastradas e oferecer "Nova área", mantendo o teste de CEP e a retirada. `AREA-49`
- WHILE a lista carrega o sistema SHALL mostrar o componente de carregamento do design system, sem mostrar uma lista vazia. `AREA-50`
- IF a lista não carrega THEN o sistema SHALL dizer que não foi possível carregar as áreas e oferecer "Tentar de novo". `AREA-51`
- IF a mudança de um interruptor falha THEN o sistema SHALL voltar o controle à posição anterior e dizer que a mudança não foi salva. `AREA-52`
- IF um salvamento falha THEN o sistema SHALL manter os dados digitados e dizer que nada foi salvo. `AREA-53`
- IF uma criação chega com o ID de uma área que a loja já tem, por clique duplo ou nova tentativa, THEN o sistema SHALL manter uma só área, com os dados desse último envio, e conferir o cruzamento só com as outras áreas. `AREA-54`
- WHILE a janela é mais estreita que a tabela o sistema SHALL rolar a tabela na horizontal dentro do próprio espaço, sem rolagem horizontal da página. `AREA-55`
- WHEN a loja tem mais de 100 áreas THEN o sistema SHALL entregar no máximo 100 por resposta da API e mostrar todas na tela. (RNF-03) `AREA-56`
- The system SHALL registrar mudanças de área e de retirada em log estruturado com ID de correlação, e não gravar em log o CEP consultado por clientes. (RNF-06) `AREA-57`
- The system SHALL passar no axe, sem violações de nível AA, com todos os controles operáveis por teclado. (RNF-07) `AREA-58`

---

## Implicit-Requirement Dimensions

| Dimension | Where it is covered |
| --- | --- |
| Input validation & bounds | AREA-12 a AREA-15, AREA-24, AREA-25, AREA-47, AREA-60 a AREA-62, AREA-76 |
| Failure / partial-failure states | AREA-45, AREA-51, AREA-52, AREA-53 |
| Idempotency / retry / duplicate handling | AREA-54 |
| Auth boundaries & rate limits | AREA-34 a AREA-37, AREA-72, AREA-23, AREA-26. Limite de tentativas: N/A because o RNF-05 só o exige em login, recuperação de senha e checkout |
| Concurrency / ordering | AREA-09, AREA-44, AREA-65, AREA-79, AREA-69 a AREA-71 |
| Data lifecycle / expiry | AREA-17, AREA-31. Expiração: N/A because uma área vale até a loja mudá-la |
| Observability | AREA-57 |
| External-dependency failure | N/A because a regra não usa serviço externo (AREA-21) |
| State-transition integrity | AREA-06, AREA-07, AREA-08, AREA-30, AREA-59, AREA-66, AREA-67, AREA-75 |

## Dependencies

- `design-system`: componentes.
- `fundacao`: banco com isolamento por loja.
- `cadastro-e-login`: sessão, papéis, loja da sessão e tela de acesso negado.
- `configuracao-da-loja`: é dona da regra de publicação (RN-23), que AREA-59, AREA-66 e AREA-67 usam, e do endereço de retirada. Lê desta spec as áreas ligadas e a situação da retirada.
- `escolha-de-horario` e `checkout-e-reserva` consultam a regra de AREA-18 e AREA-19.
- `vitrine-e-carrinho` é dona do rodapé, que passa a mostrar o endereço (AREA-73 e AREA-74). Os testes da VITR-66 mudam junto.

---

## Requirement Traceability

| Requirement ID | Story | Phase | Status |
| --- | --- | --- | --- |
| AREA-01 | P1: Cadastrar as áreas e taxas | T4, T11 | Verified |
| AREA-02 | P1: Cadastrar as áreas e taxas | T4, T12 | Verified |
| AREA-03 | P1: Cadastrar as áreas e taxas | T12 | Verified |
| AREA-04 | P1: Cadastrar as áreas e taxas | T4, T12, T17 | Verified |
| AREA-05 | P1: Cadastrar as áreas e taxas | T12 | Verified |
| AREA-06 | P1: Cadastrar as áreas e taxas | T5, T7, T13 | Verified |
| AREA-07 | P1: Cadastrar as áreas e taxas | T5, T7, T13 | Verified |
| AREA-08 | P1: Cadastrar as áreas e taxas | T1, T4, T5, T12, T13 | Verified |
| AREA-09 | P1: Cadastrar as áreas e taxas | T4, T9 | Verified |
| AREA-10 | P1: Cadastrar as áreas e taxas | T1, T4 | Verified |
| AREA-11 | P1: Cadastrar as áreas e taxas | T1, T4 | Verified |
| AREA-12 | P1: Cadastrar as áreas e taxas | T2, T12 | Verified |
| AREA-13 | P1: Cadastrar as áreas e taxas | T1, T2, T12 | Verified |
| AREA-14 | P1: Cadastrar as áreas e taxas | T2, T12 | Verified |
| AREA-15 | P1: Cadastrar as áreas e taxas | T1, T2, T10, T12 | Verified |
| AREA-16 | P1: Cadastrar as áreas e taxas | T10, T12 | Verified |
| AREA-17 | P1: Cadastrar as áreas e taxas | T9 | Verified |
| AREA-18 | P1: Saber se um CEP é atendido e por quanto | T7 | Verified |
| AREA-19 | P1: Saber se um CEP é atendido e por quanto | T7 | Verified |
| AREA-20 | P1: Saber se um CEP é atendido e por quanto | T7, T17 | Verified |
| AREA-21 | P1: Saber se um CEP é atendido e por quanto | T7 | Verified |
| AREA-22 | P1: Saber se um CEP é atendido e por quanto | T7 | Verified |
| AREA-23 | P1: Saber se um CEP é atendido e por quanto | T7 | Verified |
| AREA-24 | P1: Saber se um CEP é atendido e por quanto | T2, T7 | Verified |
| AREA-25 | P1: Saber se um CEP é atendido e por quanto | T2, T7 | Verified |
| AREA-26 | P1: Saber se um CEP é atendido e por quanto | T7 | Verified |
| AREA-27 | P1: Ligar ou desligar a retirada na loja | T6, T14 | Verified |
| AREA-28 | P1: Ligar ou desligar a retirada na loja | T6, T7, T14 | Verified |
| AREA-29 | P1: Ligar ou desligar a retirada na loja | T7, T17 | Verified |
| AREA-30 | P1: Ligar ou desligar a retirada na loja | T3, T5, T6 | Verified |
| AREA-31 | P1: Ligar ou desligar a retirada na loja | T9 | Verified |
| AREA-32 | P1: Ligar ou desligar a retirada na loja | T14 | Verified |
| AREA-33 | P1: Ligar ou desligar a retirada na loja | T1, T6 | Verified |
| AREA-34 | P1: Limitar o acesso ao `owner` da loja | T11 | Verified |
| AREA-35 | P1: Limitar o acesso ao `owner` da loja | T9 | Verified |
| AREA-36 | P1: Limitar o acesso ao `owner` da loja | T9 | Verified |
| AREA-37 | P1: Limitar o acesso ao `owner` da loja | T1, T9 | Verified |
| AREA-38 | P1: Limitar o acesso ao `owner` da loja | T7 | Verified |
| AREA-39 | P2: Testar um CEP no painel | T15 | Verified |
| AREA-40 | P2: Testar um CEP no painel | T15 | Verified |
| AREA-41 | P2: Testar um CEP no painel | T15 | Verified |
| AREA-42 | P2: Testar um CEP no painel | T15 | Verified |
| AREA-43 | P2: Testar um CEP no painel | T15 | Verified |
| AREA-44 | P2: Testar um CEP no painel | T15 | Verified |
| AREA-45 | P2: Testar um CEP no painel | T15 | Verified |
| AREA-46 | P2: Testar um CEP no painel | T15, T18 | Verified |
| AREA-47 | Edge Cases | T2, T11 | Verified |
| AREA-48 | Edge Cases | T1, T2 | Verified |
| AREA-49 | Edge Cases | T11 | Verified |
| AREA-50 | Edge Cases | T11 | Verified |
| AREA-51 | Edge Cases | T11 | Verified |
| AREA-52 | Edge Cases | T13, T14 | Verified |
| AREA-53 | Edge Cases | T12 | Verified |
| AREA-54 | Edge Cases | T4, T12 | Verified |
| AREA-55 | Edge Cases | T11, T18 | Verified |
| AREA-56 | Edge Cases | T4, T11 | Verified |
| AREA-57 | Edge Cases | T9, T19 | Verified |
| AREA-58 | Edge Cases | T18 | Verified |
| AREA-59 | P1: Cadastrar as áreas e taxas | T5, T13, T17 | Verified |
| AREA-60 | P1: Cadastrar as áreas e taxas | T1, T2, T12 | Verified |
| AREA-61 | P1: Cadastrar as áreas e taxas | T2, T4 | Verified |
| AREA-62 | P1: Cadastrar as áreas e taxas | T2, T4, T10, T12 | Verified |
| AREA-63 | P1: Cadastrar as áreas e taxas | T4 | Verified |
| AREA-64 | P1: Cadastrar as áreas e taxas | T4, T11 | Verified |
| AREA-65 | P1: Cadastrar as áreas e taxas | T4 | Verified |
| AREA-66 | P1: Ligar ou desligar a retirada na loja | T6, T14 | Verified |
| AREA-67 | P1: Ligar ou desligar a retirada na loja | T6, T14 | Verified |
| AREA-68 | P1: Ligar ou desligar a retirada na loja | T6 | Verified |
| AREA-69 | P1: Ligar ou desligar a retirada na loja | T9 | Verified |
| AREA-70 | P1: Ligar ou desligar a retirada na loja | T9 | Verified |
| AREA-71 | P1: Ligar ou desligar a retirada na loja | T3, T9 | Verified |
| AREA-72 | P1: Limitar o acesso ao `owner` da loja | T9 | Verified |
| AREA-73 | P1: Ligar ou desligar a retirada na loja | T8, T16, T17 | Verified |
| AREA-74 | P1: Ligar ou desligar a retirada na loja | T8, T16 | Verified |
| AREA-75 | P1: Cadastrar as áreas e taxas | T4 | Verified |
| AREA-76 | P1: Cadastrar as áreas e taxas | T10, T12 | Verified |
| AREA-77 | P1: Ligar ou desligar a retirada na loja | T14 | Verified |
| AREA-78 | P2: Testar um CEP no painel | T15 | Verified |
| AREA-79 | P2: Testar um CEP no painel | T15 | Verified |
| AREA-80 | P1: Ligar ou desligar a retirada na loja | T14 | Verified |

**Coverage:** 80 total, 80 mapped to tasks, 0 unmapped.

---

## Differences from the source

| Source shows | Product shows | Confirmed |
| --- | --- | --- |
| `painel-06-areas-de-entrega`: "dona" ao lado do nome da pessoa no menu | "Dona ou dono", feito em `cadastro-e-login` | y - AD-024 (item 1) |
| `painel-06-areas-de-entrega`: menu sem opção de sair | Botão "Sair" junto do nome da loja e da pessoa, feito em `cadastro-e-login` | y - AD-024 (item 2) |
| VITR-66 de `vitrine-e-carrinho`: endereço nunca no rodapé | O endereço aparece com a retirada ligada (AREA-73) e some com ela desligada (AREA-74) | y - AD-024 (item 5) |
| Cartão "Retirada na loja" sem aviso | Aviso de que o endereço fica público | y - AD-049 |

O que a captura não desenha (formulário de área, CEP atendido, retirada desligada ou sem endereço, recusas, lista vazia, carregamento e erro) está nos critérios como comportamento, conforme a AD-010.

## Sources

- `docs/product/REQUIREMENTS.md` - RF-05, RF-09, RN-01, RN-11, RN-12, RN-23, RN-26, RN-27, RNF-03, RNF-06, RNF-07, RNF-10 e permissões
- `docs/product/USER_STORIES.md` - US-05
- `.specs/STATE.md` - AD-008 (ViaCEP não decide taxa), AD-009 (testar CEP e retirada), AD-010 (valores iniciais e telas sem imagem), AD-013 e AD-014 (loja publicada e endereço de retirada), AD-024 (itens 1, 2, 5 e 43 a 45), AD-048, AD-049, AD-050
- `docs/architecture/DATABASE_DESIGN.md`, seção "Faixas de CEP" - faixa com as duas pontas incluídas e áreas ativas sem cruzamento
- `docs/architecture/ADR/0003-multi-tenancy.md` - isolamento por loja
- ![painel-06-areas-de-entrega](captures/painel-06-areas-de-entrega.png) - binding - lista de áreas com faixa, taxa e interruptor, teste de CEP com região não atendida e retirada ligada

---

## Success Criteria

- [ ] Nos testes com cadastros simultâneos de faixas que se cruzam, só um é aceito.
- [ ] O mesmo CEP dá o mesmo resultado no painel e na consulta pública.
- [ ] Todos os testes de acesso cruzado de áreas respondem 404.
