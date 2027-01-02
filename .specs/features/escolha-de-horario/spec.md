# Escolha de horário Specification

**Approved**: 2026-12-26 - user: "Sim"

## Problem Statement

Quem compra flores precisa confiar que o arranjo chega no dia e na hora escolhidos. O Florize cumpre isso mostrando só o que a equipe consegue atender para o carrinho inteiro, com a taxa certa para o CEP. Esta feature entrega a consulta de disponibilidade, a etapa "Entrega e horário" da compra e a linha "Próxima vaga" da página da loja.

## Goals

- [ ] Todo horário que a tela deixa escolher tem, no momento da consulta, vagas para o carrinho inteiro e respeita antecedência, limite de dias, bloqueios e datas fechadas.
- [ ] O cliente sabe a taxa de entrega antes de informar seus dados.
- [ ] A compra continua quando a consulta de endereço está fora do ar.

## Out of Scope

| Feature | Reason |
| --- | --- |
| Reservar a vaga | Escolher horário não reserva. A vaga é ocupada em `checkout-e-reserva` |
| Definir horários, vagas, bloqueios, datas fechadas e antecedência | São de `agenda-e-capacidade` |
| Cadastrar faixas de CEP e calcular taxa e atendimento | São de `areas-de-entrega`. Aqui só se pergunta e se mostra o resultado |
| Campos para digitar o endereço | Ficam na etapa de dados, em `checkout-e-reserva`. Aqui só se informa se a sugestão existe |
| Tela de horário preenchido durante a compra | É de `checkout-e-reserva`, que usa a consulta desta feature |
| Carrinho, estado de carrinho vazio e o restante da página da loja | São de `vitrine-e-carrinho` |
| Segurar a vaga enquanto o cliente navega, lista de espera e aviso de vaga nova | Não estão nos requisitos |

---

## Assumptions & Open Questions

Todas as linhas foram confirmadas pelo usuário. Os itens citados são os do pacote de detalhes aceito na AD-024.

| Assumption / decision | Chosen default | Rationale | Confirmed? |
| --- | --- | --- | --- |
| Origem do endereço | ViaCEP, consultado pela API só com o CEP, com digitação manual de reserva. Nunca decide taxa nem atendimento | AD-008 | y |
| Horário novo em data com registro antigo | Não é oferecido onde cruza | AD-004 | y |
| Registro próprio | É de cada horário em uma data. Os outros horários da mesma data seguem a semana padrão | AD-021 | y |
| Lista de formas de receber | Só as que a loja oferece: retirada ligada, com endereço, e ao menos uma área ativa para entrega | AD-009 e AD-014 | y |
| Loja despublicada | Responde 404 para compra nova, inclusive para quem já estava na etapa | AD-015 e RN-27 | y |
| O que aparece quando a antecedência já passou | O horário fica visível, riscado, com o motivo "Prazo encerrado" | AD-024, item 18 | y |
| Texto do dia sem nenhum horário possível | "Fechado" quando a data está fechada, não tem horário ou só tem horários bloqueados; "Esgotado" nos demais casos | AD-024, item 20 | y |
| "Ver horários" com o carrinho vazio | Mostra horários para 1 arranjo, sem seguir adiante | AD-024, item 36 | y |
| "Próxima vaga" | Vale para 1 arranjo e some quando não há vaga | AD-024, item 49 | y |
| Seleção ao abrir a etapa | Primeiro dia e primeiro horário possíveis já marcados | AD-024, item 53 | y |
| Dias mostrados na etapa | 7 dias seguidos, a partir de hoje | AD-024, item 53 | y |
| Tempo limite do ViaCEP | 3 segundos | AD-024, item 53 | y |
| O que "Outra data" abre | Os 7 dias seguintes na mesma grade, com "Semana anterior" e "Próxima semana" | AD-051 | y |
| Destino de "Usar este horário" até o checkout existir | Uma página simples diz que a etapa de dados ainda não está disponível | AD-051 | y |
| Semana mostrada sem horário possível, com horário em outra | Uma frase diz isso e pede para ver outra semana | AD-052 | y |

**Open questions:** none - all resolved or logged above

---

## User Stories

### P1: Ver só os horários que servem para o carrinho ⭐ MVP

