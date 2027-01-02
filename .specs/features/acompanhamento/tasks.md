# Acompanhamento do pedido Tasks

## Execution Protocol (MANDATORY -- do not skip)

Implement these tasks with the `tlc-spec-driven` skill: **activate it by name and follow its Execute flow and Critical Rules.** Do not search for skill files by filesystem path. The skill is the source of truth for the full flow (per-task cycle, sub-agent delegation, the walk, check_proofs, the Verifier and the screens sub-agent).

**If the skill cannot be activated, STOP and tell the user - do not proceed without it.**

---

**Design**: `.specs/features/acompanhamento/design.md`
**Status**: Approved
**Approved**: 2027-01-02 - user: "sim, aprovo o plano"
**Build**: `pnpm build`; `pnpm typecheck`; `pnpm lint`
**Run unit**: `pnpm test:unit --reporter=verbose`
**Run integration**: `pnpm test:integration --reporter=verbose`

---

## Before Execute

1. As tarefas são da primeira entrega da spec. Os critérios da outra entrega não têm tarefa aqui.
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
T1
T2 → T3
T3 → T4
```

### Phase 2: Telas

```
T5 → T6
T6 → T7
T8
```

### Phase 3: Fechamento

```
T9
```

---

## Task Breakdown

### Phase 1 tasks: Api

#### T1: Ler o pedido pelo link

**What**: `ReadOrderTracking`, contato da loja, rota e `buyerEmail` na rota do pagamento
**Where**: `apps/api/src/orders/application/read-order-tracking.ts`
**Depends on**: None
**Requirement**: ACOM-11, ACOM-15, ACOM-18, ACOM-25, ACOM-41, ACOM-42

**Done when**:

- [x] A resposta é a do Contrato HTTP, sem endereço de entrega, e-mail nem telefone de pessoas, nem texto do cartão
- [x] Token alterado, cortado ou de outra finalidade recebe 404
- [x] O token não aparece no log
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(api): show an order to who has its link`

#### T2: Ler o que os e-mails escrevem

**What**: `OrderEmails`, em um módulo leve que o worker carrega, e `inOneLine` em arquivo próprio
**Where**: `apps/api/src/orders/application/order-emails.ts`
**Depends on**: None
**Requirement**: ACOM-29

**Done when**:

- [x] Pedido em `cancelled` devolve `null`
- [x] O worker não passa a carregar as rotas da api
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(api): read an order for its e-mails`

#### T3: Enviar a confirmação

**What**: `ConfirmOrder` agenda, e o worker envia
**Where**: `apps/api/src/notifications/order-confirmed-email.task.ts`
**Depends on**: T2
**Requirement**: ACOM-26, ACOM-27, ACOM-28, ACOM-30, ACOM-31, ACOM-32, ACOM-38

**Done when**:

- [x] 50 confirmações ao mesmo tempo agendam um e-mail
- [x] Um servidor que recusa o endereço não o leva para o log
- [x] Entrega e retirada têm o texto do design
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(api): send the order to who bought it`

#### T4: Avisar a saída para entrega

**What**: `AdvanceOrder` agenda, e o worker envia
**Where**: `apps/api/src/notifications/order-dispatched-email.task.ts`
**Depends on**: T3
**Requirement**: ACOM-55, ACOM-56, ACOM-57

**Done when**:

- [x] As outras situações não agendam e-mail
- [x] Uma mudança recusada não agenda e-mail
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(api): tell that an order left for delivery`

### Phase 2 tasks: Telas

#### T5: Escrever os textos do acompanhamento

**What**: Funções puras de título, frase, aviso e mensagem do WhatsApp
**Where**: `apps/web/src/app/pedido/[token]/tracking-texts.ts`
**Depends on**: None
**Requirement**: ACOM-03, ACOM-04, ACOM-23, ACOM-39, ACOM-43, ACOM-44, ACOM-58

**Done when**:

- [x] Cada célula da tabela de textos tem um caso de teste
- [x] A verificação `quick` passa

**Tests**: unit
**Gate**: quick
**Commit**: `feat(web): say where an order stands`

#### T6: Mostrar a página do pedido

**What**: Página, 404, falha, WhatsApp e proteção do link
**Where**: `apps/web/src/app/pedido/[token]/page.tsx`
**Depends on**: T5
**Requirement**: ACOM-01, ACOM-02, ACOM-05, ACOM-06, ACOM-07, ACOM-08, ACOM-09, ACOM-10, ACOM-13, ACOM-14, ACOM-16, ACOM-17, ACOM-19, ACOM-20, ACOM-21, ACOM-22, ACOM-24, ACOM-37, ACOM-40

**Done when**:

- [x] Tela de `.specs/features/acompanhamento/captures/vitrine-07-acompanhamento.png`
- [x] A resposta a um link errado tem o código 404
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(web): show an order to who has its link`

