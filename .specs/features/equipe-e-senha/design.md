# Equipe e senha Design

**Spec**: `.specs/features/equipe-e-senha/spec.md` (aprovada em 24/12/2026)
**Status**: Approved
**Approved**: 2026-12-24 - user: "sim, faz o merge do #9 e aprovo os três designs"

Segue `docs/architecture/ENGINEERING_GUIDE.md` (AD-032), citado aqui como "guia", e reaproveita as peças do design de `cadastro-e-login`, que ainda é um rascunho. Se aquele design mudar, este precisa ser conferido de novo.

"Conferido" quer dizer executado em um protótipo descartável, com Node 24.24, PostgreSQL 18.7, Prisma 7.10.1, NestJS 12, nodemailer 11.1.0, Mailpit 1.35.1 e Chrome. As telas não foram prototipadas.

**Uma dependência nova no produto, `nodemailer`, gratuita (MIT-0). Nos testes, `testcontainers` (MIT), que já vem instalada por outra, passa a ser citada diretamente. Nenhum serviço pago.** O serviço de e-mail de produção não é escolhido aqui.

---

## Architecture Overview

A **outbox** é uma tabela que funciona como fila de tarefas. A api grava a tarefa na mesma transação da mudança, e o worker a executa depois. Se um dos dois cair, a tarefa continua no banco.

```mermaid
sequenceDiagram
  participant A as api
  participant D as PostgreSQL
  participant W as worker
  participant M as Serviço de e-mail
  A->>D: BEGIN; grava o convite e a tarefa; COMMIT
  loop a cada segundo
    W->>D: reserva até 10 tarefas vencidas por 60 s (SKIP LOCKED)
  end
  W->>D: o convite ainda vale?
  Note over W: não vale: conclui sem enviar
  Note over W: refaz o link com o segredo e o ID
  W->>M: envia, fora de transação, em até 8 s
  W->>D: marca como concluída
  Note over W,D: falhou: tenta de novo em 30 s, 1 min, 2 min...
```

| Módulo | O que ganha |
|---|---|
| `shared` | Outbox, link com segredo e contexto do ID de correlação |
| `identity` | Recuperação de senha e o login como serviço reaproveitável |
| `tenants` | Lista da equipe, remoção, convites e aceite |
| `notifications` (novo) | Envio de e-mail e as duas tarefas do worker |

---

## Options and Recommendations

A primeira opção de cada tabela é a recomendada.

### 1. Como o worker executa as tarefas

O ADR 0007 já decidiu a outbox própria e recusou filas prontas. Falta decidir como o worker descobre as tarefas.

| Opção | A favor | Contra |
|---|---|---|
| **A. Consultar a tabela a cada segundo, em lotes de 10 (recomendada)** | O mais simples. Serve igual para tarefa imediata, agendada e repetida | Uma consulta por segundo, mesmo sem tarefa: 0,07 ms com 100 mil tarefas concluídas na tabela (conferido) |
| B. `LISTEN/NOTIFY`, o aviso do próprio PostgreSQL | Reação imediata | Exige uma conexão só para isso, e a consulta periódica continuaria necessária para tarefas agendadas |
| C. pg-boss 12.43.0 ou Graphile Worker 0.18.1 (MIT) | Prontos | Tabelas e regras próprias; já recusados no ADR 0007 |

**Regras da fila**

| Assunto | Regra |
|---|---|
| Reserva | Um comando só marca `locked_until` e soma 1 em `attempts`. `SKIP LOCKED` faz outro worker pular as linhas já reservadas |
| Duração da reserva | 60 s. O envio tem limite de 8 s, e as consultas, de 2 s |
| Tentativas | 10 no máximo. A espera dobra a partir de 30 s; a última acontece cerca de 4h15 depois da primeira |
| Desistir | Preenche `dead_at` e gera log de erro com o ID. Reabrir é um `UPDATE` manual; não há tela |
| Tarefa que derruba o worker | A contagem é feita na reserva, então ela também chega ao limite |
| Worker lento que perdeu a reserva | Só quem tem o mesmo número de tentativa pode reagendar ou desistir |
| Encerramento | Para de reservar e espera o lote atual. Se passar dos 9,7 s que o processo já tem, a reserva vence e outro worker repete |
| Banco fora do ar | Registra no log e consulta de novo no segundo seguinte |
| Tipo de tarefa desconhecido | Conta como falha. Assim, uma versão nova da api não perde tarefas com um worker antigo |

Só o limite de tentativas e a primeira espera são configuráveis (`OUTBOX_MAX_ATTEMPTS`, `OUTBOX_RETRY_BASE_SECONDS`), porque a spec pede e os testes usam. O resto são constantes.

**Repetição.** A entrega é "ao menos uma vez". Se o worker cair entre enviar o e-mail e marcar a tarefa, o e-mail sai de novo, com o mesmo link. O ADR 0007 aceita isso.

Conferido:

- 500 tarefas e 9 laços simultâneos: cada tarefa reservada uma vez.
- Worker morto com `SIGKILL` no meio de um envio: outro terminou depois que a reserva venceu.
- `SIGTERM` no meio de um envio: a tarefa terminou, e o processo saiu com código 0.
- Mailpit desligado, com limite de 3: três tentativas e `dead_at`. Religado antes do limite: o e-mail saiu.
- Banco reiniciado: o worker continuou sozinho.

### 2. Como o e-mail recebe o link, se o banco só tem o hash

O link leva um **token**, um código secreto que vale como senha de uso único. A outbox só pode guardar IDs (TEAM-10), e o banco, só o hash (TEAM-23).

| Opção | A favor | Contra |
|---|---|---|
| **A. O worker recalcula o token: HMAC com `LINK_TOKEN_SECRET` sobre a finalidade e o ID (recomendada)** | Nenhum segredo na outbox, no banco ou no log. Uma repetição leva o mesmo link (TEAM-06). É o ADR 0006 e o contrato da spec (`spec.md:253` em diante) | Quem obtiver o segredo **e** os IDs consegue montar links. Trocar o segredo invalida os links abertos |
| B. Token aleatório, cifrado dentro da tarefa | Cada link é independente | Põe um token na mensagem, contra a TEAM-10, e também precisa de um segredo |
| C. O worker sorteia o token ao enviar e grava o hash | Sem segredo novo | Cada repetição troca o link, contra a TEAM-06; o primeiro e-mail morreria |

HMAC é um hash calculado com uma chave secreta: sem a chave, ninguém chega ao mesmo resultado.

```ts
token = base64url(HMAC-SHA256(LINK_TOKEN_SECRET, 'invitation:' + id))   // 43 caracteres
token_hash = SHA-256(token)                                           // o que o banco guarda
```

- A finalidade impede que um token de convite sirva para trocar senha.
- O ID nasce na api (`randomUUID()`), porque o hash depende dele e os dois são gravados juntos.
- `LINK_TOKEN_SECRET` tem ao menos 32 caracteres, é obrigatório, não tem valor padrão e é igual na api e no worker. Em produção, precisa ser guardado fora da máquina, para sobreviver quando ela for recriada.

**Onde o token poderia vazar**

| Lugar | Proteção |
|---|---|
| Outbox e log do worker | Só IDs. O erro de envio registra tipo, código e pilha, sem mensagem nem endereço (conferido) |
| Log da api | Já registra o padrão da rota, `/invitation-links/:token`, e nunca o endereço (`request-log.ts`) |
| Log do `next dev` | As rotas com token entram em `logging.incomingRequests.ignore` |
| Cabeçalho `Referer` | As páginas com token usam `referrer: 'no-referrer'`. Conferido no Chrome: o `fetch` continua enviando `Origin`, que o login exige |
| Log do proxy reverso | Fica para `publicacao-aws`: não pode registrar o endereço dessas páginas |

### 3. ID de correlação na outbox

A TEAM-12 (`spec.md:89`) exige no log do worker o mesmo ID da requisição. O contrato da mesma spec (`spec.md:253`) e o `DATABASE_DESIGN` (`:236`) não citam essa coluna. O guia (seção 3) já a prevê. **A tabela nasce com `correlation_id` obrigatório**, e os dois documentos precisam da correção.

Falta decidir como o ID chega a quem grava a tarefa:

| Opção | A favor | Contra |
|---|---|---|
| **A. Contexto da requisição, com `AsyncLocalStorage` do Node (recomendada)** | Nenhum service muda. `nestjs-pino` já usa o mesmo mecanismo para o log | O valor não aparece nos parâmetros. Aceitável, porque só serve para log |
| B. Parâmetro em cada service | Explícito | Todo método até a outbox ganha um parâmetro que não é regra de negócio |
| C. Ler do logger | Sem código novo | Depende de detalhe interno do `nestjs-pino` |

Sem requisição, como em um script, um ID novo é criado. O worker roda cada tarefa dentro do mesmo contexto, então uma tarefa criada por outra mantém o ID. Conferido, inclusive depois de `await`.

### 4. Biblioteca de envio

Versões e licenças conferidas no npm em 24/12/2026.

| Opção | A favor | Contra |
|---|---|---|
| **A. `nodemailer` 11.1.0 (MIT-0) (recomendada)** | Sem dependências e com tipos próprios. SMTP, o protocolo padrão de e-mail, funciona no Mailpit e em quase todo serviço real. Cerca de 45 milhões de downloads por semana | A 11.1.0 saiu em 22/12/2026. Se o usuário preferir esperar, a 10.6.11 também não tem falha conhecida |
| B. `emailjs` 6.1.0 (MIT) | Também sem dependências | Cerca de 97 mil downloads por semana |
| C. `@aws-sdk/client-sesv2` 3.1197.0 (Apache-2.0) | Direto no serviço da AWS | Não envia ao Mailpit e escolhe o provedor agora |

O limite total de 8 s usa `signal: AbortSignal.timeout(8_000)`. Conferido contra um servidor mudo e contra um que responde aos poucos: os dois foram cortados no tempo pedido. Também conferido: uma quebra de linha no nome da loja não cria cabeçalho novo no e-mail.

