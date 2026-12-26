# Escolha de horário Tasks

## Execution Protocol (MANDATORY -- do not skip)

Implement these tasks with the `tlc-spec-driven` skill: **activate it by name and follow its Execute flow and Critical Rules.** Do not search for skill files by filesystem path. The skill is the source of truth for the full flow (per-task cycle, sub-agent delegation, the walk, check_proofs, the Verifier and the screens sub-agent).

**If the skill cannot be activated, STOP and tell the user - do not proceed without it.**

---

**Design**: `.specs/features/escolha-de-horario/design.md`
**Status**: Approved
**Approved**: 2026-12-26 - user: "Sim"
**Build**: `pnpm build`; `pnpm typecheck`; `pnpm lint`
**Run integration**: `pnpm test:integration --reporter=verbose`

---

## Before Execute

1. Design e tarefas aprovados pelo usuário.
2. Quem constrói lê `docs/architecture/ENGINEERING_GUIDE.md` e o `design.md` antes da primeira tarefa.
3. As fases 1 e 2 rodam ao mesmo tempo. A fase 2 usa uma api falsa com o Contrato HTTP do design.
4. Nenhum teste chama o ViaCEP de verdade.
5. São dois pull requests: fase 1; depois fases 2 e 3, com a verificação.

---

## Test Coverage Matrix

> Generated from codebase, project guidelines, and spec - confirm before Execute. Guidelines found: `CONTRIBUTING.md`, `vitest.config.ts`, `docs/architecture/ENGINEERING_GUIDE.md` (seção 8).

| Code Layer | Required Test Type | Coverage Expectation | Location Pattern | Run Command |
| ---------- | ------------------ | -------------------- | ---------------- | ----------- |
| Funções puras e schemas | unit | Todos os ramos e os limites exatos da spec | `apps/**/src/**/*.unit.test.ts` | `pnpm test:unit` |
| Casos de uso, repositórios e rotas | integration | Um teste por critério, com PostgreSQL real e duas lojas: sucesso, 401, 403, 404, 409, 422 e disputas | `apps/api/test/*.int.test.ts` | `pnpm test:integration` |
| Telas | integration | Um teste por critério, no Chromium, contra uma api falsa com o contrato do design. A jornada usa tudo real | `apps/web/test/*.int.test.ts` | `pnpm test:integration` |

## Gate Check Commands

> Generated from codebase - confirm before Execute.

| Gate Level | When to Use | Command |
| ---------- | ----------- | ------- |
| Quick | Tarefas só com testes de unidade | `pnpm lint && pnpm typecheck && pnpm test:unit` |
| Full | Tarefas com banco ou navegador. Durante as fases, só os arquivos do próprio grupo; a suíte inteira roda ao juntar os grupos | `pnpm lint && pnpm typecheck && pnpm test:unit && pnpm test:integration` |
| Build | Fim de cada fase | `pnpm build && pnpm lint && pnpm typecheck && pnpm test:unit && pnpm test:integration` |

---

## Execution Plan

As setas mostram só dependências dentro da fase. As de fases anteriores estão em cada tarefa.

### Phase 1: Api

```
T5
T1 → T2
T2 → T3
T3 → T4
T6 → T7
```

### Phase 2: Telas

```
T8 → T10
T9 → T10
T10 → T11
T10 → T12
T11 → T13
T12 → T13
T12 → T14
T8 → T15
```

### Phase 3: Fechamento

```
T16
T17
T18
```

---

## Task Breakdown

### Phase 1 tasks: Api

#### T1: Ler o que cada data oferece

**What**: Consulta de hoje até o limite, com semana, registros, bloqueios e datas fechadas
**Where**: `apps/api/src/scheduling/infrastructure/availability.repository.ts`
**Depends on**: None
**Requirement**: HORA-02, HORA-03, HORA-07, HORA-08, HORA-09, HORA-10, HORA-11, HORA-12, HORA-49, HORA-62, HORA-64, HORA-73

**Done when**:

- [x] Às 10h00, com antecedência de 4 horas, o horário das 14h00 é possível; às 10h01, não
- [x] Com registro próprio e semana mudada, cada horário usa o número certo
- [x] Às 2h UTC de 7 de maio, hoje é 6 de maio em São Paulo
- [ ] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(api): read what each date offers`

#### T2: Escolher o grupo de dias e o primeiro horário

**What**: Funções puras `findFirst` e `getWeek`
**Where**: `apps/api/src/scheduling/domain/availability.ts`
**Depends on**: T1
**Requirement**: HORA-04, HORA-14, HORA-15, HORA-53, HORA-69, HORA-70

**Done when**:

- [x] Data antes de hoje ou depois do limite cai na ponta mais próxima
- [x] O último grupo termina no limite
- [x] Horário com menos vagas que a quantidade não é o primeiro possível
- [x] A verificação `quick` passa

**Tests**: unit
**Gate**: quick
**Commit**: `feat(api): find the first time that fits an order`

#### T3: Responder a disponibilidade

**What**: `GET /stores/{slug}/availability`
**Where**: `apps/api/src/scheduling/presentation/storefront-availability.controller.ts`
**Depends on**: T2
**Requirement**: HORA-36, HORA-47, HORA-51, HORA-53, HORA-54, HORA-55, HORA-75

**Done when**:

- [x] Quantidade 0, 21, 1,5 e texto respondem 422
- [x] O motivo da data fechada não aparece em nenhuma parte da resposta
- [x] Consultar não cria nem muda registro
- [x] Com 365 dias de limite, a resposta traz 7 dias
- [ ] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(api): tell the storefront the available times`

#### T4: Provar que a reserva aceita o que foi mostrado

**What**: Teste que reserva cada horário possível e disputa a última vaga
**Where**: `apps/api/test/storefront-availability-promise.int.test.ts`
**Depends on**: T3
**Requirement**: HORA-03, HORA-04, HORA-58

**Done when**:

- [x] Todo horário mostrado como possível é reservado, e nenhum dos outros
- [x] Vaga tomada depois da consulta: a reserva responde 409
- [ ] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `test(api): reserve every time shown as available`

#### T5: Dizer se a loja faz entrega

**What**: `isDeliveryOffered` no perfil público
**Where**: `apps/api/src/tenants/stores.service.ts`
**Depends on**: None
**Requirement**: HORA-22, HORA-23

**Done when**:

- [x] Sem área ligada, é falso; com uma, verdadeiro
- [x] Área de outra loja não conta
- [ ] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(api): tell the storefront if the store delivers`

#### T6: Consultar o ViaCEP

**What**: Cliente com 3 segundos de limite e a variável `VIACEP_URL`
**Where**: `apps/api/src/scheduling/infrastructure/viacep.ts`
**Depends on**: None
**Requirement**: HORA-27, HORA-28, HORA-30, HORA-60

**Done when**:

- [x] Resposta certa, sem rua, sem bairro, `erro`, 500, texto que não é JSON e silêncio são testados com um servidor falso
- [x] O log traz o tipo da falha e o ID de correlação, sem o CEP
- [ ] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(api): read an address from ViaCEP`

#### T7: Responder o endereço de um CEP

**What**: `GET /stores/{slug}/address`
**Where**: `apps/api/src/scheduling/application/address-lookup.ts`
**Depends on**: T6
**Requirement**: HORA-29, HORA-30, HORA-52, HORA-54

**Done when**:

- [x] CEP não atendido ou inválido não chega ao ViaCEP
- [x] A consulta externa acontece fora da transação do banco
- [ ] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(api): suggest the address of a CEP`

### Phase 2 tasks: Telas

#### T8: Escrever dias e horários

**What**: `formatDate` e `formatWindow` em `lib` e a conversão para o seletor
**Where**: `apps/web/src/app/loja/[slug]/horario/to-picker-days.ts`
**Depends on**: None
**Requirement**: HORA-05, HORA-06, HORA-50, HORA-61, HORA-72, HORA-73

**Done when**:

- [x] Os textos não mudam com o fuso do aparelho
- [x] As telas da agenda continuam iguais
- [x] A verificação `quick` passa

**Tests**: unit
**Gate**: quick
**Commit**: `feat(web): write the days and times of a store`

#### T9: Guardar a escolha no navegador

**What**: Leitura e gravação no `sessionStorage`, por loja
**Where**: `apps/web/src/lib/time-choice.ts`
**Depends on**: None
**Requirement**: HORA-40

**Done when**:

- [x] Texto estragado ou armazenamento recusado não quebra a tela
- [x] A escolha de uma loja não aparece em outra
- [x] A verificação `quick` passa

**Tests**: unit
**Gate**: quick
**Commit**: `feat(web): keep the chosen time in the browser`

#### T10: Mostrar dias e horários

**What**: A tela com a quantidade do carrinho e o seletor
**Where**: `apps/web/src/app/loja/[slug]/horario/schedule-view.tsx`
**Depends on**: T8, T9
**Requirement**: HORA-01, HORA-04, HORA-05, HORA-06, HORA-10, HORA-14, HORA-32, HORA-33, HORA-38, HORA-39, HORA-44, HORA-50, HORA-59, HORA-61, HORA-62, HORA-63, HORA-66, HORA-67, HORA-74

**Done when**:

- [x] Com o carrinho vazio, usa 1 arranjo
- [x] O primeiro dia e o primeiro horário possíveis abrem marcados
- [x] Nada aparece antes de o carrinho ser lido
- [ ] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(web): show the days and times of a store`

