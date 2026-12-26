# Agenda e capacidade Tasks

## Execution Protocol (MANDATORY -- do not skip)

Implement these tasks with the `tlc-spec-driven` skill: **activate it by name and follow its Execute flow and Critical Rules.** Do not search for skill files by filesystem path. The skill is the source of truth for the full flow (per-task cycle, sub-agent delegation, the walk, check_proofs, the Verifier and the screens sub-agent).

**If the skill cannot be activated, STOP and tell the user - do not proceed without it.**

---

**Design**: `.specs/features/agenda-e-capacidade/design.md`
**Status**: Approved
**Approved**: 2026-12-26 - user: "aprovo os dois planos com as três escolhas, pode seguir"
**Build**: `pnpm build`; `pnpm typecheck`; `pnpm lint`
**Run integration**: `pnpm test:integration --reporter=verbose`

---

## Before Execute

1. Design e tarefas aprovados pelo usuário.
2. Quem constrói lê `docs/architecture/ENGINEERING_GUIDE.md` e o `design.md` antes da primeira tarefa.
3. As fases 1 e 2 rodam ao mesmo tempo. A fase 2 usa uma api falsa com o Contrato HTTP do design.
4. São dois pull requests: fase 1; depois fases 2 e 3, com a verificação.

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
T1 → T3
T2 → T3
T3 → T4
T4 → T5
T4 → T6
T6 → T7
T7 → T8
T7 → T9
T8 → T10
T9 → T10
```

### Phase 2: Tela

```
T11 → T13
T12 → T13
T13 → T14
T14 → T15
T15 → T16
T16 → T17
T17 → T18
```

### Phase 3: Fechamento

```
T19
T20
```

---

## Task Breakdown

### Phase 1 tasks: Api

#### T1: Criar as três tabelas

**What**: Migração com `schedule_windows`, `capacity_slots`, `schedule_closures` e a permissão da antecedência, com `DATABASE_DESIGN.md` atualizado
**Where**: `apps/api/prisma/schema.prisma`
**Depends on**: None
**Requirement**: AGEN-09, AGEN-12, AGEN-13, AGEN-20, AGEN-30, AGEN-52, AGEN-57, AGEN-80

**Done when**:

- [x] O banco recusa horários cruzados, vagas fora de 1 a 99, reservado acima das vagas e antecedência diferente de 2, 4 e 24
- [x] As três tabelas têm RLS forçado, e a loja A não lê nem grava linha da loja B
- [x] A migração roda em um banco com lojas e produtos já gravados
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(api): create the tables of the schedule`

#### T2: Escrever as regras da semana

**What**: `findOverlap` e `getToday`, em funções puras
**Where**: `apps/api/src/scheduling/domain/week.ts`
**Depends on**: None
**Requirement**: AGEN-09, AGEN-10, AGEN-11, AGEN-12, AGEN-13, AGEN-46, AGEN-58, AGEN-89, AGEN-91

**Done when**:

- [ ] 8h às 10h e 10h às 12h não se cruzam; 8h às 12h e 11h59 às 13h se cruzam
- [ ] Às 2h UTC de 7 de maio, hoje em São Paulo é 6 de maio
- [ ] Fim às 00:00 e fim igual ao início são recusados; 8h30 às 10h15 é aceito
- [ ] A verificação `quick` passa

**Tests**: unit
**Gate**: quick
**Commit**: `feat(api): add the rules of the week`

#### T3: Ler e salvar a semana

**What**: `GET` e `PUT /store/schedule`, com a antecedência
**Where**: `apps/api/src/scheduling/application/save-week.ts`
**Depends on**: T1, T2
**Requirement**: AGEN-05, AGEN-06, AGEN-07, AGEN-09, AGEN-10, AGEN-11, AGEN-12, AGEN-13, AGEN-15, AGEN-16, AGEN-21, AGEN-49, AGEN-50, AGEN-52, AGEN-53, AGEN-55, AGEN-56, AGEN-57, AGEN-59, AGEN-64, AGEN-69, AGEN-82, AGEN-89, AGEN-91, AGEN-92, AGEN-93, AGEN-95

**Done when**:

- [ ] Uma semana recusada não grava horário nem antecedência
- [ ] Dois salvamentos ao mesmo tempo terminam com uma das duas semanas inteira
- [ ] Trocar 8h às 12h por dois horários de 2 horas é aceito em um salvamento
- [ ] Enviar a mesma semana duas vezes não cria nada a mais
- [ ] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(api): save the week of a store`

#### T4: Ocupar vagas

**What**: `reserve`, com todas as recusas
**Where**: `apps/api/src/scheduling/application/reservations.ts`
**Depends on**: T3
**Requirement**: AGEN-16, AGEN-20, AGEN-33, AGEN-36, AGEN-42, AGEN-50, AGEN-87, AGEN-88, AGEN-96, AGEN-97, AGEN-98, AGEN-99, AGEN-100

**Done when**:

- [ ] 50 reservas simultâneas para 10 vagas: 10 aceitas e um registro, em três rodadas
- [ ] Toda recusa deixa o banco igual, sem registro novo
- [ ] Às 12h00:00 com 2 horas de antecedência, 14h é aceito; um segundo depois, não
- [ ] Cada condição do comando, retirada de propósito, faz ao menos um teste falhar; o roteiro e o resultado ficam em `validation.md`
- [ ] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(api): reserve the capacity of a time`

#### T5: Devolver vagas

**What**: `release`, sem passar de zero
**Where**: `apps/api/src/scheduling/application/reservations.ts`
**Depends on**: T4
**Requirement**: AGEN-90, AGEN-101, AGEN-102

