# Equipe e senha Tasks

## Execution Protocol (MANDATORY -- do not skip)

Implement these tasks with the `tlc-spec-driven` skill: **activate it by name and follow its Execute flow and Critical Rules.** Do not search for skill files by filesystem path. The skill is the source of truth for the full flow (per-task cycle, sub-agent delegation, the walk, check_proofs, the Verifier and the screens sub-agent).

**If the skill cannot be activated, STOP and tell the user - do not proceed without it.**

---

**Design**: `.specs/features/equipe-e-senha/design.md`
**Status**: Approved
**Approved**: 2026-12-24 - user: "sim, faz o merge do #9 e aprovo os três designs"
**Build**: `pnpm build`; `pnpm typecheck`; `pnpm lint`
**Run unit**: `pnpm test:unit --reporter=verbose`
**Run integration**: `pnpm test:integration --reporter=verbose`
**Run stack**: `pnpm test:stack --reporter=verbose`

---

## Before Execute

1. Design e tarefas aprovados pelo usuário em 24/12/2026.
2. `cadastro-e-login` precisa estar concluída e na `develop`. Confira os nomes das peças reaproveitadas. `SignInService` e a permissão em `users.password_hash` nascem lá.
3. Todo agente lê `docs/architecture/ENGINEERING_GUIDE.md` antes da primeira tarefa.
4. A fase 1 de `configuracao-da-loja` entra na `develop` antes de a fase 1 daqui começar: as duas mudam os mesmos arquivos.
5. A fase 1 roda sozinha. As fases 2, 3 e 4 rodam ao mesmo tempo, também junto com as fases 2 a 4 de `configuracao-da-loja`. A fase 5 espera as três.
6. A tabela Foundation Tests That Change, em `design.md`, lista os únicos testes da `fundacao` que podem mudar.
7. As correções de documentos listadas no fim de `design.md` entram no commit da migration.

---

## Test Coverage Matrix

> Generated from codebase, project guidelines, and spec - confirm before Execute. Guidelines found: `CONTRIBUTING.md`, `vitest.config.ts`, `docs/architecture/ENGINEERING_GUIDE.md` (seção 8), `docs/architecture/DATABASE_DESIGN.md`.

| Code Layer | Required Test Type | Coverage Expectation | Location Pattern | Run Command |
| ---------- | ------------------ | -------------------- | ---------------- | ----------- |
| Funções puras: token do link e textos | unit | Todos os ramos | `apps/**/src/**/*.unit.test.ts` | `pnpm test:unit` |
| Services, repositórios, tarefas e rotas | integration | Um teste por critério, com PostgreSQL real e duas lojas: sucesso, 401, 403, 404, 409, 422, 429 e concorrência. Toda tarefa do worker tem teste de execução repetida | `apps/api/test/*.int.test.ts` | `pnpm test:integration` |
| Migration e permissões | integration | Cada restrição no limite, e o que `florize_app` não pode fazer | `apps/api/test/*.int.test.ts` | `pnpm test:integration` |
| Páginas da web | integration | Um teste por critério, no Chromium, contra o servidor de produção e uma api falsa com o contrato do design. A jornada usa a api, o worker e o Mailpit reais | `apps/web/test/*.int.test.ts` | `pnpm test:integration` |
| Aparência das telas com captura | integration | Imagem comparada por um agente que não fez a tela | `.specs/features/equipe-e-senha/captures/` | `pnpm test:integration` |
| Ambiente em contêineres | e2e | Um e-mail enviado pelas imagens Docker | `scripts/test/*.stack.test.ts` | `pnpm test:stack` |

## Gate Check Commands

> Generated from codebase - confirm before Execute.

| Gate Level | When to Use | Command |
| ---------- | ----------- | ------- |
| Quick | Tarefas só com testes de unidade | `pnpm lint && pnpm typecheck && pnpm test:unit` |
| Full | Tarefas com banco ou navegador. Nas fases 2 a 4, só os arquivos do próprio grupo; a suíte inteira roda ao juntar os grupos | `pnpm lint && pnpm typecheck && pnpm test:unit && pnpm test:integration` |
| Stack | Tarefas que mudam o `compose.yaml` ou o teste do ambiente | `pnpm lint && pnpm typecheck && pnpm test:stack` |
| Build | Fim de cada fase | `pnpm build && pnpm lint && pnpm typecheck && pnpm test:unit && pnpm test:integration` |

---

## Execution Plan

As setas mostram só dependências dentro da fase. As de fases anteriores estão em cada tarefa.

### Phase 1: Base

```
T2 → T4
T3 → T4
T4 → T5
T1 → T6
T5 → T6
T7
T8
T9
T10
```

### Phase 2: Senha e e-mail (api)

```
T11 → T12
T11 → T14
T13 → T14
T12 → T34
```

### Phase 3: Equipe e convites (api)

```
T15 → T16
T17 → T18
T17 → T19
T18 → T20
T19 → T20
T20 → T21
```

### Phase 4: Telas (web)

```
T22 → T23
T22 → T24
T22 → T25
T26 → T27
T28 → T29
T27 → T35
T28 → T35
```

### Phase 5: Fechamento

```
T30 → T31
T31 → T32
T31 → T33
```

---

## Task Breakdown

### Phase 1 tasks: Base

#### T1: Configurar links, e-mail e outbox no ambiente

**What**: `LINK_TOKEN_SECRET` na api e no worker; `loadWorkerEnv` com `SMTP_URL`, `EMAIL_FROM` e os dois valores da outbox; `ENV` exportado por `DatabaseModule`; valores no `compose.yaml` e em `infra/local.env`; script `dev:worker`
**Where**: `apps/api/src/shared/config/env.ts`
**Depends on**: None
**Requirement**: TEAM-13

**Done when**:

- [x] Sem `LINK_TOKEN_SECRET`, ou com menos de 32 caracteres, api e worker não iniciam e informam só o nome da variável
- [x] A api inicia sem `SMTP_URL`; o worker, não
- [x] `pnpm dev` inicia também o worker
- [x] Os testes da tabela Foundation Tests That Change ligados a variáveis são ajustados, e nenhum outro
- [x] A verificação `stack` passa

**Tests**: integration
**Gate**: stack
**Commit**: `feat(api): configure links, e-mail and the outbox`

#### T2: Criar as tabelas da outbox, dos convites e dos links de senha

**What**: Migration e schema do Prisma, com restrições, índices e permissões, como em Data Models
**Where**: `apps/api/prisma/migrations/20261226000100_outbox_and_team/migration.sql`
**Depends on**: None
**Requirement**: TEAM-10, TEAM-23, TEAM-79

**Done when**:

- [x] Cada `CHECK` aceita o valor no limite e recusa o seguinte
- [x] `record_id` recusa um texto que não é UUID
- [x] `florize_app` não apaga tarefas nem muda o e-mail de um convite ou o nome de uma conta
- [x] O Prisma não acusa diferença entre schema e migrations, e o `check-rls` passa
- [x] `migrations.int.test.ts` lista a migration nova
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(api): add the outbox and team tables`

#### T3: Levar o ID de correlação pelo contexto

**What**: `runWithCorrelationId` e `getCorrelationId`, usados por `request-log.ts`
**Where**: `apps/api/src/shared/logging/correlation-context.ts`
**Depends on**: None
**Requirement**: TEAM-12

**Done when**:

- [x] Dentro de uma requisição, `getCorrelationId` devolve o ID do cabeçalho `X-Correlation-Id`, também depois de `await`
- [x] Duas requisições simultâneas não misturam os IDs
- [x] Os testes atuais de `request-log.int.test.ts` passam sem mudança
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(api): keep the correlation id in context`

#### T4: Gravar e reservar tarefas

**What**: `OutboxService.add` e o repositório: gravar, reservar lote, concluir, reagendar e desistir
**Where**: `apps/api/src/shared/outbox/outbox.repository.ts`
**Depends on**: T2, T3
**Requirement**: TEAM-01, TEAM-02, TEAM-03, TEAM-04, TEAM-10

**Done when**:

- [x] 500 tarefas disputadas por 9 laços simultâneos são reservadas uma vez cada
- [x] Um milissegundo antes de `available_at` ou do fim de `locked_until`, a tarefa não é reservada; no instante exato, é
- [x] Quem perdeu a reserva não reagenda nem encerra a tarefa de outro
- [x] A tarefa guarda o ID de correlação da requisição
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(api): store and claim outbox tasks`

#### T5: Executar, repetir e desistir

**What**: `OutboxRunner`, com `taskId` aceito em `logger-options.ts`
**Where**: `apps/api/src/shared/outbox/outbox-runner.ts`
**Depends on**: T4
**Requirement**: TEAM-05, TEAM-07, TEAM-08, TEAM-09, TEAM-12

**Done when**:

- [x] A espera dobra a cada falha, conferida com o relógio do teste
- [x] Com limite 3, a terceira falha preenche `dead_at` e gera um log de erro com o ID; não há quarta execução
- [x] Uma tarefa que sempre falha não atrasa as outras do lote
- [x] Um tipo desconhecido conta como falha
- [x] Se a gravação do resultado falhar, o erro vai para o log
- [x] O log de uma falha não traz a mensagem do erro
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(api): run outbox tasks with retries`

#### T6: Ligar a outbox ao worker

**What**: `WorkerModule`, com o mapa de tarefas ainda vazio, usado por `run-worker.ts` no lugar da espera sem fim
**Where**: `apps/api/src/worker.module.ts`
**Depends on**: T1, T5
**Requirement**: TEAM-05, TEAM-12

**Done when**:

- [x] Um worker morto com `SIGKILL` no meio de uma tarefa de teste deixa a tarefa para o próximo
- [x] Com `SIGTERM` no meio de uma tarefa, ela termina e o processo sai com código 0
- [x] Depois de o banco reiniciar, o worker volta a executar tarefas sozinho
- [x] O FUND-35 é ajustado como na tabela do design; os outros testes `FUND` do worker passam sem mudança
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(api): run the outbox in the worker`

#### T7: Calcular o token dos links

**What**: `createLinkToken` e `hashLinkToken`
**Where**: `apps/api/src/shared/links/link-token.ts`
**Depends on**: None
**Requirement**: TEAM-06, TEAM-23, TEAM-32, TEAM-61

**Done when**:

- [x] O mesmo segredo, finalidade e ID dão sempre o mesmo token
- [x] Mudar qualquer um dos três muda o token
- [x] O token tem 43 caracteres que não precisam de escape no endereço
- [x] A verificação `quick` passa

**Tests**: unit
**Gate**: quick
**Commit**: `feat(api): derive link tokens`

#### T8: Reaproveitar a regra de entrar

**What**: `alsoDo` em `SignInService`, na mesma transação que abre a sessão
**Where**: `apps/api/src/identity/sign-in.service.ts`
**Depends on**: None
**Requirement**: TEAM-38, TEAM-39, TEAM-64

**Done when**:

- [x] Todos os testes de entrada do login passam sem mudança
- [x] Se `alsoDo` falha, nenhuma sessão é criada
- [x] Com a senha trocada entre a conferência e a sessão, responde 401 e não cria sessão, em 20 rodadas
- [x] Nenhum valor devolvido contém o hash da senha
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(api): sign in together with another change`

#### T9: Buscar contas por e-mail e por ID

**What**: Em `AccountsService`: o ID de um e-mail, e nome e e-mail de vários IDs em uma consulta
**Where**: `apps/api/src/identity/accounts.service.ts`
**Depends on**: None
**Requirement**: TEAM-16, TEAM-21

**Done when**:

- [x] O e-mail é procurado em minúsculas e sem espaços nas pontas
- [x] 100 IDs fazem uma consulta só
- [x] Nenhum método devolve o hash da senha
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(api): find accounts by e-mail and id`

#### T10: Traduzir os erros novos

**What**: Textos de `ALREADY_IN_TEAM`, `INVITATION_OPEN`, `INVITATION_CHANGED` e `CANNOT_REMOVE_OWNER`
**Where**: `apps/web/src/lib/error-messages.ts`
**Depends on**: None
**Requirement**: TEAM-77, TEAM-78, TEAM-80

**Done when**:

- [x] `ALREADY_IN_TEAM` e `INVITATION_OPEN` têm o texto exato da spec
- [x] Os textos existentes continuam iguais
- [x] A verificação `quick` passa

**Tests**: unit
**Gate**: quick
**Commit**: `feat(web): explain the team errors`

### Phase 2 tasks: Senha e e-mail (api)

#### T11: Pedir o link de senha

**What**: `POST /password-resets`, com `PasswordResetsService`, repositório e limite de 5 por hora
**Where**: `apps/api/src/identity/password-resets.service.ts`
**Depends on**: T4, T7, T9
**Requirement**: TEAM-01, TEAM-02, TEAM-57, TEAM-58, TEAM-59, TEAM-60, TEAM-63, TEAM-66, TEAM-70, TEAM-89

**Done when**:

- [x] Status, cabeçalhos e corpo são iguais com e sem conta, também no 429, sem contar o ID de correlação
- [x] Uma conta sem loja ativa também recebe a tarefa
- [x] Cinco pedidos simultâneos da mesma conta deixam uma linha
- [x] Uma falha ao gravar a tarefa desfaz também o link
- [x] Um e-mail malformado não conta no limite
- [x] O log não contém e-mail nem token
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(api): request a password reset link`

#### T12: Trocar a senha pelo link

**What**: `GET` e `POST /password-reset-links/:token`, com `closeAll` em `SessionsService`
**Where**: `apps/api/src/identity/password-reset-links.controller.ts`
**Depends on**: T8, T11
**Requirement**: TEAM-58, TEAM-61, TEAM-62, TEAM-64, TEAM-65, TEAM-68, TEAM-70

**Done when**:

- [x] Um segundo antes de 1 hora o link vale; no instante exato, não
- [x] Link usado, vencido, trocado, alterado e de convite têm o mesmo 404
- [x] As sessões de dois navegadores param de valer, e o cookie é removido
- [x] Dois envios simultâneos com senhas diferentes: só uma senha entra, em 20 rodadas
- [x] Abrir o link dez vezes não o usa
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(api): change the password with a link`

#### T13: Enviar e-mail por SMTP

**What**: `EmailSender` e `SmtpEmailSender` com `nodemailer` 11.1.0, e `mailpit.ts`, que inicia um Mailpit para os testes
**Where**: `apps/api/src/notifications/smtp-email-sender.ts`
**Depends on**: T1
**Requirement**: TEAM-13, TEAM-14, TEAM-70

**Done when**:

- [x] O e-mail chega ao Mailpit com remetente, assunto e texto acentuado corretos
- [x] Um servidor que aceita a conexão e não responde é cortado em 8 s
- [x] Uma quebra de linha no assunto não cria cabeçalho
- [x] Um erro do servidor que cita o e-mail não leva esse e-mail ao log
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(api): send e-mail over smtp`

#### T14: Enviar o e-mail de senha

**What**: Tarefa `password_reset.email`, registrada em `worker.module.ts`
**Where**: `apps/api/src/notifications/password-reset-email.task.ts`
**Depends on**: T6, T11, T13
**Requirement**: TEAM-06, TEAM-14, TEAM-15, TEAM-58

**Done when**:

- [x] O link do e-mail abre `GET /password-reset-links/:token` com 204
- [x] Executada duas vezes, envia o mesmo link e deixa o banco igual
- [x] Link usado, vencido ou trocado: conclui sem enviar
- [x] Durante o envio não há transação aberta
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(api): e-mail the password reset link`

#### T34: Liberar a entrada depois da senha nova

**What**: Trocar a senha pelo link zera os erros de senha daquele e-mail, em qualquer IP
**Where**: `apps/api/src/shared/rate-limit/attempt-limiter.ts`
**Depends on**: T8, T12
**Requirement**: TEAM-90

**Done when**:

- [x] Depois de cinco erros, criar a senha pelo link deixa entrar na hora com a senha nova, também de outro IP
- [x] Um link que não vale ou uma senha recusada não zera nada
- [x] Os erros de outros e-mails continuam contados
- [x] Um erro que estava sendo conferido durante a troca não traz de volta os erros antigos
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(api): let the person in after a new password`

