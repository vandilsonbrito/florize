# Áreas de entrega Tasks

## Execution Protocol (MANDATORY -- do not skip)

Implement these tasks with the `tlc-spec-driven` skill: **activate it by name and follow its Execute flow and Critical Rules.** Do not search for skill files by filesystem path. The skill is the source of truth for the full flow (per-task cycle, sub-agent delegation, the walk, check_proofs, the Verifier and the screens sub-agent).

**If the skill cannot be activated, STOP and tell the user - do not proceed without it.**

---

**Design**: `.specs/features/areas-de-entrega/design.md`
**Status**: Approved
**Approved**: 2026-12-26 - user: "aprovo os dois planos com as três escolhas, pode seguir"
**Build**: `pnpm build`; `pnpm typecheck`; `pnpm lint`
**Run integration**: `pnpm test:integration --reporter=verbose`

---

## Before Execute

1. Design e tarefas aprovados pelo usuário.
2. Quem constrói lê `docs/architecture/ENGINEERING_GUIDE.md` e o `design.md` antes da primeira tarefa.
3. Começa depois da fase 1 de `agenda-e-capacidade`, que cria o módulo `scheduling` e a extensão `btree_gist`.
4. As fases 1 e 2 rodam ao mesmo tempo. A fase 2 usa uma api falsa com o Contrato HTTP do design.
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
T1 → T3
T2 → T4
T3 → T4
T4 → T5
T3 → T6
T5 → T7
T6 → T7
T6 → T8
T7 → T9
T8 → T9
```

### Phase 2: Telas

```
T16
T10 → T12
T11 → T12
T11 → T13
T11 → T14
T13 → T15
T14 → T15
```

### Phase 3: Fechamento

```
T17
T19
T18
```

---

## Task Breakdown

### Phase 1 tasks: Api

#### T1: Criar a tabela das áreas

**What**: Migração com `delivery_zones` e a permissão da retirada
**Where**: `apps/api/prisma/schema.prisma`
**Depends on**: None
**Requirement**: AREA-08, AREA-10, AREA-11, AREA-13, AREA-15, AREA-33, AREA-37, AREA-48, AREA-60

**Done when**:

- [x] O banco recusa faixas ligadas que se cruzam na mesma loja e aceita em lojas diferentes ou com uma desligada
- [x] RLS forçado: a loja A não lê nem grava linha da loja B
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(api): create the table of the delivery areas`

#### T2: Conferir as entradas

**What**: Schemas de CEP, faixa, nome e taxa
**Where**: `apps/api/src/scheduling/presentation/delivery-area.schemas.ts`
**Depends on**: None
**Requirement**: AREA-12, AREA-13, AREA-14, AREA-15, AREA-24, AREA-25, AREA-47, AREA-48, AREA-60, AREA-61, AREA-62

**Done when**:

- [x] `80420000`, `80420-000` e com espaços nas pontas são aceitos; `8-0420000` não
- [x] Taxa de 0 a 99999 centavos; 100000 e -1 são recusadas
- [x] 60 caracteres no nome são aceitos, e 61 não
- [x] A verificação `quick` passa

**Tests**: unit
**Gate**: quick
**Commit**: `feat(api): check the fields of a delivery area`

#### T3: Contar as áreas na regra de publicação

**What**: `StorePublicationService` e a pergunta que `scheduling` responde
**Where**: `apps/api/src/tenants/store-publication.service.ts`
**Depends on**: T1
**Requirement**: AREA-30, AREA-71

**Done when**:

- [x] Uma loja só com entrega consegue ser publicada
- [x] A api e o worker iniciam com o módulo novo
- [x] Os testes de `configuracao-da-loja` continuam passando
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(api): count the delivery areas to publish a store`

#### T4: Cadastrar, editar e listar áreas

**What**: `GET`, `POST` e `PUT /store/areas`, na lista e em uma área
**Where**: `apps/api/src/scheduling/application/delivery-areas.service.ts`
**Depends on**: T2, T3
**Requirement**: AREA-01, AREA-02, AREA-04, AREA-08, AREA-09, AREA-10, AREA-11, AREA-54, AREA-56, AREA-61, AREA-62, AREA-63, AREA-64, AREA-65, AREA-75

**Done when**:

- [x] Repetir a criação com a taxa corrigida deixa uma área, com a taxa nova
- [x] De dois cadastros simultâneos que se cruzam, exatamente um passa, em 20 rodadas
- [x] A recusa traz o nome e a faixa da outra área
- [x] Editar não muda a posição nem a situação
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(api): keep the delivery areas of a store`

#### T5: Ligar e desligar uma área

**What**: `PUT /store/areas/{id}/active`
**Where**: `apps/api/src/scheduling/application/delivery-areas.service.ts`
**Depends on**: T4
**Requirement**: AREA-06, AREA-07, AREA-08, AREA-30, AREA-59

**Done when**:

- [x] Desligar a última forma de entrega de loja publicada responde 409 e não muda nada
- [x] Religar uma faixa que agora cruza com outra é recusado
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(api): turn a delivery area on and off`

#### T6: Ligar e desligar a retirada

**What**: `GET` e `PUT /store/pickup`
**Where**: `apps/api/src/tenants/pickup.controller.ts`
**Depends on**: T3
**Requirement**: AREA-27, AREA-28, AREA-30, AREA-33, AREA-66, AREA-67, AREA-68

**Done when**:

- [x] Loja publicada sem endereço não liga a retirada; não publicada liga
- [x] Loja nova começa com a retirada ligada
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(api): turn the pickup on and off`

#### T7: Consultar um CEP

**What**: `lookup` e as duas rotas que a usam
**Where**: `apps/api/src/scheduling/application/delivery-lookup.ts`
**Depends on**: T5, T6
**Requirement**: AREA-06, AREA-07, AREA-18, AREA-19, AREA-20, AREA-21, AREA-22, AREA-23, AREA-24, AREA-25, AREA-26, AREA-28, AREA-29, AREA-38

**Done when**:

- [x] O primeiro e o último CEP da faixa são atendidos; o anterior e o seguinte, não
- [x] O painel e a vitrine dão a mesma resposta para os mesmos 6 CEPs
- [x] A resposta pública não lista áreas, e loja não publicada responde o mesmo 404
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(api): tell whether a CEP is served`

#### T8: Mostrar o endereço no perfil público

**What**: `pickupAddress` em `GET /stores/{slug}`
**Where**: `apps/api/src/tenants/stores.service.ts`
**Depends on**: T6
**Requirement**: AREA-73, AREA-74

**Done when**:

- [x] Com a retirada desligada ou sem endereço, vem `null`
- [x] Os testes da VITR-66 passam a seguir a AREA-73 e a AREA-74, e os da VITR-67 continuam
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(api): show the pickup address of a store`

#### T9: Provar disputas, isolamento e registros

**What**: Interruptores simultâneos, acesso cruzado e logs
**Where**: `apps/api/test/delivery-areas-access.int.test.ts`
**Depends on**: T7, T8
**Requirement**: AREA-09, AREA-17, AREA-31, AREA-35, AREA-36, AREA-37, AREA-57, AREA-69, AREA-70, AREA-71, AREA-72

**Done when**:

- [x] Nas três disputas, a loja publicada nunca fica sem forma de entrega, em 20 rodadas
- [x] Toda rota do painel responde 401, 403 para `staff` e vínculo revogado, e 404 para outra loja
- [x] O CEP consultado não aparece em nenhum log
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `test(api): keep the delivery areas safe under races`

### Phase 2 tasks: Telas

#### T10: Ler valores em reais em um lugar só

**What**: A parte comum de `price.ts`
**Where**: `apps/web/src/lib/read-amount.ts`
**Depends on**: None
**Requirement**: AREA-15, AREA-16, AREA-62, AREA-76

**Done when**:

- [x] "18,00" vira 1800 e "0,00" vira 0
- [x] "18.00" pede vírgula nos centavos
- [x] Os testes de preço de produto passam sem mudança
- [x] A verificação `quick` passa