### 5. Formato do e-mail

| Opção | A favor | Contra |
|---|---|---|
| **A. Só texto (recomendada)** | Fácil de ler e de testar. Nenhum risco de HTML vindo do nome da loja | Sem botão nem logo |
| B. Texto e HTML escrito à mão | Aparência melhor | Exige escapar cada valor e conferir em vários leitores de e-mail |
| C. `react-email` ou MJML | Modelos prontos | Dependências novas para dois e-mails |

### 6. Convites

| Opção | A favor | Contra |
|---|---|---|
| **A. Cada link é uma linha; o reenvio marca a antiga como trocada e cria outra (recomendada)** | É o contrato da spec: trocar o link exige registro novo. Um índice único garante um convite aberto por e-mail e loja | A tabela guarda os antigos |
| B. Uma linha por e-mail, com o hash trocado no reenvio | Menos linhas | O link anterior e a tarefa antiga ficariam ligados ao mesmo ID, e o token calculado seria igual |

Um convite está **aberto** se não foi aceito, cancelado nem trocado, e **vale** se também não venceu. No instante exato de 7 dias, já venceu.

**Corridas.** O primeiro comando do aceite, do cancelamento e do reenvio é um `UPDATE` que só vale se o convite ainda estiver aberto. O PostgreSQL faz o segundo esperar o primeiro e depois não encontrar nada.

| Corrida | Resultado | Conferido |
|---|---|---|
| O mesmo convite aceito 5 vezes juntas | 1 aceite, 4 respostas 404 | Sim |
| Aceite contra cancelamento | Exatamente um | 30 rodadas, mas o cancelamento venceu todas; o teste precisa forçar as duas ordens |
| A mesma conta em duas lojas | 1 vínculo; o outro convite continua aberto (`memberships_one_active_idx`) | 30 rodadas |
| Dois convites para o mesmo e-mail | 1 convite, 1 resposta 409 (`invitations_one_open_idx`) | Sim |

### 7. Recuperação de senha

| Opção | A favor | Contra |
|---|---|---|
| **A. Uma linha por conta; pedir de novo troca o ID e o hash; usar apaga (recomendada)** | O banco garante um link por conta. Usado, trocado e alterado são o mesmo caso: não existe | Muda o `DATABASE_DESIGN` (`:209`), que previa a coluna "uso" |
| B. Uma linha por pedido, com data de uso | Guarda o histórico | Duas regras a mais, e um pedido novo precisa invalidar os anteriores |

Trocar a senha, em uma transação: apaga o link (só um dos dois envios simultâneos consegue), grava o hash novo e apaga todas as sessões da conta. O hash da senha é calculado antes, para não segurar a transação.

**Login no mesmo instante da troca.** Alguém com a senha antiga poderia abrir uma sessão logo depois de as sessões serem apagadas. No protótipo isso aconteceu 1 vez em 40. Por isso, ao abrir a sessão, o login confere de novo que a senha não mudou, com `SELECT ... FOR SHARE`, uma trava de leitura na linha da conta. Com ela, nenhuma em 40.

### 8. Encerrar o acesso de quem foi removido

| Opção | A favor | Contra |
|---|---|---|
| **A. Só revogar o vínculo (recomendada)** | O login já confere o vínculo no banco a cada requisição, então a ação seguinte recebe 403, como pede a TEAM-50 (`spec.md:202`). A conta continua servindo para outra loja | A sessão existe, mas não abre dado de loja nenhuma |
| B. Também apagar as sessões | Parece mais forte | A resposta seria 401, e não 403, contra a TEAM-50. Não protege nada a mais |

### 9. Resposta igual com e sem conta

O corpo, o status e o log são iguais. Resta o tempo: 2,6 ms com conta e 1,0 ms sem, no protótipo.

| Opção | A favor | Contra |
|---|---|---|
| **A. Aceitar a diferença (recomendada)** | Sem código. O cadastro já diz se um e-mail tem conta (AUTH-59), e o limite é de 5 pedidos por hora | Uma diferença de milissegundos continua mensurável |
| B. Tempo mínimo de resposta | Esconde a diferença | Mais código, para esconder o que o cadastro já mostra |

---

## Code Reuse Analysis

### Existing Components to Leverage

As peças marcadas com (login) nascem em `cadastro-e-login`.

| Component | Location | How to Use |
|---|---|---|
| `inTransaction`, `getViolatedConstraint` (login) | `apps/api/src/shared/database/` | Todas as gravações. Nenhuma tabela desta spec tem RLS |
| Erros, validação, `@Access`, `@Current`, `OriginGuard` (login) | `apps/api/src/shared/` | Todas as rotas |
| `AttemptLimiter` (login) | `apps/api/src/shared/rate-limit/` | 5 pedidos de senha por hora |
| `AccountsService`, `SessionsService`, cookie (login) | `apps/api/src/identity/` | Aceite e troca de senha |
| `runProcess` | `apps/api/src/shared/process/run-process.ts` | O prazo de encerramento já existe |
| `describeError` | `apps/api/src/shared/logging/describe-error.ts` | Erros sem mensagem no log |
| `requireStore`, cliente da api, `dashboard-shell.tsx`, estado sem permissão, `app/painel/error.tsx` (login) | `apps/web/src/` | Tela da equipe |
| `Table`, `ConfirmDialog`, `Toast`, `Card`, `Field`, `Button`, `Alert`, `Logo` | `apps/web/src/components/` (`design-system`) | Todas as telas |

