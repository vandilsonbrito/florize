# Fundação Tasks

## Execution Protocol (MANDATORY -- do not skip)

Implement these tasks with the `tlc-spec-driven` skill: **activate it by name and follow its Execute flow and Critical Rules.** Do not search for skill files by filesystem path. The skill is the source of truth for the full flow (per-task cycle, sub-agent delegation, the walk, check_proofs, the Verifier and the screens sub-agent).

**If the skill cannot be activated, STOP and tell the user - do not proceed without it.**

---

**Design**: `.specs/features/fundacao/design.md`
**Status**: Approved
**Approved**: 2026-12-24 - user: "sim, ja criei o repo https://github.com/vandilsonbrito/florize.git pode fazer o restante depois de proteção."
**Build**: `pnpm build`; `pnpm typecheck`; `pnpm lint`
**Run unit**: `pnpm test:unit --reporter=verbose`
**Run integration**: `pnpm test:integration --reporter=verbose`
**Run stack**: `pnpm test:stack --reporter=verbose`

O repositório ainda não tem `package.json`. Por isso, `validate_tasks.py --execute` só pode ficar verde depois da T2, e será executado de novo nesse ponto.

---

## Before Execute

Cada ação abaixo depende de autorização própria:

1. Primeiro commit na `main` local, com os documentos e as specs, e criação da `develop`.
2. Envio das duas branches para `https://github.com/vandilsonbrito/florize.git`, criado pelo usuário em 24/12/2026. É necessário antes da T23.
3. Aplicação das regras de proteção no GitHub, na T25.

---

## Test Coverage Matrix

> Generated from project guidelines and spec - confirm before Execute. Guidelines found: `docs/architecture/DATABASE_DESIGN.md` (PostgreSQL real nos testes); no more - strong defaults applied.

| Code Layer | Required Test Type | Coverage Expectation | Location Pattern | Run Command |
| ---------- | ------------------ | -------------------- | ---------------- | ----------- |
| Funções sem banco nem rede | unit | Todos os ramos e casos de borda da spec | `apps/**/*.unit.test.ts` | `pnpm test:unit` |
| Banco, HTTP e processos | integration | Um teste por critério, com PostgreSQL real | `apps/**/*.int.test.ts` | `pnpm test:integration` |
| Ambiente completo | e2e | Um teste por critério, com os contêineres reais | `scripts/test/*.stack.test.ts` | `pnpm test:stack` |
| Arquivo do CI | unit | Etapas, permissões e versão do banco | `scripts/test/*.unit.test.ts` | `pnpm test:unit` |
| Imagens, configuração, regras do GitHub e README | none | Só a verificação de build; as imagens são exercitadas pelos testes do ambiente | - | build |

## Gate Check Commands

> Generated from design - confirm before Execute.

| Gate Level | When to Use | Command |
| ---------- | ----------- | ------- |
| Quick | Tarefas só com testes de unidade | `pnpm lint && pnpm typecheck && pnpm test:unit` |
| Full | Tarefas com testes de integração | `pnpm lint && pnpm typecheck && pnpm test:unit && pnpm test:integration` |
| Stack | Tarefas do ambiente completo | `pnpm lint && pnpm typecheck && pnpm test:stack` |
| Build | Configuração, imagens e fim de fase | `pnpm build && pnpm lint && pnpm typecheck && pnpm test:unit && pnpm test:integration` |

---

## Execution Plan

As fases são executadas em ordem.

### Phase 1: Base do repositório

```
T1 → T2
T2 → T3
T2 → T4
```

### Phase 2: Banco

```
T5 → T6
T6 → T7
T6 → T8
```

### Phase 3: Api, worker e web

```
T9 → T10
T10 → T11
T11 → T12
T12 → T13
T13 → T14
T12 → T15
```

### Phase 4: Ambiente local

```
T16 → T18
T17 → T18
T18 → T19
T19 → T20
T20 → T21
T21 → T22
```

### Phase 5: CI e proteção

