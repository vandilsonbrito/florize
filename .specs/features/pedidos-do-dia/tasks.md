# Pedidos do dia Tasks

## Execution Protocol (MANDATORY -- do not skip)

Implement these tasks with the `tlc-spec-driven` skill: **activate it by name and follow its Execute flow and Critical Rules.** Do not search for skill files by filesystem path. The skill is the source of truth for the full flow (per-task cycle, sub-agent delegation, the walk, check_proofs, the Verifier and the screens sub-agent).

**If the skill cannot be activated, STOP and tell the user - do not proceed without it.**

---

**Design**: `.specs/features/pedidos-do-dia/design.md`
**Status**: Approved
**Approved**: 2027-01-01 - user: "sim"
**Build**: `pnpm build`; `pnpm typecheck`; `pnpm lint`
**Run unit**: `pnpm test:unit --reporter=verbose`
**Run integration**: `pnpm test:integration --reporter=verbose`

---

## Before Execute

1. As tarefas são da primeira entrega da spec. Os critérios das outras entregas não têm tarefa aqui.
2. Quem constrói lê `docs/architecture/ENGINEERING_GUIDE.md` e o `design.md` antes da primeira tarefa.
3. As fases 1 e 2 correm ao mesmo tempo: as telas usam uma api falsa que segue o Contrato HTTP do design.
4. São três pull requests: plano; fase 1; fases 2 e 3, com a verificação.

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
T1 → T2
T2 → T3
T1 → T4
T4 → T5
T5 → T6
```

### Phase 2: Telas

```
T7
T8 → T9
T9 → T10
T8 → T11
T10 → T12
T11 → T12
```

### Phase 3: Fechamento

```
T13
```

---

## Task Breakdown

### Phase 1 tasks: Api

#### T1: Contar as versões do pedido

**What**: Coluna `version`, permissão e soma na expiração
**Where**: `apps/api/prisma/migrations/20270101000000_order_version/migration.sql`
**Depends on**: None
**Requirement**: PEDI-50

**Done when**:

- [x] A aplicação altera `version` e continua sem alterar o que foi comprado
- [x] Expirar soma 1
- [x] `DATABASE_DESIGN.md` descreve a coluna
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(api): count the versions of an order`

#### T2: Confirmar o pedido

**What**: `ConfirmOrder`: pedido, pagamento e histórico em uma transação, uma única vez
**Where**: `apps/api/src/orders/application/confirm-order.ts`
**Depends on**: T1
**Requirement**: PEDI-106, PEDI-107, PEDI-109, PEDI-110, PEDI-111

**Done when**:

- [x] 50 confirmações ao mesmo tempo gravam um registro
- [x] Confirmar e expirar disputando, em 20 rodadas, deixam vagas iguais à soma dos pedidos
- [x] Pedido expirado, sem página ou com prazo vencido é recusado
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(api): confirm a paid order`

#### T3: Abrir a rota da simulação

**What**: `POST /order-links/{token}/simulated-payment` e `code` na leitura do pagamento
**Where**: `apps/api/src/orders/application/simulate-payment.ts`
**Depends on**: T2
**Requirement**: PEDI-108

**Done when**:

- [x] Provedor que não é o simulado responde 404 antes de ler o pedido
- [x] A lista de rotas públicas do teste de acesso inclui a rota
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(api): approve a simulated payment`

#### T4: Listar os pedidos de uma data

**What**: Leitura em blocos de 100, com horário e vagas; `timezone` em `GET /me`
**Where**: `apps/api/src/orders/application/read-day-orders.ts`
**Depends on**: T1
**Requirement**: PEDI-14, PEDI-23, PEDI-24, PEDI-87

**Done when**:

- [x] Com 101 pedidos, dois blocos sem repetir nem faltar
- [x] A loja A não recebe pedidos da loja B
- [x] Horário bloqueado e data fechada continuam na resposta
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(api): list the orders of a date`

#### T5: Ler um pedido

**What**: Detalhe com itens, pessoas, endereço e histórico com autor
**Where**: `apps/api/src/orders/application/read-order.ts`
**Depends on**: T4
**Requirement**: PEDI-31, PEDI-33, PEDI-85

**Done when**:

- [x] 404 igual para pedido de outra loja e inexistente
- [x] O autor que saiu da equipe continua com o nome
- [x] Nenhum dado pessoal no log
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(api): read an order`

#### T6: Avançar a situação

**What**: Caminhos da RN-17, versão e autor
**Where**: `apps/api/src/orders/application/advance-order.ts`
**Depends on**: T5
**Requirement**: PEDI-34, PEDI-35, PEDI-36, PEDI-37, PEDI-38, PEDI-40, PEDI-41, PEDI-43, PEDI-50, PEDI-53, PEDI-86, PEDI-104

**Done when**:

- [x] Todos os pares de situação têm teste, para entrega e retirada
- [x] Em 20 rodadas com duas mudanças simultâneas, uma é aplicada e a outra recebe 409
- [x] Quem perdeu o vínculo recebe 403
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(api): advance the status of an order`

### Phase 2 tasks: Telas

#### T7: Simular o pagamento e mostrar o pedido confirmado ✅

**What**: Botão na espera, tela de confirmado e limpeza única do carrinho
**Where**: `apps/web/src/app/(pagamento)/loja/[slug]/pagamento/[token]/payment-confirmed.tsx`
**Depends on**: None
**Requirement**: PEDI-105, PEDI-112, PEDI-113, PEDI-114, PEDI-115

**Done when**:

- [x] O carrinho montado depois continua ao reabrir a página
- [x] Uma resposta atrasada não traz a espera de volta
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(web): approve a simulated payment`

#### T8: Organizar o dia ✅

**What**: Funções puras: agrupar, ordenar, contar e somar
**Where**: `apps/web/src/app/painel/pedidos/day-orders.ts`
**Depends on**: None
**Requirement**: PEDI-02, PEDI-04, PEDI-05, PEDI-06, PEDI-07, PEDI-11, PEDI-12, PEDI-91, PEDI-94

**Done when**:

- [x] Cada situação cai em um filtro e na ordem certa
- [x] `Todos` deixa de fora cancelados e expirados
- [x] A verificação `quick` passa

**Tests**: unit
**Gate**: quick
**Commit**: `feat(web): group the orders of a day`

#### T9: Mostrar os pedidos do dia ✅

**What**: Lista, resumo, carregando, vazio e erro
**Where**: `apps/web/src/app/painel/pedidos/orders-screen.tsx`
**Depends on**: T8
**Requirement**: PEDI-01, PEDI-03, PEDI-08, PEDI-10, PEDI-15, PEDI-17, PEDI-19, PEDI-20, PEDI-21, PEDI-22, PEDI-88, PEDI-89, PEDI-95, PEDI-96

**Done when**:

- [x] Telas de `.specs/features/pedidos-do-dia/captures/painel-02-pedidos-do-dia.png`, `.specs/features/pedidos-do-dia/captures/estado-painel-dia-sem-pedidos.png` e `.specs/features/pedidos-do-dia/captures/estado-painel-erro.png`
- [x] Sem rolagem lateral em 320 px
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(web): show the orders of a day`

#### T10: Trocar de data e filtrar ✅

**What**: Dias, filtros e atalhos
**Where**: `apps/web/src/app/painel/pedidos/day-navigation.tsx`
**Depends on**: T9
**Requirement**: PEDI-09, PEDI-13, PEDI-16, PEDI-18

**Done when**:

- [x] A data fica no endereço
- [x] Uma resposta atrasada de outra data é ignorada
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(web): filter the orders and change the date`

#### T11: Mostrar o detalhe ✅

**What**: Itens, pessoas, valores e histórico
**Where**: `apps/web/src/app/painel/pedidos/[id]/page.tsx`
**Depends on**: T8
**Requirement**: PEDI-25, PEDI-26, PEDI-27, PEDI-28, PEDI-29, PEDI-30, PEDI-32, PEDI-97