#### T11: Mudar de semana

**What**: "Outra data", "Semana anterior" e "Próxima semana"
**Where**: `apps/web/src/app/loja/[slug]/horario/week-navigation.tsx`
**Depends on**: T10
**Requirement**: HORA-15

**Done when**:

- [x] Nas pontas, o botão correspondente fica indisponível
- [x] O foco vai para o grupo novo
- [ ] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(web): look for a time in other weeks`

#### T12: Escolher como receber

**What**: Entrega ou retirada, CEP, taxa e endereço
**Where**: `apps/web/src/app/loja/[slug]/horario/receive-choice.tsx`
**Depends on**: T10
**Requirement**: HORA-13, HORA-16, HORA-17, HORA-18, HORA-19, HORA-21, HORA-22, HORA-23, HORA-24, HORA-25, HORA-26, HORA-27, HORA-31, HORA-57, HORA-65

**Done when**:

- [x] A taxa aparece antes do endereço
- [x] Só o resultado do último CEP aparece, com respostas fora de ordem
- [x] Sem retirada, nenhum texto a sugere
- [ ] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(web): choose delivery or pickup`

#### T13: Resumir e seguir

**What**: Resumo com total, botão e página temporária da etapa de dados
**Where**: `apps/web/src/app/loja/[slug]/horario/order-summary.tsx`
**Depends on**: T11, T12
**Requirement**: HORA-17, HORA-20, HORA-21, HORA-28, HORA-34, HORA-35, HORA-37, HORA-40, HORA-68, HORA-76

**Done when**:

- [x] O total soma a taxa só na entrega
- [x] Voltar da etapa de dados recupera a escolha e consulta de novo
- [x] Sem rua, a escolha salva diz que o endereço falta
- [ ] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(web): go on with the chosen time`

#### T14: Recuperar de uma falha

**What**: Tela de falha, "Falar com a loja" e loja despublicada
**Where**: `apps/web/src/app/loja/[slug]/horario/schedule-failure.tsx`
**Depends on**: T12
**Requirement**: HORA-41, HORA-42, HORA-43, HORA-71

**Done when**:

- [x] "Tentar de novo" mantém o CEP
- [x] Um 404 mostra página não encontrada, e não a falha
- [ ] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(web): recover when the times do not load`

#### T15: Mostrar a próxima vaga

**What**: Linha na página da loja
**Where**: `apps/web/src/app/loja/[slug]/next-slot.tsx`
**Depends on**: T8
**Requirement**: HORA-45, HORA-46, HORA-48, HORA-69, HORA-70

**Done when**:

- [x] Uma consulta lenta não atrasa a foto nem os arranjos
- [x] O teste de velocidade continua abaixo de 2,5 segundos
- [ ] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(web): show the next time of a store`

### Phase 3 tasks: Fechamento

#### T16: Percorrer a jornada com tudo real

**What**: Navegador, web, api, PostgreSQL e um ViaCEP falso
**Where**: `apps/web/test/time-choice-journey.int.test.ts`
**Depends on**: T7, T13, T14, T15
**Requirement**: HORA-01, HORA-17, HORA-27, HORA-35, HORA-36, HORA-45

**Done when**:

- [x] Com o ViaCEP certo e fora do ar, a taxa e o total são iguais
- [x] Nenhuma vaga é ocupada
- [x] A jornada passa três vezes seguidas
- [ ] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `test(web): cover the journey of choosing a time`

#### T17: Conferir a acessibilidade

**What**: Axe e teclado na tela, na falha e na página da loja
**Where**: `apps/web/test/time-choice-accessibility.int.test.ts`
**Depends on**: T13, T14, T15
**Requirement**: HORA-33, HORA-59

**Done when**:

- [x] Sem violações AA a 390 e a 1.280 px
- [x] A escolha inteira funciona só com o teclado
- [ ] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `test(web): check the choice of a time for accessibility`

#### T18: Dizer que a semana mostrada não tem horário

**What**: A frase que manda ver outra semana
**Where**: `apps/web/src/app/loja/[slug]/horario/day-and-time.tsx`
**Depends on**: T10, T11
**Requirement**: HORA-77

**Done when**:

- [x] A frase aparece só quando os dias mostrados não têm horário possível e outra data tem
- [x] A frase de HORA-38 continua igual quando nenhuma data serve
- [ ] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(web): point to another week when the shown one is full`

---

## Checks

O título de cada teste de integração começa pelo ID do critério. Quando um critério tem uma parte na api e outra na tela, os dois testes levam o ID. O teste de HORA-75 leva também AGEN-81, que esperava por esta rota.

**C1** - WHEN o cliente usa "Escolher entrega e horário" no carrinho THEN o sistema SHALL mostrar a etapa de `.specs/features/escolha-de-horario/captures/vitrine-04-entrega-e-horario.png`, com a quantidade de arranjos do carrinho. (HORA-01, AC 1)
Proof: browser captures/vitrine-04-entrega-e-horario.running.png

**C2** - O sistema SHALL calcular as vagas livres de um horário em uma data como vagas menos arranjos reservados do registro próprio e, sem registro, como as vagas da semana padrão. (HORA-02, AC 2)
Proof: run integration | ✓ HORA-02

**C3** - O sistema SHALL contar como reservados os arranjos de pedidos que ainda aguardam pagamento. (HORA-03, AC 3)
Proof: run integration | ✓ HORA-03

**C4** - WHEN um horário tem vagas livres iguais ou maiores que os arranjos do carrinho e cumpre as demais regras THEN o sistema SHALL mostrá-lo como possível, com a quantidade de vagas. (HORA-04, AC 4)
Proof: run integration | ✓ HORA-04

**C5** - WHEN um horário tem 2 vagas livres e o carrinho tem 3 arranjos THEN o sistema SHALL mostrá-lo sem opção de escolha e com o texto "Só 2 vagas, você precisa de 3". (HORA-05, AC 5)
Proof: run integration | ✓ HORA-05

**C6** - WHEN um horário tem 0 vagas livres THEN o sistema SHALL mostrá-lo sem opção de escolha e com o texto "Esgotado". (HORA-06, AC 6)
Proof: run integration | ✓ HORA-06

**C7** - WHILE a antecedência da loja é de 4 horas o sistema SHALL permitir escolher às 10h00 um horário que começa às 14h00 do mesmo dia, e não permitir mais às 10h01. (HORA-07, AC 7)
Proof: run integration | ✓ HORA-07

**C8** - WHILE o limite da loja é de 30 dias futuros e hoje é 1º de março o sistema SHALL oferecer datas até 31 de março e nenhuma depois. (HORA-08, AC 8)
Proof: run integration | ✓ HORA-08

**C9** - WHILE um horário está bloqueado em uma data o sistema SHALL deixá-lo fora da lista daquela data. (HORA-09, AC 9)
Proof: run integration | ✓ HORA-09

**C10** - WHILE uma data está fechada ou não tem nenhum horário o sistema SHALL mostrar o dia sem opção de escolha e com o texto "Fechado". (HORA-10, AC 10)
Proof: run integration | ✓ HORA-10

**C11** - WHEN uma data tem registro próprio de um horário que já saiu da semana padrão THEN o sistema SHALL continuar oferecendo esse horário naquela data, conforme as vagas do registro. (HORA-11, AC 11)
Proof: run integration | ✓ HORA-11