```
T26 → T27
T26 → T23
T23 → T24
T24 → T25
```

---

## Task Breakdown

### Phase 1 tasks: Base do repositório

#### T1: Criar a base do monorepo

**What**: Espaço de trabalho pnpm, versões fixas, `tsconfig` comum e os comandos `build`, `typecheck`, `lint` e `test`
**Where**: `package.json`
**Depends on**: None
**Requirement**: apoio às tarefas seguintes

**Done when**:

- [x] `pnpm install` termina sem conflito de versões
- [x] Node.js 24 e pnpm fixados no arquivo
- [x] A verificação `build` passa

**Tests**: none
**Gate**: build
**Commit**: `chore: set up pnpm workspace`

---

#### T2: Configurar lint e formatação

**What**: ESLint e Prettier para api, web e scripts
**Where**: `eslint.config.js`
**Depends on**: T1
**Requirement**: apoio às tarefas seguintes

**Done when**:

- [x] `pnpm lint` reprova um arquivo com erro e aprova a árvore limpa
- [x] A verificação `build` passa

**Tests**: none
**Gate**: build
**Commit**: `chore: add eslint and prettier`

---

#### T3: Validar as variáveis de ambiente

**What**: Função `loadEnv`, que recusa variável ausente ou inválida e informa só o nome. Inclui o esqueleto mínimo da api
**Where**: `apps/api/src/shared/config/env.ts`
**Depends on**: T2
**Requirement**: FUND-131

**Done when**:

- [x] Teste para ausente, inválida e válida
- [x] O valor recusado não aparece na mensagem
- [x] A verificação `quick` passa

**Tests**: unit
**Gate**: quick
**Commit**: `feat(api): validate environment variables`

---

#### T4: Criar a web mínima

**What**: Página provisória em português e `GET /healthz`
**Where**: `apps/web/src/app/page.tsx`
**Depends on**: T2
**Requirement**: apoio às tarefas seguintes

**Done when**:

- [x] A web responde 200 em `/` e em `/healthz`, com a api desligada
- [x] A verificação `quick` passa

**Tests**: unit
**Gate**: quick
**Commit**: `feat(web): add placeholder page`

---

### Phase 2 tasks: Banco

#### T5: Criar os usuários do banco

**What**: Script que cria `florize_migrator` e `florize_app`, e o PostgreSQL descartável dos testes, que usa esse mesmo script
**Where**: `infra/postgres/init/01-roles.sh`
**Depends on**: T2
**Requirement**: FUND-18, FUND-21

**Done when**:

- [x] Teste confirma que `florize_app` não é dono, não é superusuário e não tem `BYPASSRLS`
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(db): create migration and application roles`

---

#### T6: Criar a primeira migration

**What**: Prisma configurado e migration que ajusta as permissões do schema `public`
**Where**: `apps/api/prisma/migrations/`
**Depends on**: T5
**Requirement**: FUND-22, FUND-23, FUND-132

**Done when**:

- [x] `florize_app` recebe erro de permissão ao criar, alterar e remover tabela
- [x] Duas execuções simultâneas aplicam a migration uma vez
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(db): add first migration with schema permissions`

---

#### T7: Verificar tabelas sem isolamento

**What**: Comando `check-rls`, com as quatro exceções da spec
**Where**: `apps/api/scripts/check-rls.ts`
**Depends on**: T6
**Requirement**: FUND-25, FUND-26

**Done when**:

- [x] Tabela sem RLS e tabela sem `FORCE` são reprovadas pelo nome
- [x] As quatro exceções passam
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(db): fail when a tenant table lacks row-level security`

---

#### T8: Criar o serviço de banco

**What**: Conexão com `florize_app`, em UTC, com limites de tempo
**Where**: `apps/api/src/shared/database/database.service.ts`
**Depends on**: T6
**Requirement**: FUND-20, FUND-27

**Done when**:

- [x] Teste lê o usuário e o fuso da conexão
- [x] `ping` devolve `false` em até 4 s com o banco congelado
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(api): add database service`