**Done when**:

- [ ] Devolver 3 de 10 permite só mais 3
- [ ] Devolver mais do que o reservado é recusado e não muda nada
- [ ] Com 0 reservados, o registro continua, e mudar a semana não muda aquela data
- [ ] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(api): release the capacity of a time`

#### T6: Avisar as datas que não mudaram

**What**: `unchangedDates` na resposta do salvamento
**Where**: `apps/api/src/scheduling/infrastructure/slot.repository.ts`
**Depends on**: T4
**Requirement**: AGEN-17, AGEN-18, AGEN-19, AGEN-22, AGEN-23, AGEN-25, AGEN-72, AGEN-73, AGEN-74, AGEN-103

**Done when**:

- [ ] Cada data aparece uma vez, de hoje em diante e em ordem
- [ ] Uma data com registro só de outro horário não entra na lista
- [ ] Mudar 8h às 12h para 14h às 18h oferece os dois na data com registro; para 10h às 14h, só o antigo
- [ ] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(api): tell which dates keep the old schedule`

#### T7: Ver e ajustar uma data

**What**: `GET /store/schedule/days/{date}` e a mudança de vagas
**Where**: `apps/api/src/scheduling/application/adjust-capacity.ts`
**Depends on**: T6
**Requirement**: AGEN-08, AGEN-20, AGEN-26, AGEN-27, AGEN-28, AGEN-29, AGEN-30, AGEN-31, AGEN-33, AGEN-34, AGEN-53, AGEN-55, AGEN-57, AGEN-60, AGEN-65, AGEN-76, AGEN-77, AGEN-78, AGEN-82

**Done when**:

- [ ] 7 reservados aceitam 7 vagas e recusam 6, com `reservedUnits` na resposta
- [ ] Uma redução e uma reserva simultâneas nunca deixam mais reservas do que vagas, em 20 rodadas
- [ ] Ajustar uma data não muda a semana nem outra data
- [ ] Um horário novo escondido por um registro antigo responde 404, sem criar registro
- [ ] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(api): change the capacity of a date`

#### T8: Bloquear e liberar um horário

**What**: `PUT` e `DELETE .../block` e a lista de bloqueios
**Where**: `apps/api/src/scheduling/application/block-window.ts`
**Depends on**: T7
**Requirement**: AGEN-32, AGEN-35, AGEN-36, AGEN-37, AGEN-38, AGEN-39, AGEN-40, AGEN-55, AGEN-57, AGEN-64, AGEN-65, AGEN-78, AGEN-105

**Done when**:

- [ ] Bloquear mantém os reservados e recusa reserva nova; liberar volta a aceitar
- [ ] Bloquear duas vezes responde sucesso e não muda nada
- [ ] Liberar mantém o registro e as vagas
- [ ] Liberar um horário sem registro não cria um; um horário escondido responde 404 ao bloquear e ao liberar
- [ ] A lista vem em páginas
- [ ] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(api): block a time of a date`

#### T9: Fechar e reabrir uma data

**What**: `PUT` e `DELETE /store/schedule/closures/{date}` e a lista
**Where**: `apps/api/src/scheduling/application/closures.ts`
**Depends on**: T7
**Requirement**: AGEN-41, AGEN-42, AGEN-43, AGEN-44, AGEN-45, AGEN-46, AGEN-47, AGEN-55, AGEN-57, AGEN-64, AGEN-78, AGEN-79, AGEN-80, AGEN-81, AGEN-85, AGEN-106

**Done when**:

- [ ] Reabrir devolve os horários, menos os bloqueados
- [ ] O fechamento espera uma reserva em andamento, e nenhuma é aceita depois dele
- [ ] Com reservas emendadas de 20 conexões, o fechamento termina em menos de 2 s
- [ ] Se o total reservado mudou desde a leitura, responde 409 com o número novo e não fecha
- [ ] 100 caracteres de motivo são aceitos, e 101 não
- [ ] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(api): close a date`

#### T10: Provar disputas, isolamento e registros

**What**: Troca da semana contra a primeira reserva, acesso cruzado de todas as rotas e logs
**Where**: `apps/api/test/schedule-access.int.test.ts`
**Depends on**: T8, T9
**Requirement**: AGEN-40, AGEN-51, AGEN-55, AGEN-56, AGEN-57, AGEN-66, AGEN-82, AGEN-86, AGEN-100

**Done when**:

- [ ] Nas duas ordens da AGEN-86, nunca nasce registro de um horário removido
- [ ] Toda rota responde 401 sem sessão, 403 para `staff` na escrita e para vínculo revogado, e 404 para outra loja
- [ ] O motivo da data fechada não aparece em nenhum log
- [ ] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `test(api): keep the schedule safe under races`

### Phase 2 tasks: Tela

#### T11: Preparar a grade e as abas

**What**: Ações por linha na grade e aba aberta por fora
**Where**: `apps/web/src/components/tabs/tabs.tsx`
**Depends on**: None
**Requirement**: AGEN-02

**Done when**:

- [ ] As abas continuam funcionando sem a nova opção
- [ ] Setas do teclado mudam a aba também quando ela é aberta por fora
- [ ] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(web): let a screen open a tab`

#### T12: Transformar a semana em linhas

**What**: Lista da api em linhas da grade e o contrário
**Where**: `apps/web/src/app/painel/agenda/week-rows.ts`
**Depends on**: None
**Requirement**: AGEN-03, AGEN-05, AGEN-07, AGEN-60

**Done when**:

- [ ] Os dias aparecem de segunda a domingo, e um horário que não existe no dia vira "Fechado"
- [ ] Ida e volta devolvem a mesma lista
- [ ] 8h30 aparece como "8h30"
- [ ] A verificação `quick` passa

**Tests**: unit
**Gate**: quick
**Commit**: `feat(web): turn the week into rows`

#### T13: Mostrar a semana padrão

**What**: Grade, antecedência, vazio, carregamento e erro, como em `.specs/features/agenda-e-capacidade/captures/painel-05-agenda.png`
**Where**: `apps/web/src/app/painel/agenda/week-tab.tsx`
**Depends on**: T11, T12
**Requirement**: AGEN-01, AGEN-03, AGEN-04, AGEN-14, AGEN-48, AGEN-49, AGEN-61, AGEN-62, AGEN-63, AGEN-71

**Done when**:

- [ ] A aba confere com a captura, com as diferenças aprovadas
- [ ] Não há número de reservas na semana
- [ ] A 390 px, só a grade rola na horizontal
- [ ] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(web): show the week of a store`

#### T14: Criar, editar e remover um horário

**What**: Formulário "Novo horário" e ações da grade
**Where**: `apps/web/src/app/painel/agenda/window-form.tsx`
**Depends on**: T13
**Requirement**: AGEN-05, AGEN-07, AGEN-67, AGEN-68, AGEN-69, AGEN-70, AGEN-89, AGEN-91

**Done when**:

- [ ] Desistir deixa a grade igual
- [ ] Sem dia escolhido, com fim antes do início ou às 00:00, o erro aparece no campo
- [ ] Editar abre com os valores atuais
- [ ] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(web): add a time to the week`

#### T15: Salvar a agenda

**What**: Gravação, recusas, nova tentativa e o aviso das datas
**Where**: `apps/web/src/app/painel/agenda/schedule-screen.tsx`
**Depends on**: T14
**Requirement**: AGEN-06, AGEN-09, AGEN-13, AGEN-15, AGEN-22, AGEN-23, AGEN-24, AGEN-50, AGEN-74

**Done when**:

- [ ] O aviso das datas só some quando é dispensado ou ao sair da página
- [ ] A recusa de horários cruzados diz o dia e os dois horários
- [ ] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(web): save the week`

#### T16: Mostrar e ajustar uma data

**What**: Aba "Por data", com o alerta como em `.specs/features/agenda-e-capacidade/captures/estado-painel-capacidade-menor.png`
**Where**: `apps/web/src/app/painel/agenda/day-tab.tsx`
**Depends on**: T15
**Requirement**: AGEN-02, AGEN-08, AGEN-26, AGEN-27, AGEN-28, AGEN-29, AGEN-31, AGEN-32, AGEN-43, AGEN-60, AGEN-65, AGEN-75, AGEN-76, AGEN-77, AGEN-83, AGEN-84, AGEN-94

**Done when**:

- [ ] O link do aviso abre a data; vagas digitadas aqui continuam na tela ao salvar a semana, e não são enviadas
- [ ] O alerta confere com a captura e leva o dia, o horário e a quantidade reais
- [ ] `?data=2027-01-02` abre a data; uma data inválida abre hoje
- [ ] Uma data passada não tem nenhum controle de edição
- [ ] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(web): show the times of a date`

#### T17: Bloquear, liberar, fechar e reabrir

**What**: Os dois cartões, com aviso e confirmação
**Where**: `apps/web/src/app/painel/agenda/closures-card.tsx`
**Depends on**: T16
**Requirement**: AGEN-35, AGEN-38, AGEN-39, AGEN-41, AGEN-44, AGEN-45, AGEN-46, AGEN-79, AGEN-80, AGEN-104, AGEN-106

**Done when**:

- [ ] Bloquear um horário que segue a semana avisa antes; um que já tem registro não repete o aviso
- [ ] Fechar uma data com 30 reservados diz 30 e só fecha depois da confirmação; se o total mudou, pede de novo com o número novo
- [ ] Desistir não muda nada
- [ ] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(web): block a time and close a date`

#### T18: Mostrar a agenda para a equipe

**What**: A mesma tela sem controles para `staff`
**Where**: `apps/web/src/app/painel/agenda/page.tsx`
**Depends on**: T17
**Requirement**: AGEN-53, AGEN-54

**Done when**:

- [ ] Nenhum dos controles da AGEN-54 está na página para `staff`
- [ ] As duas abas mostram os mesmos dados que a pessoa `owner` vê
- [ ] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(web): show the schedule to the staff`

### Phase 3 tasks: Fechamento

#### T19: Percorrer a jornada com tudo real

**What**: Navegador, web, api e PostgreSQL: montar a semana, reservar por `reserve`, trocar a semana, seguir o link do aviso, bloquear e fechar
**Where**: `apps/web/test/schedule-journey.int.test.ts`
**Depends on**: T10, T18
**Requirement**: AGEN-01, AGEN-18, AGEN-19, AGEN-22, AGEN-32, AGEN-43, AGEN-45, AGEN-75

**Done when**:

- [ ] A jornada passa três vezes seguidas
- [ ] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `test(web): cover the journey of the schedule`

#### T20: Conferir a acessibilidade

**What**: Axe e teclado nas duas abas
**Where**: `apps/web/test/schedule-accessibility.int.test.ts`
**Depends on**: T18
**Requirement**: AGEN-02, AGEN-63

**Done when**:

- [ ] Sem violações AA a 390, 640 e 1.280 px
- [ ] Da criação do horário ao salvamento só com o teclado, sem perder o foco
- [ ] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `test(web): check the schedule for accessibility`