**User Story**: As a cliente, I want ver os dias e horários que a loja consegue atender so that eu confie na data.

**Why P1**: É a promessa do produto. Atende RF-13, RN-02, RN-04 a RN-07, RN-25 e US-07.

**Acceptance Criteria**:

1. WHEN o cliente usa "Escolher entrega e horário" no carrinho THEN the system SHALL mostrar a etapa de `.specs/features/escolha-de-horario/captures/vitrine-04-entrega-e-horario.png`, com a quantidade de arranjos do carrinho **HORA-01** (RF-13) Composição da tela substituída por MARC-44 e MARC-45 (marca-da-loja).
2. The system SHALL calcular as vagas livres de um horário em uma data como vagas menos arranjos reservados do registro próprio e, sem registro, como as vagas da semana padrão **HORA-02** (RN-02, RN-09)
3. The system SHALL contar como reservados os arranjos de pedidos que ainda aguardam pagamento **HORA-03** (RN-03, RN-10)
4. WHEN um horário tem vagas livres iguais ou maiores que os arranjos do carrinho e cumpre as demais regras THEN the system SHALL mostrá-lo como possível, com a quantidade de vagas **HORA-04** (RF-13)
5. WHEN um horário tem 2 vagas livres e o carrinho tem 3 arranjos THEN the system SHALL mostrá-lo sem opção de escolha e com o texto "Só 2 vagas, você precisa de 3" **HORA-05** (US-07)
6. WHEN um horário tem 0 vagas livres THEN the system SHALL mostrá-lo sem opção de escolha e com o texto "Esgotado" **HORA-06** (RF-13)
7. WHILE a antecedência da loja é de 4 horas the system SHALL permitir escolher às 10h00 um horário que começa às 14h00 do mesmo dia, e não permitir mais às 10h01 **HORA-07** (RN-04, US-07)
8. WHILE o limite da loja é de 30 dias futuros e hoje é 1º de março the system SHALL oferecer datas até 31 de março e nenhuma depois **HORA-08** (RN-05)
9. WHILE um horário está bloqueado em uma data the system SHALL deixá-lo fora da lista daquela data **HORA-09** (RN-06, US-04)
10. WHILE uma data está fechada ou não tem nenhum horário the system SHALL mostrar o dia sem opção de escolha e com o texto "Fechado" **HORA-10** (RN-06)
11. WHEN uma data tem registro próprio de um horário que já saiu da semana padrão THEN the system SHALL continuar oferecendo esse horário naquela data, conforme as vagas do registro **HORA-11** (RN-09)
12. WHILE um horário novo cruza, em uma data, com um horário antigo que tem registro próprio the system SHALL deixar o novo fora daquela data **HORA-12** (RN-25, AD-004)
13. WHEN o cliente alterna entre "Entrega" e "Retirada" THEN the system SHALL manter os mesmos horários e as mesmas vagas **HORA-13** (RN-07)
14. The system SHALL mostrar 7 dias seguidos a partir de hoje, no fuso da loja, sem passar do limite de dias futuros **HORA-14** (RF-13, RN-05)
15. WHEN o cliente usa "Outra data" THEN the system SHALL mostrar os 7 dias seguintes na mesma grade, com a mesma indicação de possível, esgotado ou fechado, e oferecer "Semana anterior" e "Próxima semana" até o limite de dias futuros **HORA-15** (RN-05, AD-051)
16. WHILE falta menos que a antecedência mínima da loja para um horário começar, ou ele já começou, the system SHALL mostrá-lo riscado, sem opção de escolha e com o texto "Prazo encerrado" **HORA-61** (RN-04, US-07, AD-024)
17. WHILE uma data só tem horários bloqueados the system SHALL mostrar o dia sem opção de escolha e com o texto "Fechado" **HORA-62** (RN-06, AD-024)
18. WHILE uma data tem horários visíveis e nenhum possível para o carrinho, por falta de vagas ou por antecedência, the system SHALL mostrar o dia sem opção de escolha e com o texto "Esgotado" **HORA-63** (RF-13, AD-024)
19. WHEN uma data tem registro próprio só das 8h às 10h e as vagas das 10h às 12h mudaram na semana padrão THEN the system SHALL usar, naquela data, o registro no primeiro horário e o número novo da semana no segundo **HORA-64** (RN-09, AD-021)
20. The system SHALL informar ao seletor de horário, para cada dia, se ele está fechado, incluindo o dia só com horários bloqueados, esgotado ou com horário possível **HORA-72** (AD-024, FUND-88)
21. The system SHALL informar ao seletor de horário, para cada horário visível, as vagas livres e se a antecedência venceu, calculada no servidor **HORA-73** (RN-04, AD-024, FUND-138)
22. WHEN o visitante usa "Ver horários" na página da loja com arranjos no carrinho THEN the system SHALL calcular os horários para a quantidade total do carrinho **HORA-74** (RF-13, VITR-64)
23. The system SHALL deixar o motivo de uma data fechada fora da resposta pública de horários **HORA-75** (AD-024, AGEN-81)