### O que muda no rascunho de `cadastro-e-login`

O login já nasce com `SignInService` e com a conferência da senha ao abrir a sessão. A migration dele dá a permissão em `users.password_hash`. A T8 daqui só acrescenta `alsoDo`; a T9, as buscas.

| Peça | Mudança | Motivo |
|---|---|---|
| T13, `session.controller.ts` | A regra de entrar vai para `SignInService`, exportado por `identity` | O aceite com conta existente usa a mesma senha e o mesmo limite (TEAM-39) |
| `SignInService` | Abre a sessão só se a senha não mudou | Corrida da opção 7 |
| `AccountsService` | Buscar o ID por e-mail; ler nome e e-mail de vários IDs | Convite e lista da equipe |
| `SessionsService` | `closeAll(tx, userId)` | Já previsto lá |
| `/entrar` | Aceita `?senha=trocada` | TEAM-64 |

### Integration Points

| System | Integration Method |
|---|---|
| `checkout-e-reserva`, `pagamento-asaas`, `pedidos-do-dia` | `OutboxService.add` e um item no mapa de tarefas do worker |
| `acompanhamento` | Finalidade `order` em `createLinkToken`, e `EmailSender` |
| `pagamento-asaas` | `record_id` é `uuid`. A tabela `payment_events` precisa de um ID próprio, com o ID do Asaas como chave única |
| `publicacao-aws` | `SMTP_URL`, `EMAIL_FROM` e `LINK_TOKEN_SECRET`; proxy sem endereço com token no log; alarme sobre `task gave up` |

---

## Components

### Outbox: `apps/api/src/shared/outbox/`

- **Purpose**: gravar tarefas junto com a mudança e executá-las.
- **Interfaces**:

```ts
class OutboxService {
  /** Na mesma transação da mudança. */
  add(tx: Transaction, task: { type: string; recordId: string; tenantId?: string; availableAt?: Date }): Promise<void>;
}
interface TaskHandler { run(task: { recordId: string; tenantId: string | null }): Promise<void> }
class OutboxRunner {           // só no worker
  start(): void;
  beforeApplicationShutdown(): Promise<void>;
}
```

```ts
private async runTask(task: ClaimedTask): Promise<void> {
  if (task.attempts > this.maxAttempts) return this.giveUp(task);
  try {
    await this.findHandler(task.type).run(task);
    await this.outbox.complete(task);
    this.logger.info({ taskId: task.id }, 'task completed');
  } catch (err) {
    this.logger.warn({ err, taskId: task.id }, 'task failed');
    if (task.attempts >= this.maxAttempts) return this.giveUp(task);
    await this.outbox.retryAt(task, this.nextAttempt(task.attempts));
  }
}
```

- Se a própria gravação do resultado falhar, quem chama `runTask` registra o erro no log, e a reserva vencida faz a tarefa repetir.
- `taskId` entra na lista de campos do log, com a mesma regra dos IDs do login: só se for um UUID.
- As tarefas ficam em um mapa em `worker.module.ts`, `{ 'invitation.email': ..., 'password_reset.email': ... }`. Uma descoberta por decorador esconderia a lista.
- **Dependencies**: `shared/database`, `shared/logging`

### Link com segredo: `apps/api/src/shared/links/link-token.ts`

```ts
type LinkPurpose = 'invitation' | 'password_reset';
createLinkToken(secret: string, purpose: LinkPurpose, id: string): string;
hashLinkToken(token: string): Uint8Array;
```

Um token com formato errado simplesmente não é encontrado, e responde o mesmo 404.

### Contexto da correlação: `apps/api/src/shared/logging/correlation-context.ts`

`runWithCorrelationId(logger, id, work)` e `getCorrelationId()`. `request-log.ts` e `OutboxRunner` usam a primeira; `OutboxService`, a segunda.

### Ambiente

| Variável | Quem lê | Valor local |
|---|---|---|
| `LINK_TOKEN_SECRET` | api e worker | Um texto `local-only-...`, como as outras senhas locais |
| `WEB_ORIGIN` (login) | api e, agora, worker | O primeiro da lista vira o começo dos links |
| `SMTP_URL`, `EMAIL_FROM` | worker | `smtp://mailpit:1025` nos contêineres; `smtp://127.0.0.1:1025` no `pnpm dev` |
| `OUTBOX_MAX_ATTEMPTS`, `OUTBOX_RETRY_BASE_SECONDS` | worker | Padrões 10 e 30 |

`loadWorkerEnv` valida as do worker. Assim a api não recebe a senha do serviço de e-mail. `DatabaseModule` passa a exportar `ENV`.