---

### Phase 3 tasks: Api, worker e web

#### T9: Configurar os logs

**What**: Uma linha JSON por registro, só com campos permitidos
**Where**: `apps/api/src/shared/logging/logger-options.ts`
**Depends on**: T3
**Requirement**: FUND-40

**Done when**:

- [x] Teste lê a saída e confere os campos da api e do worker
- [x] A verificação `quick` passa

**Tests**: unit
**Gate**: quick
**Commit**: `feat(api): add structured logging`

---

#### T10: Registrar requisições com ID de correlação

**What**: Validar ou gerar o ID, devolvê-lo e registrar método, rota, código e duração
**Where**: `apps/api/src/shared/http/correlation-id.ts`
**Depends on**: T9
**Requirement**: FUND-41, FUND-42, FUND-44, FUND-45, FUND-47

**Done when**:

- [x] Casos de 64 e 65 caracteres, caractere inválido e ausência
- [x] Rota com token e rota inexistente não revelam o endereço
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(api): log requests with a correlation id`

---

#### T11: Tratar erros inesperados

**What**: Filtro que responde 500 sem detalhes e registra tipo, código e pilha
**Where**: `apps/api/src/shared/http/unexpected-error.filter.ts`
**Depends on**: T10
**Requirement**: FUND-46, FUND-48, FUND-49

**Done when**:

- [x] Requisição e erro com dados pessoais fictícios não deixam nenhum deles nos logs
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(api): handle unexpected errors`

---

#### T12: Criar o endpoint de saúde

**What**: `GET /api/v1/health`, com 200 ou 503
**Where**: `apps/api/src/health/health.controller.ts`
**Depends on**: T8, T11
**Requirement**: FUND-28, FUND-29, FUND-30, FUND-31, FUND-32

**Done when**:

- [x] Teste para o banco, mede menos de 5 s e o religa sem reiniciar a api
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(api): add health endpoint`

---

#### T13: Encerrar a api com segurança

**What**: Entrada da api com encerramento em até 10 s e código 0
**Where**: `apps/api/src/main.ts`
**Depends on**: T12
**Requirement**: FUND-38, FUND-39

**Done when**:

- [x] O processo real, com variável inválida, encerra com código diferente de 0 e informa só o nome dela (FUND-131)
- [x] Teste envia o sinal de parada com requisição em andamento e recebe a resposta
- [x] Requisição mais longa que o prazo não impede o código 0
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(api): shut down gracefully`

---

#### T14: Criar o processo worker

**What**: Conecta, avisa que está pronto, tenta de novo se o banco estiver fora e encerra com código 0
**Where**: `apps/api/src/worker.ts`
**Depends on**: T13
**Requirement**: FUND-34, FUND-35, FUND-36

**Done when**:

- [x] O processo real, com variável inválida, encerra com código diferente de 0 e informa só o nome dela (FUND-131)
- [x] Teste inicia sem banco, liga o banco e vê o registro de pronto
- [x] O sinal de parada encerra com código 0, conectado ou não
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(worker): add worker process`

---

#### T15: Enviar o ID da web para a api

**What**: Função `apiFetch`, usada pela página provisória para mostrar a situação da api
**Where**: `apps/web/src/lib/api-fetch.ts`
**Depends on**: T4, T12
**Requirement**: FUND-43

**Done when**:

- [x] Teste com servidor HTTP real confere o cabeçalho recebido
- [x] A página continua abrindo com a api fora
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(web): propagate correlation id to the api`

---

### Phase 4 tasks: Ambiente local

#### T16: Criar a imagem da api

**What**: Alvo `runtime`, usado pela api e pelo worker, e alvo `migrate`
**Where**: `apps/api/Dockerfile`
**Depends on**: T14
**Requirement**: apoio às tarefas seguintes

**Done when**:

- [x] As duas entradas iniciam da mesma imagem, com usuário comum em vez de root
- [x] A verificação `build` passa