**Done when**:

- [x] Tela de `.specs/features/pedidos-do-dia/captures/painel-03-detalhe-do-pedido.png`, sem os botões de cancelar e imprimir
- [x] Pedido de outra loja mostra a página de não encontrado
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(web): show an order`

#### T12: Avançar pela lista e pelo detalhe ✅

**What**: Botões, aviso de 8 segundos, falha e pedido já alterado
**Where**: `apps/web/src/app/painel/pedidos/use-advance-order.ts`
**Depends on**: T10, T11
**Requirement**: PEDI-39, PEDI-42, PEDI-44, PEDI-45, PEDI-49, PEDI-51, PEDI-52, PEDI-98

**Done when**:

- [x] Tela de `.specs/features/pedidos-do-dia/captures/estado-painel-situacao-ja-alterada.png`
- [x] Dois toques enviam uma mudança
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(web): advance an order`

### Phase 3 tasks: Fechamento

#### T13: Provar a jornada inteira

**What**: Comprar, simular, preparar e concluir, em entrega e em retirada, com a api e o banco reais; axe nas telas
**Where**: `apps/web/test/orders-journey.int.test.ts`
**Depends on**: T6, T7, T12
**Requirement**: PEDI-37, PEDI-38, PEDI-106

**Done when**:

- [x] Uma entrega e uma retirada chegam a `completed`
- [x] O axe não acha violação de nível AA nas telas novas
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `test(web): an order from the purchase to the delivery`

---

## Checks

**C1** - WHEN uma pessoa da equipe abre Pedidos THEN a web SHALL mostrar os pedidos da data atual, no fuso da loja, na tela de `.specs/features/pedidos-do-dia/captures/painel-02-pedidos-do-dia.png`, com as mudanças de "Differences from the source". (PEDI-01, AC 1)
Proof: browser captures/painel-02-pedidos-do-dia.running.png

**C2** - The web SHALL agrupar os pedidos pelo horário reservado, em ordem de início. (PEDI-02, AC 2)
Proof: run unit | ✓ PEDI-02

**C3** - The web SHALL mostrar em cada linha o número, a quantidade de arranjos, os produtos, se há cartão, o destinatário, entrega com bairro ou retirada, e a situação. (PEDI-03, AC 3)
Proof: run integration | ✓ PEDI-03

**C4** - The web SHALL mostrar em cada horário as vagas ocupadas e a capacidade daquela data, contando os pedidos em `pending_payment`. (PEDI-04, AC 4)
Proof: run integration | ✓ PEDI-04

**C5** - WHEN as vagas ocupadas de um horário igualam a capacidade THEN a web SHALL mostrar "Esgotado" nesse horário. (PEDI-05, AC 5)
Proof: run unit | ✓ PEDI-05

**C6** - The total "arranjos para preparar" SHALL somar só os arranjos dos pedidos em `confirmed` e `in_preparation` da data. (PEDI-06, AC 6)
Proof: run unit | ✓ PEDI-06

**C7** - The web SHALL mostrar ao lado do total a quantidade por produto desses mesmos pedidos, com o nome completo gravado na compra. (PEDI-07, AC 7)
Proof: run unit | ✓ PEDI-07

**C8** - WHILE um pedido está em `pending_payment`, a web SHALL mostrar "Reservado até" com o fim da reserva, sem botão de ação na linha. (PEDI-08, AC 8)
Proof: run integration | ✓ PEDI-08

**C9** - WHEN a pessoa toca em "Dia anterior", "Próximo dia" ou "Hoje" THEN a web SHALL mostrar os pedidos da data escolhida. (PEDI-09, AC 9)
Proof: run integration | ✓ PEDI-09

**C10** - WHEN a pessoa toca em "Atualizar" THEN a web SHALL buscar os pedidos de novo e trocar a hora de "Atualizado às". (PEDI-10, AC 10)
Proof: run integration | ✓ PEDI-10