**Tests**: unit
**Gate**: quick
**Commit**: `refactor(web): read an amount in one place`

#### T11: Mostrar as áreas

**What**: Lista, vazio, carregamento, erro e acesso negado, como em `.specs/features/areas-de-entrega/captures/painel-06-areas-de-entrega.png`
**Where**: `apps/web/src/app/painel/areas/page.tsx`
**Depends on**: None
**Requirement**: AREA-01, AREA-34, AREA-47, AREA-49, AREA-50, AREA-51, AREA-55, AREA-56, AREA-64

**Done when**:

- [x] A tela confere com a captura, com as diferenças aprovadas
- [x] Com 101 áreas, todas aparecem
- [x] `staff` vê o acesso negado, sem dados
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(web): list the delivery areas`

#### T12: Criar e editar uma área

**What**: Formulário em `novo` e `[id]`
**Where**: `apps/web/src/app/painel/areas/area-form.tsx`
**Depends on**: T10, T11
**Requirement**: AREA-02, AREA-03, AREA-04, AREA-05, AREA-08, AREA-12, AREA-13, AREA-14, AREA-15, AREA-16, AREA-53, AREA-54, AREA-60, AREA-62, AREA-76

**Done when**:

- [x] Cada erro aparece no campo certo, e o que foi digitado fica
- [x] O conflito diz o nome e a faixa da outra área
- [x] Um clique duplo cria uma área só
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(web): add a delivery area`

#### T13: Ligar e desligar pela lista

**What**: Interruptor de cada área
**Where**: `apps/web/src/app/painel/areas/area-switch.tsx`
**Depends on**: T11
**Requirement**: AREA-06, AREA-07, AREA-08, AREA-52, AREA-59

**Done when**:

- [x] Uma recusa ou falha volta o interruptor e diz o motivo
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(web): turn a delivery area on and off`

#### T14: Mostrar a retirada

**What**: Cartão "Retirada na loja"
**Where**: `apps/web/src/app/painel/areas/pickup-card.tsx`
**Depends on**: T11
**Requirement**: AREA-27, AREA-28, AREA-32, AREA-52, AREA-66, AREA-67, AREA-77, AREA-80

**Done when**:

- [x] O cartão avisa que o endereço aparece na página da loja
- [x] Sem endereço em loja publicada, o interruptor volta e aparece o link para Configurações
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(web): turn the pickup on and off`

#### T15: Testar um CEP

**What**: Cartão "Testar um CEP"
**Where**: `apps/web/src/app/painel/areas/use-cep-test.ts`
**Depends on**: T13, T14
**Requirement**: AREA-39, AREA-40, AREA-41, AREA-42, AREA-43, AREA-44, AREA-45, AREA-46, AREA-78, AREA-79

**Done when**:

- [x] Só o resultado do último CEP aparece, mesmo com respostas fora de ordem
- [x] Desligar uma área com o CEP dela na tela atualiza o resultado
- [x] Apagar um número durante a consulta não deixa resultado aparecer
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(web): test a CEP`

#### T16: Mostrar o endereço no rodapé

**What**: Endereço na página da loja
**Where**: `apps/web/src/app/loja/[slug]/store-footer.tsx`
**Depends on**: None
**Requirement**: AREA-73, AREA-74

**Done when**:

- [x] A 390 e a 1.280 px, o endereço aparece com a retirada ligada e some com ela desligada
- [x] As fotos da página da loja são refeitas
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(web): show the pickup address of a store`

### Phase 3 tasks: Fechamento

#### T17: Percorrer a jornada com tudo real

**What**: Navegador, web, api e PostgreSQL: cadastrar, testar, desligar, publicar só com entrega e ver o rodapé
**Where**: `apps/web/test/delivery-areas-journey.int.test.ts`
**Depends on**: T9, T15, T16
**Requirement**: AREA-04, AREA-20, AREA-29, AREA-59, AREA-73

**Done when**:

- [x] A jornada passa três vezes seguidas
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `test(web): cover the journey of the delivery areas`

#### T19: Deixar o CEP fora do log da web

**What**: As duas consultas na lista protegida do encaminhamento
**Where**: `apps/web/src/proxy.ts`
**Depends on**: None
**Requirement**: AREA-57

**Done when**:

- [x] Com a api fora do ar, a consulta responde 503 e o CEP não aparece na saída da web
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `fix(web): keep the CEP out of the log`

#### T18: Conferir a acessibilidade

**What**: Axe e teclado na lista e no formulário
**Where**: `apps/web/test/delivery-areas-accessibility.int.test.ts`
**Depends on**: T15
**Requirement**: AREA-46, AREA-55, AREA-58

**Done when**:

- [x] Sem violações AA a 390, 640 e 1.280 px
- [x] Cadastrar, ligar e testar só com o teclado
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `test(web): check the delivery areas for accessibility`

---

## Checks

O título de cada teste começa pelo ID do critério. Quando um critério tem uma parte na api e outra na tela, os dois testes levam o ID.

AREA-17 e 31 são provadas aqui pela ausência de qualquer mudança fora da área ou da retirada, porque ainda não há pedidos. `checkout-e-reserva` repete essas provas.

**C1** - WHEN `owner` abre "Áreas de entrega" THEN o sistema SHALL mostrar a tela como em `.specs/features/areas-de-entrega/captures/painel-06-areas-de-entrega.png`, com todas as áreas da loja, ligadas e desligadas. (AREA-01, AC 1)
Proof: browser captures/painel-06-areas-de-entrega.running.png

**C2** - WHEN `owner` usa "Nova área" THEN o sistema SHALL permitir informar nome da área, CEP inicial, CEP final e taxa. (AREA-02, AC 2)
Proof: run integration | ✓ AREA-02

**C3** - WHEN `owner` usa "Editar" em uma área THEN o sistema SHALL permitir mudar os mesmos dados, já preenchidos com os valores atuais. (AREA-03, AC 3)
Proof: run integration | ✓ AREA-03

**C4** - WHEN `owner` salva dados válidos THEN o sistema SHALL gravar a área na loja da sessão e mostrá-la atualizada na lista. (AREA-04, AC 4)
Proof: run integration | ✓ AREA-04

**C5** - WHEN `owner` desiste do cadastro ou da edição THEN o sistema SHALL voltar à lista sem mudar nada. (AREA-05, AC 5)
Proof: run integration | ✓ AREA-05

**C6** - WHEN `owner` desliga uma área e a loja não está publicada, tem outra área ligada ou tem a retirada ligada THEN o sistema SHALL parar de atender os CEPs dela na hora e mostrar "Desligado". (AREA-06, AC 6)
Proof: run integration | ✓ AREA-06

**C7** - WHEN `owner` liga uma área cuja faixa não cruza com outra ligada THEN o sistema SHALL passar a atender os CEPs dela na hora e mostrar "Ligado". (AREA-07, AC 7)
Proof: run integration | ✓ AREA-07

**C8** - IF a faixa de uma área nova, editada ou religada cruza com a de outra área ligada da mesma loja THEN o sistema SHALL recusar, não mudar nada e dizer o nome e a faixa da área em conflito. (AREA-08, AC 8)
Proof: run integration | ✓ AREA-08

**C9** - IF dois cadastros simultâneos têm faixas que se cruzam THEN o sistema SHALL aceitar exatamente um. (AREA-09, AC 9)
Proof: run integration | ✓ AREA-09

**C10** - WHEN uma faixa começa no CEP seguinte ao fim de outra THEN o sistema SHALL aceitar as duas. (AREA-10, AC 10)
Proof: run integration | ✓ AREA-10

**C11** - WHILE uma área está desligada o sistema SHALL permitir que a faixa dela cruze com a de outras. (AREA-11, AC 11)
Proof: run integration | ✓ AREA-11