### Phase 3 tasks: Equipe e convites (api)

#### T15: Listar a equipe

**What**: `GET /team/members`, com `TeamService`
**Where**: `apps/api/src/tenants/team.controller.ts`
**Depends on**: T9
**Requirement**: TEAM-16, TEAM-25, TEAM-27, TEAM-55

**Done when**:

- [x] Só vínculos ativos da própria loja aparecem, com a pessoa `owner` primeiro
- [x] Com 101 pessoas, a primeira página traz 100, e a segunda, 1
- [x] `pageSize` de 500 vira 100
- [x] `staff` recebe 403 sem dados, e quem não tem sessão, 401
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(api): list the team`

#### T16: Remover uma pessoa

**What**: `DELETE /team/members/:userId`
**Where**: `apps/api/src/tenants/team.service.ts`
**Depends on**: T15
**Requirement**: TEAM-27, TEAM-48, TEAM-50, TEAM-51, TEAM-52, TEAM-53, TEAM-54

**Done when**:

- [x] Com a sessão já aberta, a pessoa removida recebe 403 na requisição seguinte, em leitura e em escrita
- [x] Repetir responde 204 e mantém a primeira data
- [x] Pessoa de outra loja, inexistente e ID malformado têm o mesmo 404
- [x] A conta e os convites feitos continuam no banco
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(api): remove someone from the team`

#### T17: Convidar e listar convites

**What**: `POST` e `GET /team/invitations`, com `InvitationsService`, o repositório e `findEmail`
**Where**: `apps/api/src/tenants/invitations.service.ts`
**Depends on**: T4, T7, T9
**Requirement**: TEAM-01, TEAM-02, TEAM-19, TEAM-21, TEAM-22, TEAM-23, TEAM-25, TEAM-27, TEAM-76, TEAM-77, TEAM-78, TEAM-79, TEAM-87

**Done when**:

- [x] As três situações da TEAM-21 têm a mesma resposta, byte a byte, sem contar e-mail e IDs
- [x] Dois convites simultâneos para o mesmo e-mail criam um, em 20 rodadas
- [x] No instante exato de 7 dias, o convite sai da lista e da contagem, e o mesmo e-mail pode ser convidado
- [x] Nenhuma resposta contém token ou link
- [x] Uma falha ao gravar a tarefa desfaz o convite
- [x] O mesmo e-mail pode ter convites abertos em duas lojas
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(api): invite people to the team`

#### T18: Reenviar e cancelar convites

**What**: `POST /team/invitations/:id/resend` e `DELETE /team/invitations/:id`
**Where**: `apps/api/src/tenants/invitations.controller.ts`
**Depends on**: T17
**Requirement**: TEAM-24, TEAM-27, TEAM-28, TEAM-74, TEAM-75, TEAM-80, TEAM-83, TEAM-85, TEAM-88

**Done when**:

- [x] O reenvio cria outro ID, com 7 dias a partir de agora, e uma tarefa
- [x] Dois reenvios simultâneos criam um convite
- [x] Reenviar um aceito, vencido, cancelado ou trocado responde 409 e não cria tarefa
- [x] Cancelar um trocado responde 409, e um já cancelado, 204
- [x] O ID de um convite de outra loja responde 404, e o convite continua igual
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(api): resend and cancel invitations`

#### T19: Abrir o link do convite

**What**: `GET /invitation-links/:token`, com `InvitationAcceptanceService`
**Where**: `apps/api/src/tenants/invitation-links.controller.ts`
**Depends on**: T17
**Requirement**: TEAM-29, TEAM-32, TEAM-37, TEAM-40, TEAM-68, TEAM-70

**Done when**:

- [x] Os três valores de `status` são conferidos, e a resposta não cita a outra loja
- [x] Convite usado, vencido, cancelado, trocado, alterado e inexistente têm o mesmo 404
- [x] Só o primeiro nome de quem convidou é devolvido
- [x] Abrir o link dez vezes não muda o banco
- [x] O log mostra `/invitation-links/:token`, sem o token
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(api): open an invitation link`

#### T20: Aceitar criando a conta

**What**: `POST /invitation-links/:token/account`
**Where**: `apps/api/src/tenants/invitation-acceptance.service.ts`
**Depends on**: T18, T19
**Requirement**: TEAM-30, TEAM-31, TEAM-33, TEAM-34, TEAM-35, TEAM-36, TEAM-84

**Done when**:

- [x] Cinco aceites simultâneos criam uma conta, um vínculo e uma sessão
- [x] Uma falha em qualquer passo deixa o banco sem conta, vínculo e aceite
- [x] O teste força o aceite e o cancelamento a esperarem um pelo outro nas duas ordens: vale sempre o primeiro
- [x] Um e-mail enviado no corpo é ignorado
- [x] Se a conta surgiu depois de abrir a página, responde 409 e mantém o convite aberto
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(api): accept an invitation with a new account`

#### T21: Aceitar com uma conta existente

**What**: `POST /invitation-links/:token/acceptance`
**Where**: `apps/api/src/tenants/invitation-acceptance.service.ts`
**Depends on**: T8, T20
**Requirement**: TEAM-38, TEAM-39, TEAM-41, TEAM-42, TEAM-43, TEAM-44, TEAM-45, TEAM-46

**Done when**:

- [x] Cinco senhas erradas aqui também bloqueiam `POST /session` para o mesmo e-mail e IP
- [x] Com vínculo em outra loja, responde 409 sem conferir a senha
- [x] A lista vista por quem convidou é igual antes e depois da recusa
- [x] A mesma conta aceitando duas lojas ao mesmo tempo fica com um vínculo, em 20 rodadas; o outro convite continua aberto
- [x] Nome e hash da senha ficam iguais
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(api): accept an invitation with an existing account`

### Phase 4 tasks: Telas (web)

#### T22: Mostrar a equipe

**What**: Página com tabela, contagens e os dois cartões, como em `.specs/features/equipe-e-senha/captures/painel-07a-equipe.png`
**Where**: `apps/web/src/app/painel/equipe/page.tsx`
**Depends on**: None
**Requirement**: TEAM-16, TEAM-17, TEAM-25, TEAM-27, TEAM-55, TEAM-69, TEAM-71, TEAM-72, TEAM-81

**Done when**:

- [x] A tela corresponde a `.specs/features/equipe-e-senha/captures/painel-07a-equipe.png`, com as diferenças da spec
- [x] "1 pessoa", "2 pessoas", "1 convite aberto" e "2 convites abertos" são testados; sem convites, o subtítulo mostra só as pessoas
- [x] Com 101 pessoas na api de teste, a tela mostra 101 linhas
- [x] Para `staff`, a api de teste não recebe consulta à equipe
- [x] Se a api falha, "Tentar de novo" carrega a lista
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(web): show the team`

#### T23: Convidar pela tela

**What**: Formulário aberto por "Convidar pessoa"
**Where**: `apps/web/src/app/painel/equipe/invite-form.tsx`
**Depends on**: T10, T22
**Requirement**: TEAM-18, TEAM-19, TEAM-22, TEAM-26, TEAM-77, TEAM-78

**Done when**:

- [x] Um clique duplo faz uma requisição só
- [x] Depois de um erro, o e-mail digitado continua no campo
- [x] A linha "Convite enviado" e a contagem aparecem sem recarregar a página
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(web): invite people to the team`

#### T24: Remover pela tela

**What**: Botão "Remover" e janela de confirmação
**Where**: `apps/web/src/app/painel/equipe/remove-member.tsx`
**Depends on**: T22
**Requirement**: TEAM-47, TEAM-48, TEAM-49

**Done when**:

- [x] A janela mostra o nome e o aviso de perda imediata
- [x] Esc e "Não remover agora" não fazem requisição e devolvem o foco ao botão
- [x] Depois de remover, a contagem muda e o foco vai para o título
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(web): remove someone from the team`

#### T25: Reenviar e cancelar pela tela