**`pnpm dev` hoje não inicia o worker** (`apps/api/package.json`)**.** O novo script `dev:worker` o inicia; sem ele, nenhum e-mail sairia no desenvolvimento.

### `identity`: `apps/api/src/identity/`

```ts
class SignInService {
  /** Confere senha e limite. `alsoDo` roda na mesma transação que abre a sessão. */
  signIn(input: { email; password; ip }, alsoDo?: (tx: Transaction, userId: string) => Promise<void>): Promise<{ token: string }>;
}
class PasswordResetsService {
  request(email: string): Promise<void>;
  isValid(token: string): Promise<boolean>;
  changePassword(token: string, password: string): Promise<void>;
  findEmail(id: string): Promise<{ name: string; email: string } | null>; // para notifications
}
```

`alsoDo` existe para o hash da senha não sair de `identity`, como manda o `DATABASE_DESIGN` (seção 9).

### `tenants`: `apps/api/src/tenants/`

| Peça | Função |
|---|---|
| `TeamService`, `team.controller.ts` | Listar e remover pessoas |
| `InvitationsService`, `invitations.controller.ts`, `invitation.repository.ts` | Listar, convidar, reenviar e cancelar; `findEmail(id)` para `notifications` |
| `InvitationAcceptanceService`, `invitation-links.controller.ts` | Abrir o link e aceitar |

**Aceitar com conta existente**, na ordem: convite que não vale, 404; vínculo ativo em outra loja, 409; senha errada, 401. O 409 vem antes para não gastar uma tentativa de senha à toa. Depois, `signIn` com `alsoDo`: marca o convite como aceito e ativa o vínculo. Uma pessoa removida volta com `revoked_at = NULL` (TEAM-45).

**Aceitar criando a conta**: marca o convite, cria a conta com o e-mail do convite, cria o vínculo e abre a sessão, em uma transação.

### `notifications`: `apps/api/src/notifications/`

```ts
abstract class EmailSender { abstract send(email: { to: string; subject: string; text: string }): Promise<void> }
```

- `SmtpEmailSender` implementa com nodemailer.
- `password-reset-email.task.ts` e `invitation-email.task.ts`: leem o estado; se `findEmail` devolve `null`, terminam sem enviar (TEAM-15); senão, montam o link e enviam.

**Textos propostos**

> **Marina convidou você para a Casa Jacinta**
> Marina Lopes convidou você para a equipe da loja Casa Jacinta no Florize.
> Para aceitar, abra este link: ...
> O link vale por 7 dias. Se você não esperava este convite, ignore este e-mail.

> **Crie uma senha nova no Florize**
> Recebemos um pedido para trocar a senha da sua conta.
> Para criar uma senha nova, abra este link: ...
> O link vale por 1 hora e só funciona uma vez. Se você não fez o pedido, ignore este e-mail: sua senha continua a mesma.

### Contrato HTTP

As fases da api e da web trabalham ao mesmo tempo contra esta tabela.

| Rota | Acesso | Corpo | Sucesso | Erros próprios |
|---|---|---|---|---|
| `GET /team/members` | `owner` | - | 200, lista | - |
| `DELETE /team/members/{userId}` | `owner` | - | 204 | 404; 409 `CANNOT_REMOVE_OWNER` |
| `GET /team/invitations` | `owner` | - | 200, lista | - |
| `POST /team/invitations` | `owner` | `email` | 201 `{ id, email }` | 422; 409 `ALREADY_IN_TEAM`, `INVITATION_OPEN`, ambos em `fields` |
| `POST /team/invitations/{id}/resend` | `owner` | - | 201 `{ id, email }`, com ID novo | 404; 409 `INVITATION_CHANGED` |
| `DELETE /team/invitations/{id}` | `owner` | - | 204 | 404; 409 `INVITATION_CHANGED` |
| `GET /invitation-links/{token}` | `public` | - | 200, abaixo | 404 |
| `POST /invitation-links/{token}/account` | `public` | `name`, `password` | 204 + cookie | 404; 409 `EMAIL_TAKEN`; 422 |
| `POST /invitation-links/{token}/acceptance` | `public` | `password` | 204 + cookie | 401 `INVALID_CREDENTIALS`; 404; 409 `ALREADY_HAS_STORE`; 422; 429 |
| `POST /password-resets` | `public` | `email` | 204, sempre igual | 422; 429 |
| `GET /password-reset-links/{token}` | `public` | - | 204 | 404 |
| `POST /password-reset-links/{token}` | `public` | `password` | 204, cookie removido | 404; 422 |

```json
{ "items": [{ "userId": "...", "name": "Marina Lopes", "email": "marina@exemplo.com", "role": "owner", "isCurrentUser": true }],
  "page": 1, "pageSize": 100, "totalItems": 3 }
```

```json
{ "status": "new_account", "inviterName": "Marina", "storeName": "Casa Jacinta", "email": "andre@exemplo.com" }
```