---

## Checks

O título de cada teste começa pelo ID do critério. Quando um critério tem uma parte na api e outra na tela, os dois testes levam o ID.

AGEN-37, 43 e 51 são provadas com reservas feitas por `reserve`, porque ainda não há pedidos. `checkout-e-reserva` repete essas provas.

**C1** - WHEN a pessoa `owner` abre Agenda no menu do painel THEN the system SHALL mostrar a aba "Semana padrão" selecionada, com a grade e a antecedência mínima de `.specs/features/agenda-e-capacidade/captures/painel-05-agenda.png`, aplicadas as diferenças listadas nesta spec. (AGEN-01, AC 1)
Proof: browser captures/painel-05-agenda.running.png

**C2** - WHEN a pessoa usa a aba "Por data" ou a aba "Semana padrão", com o mouse ou com as setas do teclado, THEN the system SHALL mostrar o conteúdo da aba escolhida sem descartar o que foi digitado na outra. (AGEN-02, AC 2)
Proof: run integration | ✓ AGEN-02

**C3** - The system SHALL mostrar na semana padrão uma linha por horário, em ordem de início, com as vagas de cada dia da semana e a palavra "Fechado" nos dias em que aquele horário não existe. (AGEN-03, AC 3)
Proof: run integration | ✓ AGEN-03

**C4** - The system SHALL omitir da semana padrão qualquer número de reservas. (AGEN-04, AC 4)
Proof: run integration | ✓ AGEN-04

**C5** - WHEN a pessoa `owner` preenche "Novo horário" com início, fim, um ou mais dias da semana e vagas, e usa "Salvar agenda", THEN the system SHALL gravar o horário em cada dia escolhido e mostrá-lo na grade. (AGEN-05, AC 5)
Proof: run integration | ✓ AGEN-05

**C6** - WHEN a pessoa `owner` muda as vagas de um horário na grade e usa "Salvar agenda" THEN the system SHALL usar o número novo em todas as datas daquele dia da semana em que aquele horário não tem registro próprio. (AGEN-06, AC 6)
Proof: run integration | ✓ AGEN-06

**C7** - WHEN a pessoa `owner` usa a ação de remover na grade, tira um horário de um dia da semana e usa "Salvar agenda" THEN the system SHALL mostrar "Fechado" naquele dia e deixar de oferecer o horário nas datas em que ele não tem registro próprio. (AGEN-07, AC 7)
Proof: run integration | ✓ AGEN-07

**C8** - WHEN há um horário de sábado das 8h às 12h com 10 vagas e nenhuma reserva em um sábado, e a pessoa abre esse sábado na aba "Por data", THEN the system SHALL mostrar 10 vagas e 0 arranjos reservados. (AGEN-08, AC 8)
Proof: run integration | ✓ AGEN-08

**C9** - IF a semana enviada tem dois horários que se cruzam no mesmo dia, como 8h às 12h e 10h às 14h, THEN the system SHALL recusar o salvamento inteiro, manter a agenda anterior e dizer qual dia e quais horários se cruzam. (AGEN-09, AC 9)
Proof: run integration | ✓ AGEN-09

**C10** - WHEN dois horários do mesmo dia são encostados, como 8h às 10h e 10h às 12h, THEN the system SHALL aceitar os dois. (AGEN-10, AC 10)
Proof: run integration | ✓ AGEN-10

**C11** - WHEN horários de dias da semana diferentes têm intervalos que se cruzam THEN the system SHALL aceitar os dois. (AGEN-11, AC 11)
Proof: run integration | ✓ AGEN-11

**C12** - IF o fim de um horário é igual ou anterior ao início THEN the system SHALL recusar o salvamento e mostrar o erro no campo do fim. (AGEN-12, AC 12)
Proof: run integration | ✓ AGEN-12

**C13** - IF as vagas de um horário da semana não são um número inteiro de 1 a 99 THEN the system SHALL recusar o salvamento e mostrar o erro no campo das vagas. (AGEN-13, AC 13)
Proof: run integration | ✓ AGEN-13

**C14** - WHILE a loja não tem nenhum horário the system SHALL dizer que a semana está vazia e oferecer à pessoa `owner` a criação do primeiro horário. (AGEN-14, AC 14)
Proof: run integration | ✓ AGEN-14

**C15** - IF a gravação falha THEN the system SHALL manter a agenda anterior inteira, conservar na tela o que foi digitado e permitir tentar de novo. (AGEN-15, AC 15)
Proof: run integration | ✓ AGEN-15

**C16** - WHEN a pessoa `owner` usa "Novo horário" THEN the system SHALL pedir início, fim, um ou mais dias da semana e vagas. (AGEN-67, AC 16)
Proof: run integration | ✓ AGEN-67

**C17** - WHEN a pessoa `owner` desiste de "Novo horário" ou de uma edição antes de confirmar THEN the system SHALL deixar a grade como estava. (AGEN-68, AC 17)
Proof: run integration | ✓ AGEN-68

**C18** - WHEN a pessoa `owner` usa a ação de editar um horário na grade THEN the system SHALL permitir mudar início, fim, dias e vagas dele, com os valores atuais já preenchidos. (AGEN-69, AC 18)
Proof: run integration | ✓ AGEN-69

**C19** - IF "Novo horário" ou uma edição não tem nenhum dia da semana escolhido THEN the system SHALL recusar e mostrar o erro no campo dos dias. (AGEN-70, AC 19)
Proof: run integration | ✓ AGEN-70