**C12** - WHILE um horário novo cruza, em uma data, com um horário antigo que tem registro próprio o sistema SHALL deixar o novo fora daquela data. (HORA-12, AC 12)
Proof: run integration | ✓ HORA-12

**C13** - WHEN o cliente alterna entre "Entrega" e "Retirada" THEN o sistema SHALL manter os mesmos horários e as mesmas vagas. (HORA-13, AC 13)
Proof: run integration | ✓ HORA-13

**C14** - O sistema SHALL mostrar 7 dias seguidos a partir de hoje, no fuso da loja, sem passar do limite de dias futuros. (HORA-14, AC 14)
Proof: run integration | ✓ HORA-14

**C15** - WHEN o cliente usa "Outra data" THEN o sistema SHALL mostrar os 7 dias seguintes na mesma grade, com a mesma indicação de possível, esgotado ou fechado, e oferecer "Semana anterior" e "Próxima semana" até o limite de dias futuros. (HORA-15, AC 15)
Proof: run integration | ✓ HORA-15

**C16** - WHILE falta menos que a antecedência mínima da loja para um horário começar, ou ele já começou, o sistema SHALL mostrá-lo riscado, sem opção de escolha e com o texto "Prazo encerrado". (HORA-61, AC 16)
Proof: run integration | ✓ HORA-61

**C17** - WHILE uma data só tem horários bloqueados o sistema SHALL mostrar o dia sem opção de escolha e com o texto "Fechado". (HORA-62, AC 17)
Proof: run integration | ✓ HORA-62

**C18** - WHILE uma data tem horários visíveis e nenhum possível para o carrinho, por falta de vagas ou por antecedência, o sistema SHALL mostrar o dia sem opção de escolha e com o texto "Esgotado". (HORA-63, AC 18)
Proof: run integration | ✓ HORA-63

**C19** - WHEN uma data tem registro próprio só das 8h às 10h e as vagas das 10h às 12h mudaram na semana padrão THEN o sistema SHALL usar, naquela data, o registro no primeiro horário e o número novo da semana no segundo. (HORA-64, AC 19)
Proof: run integration | ✓ HORA-64

**C20** - O sistema SHALL informar ao seletor de horário, para cada dia, se ele está fechado, incluindo o dia só com horários bloqueados, esgotado ou com horário possível. (HORA-72, AC 20)
Proof: run integration | ✓ HORA-72

**C21** - O sistema SHALL informar ao seletor de horário, para cada horário visível, as vagas livres e se a antecedência venceu, calculada no servidor. (HORA-73, AC 21)
Proof: run integration | ✓ HORA-73

**C22** - WHEN o visitante usa "Ver horários" na página da loja com arranjos no carrinho THEN o sistema SHALL calcular os horários para a quantidade total do carrinho. (HORA-74, AC 22)
Proof: run integration | ✓ HORA-74

**C23** - O sistema SHALL deixar o motivo de uma data fechada fora da resposta pública de horários. (HORA-75, AC 23)
Proof: run integration | ✓ HORA-75

**C24** - WHEN o cliente completa os 8 números do CEP THEN o sistema SHALL consultar as áreas de entrega da loja sem exigir outro toque. (HORA-16, AC 1)
Proof: run integration | ✓ HORA-16

**C25** - WHEN o CEP está em uma área ativa THEN o sistema SHALL mostrar a taxa dessa área, como em "Entrega por R$ 18,00.", e somá-la ao total. (HORA-17, AC 2)
Proof: run integration | ✓ HORA-17

**C26** - IF o CEP não está em nenhuma área ativa e a loja oferece retirada THEN o sistema SHALL mostrar "Não atendemos esta região. Confira o CEP ou escolha retirar na loja.". (HORA-18, AC 3)
Proof: run integration | ✓ HORA-18

**C27** - IF o CEP não está em nenhuma área ativa e a loja não oferece retirada THEN o sistema SHALL mostrar "Não atendemos esta região. Confira o CEP.". (HORA-19, AC 4)
Proof: run integration | ✓ HORA-19

**C28** - WHILE "Entrega" está escolhida e não há CEP atendido o sistema SHALL mostrar "Informe um CEP atendido para continuar." no lugar de "Usar este horário". (HORA-20, AC 5)
Proof: run integration | ✓ HORA-20

