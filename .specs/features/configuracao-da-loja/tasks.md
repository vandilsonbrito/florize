# Configuração da loja Tasks

## Execution Protocol (MANDATORY -- do not skip)

Implement these tasks with the `tlc-spec-driven` skill: **activate it by name and follow its Execute flow and Critical Rules.** Do not search for skill files by filesystem path. The skill is the source of truth for the full flow (per-task cycle, sub-agent delegation, the walk, check_proofs, the Verifier and the screens sub-agent).

**If the skill cannot be activated, STOP and tell the user - do not proceed without it.**

---

**Design**: `.specs/features/configuracao-da-loja/design.md`
**Status**: Approved
**Approved**: 2026-12-24 - user: "sim, faz o merge do #9 e aprovo os três designs"
**Build**: `pnpm build`; `pnpm typecheck`; `pnpm lint`
**Run unit**: `pnpm test:unit --reporter=verbose`
**Run integration**: `pnpm test:integration --reporter=verbose`

---

## Before Execute

1. Design e tarefas aprovados pelo usuário em 24/12/2026.
2. `cadastro-e-login` precisa estar concluída e na `develop`. O design dela era um rascunho quando este foi escrito: confira os nomes das peças reaproveitadas.
3. Todo agente lê `docs/architecture/ENGINEERING_GUIDE.md` antes da primeira tarefa.
4. A fase 1 não roda junto com a base de `equipe-e-senha`: as duas mudam os mesmos arquivos. Uma entra na `develop` antes de a outra começar.
5. Depois da fase 1, as fases 2 e 3 rodam ao mesmo tempo, e as fases 2, 3 e 4 podem rodar junto com as de `equipe-e-senha`. Ver Execution Model em `design.md`.
6. As correções de documentos listadas no fim de `design.md` entram no commit da migration.

---

## Test Coverage Matrix

> Generated from codebase, project guidelines, and spec - confirm before Execute. Guidelines found: `CONTRIBUTING.md`, `vitest.config.ts`, `docs/architecture/ENGINEERING_GUIDE.md` (seção 8), `docs/architecture/DATABASE_DESIGN.md`.

| Code Layer | Required Test Type | Coverage Expectation | Location Pattern | Run Command |
| ---------- | ------------------ | -------------------- | ---------------- | ----------- |
| Funções puras: regra de publicação, schema, formato e textos | unit | Todos os ramos e os limites exatos da spec | `apps/**/src/**/*.unit.test.ts` | `pnpm test:unit` |
| Services, repositórios e rotas | integration | Um teste por critério, com PostgreSQL real e duas lojas: sucesso, 401, 403, 404, 409, 422 e concorrência | `apps/api/test/*.int.test.ts` | `pnpm test:integration` |
| Migration e permissões | integration | Cada restrição no limite, e o que `florize_app` não pode fazer | `apps/api/test/*.int.test.ts` | `pnpm test:integration` |
| Páginas da web | integration | Um teste por critério, no Chromium, contra o servidor de produção e uma api falsa com o contrato do design. A jornada usa a api real | `apps/web/test/*.int.test.ts` | `pnpm test:integration` |
| Aparência da tela com captura | integration | Imagem comparada por um agente que não fez a tela | `.specs/features/configuracao-da-loja/captures/` | `pnpm test:integration` |

## Gate Check Commands

> Generated from codebase - confirm before Execute.

| Gate Level | When to Use | Command |
| ---------- | ----------- | ------- |
| Quick | Tarefas só com testes de unidade | `pnpm lint && pnpm typecheck && pnpm test:unit` |
| Full | Tarefas com banco ou navegador. Nas fases 2 e 3, só os arquivos do próprio grupo; a suíte inteira roda ao juntar os grupos | `pnpm lint && pnpm typecheck && pnpm test:unit && pnpm test:integration` |
| Build | Fim de cada fase | `pnpm build && pnpm lint && pnpm typecheck && pnpm test:unit && pnpm test:integration` |

---

## Execution Plan

As setas mostram só dependências dentro da fase. As de fases anteriores estão em cada tarefa.

### Phase 1: Base

```
T1 → T2
T3
```

### Phase 2: Api

```
T4 → T6
T5 → T6
T6 → T7
T7 → T8
```

### Phase 3: Telas (web)

```
T9 → T11
T10 → T11
T11 → T12
T12 → T13
T12 → T14
```

### Phase 4: Fechamento

```
T15 → T16
```

---

## Task Breakdown

### Phase 1 tasks: Base

#### T1: Guardar o endereço de retirada e proteger a loja publicada

**What**: Migration e schema do Prisma com `pickup_address`, as quatro restrições e a permissão por coluna, como em Data Models
**Where**: `apps/api/prisma/migrations/20261226000000_store_settings/migration.sql`
**Depends on**: None
**Requirement**: CONF-20, CONF-37, CONF-40, CONF-41, CONF-51