**C20** - The system SHALL mostrar sob a antecedência mínima a frase "Depois disso, o horário aparece como encerrado na vitrine.". (AGEN-71, AC 20)
Proof: run integration | ✓ AGEN-71

**C21** - IF o fim informado é 00:00 THEN the system SHALL recusar o salvamento e mostrar o erro no campo do fim. (AGEN-89, AC 21)
Proof: run integration | ✓ AGEN-89

**C22** - The system SHALL aceitar início e fim em qualquer hora e minuto, como 8h30 às 10h15. (AGEN-91, AC 22)
Proof: run integration | ✓ AGEN-91

**C23** - WHEN dois salvamentos da semana chegam ao mesmo tempo THEN the system SHALL aplicar um de cada vez, cada um inteiro, e manter o último. (AGEN-92, AC 23)
Proof: run integration | ✓ AGEN-92

**C24** - IF a semana enviada é recusada THEN the system SHALL não gravar também a antecedência mínima enviada junto. (AGEN-93, AC 24)
Proof: run integration | ✓ AGEN-93

**C25** - WHEN a pessoa `owner` usa "Salvar agenda" com vagas digitadas e não salvas na aba "Por data" THEN the system SHALL gravar só a semana e a antecedência, e manter na tela o que foi digitado na outra aba. (AGEN-94, AC 25)
Proof: run integration | ✓ AGEN-94

**C26** - WHEN a semana enviada traz um horário com o mesmo dia, início e fim de um que a loja já teve THEN the system SHALL tratá-lo como o mesmo horário dela, sem ler nem mudar nada de outra loja. (AGEN-95, AC 26)
Proof: run integration | ✓ AGEN-95

**C27** - WHEN um horário recebe a primeira reserva, o primeiro ajuste de vagas ou o primeiro bloqueio em uma data THEN the system SHALL passar a manter, para aquele horário naquela data, um registro próprio com início, fim e vagas. (AGEN-16, AC 1)
Proof: run integration | ✓ AGEN-16

**C28** - WHEN a pessoa `owner` muda ou remove na semana padrão um horário que tem registro próprio em uma data THEN the system SHALL conservar, naquela data, o início, o fim, as vagas, o bloqueio e as reservas do registro. (AGEN-17, AC 2)
Proof: run integration | ✓ AGEN-17

**C29** - WHEN um sábado tem reservas das 8h às 12h e a pessoa `owner` troca esse horário por 8h às 10h e 10h às 12h THEN the system SHALL manter naquele sábado só o horário das 8h às 12h, ainda aberto a novas reservas até o limite de vagas dele. (AGEN-18, AC 3)
Proof: run integration | ✓ AGEN-18

**C30** - WHEN a mesma troca é salva e outro sábado não tem registro próprio THEN the system SHALL usar nesse outro sábado os horários 8h às 10h e 10h às 12h. (AGEN-19, AC 4)
Proof: run integration | ✓ AGEN-19

**C31** - WHILE um horário novo cruza, em uma data, com um horário antigo que tem registro próprio the system SHALL deixar o novo fora daquela data na aba "Por data" e recusar reservas nele, mesmo que o antigo esteja bloqueado ou sem reservas. (AGEN-20, AC 5)
Proof: run integration | ✓ AGEN-20

**C32** - WHEN um salvamento troca 8h às 12h por 8h às 10h e 10h às 12h de uma só vez THEN the system SHALL conferir o cruzamento só entre os horários que ficam ativos no fim, e aceitar a troca. (AGEN-21, AC 6)
Proof: run integration | ✓ AGEN-21

**C33** - WHEN a semana padrão é salva e, de hoje em diante, há datas em que uma mudança não valeu, porque o horário mudado ou removido tem registro próprio ou porque um horário novo cruza com um registro, THEN the system SHALL avisar quantas são essas datas, contando cada uma uma vez. (AGEN-22, AC 7)
Proof: run integration | ✓ AGEN-22

**C34** - WHEN a semana padrão é salva e nenhuma data está nessa situação THEN the system SHALL confirmar o salvamento sem o aviso de datas. (AGEN-23, AC 8)
Proof: run integration | ✓ AGEN-23

**C35** - WHILE o aviso de datas não é dispensado nem a página trocada the system SHALL mantê-lo visível, sem sumir por tempo. (AGEN-24, AC 9)
Proof: run integration | ✓ AGEN-24

**C36** - WHEN a pessoa `owner` reduz de 10 para 5 as vagas da semana e uma data já tem 7 arranjos reservados naquele horário THEN the system SHALL aceitar a mudança da semana e manter 10 vagas naquela data. (AGEN-25, AC 10)
Proof: run integration | ✓ AGEN-25

**C37** - WHEN um sábado tem reserva só das 8h às 10h e a pessoa `owner` muda na semana padrão as vagas do sábado das 10h às 12h THEN the system SHALL usar o número novo das 10h às 12h também naquele sábado. (AGEN-72, AC 11)
Proof: run integration | ✓ AGEN-72

**C38** - WHEN a única mudança salva vale para todos os horários que ela atinge THEN the system SHALL não contar no aviso datas que só têm registro em outros horários. (AGEN-73, AC 12)
Proof: run integration | ✓ AGEN-73

**C39** - WHEN o aviso de datas aparece THEN the system SHALL listar cada uma das datas contadas. (AGEN-74, AC 13)
Proof: run integration | ✓ AGEN-74

**C40** - WHEN a pessoa usa uma data da lista do aviso THEN the system SHALL abrir a aba "Por data" naquela data. (AGEN-75, AC 14)
Proof: run integration | ✓ AGEN-75