#### T7: Mostrar o pedido confirmado

**What**: Resumo, valores, aviso do e-mail e caminho para o acompanhamento
**Where**: `apps/web/src/app/(pagamento)/loja/[slug]/pagamento/[token]/payment-confirmed.tsx`
**Depends on**: T6
**Requirement**: ACOM-48, ACOM-49, ACOM-50, ACOM-51, ACOM-52, ACOM-53

**Done when**:

- [x] Tela de `.specs/features/acompanhamento/captures/vitrine-06b-pagamento-confirmado.png`
- [x] O carrinho continua sendo limpo uma vez só (PEDI-113, PEDI-114)
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(web): show what was bought once it is paid`

#### T8: Prometer o link em "Seus dados"

**What**: A frase abaixo do e-mail aparece também na simulação
**Where**: `apps/web/src/app/loja/[slug]/dados/buyer-fields.tsx`
**Depends on**: None
**Requirement**: ACOM-54

**Done when**:

- [x] O teste que escondia a frase passa a exigir a frase
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(web): promise the link in the simulation too`

### Phase 3 tasks: Fechamento

#### T9: Provar a jornada inteira

**What**: Comprar, receber o e-mail, abrir o link e acompanhar até o fim, em entrega e em retirada, com api, worker, banco e SMTP reais; axe nas telas
**Where**: `apps/web/test/tracking-journey.int.test.ts`
**Depends on**: T1, T4, T6, T7, T8
**Requirement**: ACOM-26, ACOM-50, ACOM-55

**Done when**:

- [x] O link aberto é o que chegou no e-mail
- [x] O axe não acha violação de nível AA em 320, 390 e 1280 px
- [x] `SYSTEM_DESIGN.md` e os README descrevem o que passou a existir
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `test(web): follow an order from the e-mail to the delivery`

---

## Checks

**C1** - WHEN o cliente abre `/pedido/[token]` de um pedido em `in_preparation` THEN a web SHALL mostrar a tela de `.specs/features/acompanhamento/captures/vitrine-07-acompanhamento.png`. (ACOM-01, AC 1)
Proof: browser captures/vitrine-07-acompanhamento.running.png

**C2** - WHEN o cliente abre `/pedido/[token]` de um pedido em `confirmed`, `ready`, `out_for_delivery` ou `completed` THEN a web SHALL mostrar a situação atual com o texto do componente Situacao, o número do pedido, o dia, o horário, os itens e o total pago. (ACOM-02, AC 2)
Proof: run integration | ✓ ACOM-02

**C3** - WHERE o pedido é para entrega, a web SHALL mostrar as etapas "Pagamento confirmado", "Em preparo", "Pronto", "Saiu para entrega" e "Entregue", nessa ordem. (ACOM-03, AC 3)
Proof: run unit | ✓ ACOM-03

**C4** - WHERE o pedido é para retirada, a web SHALL mostrar as etapas "Pagamento confirmado", "Em preparo", "Pronto para retirar" e "Retirado", nessa ordem. (ACOM-04, AC 4)
Proof: run unit | ✓ ACOM-04

**C5** - The web SHALL mostrar data e hora em cada etapa concluída e na atual, no fuso da loja. (ACOM-05, AC 5)
Proof: run integration | ✓ ACOM-05

**C6** - The web SHALL marcar só a etapa atual com `aria-current="step"`. (ACOM-06, AC 6)
Proof: run integration | ✓ ACOM-06

**C7** - WHERE o pedido é para entrega, a web SHALL mostrar o nome do destinatário e o bairro, sem rua, número, complemento, CEP ou telefone. (ACOM-07, AC 7)
Proof: run integration | ✓ ACOM-07

**C8** - WHERE o pedido é para retirada, a web SHALL mostrar o endereço de retirada da loja. (ACOM-08, AC 8)
Proof: run integration | ✓ ACOM-08

**C9** - WHEN um item tem mensagem de cartão THEN a web SHALL mostrar que há cartão, sem mostrar o texto da mensagem. (ACOM-09, AC 9)
Proof: run integration | ✓ ACOM-09

**C10** - WHEN um item tem mais de uma unidade THEN a web SHALL mostrar a quantidade ao lado do nome. (ACOM-10, AC 10)
Proof: run integration | ✓ ACOM-10

**C11** - The web SHALL mostrar o nome e o preço dos itens como estavam na compra, mesmo que o produto tenha mudado. (ACOM-11, AC 11)
Proof: run integration | ✓ ACOM-11