- `status` é `new_account`, `existing_account` ou `other_store`.
- As duas listas usam o formato do guia, com 100 por página no máximo. Ordem: entrada na equipe (ou criação do convite) e ID; assim, a pessoa `owner` vem primeiro.
- `INVITATION_CHANGED` cobre reenviar ou cancelar algo já aceito, vencido (só no reenvio) ou trocado. A tela recarrega a lista.
- Cancelar um convite já cancelado ou vencido responde 204. Cancelar um já **trocado** por um reenvio responde 409, porque o convite novo continua aberto; a spec não define esse caso.

### Web: `apps/web/src/`

| Página | Arquivos | Comportamento |
|---|---|---|
| `/painel/equipe` | `app/painel/equipe/`: `page.tsx`, `team-table.tsx`, `invite-form.tsx`, `remove-member.tsx`, `invitation-actions.tsx` | O servidor lê todas as páginas das duas listas. As contagens vêm de `totalItems` |
| `/convite/[token]` | `app/convite/[token]/`: `page.tsx`, `not-found.tsx`, `new-account-form.tsx`, `existing-account-form.tsx` | O `status` escolhe o formulário ou a explicação |
| `/recuperar-senha` | `app/recuperar-senha/` | Depois do envio, o aviso aparece no mesmo lugar |
| `/recuperar-senha/[token]` | `app/recuperar-senha/[token]/`: `page.tsx`, `not-found.tsx`, `new-password-form.tsx` | Um campo, "Senha nova". Endereço proposto; a spec não o define |

- **404 de verdade.** A página consulta a api antes de desenhar e chama `notFound()`. Segundo a documentação do Next.js, o status 404 só sai se nada foi enviado antes. Por isso essas rotas não têm `loading.tsx`.
- **Token no endereço, e não depois de `#`.** O servidor nunca recebe o que vem depois de `#`, e não poderia responder 404 (TEAM-32, TEAM-61).
- **Convidar.** "Convidar pessoa" abre um cartão na própria página, com o e-mail e "A pessoa entra como funcionária ou funcionário.".
- **Depois de agir.** `router.refresh()` lê a lista de novo. Se a linha sumiu, o foco vai para o título da página, porque o botão deixou de existir.
- **Recusa no envio.** Um 404 ao aceitar redesenha a página, que mostra o convite inválido. `EMAIL_TAKEN` também a redesenha, agora com o formulário de quem já tem conta.
- **Senha trocada.** Vai a `/entrar?senha=trocada`: "Senha trocada. Entre com a senha nova.".

---

## Data Models

Uma migration, `20261226000100_outbox_and_team`. O SQL foi aplicado no protótipo com `florize_migrator`, e o Prisma não acusou diferença entre schema e banco. O índice da fila tinha outro nome no protótipo.

| Tabela | Colunas |
|---|---|
| `outbox_messages` | `id`, `tenant_id` (nulo), `type`, `record_id`, `correlation_id`, `created_at`, `available_at`, `attempts` (0), `locked_until`, `processed_at`, `dead_at` |
| `invitations` | `id`, `tenant_id`, `email`, `invited_by`, `token_hash` (único), `created_at`, `expires_at`, `accepted_at`, `cancelled_at`, `replaced_at` |
| `password_reset_tokens` | `id`, `user_id` (único), `token_hash` (único), `created_at`, `expires_at` |

```sql
ALTER TABLE outbox_messages
  ADD CONSTRAINT outbox_messages_type_ck CHECK (type ~ '^[a-z_]+\.[a-z_]+$'),
  ADD CONSTRAINT outbox_messages_correlation_id_ck CHECK (correlation_id ~ '^[A-Za-z0-9-]{1,64}$'),
  ADD CONSTRAINT outbox_messages_one_end_ck CHECK (processed_at IS NULL OR dead_at IS NULL);
CREATE INDEX outbox_messages_ready_idx ON outbox_messages (available_at)
  WHERE processed_at IS NULL AND dead_at IS NULL;

ALTER TABLE invitations
  ADD CONSTRAINT invitations_email_ck CHECK (char_length(email) <= 254 AND email = lower(btrim(email))),
  ADD CONSTRAINT invitations_token_hash_ck CHECK (octet_length(token_hash) = 32),
  ADD CONSTRAINT invitations_expiry_ck CHECK (expires_at > created_at),
  ADD CONSTRAINT invitations_one_end_ck CHECK (num_nonnulls(accepted_at, cancelled_at, replaced_at) <= 1);
CREATE UNIQUE INDEX invitations_one_open_idx ON invitations (tenant_id, email)
  WHERE accepted_at IS NULL AND cancelled_at IS NULL AND replaced_at IS NULL;
ALTER TABLE password_reset_tokens
  ADD CONSTRAINT password_reset_tokens_token_hash_ck CHECK (octet_length(token_hash) = 32);

GRANT SELECT, INSERT ON outbox_messages, invitations TO florize_app;
GRANT UPDATE (attempts, available_at, locked_until, processed_at, dead_at) ON outbox_messages TO florize_app;
GRANT UPDATE (accepted_at, cancelled_at, replaced_at) ON invitations TO florize_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON password_reset_tokens TO florize_app;
GRANT UPDATE (revoked_at) ON memberships TO florize_app;
```

