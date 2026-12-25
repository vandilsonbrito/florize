# Cadastro e login Tasks

## Execution Protocol (MANDATORY -- do not skip)

Implement these tasks with the `tlc-spec-driven` skill: **activate it by name and follow its Execute flow and Critical Rules.** Do not search for skill files by filesystem path. The skill is the source of truth for the full flow (per-task cycle, sub-agent delegation, the walk, check_proofs, the Verifier and the screens sub-agent).

**If the skill cannot be activated, STOP and tell the user - do not proceed without it.**

---

**Design**: `.specs/features/cadastro-e-login/design.md`
**Status**: Approved
**Approved**: 2026-12-24 - user: "sim, faz o merge do #9 e aprovo os três designs"
**Build**: `pnpm build`; `pnpm typecheck`; `pnpm lint`
**Run unit**: `pnpm test:unit --reporter=verbose`
**Run integration**: `pnpm test:integration --reporter=verbose`
**Run stack**: `pnpm test:stack --reporter=verbose`

---

## Before Execute

1. Design e tarefas aprovados pelo usuário em 24/12/2026.
2. A base da `design-system` já está na `develop`, e as fases da api (1, 2, 3 e 5) podem começar. A fase 4 espera os componentes: as telas usam `Field`, `Button`, `Alert`, `ScreenState`, `Logo` e `DashboardMenu`.
3. Todo agente lê `docs/architecture/ENGINEERING_GUIDE.md` antes da primeira tarefa.
4. As fases 2, 3 e 4 rodam ao mesmo tempo. A fase 5 começa quando a 2 e a 3 terminam, mesmo com a 4 em andamento. As fases 1 e 6 rodam sozinhas. Ver Execution Model em `design.md`.
5. A tabela Foundation Tests That Change, em `design.md`, lista os únicos testes existentes que podem mudar.

---

## Test Coverage Matrix

> Generated from codebase, project guidelines, and spec - confirm before Execute. Guidelines found: `CONTRIBUTING.md`, `vitest.config.ts`, `docs/architecture/ENGINEERING_GUIDE.md` (seção 8), `docs/architecture/DATABASE_DESIGN.md`.

| Code Layer | Required Test Type | Coverage Expectation | Location Pattern | Run Command |
| ---------- | ------------------ | -------------------- | ---------------- | ----------- |
| Funções puras: senha, limite, textos, itens do menu, regras do ESLint | unit | Todos os ramos e os limites exatos da spec | `apps/**/src/**/*.unit.test.ts`, `scripts/test/*.unit.test.ts` | `pnpm test:unit` |
| Services, repositórios, guards e rotas | integration | Um teste por critério, com PostgreSQL real: sucesso, 401, 403, 404, 409, 422, 429, 503 e concorrência | `apps/api/test/*.int.test.ts` | `pnpm test:integration` |
| Migration e permissões | integration | Cada restrição no limite, e o que `florize_app` não pode fazer | `apps/api/test/*.int.test.ts` | `pnpm test:integration` |
| Páginas da web | integration | Um teste por critério, no Chromium, contra o servidor de produção e uma api falsa com o contrato do design | `apps/web/test/*.int.test.ts` | `pnpm test:integration` |
| Aparência das telas com captura | integration | Imagem comparada por um agente que não fez a tela | `.specs/features/cadastro-e-login/captures/` | `pnpm test:integration` |
| Ambiente em contêineres | e2e | Cadastro, entrada e saída pelas imagens Docker | `scripts/test/*.stack.test.ts` | `pnpm test:stack` |

## Gate Check Commands

> Generated from codebase - confirm before Execute.

| Gate Level | When to Use | Command |
| ---------- | ----------- | ------- |
| Quick | Tarefas só com testes de unidade | `pnpm lint && pnpm typecheck && pnpm test:unit` |
| Full | Tarefas com banco ou navegador. Nas fases 2 a 5, só os arquivos do próprio grupo; a suíte inteira roda ao juntar os grupos | `pnpm lint && pnpm typecheck && pnpm test:unit && pnpm test:integration` |
| Stack | Tarefas que mudam a imagem Docker, o `compose.yaml` ou o teste do ambiente | `pnpm lint && pnpm typecheck && pnpm test:stack` |
| Build | Fim de cada fase | `pnpm build && pnpm lint && pnpm typecheck && pnpm test:unit && pnpm test:integration` |

---

## Execution Plan

As setas mostram só dependências dentro da fase. As de fases anteriores estão em cada tarefa.

### Phase 1: Base

```
T3 → T4
T3 → T5
T1 → T6
T3 → T6
T2
T7
T8
```

### Phase 2: Contas e sessões (api)

```
T9 → T11
T10 → T13
T11 → T13
T12 → T13
T13 → T14
```

### Phase 3: Lojas e isolamento (api)

```
T15
T16
T17
```

### Phase 4: Telas (web)

```
T18 → T20
T19 → T21
T20 → T21
T20 → T22
T21 → T22
T19 → T23
T20 → T23
T19 → T24
T20 → T24
T24 → T25
T20 → T26
T24 → T26
```

### Phase 5: Rotas e acesso (api)

```
T27 → T28
T27 → T29
T27 → T30
T27 → T31
```

### Phase 6: Fechamento

```
T32 → T33
T32 → T34
```

---

## Task Breakdown

### Phase 1 tasks: Base

#### T1: Escutar só em 127.0.0.1 e conhecer o endereço da web

**What**: `LISTEN_ADDRESS` (padrão `127.0.0.1`) e `WEB_ORIGIN` (lista) no ambiente da api, usados por `run-api.ts`; valores no Dockerfile e no `compose.yaml`
**Where**: `apps/api/src/shared/config/env.ts`
**Depends on**: None
**Requirement**: risco registrado no design da `fundacao`; base da AUTH-32

**Done when**:

- [x] Sem variável, a api não responde pelo endereço da máquina na rede, só por `127.0.0.1`
- [x] No contêiner, a api responde às outras partes do ambiente
- [x] `WEB_ORIGIN` com caminho, barra final ou texto que não é endereço impede a partida e informa só o nome da variável
- [x] `env.unit.test.ts:19` e `api-process.int.test.ts:83` ajustados como na tabela Foundation Tests That Change
- [x] A verificação `full` passa
- [x] A verificação `stack` passa, porque o Dockerfile e o `compose.yaml` mudam

**Tests**: integration
**Gate**: stack
**Commit**: `feat(api): listen on the loopback address by default`

#### T2: Criar as tabelas de lojas, contas, vínculos e sessões

**What**: Migration e schema do Prisma com as quatro tabelas, restrições, índice de um vínculo ativo e permissões, como em Data Models
**Where**: `apps/api/prisma/migrations/20261225000000_identity_and_tenants/migration.sql`
**Depends on**: None
**Requirement**: AUTH-04, AUTH-24, AUTH-71

**Done when**:

- [x] Os valores iniciais da AUTH-04 vêm do banco
- [x] Cada `CHECK` recusa um valor fora do limite e aceita o valor no limite
- [x] `florize_app` só altera `password_hash` em `users`, e não apaga `tenants`
- [x] O Prisma não acusa diferença entre schema e migrations
- [x] `migrations.int.test.ts:83` lista a migration nova
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(api): add stores, accounts, memberships and sessions`

#### T3: Responder todo erro no mesmo formato

**What**: Classes de `shared/errors` e filtro com o formato do guia, 404 constante e registro de todo 5xx; a rota de saúde escreve o próprio 503
**Where**: `apps/api/src/shared/http/unexpected-error.filter.ts`
**Depends on**: None
**Requirement**: AUTH-36, AUTH-42 (corpo idêntico)

**Done when**:

- [x] Cada classe de erro responde o status e o corpo da tabela do design
- [x] 404 de rota inexistente e de recurso têm o mesmo corpo, sem ID de correlação
- [x] O 500 mantém `correlationId` no corpo, e um 502 ou 503 aparece no log
- [x] `health.int.test.ts` passa sem mudança
- [x] `request-log.int.test.ts:199` e `unexpected-error.int.test.ts:254` ajustados
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(api): answer every error in one format`

#### T4: Validar as entradas com Zod

**What**: `StandardSchemaValidationPipe` em `createHttpApp`, com erro 422 e códigos por campo
**Where**: `apps/api/src/shared/http/validation.ts`
**Depends on**: T3
**Requirement**: AUTH-06, AUTH-35

**Done when**:

- [x] Todos os campos inválidos aparecem de uma vez, com `path` e `code`
- [x] Corpo ausente responde 422 com `INVALID`, sem frase do Zod
- [x] Um campo desconhecido é descartado, e não recusado
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(api): validate request bodies with schemas`

#### T5: Definir a loja dentro da transação

**What**: `withTenant`, `inTransaction`, `getViolatedConstraint` e `isDatabaseUnavailable`; o filtro responde 503 com o banco fora do ar
**Where**: `apps/api/src/shared/database/database.service.ts`
**Depends on**: T3
**Requirement**: AUTH-38, AUTH-56

**Done when**:

- [x] Um erro dentro de `work` desfaz tudo
- [x] `getViolatedConstraint` devolve o nome em chave única, chave estrangeira e `CHECK`
- [x] Com o banco parado e com o banco congelado, uma rota de teste responde 503 em até 5 segundos e volta a responder 200 depois
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(api): run queries for one store at a time`

#### T6: Recusar escrita vinda de outro site

**What**: `@Access`, `@Current` e o `OriginGuard`, que lê a marca da rota
**Where**: `apps/api/src/shared/http/origin.guard.ts`
**Depends on**: T1, T3
**Requirement**: AUTH-32

**Done when**:

- [x] `POST`, `PUT`, `PATCH` e `DELETE` sem `Origin`, com `null` ou com outro domínio, porta ou protocolo respondem 403 `INVALID_ORIGIN` sem executar a rota
- [x] `GET` sem `Origin` continua funcionando
- [x] Os dois endereços de `WEB_ORIGIN` são aceitos
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(api): refuse writes from other sites`

#### T7: Aceitar os IDs de loja e pessoa no log

**What**: `tenantId` e `userId` na lista do logger, só quando o valor é um UUID
**Where**: `apps/api/src/shared/logging/logger-options.ts`
**Depends on**: None
**Requirement**: AUTH-57, AUTH-58

**Done when**:

- [x] Um UUID aparece no registro; e-mail, número ou objeto no mesmo campo é descartado
- [x] Os testes FUND-46 passam sem mudança
- [x] A verificação `quick` passa

**Tests**: unit
**Gate**: quick
**Commit**: `feat(api): allow store and user ids in the logs`

#### T8: Barrar import e consulta fora do lugar

**What**: Regras do ESLint geradas da tabela de módulos do guia, em um arquivo importado por `eslint.config.js`
**Where**: `eslint.boundaries.js`
**Depends on**: None
**Requirement**: guia, seções 2 e 10

**Done when**:

- [x] Um teste passa trechos ao ESLint e confere cada recusa: módulo fora da tabela, caminho diferente de `index.js`, camada errada no `domain/` e consulta fora de `*.repository.ts`
- [x] O mesmo teste confere um import permitido por módulo
- [x] `pnpm lint` passa no repositório inteiro
- [x] A verificação `quick` passa

**Tests**: unit
**Gate**: quick
**Commit**: `build: enforce the module boundaries with eslint`

### Phase 2 tasks: Contas e sessões (api)

#### T9: Guardar e conferir a senha

**What**: `hashPassword` e `verifyPassword` com `crypto.argon2`, normalização NFC e hash fixo para e-mail sem conta; `engines` em `>=24.7 <25`
**Where**: `apps/api/src/identity/password-hash.ts`
**Depends on**: None
**Requirement**: AUTH-12, AUTH-53, AUTH-54

**Done when**:

- [x] O texto guardado segue o formato padrão, e dois hashes da mesma senha são diferentes
- [x] Espaços nas pontas fazem diferença; a mesma letra acentuada em duas formas, não
- [x] Um texto guardado malformado é recusado com erro, e não aceito
- [x] A verificação `quick` passa

**Tests**: unit
**Gate**: quick
**Commit**: `feat(api): hash passwords with argon2id`

#### T10: Contar tentativas por janela

**What**: `AttemptLimiter`, uma tentativa por vez em cada chave
**Where**: `apps/api/src/shared/rate-limit/attempt-limiter.ts`
**Depends on**: T3
**Requirement**: AUTH-17, AUTH-18, AUTH-19, AUTH-70

**Done when**:

- [x] Em 14 min 59 s do erro mais antigo ainda recusa; em 15 min aceita uma tentativa
- [x] Dez tentativas erradas simultâneas executam só cinco
- [x] Tentativa recusada não aumenta a contagem, e uma chave não afeta outra
- [x] Chaves vencidas saem da memória
- [x] A verificação `quick` passa

**Tests**: unit
**Gate**: quick
**Commit**: `feat(api): limit attempts in a sliding window`

#### T11: Criar contas

**What**: `AccountsService` e repositório: criar, conferir e-mail em uso e ler o nome
**Where**: `apps/api/src/identity/accounts.service.ts`
**Depends on**: T2, T5, T9
**Requirement**: AUTH-08, AUTH-12

**Done when**:

- [x] O e-mail é gravado em minúsculas e sem espaços nas pontas
- [x] Nenhum método devolve o hash da senha
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(api): create accounts`

#### T12: Abrir, conferir e encerrar sessões

**What**: `SessionsService`, repositório e funções do cookie
**Where**: `apps/api/src/identity/sessions.service.ts`
**Depends on**: T2, T5
**Requirement**: AUTH-24, AUTH-25, AUTH-26, AUTH-27, AUTH-29, AUTH-30, AUTH-55

**Done when**:

- [x] O banco guarda 32 bytes de hash, e nunca o token
- [x] Um segundo antes de 7 e de 30 dias a sessão vale; no instante exato, não
- [x] Duas requisições juntas após uma hora gravam o último uso uma vez
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(api): keep sessions in the database`

#### T13: Entrar

**What**: `SignInService` e `POST /session`, com limite por e-mail e IP e registro do motivo da recusa
**Where**: `apps/api/src/identity/sign-in.service.ts`
**Depends on**: T4, T6, T7, T10, T11, T12
**Requirement**: AUTH-15 a AUTH-20, AUTH-54, AUTH-56, AUTH-57, AUTH-58, AUTH-70

**Done when**:

- [x] 401 e 429 têm corpo idêntico com e sem conta
- [x] A api chama a conferência da senha também para e-mail sem conta
- [x] Com o banco parado responde 503
- [x] Com a senha trocada entre a conferência e a sessão, responde 401 e não cria sessão
- [x] O log de um login recusado não contém e-mail, senha nem token
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(api): sign in`

#### T14: Sair

**What**: `DELETE /session`, que apaga a sessão e o cookie
**Where**: `apps/api/src/identity/session.controller.ts`
**Depends on**: T13
**Requirement**: AUTH-28, AUTH-29, AUTH-30

**Done when**:

- [x] A linha some do banco e a outra sessão da pessoa continua
- [x] Sem sessão, responde 204 do mesmo jeito
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(api): sign out`

### Phase 3 tasks: Lojas e isolamento (api)

#### T15: Provar o isolamento entre lojas no banco

**What**: Apoio de teste com duas lojas, `test_items` e `test_notes`, reaproveitado pelas próximas specs, e os testes do RLS
**Where**: `apps/api/test/tenant-tables.ts`
**Depends on**: T2, T5
**Requirement**: AUTH-38, AUTH-39, AUTH-40, AUTH-41, AUTH-45

**Done when**:

- [x] O teste confere que as duas lojas usaram a mesma conexão (`pg_backend_pid`)
- [x] Com 50 transações simultâneas de duas lojas, nenhuma vê linha da outra
- [x] Uma tarefa de teste traz o `tenant_id`, e o código do worker lê só a loja dela
- [x] O apoio explica em um comentário como uma spec nova o usa
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `test(api): prove that stores cannot see each other`

#### T16: Criar lojas

**What**: `StoresService.create`, busca de loja publicada pelo endereço e repositório
**Where**: `apps/api/src/tenants/stores.service.ts`
**Depends on**: T2, T5
**Requirement**: AUTH-03, AUTH-04, AUTH-42

**Done when**:

- [x] Loja e vínculo `owner` são gravados na transação recebida
- [x] A busca devolve `null` para endereço inexistente e para loja não publicada
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(api): create stores`

#### T17: Ler o vínculo ativo

**What**: `MembershipsService.findActive` com papel, e a loja e a pessoa `owner` dela
**Where**: `apps/api/src/tenants/memberships.service.ts`
**Depends on**: T2, T5
**Requirement**: AUTH-34, AUTH-43, AUTH-44, AUTH-71

**Done when**:

- [x] Vínculo revogado não é devolvido
- [x] Duas gravações simultâneas de vínculo para a mesma conta deixam um só ativo
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(api): read the active membership`

### Phase 4 tasks: Telas (web)

#### T18: Repassar `/api` à api e abrir a web só em 127.0.0.1

**What**: `proxy.ts`, `next dev --hostname 127.0.0.1` e o apoio de teste que aceita o endereço de uma api
**Where**: `apps/web/src/proxy.ts`
**Depends on**: None
**Requirement**: AUTH-24, AUTH-32

**Done when**:

- [x] Corpo, `Origin`, cookie e ID de correlação chegam à api de teste sem mudança, e o `Set-Cookie` volta ao navegador
- [x] O endereço vem de `API_URL` ao rodar, sem novo build
- [x] O script `dev` da web fixa `127.0.0.1`
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(web): forward api requests`

#### T19: Chamar a api pelo navegador

**What**: Cliente que devolve sucesso ou erro tipado, e os textos em português de cada código
**Where**: `apps/web/src/lib/api-client.ts`
**Depends on**: None
**Requirement**: AUTH-19, AUTH-22, AUTH-56

**Done when**:

- [x] Resposta em texto puro, 503 e falha de rede viram o mesmo erro "tente de novo"
- [x] `Retry-After` de 61 segundos vira "2 minutos", e de 60, "1 minuto"
- [x] Todo código do contrato tem texto; código desconhecido usa o texto geral
- [x] A verificação `quick` passa

**Tests**: unit
**Gate**: quick
**Commit**: `feat(web): call the api from the browser`

#### T20: Conferir o acesso em cada página

**What**: `getAccess` e `requireStore`, com os destinos da tabela "Quem vai para onde"; `/painel/pedidos` nasce aqui, só com o título, para os testes
**Where**: `apps/web/src/lib/access.ts`
**Depends on**: T18
**Requirement**: AUTH-31, AUTH-33, AUTH-67, AUTH-69

**Done when**:

- [x] A página faz uma consulta só a `/me`, mesmo com o menu e o conteúdo pedindo o acesso
- [x] Só o cookie da sessão é repassado à api
- [x] Com a api fora do ar, o painel mostra um erro com "Tentar de novo", sem voltar a `/entrar`
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(web): check the access on every page`

#### T21: Desenhar a tela de entrar

**What**: Página `/entrar` como em `.specs/features/cadastro-e-login/captures/painel-01a-login.png`, com os erros e o aviso de sessão encerrada
**Where**: `apps/web/src/app/entrar/page.tsx`
**Depends on**: T19, T20
**Requirement**: AUTH-14, AUTH-15, AUTH-16, AUTH-19, AUTH-21, AUTH-22, AUTH-23, AUTH-33, AUTH-67

**Done when**:

- [x] A tela corresponde a `.specs/features/cadastro-e-login/captures/painel-01a-login.png`
- [x] O e-mail continua no campo depois de qualquer erro
- [x] Um segundo clique durante o envio não faz outra requisição
- [x] A senha nunca aparece no endereço da página
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(web): add the sign in page`

#### T22: Levar `/` a `/entrar`

**What**: Redirecionamento no lugar da página provisória, e os testes que dependiam dela
**Where**: `apps/web/src/app/page.tsx`
**Depends on**: T20, T21
**Requirement**: AUTH-66

**Done when**:

- [x] `/` responde com redirecionamento para `/entrar`
- [x] `api-fetch.int.test.ts`, `pages.int.test.ts` e `environment.stack.test.ts:67` ajustados como na tabela do design; `page.unit.test.tsx` removido
- [x] A verificação `stack` passa
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: stack
**Commit**: `feat(web): open the sign in page at the root`

#### T23: Desenhar o cadastro da loja

**What**: Página `/cadastro` como em `.specs/features/cadastro-e-login/captures/painel-01b-cadastro.png`, e a versão curta para quem já tem conta
**Where**: `apps/web/src/app/cadastro/page.tsx`
**Depends on**: T19, T20
**Requirement**: AUTH-01, AUTH-02, AUTH-05, AUTH-06, AUTH-07, AUTH-11, AUTH-13, AUTH-59, AUTH-64

**Done when**:

- [x] A tela corresponde a `.specs/features/cadastro-e-login/captures/painel-01b-cadastro.png`
- [x] Erros de endereço e de e-mail aparecem juntos quando os dois estão em uso
- [x] Abaixo do erro de e-mail há os links para entrar e para recuperar a senha
- [x] Com sessão sem loja, só nome e endereço da loja aparecem
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(web): add the store sign up page`

#### T24: Montar o menu do painel

**What**: Itens por papel e o componente que cada página do painel usa, com "Sair"
**Where**: `apps/web/src/app/painel/dashboard-shell.tsx`
**Depends on**: T19, T20
**Requirement**: AUTH-28, AUTH-46, AUTH-47, AUTH-51, AUTH-68

**Done when**:

- [x] Um teste de unidade confere os itens e a ordem de cada papel
- [x] O papel e o nome da loja alterados na resposta de `/me` aparecem ao navegar, sem recarregar
- [x] "Sair" leva a `/entrar`, e o botão voltar do navegador não mostra o painel
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(web): add the dashboard menu`

#### T25: Criar as páginas das áreas e o estado sem permissão

**What**: Seis páginas com menu e título, e o estado de `.specs/features/cadastro-e-login/captures/estado-painel-sem-permissao.png`
**Where**: `apps/web/src/app/painel/area-page.tsx`
**Depends on**: T24
**Requirement**: AUTH-48, AUTH-50, AUTH-51

**Done when**:

- [x] O estado corresponde a `.specs/features/cadastro-e-login/captures/estado-painel-sem-permissao.png`
- [x] Cada área tem o título com o artigo certo, como "a equipe" e "as configurações"
- [x] O componente do estado aceita "o cadastro de produto", para a spec `produtos`
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(web): add the dashboard areas`

#### T26: Explicar a conta sem loja

**What**: Página `/sem-loja`, com "Cadastrar minha loja" e "Sair"
**Where**: `apps/web/src/app/sem-loja/page.tsx`
**Depends on**: T20, T24
**Requirement**: AUTH-63, AUTH-69

**Done when**:

- [x] Todo endereço de `/painel` leva a ela quando não há vínculo ativo
- [x] "Cadastrar minha loja" abre a versão curta do cadastro
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(web): explain an account without a store`

### Phase 5 tasks: Rotas e acesso (api)

#### T27: Conferir sessão, vínculo e papel em toda rota

**What**: `AccessGuard`, e o `AppModule` com os dois guards e os módulos novos
**Where**: `apps/api/src/tenants/access.guard.ts`
**Depends on**: T6, T12, T16, T17
**Requirement**: AUTH-34, AUTH-35, AUTH-43, AUTH-44, AUTH-49

**Done when**:

- [x] Uma rota de teste sem `@Access` responde 401 sem sessão
- [x] `staff` recebe o mesmo 403 com ID existente, inexistente e malformado
- [x] ID de loja em corpo, query e cabeçalho não muda a loja usada
- [x] Um teste percorre as rotas da api e lista as públicas: saúde, cadastro, entrar e sair
- [x] `api-with-test-routes.mjs` e `api-process.int.test.ts:100` ajustados
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(api): require access on every route`

#### T28: Provar o acesso cruzado pela api

**What**: Teste com duas lojas e rotas de teste, no painel e na vitrine
**Where**: `apps/api/test/tenant-access.int.test.ts`
**Depends on**: T15, T27
**Requirement**: AUTH-36, AUTH-37, AUTH-42

**Done when**:

- [x] Os corpos são comparados byte a byte: outra loja, inexistente e malformado
- [x] Depois do 404 em uma alteração, a linha da outra loja está igual no banco
- [x] Na vitrine, endereço inexistente e loja não publicada respondem igual
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `test(api): prove that a store gets 404 for another`

#### T29: Cadastrar loja e conta

**What**: `POST /signup`, em uma transação
**Where**: `apps/api/src/tenants/signup.service.ts`
**Depends on**: T11, T12, T16, T27
**Requirement**: AUTH-03 a AUTH-10, AUTH-12, AUTH-53, AUTH-54, AUTH-56, AUTH-58 a AUTH-62

**Done when**:

- [x] Uma falha provocada em cada gravação deixa as quatro tabelas vazias
- [x] Dois cadastros simultâneos com o mesmo endereço, e com o mesmo e-mail, criam exatamente um
- [x] Cada limite é testado no valor aceito e no seguinte
- [x] A resposta não contém senha nem hash
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(api): sign up a store`

#### T30: Criar loja para quem já tem conta

**What**: `POST /stores`, com a conta da sessão
**Where**: `apps/api/src/tenants/stores.controller.ts`
**Depends on**: T17, T27
**Requirement**: AUTH-64, AUTH-65, AUTH-71

**Done when**:

- [x] Com vínculo ativo responde 409 `ALREADY_HAS_STORE`
- [x] Duas chamadas simultâneas da mesma conta criam uma loja e um vínculo
- [x] A criação junto com um vínculo `staff` gravado por SQL deixa um só ativo e nenhuma loja sem dono
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(api): create a store for an existing account`

#### T31: Informar quem está conectado

**What**: `GET /me`, com pessoa, loja, papel e nome da pessoa `owner`
**Where**: `apps/api/src/tenants/me.controller.ts`
**Depends on**: T17, T27
**Requirement**: AUTH-48, AUTH-51, AUTH-63

**Done when**:

- [x] Sem vínculo ativo, `store` é `null`
- [x] A resposta não contém e-mail, IDs nem dados da sessão
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(api): tell who is signed in`

### Phase 6 tasks: Fechamento

#### T32: Percorrer a jornada com api, web e banco reais

**What**: Teste no navegador: cadastrar, sair, entrar, perder a sessão e entrar como `staff`
**Where**: `apps/web/test/store-access.int.test.ts`
**Depends on**: T14, T21, T23, T25, T26, T29, T30, T31
**Requirement**: AUTH-03, AUTH-05, AUTH-15, AUTH-28, AUTH-33, AUTH-63, AUTH-64

**Done when**:

- [x] O teste não usa api falsa
- [x] Sair em um navegador mantém o outro conectado
- [x] Um vínculo revogado com a página aberta leva a `/sem-loja` na ação seguinte
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `test(web): cover the way into the dashboard`

#### T33: Conferir larguras, teclado e axe

**What**: Teste das telas de entrar, de cadastro e do menu de 320 a 960 px
**Where**: `apps/web/test/store-access-accessibility.int.test.ts`
**Depends on**: T32
**Requirement**: AUTH-52

**Done when**:

- [x] Em 320, 640 e 960 px não há rolagem horizontal, com nomes de 80 caracteres
- [x] O axe não acusa violação WCAG 2.2 AA, também com erros visíveis
- [x] Cadastrar e entrar funcionam só com o teclado, com foco visível
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `test(web): check the store access pages for accessibility`

#### T34: Entrar pelo ambiente em contêineres

**What**: Cadastro, entrada e saída contra as imagens Docker, pelo endereço da web
**Where**: `scripts/test/environment.stack.test.ts`
**Depends on**: T32
**Requirement**: AUTH-24, AUTH-32

**Done when**:

- [x] O cadastro feito pelo endereço da web grava no banco do ambiente
- [x] A mesma escrita com outro `Origin` responde 403
- [x] Os dados continuam depois de reiniciar o ambiente
- [x] A verificação `stack` passa