**C12** - IF um CEP informado não tem 8 números THEN o sistema SHALL não salvar e mostrar, no campo, que o CEP precisa de 8 números. (AREA-12, AC 12)
Proof: run integration | ✓ AREA-12

**C13** - IF o CEP inicial é maior que o final THEN o sistema SHALL não salvar e mostrar, no campo, que o CEP final deve ser igual ou maior que o inicial. (AREA-13, AC 13)
Proof: run integration | ✓ AREA-13

**C14** - IF o nome da área está vazio ou só tem espaços THEN o sistema SHALL não salvar e mostrar, no campo, o que falta. (AREA-14, AC 14)
Proof: run integration | ✓ AREA-14

**C15** - IF a taxa está vazia, não é um número, é negativa, é maior que R$ 999,99 ou tem mais de duas casas decimais THEN o sistema SHALL não salvar e mostrar, no campo, como corrigir. (AREA-15, AC 15)
Proof: run integration | ✓ AREA-15

**C16** - WHEN `owner` salva a taxa "18,00" THEN o sistema SHALL guardar o inteiro 1800, em centavos. (AREA-16, AC 16)
Proof: run integration | ✓ AREA-16

**C17** - WHEN a taxa ou a faixa muda, ou a área é desligada, THEN o sistema SHALL manter o endereço, a taxa e a situação dos pedidos existentes, o que é provado em `checkout-e-reserva`. (AREA-17, AC 17)
Proof: run integration | ✓ AREA-17

**C18** - IF a loja está publicada, a retirada está desligada e `owner` desliga a última área ligada THEN o sistema SHALL recusar com 409, manter "Ligado" e dizer que é preciso ligar a retirada ou outra área, ou despublicar a loja antes. (AREA-59, AC 18)
Proof: run integration | ✓ AREA-59

**C19** - IF o nome da área tem mais de 60 caracteres THEN o sistema SHALL não salvar e dizer, no campo, que o limite é 60. (AREA-60, AC 19)
Proof: run integration | ✓ AREA-60

**C20** - WHEN o nome tem 60 caracteres e a taxa é R$ 999,99 THEN o sistema SHALL salvar a área. (AREA-61, AC 20)
Proof: run integration | ✓ AREA-61

**C21** - WHEN `owner` salva a taxa "0,00" THEN o sistema SHALL aceitar a área e atender os CEPs dela com taxa de R$ 0,00. (AREA-62, AC 21)
Proof: run integration | ✓ AREA-62

**C22** - WHEN `owner` salva uma área nova THEN o sistema SHALL criá-la ligada. (AREA-63, AC 22)
Proof: run integration | ✓ AREA-63

**C23** - The system SHALL listar as áreas na ordem em que foram cadastradas, sem mudar a posição ao editar, ligar ou desligar. (AREA-64, AC 23)
Proof: run integration | ✓ AREA-64

**C24** - WHEN duas edições da mesma área são salvas, uma depois da outra, THEN o sistema SHALL manter todos os dados da última, sem misturar as duas. (AREA-65, AC 24)
Proof: run integration | ✓ AREA-65

**C25** - WHEN `owner` salva a edição de uma área THEN o sistema SHALL manter a situação, ligada ou desligada, que ela tem no momento do salvamento. (AREA-75, AC 25)
Proof: run integration | ✓ AREA-75

**C26** - IF a taxa usa ponto nos centavos, como "18.00", THEN o sistema SHALL não salvar e dizer, no campo, para usar vírgula nos centavos. (AREA-76, AC 26)
Proof: run integration | ✓ AREA-76

**C27** - WHEN o CEP está em uma área ligada da loja, incluindo o primeiro e o último CEP da faixa, THEN o sistema SHALL responder que é atendido, com o nome e a taxa dessa área. (AREA-18, AC 1)
Proof: run integration | ✓ AREA-18

**C28** - WHEN o CEP não está em nenhuma área ligada THEN o sistema SHALL responder que não é atendido e informar se a loja oferece retirada, isto é, se ela está ligada e tem endereço. (AREA-19, AC 2)
Proof: run integration | ✓ AREA-19