**Independent Test**: com um horário de 2 vagas livres, abrir a etapa com 2 arranjos e conseguir escolher; voltar, passar o carrinho para 3 e ver o mesmo horário indisponível com o motivo.

---

### P1: Escolher como receber e saber a taxa ⭐ MVP

**User Story**: As a cliente, I want informar o CEP ou escolher a retirada so that eu saiba quanto vou pagar antes de preencher meus dados.

**Why P1**: A entrega só é aceita em área atendida. Atende RF-13, RN-07, RN-12, AD-009 e US-05.

**Acceptance Criteria**:

1. WHEN o cliente completa os 8 números do CEP THEN the system SHALL consultar as áreas de entrega da loja sem exigir outro toque **HORA-16** (RN-12)
2. WHEN o CEP está em uma área ativa THEN the system SHALL mostrar a taxa dessa área, como em "Entrega por R$ 18,00.", e somá-la ao total **HORA-17** (RN-12, US-05)
3. IF o CEP não está em nenhuma área ativa e a loja oferece retirada THEN the system SHALL mostrar "Não atendemos esta região. Confira o CEP ou escolha retirar na loja." **HORA-18** (RN-12, US-05)
4. IF o CEP não está em nenhuma área ativa e a loja não oferece retirada THEN the system SHALL mostrar "Não atendemos esta região. Confira o CEP." **HORA-19** (RN-12, AD-009)
5. WHILE "Entrega" está escolhida e não há CEP atendido the system SHALL mostrar "Informe um CEP atendido para continuar." no lugar de "Usar este horário" **HORA-20** (RN-12)
6. WHEN o cliente escolhe "Retirada" THEN the system SHALL mostrar o endereço de retirada da loja seguido de "Sem taxa.", esconder o CEP e retirar a taxa do total **HORA-21** (RN-07)
7. WHILE a retirada está desligada ou sem endereço the system SHALL oferecer só "Entrega" **HORA-22** (AD-009, AD-014)
8. WHILE a loja não tem área de entrega ativa the system SHALL oferecer só "Retirada" **HORA-23** (AD-009)
9. WHEN o cliente volta de "Retirada" para "Entrega" THEN the system SHALL recuperar o CEP que ele havia informado **HORA-24**
10. WHILE a loja não oferece retirada the system SHALL não mostrar em nenhum texto da etapa, nem nas mensagens de erro, a sugestão de retirar na loja **HORA-65** (AD-009, US-05)

**Independent Test**: com uma área de CEP a R$ 18,00, digitar um CEP dentro dela e ver a taxa no total; digitar um CEP de fora e ver a recusa; escolher retirada e ver o total sem taxa.

---

### P1: Endereço sugerido pelo CEP, sem depender dele ⭐ MVP

**User Story**: As a cliente, I want que rua, bairro e cidade venham do CEP so that eu digite menos, e que a compra continue se isso falhar.

**Why P1**: É uma dependência externa sem garantia no caminho da compra. Atende RN-26 e AD-008.

**Acceptance Criteria**:

1. WHEN o ViaCEP devolve bairro e cidade de um CEP atendido THEN the system SHALL mostrá-los antes da taxa, como em "Batel, Curitiba. Entrega por R$ 18,00." **HORA-25** (RN-26)
2. WHEN o ViaCEP devolve a cidade sem o bairro THEN the system SHALL mostrar só a cidade antes da taxa **HORA-26** (RN-26)
3. IF o ViaCEP não responde em 3 segundos, responde com erro ou não conhece o CEP THEN the system SHALL mostrar só a taxa, como em "Entrega por R$ 18,00.", e permitir usar o horário **HORA-27** (RN-26, AD-008)
4. IF o ViaCEP não devolve a rua THEN the system SHALL informar à etapa de dados que o endereço precisa ser digitado **HORA-28** (RN-26, AD-008)
5. The system SHALL decidir atendimento e taxa só pelas áreas de entrega da loja, mesmo quando a cidade devolvida pelo ViaCEP é outra ou o CEP não existe para ele **HORA-29** (RN-26, RN-12)
6. The system SHALL enviar ao ViaCEP somente o CEP, a partir da API e nunca do navegador do cliente **HORA-30** (AD-008, Privacidade)
7. WHILE a resposta do ViaCEP não chega the system SHALL mostrar a taxa e os horários já conhecidos, sem esperar por ela **HORA-31** (RN-26)

**Independent Test**: com o ViaCEP simulado respondendo, com erro, sem rua e sem responder, fazer a mesma escolha nos quatro casos e chegar à etapa de dados com a mesma taxa.

---

### P1: Usar o horário escolhido ⭐ MVP

**User Story**: As a cliente, I want marcar um horário e seguir so that eu preencha os dados sabendo o que escolhi.

**Why P1**: Liga a disponibilidade ao checkout. Atende RF-13 e US-07.

**Acceptance Criteria**:

1. WHEN o cliente toca em um dia com horário possível THEN the system SHALL mostrar os horários daquele dia e marcar o primeiro possível **HORA-32** (RF-13)
2. WHEN o cliente toca em um horário possível THEN the system SHALL marcá-lo com a quantidade de vagas e a palavra "selecionado", e desmarcar o anterior **HORA-33** (RNF-07)
3. WHEN o dia, o horário, a forma de receber ou o CEP mudam THEN the system SHALL atualizar o resumo com data, horário, forma de receber e total **HORA-34** (RF-13)
4. WHEN o cliente usa "Usar este horário" THEN the system SHALL abrir a etapa de dados com a data, o horário, a forma de receber, o CEP e a taxa mostrados **HORA-35** (RF-13)
5. The system SHALL deixar a quantidade de vagas livres igual antes e depois de o cliente marcar um horário e usar "Usar este horário" **HORA-36** (RF-13)
6. WHILE nenhum horário está marcado the system SHALL não oferecer "Usar este horário" **HORA-37**
7. IF nenhuma data até o limite tem horário possível para o carrinho THEN the system SHALL dizer que não há horários para aquela quantidade e manter o carrinho **HORA-38** (AD-010)
8. WHEN o cliente usa "Voltar" THEN the system SHALL abrir o carrinho com os mesmos itens **HORA-39**
9. WHEN o cliente volta da etapa de dados THEN the system SHALL recuperar forma de receber, CEP, data e horário, e consultar a disponibilidade de novo **HORA-40**
10. WHEN o cliente abre a etapa pela primeira vez e há horário possível THEN the system SHALL deixar marcados o primeiro dia possível e o primeiro horário possível dele **HORA-66** (AD-024)
11. WHEN o visitante usa "Ver horários" na página da loja, ou abre a etapa direto, com o carrinho vazio, THEN the system SHALL mostrar dias e horários calculados para 1 arranjo **HORA-67** (AD-024)
12. WHILE o carrinho está vazio the system SHALL não oferecer "Usar este horário" e oferecer um caminho para escolher os arranjos **HORA-68** (AD-024)
13. WHILE a etapa de dados não existe, WHEN o cliente usa "Usar este horário" THEN the system SHALL dizer que a etapa ainda não está disponível, manter o carrinho e a escolha, e oferecer a volta aos horários **HORA-76** (AD-051)
14. IF nenhum dos dias mostrados tem horário possível para o carrinho, mas outra data até o limite tem, THEN the system SHALL dizer que não há horários para aquela quantidade nesta semana e pedir para ver outra semana, como em "Não há horários para 2 arranjos nesta semana. Veja outra semana." **HORA-77** (AD-052)