**C41** - IF o salvamento que remove ou muda um horário e a primeira reserva dele em uma data disputam no mesmo instante THEN the system SHALL ou criar antes o registro com os dados anteriores, ou usar a semana nova, e nunca criar o registro de um horário já removido. (AGEN-86, AC 15)
Proof: run integration | ✓ AGEN-86

**C42** - WHEN a pessoa `owner` muda o início ou o fim de um horário THEN the system SHALL tratar o resultado como um horário novo e, nas datas em que o antigo tem registro próprio, oferecer também o novo só se os dois não se cruzarem. (AGEN-103, AC 16)
Proof: run integration | ✓ AGEN-103

**C43** - WHEN a pessoa abre a aba "Por data" sem uma data no endereço da página THEN the system SHALL mostrar os horários de hoje, no fuso da loja. (AGEN-26, AC 1)
Proof: run integration | ✓ AGEN-26

**C44** - WHEN a pessoa escolhe outra data THEN the system SHALL mostrar os horários daquela data em ordem de início, cada um com vagas, arranjos reservados e se está bloqueado. (AGEN-27, AC 2)
Proof: run integration | ✓ AGEN-27

**C45** - WHEN a data escolhida não tem nenhum horário THEN the system SHALL dizer que não há horários naquele dia. (AGEN-28, AC 3)
Proof: run integration | ✓ AGEN-28

**C46** - WHEN a pessoa `owner` muda as vagas de um horário na data e salva THEN the system SHALL gravar o número só naquela data, sem mudar a semana padrão nem outras datas. (AGEN-29, AC 4)
Proof: run integration | ✓ AGEN-29

**C47** - IF a pessoa `owner` informa vagas abaixo do que já está reservado, como 5 em um horário com 7 arranjos, THEN the system SHALL recusar a mudança e manter as vagas anteriores. (AGEN-30, AC 5)
Proof: run integration | ✓ AGEN-30

**C48** - WHEN essa recusa acontece THEN the system SHALL mostrar o campo em erro e o alerta de `.specs/features/agenda-e-capacidade/captures/estado-painel-capacidade-menor.png`, com o dia, o horário e a quantidade reservada reais. (AGEN-31, AC 6)
Proof: browser captures/estado-painel-capacidade-menor.running.png

**C49** - WHEN a pessoa usa "Bloquear horário" nesse alerta THEN the system SHALL bloquear o horário naquela data, manter as vagas anteriores e retirar o alerta. (AGEN-32, AC 7)
Proof: run integration | ✓ AGEN-32

**C50** - WHEN a pessoa `owner` informa vagas iguais ao que já está reservado THEN the system SHALL aceitar, e o horário fica com 0 vagas livres. (AGEN-33, AC 8)
Proof: run integration | ✓ AGEN-33

**C51** - IF uma redução de vagas e uma reserva disputam o mesmo horário no mesmo instante THEN the system SHALL aplicar uma de cada vez e recusar a que deixaria mais arranjos reservados do que vagas. (AGEN-34, AC 9)
Proof: run integration | ✓ AGEN-34

**C52** - IF as vagas informadas para uma data não são um número inteiro de 1 a 99 THEN the system SHALL recusar a mudança e mostrar o erro no campo. (AGEN-76, AC 10)
Proof: run integration | ✓ AGEN-76

**C53** - WHILE a data aberta é anterior a hoje no fuso da loja the system SHALL mostrar horários, vagas e reservas sem nenhum controle de edição. (AGEN-77, AC 11)
Proof: run integration | ✓ AGEN-77

**C54** - IF a API recebe um ajuste de vagas, um bloqueio, uma liberação ou uma reabertura de data anterior a hoje no fuso da loja THEN the system SHALL recusar e não alterar nada. (AGEN-78, AC 12)
Proof: run integration | ✓ AGEN-78

**C55** - WHEN a página é aberta com uma data válida no endereço, como no "Ver agenda" de `pedidos-do-dia`, THEN the system SHALL abrir a aba "Por data" nessa data. (AGEN-83, AC 13)
Proof: run integration | ✓ AGEN-83

**C56** - IF a data do endereço não existe ou não pode ser lida THEN the system SHALL abrir a aba "Por data" em hoje, no fuso da loja. (AGEN-84, AC 14)
Proof: run integration | ✓ AGEN-84

**C57** - WHEN uma reserva de N arranjos é pedida para um horário em uma data THEN the system SHALL ocupar as N vagas de uma vez, ou nenhuma. (AGEN-87, AC 1)
Proof: run integration | ✓ AGEN-87

**C58** - WHEN 50 reservas de 1 arranjo chegam ao mesmo tempo para um horário com 10 vagas e sem registro na data THEN the system SHALL aceitar exatamente 10 e criar um só registro. (AGEN-97, AC 2)
Proof: run integration | ✓ AGEN-97

**C59** - IF o horário está bloqueado, em data fechada, sem N vagas livres, dentro da antecedência mínima ou além do limite de dias futuros THEN the system SHALL recusar a reserva sem criar nem mudar registro. (AGEN-88, AC 3)
Proof: run integration | ✓ AGEN-88

**C60** - IF o horário não é oferecido na data, porque não existe naquele dia da semana, foi removido e não tem registro nela ou cruza com o registro de outro horário, THEN the system SHALL recusar a reserva sem criar nem mudar registro. (AGEN-98, AC 4)
Proof: run integration | ✓ AGEN-98