**What**: Botões da linha do convite, a janela de cancelamento e o aviso de reenvio
**Where**: `apps/web/src/app/painel/equipe/invitation-actions.tsx`
**Depends on**: T10, T22
**Requirement**: TEAM-24, TEAM-80, TEAM-82, TEAM-83, TEAM-86

**Done when**:

- [x] O reenvio mostra "Convite reenviado." e a linha continua
- [x] A janela mostra o e-mail e avisa que o link para de funcionar
- [x] Um 409 mostra o aviso e recarrega a lista
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(web): resend and cancel invitations`

#### T26: Aceitar o convite criando a conta, pela tela

**What**: Página do convite, o formulário de `.specs/features/equipe-e-senha/captures/painel-01c-convite.png` e a página de convite que não vale
**Where**: `apps/web/src/app/convite/[token]/page.tsx`
**Depends on**: None
**Requirement**: TEAM-29, TEAM-31, TEAM-32, TEAM-33, TEAM-35

**Done when**:

- [x] A tela corresponde a `.specs/features/equipe-e-senha/captures/painel-01c-convite.png`, com as diferenças da spec
- [x] Um convite que não vale tem status HTTP 404
- [x] Um 404 no envio leva à mesma página
- [x] A página pede `no-referrer`, e o `next dev` não registra o endereço dela
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(web): accept an invitation with a new account`

#### T27: Aceitar o convite com conta, pela tela

**What**: Formulário só com a senha e a explicação de quem já participa de outra loja
**Where**: `apps/web/src/app/convite/[token]/existing-account-form.tsx`
**Depends on**: T26
**Requirement**: TEAM-37, TEAM-38, TEAM-39, TEAM-40

**Done when**:

- [x] Não há campo de nome nem de senha nova
- [x] Uma senha errada mostra o erro e mantém a página
- [x] Com outra loja, não há formulário nem botão de aceitar
- [x] Um 409 no envio troca o formulário pela explicação
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(web): accept an invitation with an existing account`

#### T28: Pedir o link de senha, pela tela

**What**: Página `/recuperar-senha`, como em `.specs/features/equipe-e-senha/captures/painel-01d-recuperar-senha.png`
**Where**: `apps/web/src/app/recuperar-senha/page.tsx`
**Depends on**: None
**Requirement**: TEAM-56, TEAM-57, TEAM-63, TEAM-66, TEAM-67

**Done when**:

- [x] Depois do envio, a tela corresponde a `.specs/features/equipe-e-senha/captures/painel-01d-recuperar-senha.png`
- [x] Ao abrir, não há aviso
- [x] O 429 mostra os minutos de espera
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(web): ask for a password reset link`

#### T29: Criar a senha nova, pela tela

**What**: Página do link, a página de link que não vale e o aviso em `/entrar`
**Where**: `apps/web/src/app/recuperar-senha/[token]/page.tsx`
**Depends on**: T28
**Requirement**: TEAM-61, TEAM-62, TEAM-64

**Done when**:

- [x] Um link que não vale tem status HTTP 404 e leva a `/recuperar-senha`
- [x] Uma senha curta mostra o erro no campo
- [x] `/entrar` mostra a confirmação, e não o aviso de sessão encerrada
- [x] A página pede `no-referrer`
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(web): create a new password`

#### T35: Oferecer "Esqueci a senha" no convite

**What**: Link para `/recuperar-senha` no formulário de quem já tem conta
**Where**: `apps/web/src/app/convite/[token]/existing-account-form.tsx`
**Depends on**: T27, T28
**Requirement**: TEAM-91

**Done when**:

- [x] O link abre `/recuperar-senha`, e o convite continua valendo
- [x] Quem cria a conta agora não vê o link
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(web): offer the password recovery in the invitation`

### Phase 5 tasks: Fechamento

#### T30: Enviar o e-mail de convite

**What**: Tarefa `invitation.email`, registrada em `worker.module.ts`
**Where**: `apps/api/src/notifications/invitation-email.task.ts`
**Depends on**: T14, T21
**Requirement**: TEAM-06, TEAM-14, TEAM-15, TEAM-20, TEAM-24, TEAM-74

**Done when**:

- [x] O e-mail traz quem convidou, a loja, o link e o prazo
- [x] Executada duas vezes, envia o mesmo link e deixa o banco igual
- [x] Convite aceito, cancelado, trocado ou vencido: conclui sem enviar
- [x] O link do e-mail abre `GET /invitation-links/:token` com 200
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(api): e-mail the invitation`

#### T31: Percorrer convite e senha com tudo real

**What**: Teste no navegador com api, worker, web, banco e Mailpit
**Where**: `apps/web/test/team-journey.int.test.ts`
**Depends on**: T12, T16, T23, T24, T25, T27, T29, T30
**Requirement**: TEAM-05, TEAM-06, TEAM-11, TEAM-13, TEAM-31, TEAM-43, TEAM-50, TEAM-64, TEAM-70

**Done when**:

- [x] O teste não usa api falsa
- [x] Convidar, aceitar pelo link do Mailpit, chegar ao painel e ser removido
- [x] Com o Mailpit parado, o convite é aceito pela api, e o e-mail chega quando ele volta
- [x] Com o worker morto no meio do envio, o e-mail chega em dez de dez execuções
- [x] Trocar a senha pelo link encerra as sessões de dois navegadores
- [x] Nenhum log da jornada contém e-mail, nome, senha ou token
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `test(web): cover the team and password journeys`

#### T32: Conferir larguras, teclado e axe

**What**: Teste das cinco telas de 320 a 960 px, com erros e com as janelas abertas
**Where**: `apps/web/test/team-accessibility.int.test.ts`
**Depends on**: T31
**Requirement**: TEAM-69, TEAM-73

**Done when**:

- [x] Sem rolagem horizontal da página, com nome de 80 e e-mail de 254 caracteres
- [x] A tabela rola dentro do próprio espaço, também pelo teclado
- [x] O axe não acusa violação WCAG 2.2 AA em nenhum estado
- [x] Convidar, cancelar, remover e aceitar funcionam só com o teclado, com foco visível
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `test(web): check the team pages for accessibility`

#### T33: Receber o e-mail no ambiente em contêineres

**What**: Pedido de senha pelo endereço da web, com o e-mail lido no Mailpit do ambiente
**Where**: `scripts/test/environment.stack.test.ts`
**Depends on**: T31
**Requirement**: TEAM-13

**Done when**:

- [x] O link do e-mail começa com o endereço da web do ambiente e abre a página
- [x] A verificação `stack` passa

**Tests**: e2e
**Gate**: stack
**Commit**: `test: receive an e-mail through the containers`

---

## Checks

O título de cada teste começa pelo ID do critério.

**C1** - WHEN uma mudança de negócio precisa de um e-mail THEN o sistema SHALL gravar a mudança e a mensagem em `outbox_messages` na mesma transação. (TEAM-01, AC 1)
Proof: run integration | ✓ TEAM-01

**C2** - IF essa transação é desfeita THEN o sistema SHALL deixar o banco sem a mudança e sem a mensagem. (TEAM-02, AC 2)
Proof: run integration | ✓ TEAM-02

**C3** - WHEN chega o instante `available_at` de uma mensagem THEN o worker SHALL executá-la, e nunca antes dele. (TEAM-03, AC 3)
Proof: run integration | ✓ TEAM-03

**C4** - WHILE o `locked_until` de uma mensagem não venceu o sistema SHALL impedir que outro worker a execute. (TEAM-04, AC 4)
Proof: run integration | ✓ TEAM-04

**C5** - IF o worker cai com uma mensagem em mãos THEN o sistema SHALL executá-la de novo depois que o `locked_until` vencer. (TEAM-05, AC 5)
Proof: run integration | ✓ TEAM-05

**C6** - WHEN a mesma mensagem é executada duas vezes THEN o sistema SHALL deixar o banco igual ao de uma execução, e um e-mail repetido SHALL levar o mesmo link. (TEAM-06, AC 6)
Proof: run integration | ✓ TEAM-06

**C7** - IF a execução falha THEN o sistema SHALL tentar de novo, com espera maior a cada tentativa. (TEAM-07, AC 7)
Proof: run integration | ✓ TEAM-07

**C8** - IF a mensagem atinge o limite de tentativas configurado THEN o sistema SHALL preencher `dead_at`, parar de executá-la e gerar um log de erro com o ID dela. (TEAM-08, AC 8)
Proof: run integration | ✓ TEAM-08

**C9** - IF uma mensagem falha THEN o worker SHALL continuar executando as outras. (TEAM-09, AC 9)
Proof: run integration | ✓ TEAM-09

**C10** - The system SHALL guardar na mensagem só IDs, sem e-mail, nome, link, token nem corpo da resposta do serviço de e-mail. (TEAM-10, AC 10)
Proof: run integration | ✓ TEAM-10

**C11** - IF o serviço de e-mail está fora do ar THEN o sistema SHALL concluir a ação da pessoa e enviar o e-mail quando o serviço voltar, dentro do limite de tentativas. (TEAM-11, AC 11)
Proof: run integration | ✓ TEAM-11

**C12** - WHEN o worker executa uma mensagem THEN o sistema SHALL registrar nos logs o mesmo ID de correlação da requisição que a criou. (TEAM-12, AC 12)
Proof: run integration | ✓ TEAM-12

**C13** - WHEN um e-mail é enviado no ambiente local THEN ele SHALL aparecer no Mailpit. (TEAM-13, AC 13)
Proof: run integration | ✓ TEAM-13

**C14** - The system SHALL chamar o serviço de e-mail fora de transação e com tempo limite menor que a duração do `locked_until`. (TEAM-14, AC 14)
Proof: run integration | ✓ TEAM-14

**C15** - IF o convite foi aceito, cancelado, trocado por um reenvio ou venceu, ou o link de senha foi usado, venceu ou foi trocado, antes do envio THEN o worker SHALL concluir a mensagem sem enviar o e-mail. (TEAM-15, AC 15)
Proof: run integration | ✓ TEAM-15

**C16** - WHEN um `owner` abre "Equipe" THEN o sistema SHALL mostrar a tela de `.specs/features/equipe-e-senha/captures/painel-07a-equipe.png` com as pessoas de vínculo ativo e os convites abertos da loja. (TEAM-16, AC 1)
Proof: browser captures/painel-07a-equipe.running.png

**C17** - The system SHALL mostrar no subtítulo o número de pessoas e o de convites abertos, no singular ou no plural, como em "3 pessoas, 1 convite aberto". (TEAM-17, AC 2)
Proof: run integration | ✓ TEAM-17

**C18** - WHEN o `owner` usa "Convidar pessoa" THEN o sistema SHALL pedir só o e-mail e informar que a pessoa entra como `staff`. (TEAM-18, AC 3)
Proof: run integration | ✓ TEAM-18

**C19** - WHEN o `owner` envia um e-mail válido THEN o sistema SHALL criar um convite `staff` que vale 7 dias e mostrar a linha "Convite enviado" com esse e-mail. (TEAM-19, AC 4)
Proof: run integration | ✓ TEAM-19

**C20** - WHEN o convite é criado THEN o sistema SHALL enviar ao e-mail convidado o nome de quem convidou, o nome da loja, o link e o prazo de 7 dias. (TEAM-20, AC 5)
Proof: run integration | ✓ TEAM-20

**C21** - The system SHALL dar a quem convida a mesma resposta, a mesma linha e a mesma contagem se o e-mail não tem conta, tem conta sem loja ativa ou tem vínculo ativo em outra loja. (TEAM-21, AC 6)
Proof: run integration | ✓ TEAM-21

**C22** - IF o e-mail está vazio, malformado ou passa de 254 caracteres THEN o sistema SHALL responder 422 com o erro no campo e não criar convite. (TEAM-22, AC 7)
Proof: run integration | ✓ TEAM-22

**C23** - The system SHALL guardar só o hash do token do convite e nunca devolver o link ou o token a quem convidou. (TEAM-23, AC 8)
Proof: run integration | ✓ TEAM-23

**C24** - WHEN o `owner` usa "Reenviar convite" THEN o sistema SHALL enviar outro e-mail ao mesmo endereço e confirmar o envio na tela. (TEAM-24, AC 9)
Proof: run integration | ✓ TEAM-24

**C25** - The system SHALL devolver no máximo 100 itens por resposta da api na lista da equipe, e a tela SHALL mostrar todos. (TEAM-25, AC 10)
Proof: run integration | ✓ TEAM-25

**C26** - WHILE o convite está sendo enviado o sistema SHALL ignorar novos cliques, de modo que um clique duplo crie um só convite. (TEAM-26, AC 11)
Proof: run integration | ✓ TEAM-26

**C27** - IF um `staff` abre `/painel/equipe` ou chama uma operação da equipe na api THEN o sistema SHALL mostrar o estado sem permissão ou responder 403, sem devolver dados da equipe. (TEAM-27, AC 12)
Proof: run integration | ✓ TEAM-27

**C28** - IF o `owner` pede para reenviar ou cancelar um convite de outra loja THEN o sistema SHALL responder 404, não enviar e-mail e manter o convite igual. (TEAM-28, AC 13)
Proof: run integration | ✓ TEAM-28

**C29** - WHEN uma pessoa sem conta abre o link de um convite válido THEN o sistema SHALL mostrar o formulário de `.specs/features/equipe-e-senha/captures/painel-01c-convite.png`, com o primeiro nome de quem convidou, o nome da loja, o e-mail convidado sem poder editá-lo e o texto "Você entra como funcionária ou funcionário: vê os pedidos e a agenda, avança o preparo e marca produtos como indisponíveis.". (TEAM-29, AC 1)
Proof: browser captures/painel-01c-convite.running.png

**C30** - WHEN a pessoa usa "Aceitar convite" com nome e senha válidos THEN o sistema SHALL, em uma só transação, criar a conta, criar o vínculo `staff` e marcar o convite como aceito. (TEAM-30, AC 2)
Proof: run integration | ✓ TEAM-30

**C31** - WHEN o convite é aceito THEN o sistema SHALL abrir a sessão e levar a pessoa a `/painel/pedidos` da loja que convidou. (TEAM-31, AC 3)
Proof: run integration | ✓ TEAM-31

**C32** - IF o convite já foi usado, passou de 7 dias, foi cancelado, foi trocado por um reenvio, foi alterado ou não existe THEN o sistema SHALL responder 404 com a mesma página em todos os casos, dizendo que o convite não vale mais e que a pessoa pode pedir outro à loja. (TEAM-32, AC 4)
Proof: run integration | ✓ TEAM-32

**C33** - IF o nome está vazio ou passa de 80 caracteres, ou a senha não tem de 10 a 128, THEN o sistema SHALL responder 422 com o erro no campo e manter o convite aberto. (TEAM-33, AC 5)
Proof: run integration | ✓ TEAM-33

**C34** - WHEN o mesmo convite é aceito duas vezes ao mesmo tempo THEN o sistema SHALL criar exatamente uma conta e um vínculo. (TEAM-34, AC 6)
Proof: run integration | ✓ TEAM-34

**C35** - IF o convite deixou de valer entre abrir a página e enviar o formulário THEN o sistema SHALL recusar o aceite e mostrar a página de convite que não vale mais. (TEAM-35, AC 7)
Proof: run integration | ✓ TEAM-35

**C36** - IF o envio traz um e-mail diferente do convidado THEN o sistema SHALL ignorá-lo e usar o e-mail do convite. (TEAM-36, AC 8)
Proof: run integration | ✓ TEAM-36

**C37** - WHEN uma pessoa com conta e sem vínculo ativo abre um convite válido THEN o sistema SHALL mostrar quem convidou, a loja e o e-mail, e pedir a senha que ela já usa, sem pedir nome nem senha nova. (TEAM-37, AC 1)
Proof: run integration | ✓ TEAM-37

**C38** - WHEN ela aceita com a senha correta THEN o sistema SHALL criar o vínculo `staff`, marcar o convite como aceito, abrir a sessão e levá-la a `/painel/pedidos`. (TEAM-38, AC 2)
Proof: run integration | ✓ TEAM-38

**C39** - IF a senha está errada THEN o sistema SHALL responder 401, manter o convite aberto e contar o erro no limite de login de `cadastro-e-login`. (TEAM-39, AC 3)
Proof: run integration | ✓ TEAM-39

**C40** - WHEN uma pessoa com vínculo ativo em outra loja abre o convite THEN o sistema SHALL explicar que esse e-mail já participa de outra loja e que cada conta participa de uma só, sem mostrar o nome da outra loja nem um controle para aceitar. (TEAM-40, AC 4)
Proof: run integration | ✓ TEAM-40

**C41** - IF o aceite dessa pessoa chega direto à api THEN o sistema SHALL responder 409, sem criar vínculo nem marcar o convite como aceito. (TEAM-41, AC 5)
Proof: run integration | ✓ TEAM-41

**C42** - WHILE o convite está recusado por vínculo em outra loja o sistema SHALL mostrar a quem convidou a mesma linha "Convite enviado" e a mesma contagem, sem motivo, aviso ou e-mail sobre a recusa. (TEAM-42, AC 6)
Proof: run integration | ✓ TEAM-42

**C43** - WHEN o vínculo na outra loja é revogado antes de o convite vencer THEN o sistema SHALL permitir aceitar o mesmo convite. (TEAM-43, AC 7)
Proof: run integration | ✓ TEAM-43

**C44** - WHEN a mesma conta aceita ao mesmo tempo convites de duas lojas THEN o sistema SHALL deixar exatamente um vínculo ativo e mostrar o motivo da TEAM-40 no outro convite. (TEAM-44, AC 8)
Proof: run integration | ✓ TEAM-44

**C45** - WHEN uma pessoa removida da loja aceita um convite novo da mesma loja THEN o sistema SHALL reativar o acesso dela como `staff`. (TEAM-45, AC 9)
Proof: run integration | ✓ TEAM-45

**C46** - The system SHALL manter o nome e a senha da conta ao aceitar um convite. (TEAM-46, AC 10)
Proof: run integration | ✓ TEAM-46

**C47** - WHEN o `owner` usa "Remover" THEN o sistema SHALL abrir uma janela de confirmação com o nome da pessoa e o aviso de que ela perde o acesso na hora. (TEAM-47, AC 1)
Proof: run integration | ✓ TEAM-47

**C48** - WHEN o `owner` confirma THEN o sistema SHALL revogar o vínculo, tirar a pessoa da lista e atualizar a contagem. (TEAM-48, AC 2)
Proof: run integration | ✓ TEAM-48

**C49** - WHEN o `owner` desiste ou aperta Esc THEN o sistema SHALL manter o vínculo e devolver o foco ao botão "Remover". (TEAM-49, AC 3)
Proof: run integration | ✓ TEAM-49

**C50** - WHEN a pessoa removida faz a próxima ação com uma sessão que já estava aberta THEN o sistema SHALL responder 403 sem devolver nem alterar dados da loja. (TEAM-50, AC 4)
Proof: run integration | ✓ TEAM-50

**C51** - IF a api recebe a remoção de um `owner` THEN o sistema SHALL responder 409 e manter o vínculo. (TEAM-51, AC 5)
Proof: run integration | ✓ TEAM-51

**C52** - IF o `owner` pede para remover uma pessoa de outra loja THEN o sistema SHALL responder 404 e manter o vínculo dela. (TEAM-52, AC 6)
Proof: run integration | ✓ TEAM-52

**C53** - WHEN a mesma remoção chega duas vezes THEN o sistema SHALL responder com sucesso e manter a data da primeira. (TEAM-53, AC 7)
Proof: run integration | ✓ TEAM-53

**C54** - WHEN uma pessoa é removida THEN o sistema SHALL manter a conta dela e a autoria das mudanças que ela fez. (TEAM-54, AC 8)
Proof: run integration | ✓ TEAM-54

**C55** - The system SHALL mostrar "Você" na linha de quem está vendo a tela, sem o botão "Remover". (TEAM-55, AC 9)
Proof: run integration | ✓ TEAM-55

**C56** - WHEN a pessoa abre `/recuperar-senha` THEN o sistema SHALL mostrar o formulário de `.specs/features/equipe-e-senha/captures/painel-01d-recuperar-senha.png` sem o aviso "Confira seu e-mail". (TEAM-56, AC 1)
Proof: run integration | ✓ TEAM-56

**C57** - WHEN a pessoa usa "Enviar link" com um e-mail válido THEN o sistema SHALL mostrar o aviso "Confira seu e-mail" da mesma captura, com resposta idêntica para e-mail com e sem conta. (TEAM-57, AC 2)
Proof: browser captures/painel-01d-recuperar-senha.running.png

**C58** - WHEN o e-mail tem conta, com ou sem loja ativa, THEN o sistema SHALL enviar um link que vale 1 hora e um único uso. (TEAM-58, AC 3)
Proof: run integration | ✓ TEAM-58

**C59** - IF o e-mail não tem conta THEN o sistema SHALL não enviar e-mail. (TEAM-59, AC 4)
Proof: run integration | ✓ TEAM-59

**C60** - WHEN a mesma conta pede outro link THEN o sistema SHALL invalidar os links anteriores. (TEAM-60, AC 5)
Proof: run integration | ✓ TEAM-60

**C61** - IF o link foi usado, venceu, foi trocado ou alterado THEN o sistema SHALL responder 404 com a mesma página nos quatro casos e um caminho para pedir outro link. (TEAM-61, AC 6)
Proof: run integration | ✓ TEAM-61

**C62** - IF a senha nova não tem de 10 a 128 caracteres THEN o sistema SHALL mostrar o erro no campo e manter o link válido. (TEAM-62, AC 7)
Proof: run integration | ✓ TEAM-62

**C63** - WHILE há 5 pedidos na última hora para a mesma combinação de e-mail e IP, WHEN chega outro o sistema SHALL responder 429 sem enviar e-mail, da mesma forma para e-mail com e sem conta. (TEAM-63, AC 8)
Proof: run integration | ✓ TEAM-63

**C64** - WHEN a pessoa salva a senha nova por um link válido THEN o sistema SHALL trocar a senha, inutilizar o link, encerrar todas as sessões da conta e levar a `/entrar` com a confirmação. (TEAM-64, AC 9)
Proof: run integration | ✓ TEAM-64

**C65** - WHEN o mesmo link é enviado duas vezes ao mesmo tempo com senhas diferentes THEN o sistema SHALL aceitar exatamente uma. (TEAM-65, AC 10)
Proof: run integration | ✓ TEAM-65

**C66** - IF o e-mail está vazio ou malformado THEN o sistema SHALL mostrar o erro no campo e não registrar pedido. (TEAM-66, AC 11)
Proof: run integration | ✓ TEAM-66

**C67** - WHEN a pessoa usa "Voltar para o login" THEN o sistema SHALL abrir `/entrar`. (TEAM-67, AC 12)
Proof: run integration | ✓ TEAM-67

**C68** - WHEN alguém só abre o link do convite ou da senha, como fazem os antivírus de e-mail, THEN o sistema SHALL mantê-lo válido; só o envio do formulário o usa. (TEAM-68, caso de borda)
Proof: run integration | ✓ TEAM-68

**C69** - WHEN a tabela da equipe não cabe na largura da tela THEN ela SHALL rolar dentro do próprio espaço, sem empurrar a página. (TEAM-69, caso de borda)
Proof: run integration | ✓ TEAM-69

**C70** - The system SHALL manter e-mail, nome, senha, token e endereço com token fora dos logs. (TEAM-70, caso de borda)
Proof: run integration | ✓ TEAM-70

**C71** - IF a lista da equipe não carrega THEN o sistema SHALL mostrar um erro com a opção de tentar de novo. (TEAM-71, caso de borda)
Proof: run integration | ✓ TEAM-71

**C72** - WHILE a loja só tem a pessoa `owner` e nenhum convite o sistema SHALL mostrar só a linha dela e "Convidar pessoa". (TEAM-72, caso de borda)
Proof: run integration | ✓ TEAM-72

**C73** - The system SHALL manter as telas desta spec utilizáveis de 320 px a 960 px de largura, só com o teclado e sem violação WCAG 2.2 AA no axe. (TEAM-73, caso de borda)
Proof: run integration | ✓ TEAM-73

**C74** - WHEN o convite é reenviado THEN o sistema SHALL criar um link novo, que vale 7 dias a partir do reenvio. (TEAM-74, AC 14)
Proof: run integration | ✓ TEAM-74

**C75** - WHEN o convite é reenviado THEN o link anterior SHALL passar a mostrar a página da TEAM-32. (TEAM-75, AC 15)
Proof: run integration | ✓ TEAM-75

**C76** - WHEN um convite completa 7 dias sem ser aceito THEN o sistema SHALL tirá-lo da lista e da contagem. (TEAM-76, AC 16)
Proof: run integration | ✓ TEAM-76

**C77** - IF o e-mail já é de uma pessoa ativa na equipe THEN o sistema SHALL responder 409, mostrar no campo "Esta pessoa já está na equipe." e não criar convite. (TEAM-77, AC 17)
Proof: run integration | ✓ TEAM-77

**C78** - IF o e-mail já tem convite aberto na mesma loja THEN o sistema SHALL responder 409, mostrar no campo "Já existe um convite aberto para este e-mail." e não criar outro. (TEAM-78, AC 18)
Proof: run integration | ✓ TEAM-78

**C79** - WHEN dois convites para o mesmo e-mail chegam ao mesmo tempo na mesma loja THEN o sistema SHALL criar exatamente um. (TEAM-79, AC 19)
Proof: run integration | ✓ TEAM-79

**C80** - IF o `owner` reenvia um convite que acabou de ser aceito ou de vencer THEN o sistema SHALL responder 409, não enviar e-mail e atualizar a lista. (TEAM-80, AC 20)
Proof: run integration | ✓ TEAM-80

**C81** - The system SHALL mostrar na lista o papel como "Dona ou dono" ou "Funcionária ou funcionário". (TEAM-81, AC 21)
Proof: run integration | ✓ TEAM-81

**C82** - WHEN o `owner` usa "Cancelar convite" na linha de um convite aberto THEN o sistema SHALL abrir uma janela de confirmação com o e-mail convidado e o aviso de que o link para de funcionar. (TEAM-82, AC 1)
Proof: run integration | ✓ TEAM-82

**C83** - WHEN o `owner` confirma THEN o sistema SHALL cancelar o convite, tirar a linha da lista, atualizar a contagem e passar a mostrar a página da TEAM-32 a quem abrir o link. (TEAM-83, AC 2)
Proof: run integration | ✓ TEAM-83

**C84** - WHEN o cancelamento e o aceite do mesmo convite chegam ao mesmo tempo THEN o sistema SHALL aplicar exatamente um; se o aceite vencer, SHALL responder 409 ao cancelamento e mostrar a pessoa na equipe. (TEAM-84, AC 3)
Proof: run integration | ✓ TEAM-84

**C85** - WHEN o mesmo cancelamento chega duas vezes THEN o sistema SHALL responder com sucesso e manter o convite cancelado. (TEAM-85, AC 4)
Proof: run integration | ✓ TEAM-85

**C86** - WHEN o `owner` desiste ou aperta Esc THEN o sistema SHALL manter o convite aberto e devolver o foco ao botão "Cancelar convite". (TEAM-86, AC 5)
Proof: run integration | ✓ TEAM-86

**C87** - WHEN o `owner` convida de novo um e-mail cujo convite foi cancelado ou venceu THEN o sistema SHALL criar um convite novo. (TEAM-87, AC 6)
Proof: run integration | ✓ TEAM-87

**C88** - The system SHALL dar a mesma resposta ao cancelamento se a pessoa convidada não tem conta, tem conta sem loja ativa ou tem vínculo ativo em outra loja. (TEAM-88, AC 7)
Proof: run integration | ✓ TEAM-88

**C89** - WHILE uma combinação de e-mail e IP está no limite de pedidos o sistema SHALL continuar aceitando pedidos de outras combinações. (TEAM-89, AC 13)
Proof: run integration | ✓ TEAM-89

**C90** - A lista da api SHALL trazer só pessoas de vínculo ativo e convites abertos da própria loja. (TEAM-16)
Proof: run integration | ✓ TEAM-16 lists only active people and open invitations

**C91** - A resposta e o log do pedido de link SHALL ser iguais para e-mail com e sem conta. (TEAM-57)
Proof: run integration | ✓ TEAM-57 answers the same with and without an account

**C92** - A api SHALL devolver só o primeiro nome de quem convidou, a loja e o e-mail convidado. (TEAM-29)
Proof: run integration | ✓ TEAM-29 returns only the first name of who invited

**C93** - O login feito com a senha antiga no mesmo instante da troca SHALL não deixar sessão aberta. (TEAM-64; design, opção 7)
Proof: run integration | ✓ TEAM-64 leaves no session opened with the old password

**C94** - O token do link SHALL mudar com o segredo, a finalidade e o ID. (TEAM-06 e TEAM-23; design, opção 2)
Proof: run unit | ✓ derives a different token for each secret, purpose and id

**C95** - Um worker que recebe SIGTERM SHALL terminar a tarefa em andamento e sair com código 0. (TEAM-05; design, opção 1)
Proof: run integration | ✓ finishes the running task on SIGTERM

**C96** - O e-mail SHALL sair das imagens Docker para o Mailpit do ambiente. (TEAM-13)
Proof: run stack | ✓ TEAM-13 receives the e-mail through the containers

**C97** - WHEN a pessoa salva a senha nova por um link válido THEN o sistema SHALL zerar os erros de senha contados para o e-mail da conta, em qualquer IP, e aceitar a senha nova na hora. (TEAM-90, AC 14)
Proof: run integration | ✓ TEAM-90 lets the person in at once after a new password

**C98** - WHEN a pessoa usa "Esqueci a senha" na página do convite THEN o sistema SHALL abrir `/recuperar-senha`, sem mudar o convite. (TEAM-91, AC 11)
Proof: run integration | ✓ TEAM-91 opens the password recovery from the invitation

---

## Handoff

**Settled mid-build:** "pode liberar na hora sim" (TEAM-90, AD-041); "pode manter 54 e incluir o link" (AD-042 e TEAM-91)
**Dispatched:** fase 1 (T1 a T9) no PR #17; T10 a T30 e T32 a T35 no PR #18; T31, Verifier e telas em `e25cde1`
**Walked:** none

---

## Phase Execution Map

```
Phase 1 → Phase 2, Phase 3, Phase 4
Phase 2, Phase 3, Phase 4 → Phase 5
```

| Phase | Tasks | Agent | Files it may edit | Junto com `configuracao-da-loja`? |
| ----- | ----- | ----- | ----------------- | --------------------------------- |
| 1 | T1 a T10 (10) | sozinho | `apps/api/src/shared/`, `apps/api/src/identity/`, `worker.module.ts`, `run-worker.ts`, `apps/api/package.json`, `apps/api/prisma/`, `apps/api/test/`, `compose.yaml`, `infra/local.env`, `error-messages.ts` | Só depois da fase 1 dela |
| 2 | T11 a T14 (4) | A | `apps/api/src/identity/`, `apps/api/src/notifications/`, `worker.module.ts`, `apps/api/package.json`, `pnpm-lock.yaml`, `apps/api/test/mailpit.ts`, testes `apps/api/test/password-*` e `apps/api/test/email-*` | Sim |
| 3 | T15 a T21 (7) | B, ao mesmo tempo que A | `apps/api/src/tenants/team*`, `invitation*`, `tenants.module.ts`, `index.ts`, testes `apps/api/test/team-*` e `apps/api/test/invitation-*` | Sim |
| 4 | T22 a T29 (8) | C, ao mesmo tempo que A e B | `apps/web/src/app/painel/equipe/`, `convite/`, `recuperar-senha/`, `entrar/`, `next.config.ts`, testes `apps/web/test/` das próprias telas | Sim |
| 5 | T30 a T33 (4) | sozinho | `apps/api/src/notifications/`, `worker.module.ts`, `apps/api/test/invitation-email*`, `apps/web/test/team-*`, `scripts/test/` | Sim |

---

## Task Granularity Check

| Task | Scope | Status |
| ---- | ----- | ------ |
| T1: Configurar links, e-mail e outbox no ambiente | `env.ts` | OK |
| T2: Criar as tabelas da outbox, dos convites e dos links de senha | `migration.sql` | OK |
| T3: Levar o ID de correlação pelo contexto | `correlation-context.ts` | OK |
| T4: Gravar e reservar tarefas | `outbox.repository.ts` | OK |
| T5: Executar, repetir e desistir | `outbox-runner.ts` | OK |
| T6: Ligar a outbox ao worker | `worker.module.ts` | OK |
| T7: Calcular o token dos links | `link-token.ts` | OK |
| T8: Reaproveitar a regra de entrar | `sign-in.service.ts` | OK |
| T9: Buscar contas por e-mail e por ID | `accounts.service.ts` | OK |
| T10: Traduzir os erros novos | `error-messages.ts` | OK |
| T11: Pedir o link de senha | `password-resets.service.ts` | OK |
| T12: Trocar a senha pelo link | `password-reset-links.controller.ts` | OK |
| T13: Enviar e-mail por SMTP | `smtp-email-sender.ts` | OK |
| T14: Enviar o e-mail de senha | `password-reset-email.task.ts` | OK |
| T15: Listar a equipe | `team.controller.ts` | OK |
| T16: Remover uma pessoa | `team.service.ts` | OK |
| T17: Convidar e listar convites | `invitations.service.ts` | OK |
| T18: Reenviar e cancelar convites | `invitations.controller.ts` | OK |
| T19: Abrir o link do convite | `invitation-links.controller.ts` | OK |
| T20: Aceitar criando a conta | `invitation-acceptance.service.ts` | OK |
| T21: Aceitar com uma conta existente | `invitation-acceptance.service.ts` | OK |
| T22: Mostrar a equipe | `page.tsx` | OK |
| T23: Convidar pela tela | `invite-form.tsx` | OK |
| T24: Remover pela tela | `remove-member.tsx` | OK |
| T25: Reenviar e cancelar pela tela | `invitation-actions.tsx` | OK |
| T26: Aceitar o convite criando a conta, pela tela | `page.tsx` | OK |
| T27: Aceitar o convite com conta, pela tela | `existing-account-form.tsx` | OK |
| T28: Pedir o link de senha, pela tela | `page.tsx` | OK |
| T29: Criar a senha nova, pela tela | `page.tsx` | OK |
| T30: Enviar o e-mail de convite | `invitation-email.task.ts` | OK |
| T31: Percorrer convite e senha com tudo real | `team-journey.int.test.ts` | OK |
| T32: Conferir larguras, teclado e axe | `team-accessibility.int.test.ts` | OK |
| T33: Receber o e-mail no ambiente em contêineres | `environment.stack.test.ts` | OK |
| T34: Liberar a entrada depois da senha nova | `attempt-limiter.ts` | OK |
| T35: Oferecer "Esqueci a senha" no convite | `existing-account-form.tsx` | OK |

Além do arquivo de `Where`, cada tarefa edita só os testes dela, os arquivos de apoio citados em **What** e, quando existem, o `index.ts` e o `*.module.ts` do módulo.

---

## Diagram-Definition Cross-Check

| Task | Depends On (task body) | Diagram Shows | Status |
| ---- | ---------------------- | ------------- | ------ |
| T1 | None | Sem seta | OK |
| T2 | None | Sem seta | OK |
| T3 | None | Sem seta | OK |
| T4 | T2, T3 | T2, T3 | OK |
| T5 | T4 | T4 | OK |
| T6 | T1, T5 | T1, T5 | OK |
| T7 | None | Sem seta | OK |
| T8 | None | Sem seta | OK |
| T9 | None | Sem seta | OK |
| T10 | None | Sem seta | OK |
| T11 | T4, T7, T9 | Sem seta (fase anterior: T4, T7, T9) | OK |
| T12 | T8, T11 | T11 (fase anterior: T8) | OK |
| T13 | T1 | Sem seta (fase anterior: T1) | OK |
| T14 | T6, T11, T13 | T11, T13 (fase anterior: T6) | OK |
| T15 | T9 | Sem seta (fase anterior: T9) | OK |
| T16 | T15 | T15 | OK |
| T17 | T4, T7, T9 | Sem seta (fase anterior: T4, T7, T9) | OK |
| T18 | T17 | T17 | OK |
| T19 | T17 | T17 | OK |
| T20 | T18, T19 | T18, T19 | OK |
| T21 | T8, T20 | T20 (fase anterior: T8) | OK |
| T22 | None | Sem seta | OK |
| T23 | T10, T22 | T22 (fase anterior: T10) | OK |
| T24 | T22 | T22 | OK |
| T25 | T10, T22 | T22 (fase anterior: T10) | OK |
| T26 | None | Sem seta | OK |
| T27 | T26 | T26 | OK |
| T28 | None | Sem seta | OK |
| T29 | T28 | T28 | OK |
| T30 | T14, T21 | Sem seta (fase anterior: T14, T21) | OK |
| T31 | T12, T16, T23, T24, T25, T27, T29, T30 | T30 (fase anterior: T12, T16, T23, T24, T25, T27, T29) | OK |
| T32 | T31 | T31 | OK |
| T33 | T31 | T31 | OK |
| T34 | T8, T12 | T12 | OK |
| T35 | T27, T28 | T27, T28 | OK |

---

## Test Co-location Validation

| Task | Code Layer | Matrix Requires | Task Says | Status |
| ---- | ---------- | --------------- | --------- | ------ |
| T1 | Services, repositórios, tarefas e rotas | integration | integration | OK |
| T2 | Migration e permissões | integration | integration | OK |
| T3 | Services, repositórios, tarefas e rotas | integration | integration | OK |
| T4 | Services, repositórios, tarefas e rotas | integration | integration | OK |
| T5 | Services, repositórios, tarefas e rotas | integration | integration | OK |
| T6 | Services, repositórios, tarefas e rotas | integration | integration | OK |
| T7 | Funções puras | unit | unit | OK |
| T8 | Services, repositórios, tarefas e rotas | integration | integration | OK |
| T9 | Services, repositórios, tarefas e rotas | integration | integration | OK |
| T10 | Funções puras | unit | unit | OK |
| T11 | Services, repositórios, tarefas e rotas | integration | integration | OK |
| T12 | Services, repositórios, tarefas e rotas | integration | integration | OK |
| T13 | Services, repositórios, tarefas e rotas | integration | integration | OK |
| T14 | Services, repositórios, tarefas e rotas | integration | integration | OK |
| T15 | Services, repositórios, tarefas e rotas | integration | integration | OK |
| T16 | Services, repositórios, tarefas e rotas | integration | integration | OK |
| T17 | Services, repositórios, tarefas e rotas | integration | integration | OK |
| T18 | Services, repositórios, tarefas e rotas | integration | integration | OK |
| T19 | Services, repositórios, tarefas e rotas | integration | integration | OK |
| T20 | Services, repositórios, tarefas e rotas | integration | integration | OK |
| T21 | Services, repositórios, tarefas e rotas | integration | integration | OK |
| T22 | Páginas da web | integration | integration | OK |
| T23 | Páginas da web | integration | integration | OK |
| T24 | Páginas da web | integration | integration | OK |
| T25 | Páginas da web | integration | integration | OK |
| T26 | Páginas da web | integration | integration | OK |
| T27 | Páginas da web | integration | integration | OK |
| T28 | Páginas da web | integration | integration | OK |
| T29 | Páginas da web | integration | integration | OK |
| T30 | Services, repositórios, tarefas e rotas | integration | integration | OK |
| T31 | Páginas da web | integration | integration | OK |
| T32 | Páginas da web | integration | integration | OK |
| T33 | Ambiente em contêineres | e2e | e2e | OK |
| T34 | Services, repositórios, tarefas e rotas | integration | integration | OK |
| T35 | Páginas da web | integration | integration | OK |