**Tests**: none
**Gate**: build
**Commit**: `build(api): add container image`

---

#### T17: Criar a imagem da web

**What**: Saída `standalone`, com usuário comum em vez de root
**Where**: `apps/web/Dockerfile`
**Depends on**: T15
**Requirement**: apoio às tarefas seguintes

**Done when**:

- [x] O contêiner responde 200 em `/healthz`
- [x] A verificação `build` passa

**Tests**: none
**Gate**: build
**Commit**: `build(web): add container image`

---

#### T18: Descrever o ambiente local

**What**: Seis serviços e o contêiner de migrations, com volumes, testes de saúde e portas só na própria máquina
**Where**: `compose.yaml`
**Depends on**: T16, T17
**Requirement**: FUND-01, FUND-04, FUND-06, FUND-10, FUND-11, FUND-33, FUND-37

**Done when**:

- [x] Teste sobe o ambiente, para, religa e encontra os dados do banco e do servidor de arquivos
- [x] A verificação `stack` passa

**Tests**: e2e
**Gate**: stack
**Commit**: `feat: add local environment`

---

#### T19: Conferir Docker e portas

**What**: Primeira parte do comando único
**Where**: `scripts/up.ts`
**Depends on**: T18
**Requirement**: FUND-07, FUND-130

**Done when**:

- [x] Teste ocupa uma porta e lê o número na mensagem
- [x] Teste aponta para um Docker inexistente
- [x] A verificação `stack` passa

**Tests**: e2e
**Gate**: stack
**Commit**: `feat: check docker and ports before starting`

---

#### T20: Subir e acompanhar os serviços

**What**: Construção, espera de 5 minutos, mensagens de falha e endereços
**Where**: `scripts/up.ts` (modificar)
**Depends on**: T19
**Requirement**: FUND-02, FUND-03, FUND-05, FUND-08, FUND-09

**Done when**:

- [x] Teste em cópia limpa do repositório
- [x] Falha provocada em um serviço e em uma migration mostra o nome certo
- [x] A verificação `stack` passa

**Tests**: e2e
**Gate**: stack
**Commit**: `feat: start the environment with one command`

---

#### T21: Criar o modo de edição

**What**: `pnpm dev`, com api e web na máquina, recarga automática e valores locais já versionados
**Where**: `infra/local.env`
**Depends on**: T20
**Requirement**: apoio às tarefas seguintes

**Done when**:

- [x] Mudar um texto da web e uma resposta da api aparece sem reiniciar à mão
- [x] A verificação `build` passa

**Tests**: none
**Gate**: build
**Commit**: `chore: add development mode`

---

#### T22: Explicar como rodar

**What**: Pré-requisitos, espaço em disco, comando, portas e modo de edição, em português e inglês
**Where**: `README.md`
**Depends on**: T21
**Requirement**: apoio às tarefas seguintes

**Done when**:

- [x] Seguir só o README em uma cópia limpa funciona
- [x] A verificação `build` passa

**Tests**: none
**Gate**: build
**Commit**: `docs: explain how to run the project`

---

### Phase 5 tasks: CI e proteção

#### T26: Validar o formato dos commits

**What**: commitlint com o padrão Conventional Commits, executado por um hook do Git na máquina. Acrescentada em 24/12/2026, com o Git Flow
**Where**: `commitlint.config.js`
**Depends on**: T22
**Requirement**: AD-029

**Done when**:

- [x] Uma mensagem fora do padrão é recusada, e uma correta é aceita
- [x] O hook passa a valer depois do `pnpm install`, sem passo manual
- [x] A verificação `build` passa

**Tests**: none
**Gate**: build
**Commit**: `chore: enforce conventional commits`

---

#### T27: Criar o modelo de pull request

**What**: Modelo em inglês com o que mudou, por quê, validação e riscos
**Where**: `.github/pull_request_template.md`
**Depends on**: T26
**Requirement**: AD-029

**Done when**:

- [x] O modelo tem as quatro seções pedidas em `CONTRIBUTING.md`
- [x] A verificação `build` passa

**Tests**: none
**Gate**: build
**Commit**: `docs: add pull request template`

---

#### T23: Verificar cada pull request

**What**: Lint, tipos, testes, build, migrations em banco vazio e isolamento
**Where**: `.github/workflows/ci.yml`
**Depends on**: T22, T26
**Requirement**: FUND-12, FUND-13, FUND-16, FUND-19, FUND-24

**Done when**:

- [x] O CI recusa commits e título de pull request fora do padrão (AD-029)
- [x] O teste do arquivo confere etapas, permissões e versão do PostgreSQL igual à do ambiente local
- [x] Um pull request com erro de tipo é reprovado, com a etapa identificada
- [x] A verificação `quick` passa

**Tests**: unit
**Gate**: quick
**Commit**: `ci: verify pull requests`

---

#### T24: Testar o comando único no CI

**What**: Etapa que executa o comando em uma cópia limpa
**Where**: `.github/workflows/ci.yml` (modificar)
**Depends on**: T23
**Requirement**: FUND-14

**Done when**:

- [x] A etapa fica verde com os seis serviços saudáveis
- [x] A verificação `quick` passa

**Tests**: unit
**Gate**: quick
**Commit**: `ci: start the full environment`

---

#### T25: Proteger as branches

**What**: Regras de `develop` e `main`: só por pull request, com as verificações obrigatórias. Aplicar no GitHub só com autorização
**Where**: `.github/rulesets/protected-branches.json`
**Depends on**: T24
**Requirement**: FUND-17, FUND-135

**Done when**:

- [x] O GitHub mostra a regra ativa nas duas branches
- [x] Um envio direto de teste é recusado
- [x] A verificação `build` passa

**Tests**: none
**Gate**: build
**Commit**: `ci: protect develop and main`

---

## Checks

O título de cada teste começa pelo ID do critério. A linha esperada será conferida com uma execução real durante a implementação.

**C1** - WHEN alguém executa o comando único do README em um clone novo, com os pré-requisitos listados no README, THEN o ambiente SHALL iniciar web, api, worker, PostgreSQL, Mailpit e o servidor compatível com S3. (FUND-01, AC 1)
Proof: run stack | ✓ FUND-01

**C2** - The comando único SHALL funcionar em um clone novo sem criação nem edição manual de arquivo. (FUND-02, AC 2)
Proof: run stack | ✓ FUND-02

**C3** - WHEN os seis serviços estão saudáveis THEN o comando SHALL mostrar os endereços da web, da api e da caixa de e-mails do Mailpit. (FUND-03, AC 3)
Proof: run stack | ✓ FUND-03

**C4** - WHEN o banco está vazio THEN o ambiente SHALL aplicar todas as migrations antes de a api se declarar saudável. (FUND-04, AC 4)
Proof: run stack | ✓ FUND-04

**C5** - WHEN o comando é executado com o ambiente já ligado THEN o ambiente SHALL continuar ligado, com os dados do banco e os arquivos preservados. (FUND-05, AC 5)
Proof: run stack | ✓ FUND-05

**C6** - WHEN o ambiente é parado e ligado de novo THEN o banco e o servidor de arquivos SHALL manter os dados anteriores. (FUND-06, AC 6)
Proof: run stack | ✓ FUND-06

**C7** - IF uma porta necessária já está em uso THEN o comando SHALL terminar com código diferente de 0 e informar o número da porta. (FUND-07, AC 7)
Proof: run stack | ✓ FUND-07

**C8** - IF um serviço não fica saudável em 5 minutos, sem contar o download e a construção das imagens, THEN o comando SHALL terminar com código diferente de 0 e informar o nome do serviço. (FUND-08, AC 8)
Proof: run stack | ✓ FUND-08
Proof: run unit | ✓ FUND-08 waits 5 minutes