**Tests**: e2e
**Gate**: stack
**Commit**: `test: sign in through the containers`

---

## Checks

O título de cada teste começa pelo ID do critério.

**C1** - WHEN uma pessoa sem sessão abre `/cadastro` THEN o sistema SHALL mostrar o formulário de `.specs/features/cadastro-e-login/captures/painel-01b-cadastro.png` com todos os campos vazios. (AUTH-01, AC 1)
Proof: browser captures/painel-01b-cadastro.running.png

**C2** - WHEN a pessoa digita em "Endereço da loja online" THEN o sistema SHALL mostrar abaixo do campo "É o final do link da vitrine: /loja/" seguido do valor digitado. (AUTH-02, AC 2)
Proof: run integration | ✓ AUTH-02

**C3** - WHEN a pessoa usa "Criar loja" com dados válidos, endereço livre e e-mail sem conta THEN o sistema SHALL criar a loja, a conta e um vínculo ativo `owner` entre as duas. (AUTH-03, AC 3)
Proof: run integration | ✓ AUTH-03

**C4** - WHEN uma loja é criada THEN o sistema SHALL gravar fuso `America/Sao_Paulo`, antecedência mínima de 2 horas, limite de 30 dias futuros, retirada ligada, não publicada e sem telefone. (AUTH-04, AC 4)
Proof: run integration | ✓ AUTH-04

**C5** - WHEN a loja é criada THEN o sistema SHALL abrir a sessão da pessoa e levá-la a `/painel/agenda`, como na tela de origem, sem pedir login. (AUTH-05, AC 5)
Proof: run integration | ✓ AUTH-05

**C6** - IF um campo está vazio, o e-mail está malformado ou a senha tem menos de 10 caracteres THEN o sistema SHALL responder 422, mostrar o erro abaixo de cada campo inválido e não criar nada. (AUTH-06, AC 6)
Proof: run integration | ✓ AUTH-06

**C7** - IF o endereço da loja já está em uso THEN o sistema SHALL responder 409, mostrar o erro no campo "Endereço da loja online", manter os outros campos preenchidos e não criar nada. (AUTH-07, AC 7)
Proof: run integration | ✓ AUTH-07

**C8** - WHEN a pessoa informa o e-mail com letras maiúsculas ou espaços nas pontas THEN o sistema SHALL gravá-lo em minúsculas e sem esses espaços. (AUTH-08, AC 8)
Proof: run integration | ✓ AUTH-08

**C9** - WHEN dois cadastros com o mesmo endereço de loja chegam ao mesmo tempo THEN o sistema SHALL criar exatamente uma loja e responder ao outro com o erro de endereço em uso. (AUTH-09, AC 9)
Proof: run integration | ✓ AUTH-09

**C10** - IF a gravação falha antes de terminar THEN o sistema SHALL deixar o banco sem loja, conta nem vínculo desse cadastro. (AUTH-10, AC 10)
Proof: run integration | ✓ AUTH-10

**C11** - WHILE o cadastro está sendo enviado o sistema SHALL mostrar "Salvando" no botão e ignorar novos cliques nele. (AUTH-11, AC 11)
Proof: run integration | ✓ AUTH-11

**C12** - The system SHALL guardar a senha só como hash Argon2id e nunca devolvê-la, nem o hash, em uma resposta. (AUTH-12, AC 12)
Proof: run integration | ✓ AUTH-12

**C13** - WHEN a pessoa usa "Já tenho conta" THEN o sistema SHALL abrir `/entrar`. (AUTH-13, AC 13)
Proof: run integration | ✓ AUTH-13

**C14** - IF o e-mail já tem conta THEN o sistema SHALL responder 409, mostrar no campo "Já existe uma conta com este e-mail." com caminhos para entrar e para recuperar a senha, e não criar nada. (AUTH-59, AC 14)
Proof: run integration | ✓ AUTH-59

**C15** - IF o nome da loja ou da pessoa passa de 80 caracteres, o e-mail de 254 ou a senha de 128 THEN o sistema SHALL responder 422 com o erro no campo e não criar nada. (AUTH-60, AC 15)
Proof: run integration | ✓ AUTH-60

**C16** - IF o endereço da loja tem menos de 3 ou mais de 50 caracteres, ou algo além de letras minúsculas de a a z, números e hífen, THEN o sistema SHALL responder 422 com o erro no campo e não criar nada. (AUTH-61, AC 16)
Proof: run integration | ✓ AUTH-61

**C17** - WHEN dois cadastros com o mesmo e-mail chegam ao mesmo tempo THEN o sistema SHALL criar exatamente uma conta e uma loja, e responder ao outro com o erro de e-mail já usado. (AUTH-62, AC 17)
Proof: run integration | ✓ AUTH-62

**C18** - WHEN uma pessoa sem sessão abre `/entrar` THEN o sistema SHALL mostrar a tela de `.specs/features/cadastro-e-login/captures/painel-01a-login.png` com os campos vazios. (AUTH-14, AC 1)
Proof: browser captures/painel-01a-login.running.png

**C19** - WHEN a pessoa usa "Entrar" com e-mail e senha corretos de uma conta com vínculo ativo THEN o sistema SHALL abrir uma sessão e levá-la a `/painel/pedidos`. (AUTH-15, AC 2)
Proof: run integration | ✓ AUTH-15

**C20** - IF o e-mail não tem conta ou a senha está errada THEN o sistema SHALL responder 401 com a mesma mensagem nos dois casos, "E-mail ou senha incorretos.", sem abrir sessão. (AUTH-16, AC 3)
Proof: run integration | ✓ AUTH-16

**C21** - WHILE há 5 erros nos últimos 15 minutos para a mesma combinação de e-mail e IP, WHEN chega outra tentativa dela, mesmo com a senha certa, o sistema SHALL responder 429 sem abrir sessão. (AUTH-17, AC 4)
Proof: run integration | ✓ AUTH-17

**C22** - WHEN o erro mais antigo da contagem completa 15 minutos THEN o sistema SHALL voltar a aceitar a senha certa. (AUTH-18, AC 5)
Proof: run integration | ✓ AUTH-18

**C23** - WHEN o login é recusado pelo limite THEN o sistema SHALL informar em quantos minutos a pessoa pode tentar de novo. (AUTH-19, AC 6)
Proof: run integration | ✓ AUTH-19

**C24** - The system SHALL aplicar o mesmo limite e a mesma resposta a e-mails com e sem conta. (AUTH-20, AC 7)
Proof: run integration | ✓ AUTH-20

**C25** - WHEN a pessoa usa "Cadastrar minha loja" THEN o sistema SHALL abrir `/cadastro`. (AUTH-21, AC 8)
Proof: run integration | ✓ AUTH-21

**C26** - IF a api não responde THEN o sistema SHALL manter o e-mail digitado e mostrar um erro que convida a tentar de novo. (AUTH-22, AC 9)
Proof: run integration | ✓ AUTH-22

**C27** - WHEN a pessoa usa "Esqueci a senha" THEN o sistema SHALL abrir `/recuperar-senha`, da spec `equipe-e-senha`. (AUTH-23, AC 10)
Proof: run integration | ✓ AUTH-23