**C12** - WHEN o pedido está em `pending_payment` ou `expired` THEN a web SHALL levar o cliente à página de pagamento do mesmo pedido, em `pagamento-asaas`. (ACOM-13, AC 13)
Proof: run integration | ✓ ACOM-13

**C13** - IF o token foi alterado, está incompleto ou não existe THEN a web SHALL responder 404 com a página não encontrada, sem citar pedido ou loja. (ACOM-14, AC 14)
Proof: run integration | ✓ ACOM-14

**C14** - The banco SHALL guardar só o hash do token do pedido. (ACOM-15, AC 15)
Proof: run integration | ✓ ACOM-15

**C15** - The página do pedido SHALL pedir aos buscadores que não a indexem. (ACOM-16, AC 16)
Proof: run integration | ✓ ACOM-16

**C16** - WHEN o cliente sai da página por um link externo THEN a web SHALL omitir o endereço de origem, que contém o token. (ACOM-17, AC 17)
Proof: run unit | ✓ ACOM-17

**C17** - The api SHALL aceitar esse link só para leitura, com a única exceção da aprovação simulada do pagamento. (ACOM-18, AC 18)
Proof: run integration | ✓ ACOM-18

**C18** - IF a busca do pedido falha por erro no servidor ou falta de conexão THEN a web SHALL dizer que não conseguiu carregar o pedido e oferecer nova tentativa. (ACOM-19, AC 19)
Proof: run integration | ✓ ACOM-19

**C19** - WHILE a busca está em andamento, a web SHALL mostrar o componente de carregamento do design system. (ACOM-20, AC 20)
Proof: run integration | ✓ ACOM-20

**C20** - WHILE a janela tem mais de 560 px de largura, a web SHALL manter o conteúdo em uma coluna central de até 560 px. (ACOM-21, AC 21)
Proof: run integration | ✓ ACOM-21

**C21** - The web SHALL mostrar o nome da loja em texto na página do pedido. (ACOM-40, AC 22)
Proof: run integration | ✓ ACOM-40

**C22** - The link do pedido SHALL continuar abrindo o pedido sem prazo de validade na v1.0. (ACOM-41, AC 23)
Proof: run integration | ✓ ACOM-41

**C23** - WHILE a loja está despublicada, a web SHALL continuar abrindo `/pedido/[token]`. (ACOM-42, AC 24)
Proof: run integration | ✓ ACOM-42

**C24** - WHEN o cliente abre `/pedido/[token]` THEN a web SHALL mostrar o título e a frase da tabela "Textos de cada situação" para aquela situação e forma de receber. (ACOM-58, AC 25)
Proof: run unit | ✓ ACOM-58

**C25** - WHEN o cliente toca em "Falar com a loja" THEN a web SHALL abrir uma conversa no WhatsApp com o telefone atual da loja, no formato internacional com o código 55. (ACOM-22, AC 1)
Proof: run integration | ✓ ACOM-22

**C26** - The conversa SHALL abrir com um texto pronto que contém "pedido" e o número do pedido, sem token, endereço ou mensagem do cartão. (ACOM-23, AC 2)
Proof: run unit | ✓ ACOM-23

**C27** - WHILE o pedido está em qualquer situação mostrada em `/pedido/[token]`, a web SHALL manter o botão "Falar com a loja". (ACOM-24, AC 3)
Proof: run integration | ✓ ACOM-24

**C28** - WHEN a loja muda o telefone em Configurações THEN a web SHALL usar o número novo na próxima abertura da página. (ACOM-25, AC 4)
Proof: run integration | ✓ ACOM-25

**C29** - WHERE o pedido é para entrega, WHILE está em `confirmed`, `in_preparation` ou `ready`, a web SHALL mostrar "Algo mudou? Fale com a loja antes de sair para entrega." (ACOM-43, AC 5)
Proof: run unit | ✓ ACOM-43

**C30** - IF o pedido é para retirada, ou está em `out_for_delivery`, `completed` ou `cancelled`, THEN a web SHALL omitir essa frase. (ACOM-44, AC 6)
Proof: run unit | ✓ ACOM-44

**C31** - WHEN o pedido passa a `confirmed`, no prazo ou com atraso, THEN o worker SHALL enviar ao e-mail do comprador uma mensagem com número do pedido, nome da loja, itens, dia, horário, entrega ou retirada, total pago e link `/pedido/[token]`. (ACOM-26, AC 1)
Proof: run integration | ✓ ACOM-26

**C32** - The sistema SHALL enviar os e-mails do pedido só ao comprador, nunca ao destinatário. (ACOM-27, AC 2)
Proof: run integration | ✓ ACOM-27