- **Nenhuma das três tem RLS**, como define o `DATABASE_DESIGN`. `invitations` e `outbox_messages` já estão nas exceções do `check-rls`. O isolamento vem do `where tenantId` no repositório e dos testes com duas lojas.
- `record_id` é `uuid`: um e-mail ou token não cabe na coluna. A conferência é do banco, e não só da revisão.
- Um convite vencido continua ocupando o índice de convite aberto. Ao convidar de novo, a api marca o vencido como trocado, na mesma transação (TEAM-87).
- O banco recusa a `florize_app` apagar tarefas e mudar o e-mail de um convite ou o nome de uma conta (conferido, `42501`).

**Reservar um lote** (conferido):

```sql
WITH due AS MATERIALIZED (
  SELECT id FROM outbox_messages
  WHERE processed_at IS NULL AND dead_at IS NULL
    AND available_at <= $now AND (locked_until IS NULL OR locked_until <= $now)
  ORDER BY available_at LIMIT $limit FOR UPDATE SKIP LOCKED)
UPDATE outbox_messages m SET locked_until = $lockedUntil, attempts = m.attempts + 1
FROM due WHERE m.id = due.id
RETURNING m.id, m.tenant_id, m.type, m.record_id, m.correlation_id, m.attempts
```

---

## Foundation Tests That Change

Comportamento já testado que muda. Nenhum critério `FUND` deixa de valer.

| Teste | O que muda | Motivo |
|---|---|---|
| `apps/api/test/worker-process.int.test.ts`, FUND-35 | Deixa de esperar o banco ficar sem conexões; confere que o worker sem tarefas continua rodando | A consulta a cada segundo mantém uma conexão aberta |
| `apps/api/test/worker-process.int.test.ts` e testes que iniciam a api como processo | Recebem as variáveis novas | Variáveis obrigatórias |
| `apps/api/src/shared/config/env.unit.test.ts` | O objeto esperado ganha `LINK_TOKEN_SECRET` | Variável nova |
| `apps/api/test/migrations.int.test.ts:83` | Mais uma migration na lista | Migration nova |
| `scripts/test/local-env.unit.test.ts` | Hoje trata toda variável de `infra/local.env` como endereço | `LINK_TOKEN_SECRET` e `EMAIL_FROM` não são |
| `scripts/test/environment.stack.test.ts`, FUND-10 | As contagens de senhas e de endereços do `compose.yaml` | Valores novos |

---

## Execution Model

| Onda | Fases | Agentes | Arquivos de cada um |
|---|---|---|---|
| 1 | 1 (base) | 1 | `shared/`, migration, `compose.yaml`, login como serviço, textos de erro |
| 2 | 2 (senha e e-mail), 3 (equipe e convites), 4 (web) | 3, ao mesmo tempo | `identity/` e `notifications/`; `tenants/`; `apps/web/` |
| 3 | 5 (fechamento) | 1 | Tarefa do e-mail de convite, testes de ponta a ponta e do ambiente |

**Com `configuracao-da-loja`.** As duas mudam os mesmos cinco pontos:

| Arquivo | Aqui | Lá |
|---|---|---|
| `schema.prisma` | Fase 1 | Fase 1 |
| `migrations.int.test.ts` | Fase 1 | Fase 1 |
| `apps/web/src/lib/error-messages.ts` | Fase 1 | Fase 1 |
| `tenants.module.ts` | Fase 3 | Fase 1 |
| `tenants/index.ts` | Fase 3 | Não citado no design dela |

Ordem proposta: **a fase 1 dela, que tem três tarefas, entra na `develop` antes de a fase 1 daqui começar.** Depois disso, as fases 2, 3 e 4 das duas specs não editam o mesmo arquivo e podem rodar juntas. As duas migrations são independentes.

- Cada agente trabalha em uma cópia separada (`git worktree`).
- Testes com navegador ou banco rodam um por vez, com a mesma trava do login.
- São três pull requests para a `develop`: base; api e web; fechamento.

---

## Error Handling Strategy

| Error Scenario | Handling | User Impact |
|---|---|---|
| Serviço de e-mail fora do ar | A ação termina; a tarefa repete por cerca de 4h15 | Nenhum; o e-mail atrasa |
| Limite de tentativas | `dead_at` e log de erro | O e-mail não chega; a pessoa pede de novo |
| E-mail já na equipe ou com convite aberto | 409 no campo | "Esta pessoa já está na equipe." ou "Já existe um convite aberto para este e-mail." |
| Reenviar ou cancelar algo que mudou | 409 `INVITATION_CHANGED` | "Este convite mudou. A lista foi atualizada." |
| Convite ou link que não vale | 404, sem dizer o motivo | A mesma página em todos os casos |
| Senha errada ao aceitar | 401; conta no limite do login | "Senha incorreta."; o convite continua aberto |
| Vínculo em outra loja | 409; nada é gravado | "Este e-mail já participa de outra loja. Cada conta participa de uma só." |
| Muitos pedidos de senha | 429 | "Tente de novo em N minutos." |
| Lista não carrega | `app/painel/error.tsx` | "Tentar de novo" |
| Convite, remoção ou envio com a api fora do ar | Erro geral do cliente da web | "Tente de novo", com o digitado mantido |