**Independent Test**: trocar o dia, ver o primeiro horário possível marcado, usar o horário e conferir no banco que nenhuma vaga foi ocupada. Esvaziar o carrinho, usar "Ver horários" e ver a disponibilidade para 1 arranjo, sem caminho para a etapa de dados.

---

### P1: Recuperar de uma falha ao carregar ⭐ MVP

**User Story**: As a cliente, I want saber que o carrinho está salvo quando os horários não carregam so that eu tente de novo sem recomeçar.

**Why P1**: Sem horários a compra para. Atende RF-13, RF-18 (contato) e AD-003.

**Acceptance Criteria**:

1. IF a consulta de horários falha THEN the system SHALL mostrar `.specs/features/escolha-de-horario/captures/estado-vitrine-erro.png` **HORA-41** (RF-13)
2. WHEN o cliente usa "Tentar de novo" e a consulta funciona THEN the system SHALL mostrar a etapa com os horários e o CEP já informado **HORA-42** (RF-13)
3. WHEN o cliente usa "Falar com a loja" THEN the system SHALL abrir uma conversa no WhatsApp com o telefone da loja, sem número de pedido **HORA-43** (AD-003)
4. WHILE a consulta está em andamento the system SHALL mostrar blocos no formato dos dias e horários, sem oferecer "Usar este horário" **HORA-44**

**Independent Test**: derrubar a API com a etapa aberta, ver a tela de falha, religar e usar "Tentar de novo" com o carrinho intacto.

---

### P1: Próxima vaga na página da loja ⭐ MVP

**User Story**: As a visitante, I want ver a próxima vaga logo na entrada so that eu saiba se a loja me atende a tempo.

**Why P1**: Faz parte do RF-10, obrigatório, e entra na etapa 4 do roadmap (AD-009).

**Acceptance Criteria**:

1. WHEN o visitante abre a página da loja e há horário possível THEN the system SHALL mostrar o mais próximo, no formato "Próxima vaga: hoje, das 16h às 18h" **HORA-45** (RF-10, AD-009)
2. WHEN o próximo horário possível não é hoje THEN the system SHALL trocar "hoje" pela data curta, como em "Próxima vaga: sex., 7 de maio, das 10h às 12h" **HORA-46** (RF-10)
3. The system SHALL calcular a próxima vaga com as mesmas regras de vagas, antecedência, limite de dias, bloqueio e data fechada da etapa de horário **HORA-47** (RN-04, RN-05, RN-06)
4. IF a consulta da próxima vaga falha THEN the system SHALL mostrar a página da loja com os arranjos normalmente e sem a linha "Próxima vaga" **HORA-48** (RF-10, AD-024)
5. The system SHALL calcular a próxima vaga para 1 arranjo, qualquer que seja o carrinho do visitante **HORA-69** (AD-024)
6. WHILE não há horário possível até o limite de dias futuros the system SHALL deixar a linha "Próxima vaga" fora da página da loja **HORA-70** (AD-024)

**Independent Test**: com o próximo horário possível às 16h de hoje, abrir a página da loja e ver a linha; bloquear esse horário, recarregar e ver o seguinte.

---

## Edge Cases