**C11** - WHEN a pessoa toca em um filtro de situação THEN a web SHALL mostrar só os pedidos daquela situação, com um filtro ativo por vez. (PEDI-11, AC 11)
Proof: run integration | ✓ PEDI-11

**C12** - The filtros SHALL mostrar entre parênteses a quantidade de pedidos da data em cada um, inclusive "Cancelados". (PEDI-12, AC 12)
Proof: run unit | ✓ PEDI-12

**C13** - IF o filtro escolhido não tem pedidos THEN a web SHALL dizer que não há pedidos nessa situação e manter os filtros disponíveis. (PEDI-13, AC 13)
Proof: run integration | ✓ PEDI-13

**C14** - The api SHALL entregar os pedidos em blocos de até 100 itens. (PEDI-14, AC 14)
Proof: run integration | ✓ PEDI-14

**C15** - WHEN a data tem mais de 100 pedidos THEN a web SHALL carregar todos os blocos em sequência, sem botão de página. (PEDI-15, AC 15)
Proof: run integration | ✓ PEDI-15

**C16** - WHEN a pessoa toca no número de um pedido THEN a web SHALL abrir o detalhe dele. (PEDI-16, AC 16)
Proof: run integration | ✓ PEDI-16

**C17** - WHEN a data não tem nenhum pedido, nem cancelado ou expirado, THEN a web SHALL mostrar a tela de `.specs/features/pedidos-do-dia/captures/estado-painel-dia-sem-pedidos.png`, com a soma das vagas livres dos horários abertos e sem bloqueio da data. (PEDI-17, AC 17)
Proof: browser captures/estado-painel-dia-sem-pedidos.running.png

**C18** - WHEN a pessoa toca em "Ver agenda" THEN a web SHALL abrir a aba "Por data" da Agenda na data mostrada. (PEDI-18, AC 18)
Proof: run integration | ✓ PEDI-18

**C19** - IF a busca dos pedidos falha depois de uma carga anterior THEN a web SHALL mostrar a tela de `.specs/features/pedidos-do-dia/captures/estado-painel-erro.png`, com a hora da última carga que deu certo. (PEDI-19, AC 19)
Proof: browser captures/estado-painel-erro.running.png

**C20** - IF a primeira busca falha THEN a web SHALL mostrar a mesma tela sem citar hora. (PEDI-20, AC 20)
Proof: run integration | ✓ PEDI-20

**C21** - WHEN a pessoa toca em "Tentar de novo" THEN a web SHALL repetir a busca da mesma data. (PEDI-21, AC 21)
Proof: run integration | ✓ PEDI-21

**C22** - WHILE a busca está em andamento, a web SHALL mostrar o componente de carregamento do design system. (PEDI-22, AC 22)
Proof: run integration | ✓ PEDI-22

**C23** - The api SHALL devolver só pedidos da loja do vínculo ativo da pessoa, sem aceitar a loja no corpo ou no endereço da requisição. (PEDI-23, AC 23)
Proof: run integration | ✓ PEDI-23

**C24** - IF a requisição chega sem sessão válida THEN a api SHALL responder 401. (PEDI-24, AC 24)
Proof: run integration | ✓ PEDI-24

**C25** - WHEN uma pessoa da equipe abre um pedido em `confirmed` THEN a web SHALL mostrar a tela de `.specs/features/pedidos-do-dia/captures/painel-03-detalhe-do-pedido.png`. (PEDI-25, AC 1)
Proof: browser captures/painel-03-detalhe-do-pedido.running.png

**C26** - The web SHALL mostrar a mensagem do cartão inteira junto do item, ou "Sem mensagem". (PEDI-26, AC 2)
Proof: run integration | ✓ PEDI-26

**C27** - The web SHALL mostrar nome, preço, taxa e total gravados na compra. (PEDI-27, AC 3)
Proof: run integration | ✓ PEDI-27

**C28** - The histórico SHALL mostrar cada mudança com data, hora e autor, da mais recente para a mais antiga. (PEDI-28, AC 4)
Proof: run integration | ✓ PEDI-28