**C9** - IF uma migration falha THEN o comando SHALL terminar com código diferente de 0 e informar o nome da migration. (FUND-09, AC 9)
Proof: run stack | ✓ FUND-09

**C10** - The ambiente local SHALL funcionar sem credencial real e sem conta em serviço externo. (FUND-10, AC 10)
Proof: run stack | ✓ FUND-10

**C11** - The Mailpit SHALL reter todo e-mail enviado no ambiente local, sem entregar nenhum a um destinatário externo. (FUND-11, AC 11)
Proof: run stack | ✓ FUND-11
Proof: run stack | ✓ FUND-06 keeps the database, the files and the e-mails after a stop

**C12** - WHEN um pull request é aberto ou atualizado THEN o CI SHALL executar lint, verificação de tipos, testes e build da web, da api e do worker. (FUND-12, AC 1)
Proof: run unit | ✓ FUND-12

**C13** - WHEN um pull request é aberto ou atualizado THEN o CI SHALL aplicar todas as migrations em um PostgreSQL vazio, na mesma versão principal do ambiente local. (FUND-13, AC 2)
Proof: run unit | ✓ FUND-13 applies every migration to an empty PostgreSQL

**C14** - WHEN um pull request é aberto ou atualizado THEN o CI SHALL executar o comando único em uma cópia limpa do repositório e confirmar que os seis serviços ficaram saudáveis. (FUND-14, AC 3)
Proof: `gh run view $(gh run list --workflow ci.yml --branch develop --status success --limit 1 --json databaseId -q '.[0].databaseId') --json jobs -q '.jobs[] | select(.name=="stack") | .conclusion' | grep -x success`

**C15** - IF uma verificação falha THEN o CI SHALL marcar o pull request como reprovado e identificar a etapa que falhou. (FUND-16, AC 4)
Proof: walk - um pull request com erro de tipo aparece reprovado na etapa `check`

**C16** - WHILE uma verificação obrigatória está reprovada ou em andamento, o GitHub SHALL impedir o merge em `develop` e em `main`. (FUND-17, AC 5)
Proof: `for b in develop main; do gh api repos/{owner}/{repo}/rules/branches/$b -q '.[].type' | grep -x required_status_checks || exit 1; done`

**C17** - The testes que acessam o banco SHALL usar um PostgreSQL real, sem simulação do banco. (FUND-18, AC 6)
Proof: run integration | ✓ FUND-18

**C18** - The CI SHALL executar todas as verificações sem usar credencial de serviço externo. (FUND-19, AC 7)
Proof: run unit | ✓ FUND-19

**C19** - The api e o worker SHALL acessar o PostgreSQL com o usuário da aplicação, diferente do usuário que executa as migrations. (FUND-20, AC 1)
Proof: run integration | ✓ FUND-20
Proof: run stack | ✓ FUND-20
Proof: run unit | ✓ FUND-20

**C20** - The usuário da aplicação SHALL não ser dono de tabela, não ser superusuário e não ter `BYPASSRLS`. (FUND-21, AC 2)
Proof: run integration | ✓ FUND-21

**C21** - IF o usuário da aplicação tenta criar, alterar ou remover uma tabela THEN o PostgreSQL SHALL recusar o comando com erro de permissão. (FUND-22, AC 3)
Proof: run integration | ✓ FUND-22

**C22** - WHEN uma migration cria uma tabela THEN as permissões do usuário da aplicação SHALL ser dadas por migration, sem comando manual no banco. (FUND-23, AC 4)
Proof: run integration | ✓ FUND-23

**C23** - WHEN o CI termina de aplicar as migrations THEN a verificação de isolamento SHALL procurar tabelas com a coluna `tenant_id` sem RLS ativa ou sem `FORCE`, ignorando só `memberships`, `invitations`, `provider_checkouts` e `outbox_messages`. (FUND-24, AC 5)
Proof: `gh run view $(gh run list --workflow ci.yml --branch develop --status success --limit 1 --json databaseId -q '.[0].databaseId') --json jobs -q '.jobs[] | select(.name=="database") | .conclusion' | grep -x success`