- WHEN o relógio marca 2h UTC de 7 de maio e a loja está em `America/Sao_Paulo` THEN the system SHALL tratar 6 de maio como hoje, qualquer que seja o fuso do aparelho do cliente **HORA-49** (RNF-10)
- WHEN o carrinho tem 1 arranjo THEN the system SHALL usar o singular, como em "Seu arranjo ocupa 1 vaga." e "1 vaga" **HORA-50**
- IF a API recebe uma quantidade que não é um número inteiro de 1 a 20 THEN the system SHALL recusar a consulta sem devolver horários **HORA-51** (AD-007)
- IF a API recebe um CEP que não tem exatamente 8 números THEN the system SHALL recusar a consulta sem chamar o ViaCEP **HORA-52**
- IF a API recebe um período que começa antes de hoje ou passa do limite de dias futuros THEN the system SHALL devolver só as datas entre hoje e o limite **HORA-53** (RN-05, RNF-03)
- IF a loja não existe ou não está publicada THEN the system SHALL responder 404 às consultas de horário, de CEP e de próxima vaga **HORA-54** (US-06, RN-27)
- WHEN a loja é despublicada enquanto o cliente está na etapa THEN the system SHALL mostrar página não encontrada na consulta seguinte, e não a tela de falha ao carregar **HORA-71** (RN-27, AD-015)
- WHEN duas lojas têm horários no mesmo dia THEN the system SHALL devolver só os da loja do endereço acessado **HORA-55** (RN-01)
- WHEN o cliente digita um segundo CEP antes de a resposta do primeiro chegar THEN the system SHALL mostrar só o resultado do último CEP **HORA-57**
- WHEN um horário mostrado como possível é preenchido por outra pessoa antes de o cliente pagar THEN the system SHALL deixar a decisão para a reserva em `checkout-e-reserva`, que recusa a compra com 409 **HORA-58** (RN-03)
- WHEN a tela tem 390 px de largura ou mais THEN the system SHALL mostrar todos os dias e horários sem rolagem horizontal **HORA-59** (RNF-07)
- WHEN a consulta ao ViaCEP falha THEN the system SHALL registrar um log estruturado com ID de correlação e tipo da falha, sem o CEP **HORA-60** (RNF-06)

### Implicit-requirement dimensions

| Dimension | Coverage |
| --- | --- |
| Input validation & bounds | HORA-51, HORA-52, HORA-53 |
| Failure / partial-failure states | HORA-41, HORA-42, HORA-48 |
| Idempotency / retry / duplicate handling | N/A because a feature só consulta e não grava nada (HORA-36) |
| Auth boundaries & rate limits | HORA-54, HORA-71, HORA-55. Limite de tentativas: N/A because a RNF-05 só o exige em login, recuperação de senha e checkout |
| Concurrency / ordering | HORA-57, HORA-58 |
| Data lifecycle / expiry | N/A because nenhum dado novo é guardado no servidor; o CEP só é salvo quando o pedido é criado |
| Observability | HORA-60 |
| External-dependency failure | HORA-27, HORA-28, HORA-31 |
| State-transition integrity | N/A because consultar e escolher não mudam estado no servidor |

---

## Requirement Traceability