**C29** - WHERE o pedido é para retirada, a web SHALL mostrar "Retirada" e o nome de quem retira no lugar do endereço de entrega, sem a taxa. (PEDI-29, AC 5)
Proof: run integration | ✓ PEDI-29

**C30** - WHEN a pessoa toca em "Voltar aos pedidos" THEN a web SHALL voltar à lista na data do pedido. (PEDI-30, AC 6)
Proof: run integration | ✓ PEDI-30

**C31** - IF o pedido pertence a outra loja ou não existe THEN a api SHALL responder 404, igual nos dois casos, à leitura, à mudança de situação e, quando a pessoa é `owner`, ao cancelamento e ao novo pedido de estorno. (PEDI-31, AC 7)
Proof: run integration | ✓ PEDI-31

**C32** - WHILE o pedido está em `pending_payment`, `expired`, `cancelled` ou `completed`, a web SHALL omitir "Cancelar pedido" e a ação de avançar. (PEDI-32, AC 8)
Proof: run integration | ✓ PEDI-32

**C33** - The logs do painel SHALL registrar o ID do pedido e da pessoa, sem nome, contato, endereço ou mensagem do cartão. (PEDI-33, AC 9)
Proof: run integration | ✓ PEDI-33

**C34** - WHEN a pessoa toca em "Iniciar preparo" em um pedido em `confirmed` THEN a api SHALL passar o pedido a `in_preparation`. (PEDI-34, AC 1)
Proof: run integration | ✓ PEDI-34

**C35** - WHEN a pessoa toca em "Marcar pronto", na lista, ou "Marcar como pronto", no detalhe, em um pedido em `in_preparation` THEN a api SHALL passar o pedido a `ready`. (PEDI-35, AC 2)
Proof: run integration | ✓ PEDI-35

**C36** - WHERE o pedido é para entrega, WHEN a pessoa toca em "Marcar saída", na lista, ou "Marcar saída para entrega", no detalhe, com o pedido em `ready` a api SHALL passar o pedido a `out_for_delivery`. (PEDI-36, AC 3)
Proof: run integration | ✓ PEDI-36

**C37** - WHERE o pedido é para retirada, WHEN a pessoa toca em "Entregar", na lista, ou "Concluir pedido", no detalhe, com o pedido em `ready` a api SHALL passar o pedido a `completed`. (PEDI-37, AC 4)
Proof: run integration | ✓ PEDI-37

**C38** - WHEN a pessoa toca em "Concluir", na lista, ou "Concluir pedido", no detalhe, em um pedido em `out_for_delivery` THEN a api SHALL passar o pedido a `completed`. (PEDI-38, AC 5)
Proof: run integration | ✓ PEDI-38

**C39** - WHERE o pedido é para retirada, a web SHALL omitir qualquer opção de saída para entrega. (PEDI-39, AC 6)
Proof: run integration | ✓ PEDI-39

**C40** - IF a mudança pedida não está no diagrama da RN-17 THEN a api SHALL responder 409 sem alterar o pedido. (PEDI-40, AC 7)
Proof: run integration | ✓ PEDI-40

**C41** - WHEN a situação muda THEN a api SHALL gravar na mesma transação a situação nova e um registro no histórico com situação anterior, nova, autor e horário. (PEDI-41, AC 8)
Proof: run integration | ✓ PEDI-41

**C42** - WHEN a mudança é aceita THEN a web SHALL mostrar a situação nova e a próxima ação sem recarregar a página. (PEDI-42, AC 9)
Proof: run integration | ✓ PEDI-42

**C43** - The api SHALL aceitar o avanço de situação de `owner` e de `staff`. (PEDI-43, AC 10)
Proof: run integration | ✓ PEDI-43

**C44** - WHILE a mudança está sendo enviada, a web SHALL impedir um segundo toque no mesmo botão. (PEDI-44, AC 11)
Proof: run integration | ✓ PEDI-44