**C29** - WHEN o cliente escolhe "Retirada" THEN o sistema SHALL mostrar o endereço de retirada da loja seguido de "Sem taxa.", esconder o CEP e retirar a taxa do total. (HORA-21, AC 6)
Proof: run integration | ✓ HORA-21

**C30** - WHILE a retirada está desligada ou sem endereço o sistema SHALL oferecer só "Entrega". (HORA-22, AC 7)
Proof: run integration | ✓ HORA-22

**C31** - WHILE a loja não tem área de entrega ativa o sistema SHALL oferecer só "Retirada". (HORA-23, AC 8)
Proof: run integration | ✓ HORA-23

**C32** - WHEN o cliente volta de "Retirada" para "Entrega" THEN o sistema SHALL recuperar o CEP que ele havia informado. (HORA-24, AC 9)
Proof: run integration | ✓ HORA-24

**C33** - WHILE a loja não oferece retirada o sistema SHALL não mostrar em nenhum texto da etapa, nem nas mensagens de erro, a sugestão de retirar na loja. (HORA-65, AC 10)
Proof: run integration | ✓ HORA-65

**C34** - WHEN o ViaCEP devolve bairro e cidade de um CEP atendido THEN o sistema SHALL mostrá-los antes da taxa, como em "Batel, Curitiba. Entrega por R$ 18,00.". (HORA-25, AC 1)
Proof: run integration | ✓ HORA-25

**C35** - WHEN o ViaCEP devolve a cidade sem o bairro THEN o sistema SHALL mostrar só a cidade antes da taxa. (HORA-26, AC 2)
Proof: run integration | ✓ HORA-26

**C36** - IF o ViaCEP não responde em 3 segundos, responde com erro ou não conhece o CEP THEN o sistema SHALL mostrar só a taxa, como em "Entrega por R$ 18,00.", e permitir usar o horário. (HORA-27, AC 3)
Proof: run integration | ✓ HORA-27

**C37** - IF o ViaCEP não devolve a rua THEN o sistema SHALL informar à etapa de dados que o endereço precisa ser digitado. (HORA-28, AC 4)
Proof: run integration | ✓ HORA-28

**C38** - O sistema SHALL decidir atendimento e taxa só pelas áreas de entrega da loja, mesmo quando a cidade devolvida pelo ViaCEP é outra ou o CEP não existe para ele. (HORA-29, AC 5)
Proof: run integration | ✓ HORA-29

**C39** - O sistema SHALL enviar ao ViaCEP somente o CEP, a partir da API e nunca do navegador do cliente. (HORA-30, AC 6)
Proof: run integration | ✓ HORA-30

**C40** - WHILE a resposta do ViaCEP não chega o sistema SHALL mostrar a taxa e os horários já conhecidos, sem esperar por ela. (HORA-31, AC 7)
Proof: run integration | ✓ HORA-31

**C41** - WHEN o cliente toca em um dia com horário possível THEN o sistema SHALL mostrar os horários daquele dia e marcar o primeiro possível. (HORA-32, AC 1)
Proof: run integration | ✓ HORA-32

**C42** - WHEN o cliente toca em um horário possível THEN o sistema SHALL marcá-lo com a quantidade de vagas e a palavra "selecionado", e desmarcar o anterior. (HORA-33, AC 2)
Proof: run integration | ✓ HORA-33

**C43** - WHEN o dia, o horário, a forma de receber ou o CEP mudam THEN o sistema SHALL atualizar o resumo com data, horário, forma de receber e total. (HORA-34, AC 3)
Proof: run integration | ✓ HORA-34

**C44** - WHEN o cliente usa "Usar este horário" THEN o sistema SHALL abrir a etapa de dados com a data, o horário, a forma de receber, o CEP e a taxa mostrados. (HORA-35, AC 4)
Proof: run integration | ✓ HORA-35

**C45** - O sistema SHALL deixar a quantidade de vagas livres igual antes e depois de o cliente marcar um horário e usar "Usar este horário". (HORA-36, AC 5)
Proof: run integration | ✓ HORA-36

**C46** - WHILE nenhum horário está marcado o sistema SHALL não oferecer "Usar este horário". (HORA-37, AC 6)
Proof: run integration | ✓ HORA-37