| Requirement ID | Story | Phase | Status |
| --- | --- | --- | --- |
| HORA-01 | P1: Ver só os horários que servem para o carrinho | T10, T16 | Verified |
| HORA-02 | P1: Ver só os horários que servem para o carrinho | T1 | Verified |
| HORA-03 | P1: Ver só os horários que servem para o carrinho | T1, T4 | Verified |
| HORA-04 | P1: Ver só os horários que servem para o carrinho | T2, T4, T10 | Verified |
| HORA-05 | P1: Ver só os horários que servem para o carrinho | T8, T10 | Verified |
| HORA-06 | P1: Ver só os horários que servem para o carrinho | T8, T10 | Verified |
| HORA-07 | P1: Ver só os horários que servem para o carrinho | T1 | Verified |
| HORA-08 | P1: Ver só os horários que servem para o carrinho | T1 | Verified |
| HORA-09 | P1: Ver só os horários que servem para o carrinho | T1 | Verified |
| HORA-10 | P1: Ver só os horários que servem para o carrinho | T1, T10 | Verified |
| HORA-11 | P1: Ver só os horários que servem para o carrinho | T1 | Verified |
| HORA-12 | P1: Ver só os horários que servem para o carrinho | T1 | Verified |
| HORA-13 | P1: Ver só os horários que servem para o carrinho | T12 | Verified |
| HORA-14 | P1: Ver só os horários que servem para o carrinho | T2, T10 | Verified |
| HORA-15 | P1: Ver só os horários que servem para o carrinho | T2, T11 | Verified |
| HORA-16 | P1: Escolher como receber e saber a taxa | T12 | Verified |
| HORA-17 | P1: Escolher como receber e saber a taxa | T12, T13, T16 | Verified |
| HORA-18 | P1: Escolher como receber e saber a taxa | T12 | Verified |
| HORA-19 | P1: Escolher como receber e saber a taxa | T12 | Verified |
| HORA-20 | P1: Escolher como receber e saber a taxa | T13 | Verified |
| HORA-21 | P1: Escolher como receber e saber a taxa | T12, T13 | Verified |
| HORA-22 | P1: Escolher como receber e saber a taxa | T5, T12 | Verified |
| HORA-23 | P1: Escolher como receber e saber a taxa | T5, T12 | Verified |
| HORA-24 | P1: Escolher como receber e saber a taxa | T12 | Verified |
| HORA-25 | P1: Endereço sugerido pelo CEP, sem depender dele | T12 | Verified |
| HORA-26 | P1: Endereço sugerido pelo CEP, sem depender dele | T12 | Verified |
| HORA-27 | P1: Endereço sugerido pelo CEP, sem depender dele | T6, T12, T16 | Verified |
| HORA-28 | P1: Endereço sugerido pelo CEP, sem depender dele | T6, T13 | Verified |
| HORA-29 | P1: Endereço sugerido pelo CEP, sem depender dele | T7 | Verified |
| HORA-30 | P1: Endereço sugerido pelo CEP, sem depender dele | T6, T7 | Verified |
| HORA-31 | P1: Endereço sugerido pelo CEP, sem depender dele | T12 | Verified |
| HORA-32 | P1: Usar o horário escolhido | T10 | Verified |
| HORA-33 | P1: Usar o horário escolhido | T10, T17 | Verified |
| HORA-34 | P1: Usar o horário escolhido | T13 | Verified |
| HORA-35 | P1: Usar o horário escolhido | T13, T16 | Verified |
| HORA-36 | P1: Usar o horário escolhido | T3, T16 | Verified |
| HORA-37 | P1: Usar o horário escolhido | T13 | Verified |
| HORA-38 | P1: Usar o horário escolhido | T10 | Verified |
| HORA-39 | P1: Usar o horário escolhido | T10 | Verified |
| HORA-40 | P1: Usar o horário escolhido | T9, T13 | Verified |
| HORA-41 | P1: Recuperar de uma falha ao carregar | T14 | Verified |
| HORA-42 | P1: Recuperar de uma falha ao carregar | T14 | Verified |
| HORA-43 | P1: Recuperar de uma falha ao carregar | T14 | Verified |
| HORA-44 | P1: Recuperar de uma falha ao carregar | T10 | Verified |
| HORA-45 | P1: Próxima vaga na página da loja | T15, T16 | Verified |
| HORA-46 | P1: Próxima vaga na página da loja | T15 | Verified |
| HORA-47 | P1: Próxima vaga na página da loja | T3 | Verified |
| HORA-48 | P1: Próxima vaga na página da loja | T15 | Verified |
| HORA-49 | Edge Cases | T1 | Verified |
| HORA-50 | Edge Cases | T8, T10 | Verified |
| HORA-51 | Edge Cases | T3 | Verified |
| HORA-52 | Edge Cases | T7 | Verified |
| HORA-53 | Edge Cases | T2, T3 | Verified |
| HORA-54 | Edge Cases | T3, T7 | Verified |
| HORA-55 | Edge Cases | T3 | Verified |
| HORA-57 | Edge Cases | T12 | Verified |
| HORA-58 | Edge Cases | T4 | Verified |
| HORA-59 | Edge Cases | T10, T17 | Verified |
| HORA-60 | Edge Cases | T6 | Verified |
| HORA-61 | P1: Ver só os horários que servem para o carrinho | T8, T10 | Verified |
| HORA-62 | P1: Ver só os horários que servem para o carrinho | T1, T10 | Verified |
| HORA-63 | P1: Ver só os horários que servem para o carrinho | T10 | Verified |
| HORA-64 | P1: Ver só os horários que servem para o carrinho | T1 | Verified |
| HORA-65 | P1: Escolher como receber e saber a taxa | T12 | Verified |
| HORA-66 | P1: Usar o horário escolhido | T10 | Verified |
| HORA-67 | P1: Usar o horário escolhido | T10 | Verified |
| HORA-68 | P1: Usar o horário escolhido | T13 | Verified |
| HORA-69 | P1: Próxima vaga na página da loja | T2, T15 | Verified |
| HORA-70 | P1: Próxima vaga na página da loja | T2, T15 | Verified |
| HORA-71 | Edge Cases | T14 | Verified |
| HORA-72 | P1: Ver só os horários que servem para o carrinho | T8 | Verified |
| HORA-73 | P1: Ver só os horários que servem para o carrinho | T1, T8 | Verified |
| HORA-74 | P1: Ver só os horários que servem para o carrinho | T10 | Verified |
| HORA-75 | P1: Ver só os horários que servem para o carrinho | T3 | Verified |
| HORA-76 | P1: Usar o horário escolhido | T13 | Verified |
| HORA-77 | P1: Usar o horário escolhido | T18 | Verified |