**C28** - WHILE uma combinação de e-mail e IP está no limite o sistema SHALL continuar aceitando o mesmo e-mail por outro IP e outros e-mails pelo mesmo IP. (AUTH-70, AC 11)
Proof: run integration | ✓ AUTH-70

**C29** - WHEN uma conta sem vínculo ativo entra com a senha certa THEN o sistema SHALL abrir a sessão e mostrar uma página que explica que a conta não participa de nenhuma loja, com "Cadastrar minha loja" e "Sair". (AUTH-63, AC 12)
Proof: run integration | ✓ AUTH-63

**C30** - WHEN essa pessoa cadastra uma loja por essa página THEN o sistema SHALL pedir só o nome e o endereço da loja e criar o vínculo `owner` com a conta que ela já tem. (AUTH-64, AC 13)
Proof: run integration | ✓ AUTH-64

**C31** - IF uma conta com vínculo ativo pede à api para criar outra loja THEN o sistema SHALL responder 409 e não criar nada. (AUTH-65, AC 14)
Proof: run integration | ✓ AUTH-65

**C32** - WHEN alguém abre o endereço raiz `/` THEN o sistema SHALL levar a `/entrar`. (AUTH-66, AC 15)
Proof: run integration | ✓ AUTH-66

**C33** - WHEN uma pessoa com sessão válida e vínculo ativo abre `/entrar` THEN o sistema SHALL levá-la a `/painel/pedidos`. (AUTH-67, AC 16)
Proof: run integration | ✓ AUTH-67

**C34** - WHEN uma sessão é aberta THEN o sistema SHALL enviar um token aleatório de 256 bits em cookie `HttpOnly`, `Secure` e `SameSite=Lax`, e gravar no banco só o hash dele. (AUTH-24, AC 1)
Proof: run integration | ✓ AUTH-24

**C35** - IF a sessão passou 7 dias sem uso THEN o sistema SHALL tratá-la como encerrada e responder 401. (AUTH-25, AC 2)
Proof: run integration | ✓ AUTH-25

**C36** - IF a sessão completou 30 dias desde o login THEN o sistema SHALL responder 401, mesmo que ela esteja em uso. (AUTH-26, AC 3)
Proof: run integration | ✓ AUTH-26

**C37** - WHILE a sessão está em uso o sistema SHALL atualizar o registro de último uso no máximo uma vez por hora. (AUTH-27, AC 4)
Proof: run integration | ✓ AUTH-27

**C38** - WHEN a pessoa usa "Sair" THEN o sistema SHALL apagar a sessão do banco, remover o cookie e abrir `/entrar`. (AUTH-28, AC 5)
Proof: run integration | ✓ AUTH-28

**C39** - IF uma requisição usa o token de uma sessão da qual a pessoa saiu THEN o sistema SHALL responder 401. (AUTH-29, AC 6)
Proof: run integration | ✓ AUTH-29

**C40** - WHEN a pessoa sai em um aparelho THEN o sistema SHALL manter as sessões dela em outros aparelhos. (AUTH-30, AC 7)
Proof: run integration | ✓ AUTH-30

**C41** - IF alguém sem sessão válida abre um endereço que começa com `/painel` THEN o sistema SHALL levar a `/entrar` sem mostrar dado da loja. (AUTH-31, AC 8)
Proof: run integration | ✓ AUTH-31

**C42** - IF uma requisição de escrita chega sem `Origin` ou com `Origin` de outro domínio THEN o sistema SHALL responder 403 e não alterar nada. (AUTH-32, AC 9)
Proof: run integration | ✓ AUTH-32

**C43** - IF a sessão termina com uma página do painel aberta THEN o sistema SHALL, na próxima ação, levar a `/entrar` e avisar que a sessão terminou. (AUTH-33, AC 10)
Proof: run integration | ✓ AUTH-33

**C44** - WHEN chega uma requisição do painel THEN o sistema SHALL definir a loja só pelo vínculo ativo da pessoa da sessão. (AUTH-34, AC 1)
Proof: run integration | ✓ AUTH-34

**C45** - IF o corpo, a query ou um cabeçalho traz o identificador de uma loja THEN o sistema SHALL ignorá-lo e continuar na loja do vínculo. (AUTH-35, AC 2)
Proof: run integration | ✓ AUTH-35

**C46** - IF a requisição pede um recurso de outra loja THEN o sistema SHALL responder 404 com o mesmo corpo usado para um recurso que não existe. (AUTH-36, AC 3)
Proof: run integration | ✓ AUTH-36

**C47** - IF a requisição tenta alterar um recurso de outra loja THEN o sistema SHALL responder 404 e deixar o recurso igual. (AUTH-37, AC 4)
Proof: run integration | ✓ AUTH-37

**C48** - IF uma consulta a uma tabela da loja roda sem loja definida THEN o banco SHALL devolver zero linhas. (AUTH-38, AC 5)
Proof: run integration | ✓ AUTH-38

**C49** - WHEN a mesma conexão com o banco atende uma loja e depois outra THEN o sistema SHALL devolver à segunda só as linhas dela. (AUTH-39, AC 6)
Proof: run integration | ✓ AUTH-39

**C50** - IF uma escrita traz um `tenant_id` diferente da loja definida na transação THEN o banco SHALL recusá-la. (AUTH-40, AC 7)
Proof: run integration | ✓ AUTH-40

**C51** - IF um registro de uma loja tenta apontar para um registro de outra THEN o banco SHALL recusá-lo pela chave estrangeira composta. (AUTH-41, AC 8)
Proof: run integration | ✓ AUTH-41

**C52** - WHEN chega uma requisição pública com o endereço de uma loja THEN o sistema SHALL definir a loja por esse endereço, e responder 404 com o mesmo corpo se ele não existe ou se a loja não está publicada. (AUTH-42, AC 9)
Proof: run integration | ✓ AUTH-42

**C53** - WHEN o papel de uma pessoa muda THEN o sistema SHALL aplicar o papel novo na requisição seguinte, sem novo login. (AUTH-43, AC 10)
Proof: run integration | ✓ AUTH-43

**C54** - IF o vínculo da pessoa foi revogado THEN o sistema SHALL responder 403 à requisição seguinte, sem devolver nem alterar dados da loja. (AUTH-44, AC 11)
Proof: run integration | ✓ AUTH-44

**C55** - WHEN o worker executa uma tarefa de uma loja THEN o sistema SHALL definir a loja pelo registro da própria tarefa. (AUTH-45, AC 12)
Proof: run integration | ✓ AUTH-45

**C56** - WHILE a pessoa é `owner` o menu do painel SHALL mostrar, nesta ordem, "Pedidos", "Produtos", "Agenda", "Áreas de entrega", "Equipe" e "Configurações". (AUTH-46, AC 1)
Proof: run unit | ✓ AUTH-46

**C57** - WHILE a pessoa é `staff` o menu do painel SHALL mostrar só "Pedidos", "Produtos" e "Agenda". (AUTH-47, AC 2)
Proof: run unit | ✓ AUTH-47