**C61** - IF a data é anterior a hoje no fuso da loja ou o horário já começou THEN the system SHALL recusar a reserva sem criar nem mudar registro. (AGEN-99, AC 5)
Proof: run integration | ✓ AGEN-99

**C62** - IF o horário é de outra loja THEN the system SHALL recusar a reserva como a de um horário inexistente e não alterar nada. (AGEN-100, AC 6)
Proof: run integration | ✓ AGEN-100

**C63** - WHEN N vagas reservadas são devolvidas THEN the system SHALL diminuir os reservados em N e voltar a aceitar reservas nessas vagas. (AGEN-101, AC 7)
Proof: run integration | ✓ AGEN-101

**C64** - IF a devolução é maior do que o total reservado no registro THEN the system SHALL recusá-la e não alterar nada. (AGEN-102, AC 8)
Proof: run integration | ✓ AGEN-102

**C65** - WHEN todas as vagas reservadas de um registro são devolvidas THEN the system SHALL manter o registro, e aquele horário naquela data não volta a seguir a semana padrão. (AGEN-90, AC 9)
Proof: run integration | ✓ AGEN-90

**C66** - WHEN a pessoa `owner` usa "Bloquear um horário" na aba "Por data" e escolhe a data e o horário THEN the system SHALL bloquear só aquele horário naquela data. (AGEN-35, AC 1)
Proof: run integration | ✓ AGEN-35

**C67** - WHILE um horário está bloqueado the system SHALL recusar reservas novas nele. (AGEN-36, AC 2)
Proof: run integration | ✓ AGEN-36

**C68** - WHEN um horário com pedidos é bloqueado THEN the system SHALL manter os pedidos, a situação deles e a contagem de reservados sem mudança. (AGEN-37, AC 3)
Proof: run integration | ✓ AGEN-37

**C69** - The system SHALL listar em "Horários bloqueados" os bloqueios de hoje em diante, em ordem de data, cada um com data, horário e quantos arranjos estão reservados. (AGEN-38, AC 4)
Proof: run integration | ✓ AGEN-38

**C70** - WHEN a pessoa `owner` usa "Liberar" em um horário bloqueado THEN the system SHALL retirá-lo da lista e voltar a aceitar reservas até o limite de vagas dele. (AGEN-39, AC 5)
Proof: run integration | ✓ AGEN-39

**C71** - IF um bloqueio e uma reserva disputam o mesmo horário no mesmo instante THEN the system SHALL aceitar a reserva só se ela for gravada antes do bloqueio, e nunca depois. (AGEN-40, AC 6)
Proof: run integration | ✓ AGEN-40

**C72** - WHEN a pessoa `owner` escolhe bloquear um horário que ainda não tem registro próprio na data THEN the system SHALL dizer, antes da confirmação, que aquele horário naquela data deixa de seguir a semana padrão. (AGEN-104, AC 7)
Proof: run integration | ✓ AGEN-104

**C73** - WHEN um horário é liberado THEN the system SHALL manter o registro próprio dele naquela data, com as mesmas vagas. (AGEN-105, AC 8)
Proof: run integration | ✓ AGEN-105

**C74** - WHEN a pessoa `owner` usa "Fechar uma data" e escolhe uma data de hoje em diante THEN the system SHALL fechar a data e mostrá-la em "Datas fechadas". (AGEN-41, AC 1)
Proof: run integration | ✓ AGEN-41

**C75** - WHILE uma data está fechada the system SHALL recusar reservas novas em todos os horários dela. (AGEN-42, AC 2)
Proof: run integration | ✓ AGEN-42

**C76** - WHEN uma data com pedidos é fechada THEN the system SHALL manter os pedidos ativos e mostrar, na aba "Por data", que a data está fechada e quantos arranjos continuam reservados. (AGEN-43, AC 3)
Proof: run integration | ✓ AGEN-43

**C77** - The system SHALL listar em "Datas fechadas" as datas de hoje em diante, em ordem de data, com o motivo quando houver. (AGEN-44, AC 4)
Proof: run integration | ✓ AGEN-44

**C78** - WHEN a pessoa `owner` usa "Reabrir" THEN the system SHALL retirar a data da lista e voltar a oferecer os horários dela, exceto os que estavam bloqueados. (AGEN-45, AC 5)
Proof: run integration | ✓ AGEN-45

**C79** - IF a pessoa `owner` tenta fechar uma data anterior a hoje no fuso da loja THEN the system SHALL recusar e mostrar o erro no campo da data. (AGEN-46, AC 6)
Proof: run integration | ✓ AGEN-46

**C80** - WHEN a mesma data é fechada duas vezes, como em um clique duplo, THEN the system SHALL manter uma só entrada em "Datas fechadas". (AGEN-47, AC 7)
Proof: run integration | ✓ AGEN-47

**C81** - WHEN a pessoa `owner` fecha uma data sem informar motivo THEN the system SHALL aceitar e mostrar só a data na lista. (AGEN-79, AC 8)
Proof: run integration | ✓ AGEN-79

**C82** - IF o motivo tem mais de 100 caracteres THEN the system SHALL recusar e mostrar o erro no campo do motivo. (AGEN-80, AC 9)
Proof: run integration | ✓ AGEN-80

**C83** - The system SHALL deixar o motivo da data fechada fora de toda resposta pública da vitrine. (AGEN-81, AC 10)
Proof: run integration | ✓ AGEN-81

**C84** - IF o fechamento de uma data e uma reserva nela disputam no mesmo instante THEN the system SHALL aceitar a reserva só se ela for gravada antes do fechamento, e nunca depois. (AGEN-85, AC 11)
Proof: run integration | ✓ AGEN-85