**C45** - IF o envio falha por erro no servidor ou falta de conexão THEN a web SHALL manter a situação anterior na tela e dizer que a mudança não foi aplicada. (PEDI-45, AC 12)
Proof: run integration | ✓ PEDI-45

**C46** - The web SHALL enviar com cada mudança, cancelamento ou novo pedido de estorno a versão do pedido que estava na tela. (PEDI-49, AC 1)
Proof: run integration | ✓ PEDI-49

**C47** - IF a versão enviada é diferente da atual THEN a api SHALL responder 409 com a situação atual, quem a mudou e quando, sem aplicar a ação. (PEDI-50, AC 2)
Proof: run integration | ✓ PEDI-50

**C48** - WHEN a web recebe essa resposta no detalhe THEN a web SHALL mostrar a tela de `.specs/features/pedidos-do-dia/captures/estado-painel-situacao-ja-alterada.png`, com a pessoa, a ação e a hora reais. (PEDI-51, AC 3)
Proof: browser captures/estado-painel-situacao-ja-alterada.running.png

**C49** - WHEN a web recebe essa resposta na lista THEN a web SHALL atualizar a linha do pedido e mostrar quem fez a mudança, qual foi e quando. (PEDI-52, AC 4)
Proof: run integration | ✓ PEDI-52

**C50** - WHEN duas pessoas enviam a mesma mudança ao mesmo tempo THEN a api SHALL aplicar uma, responder 409 à outra e gravar um só registro no histórico. (PEDI-53, AC 5)
Proof: run integration | ✓ PEDI-53

**C51** - WHEN a pessoa que fez uma mudança já saiu da equipe THEN o histórico SHALL continuar mostrando o nome dela. (PEDI-85, Edge Cases)
Proof: run integration | ✓ PEDI-85

**C52** - IF a pessoa perde o vínculo com a loja enquanto a tela está aberta THEN a api SHALL responder 403 à próxima ação dela sem alterar o pedido. (PEDI-86, Edge Cases)
Proof: run integration | ✓ PEDI-86

**C53** - WHEN o horário de um pedido foi bloqueado ou a data foi fechada THEN a web SHALL continuar mostrando o pedido na lista da data. (PEDI-87, Edge Cases)
Proof: run integration | ✓ PEDI-87

**C54** - IF um dos blocos da lista falha ao carregar THEN a web SHALL mostrar o erro com "Tentar de novo", sem apresentar totais parciais como completos. (PEDI-88, Edge Cases)
Proof: run integration | ✓ PEDI-88

**C55** - WHEN um nome de produto, bairro ou pessoa não cabe na coluna THEN a web SHALL quebrar o texto em linhas, sem cortar. (PEDI-89, Edge Cases)
Proof: run integration | ✓ PEDI-89

**C56** - The filtro "Todos" SHALL deixar de fora, na lista e na contagem, os pedidos em `cancelled` e em `expired`. (PEDI-91, AC 26)
Proof: run unit | ✓ PEDI-91

**C57** - The web SHALL ordenar os pedidos de cada horário primeiro pela situação, na ordem `confirmed`, `in_preparation`, `ready`, `out_for_delivery`, `pending_payment` e `completed`, e depois pelo número, do menor para o maior. (PEDI-94, AC 29)
Proof: run unit | ✓ PEDI-94

**C58** - WHEN a tela de dia sem pedidos aparece THEN a web SHALL dizer "Os pedidos aparecem aqui assim que são feitos." (PEDI-95, AC 30)
Proof: run integration | ✓ PEDI-95

**C59** - IF a data sem pedidos já passou ou não tem vagas abertas THEN a web SHALL omitir a frase sobre vagas abertas. (PEDI-96, AC 31)
Proof: run integration | ✓ PEDI-96

**C60** - WHEN o celular de quem recebe ou retira foi informado na compra THEN a web SHALL mostrá-lo junto do nome dessa pessoa. (PEDI-97, AC 10)
Proof: run integration | ✓ PEDI-97