**C58** - WHEN um `staff` abre `/painel/equipe`, `/painel/configuracoes`, `/painel/areas` ou o formulário de produto THEN o sistema SHALL mostrar o estado de `.specs/features/cadastro-e-login/captures/estado-painel-sem-permissao.png` com o título "Só a dona ou o dono pode abrir" seguido do nome da área, e o texto "Você entrou como funcionária ou funcionário. Peça a" seguido do primeiro nome da pessoa `owner` e de "para fazer a mudança.". (AUTH-48, AC 3)
Proof: browser captures/estado-painel-sem-permissao.running.png

**C59** - IF um `staff` chama na api uma operação só de `owner` THEN o sistema SHALL responder 403 sem alterar nada, com a mesma resposta quer o recurso exista ou não. (AUTH-49, AC 4)
Proof: run integration | ✓ AUTH-49

**C60** - WHEN a pessoa usa "Voltar aos pedidos" THEN o sistema SHALL abrir `/painel/pedidos`. (AUTH-50, AC 5)
Proof: run integration | ✓ AUTH-50

**C61** - The system SHALL mostrar no menu o nome da loja, o nome da pessoa e o papel dela, "dona ou dono" ou "funcionária ou funcionário", e marcar a página atual com `aria-current="page"`. (AUTH-51, AC 6)
Proof: run integration | ✓ AUTH-51

**C62** - The system SHALL manter as telas de entrar, de cadastro e o menu utilizáveis de 320 px a 960 px de largura, sem rolagem horizontal da página, só com o teclado e sem violação WCAG 2.2 AA no axe. (AUTH-52, AC 7)
Proof: run integration | ✓ AUTH-52

**C63** - The system SHALL mostrar o botão "Sair" no menu de todas as páginas do painel, junto do nome da loja e da pessoa. (AUTH-68, AC 8)
Proof: run integration | ✓ AUTH-68

**C64** - WHEN uma pessoa com sessão válida e sem vínculo ativo abre um endereço que começa com `/painel` THEN o sistema SHALL mostrar a página da AUTH-63, sem dados da loja. (AUTH-69, AC 9)
Proof: run integration | ✓ AUTH-69

**C65** - WHEN a senha tem exatamente 10 caracteres THEN o sistema SHALL aceitá-la. (AUTH-53, Edge Cases)
Proof: run integration | ✓ AUTH-53

**C66** - WHEN a senha contém espaços, inclusive nas pontas THEN o sistema SHALL guardá-la e compará-la sem removê-los. (AUTH-54, Edge Cases)
Proof: run integration | ✓ AUTH-54

**C67** - WHEN a mesma conta entra em dois aparelhos ao mesmo tempo THEN o sistema SHALL abrir duas sessões independentes. (AUTH-55, Edge Cases)
Proof: run integration | ✓ AUTH-55

**C68** - IF o banco está fora do ar THEN o sistema SHALL responder 503 ao login e ao cadastro, sem mensagem técnica na tela. (AUTH-56, Edge Cases)
Proof: run integration | ✓ AUTH-56

**C69** - WHEN um login é recusado por senha ou por limite THEN o sistema SHALL registrar o motivo em log com o ID de correlação. (AUTH-57, Edge Cases)
Proof: run integration | ✓ AUTH-57

**C70** - The system SHALL manter e-mail, nome, senha e token de sessão fora dos logs. (AUTH-58, Edge Cases)
Proof: run integration | ✓ AUTH-58

**C71** - WHEN a mesma conta sem loja ativa cria uma loja e aceita um convite ao mesmo tempo THEN o sistema SHALL deixar exatamente um vínculo ativo. (AUTH-71, Edge Cases)
Proof: run integration | ✓ AUTH-71

**C72** - Cada área fechada ao `staff` SHALL mostrar o título com o nome dela e o primeiro nome da pessoa `owner`. (AUTH-48, AC 3)
Proof: run integration | ✓ AUTH-48

**C73** - A api SHALL aceitar conexões só em `127.0.0.1` quando `LISTEN_ADDRESS` não é informada. (risco da `fundacao`)
Proof: run integration | ✓ answers only on this machine when no address is set

**C74** - O script `dev` da web SHALL fixar o endereço `127.0.0.1`. (risco da `fundacao`)
Proof: run unit | ✓ starts the development server only on the loopback address

**C75** - O lint SHALL recusar import entre módulos fora da tabela do guia e consulta fora de um repositório. (guia, seções 2 e 10)
Proof: run unit | ✓ refuses a module outside the table
Proof: run unit | ✓ refuses a query in

**C76** - Todo 404 SHALL ter o mesmo corpo, sem ID de correlação. (AUTH-36 e AUTH-42; guia, seção 6)
Proof: run integration | ✓ answers every 404 with the same body

**C77** - O cadastro e o login SHALL funcionar nas imagens Docker, pelo endereço da web. (AUTH-15 e AUTH-24)
Proof: run stack | ✓ AUTH-15 signs in through the containers

**C78** - IF a senha muda entre a conferência e a abertura da sessão THEN o login SHALL responder 401 sem deixar sessão aberta. (AUTH-16; design, `identity`)
Proof: run integration | ✓ AUTH-16 refuses a password changed during the sign in

---

## Handoff

**Settled mid-build:** none
**Dispatched:** fase 1 (T1 a T8) em `a8bfe5c`; fases 2 a 6 (T9 a T34); Verifier e telas em `13f1862`
**Walked:** none

---

## Phase Execution Map

```
Phase 1 → Phase 2, Phase 3, Phase 4
Phase 2, Phase 3 → Phase 5
Phase 4, Phase 5 → Phase 6
```

| Phase | Tasks | Agent | Folders it may edit |
| ----- | ----- | ----- | ------------------- |
| 1 | T1 a T8 (8) | sozinho | `apps/api/src/shared/`, `apps/api/prisma/`, `apps/api/test/`, `compose.yaml`, `eslint*.js` |
| 2 | T9 a T14 (6) | A | `apps/api/src/identity/`, `apps/api/src/shared/rate-limit/`, testes `apps/api/test/identity-*`, `engines` em `package.json` |
| 3 | T15 a T17 (3) | B | `apps/api/src/tenants/`, testes `apps/api/test/tenant*` |
| 4 | T18 a T26 (9) | C, ao mesmo tempo que A, B e a fase 5 | `apps/web/`, `scripts/test/environment.stack.test.ts` |
| 5 | T27 a T31 (5) | A ou B, depois das fases 2 e 3 | `apps/api/src/tenants/`, `apps/api/src/app.module.ts`, `apps/api/test/` |
| 6 | T32 a T34 (3) | sozinho | `apps/web/test/`, `scripts/test/` |

---

## Task Granularity Check