**C29** - The system SHALL usar a mesma regra no teste do painel e na consulta da vitrine. A criação do pedido usa a mesma regra em `checkout-e-reserva`. (AREA-20, AC 3)
Proof: run integration | ✓ AREA-20

**C30** - The system SHALL decidir atendimento e taxa só pelas áreas da loja, sem consultar o ViaCEP. (AREA-21, AC 4)
Proof: run integration | ✓ AREA-21

**C31** - The system SHALL considerar somente as áreas da loja definida pelo endereço da vitrine ou pela sessão do painel. (AREA-22, AC 5)
Proof: run integration | ✓ AREA-22

**C32** - IF a consulta pública é feita para uma loja não publicada ou inexistente THEN o sistema SHALL responder o mesmo 404. (AREA-23, AC 6)
Proof: run integration | ✓ AREA-23

**C33** - IF a consulta recebe um CEP sem 8 números THEN o sistema SHALL recusá-la como entrada inválida, sem responder que a região não é atendida. (AREA-24, AC 7)
Proof: run integration | ✓ AREA-24

**C34** - The system SHALL aceitar o CEP como 8 números ou como 5 números, hífen e 3 números, ignorar espaços nas pontas e recusar qualquer outro formato. (AREA-25, AC 8)
Proof: run integration | ✓ AREA-25

**C35** - The system SHALL limitar a resposta pública ao resultado do CEP consultado, sem listar as áreas da loja. (AREA-26, AC 9)
Proof: run integration | ✓ AREA-26

**C36** - The system SHALL mostrar no cartão "Retirada na loja" o endereço de retirada salvo em Configurações e o interruptor com "Ligado" ou "Desligado". (AREA-27, AC 1)
Proof: run integration | ✓ AREA-27

**C37** - WHEN `owner` liga a retirada com o endereço preenchido THEN o sistema SHALL mostrar "Ligado" e, se a loja estiver publicada, oferecê-la aos clientes na hora. (AREA-28, AC 2)
Proof: run integration | ✓ AREA-28

**C38** - WHILE há ao menos uma área ligada, WHEN `owner` desliga a retirada o sistema SHALL informar, já na consulta de CEP seguinte, que a loja não oferece retirada. (AREA-29, AC 3)
Proof: run integration | ✓ AREA-29

**C39** - WHILE a loja não está publicada o sistema SHALL permitir desligar a retirada e todas as áreas. (AREA-30, AC 4)
Proof: run integration | ✓ AREA-30

**C40** - WHEN a retirada é desligada THEN o sistema SHALL manter os pedidos de retirada existentes, o que é provado em `checkout-e-reserva`. (AREA-31, AC 5)
Proof: run integration | ✓ AREA-31

**C41** - WHILE não há endereço de retirada salvo o sistema SHALL dizer no cartão que falta o endereço, que sem ele a retirada não conta como forma de entrega, e oferecer um caminho para Configurações. (AREA-32, AC 6)
Proof: run integration | ✓ AREA-32

**C42** - WHEN uma loja é criada THEN o sistema SHALL iniciá-la com a retirada ligada. (AREA-33, AC 7)
Proof: run integration | ✓ AREA-33

**C43** - IF a loja está publicada, não tem área ligada e `owner` desliga a retirada THEN o sistema SHALL recusar com 409, manter "Ligado" e dizer que é preciso ligar uma área ou despublicar a loja antes. (AREA-66, AC 8)
Proof: run integration | ✓ AREA-66

**C44** - IF a loja está publicada, não tem endereço de retirada e `owner` liga a retirada THEN o sistema SHALL recusar com 409, manter "Desligado", dizer que falta o endereço e oferecer um link para Configurações. (AREA-67, AC 9)
Proof: run integration | ✓ AREA-67

**C45** - WHILE a loja não está publicada o sistema SHALL permitir ligar a retirada sem endereço. (AREA-68, AC 10)
Proof: run integration | ✓ AREA-68