**C47** - IF nenhuma data até o limite tem horário possível para o carrinho THEN o sistema SHALL dizer que não há horários para aquela quantidade e manter o carrinho. (HORA-38, AC 7)
Proof: run integration | ✓ HORA-38

**C48** - WHEN o cliente usa "Voltar" THEN o sistema SHALL abrir o carrinho com os mesmos itens. (HORA-39, AC 8)
Proof: run integration | ✓ HORA-39

**C49** - WHEN o cliente volta da etapa de dados THEN o sistema SHALL recuperar forma de receber, CEP, data e horário, e consultar a disponibilidade de novo. (HORA-40, AC 9)
Proof: run integration | ✓ HORA-40

**C50** - WHEN o cliente abre a etapa pela primeira vez e há horário possível THEN o sistema SHALL deixar marcados o primeiro dia possível e o primeiro horário possível dele. (HORA-66, AC 10)
Proof: run integration | ✓ HORA-66

**C51** - WHEN o visitante usa "Ver horários" na página da loja, ou abre a etapa direto, com o carrinho vazio, THEN o sistema SHALL mostrar dias e horários calculados para 1 arranjo. (HORA-67, AC 11)
Proof: run integration | ✓ HORA-67

**C52** - WHILE o carrinho está vazio o sistema SHALL não oferecer "Usar este horário" e oferecer um caminho para escolher os arranjos. (HORA-68, AC 12)
Proof: run integration | ✓ HORA-68

**C53** - WHILE a etapa de dados não existe, WHEN o cliente usa "Usar este horário" THEN o sistema SHALL dizer que a etapa ainda não está disponível, manter o carrinho e a escolha, e oferecer a volta aos horários. (HORA-76, AC 13)
Proof: run integration | ✓ HORA-76

**C76** - IF nenhum dos dias mostrados tem horário possível para o carrinho, mas outra data até o limite tem, THEN o sistema SHALL dizer que não há horários para aquela quantidade nesta semana e pedir para ver outra semana. (HORA-77, AC 14)
Proof: run integration | ✓ HORA-77

**C54** - IF a consulta de horários falha THEN o sistema SHALL mostrar `.specs/features/escolha-de-horario/captures/estado-vitrine-erro.png`. (HORA-41, AC 1)
Proof: browser captures/estado-vitrine-erro.running.png

**C55** - WHEN o cliente usa "Tentar de novo" e a consulta funciona THEN o sistema SHALL mostrar a etapa com os horários e o CEP já informado. (HORA-42, AC 2)
Proof: run integration | ✓ HORA-42

**C56** - WHEN o cliente usa "Falar com a loja" THEN o sistema SHALL abrir uma conversa no WhatsApp com o telefone da loja, sem número de pedido. (HORA-43, AC 3)
Proof: run integration | ✓ HORA-43

**C57** - WHILE a consulta está em andamento o sistema SHALL mostrar blocos no formato dos dias e horários, sem oferecer "Usar este horário". (HORA-44, AC 4)
Proof: run integration | ✓ HORA-44

**C58** - WHEN o visitante abre a página da loja e há horário possível THEN o sistema SHALL mostrar o mais próximo, no formato "Próxima vaga: hoje, das 16h às 18h". (HORA-45, AC 1)
Proof: run integration | ✓ HORA-45

**C59** - WHEN o próximo horário possível não é hoje THEN o sistema SHALL trocar "hoje" pela data curta, como em "Próxima vaga: sex., 7 de maio, das 10h às 12h". (HORA-46, AC 2)
Proof: run integration | ✓ HORA-46

**C60** - O sistema SHALL calcular a próxima vaga com as mesmas regras de vagas, antecedência, limite de dias, bloqueio e data fechada da etapa de horário. (HORA-47, AC 3)
Proof: run integration | ✓ HORA-47

**C61** - IF a consulta da próxima vaga falha THEN o sistema SHALL mostrar a página da loja com os arranjos normalmente e sem a linha "Próxima vaga". (HORA-48, AC 4)
Proof: run integration | ✓ HORA-48

**C62** - O sistema SHALL calcular a próxima vaga para 1 arranjo, qualquer que seja o carrinho do visitante. (HORA-69, AC 5)
Proof: run integration | ✓ HORA-69