**C33** - The sistema SHALL refazer o link no momento do envio, sem gravar o token na tarefa nem nos logs. (ACOM-28, AC 3)
Proof: run integration | ✓ ACOM-28

**C34** - IF o pedido já está em `cancelled` quando a tarefa é executada THEN o worker SHALL encerrar a tarefa sem enviar a confirmação. (ACOM-29, AC 4)
Proof: run integration | ✓ ACOM-29

**C35** - IF o envio falha THEN o worker SHALL manter a situação do pedido e tentar de novo com espera crescente. (ACOM-30, AC 5)
Proof: run integration | ✓ ACOM-30

**C36** - IF o limite de tentativas acaba THEN o worker SHALL gerar um alerta com o ID da tarefa, sem o e-mail do cliente. (ACOM-31, AC 6)
Proof: run integration | ✓ ACOM-31

**C37** - IF uma tarefa de e-mail já marcada como concluída é encontrada de novo THEN o worker SHALL encerrá-la sem enviar outra mensagem. (ACOM-32, AC 7)
Proof: run integration | ✓ ACOM-32

**C38** - WHEN o pedido passa a `out_for_delivery` THEN a api SHALL agendar, na mesma transação, um único e-mail ao comprador. (ACOM-55, AC 1)
Proof: run integration | ✓ ACOM-55

**C39** - The e-mail de saída para entrega SHALL conter o número do pedido, o nome da loja, o horário combinado e o link `/pedido/[token]`. (ACOM-56, AC 2)
Proof: run integration | ✓ ACOM-56

**C40** - IF o envio desse e-mail falha THEN o worker SHALL manter a situação do pedido e tentar de novo. (ACOM-57, AC 3)
Proof: run integration | ✓ ACOM-57

**C41** - WHEN o pedido está em `confirmed` THEN a página de pagamento SHALL mostrar a tela de `.specs/features/acompanhamento/captures/vitrine-06b-pagamento-confirmado.png`, com as mudanças de "Differences from the source". (ACOM-48, AC 1)
Proof: browser captures/vitrine-06b-pagamento-confirmado.running.png

**C42** - WHERE o pedido é para retirada, WHEN está em `confirmed` a web SHALL mostrar nessa tela o dia, o horário e o endereço de retirada da loja, sem a linha "Entrega" nos valores. (ACOM-49, AC 2)
Proof: run integration | ✓ ACOM-49

**C43** - WHEN o cliente toca em "Acompanhar pedido" THEN a web SHALL abrir `/pedido/[token]` do mesmo pedido. (ACOM-50, AC 3)
Proof: run integration | ✓ ACOM-50

**C44** - WHEN o cliente toca em "Voltar para a loja" THEN a web SHALL abrir `/loja/[slug]`. (ACOM-51, AC 4)
Proof: run integration | ✓ ACOM-51

**C45** - WHEN a página de pagamento encontra o pedido em `in_preparation`, `ready`, `out_for_delivery` ou `completed` THEN a web SHALL levar o cliente a `/pedido/[token]`. (ACOM-52, AC 5)
Proof: run integration | ✓ ACOM-52

**C46** - WHILE o pagamento é simulado, a tela de pedido confirmado SHALL mostrar "Pagamento simulado. Nada foi cobrado." (ACOM-53, AC 6)
Proof: run integration | ✓ ACOM-53

**C47** - The etapa "Seus dados" SHALL mostrar "Enviamos aqui o link para acompanhar o pedido." abaixo do e-mail, também com o pagamento simulado. (ACOM-54, AC 7)
Proof: run integration | ✓ ACOM-54

**C48** - IF o produto de um item foi arquivado ou perdeu a foto THEN a web SHALL mostrar o item com o nome da compra e um espaço neutro no lugar da foto. (ACOM-37, Edge Cases)
Proof: run integration | ✓ ACOM-37

**C49** - IF o comprador digitou um e-mail que não existe THEN o sistema SHALL manter o pedido e a página funcionando normalmente. (ACOM-38, Edge Cases)
Proof: run integration | ✓ ACOM-38

**C50** - WHEN o horário do pedido é no dia atual da loja THEN a web SHALL escrever "hoje" no lugar da data. (ACOM-39, Edge Cases)
Proof: run unit | ✓ ACOM-39

---

## Handoff

**Walked:** 2027-01-02, passeio automatizado no navegador, sobre o build de produção. `tracking-journey.int.test.ts`, com api, worker, banco e SMTP reais: comprar em entrega e em retirada, simular o pagamento, ver o pedido confirmado, receber o e-mail, abrir o link e avançar pelo painel até o fim. Para as fotos: `/pedido/[token]` de um pedido em preparo para hoje, e `/loja/casa-jacinta/pagamento/[token]` de um pedido confirmado, com a api falsa.