**Done when**:

- [x] Cada `CHECK` aceita o valor no limite e recusa o seguinte
- [x] O banco recusa publicar sem telefone, e com a retirada ligada sem endereço; aceita com a retirada desligada e sem endereço
- [x] `florize_app` altera as sete colunas da lista e não altera `id`
- [x] O Prisma não acusa diferença entre schema e migrations
- [x] `migrations.int.test.ts` lista a migration nova
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(api): add the store settings columns`

#### T2: Ler as configurações da loja

**What**: `GET /store/settings`, com controller, service e consulta no repositório, registrados em `tenants.module.ts`
**Where**: `apps/api/src/tenants/store-settings.controller.ts`
**Depends on**: T1
**Requirement**: CONF-02, CONF-16, CONF-17, CONF-18

**Done when**:

- [x] Uma loja nova devolve `America/Sao_Paulo`, 30 dias, telefone e endereço nulos e não publicada
- [x] `staff` recebe 403, e quem não tem sessão, 401
- [x] Endereços com o ID ou o nome online de outra loja respondem o 404 padrão
- [x] O ID de outra loja na query é ignorado
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(api): read the store settings`

#### T3: Traduzir os erros novos

**What**: Textos de `INVALID_PHONE`, `INVALID_TIMEZONE` e `OUT_OF_RANGE` na tabela de erros da web
**Where**: `apps/web/src/lib/error-messages.ts`
**Depends on**: None
**Requirement**: CONF-05, CONF-21, CONF-40

**Done when**:

- [x] Cada código novo tem um texto que diz como corrigir
- [x] Os textos do login continuam iguais
- [x] A verificação `quick` passa

**Tests**: unit
**Gate**: quick
**Commit**: `feat(web): explain the store settings errors`

### Phase 2 tasks: Api

#### T4: Dizer o que falta para publicar

**What**: `findPublicationGaps`, como no design
**Where**: `apps/api/src/tenants/store-publication.ts`
**Depends on**: None
**Requirement**: CONF-26, CONF-27, CONF-28, CONF-29, CONF-34, CONF-48, CONF-52

**Done when**:

- [x] As 16 combinações de telefone, endereço, retirada e área são testadas
- [x] Todas as pendências vêm juntas
- [x] A verificação `quick` passa

**Tests**: unit
**Gate**: quick
**Commit**: `feat(api): tell what a store needs to be published`

#### T5: Validar as configurações

**What**: Schema Zod dos seis campos, com a lista dos 16 fusos em `brazil-timezones.ts`
**Where**: `apps/api/src/tenants/store-settings.schema.ts`
**Depends on**: None
**Requirement**: CONF-07, CONF-08, CONF-19, CONF-21, CONF-39, CONF-40, CONF-41

**Done when**:

- [x] Cada limite é testado no valor aceito e no seguinte
- [x] `(41) 90000-0210`, `41 90000 0210` e `41900000210` viram o mesmo valor
- [x] Telefone e endereço só com espaços viram nulo
- [x] `minLeadHours`, `isPickupEnabled` e `isPublished` são descartados
- [x] A verificação `quick` passa

**Tests**: unit
**Gate**: quick
**Commit**: `feat(api): validate the store settings`

#### T6: Salvar as configurações

**What**: `PUT /store/settings`: trava a loja, confere a regra, grava e traduz o endereço repetido
**Where**: `apps/api/src/tenants/store-settings.service.ts`
**Depends on**: T2, T4, T5
**Requirement**: CONF-03, CONF-05, CONF-06, CONF-08, CONF-10, CONF-16, CONF-17, CONF-19 a CONF-23, CONF-35, CONF-37, CONF-39 a CONF-41, CONF-45 a CONF-47, CONF-49, CONF-50

**Done when**:

- [x] Um campo inválido no meio de campos válidos não grava nenhum
- [x] Com a antecedência e a retirada mudadas por SQL depois da leitura, as duas continuam como estavam
- [x] Edição contra edição e edição contra cadastro, com o mesmo endereço ao mesmo tempo, terminam com um 409 em 20 rodadas
- [x] Uma comparação de todas as tabelas, antes e depois, mostra diferença só na linha da loja
- [x] A outra loja continua igual em todos os testes
- [x] O log não contém telefone nem endereço após 200, 409 e 422
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(api): save the store settings`

#### T7: Publicar e despublicar

**What**: `PUT /store/publication`, com a mesma trava, a mesma regra e o registro no log
**Where**: `apps/api/src/tenants/store-settings.service.ts`
**Depends on**: T6
**Requirement**: CONF-25, CONF-27, CONF-28, CONF-29, CONF-32, CONF-33, CONF-34, CONF-36, CONF-51 a CONF-54

**Done when**:

- [x] Com a linha da loja travada por outra conexão, publicar e apagar o telefone esperam; depois, um é aceito e o outro recebe 409, e nunca 500, em 20 rodadas
- [x] Repetir o mesmo estado responde 204 e não cria outro registro no log
- [x] O registro traz a loja, a pessoa e o ID de correlação, e nada mais da loja
- [x] Com a loja despublicada, `/me` e as configurações continuam respondendo
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(api): publish and unpublish the store`