---

## Risks & Concerns

| Concern | Location (file:line) | Impact | Mitigation |
|---|---|---|---|
| Convidar e reenviar não têm limite | `spec.md`, história de convites | Uma loja pode mandar e-mails a qualquer endereço, com nome de pessoa e de loja escolhidos por ela. O serviço real pode bloquear o remetente | No ambiente local não há efeito. **Definir um limite antes de `publicacao-aws`**; é regra nova, então depende do usuário |
| Perder ou trocar `LINK_TOKEN_SECRET` | `env.ts` | Os links abertos param de funcionar. Na v1.0, também os dos pedidos | Guardar fora da máquina; registrar em `publicacao-aws` |
| E-mail repetido | `outbox-runner.ts` | Raro: o worker cai entre enviar e marcar | Aceito no ADR 0007; o link é o mesmo |
| Tarefa executada na última tentativa, com o banco fora na hora de marcar | `outbox-runner.ts` | Alarme falso: aparece como perdida, mas o e-mail saiu | Aceito: exige a falha exatamente na última das 10 tentativas |
| Uma tarefa futura que passe de 60 s | `outbox-runner.ts` | Outro worker a executaria junto | Todo limite de rede somado fica abaixo de 60 s; regra registrada na proposta de AD |
| Sem tela para tarefas mortas | `spec.md:85` | Descobrir depende de ler o log | Aceito; o alarme é de `publicacao-aws` |
| Qualquer pessoa pode pedir um link para o e-mail de outra | `spec.md:227` | O link anterior deixa de valer | O limite é por e-mail e IP; aceito na spec |
| O limite fica na memória da api | `attempt-limiter.ts` | Reiniciar zera a contagem | Aceito no login; há uma api só |
| SMTP sem criptografia | `SMTP_URL` | Em produção, o link passaria aberto na rede | `publicacao-aws` usa `smtps://` ou STARTTLS obrigatório |
| Convite criado no mesmo instante em que a pessoa entra na loja | `invitations.service.ts` | Um convite aberto para quem já é da equipe; ao abrir, a frase fala em "outra loja" | Raro e sem acesso indevido; a loja pode cancelá-lo |
| Autoria das mudanças ainda não existe | `spec.md:206` | TEAM-54 só é provada na conta, no vínculo e nos convites | `pedidos-do-dia` repete a prova com o histórico do pedido |
| Um pedido de mais de 10 MB com o token no endereço | `proxy.ts` | O Next.js grava o endereço no log | Só quem já tem o link consegue; `publicacao-aws` limita o tamanho dos pedidos no proxy reverso |
| `nodemailer` 11.1.0 é muito recente | `apps/api/package.json` | Falha ainda não conhecida | Versão fixa; a 10.6.11 é a alternativa |

---

## Tech Decisions

| Decision | Choice | Rationale |
|---|---|---|
| Nome dos convites encerrados | Três datas, e no máximo uma preenchida | O banco recusa um convite aceito e cancelado |
| Ação de aceitar estando conectado com outra conta | A sessão nova substitui o cookie | A spec não define; o link é da pessoa convidada |
| E-mail malformado na recuperação | 422, sem contar no limite | TEAM-66: não registra pedido |
| Mailpit nos testes | `testcontainers` 12.2.3, direto no `package.json` | É a base do `@testcontainers/postgresql` já usado; a alternativa seria chamar o Docker à mão |
| Coluna `last_error` | Não existe | A TEAM-10 proíbe guardar a resposta do serviço; o log tem o erro |

**Propostas para o `STATE.md`, se o design for aprovado**, nos próximos números livres:

- Outbox: consulta a cada segundo, lote de 10, reserva de 60 s, 10 tentativas a partir de 30 s. O tempo limite total de uma tarefa fica abaixo da reserva. *Alcance: toda tarefa do worker.*
- Links por e-mail: HMAC com `LINK_TOKEN_SECRET`, por finalidade e ID. O segredo é preservado quando o ambiente é recriado. *Alcance: convite, senha e pedido.*
- Envio por SMTP com `nodemailer`, atrás de `EmailSender`, só com texto. *Alcance: todos os e-mails.*

**Correções propostas nos documentos:**

- `spec.md:253`: acrescentar o ID de correlação ao que a tarefa leva.
- `DATABASE_DESIGN.md:236`: `correlation_id`. `:209`: uma linha por conta, apagada ao usar. `:474` e `:476`: os dois índices dão lugar a `invitations_one_open_idx` e à chave única de `user_id`. `:581`: não há `last_error`.
- `SYSTEM_DESIGN.md:266`: os valores iniciais de tentativas e espera.
- Guia, seção 6: `ALREADY_IN_TEAM`, `INVITATION_OPEN`, `INVITATION_CHANGED` e `CANNOT_REMOVE_OWNER` entre os 409; seção 9: `taskId` no log.