**C85** - WHEN a data a fechar tem arranjos reservados THEN the system SHALL dizer quantos são e fechar a data só depois da confirmação. (AGEN-106, AC 12)
Proof: run integration | ✓ AGEN-106

**C86** - WHEN a pessoa `owner` abre "O cliente pode comprar até" THEN the system SHALL oferecer "2 horas antes do horário", "4 horas antes do horário" e "1 dia antes". (AGEN-48, AC 1)
Proof: run integration | ✓ AGEN-48

**C87** - WHILE a loja nunca mudou esse valor the system SHALL mostrar "2 horas antes do horário". (AGEN-49, AC 2)
Proof: run integration | ✓ AGEN-49

**C88** - WHEN a pessoa `owner` escolhe outra opção e usa "Salvar agenda" THEN the system SHALL usar o novo valor em toda reserva feita depois disso. (AGEN-50, AC 3)
Proof: run integration | ✓ AGEN-50

**C89** - WHEN a antecedência aumenta e já existem pedidos dentro do novo prazo THEN the system SHALL manter esses pedidos sem mudança. (AGEN-51, AC 4)
Proof: run integration | ✓ AGEN-51

**C90** - IF a API recebe um valor diferente de 2, 4 ou 24 horas THEN the system SHALL recusar e manter o valor anterior. (AGEN-52, AC 5)
Proof: run integration | ✓ AGEN-52

**C91** - WHEN faltam para o início do horário exatamente as horas da antecedência THEN the system SHALL aceitar a reserva, e recusá-la com qualquer tempo a menos. (AGEN-96, AC 6)
Proof: run integration | ✓ AGEN-96

**C92** - WHEN uma pessoa `staff` abre Agenda THEN the system SHALL mostrar as duas abas com horários, vagas, reservas por data, datas fechadas, bloqueios e antecedência mínima. (AGEN-53, AC 1)
Proof: run integration | ✓ AGEN-53

**C93** - WHILE a pessoa é `staff` the system SHALL esconder "Salvar agenda", "Novo horário", editar e remover horário, "Fechar uma data", "Reabrir", "Bloquear um horário", "Liberar" e a edição de vagas. (AGEN-54, AC 2)
Proof: run integration | ✓ AGEN-54

**C94** - IF uma pessoa `staff` envia à API uma mudança de agenda, vagas, bloqueio, data fechada ou antecedência THEN the system SHALL responder 403 e não alterar nada, com a mesma resposta quer o recurso exista ou não. (AGEN-55, AC 3)
Proof: run integration | ✓ AGEN-55

**C95** - IF alguém sem sessão válida chama a API da agenda THEN the system SHALL responder 401 e não devolver dado da loja. (AGEN-56, AC 4)
Proof: run integration | ✓ AGEN-56

**C96** - IF uma pessoa pede ou altera um horário, um registro de data ou uma data fechada de outra loja THEN the system SHALL responder 404 e não alterar nada. (AGEN-57, AC 5)
Proof: run integration | ✓ AGEN-57

**C97** - IF o vínculo da pessoa com a loja foi revogado THEN the system SHALL responder 403 a qualquer chamada da agenda e não devolver dado da loja. (AGEN-82, AC 6)
Proof: run integration | ✓ AGEN-82

**C98** - WHEN o relógio marca 2h UTC de 7 de maio e a loja está em `America/Sao_Paulo` THEN the system SHALL tratar 6 de maio como hoje na aba "Por data" e nas duas listas. (AGEN-58, Edge Cases)
Proof: run integration | ✓ AGEN-58

**C99** - WHEN a loja muda de fuso em Configurações THEN the system SHALL manter os horários com a mesma hora local, como 8h às 10h. (AGEN-59, Edge Cases)
Proof: run integration | ✓ AGEN-59

**C100** - WHEN a pessoa que usa o painel está em outro fuso THEN the system SHALL mostrar datas e horários no fuso da loja. (AGEN-60, Edge Cases)
Proof: run integration | ✓ AGEN-60

**C101** - WHILE os dados da agenda carregam the system SHALL mostrar o componente de carregamento do design system, sem mostrar uma semana vazia. (AGEN-61, Edge Cases)
Proof: run integration | ✓ AGEN-61

**C102** - IF a agenda não carrega THEN the system SHALL dizer que não foi possível carregar e permitir tentar de novo, sem mostrar uma semana vazia. (AGEN-62, Edge Cases)
Proof: run integration | ✓ AGEN-62

**C103** - WHEN a janela é mais estreita que a grade THEN the system SHALL permitir rolar a grade na horizontal sem rolar a página inteira. (AGEN-63, Edge Cases)
Proof: run integration | ✓ AGEN-63

**C104** - WHEN bloquear, liberar, fechar ou reabrir é repetido sobre algo que já está naquele estado THEN the system SHALL responder com sucesso e não mudar nada. (AGEN-64, Edge Cases)
Proof: run integration | ✓ AGEN-64

**C105** - IF a pessoa `owner` ajusta ou bloqueia, em uma data, um horário que não existe naquele dia da semana nem tem registro nela THEN the system SHALL responder 404 e não criar registro. (AGEN-65, Edge Cases)
Proof: run integration | ✓ AGEN-65

**C106** - WHEN uma mudança da agenda é gravada ou recusada THEN the system SHALL registrar um log estruturado com ID de correlação, ID da loja e tipo da ação, sem o motivo da data fechada. (AGEN-66, Edge Cases)
Proof: run integration | ✓ AGEN-66