**C24** - IF existe uma tabela com `tenant_id` sem RLS ativa, fora das quatro exceções, THEN a verificação SHALL falhar e informar o nome da tabela. (FUND-25, AC 6)
Proof: run integration | ✓ FUND-25

**C25** - IF existe uma tabela com `tenant_id` e RLS ativa, mas sem `FORCE`, fora das quatro exceções, THEN a verificação SHALL falhar e informar o nome da tabela. (FUND-26, AC 7)
Proof: run integration | ✓ FUND-26

**C26** - The conexões da api e do worker com o banco SHALL usar o fuso UTC. (FUND-27, AC 8)
Proof: run integration | ✓ FUND-27

**C27** - WHEN o endpoint de saúde é consultado e o banco responde THEN a api SHALL responder 200. (FUND-28, AC 1)
Proof: run integration | ✓ FUND-28

**C28** - IF o banco está fora ou não responde THEN o endpoint de saúde SHALL responder 503 em até 5 segundos. (FUND-29, AC 2)
Proof: run integration | ✓ FUND-29

**C29** - WHEN o banco volta a responder THEN o endpoint de saúde SHALL voltar a responder 200 sem reiniciar a api. (FUND-30, AC 3)
Proof: run integration | ✓ FUND-30

**C30** - The endpoint de saúde SHALL responder sem autenticação. (FUND-31, AC 4)
Proof: run integration | ✓ FUND-31

**C31** - The resposta do endpoint de saúde SHALL conter só a situação da api e do banco, sem endereço, usuário, versão ou texto de erro interno. (FUND-32, AC 5)
Proof: run integration | ✓ FUND-32

**C32** - The worker SHALL usar a mesma imagem da api, com outro ponto de entrada. (FUND-33, AC 6)
Proof: run stack | ✓ FUND-33

**C33** - WHEN o worker inicia e conecta ao banco THEN ele SHALL registrar no log que está pronto. (FUND-34, AC 7)
Proof: run integration | ✓ FUND-34

**C34** - WHILE não existem tarefas para executar, o worker SHALL continuar em execução. (FUND-35, AC 8)
Proof: run integration | ✓ FUND-35

**C35** - IF o banco está fora quando o worker inicia THEN o worker SHALL registrar a falha e tentar conectar de novo até conseguir. (FUND-36, AC 9)
Proof: run integration | ✓ FUND-36

**C36** - The worker SHALL não receber requisições de fora do ambiente. (FUND-37, AC 10)
Proof: run stack | ✓ FUND-37

**C37** - WHEN a api ou o worker recebe o sinal de parada THEN o processo SHALL encerrar com código 0 em até 10 segundos. (FUND-38, AC 11)
Proof: run integration | ✓ FUND-38

**C38** - WHEN a api recebe o sinal de parada com uma requisição em andamento que termina dentro dos 10 segundos THEN ela SHALL responder a essa requisição antes de encerrar. (FUND-39, AC 12)
Proof: run integration | ✓ FUND-39

**C39** - The api e o worker SHALL escrever cada registro de log como uma linha JSON com instante em UTC, nível, nome do processo e mensagem. (FUND-40, AC 1)
Proof: run unit | ✓ FUND-40

**C40** - WHEN a api recebe uma requisição THEN ela SHALL incluir o mesmo ID de correlação em todos os registros dessa requisição. (FUND-41, AC 2)
Proof: run integration | ✓ FUND-41

**C41** - WHEN a api responde THEN ela SHALL devolver o ID de correlação em um cabeçalho da resposta. (FUND-42, AC 3)
Proof: run integration | ✓ FUND-42

**C42** - WHEN o servidor da web chama a api THEN a api SHALL registrar o mesmo ID de correlação usado pela web. (FUND-43, AC 4)
Proof: run integration | ✓ FUND-43