**Coverage:** 75 total, 75 mapped to tasks, 0 unmapped. HORA-56 foi retirado: nenhuma consulta desta feature recebe um horário, e HORA-55 prova o isolamento.

---

## Differences from the source

| Source shows | Product shows | Confirmed |
| --- | --- | --- |
| "Entrega" e "Retirada" sempre juntas (`vitrine-04-entrega-e-horario`) | Só as formas que a loja oferece | y - AD-009 |
| Horário indisponível só como "Esgotado" ou por falta de vagas | Também "Prazo encerrado", quando a antecedência venceu | y - AD-024 (item 18) |
| "Fechado" só em dia sem horário | Também no dia que só tem horários bloqueados | y - AD-024 (item 20) |
| Etapa sempre com arranjos no carrinho e "Usar este horário" | Com o carrinho vazio, consulta para 1 arranjo e sem "Usar este horário" | y - AD-024 (item 36) |
| Bairro e cidade sempre antes da taxa | Só a taxa quando o ViaCEP falha ou não conhece o CEP | y - AD-008 |
| "Outra data" sem destino desenhado | Os 7 dias seguintes, com "Semana anterior" e "Próxima semana" | y - AD-051 |
| "Falar com a loja" sem destino definido (`estado-vitrine-erro`) | Abre o WhatsApp da loja | y - AD-003 |
| Título da falha com cerca de 32 px (`estado-vitrine-erro`) | 28 px, o tamanho do componente | y - AD-052 |
| Rótulo do CEP com 16 px (`vitrine-04-entrega-e-horario`) | 15 px, o tamanho do componente | y - AD-052 |
| "Outra data" em duas linhas (`vitrine-04-entrega-e-horario`) | Em uma linha | y - AD-052 |

## Sources

- `docs/product/REQUIREMENTS.md` - RF-10, RF-13, RN-02, RN-04 a RN-07, RN-09, RN-12, RN-25, RN-26, RN-27
- `docs/product/USER_STORIES.md` - US-07 e a parte do cliente na US-05
- `docs/architecture/DATABASE_DESIGN.md`, seção 5 - como a disponibilidade junta semana e registros
- `docs/design/design-system/componentes/SeletorDeHorario.md` e `CampoCep.md` - textos dos estados e seleção ao trocar o dia
- `docs/design/telas/vitrine-04-entrega-e-horario.html` - textos que não cabem na imagem: CEP não atendido, retirada e falta de CEP
- `docs/design/telas/vitrine-01-loja-celular.html` - texto da próxima vaga. A captura é de `vitrine-e-carrinho`
- `.specs/STATE.md` - AD-003, AD-004, AD-007 a AD-010, AD-014, AD-015, AD-021, AD-024, AD-051
- ![vitrine-04-entrega-e-horario](captures/vitrine-04-entrega-e-horario.png) - binding - etapa de forma de receber, CEP, dia e horário, em 390 px de largura
- ![estado-vitrine-erro](captures/estado-vitrine-erro.png) - binding - falha ao carregar os horários

---

## Success Criteria

- [ ] Em teste, todo horário mostrado como possível é aceito pela reserva quando nada muda entre a consulta e o pedido.
- [ ] Com o ViaCEP fora do ar, o cliente chega à etapa de dados e conclui a escolha.
- [ ] A consulta de horários cumpre a RNF-01: 95% das respostas em até 300 ms com 50 usuários simultâneos, medida em staging.
- [ ] Os dois critérios da US-07 têm teste automatizado passando.
- [ ] O axe não aponta falha de nível AA nas duas telas, e a escolha inteira funciona só com o teclado (RNF-07).