**C46** - IF a retirada e a última área ligada de uma loja publicada são desligadas ao mesmo tempo THEN o sistema SHALL aceitar no máximo uma das mudanças. (AREA-69, AC 11)
Proof: run integration | ✓ AREA-69

**C47** - IF o endereço de retirada é apagado em Configurações no mesmo momento em que a retirada de uma loja publicada é ligada THEN o sistema SHALL aceitar no máximo uma das mudanças. (AREA-70, AC 12)
Proof: run integration | ✓ AREA-70

**C48** - IF a loja é publicada no mesmo momento em que sua última forma de entrega é desligada THEN o sistema SHALL nunca terminar com a loja publicada e sem forma de entrega. (AREA-71, AC 13)
Proof: run integration | ✓ AREA-71

**C49** - WHILE a loja publicada tem a retirada ligada e endereço salvo the system SHALL mostrar o endereço no rodapé da vitrine. (AREA-73, AC 14)
Proof: run integration | ✓ AREA-73

**C50** - WHILE a retirada está desligada ou sem endereço the system SHALL deixar o endereço fora do rodapé e da resposta pública da loja. (AREA-74, AC 15)
Proof: run integration | ✓ AREA-74

**C51** - The system SHALL dizer no cartão "Retirada na loja" que, com a retirada ligada, o endereço aparece na página da loja. (AREA-77, AC 16)
Proof: run integration | ✓ AREA-77

**C52** - IF `staff` abre o endereço de "Áreas de entrega" THEN o sistema SHALL mostrar a tela de acesso negado definida em `cadastro-e-login`, sem dados das áreas. (AREA-34, AC 1)
Proof: run integration | ✓ AREA-34

**C53** - IF `staff` chama uma operação de áreas, de teste de CEP do painel ou de retirada THEN o sistema SHALL responder 403 e não mudar nada, mesmo que a área não exista ou seja de outra loja. (AREA-35, AC 2)
Proof: run integration | ✓ AREA-35

**C54** - IF alguém sem sessão válida chama uma dessas operações THEN o sistema SHALL responder 401. (AREA-36, AC 3)
Proof: run integration | ✓ AREA-36

**C55** - IF `owner` pede para ver, editar, ligar ou desligar uma área de outra loja THEN o sistema SHALL responder o mesmo 404 de uma área inexistente e não mudar nada. (AREA-37, AC 4)
Proof: run integration | ✓ AREA-37

**C56** - WHEN duas lojas cadastram a mesma faixa de CEP THEN o sistema SHALL aceitar as duas. (AREA-38, AC 5)
Proof: run integration | ✓ AREA-38

**C57** - IF o vínculo da pessoa com a loja foi revogado THEN o sistema SHALL responder 403 a essas operações, antes de procurar a área. (AREA-72, AC 6)
Proof: run integration | ✓ AREA-72

**C58** - WHEN `owner` completa 8 números em "Testar um CEP" THEN o sistema SHALL consultar a regra sem exigir outro toque. (AREA-39, AC 1)
Proof: run integration | ✓ AREA-39

**C59** - WHEN o CEP testado é atendido THEN o sistema SHALL mostrar o nome da área e a taxa. (AREA-40, AC 2)
Proof: run integration | ✓ AREA-40

**C60** - WHILE a retirada está ligada e tem endereço, WHEN o CEP testado não é atendido o sistema SHALL mostrar "Não atendemos esta região. O cliente verá a opção de retirar na loja.". (AREA-41, AC 3)
Proof: run integration | ✓ AREA-41

**C61** - WHILE a retirada está desligada ou sem endereço, WHEN o CEP testado não é atendido o sistema SHALL mostrar "Não atendemos esta região.", sem citar a retirada. (AREA-42, AC 4)
Proof: run integration | ✓ AREA-42

**C62** - WHILE o CEP digitado tem menos de 8 números o sistema SHALL não mostrar resultado. (AREA-43, AC 5)
Proof: run integration | ✓ AREA-43