#### T8: Encontrar a loja publicada pelo endereço

**What**: `GET /stores/{slug}`, pública, que devolve só o nome
**Where**: `apps/api/src/tenants/stores.controller.ts`
**Depends on**: T7
**Requirement**: CONF-30, CONF-31, CONF-43

**Done when**:

- [x] Publicar, despublicar e trocar o endereço valem na requisição seguinte
- [x] Loja despublicada, endereço antigo e endereço inexistente respondem o mesmo corpo
- [x] A resposta não contém telefone, endereço nem ID
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(api): find a published store by its address`

### Phase 3 tasks: Telas (web)

#### T9: Mostrar o telefone formatado

**What**: `formatPhone`, de 10 ou 11 números para o formato da captura
**Where**: `apps/web/src/app/painel/configuracoes/format-phone.ts`
**Depends on**: None
**Requirement**: CONF-08

**Done when**:

- [x] `41900000210` vira "(41) 90000-0210", e `4130000210`, "(41) 3000-0210"
- [x] Nulo vira texto vazio
- [x] A verificação `quick` passa

**Tests**: unit
**Gate**: quick
**Commit**: `feat(web): format the store phone`

#### T10: Dar nome aos fusos do Brasil

**What**: Lista de 16 fusos com o nome da cidade em português
**Where**: `apps/web/src/app/painel/configuracoes/timezones.ts`
**Depends on**: None
**Requirement**: CONF-18, CONF-19

**Done when**:

- [x] Os 16 fusos têm nome, sem repetição, em ordem alfabética
- [x] Todos são aceitos por `Intl.DateTimeFormat`
- [x] A verificação `quick` passa

**Tests**: unit
**Gate**: quick
**Commit**: `feat(web): name the time zones of Brazil`

#### T11: Abrir a tela de Configurações

**What**: Página com menu, carregamento e formulário preenchido, como em `.specs/features/configuracao-da-loja/captures/painel-07b-configuracoes.png`
**Where**: `apps/web/src/app/painel/configuracoes/page.tsx`
**Depends on**: T9, T10
**Requirement**: CONF-01, CONF-02, CONF-09, CONF-13, CONF-14, CONF-15, CONF-18

**Done when**:

- [x] O cartão "Loja" e o topo correspondem a `.specs/features/configuracao-da-loja/captures/painel-07b-configuracoes.png`, com as diferenças da spec
- [x] Enquanto a api de teste não responde, aparecem os blocos; se ela falha, "Tentar de novo" carrega a página
- [x] Para `staff`, a api de teste não recebe consulta às configurações
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(web): show the store settings`

#### T12: Salvar pela tela

**What**: Envio do formulário, erros, aviso de sucesso e menu atualizado
**Where**: `apps/web/src/app/painel/configuracoes/settings-form.tsx`
**Depends on**: T3, T11
**Requirement**: CONF-03, CONF-04, CONF-05, CONF-06, CONF-08, CONF-11, CONF-12, CONF-46, CONF-47

**Done when**:

- [x] Depois de qualquer erro, tudo o que foi digitado continua nos campos
- [x] Dois cliques fazem uma requisição só
- [x] O nome novo aparece no menu sem recarregar a página
- [x] As recusas de loja publicada dizem o que informar ou despublicar
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(web): save the store settings`

#### T13: Avisar antes de trocar o endereço online

**What**: `ConfirmDialog` entre "Salvar alterações" e o envio
**Where**: `apps/web/src/app/painel/configuracoes/settings-form.tsx`
**Depends on**: T12
**Requirement**: CONF-42, CONF-44

**Done when**:

- [x] Sem mudança no endereço, a janela não abre
- [x] "Não trocar agora" e Esc não fazem requisição e mantêm o que foi digitado
- [x] Um 409 depois de confirmar fecha a janela e mostra o erro no campo
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(web): confirm a new store address`

#### T14: Publicar pela tela

**What**: Cartão com a situação, o botão e as pendências, com os textos em `publication-messages.ts`
**Where**: `apps/web/src/app/painel/configuracoes/publication-card.tsx`
**Depends on**: T12
**Requirement**: CONF-24, CONF-25, CONF-27, CONF-28, CONF-29, CONF-52

**Done when**:

- [x] As pendências de telefone e de endereço aparecem nos campos e no cartão
- [x] A falta de forma de receber leva a `/painel/areas`
- [x] Um valor digitado e não salvo continua no campo depois da recusa
- [x] Se a api não responde, a situação mostrada não muda
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(web): publish the store`

### Phase 4 tasks: Fechamento

#### T15: Percorrer a configuração com api, web e banco reais

**What**: Teste no navegador: preencher, ver as pendências, publicar, trocar o endereço e despublicar
**Where**: `apps/web/test/store-settings-journey.int.test.ts`
**Depends on**: T8, T13, T14
**Requirement**: CONF-03, CONF-11, CONF-19, CONF-25, CONF-31, CONF-43

**Done when**:

- [x] O teste não usa api falsa
- [x] Os valores salvos continuam depois de recarregar
- [x] Cada um dos 16 fusos da tela é aceito pela api
- [x] Um `staff` real vê o estado sem permissão e recebe 403 da api
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `test(web): cover the way to a published store`

#### T16: Conferir larguras, teclado e axe

**What**: Teste da tela em 320, 640 e 960 px, também com erros e com a janela aberta
**Where**: `apps/web/test/store-settings-accessibility.int.test.ts`
**Depends on**: T15
**Requirement**: CONF-38

**Done when**:

- [x] Sem rolagem horizontal, com nome de 80 e endereço de 200 caracteres
- [x] O axe não acusa violação WCAG 2.2 AA em nenhum dos estados
- [x] Salvar, trocar o endereço e publicar funcionam só com o teclado, com foco visível
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `test(web): check the store settings for accessibility`

---

## Checks

O título de cada teste começa pelo ID do critério. Quando um critério tem uma parte na api e outra na tela, a segunda tem um check próprio no fim da lista.

CONF-26 e CONF-48 são provadas na regra, porque ainda não existem áreas de entrega. CONF-19, 20, 22, 23, 53 e 54 são provadas com o que existe hoje. As specs que criam áreas, datas e pedidos repetem essas provas (ver Risks & Concerns em `design.md`).

**C1** - WHEN um `owner` abre "Configurações" THEN o sistema SHALL mostrar a tela de `.specs/features/configuracao-da-loja/captures/painel-07b-configuracoes.png`, com as mudanças de "Differences from the source" e o subtítulo "Dados da loja online". (CONF-01, AC 1)
Proof: browser captures/painel-07b-configuracoes.running.png

**C2** - WHEN a tela termina de carregar THEN o sistema SHALL preencher os campos com os valores salvos e deixar "Telefone" e "Endereço para retirada" vazios se a loja não os informou. (CONF-02, AC 2)
Proof: run integration | ✓ CONF-02 fills the form with the saved values

**C3** - WHEN o `owner` usa "Salvar alterações" com dados válidos THEN o sistema SHALL gravar os campos e confirmar na tela que foram salvos. (CONF-03, AC 3)
Proof: run integration | ✓ CONF-03 saves the settings and confirms on the screen

**C4** - WHILE as alterações estão sendo enviadas o sistema SHALL mostrar "Salvando" no botão e ignorar novos cliques nele. (CONF-04, AC 4)
Proof: run integration | ✓ CONF-04 ignores clicks while saving

**C5** - IF um campo é inválido THEN o sistema SHALL responder 422, mostrar o erro abaixo dele e não gravar nenhum campo do envio. (CONF-05, AC 5)
Proof: run integration | ✓ CONF-05 answers 422 for every invalid field and saves nothing

**C6** - IF o endereço da loja online já é de outra loja THEN o sistema SHALL responder 409, mostrar no campo que ele está em uso, sem dizer por quem, e não gravar nada. (CONF-06, AC 6)
Proof: run integration | ✓ CONF-06 answers 409 for an address in use and saves nothing

**C7** - IF o nome da loja ou o endereço da loja online está vazio THEN o sistema SHALL recusar o envio com erro no campo. (CONF-07, AC 7)
Proof: run unit | ✓ CONF-07 refuses an empty name or address

**C8** - WHEN o `owner` salva um telefone com ou sem parênteses, espaço e hífen THEN o sistema SHALL gravar o mesmo valor normalizado e mostrá-lo no formato da captura, como "(41) 90000-0210". (CONF-08, AC 8)
Proof: run unit | ✓ CONF-08 stores the same phone with or without punctuation

**C9** - The system SHALL avisar na tela que o telefone e o endereço de retirada ficam públicos na vitrine. (CONF-09, AC 9)
Proof: run integration | ✓ CONF-09 says which data is public

**C10** - WHEN o `owner` salva Configurações THEN o sistema SHALL deixar iguais a antecedência mínima e o interruptor de retirada, mesmo que tenham mudado depois de a tela abrir. (CONF-10, AC 10)
Proof: run integration | ✓ CONF-10 keeps the lead time and the pickup switch

**C11** - WHEN o nome da loja é salvo THEN o menu do painel SHALL mostrar o nome novo sem exigir novo login. (CONF-11, AC 11)
Proof: run integration | ✓ CONF-11 shows the new name in the menu

**C12** - IF a api não responde ao salvar THEN o sistema SHALL manter o que foi digitado e mostrar um erro que convida a tentar de novo. (CONF-12, AC 12)
Proof: run integration | ✓ CONF-12 keeps what was typed when the api does not answer

**C13** - WHILE os dados carregam o sistema SHALL mostrar blocos no formato do conteúdo. (CONF-13, AC 13)
Proof: run integration | ✓ CONF-13 shows placeholders while loading

**C14** - IF os dados não carregam THEN o sistema SHALL mostrar um erro com a opção de tentar de novo, sem campos vazios que possam ser salvos. (CONF-14, AC 14)
Proof: run integration | ✓ CONF-14 offers to try again without empty fields

**C15** - IF um `staff` abre `/painel/configuracoes` THEN o sistema SHALL mostrar o estado sem permissão da spec `cadastro-e-login`. (CONF-15, AC 15)
Proof: run integration | ✓ CONF-15 shows the no permission state to staff

**C16** - IF um `staff` chama a api para ler ou gravar as configurações THEN o sistema SHALL responder 403 sem alterar nada. (CONF-16, AC 16)
Proof: run integration | ✓ CONF-16 answers 403 to staff and changes nothing

**C17** - IF a requisição pede ou altera pelo endereço a configuração de outra loja THEN o sistema SHALL responder 404 e deixar aquela loja igual. (CONF-17, AC 17)
Proof: run integration | ✓ CONF-17 answers 404 for the settings of another store

**C18** - IF o nome da loja passa de 80 caracteres, ou o endereço da loja online tem menos de 3 ou mais de 50, ou algo além de letras minúsculas de a a z, números e hífen, THEN o sistema SHALL responder 422 com o erro no campo. (CONF-39, AC 18)
Proof: run unit | ✓ CONF-39 refuses a name or address outside the limits

**C19** - IF o telefone informado não tem 10 ou 11 números, contando o DDD, THEN o sistema SHALL responder 422 com o erro no campo. (CONF-40, AC 19)
Proof: run unit | ✓ CONF-40 refuses a phone without 10 or 11 digits

**C20** - IF o endereço para retirada passa de 200 caracteres THEN o sistema SHALL responder 422 com o erro no campo. (CONF-41, AC 20)
Proof: run unit | ✓ CONF-41 refuses a pickup address over 200 characters

**C21** - WHEN o `owner` usa "Salvar alterações" com outro endereço da loja online THEN o sistema SHALL abrir, antes de gravar, uma janela que avisa que o link antigo deixa de funcionar e pode ser usado por outra loja. (CONF-42, AC 21)
Proof: run integration | ✓ CONF-42 warns before changing the address

**C22** - WHEN o `owner` confirma a troca THEN a consulta pública SHALL encontrar a loja publicada pelo endereço novo e responder 404 pelo antigo já na requisição seguinte. (CONF-43, AC 22)
Proof: run integration | ✓ CONF-43 finds the store only by the new address

**C23** - WHEN o `owner` desiste da troca ou aperta Esc THEN o sistema SHALL fechar a janela sem gravar nada e manter o que foi digitado. (CONF-44, AC 23)
Proof: run integration | ✓ CONF-44 closes the warning without saving

**C24** - WHEN outra loja pede um endereço que foi abandonado THEN o sistema SHALL aceitá-lo. (CONF-45, AC 24)
Proof: run integration | ✓ CONF-45 gives an abandoned address to another store

**C25** - WHEN um `owner` abre "Configurações" de uma loja nova THEN o sistema SHALL mostrar o fuso `America/Sao_Paulo` e o limite de 30 dias. (CONF-18, AC 1)
Proof: run integration | ✓ CONF-18 starts with the Sao Paulo time zone and 30 days

**C26** - WHEN o `owner` escolhe outro fuso da lista de fusos do Brasil e salva THEN o sistema SHALL gravá-lo e usá-lo na próxima consulta de datas. (CONF-19, AC 2)
Proof: run integration | ✓ CONF-19 uses the new time zone in the next request

**C27** - WHEN o `owner` salva um limite de dias entre 1 e 365 THEN o sistema SHALL usá-lo na próxima consulta de datas. (CONF-20, AC 3)
Proof: run integration | ✓ CONF-20 uses the new day limit in the next request

**C28** - IF o fuso não está na lista de fusos do Brasil ou o limite não é um inteiro de 1 a 365 THEN o sistema SHALL responder 422 com o erro no campo e manter o valor anterior. (CONF-21, AC 4)
Proof: run unit | ✓ CONF-21 refuses a foreign time zone and a limit outside 1 to 365

**C29** - WHEN o limite de dias diminui THEN o sistema SHALL manter iguais os pedidos já feitos para datas além do novo limite. (CONF-22, AC 5)
Proof: run integration | ✓ CONF-22 changes only the store row when the limit goes down

**C30** - WHEN o fuso muda THEN o sistema SHALL manter a data e a hora local dos horários e pedidos existentes. (CONF-23, AC 6)
Proof: run integration | ✓ CONF-23 changes only the store row when the time zone changes

**C31** - The system SHALL mostrar em "Configurações", com ícone e texto, se a loja está publicada ou não. (CONF-24, AC 1)
Proof: run integration | ✓ CONF-24 shows whether the store is published

**C32** - WHEN o `owner` publica uma loja com telefone, retirada ligada e endereço de retirada THEN o sistema SHALL marcá-la como publicada. (CONF-25, AC 2)
Proof: run integration | ✓ CONF-25 publishes a store with phone and pickup address

**C33** - WHEN o `owner` publica uma loja com telefone, retirada desligada e ao menos uma área de entrega ativa THEN o sistema SHALL marcá-la como publicada. (CONF-26, AC 3)
Proof: run unit | ✓ CONF-26 accepts a store with phone and an active delivery area

**C34** - IF a loja não tem telefone THEN o sistema SHALL recusar a publicação com 409, manter a loja não publicada e apontar o campo "Telefone". (CONF-27, AC 4)
Proof: run integration | ✓ CONF-27 refuses to publish without a phone

**C35** - IF a retirada está desligada e não há área de entrega ativa THEN o sistema SHALL recusar a publicação com 409, manter a loja não publicada e levar a "Áreas de entrega". (CONF-28, AC 5)
Proof: run integration | ✓ CONF-28 refuses to publish without a way to receive the order

**C36** - IF falta mais de uma exigência da RN-23 THEN o sistema SHALL informar todas as pendências na mesma resposta. (CONF-29, AC 6)
Proof: run integration | ✓ CONF-29 lists everything that is missing

**C37** - WHEN a loja é publicada THEN a consulta pública pelo endereço dela SHALL encontrá-la já na requisição seguinte. (CONF-30, AC 7)
Proof: run integration | ✓ CONF-30 finds the store right after publishing

**C38** - WHEN o `owner` despublica a loja THEN a consulta pública pelo endereço dela SHALL responder 404 já na requisição seguinte. (CONF-31, AC 8)
Proof: run integration | ✓ CONF-31 answers 404 right after unpublishing

**C39** - WHEN chega um pedido para publicar uma loja já publicada, ou despublicar uma já despublicada, THEN o sistema SHALL responder com sucesso e manter o estado. (CONF-32, AC 9)
Proof: run integration | ✓ CONF-32 accepts the same state twice

**C40** - IF um `staff` tenta publicar ou despublicar THEN o sistema SHALL responder 403 e manter o estado. (CONF-33, AC 10)
Proof: run integration | ✓ CONF-33 answers 403 to staff who publishes or unpublishes

**C41** - IF a retirada está ligada e o endereço de retirada está vazio THEN o sistema SHALL recusar a publicação com 409, mesmo com uma área de entrega ativa, e apontar o campo "Endereço para retirada". (CONF-52, AC 11)
Proof: run integration | ✓ CONF-52 refuses to publish with pickup on and no address

**C42** - WHEN a loja é despublicada THEN o sistema SHALL deixar iguais os pedidos, as vagas ocupadas, os pagamentos e os links de pedido que já existem. (CONF-53, AC 12)
Proof: run integration | ✓ CONF-53 changes only the store row when unpublishing

**C43** - WHILE a loja está despublicada o sistema SHALL manter o painel e as operações dos pedidos existentes disponíveis para a equipe. (CONF-54, AC 13)
Proof: run integration | ✓ CONF-54 keeps the dashboard working while unpublished

**C44** - IF a loja está publicada e o `owner` salva com o telefone vazio THEN o sistema SHALL responder 409, não gravar nada e explicar que é preciso informar um telefone ou despublicar antes. (CONF-46, AC 1)
Proof: run integration | ✓ CONF-46 refuses to remove the phone of a published store

**C45** - IF a loja está publicada com a retirada ligada e o `owner` salva com o endereço de retirada vazio THEN o sistema SHALL responder 409, não gravar nada e explicar que é preciso informar um endereço, desligar a retirada ou despublicar antes. (CONF-47, AC 2)
Proof: run integration | ✓ CONF-47 refuses to remove the pickup address of a published store

**C46** - WHILE a loja está publicada com a retirada desligada e uma área ativa, WHEN o `owner` apaga o endereço de retirada o sistema SHALL gravar a mudança e manter a loja publicada. (CONF-48, AC 3)
Proof: run unit | ✓ CONF-48 accepts no pickup address when a delivery area is active

**C47** - WHILE a loja não está publicada, WHEN o `owner` apaga o telefone ou o endereço de retirada o sistema SHALL gravar a mudança. (CONF-49, AC 4)
Proof: run integration | ✓ CONF-49 lets an unpublished store remove phone and address

**C48** - WHEN o `owner` de uma loja publicada troca o telefone ou o endereço de retirada por outro válido THEN o sistema SHALL gravar a mudança e manter a loja publicada. (CONF-50, AC 5)
Proof: run integration | ✓ CONF-50 changes phone and address of a published store

**C49** - WHEN duas mudanças simultâneas, juntas, quebrariam a RN-23, como publicar e apagar o telefone, THEN o sistema SHALL recusar ao menos uma e nunca deixar uma loja publicada fora da regra. (CONF-51, AC 6)
Proof: run integration | ✓ CONF-51 never leaves a published store without a phone

**C50** - WHEN a loja publicada não tem nenhum produto THEN o sistema SHALL mantê-la publicada, porque a RN-23 não exige produto. (CONF-34, Edge Cases)
Proof: run integration | ✓ CONF-34 keeps a store without products published

**C51** - WHEN dois cadastros ou edições disputam o mesmo endereço online ao mesmo tempo THEN o sistema SHALL dar o endereço a exatamente uma loja e responder 409 à outra. (CONF-35, Edge Cases)
Proof: run integration | ✓ CONF-35 gives a disputed address to one store

**C52** - WHEN a loja é publicada ou despublicada THEN o sistema SHALL registrar em log a loja, o autor, por ID, e o ID de correlação. (CONF-36, Edge Cases)
Proof: run integration | ✓ CONF-36 logs who published or unpublished the store

**C53** - The system SHALL manter telefone e endereço de retirada fora dos logs. (CONF-37, Edge Cases)
Proof: run integration | ✓ CONF-37 keeps the phone and the address out of the logs

**C54** - The system SHALL manter a tela utilizável de 320 px a 960 px de largura, sem rolagem horizontal da página, só com o teclado e sem violação WCAG 2.2 AA no axe. (CONF-38, Edge Cases)
Proof: run integration | ✓ CONF-38 works from 320 to 960 px, with the keyboard and without axe violations

**C55** - O campo inválido SHALL mostrar o erro abaixo dele, com os outros valores mantidos. (CONF-05, AC 5, na tela)
Proof: run integration | ✓ CONF-05 shows each error below its field

**C56** - O campo "Endereço da loja online" SHALL dizer que o endereço está em uso, sem dizer por quem. (CONF-06, AC 6, na tela)
Proof: run integration | ✓ CONF-06 shows that the address is in use

**C57** - A tela SHALL mostrar o telefone salvo como "(41) 90000-0210". (CONF-08, AC 8, na tela)
Proof: run unit | ✓ CONF-08 formats the phone

**C58** - Os campos com erro SHALL apontar o telefone e o endereço de retirada que faltam para publicar, e o cartão SHALL levar a "Áreas de entrega" quando falta forma de receber. (CONF-27, CONF-28 e CONF-52, na tela)
Proof: run integration | ✓ CONF-28 points to the delivery areas

**C59** - A recusa de loja publicada SHALL explicar o que informar ou despublicar. (CONF-46 e CONF-47, na tela)
Proof: run integration | ✓ CONF-46 explains how to keep the store published

**C60** - Um campo com o ID de outra loja, no corpo ou na query, SHALL ser ignorado. (CONF-17 e AUTH-35)
Proof: run integration | ✓ CONF-17 ignores a store id in the body and in the query

**C61** - O banco SHALL recusar uma loja publicada sem telefone, ou com a retirada ligada e sem endereço. (CONF-51, segunda barreira)
Proof: run integration | ✓ CONF-51 the database refuses a published store outside the rule

**C62** - As 16 combinações de telefone, endereço, retirada e área SHALL dar as pendências da RN-23. (Success Criteria)
Proof: run unit | ✓ RN-23 covers every combination

**C63** - Uma loja nova SHALL ir de não publicada a publicada só com as telas do painel. (Success Criteria)
Proof: run integration | ✓ a new store gets published using only the dashboard

---

## Handoff

**Settled mid-build:** none
**Dispatched:** fase 1 (T1 a T3) no PR #15; fases 2 a 4 (T4 a T16); Verifier e telas em `65290a9`
**Walked:** none

---

## Phase Execution Map

```
Phase 1 → Phase 2, Phase 3
Phase 2, Phase 3 → Phase 4
```

| Phase | Tasks | Agent | Files it may edit | Junto com `equipe-e-senha`? |
| ----- | ----- | ----- | ----------------- | --------------------------- |
| 1 | T1 a T3 (3) | sozinho | `apps/api/prisma/`, `migrations.int.test.ts`, `tenants.module.ts`, `store-settings.*`, repositório de lojas, `error-messages.ts` | Não com a base dela; uma depois da outra |
| 2 | T4 a T8 (5) | A | `apps/api/src/tenants/store-*`, `stores.controller.ts`, `brazil-timezones.ts`, testes `apps/api/test/store-*` | Sim |
| 3 | T9 a T14 (6) | B, ao mesmo tempo que A | `apps/web/src/app/painel/configuracoes/`, testes `apps/web/test/store-settings*` | Sim |
| 4 | T15 e T16 (2) | A ou B, depois das fases 2 e 3 | `apps/web/test/store-settings-*` | Sim |

---

## Task Granularity Check

| Task | Scope | Status |
| ---- | ----- | ------ |
| T1: Guardar o endereço de retirada e proteger a loja publicada | `migration.sql` | OK |
| T2: Ler as configurações da loja | `store-settings.controller.ts` | OK |
| T3: Traduzir os erros novos | `error-messages.ts` | OK |
| T4: Dizer o que falta para publicar | `store-publication.ts` | OK |
| T5: Validar as configurações | `store-settings.schema.ts` | OK |
| T6: Salvar as configurações | `store-settings.service.ts` | OK |
| T7: Publicar e despublicar | `store-settings.service.ts` | OK |
| T8: Encontrar a loja publicada pelo endereço | `stores.controller.ts` | OK |
| T9: Mostrar o telefone formatado | `format-phone.ts` | OK |
| T10: Dar nome aos fusos do Brasil | `timezones.ts` | OK |
| T11: Abrir a tela de Configurações | `page.tsx` | OK |
| T12: Salvar pela tela | `settings-form.tsx` | OK |
| T13: Avisar antes de trocar o endereço online | `settings-form.tsx` | OK |
| T14: Publicar pela tela | `publication-card.tsx` | OK |
| T15: Percorrer a configuração com api, web e banco reais | `store-settings-journey.int.test.ts` | OK |
| T16: Conferir larguras, teclado e axe | `store-settings-accessibility.int.test.ts` | OK |

Além do arquivo de `Where`, cada tarefa edita só os testes dela, os arquivos de apoio citados em **What** e, na api, o controller e o repositório de lojas. A T14 também muda `settings-form.tsx`, para mostrar as pendências nos campos.

---

## Diagram-Definition Cross-Check

| Task | Depends On (task body) | Diagram Shows | Status |
| ---- | ---------------------- | ------------- | ------ |
| T1 | None | Sem seta | OK |
| T2 | T1 | T1 | OK |
| T3 | None | Sem seta | OK |
| T4 | None | Sem seta | OK |
| T5 | None | Sem seta | OK |
| T6 | T2, T4, T5 | T4, T5 (fase anterior: T2) | OK |
| T7 | T6 | T6 | OK |
| T8 | T7 | T7 | OK |
| T9 | None | Sem seta | OK |
| T10 | None | Sem seta | OK |
| T11 | T9, T10 | T9, T10 | OK |
| T12 | T3, T11 | T11 (fase anterior: T3) | OK |
| T13 | T12 | T12 | OK |
| T14 | T12 | T12 | OK |
| T15 | T8, T13, T14 | Sem seta (fase anterior: T8, T13, T14) | OK |
| T16 | T15 | T15 | OK |

---

## Test Co-location Validation

| Task | Code Layer | Matrix Requires | Task Says | Status |
| ---- | ---------- | --------------- | --------- | ------ |
| T1 | Migration e permissões | integration | integration | OK |
| T2 | Services, repositórios e rotas | integration | integration | OK |
| T3 | Funções puras | unit | unit | OK |
| T4 | Funções puras | unit | unit | OK |
| T5 | Funções puras | unit | unit | OK |
| T6 | Services, repositórios e rotas | integration | integration | OK |
| T7 | Services, repositórios e rotas | integration | integration | OK |
| T8 | Services, repositórios e rotas | integration | integration | OK |
| T9 | Funções puras | unit | unit | OK |
| T10 | Funções puras | unit | unit | OK |
| T11 | Páginas da web | integration | integration | OK |
| T12 | Páginas da web | integration | integration | OK |
| T13 | Páginas da web | integration | integration | OK |
| T14 | Páginas da web | integration | integration | OK |
| T15 | Páginas da web | integration | integration | OK |
| T16 | Páginas da web | integration | integration | OK |