**C63** - WHILE não há horário possível até o limite de dias futuros o sistema SHALL deixar a linha "Próxima vaga" fora da página da loja. (HORA-70, AC 6)
Proof: run integration | ✓ HORA-70

**C64** - WHEN o relógio marca 2h UTC de 7 de maio e a loja está em `America/Sao_Paulo` THEN o sistema SHALL tratar 6 de maio como hoje, qualquer que seja o fuso do aparelho do cliente. (HORA-49, Edge Cases)
Proof: run integration | ✓ HORA-49

**C65** - WHEN o carrinho tem 1 arranjo THEN o sistema SHALL usar o singular, como em "Seu arranjo ocupa 1 vaga." e "1 vaga". (HORA-50, Edge Cases)
Proof: run integration | ✓ HORA-50

**C66** - IF a API recebe uma quantidade que não é um número inteiro de 1 a 20 THEN o sistema SHALL recusar a consulta sem devolver horários. (HORA-51, Edge Cases)
Proof: run integration | ✓ HORA-51

**C67** - IF a API recebe um CEP que não tem exatamente 8 números THEN o sistema SHALL recusar a consulta sem chamar o ViaCEP. (HORA-52, Edge Cases)
Proof: run integration | ✓ HORA-52

**C68** - IF a API recebe um período que começa antes de hoje ou passa do limite de dias futuros THEN o sistema SHALL devolver só as datas entre hoje e o limite. (HORA-53, Edge Cases)
Proof: run integration | ✓ HORA-53

**C69** - IF a loja não existe ou não está publicada THEN o sistema SHALL responder 404 às consultas de horário, de CEP e de próxima vaga. (HORA-54, Edge Cases)
Proof: run integration | ✓ HORA-54

**C70** - WHEN a loja é despublicada enquanto o cliente está na etapa THEN o sistema SHALL mostrar página não encontrada na consulta seguinte, e não a tela de falha ao carregar. (HORA-71, Edge Cases)
Proof: run integration | ✓ HORA-71

**C71** - WHEN duas lojas têm horários no mesmo dia THEN o sistema SHALL devolver só os da loja do endereço acessado. (HORA-55, Edge Cases)
Proof: run integration | ✓ HORA-55

**C72** - WHEN o cliente digita um segundo CEP antes de a resposta do primeiro chegar THEN o sistema SHALL mostrar só o resultado do último CEP. (HORA-57, Edge Cases)
Proof: run integration | ✓ HORA-57

**C73** - WHEN um horário mostrado como possível é preenchido por outra pessoa antes de o cliente pagar THEN o sistema SHALL deixar a decisão para a reserva em `checkout-e-reserva`, que recusa a compra com 409. (HORA-58, Edge Cases)
Proof: run integration | ✓ HORA-58

**C74** - WHEN a tela tem 390 px de largura ou mais THEN o sistema SHALL mostrar todos os dias e horários sem rolagem horizontal. (HORA-59, Edge Cases)
Proof: run integration | ✓ HORA-59

**C75** - WHEN a consulta ao ViaCEP falha THEN o sistema SHALL registrar um log estruturado com ID de correlação e tipo da falha, sem o CEP. (HORA-60, Edge Cases)
Proof: run integration | ✓ HORA-60

---

## Handoff

**Dispatched:** none
**Settled mid-build:** none
**Walked:** em um Chromium automatizado, com a web compilada. Página da loja (`/loja/casa-jacinta`): mostra a próxima vaga. Etapa: na loja, abrir um arranjo, pôr 2 no carrinho e usar "Escolher entrega e horário"; com o CEP 80420000 aparecem bairro, cidade, taxa e total; "Usar este horário" abre a etapa temporária de dados. Só retirada: desligar a única área de entrega. Falha: responder 500 à consulta de horários e abrir `/loja/casa-jacinta/horario`. A jornada (`apps/web/test/time-choice-journey.int.test.ts`) usa api, PostgreSQL, armazenamento de fotos e um ViaCEP falso de verdade. As capturas `.running.png` usam a api falsa (`apps/web/test/fake-api.ts`, hoje em 6 de maio de 2027), em janelas de 390 x 1105 e 390 x 844, escala 2, carrinho com 2 arranjos de R$ 154,00, retirada ligada, CEP 80420000 e o dia 7 escolhido.