**C43** - IF o ID de correlação recebido tem mais de 64 caracteres ou algo além de letras, números e hífen THEN a api SHALL descartá-lo e gerar um novo. (FUND-44, AC 5)
Proof: run integration | ✓ FUND-44

**C44** - WHEN uma requisição termina THEN a api SHALL registrar método, padrão da rota, código de resposta e duração em milissegundos. (FUND-45, AC 6)
Proof: run integration | ✓ FUND-45

**C45** - The logs SHALL não conter senha, token, cookie, cabeçalho de autorização, nome, e-mail, telefone, endereço nem mensagem do cartão. (FUND-46, AC 7)
Proof: run integration | ✓ FUND-46

**C46** - WHEN o endereço de uma requisição contém um token THEN o log SHALL mostrar o padrão da rota, sem o valor do token. (FUND-47, AC 8)
Proof: run integration | ✓ FUND-47

**C47** - IF ocorre um erro inesperado na api THEN ela SHALL responder 500 com o ID de correlação e sem detalhes internos. (FUND-48, AC 9)
Proof: run integration | ✓ FUND-48

**C48** - IF ocorre um erro inesperado na api THEN ela SHALL registrar o erro com o mesmo ID de correlação devolvido na resposta. (FUND-49, AC 10)
Proof: run integration | ✓ FUND-49

**C49** - IF o Docker não está em execução THEN o comando único SHALL terminar com código diferente de 0 e informar que o Docker precisa estar ligado. (FUND-130, caso de borda)
Proof: run stack | ✓ FUND-130

**C50** - IF uma variável de ambiente obrigatória está ausente ou inválida THEN a api e o worker SHALL encerrar na partida com código diferente de 0 e informar o nome da variável, sem o valor. (FUND-131, caso de borda)
Proof: run unit | ✓ FUND-131

**C51** - WHEN dois comandos de migration são executados ao mesmo tempo no mesmo banco THEN cada migration SHALL ser aplicada uma única vez. (FUND-132, caso de borda)
Proof: run integration | ✓ FUND-132

**C52** - The branches `develop` e `main` SHALL receber mudanças só por pull request. (FUND-135, AC 8)
Proof: `for b in develop main; do gh api repos/{owner}/{repo}/rules/branches/$b -q '.[].type' | grep -x pull_request || exit 1; done`

---

## Handoff

**Settled mid-build:** none
**Dispatched:** batch 1 (fases 1 e 2, T1 a T8) em `2cac999`, returned em `9389a95`; batch 2 (fase 3, T9 a T15) em `9f445a0`, returned em `2a9987b`; batch 3 (fase 4, T16 a T22) em `42494a7`, returned em `aae60b6` com T16 e T17 (parou na T18 por falta de disco); batch 3b (T18 a T22) em `aae60b6`, returned em `2cdc487`; batch 4 (fase 5, T26, T27, T23, T24, T25) em `87c079c`, returned em `b602fd8`
**Walked:** 2026-12-24, em `e8c7ec9`. (1) Clone limpo: `node scripts/up.ts` saiu 0 em 121 s; web, saúde da api e Mailpit responderam 200. (2) PR #6, com erro de tipo e título fora do padrão: `check` reprovou em "Check types" e `commits` em "Check the title"; merge bloqueado durante e depois do CI; PR fechado. A aprovação foi vista no PR #5, antes das regras. A recusa de uma mensagem de commit foi vista só na máquina. (3) Tabela `walk_orders` com `tenant_id` e sem RLS: `check-rls` saiu 1 com o nome dela; sem a tabela, saiu 0. (4) Banco parado: saúde 503; religado: 200; worker parado saiu com código 0. (5) Requisição com nome, e-mail, telefone, CPF, token e cookie fictícios: um registro com o ID devolvido e nenhum desses dados nos logs da api. Regras: ativas em `develop` e `main`; envio direto para a `develop` recusado com GH013; na `main`, só a regra foi conferida, sem tentar o envio.

---

## Phase Execution Map

```
Phase 1 → Phase 2 → Phase 3 → Phase 4 → Phase 5
```