| Task | Scope | Status |
| ---- | ----- | ------ |
| T1: Escutar só em 127.0.0.1 e conhecer o endereço da web | `env.ts` | OK |
| T2: Criar as tabelas de lojas, contas, vínculos e sessões | `migration.sql` | OK |
| T3: Responder todo erro no mesmo formato | `unexpected-error.filter.ts` | OK |
| T4: Validar as entradas com Zod | `validation.ts` | OK |
| T5: Definir a loja dentro da transação | `database.service.ts` | OK |
| T6: Recusar escrita vinda de outro site | `origin.guard.ts` | OK |
| T7: Aceitar os IDs de loja e pessoa no log | `logger-options.ts` | OK |
| T8: Barrar import e consulta fora do lugar | `eslint.boundaries.js` | OK |
| T9: Guardar e conferir a senha | `password-hash.ts` | OK |
| T10: Contar tentativas por janela | `attempt-limiter.ts` | OK |
| T11: Criar contas | `accounts.service.ts` | OK |
| T12: Abrir, conferir e encerrar sessões | `sessions.service.ts` | OK |
| T13: Entrar | `sign-in.service.ts` | OK |
| T14: Sair | `session.controller.ts` | OK |
| T15: Provar o isolamento entre lojas no banco | `tenant-tables.ts` | OK |
| T16: Criar lojas | `stores.service.ts` | OK |
| T17: Ler o vínculo ativo | `memberships.service.ts` | OK |
| T18: Repassar `/api` à api e abrir a web só em 127.0.0.1 | `proxy.ts` | OK |
| T19: Chamar a api pelo navegador | `api-client.ts` | OK |
| T20: Conferir o acesso em cada página | `access.ts` | OK |
| T21: Desenhar a tela de entrar | `page.tsx` | OK |
| T22: Levar `/` a `/entrar` | `page.tsx` | OK |
| T23: Desenhar o cadastro da loja | `page.tsx` | OK |
| T24: Montar o menu do painel | `dashboard-shell.tsx` | OK |
| T25: Criar as páginas das áreas e o estado sem permissão | `area-page.tsx` | OK |
| T26: Explicar a conta sem loja | `page.tsx` | OK |
| T27: Conferir sessão, vínculo e papel em toda rota | `access.guard.ts` | OK |
| T28: Provar o acesso cruzado pela api | `tenant-access.int.test.ts` | OK |
| T29: Cadastrar loja e conta | `signup.service.ts` | OK |
| T30: Criar loja para quem já tem conta | `stores.controller.ts` | OK |
| T31: Informar quem está conectado | `me.controller.ts` | OK |
| T32: Percorrer a jornada com api, web e banco reais | `store-access.int.test.ts` | OK |
| T33: Conferir larguras, teclado e axe | `store-access-accessibility.int.test.ts` | OK |
| T34: Entrar pelo ambiente em contêineres | `environment.stack.test.ts` | OK |

Além do arquivo de `Where`, cada tarefa edita só os testes dela, os arquivos de apoio citados em **What** e, quando existe, o `index.ts` do módulo.

---

## Diagram-Definition Cross-Check

| Task | Depends On (task body) | Diagram Shows | Status |
| ---- | ---------------------- | ------------- | ------ |
| T1 | None | Sem seta | OK |
| T2 | None | Sem seta | OK |
| T3 | None | Sem seta | OK |
| T4 | T3 | T3 | OK |
| T5 | T3 | T3 | OK |
| T6 | T1, T3 | T1, T3 | OK |
| T7 | None | Sem seta | OK |
| T8 | None | Sem seta | OK |
| T9 | None | Sem seta | OK |
| T10 | T3 | Sem seta (fase anterior: T3) | OK |
| T11 | T2, T5, T9 | T9 (fase anterior: T2, T5) | OK |
| T12 | T2, T5 | Sem seta (fase anterior: T2, T5) | OK |
| T13 | T4, T6, T7, T10, T11, T12 | T10, T11, T12 (fase anterior: T4, T6, T7) | OK |
| T14 | T13 | T13 | OK |
| T15 | T2, T5 | Sem seta (fase anterior: T2, T5) | OK |
| T16 | T2, T5 | Sem seta (fase anterior: T2, T5) | OK |
| T17 | T2, T5 | Sem seta (fase anterior: T2, T5) | OK |
| T18 | None | Sem seta | OK |
| T19 | None | Sem seta | OK |
| T20 | T18 | T18 | OK |
| T21 | T19, T20 | T19, T20 | OK |
| T22 | T20, T21 | T20, T21 | OK |
| T23 | T19, T20 | T19, T20 | OK |
| T24 | T19, T20 | T19, T20 | OK |
| T25 | T24 | T24 | OK |
| T26 | T20, T24 | T20, T24 | OK |
| T27 | T6, T12, T16, T17 | Sem seta (fase anterior: T6, T12, T16, T17) | OK |
| T28 | T15, T27 | T27 (fase anterior: T15) | OK |
| T29 | T11, T12, T16, T27 | T27 (fase anterior: T11, T12, T16) | OK |
| T30 | T17, T27 | T27 (fase anterior: T17) | OK |
| T31 | T17, T27 | T27 (fase anterior: T17) | OK |
| T32 | T14, T21, T23, T25, T26, T29, T30, T31 | Sem seta (fase anterior: T14, T21, T23, T25, T26, T29, T30, T31) | OK |
| T33 | T32 | T32 | OK |
| T34 | T32 | T32 | OK |

---

## Test Co-location Validation

| Task | Code Layer | Matrix Requires | Task Says | Status |
| ---- | ---------- | --------------- | --------- | ------ |
| T1 | Services, guards e rotas | integration | integration | OK |
| T2 | Migration e permissões | integration | integration | OK |
| T3 | Services, guards e rotas | integration | integration | OK |
| T4 | Services, guards e rotas | integration | integration | OK |
| T5 | Services, guards e rotas | integration | integration | OK |
| T6 | Services, guards e rotas | integration | integration | OK |
| T7 | Funções puras | unit | unit | OK |
| T8 | Funções puras | unit | unit | OK |
| T9 | Funções puras | unit | unit | OK |
| T10 | Funções puras | unit | unit | OK |
| T11 | Services, guards e rotas | integration | integration | OK |
| T12 | Services, guards e rotas | integration | integration | OK |
| T13 | Services, guards e rotas | integration | integration | OK |
| T14 | Services, guards e rotas | integration | integration | OK |
| T15 | Services, guards e rotas | integration | integration | OK |
| T16 | Services, guards e rotas | integration | integration | OK |
| T17 | Services, guards e rotas | integration | integration | OK |
| T18 | Páginas da web | integration | integration | OK |
| T19 | Funções puras | unit | unit | OK |
| T20 | Páginas da web | integration | integration | OK |
| T21 | Páginas da web | integration | integration | OK |
| T22 | Páginas da web | integration | integration | OK |
| T23 | Páginas da web | integration | integration | OK |
| T24 | Páginas da web | integration | integration | OK |
| T25 | Páginas da web | integration | integration | OK |
| T26 | Páginas da web | integration | integration | OK |
| T27 | Services, guards e rotas | integration | integration | OK |
| T28 | Services, guards e rotas | integration | integration | OK |
| T29 | Services, guards e rotas | integration | integration | OK |
| T30 | Services, guards e rotas | integration | integration | OK |
| T31 | Services, guards e rotas | integration | integration | OK |
| T32 | Páginas da web | integration | integration | OK |
| T33 | Páginas da web | integration | integration | OK |
| T34 | Ambiente em contêineres | e2e | e2e | OK |