**C61** - WHEN a mudança de situação é aceita THEN a web SHALL mostrar um aviso temporário que confirma a ação, some em 8 segundos e não tem "Desfazer". (PEDI-98, AC 16)
Proof: run integration | ✓ PEDI-98

**C62** - WHILE a loja está despublicada, o sistema SHALL manter a lista, o avanço, o cancelamento e a impressão dos pedidos já feitos. (PEDI-104, Edge Cases)
Proof: run integration | ✓ PEDI-104

**C63** - WHILE o pagamento é simulado, o pedido está em `pending_payment` e o prazo de pagamento não terminou, a web SHALL mostrar na página de pagamento o botão "Simular pagamento aprovado". (PEDI-105, AC 1)
Proof: run integration | ✓ PEDI-105

**C64** - WHEN o cliente toca nesse botão THEN a api SHALL gravar na mesma transação o pedido em `confirmed`, o pagamento em `paid` e um registro no histórico com a situação anterior, a nova, o horário e o sistema como autor. (PEDI-106, AC 2)
Proof: run integration | ✓ PEDI-106

**C65** - WHEN o pedido passa a `confirmed` THEN a api SHALL manter as vagas que ele já ocupava, sem somar nem devolver. (PEDI-107, AC 3)
Proof: run integration | ✓ PEDI-107

**C66** - IF o pagamento não é simulado THEN a api SHALL responder 404 a essa ação, sem alterar o pedido. (PEDI-108, AC 4)
Proof: run integration | ✓ PEDI-108

**C67** - IF o pedido expirou, não tem página de pagamento ou o prazo de pagamento terminou THEN a api SHALL responder 409 a essa ação, sem alterar o pedido. (PEDI-109, AC 5)
Proof: run integration | ✓ PEDI-109

**C68** - WHEN a confirmação é pedida de novo, em sequência ou ao mesmo tempo, THEN a api SHALL responder com sucesso e manter um só registro de confirmação no histórico. (PEDI-110, AC 6)
Proof: run integration | ✓ PEDI-110

**C69** - WHEN a confirmação e a expiração disputam o mesmo pedido THEN o sistema SHALL aplicar só uma delas, e as vagas ocupadas do horário SHALL continuar iguais à soma dos pedidos que as ocupam. (PEDI-111, AC 7)
Proof: run integration | ✓ PEDI-111

**C70** - WHEN o pedido está em `confirmed` ou em uma situação posterior THEN a página de pagamento SHALL mostrar "Seu pedido está confirmado", o número, o total, "Pagamento simulado. Nada foi cobrado." enquanto for simulado, e "Voltar para a loja", e parar de consultar a api. (PEDI-112, AC 8)
Proof: run integration | ✓ PEDI-112

**C71** - WHEN a página encontra pela primeira vez, naquele navegador, o pedido confirmado THEN a web SHALL esvaziar o carrinho daquela loja e apagar os dados do comprador e o horário escolhido. (PEDI-113, AC 9)
Proof: run integration | ✓ PEDI-113

**C72** - WHEN a página de um pedido que já foi mostrado como confirmado é aberta de novo THEN a web SHALL manter o carrinho que a pessoa montou depois. (PEDI-114, AC 10)
Proof: run integration | ✓ PEDI-114

**C73** - IF a confirmação falha THEN a web SHALL manter a página de espera e dizer que não foi possível simular o pagamento. (PEDI-115, AC 11)
Proof: run integration | ✓ PEDI-115

---

## Handoff

**Walked:** passeio automatizado, no navegador, com web, api e banco reais (`orders-journey.int.test.ts`, em e9b76ff): compra de uma entrega e de uma retirada, simulação do pagamento, lista da data, recusa a uma janela antiga, entrega concluída pela lista, retirada pela página do pedido, histórico e data sem pedidos. Estados das capturas alcançados contra uma api falsa: lista de 7 de maio; pedido 1042; "Iniciar preparo" em uma tela antiga; "Atualizar" com falha; 11 de maio sem pedidos. Não houve passeio manual.