**C63** - WHEN o CEP muda durante uma consulta THEN o sistema SHALL mostrar só o resultado do último CEP digitado. (AREA-44, AC 6)
Proof: run integration | ✓ AREA-44

**C64** - IF a consulta falha THEN o sistema SHALL dizer que não foi possível testar e permitir tentar de novo, sem afirmar que a região não é atendida. (AREA-45, AC 7)
Proof: run integration | ✓ AREA-45

**C65** - The system SHALL anunciar o resultado do teste a leitores de tela sem mover o foco. (AREA-46, AC 8)
Proof: run integration | ✓ AREA-46

**C66** - WHEN uma área ou a retirada muda com um CEP completo no teste THEN o sistema SHALL consultar de novo e mostrar o resultado novo. (AREA-78, AC 9)
Proof: run integration | ✓ AREA-78

**C67** - WHEN o CEP passa a ter menos de 8 números com uma consulta em andamento THEN o sistema SHALL não mostrar o resultado dela. (AREA-79, AC 10)
Proof: run integration | ✓ AREA-79

**C68** - WHEN um CEP começa com zero, como 01001-000, THEN o sistema SHALL aceitá-lo e mostrá-lo com os 8 números. (AREA-47, Edge Cases)
Proof: run integration | ✓ AREA-47

**C69** - WHEN o CEP inicial é igual ao final THEN o sistema SHALL aceitar a área com um só CEP. (AREA-48, Edge Cases)
Proof: run integration | ✓ AREA-48

**C70** - WHEN a loja não tem áreas THEN o sistema SHALL dizer que não há áreas cadastradas e oferecer "Nova área", mantendo o teste de CEP e a retirada. (AREA-49, Edge Cases)
Proof: run integration | ✓ AREA-49

**C71** - WHILE a lista carrega o sistema SHALL mostrar o componente de carregamento do design system, sem mostrar uma lista vazia. (AREA-50, Edge Cases)
Proof: run integration | ✓ AREA-50

**C72** - IF a lista não carrega THEN o sistema SHALL dizer que não foi possível carregar as áreas e oferecer "Tentar de novo". (AREA-51, Edge Cases)
Proof: run integration | ✓ AREA-51

**C73** - IF a mudança de um interruptor falha THEN o sistema SHALL voltar o controle à posição anterior e dizer que a mudança não foi salva. (AREA-52, Edge Cases)
Proof: run integration | ✓ AREA-52

**C74** - IF um salvamento falha THEN o sistema SHALL manter os dados digitados e dizer que nada foi salvo. (AREA-53, Edge Cases)
Proof: run integration | ✓ AREA-53

**C75** - IF uma criação chega com o ID de uma área que a loja já tem, por clique duplo ou nova tentativa, THEN o sistema SHALL manter uma só área, com os dados desse último envio, e conferir o cruzamento só com as outras áreas. (AREA-54, Edge Cases)
Proof: run integration | ✓ AREA-54

**C76** - WHILE a janela é mais estreita que a tabela o sistema SHALL rolar a tabela na horizontal dentro do próprio espaço, sem rolagem horizontal da página. (AREA-55, Edge Cases)
Proof: run integration | ✓ AREA-55

**C77** - WHEN a loja tem mais de 100 áreas THEN o sistema SHALL entregar no máximo 100 por resposta da API e mostrar todas na tela. (AREA-56, Edge Cases)
Proof: run integration | ✓ AREA-56

**C78** - The system SHALL registrar mudanças de área e de retirada em log estruturado com ID de correlação, e não gravar em log o CEP consultado por clientes. (AREA-57, Edge Cases)
Proof: run integration | ✓ AREA-57

**C79** - The system SHALL passar no axe, sem violações de nível AA, com todos os controles operáveis por teclado. (AREA-58, Edge Cases)
Proof: run integration | ✓ AREA-58

**C80** - The system SHALL dizer no campo "Endereço para retirada", em Configurações: "Só faz entrega? Desligue a retirada em Áreas de entrega.". (AREA-80, AC 17 da retirada)
Proof: run integration | ✓ AREA-80
