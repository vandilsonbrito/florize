# Cadastro e login Design

**Spec**: `.specs/features/cadastro-e-login/spec.md` (aprovada em 24/12/2026)
**Status**: Approved
**Approved**: 2026-12-24 - user: "sim, faz o merge do #9 e aprovo os três designs"

Segue `docs/architecture/ENGINEERING_GUIDE.md` (AD-032), citado aqui como "guia". Os números de linha do código são da `develop` em `5a3845c`; os da spec, da versão aprovada.

"Conferido" quer dizer executado em um protótipo descartável, com Node 24.24, PostgreSQL 18.7, Prisma 7.10.1, NestJS 12.7.6, Next.js 16.5.3 e Chrome 159.

**Nenhuma dependência nova e nenhum custo.**

---

## Architecture Overview

O navegador fala com um endereço só. O que começa com `/api/` vai para a api; o resto é página da web. Assim o cookie vale para os dois, sem liberar acesso entre domínios.

```mermaid
flowchart LR
  B[Navegador] -->|"produção: proxy reverso (ADR 0010)"| P{Mesmo endereço}
  P -->|"/api/*"| A[api]
  P -->|páginas| W[web]
  W -->|"/me, com o cookie da pessoa"| A
  A -->|florize_app| D[(PostgreSQL)]
  K[worker] -->|florize_app| D
```

No computador não existe o proxy reverso. Ali a própria web repassa `/api/*`, por um arquivo `proxy.ts`.

**Uma requisição do painel**

```mermaid
sequenceDiagram
  participant N as Navegador
  participant O as OriginGuard
  participant G as AccessGuard
  participant C as Controller e service
  participant D as PostgreSQL
  N->>O: PATCH /api/v1/... + cookie + Origin
  O-->>N: 403 INVALID_ORIGIN, se o Origin não for o da web
  O->>G: segue
  G->>D: sessão pelo hash do token (identity)
  G-->>N: 401 UNAUTHENTICATED
  G->>D: vínculo ativo, papel e loja (tenants)
  G-->>N: 403 NO_ACTIVE_STORE ou FORBIDDEN
  G->>C: { user, store }
  C->>D: BEGIN; set_config('app.tenant_id', loja, true); consulta; COMMIT
  D-->>C: só linhas da loja (RLS)
  C-->>N: 200, ou 404 NOT_FOUND sempre igual
```

A ordem Origin, acesso, corpo ilegível, validação e controller foi conferida: guards registrados no módulo rodam antes dos registrados em `createHttpApp`. O papel é decidido antes de o recurso ser procurado (AUTH-49).

---

## Options and Recommendations

A primeira opção de cada tabela é a recomendada.

### 1. Hash da senha

| Opção | A favor | Contra |
|---|---|---|
| **A. `crypto.argon2` do próprio Node (recomendada)** | Sem dependência. Assíncrono: com 8 hashes ao mesmo tempo, a api ficou no máximo 16 ms sem atender outra coisa | Existe desde o Node 24.7. O texto guardado (parâmetros, sal e hash) é montado por nós, em cerca de 40 linhas |
| B. `@node-rs/argon2` 2.2.2 (MIT) | Texto pronto | Binário por plataforma para manter |
| C. `argon2` 0.45.3 (MIT) | A mais conhecida | Script de instalação e binário nativo |

Parâmetros: 19 MiB, 2 passagens, 1 linha de execução, o mínimo da OWASP para Argon2id. Neste computador, 66 ms por hash; 46 MiB e 1 passagem, que a OWASP trata como equivalente, levou 160 ms. O Node executa no máximo 4 por vez, então a memória fica limitada a cerca de 76 MiB.

O texto guardado usa o formato padrão (`$argon2id$v=19$m=19456,t=2,p=1$sal$hash`). Conferido: a biblioteca B lê o hash gerado por A, então trocar depois não invalida senhas. `engines` passa de `24.x` para `>=24.7 <25`.

A senha é normalizada em NFC (a mesma letra acentuada pode ter duas formas em bytes, conforme o teclado) e nunca é cortada (AUTH-54). O tamanho conta caracteres, não bytes.

### 2. Sessão

| Opção | A favor | Contra |
|---|---|---|
| **A. Código próprio, como no ADR 0006 (recomendada)** | Cerca de 150 linhas, com as regras exatas de 7 dias, 30 dias e 1 hora | Código de segurança nosso para testar |
| B. Better Auth 1.7.32 (MIT) | Traz recuperação e convite prontos | Tabelas e rotas próprias; as regras de loja, papel e outbox continuariam nossas |
| C. `express-session` 1.19.0 ou Passport 0.7.0 (MIT) | Conhecidos | Guardam um objeto solto por sessão, e não a tabela do `DATABASE_DESIGN` |

- Token de 32 bytes aleatórios. O banco guarda só o SHA-256. Hash lento não é necessário: o token já é impossível de adivinhar.
- Cookie `__Host-florize_session; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=2592000`. O prefixo `__Host-` faz o navegador recusar um cookie igual vindo de outro subdomínio.
- Vencimento conferido na consulta, com a hora passada pela api: `expires_at > agora` e `last_used_at > agora − 7 dias`. No instante exato de 7 ou 30 dias, a sessão já terminou.
- Último uso: um `UPDATE` com a condição `last_used_at <= agora − 1 hora`. Duas requisições juntas gravam uma vez só.

### 3. CSRF

CSRF é outro site fazer o navegador da pessoa enviar uma ação para o Florize com o cookie dela.

| Opção | A favor | Contra |
|---|---|---|
| **A. `Origin` igual ao endereço da web (recomendada)** | É a regra da AUTH-32 e do ADR 0006 | Precisa saber o próprio endereço, em `WEB_ORIGIN` |
| B. Cabeçalho `Sec-Fetch-Site` | Dispensa configuração | Não cumpre a AUTH-32 |
| C. Token em cada formulário | Funciona sem `Origin` | Mais estado e código em toda tela |

A regra vale para todo método que não seja `GET`, `HEAD` ou `OPTIONS`, por um guard global. Rota nova já nasce protegida.

**Exceção do aviso do Asaas.** O aviso vem de um servidor, sem `Origin`. A rota dele será marcada com `@Access('webhook')`, valor que a spec `pagamento-asaas` acrescenta junto com a conferência do token. Será o único valor que dispensa `Origin` e sessão, visível na própria rota. O valor não é criado agora, porque o guia (seção 9) proíbe opção para o futuro; o `OriginGuard` já nasce lendo a marca da rota.

`WEB_ORIGIN` aceita uma lista separada por vírgula. O padrão é `http://localhost:3000,http://127.0.0.1:3000`, porque o `next dev` em 127.0.0.1 imprime esse segundo endereço. O primeiro da lista é o endereço oficial, usado depois nos links de e-mail. Se a produção esquecer a variável, toda escrita é recusada: a falha é fechada, não aberta.

### 4. Limite de tentativas

| Opção | A favor | Contra |
|---|---|---|
| **A. Contador próprio em memória (recomendada)** | Conta só erros e libera quando o mais antigo completa 15 minutos, como pedem AUTH-17 e AUTH-18 | Cerca de 50 linhas. Reiniciar a api zera a contagem |
| B. `rate-limiter-flexible` 11.9.0 (ISC) | Pronto | Janela fixa: libera tudo de uma vez, e não erro a erro |
| C. `@nestjs/throttler` 6.8.0 (MIT) | Oficial do NestJS | Conta requisições, não erros |

- Chave: e-mail normalizado e IP. Uma tentativa por vez em cada chave, para dez pedidos simultâneos não passarem do limite de 5. Outras chaves não esperam.
- Tentativa recusada não conta, e um login certo não zera a contagem: é a leitura literal da spec.
- A resposta leva `Retry-After` em segundos. A web mostra minutos, arredondados para cima.
- A classe recebe limite e janela, porque `equipe-e-senha` (TEAM-39 e TEAM-63) a usa com outros valores.
- Memória serve porque há uma api só (ADR 0010). Com duas, a contagem precisa ir para o banco.

### 5. Caminho do navegador até a api

| Opção | A favor | Contra |
|---|---|---|
| **A. `proxy.ts` da web repassa `/api/*` (recomendada)** | O endereço da api é lido ao rodar. Conferido no servidor de produção: corpo, `Origin`, cookie e ID de correlação passam sem alteração | Só é usado no computador e nos testes |
| B. `rewrites` no `next.config` | Uma linha | Pelo que sabemos, o valor é fixado no build, e a imagem Docker não saberia o endereço |
| C. Server Actions | Formulário funciona sem JavaScript | O `Origin` e o IP que chegam à api seriam os da web |

Com a api desligada, a opção A responde 500 em texto puro. O cliente da web trata qualquer resposta que não seja JSON do nosso formato como "a api não respondeu" (AUTH-22).

### 6. Loja atual em cada consulta

| Opção | A favor | Contra |
|---|---|---|
| **A. `withTenant(tenantId, (tx) => ...)`, do guia (recomendada)** | Visível no código. Vale igual na api e no worker | O `tx` é passado de função em função |
| B. Contexto invisível (`AsyncLocalStorage` ou `nestjs-cls` 7.1.0) | Menos parâmetros | Um esquecimento só aparece ao rodar |
| C. Extensão do Prisma | Automática | Uma transação por consulta, e pedido e vaga precisam de uma só |

Conferido: a mesma conexão atendeu a loja A e depois a B sem misturar; sem loja, zero linhas; `tenant_id` de outra loja é recusado com o código `42501`; referência cruzada, com `23503`. O custo foi de 0,6 ms por transação, contra 0,2 ms de uma consulta simples.

### 7. Relógio nos testes

| Opção | A favor | Contra |
|---|---|---|
| **A. O Vitest troca só o `Date` (recomendada)** | Nada muda no código. Tempos limite de rede continuam reais | Só vale na api que roda no mesmo processo do teste, que já é o caso de `startHttpApp` |
| B. Classe `Clock` injetada | Explícito | Uma abstração a mais em toda classe que lê a hora |

Regra decorrente: datas que contam prazo vêm sempre da api, nunca de `now()` no banco.

### 8. `pnpm dev` só em 127.0.0.1

| Opção | A favor | Contra |
|---|---|---|
| **A. `LISTEN_ADDRESS`, com padrão `127.0.0.1` (recomendada)** | Seguro sem configurar. O Dockerfile define `0.0.0.0` | Muda um teste da `fundacao` |
| B. Padrão aberto, e `infra/local.env` restringe | Nenhum teste muda | Rodar a api por outro caminho a deixa aberta na rede |

O nome não é `HOST` porque alguns terminais já exportam essa variável. Na web, o script vira `next dev --hostname 127.0.0.1`. Conferido: escuta só ali e a página funciona também por `http://localhost`.

---

## Code Reuse Analysis

### Existing Components to Leverage

| Component | Location | How to Use |
|---|---|---|
| `DatabaseService` | `apps/api/src/shared/database/database.service.ts` | Ganha `withTenant` e `inTransaction` |
| `UnexpectedErrorFilter` | `apps/api/src/shared/http/unexpected-error.filter.ts` | Passa a responder todo erro no formato único |
| `ReadableBodyGuard`, `requestLog` | `apps/api/src/shared/http/` | Sem mudança |
| `createLoggerOptions` | `apps/api/src/shared/logging/logger-options.ts` | Dois campos novos na lista |
| `startPostgres`, `startHttpApp`, `startProcess` | `apps/api/test/` | Base de todos os testes |
| `apiFetch` | `apps/web/src/lib/api-fetch.ts` | Usada pela consulta a `/me`, com o cookie da pessoa |
| `Field`, `Button`, `Alert`, `ScreenState`, `Card`, `Logo`, `DashboardMenu` | `apps/web/src/components/` (spec `design-system`) | Todas as telas |
| `startBrowser`, `startWeb` | `apps/web/test/` (spec `design-system`) | Passam a aceitar o endereço de uma api |

### Integration Points

| System | Integration Method |
|---|---|
| `equipe-e-senha` | `AttemptLimiter`, `SessionsService.open` e `closeAll`, índice de um vínculo ativo, primeiro `WEB_ORIGIN` |
| `configuracao-da-loja` | `@Access('owner')`, estado sem permissão, `StoresService` |
| `vitrine-e-carrinho` | `@Access('storefront')`, que resolve `/stores/:slug/...` |
| Toda spec com tabela de loja | `withTenant` e o apoio de teste de acesso cruzado |
| `publicacao-aws` | Define `WEB_ORIGIN`; o proxy reverso precisa gravar `X-Forwarded-For` |

---

## Components

### Peças de `shared` que nascem aqui

O guia (seção 10) as atribui a esta spec.

#### Banco: `apps/api/src/shared/database/`

```ts
interface Transaction { client: Prisma.TransactionClient }
interface TenantTransaction extends Transaction { tenantId: string }

withTenant<T>(tenantId: string, work: (tx: TenantTransaction) => Promise<T>): Promise<T>;
inTransaction<T>(work: (tx: Transaction) => Promise<T>): Promise<T>; // tabelas sem RLS
getViolatedConstraint(error: unknown): string | undefined; // "users_email_key"
isDatabaseUnavailable(error: unknown): boolean;
```

- `inTransaction` não está no guia. O cadastro precisa dela: grava loja, conta, vínculo e sessão juntos, em quatro tabelas sem RLS, antes de existir uma loja.
- Um repositório de tabela de loja exige `TenantTransaction`. Passar uma transação sem loja não compila.
- Leitura fora de transação passa o próprio `DatabaseService`, que também tem `client`.
- Conferido no Prisma 7.10: em erro de chave, o nome da restrição está em `meta.driverAdapterError.cause.constraint.index`. Em `CHECK`, segundo o guia, só na mensagem.

#### Erros: `apps/api/src/shared/errors/app-errors.ts`

```ts
abstract class AppError extends Error { code: string; fields?: FieldError[]; details?: Record<string, unknown> }
class ValidationError | UnauthenticatedError | ForbiddenError | NotFoundError
    | ConflictError | TooManyAttemptsError | UnavailableError extends AppError {}
```

As classes não citam HTTP. O filtro escolhe o status, com a tabela da seção 6 do guia:

| Situação | Resposta |
|---|---|
| `AppError` | Status da classe, `code`, `message` fixa em inglês, `fields` e `details` se houver |
| `NotFoundError`, rota inexistente e qualquer 404 | Corpo constante `{"code":"NOT_FOUND","message":"Not found"}` |
| 400, 413 e 415 da leitura do corpo | `BAD_REQUEST`, `PAYLOAD_TOO_LARGE`, `UNSUPPORTED_MEDIA_TYPE` |
| Banco fora do ar | 503 `SERVICE_UNAVAILABLE`, com registro de erro no log |
| Qualquer outro 5xx | 500 `INTERNAL_ERROR` com `correlationId` no corpo, e registro no log |

O ID de correlação vai sempre no cabeçalho `X-Correlation-Id`, e no corpo só no 500. Por isso os 404 têm corpo idêntico (AUTH-36 e AUTH-42).

`isDatabaseUnavailable` reconhece `P1001` (não conecta), `P1017` (conexão caiu) e `Query read timeout` (banco travado), os três conferidos. O tempo esgotado ao abrir conexão com o banco congelado não foi reproduzido; o teste da T5 cobre esse caso.

A rota de saúde passa a escrever o 503 dela por conta própria, com o mesmo corpo de hoje. Nenhum teste dela muda.

#### Validação: `apps/api/src/shared/http/validation.ts`

`StandardSchemaValidationPipe` do NestJS 12, registrado em `createHttpApp`, com `@Body({ schema })`. Conferido: devolve todos os campos inválidos de uma vez, remove campo desconhecido e transforma o valor (e-mail em minúsculas).

Cuidado encontrado: com o corpo ausente, a mensagem é uma frase do Zod, e não um código. A função que monta o erro troca qualquer mensagem fora de `UPPER_SNAKE_CASE` por `INVALID`.

#### Acesso: `apps/api/src/shared/http/access.ts` e `origin.guard.ts`

```ts
type AccessLevel = 'public' | 'session' | 'staff' | 'owner' | 'storefront';
@Access(level)             // na classe ou no método; sem a marca, a rota exige sessão e loja
interface CurrentAccess { user?: { id: string; name: string }; store?: { tenantId: string; role?: Role } }
@Current()                 // parâmetro do controller
```

| Nível | Quem passa |
|---|---|
| `public` | Todos |
| `session` | Quem tem sessão, com ou sem loja |
| `staff` (padrão sem marca) | Vínculo ativo, qualquer papel |
| `owner` | Vínculo ativo com papel `owner` |
| `storefront` | Todos, com a loja do `:slug` publicada |

O padrão sem marca é `staff`, como manda o guia: esquecer a marca fecha a rota.

Os guards são registrados no `AppModule`, e não em `createHttpApp`. Assim os testes da `fundacao` que montam o próprio módulo continuam valendo sem mudança.

#### Limite: `apps/api/src/shared/rate-limit/attempt-limiter.ts`

```ts
class AttemptLimiter {
  constructor(options: { limit: number; windowMs: number });
  /** Uma por vez em cada chave. No limite, lança TooManyAttemptsError sem chamar `work`. */
  run<T>(key: string, work: (countAttempt: () => void) => Promise<T>): Promise<T>;
}
```

Chaves sem erro recente são removidas no máximo uma vez por minuto.

#### Log: IDs que entram na lista

| Campo | Entra? | Motivo |
|---|---|---|
| `correlationId` | Já existe | É acrescentado pelo `requestLog`, fora da lista |
| `tenantId`, `userId` | **Sim** | Só se o valor for um UUID; qualquer outro texto é descartado |
| `orderId`, `taskId` e outros | Depois | Cada spec acrescenta o seu, com a mesma regra |
| `sessionId`, IP, e-mail, endereço da loja | Não | Identificam a pessoa ou não ajudam a investigar |

Registros desta spec: `store created` e `access refused: insufficient role`, com os dois IDs; `login refused: invalid credentials` e `login refused: too many attempts`, sem ID (AUTH-57).

O texto é igual com ou sem conta, para o log também não revelar quem tem cadastro.

#### Regras de import: `eslint.boundaries.js`

Um bloco por módulo, gerado da tabela da seção 2 do guia. Conferido com `no-restricted-imports` e `no-restricted-syntax`: recusa módulo fora da tabela, caminho que não termine em `index.js` e `tx.client.*` fora de `*.repository.ts`.

No ESLint, o último bloco que casa com um arquivo substitui a mesma regra dos anteriores, em vez de somar. Por isso cada módulo precisa de um bloco com a lista completa.

### `identity`: `apps/api/src/identity/`

- **Purpose**: contas, senhas e sessões.
- **Interfaces** (`index.ts`):
  - `hashPassword(password): Promise<string>`, chamada antes de abrir a transação, porque o cálculo é lento
  - `AccountsService.create(tx, { name, email, passwordHash }): Promise<{ id: string }>` e `isEmailTaken(email)`
  - `AccountsService.findName(userId): Promise<string>`
  - `SignInService.signIn({ email, password, ip }): Promise<{ token: string }>`, com a senha, o limite e a sessão
  - `SessionsService.open(tx, userId): Promise<{ token: string }>`
  - `SessionsService.resolve(token): Promise<{ user } | null>`, que também atualiza o último uso
  - `SessionsService.close(token)`
  - `readSessionCookie(request)`, `writeSessionCookie(response, token)`, `clearSessionCookie(response)`
- **Rotas**: `POST /api/v1/session` e `DELETE /api/v1/session`
- **Dependencies**: `shared`
- **Reuses**: `DatabaseService`

`closeAll(userId)` fica para `equipe-e-senha`, a primeira a usá-la.

**Senha trocada no meio do login.** Ao abrir a sessão, `SignInService` confere de novo, na mesma transação, que o hash da conta é o mesmo que ele leu, com `SELECT ... FOR SHARE` (uma trava de leitura na linha da conta). Se mudou, responde 401. No protótipo de `equipe-e-senha`, sem isso uma sessão com a senha antiga sobreviveu 1 vez em 40; com isso, nenhuma em 40.

O login com e-mail desconhecido confere a senha contra um hash fixo. Sem isso, a resposta mais rápida revelaria quem tem conta.

### `tenants`: `apps/api/src/tenants/`

- **Purpose**: lojas e vínculos; decide quem acessa o quê.
- **Interfaces** (`index.ts`):
  - `MembershipsService.findActive(userId): Promise<{ tenantId, role } | null>`
  - `StoresService.create(tx, { name, slug, ownerId }): Promise<{ id: string }>`
  - `StoresService.findPublishedBySlug(slug): Promise<{ tenantId } | null>`
  - `AccessGuard`
- **Rotas**: `POST /api/v1/signup`, `POST /api/v1/stores`, `GET /api/v1/me`
- **Dependencies**: `identity` e `shared`, como na tabela do guia

O cadastro fica em `tenants` porque o módulo pode chamar `identity`, e o contrário é proibido.

### Contrato HTTP

As fases da api e da web trabalham ao mesmo tempo contra esta tabela.

| Rota | Acesso | Corpo | Sucesso | Erros próprios |
|---|---|---|---|---|
| `POST /signup` | `public` | `storeName`, `slug`, `name`, `email`, `password` | 201 + cookie | 422; 409 `SLUG_TAKEN`, `EMAIL_TAKEN` |
| `POST /session` | `public` | `email`, `password` | 204 + cookie | 401 `INVALID_CREDENTIALS`; 422; 429 |
| `DELETE /session` | `public` | - | 204, cookie removido | - |
| `POST /stores` | `session` | `storeName`, `slug` | 201 | 422; 409 `SLUG_TAKEN`, `ALREADY_HAS_STORE` |
| `GET /me` | `session` | - | 200 | - |

```json
{ "user": { "name": "Marina Lopes" },
  "store": { "name": "Casa das Flores", "slug": "casa-das-flores", "role": "staff", "ownerName": "Marina Lopes" } }
```

- `store` é `null` sem vínculo ativo. `ownerName` alimenta a frase da AUTH-48.
- Códigos de campo: `REQUIRED`, `TOO_SHORT`, `TOO_LONG`, `INVALID_EMAIL`, `INVALID_SLUG`, `SLUG_TAKEN`, `EMAIL_TAKEN`.
- Com endereço e e-mail em uso ao mesmo tempo, `fields` traz os dois, e `code` é o primeiro.
- `DELETE /session` é pública e responde 204 mesmo sem sessão, para "Sair" funcionar em uma aba antiga.
- O login não devolve a loja. A web vai a `/painel/pedidos`, que já decide entre o painel e `/sem-loja`.

### Web: `apps/web/src/`

| Peça | Local | Função |
|---|---|---|
| Repasse | `proxy.ts` | `/api/*` para `API_URL`, só esse caminho |
| Cliente do navegador | `lib/api-client.ts` | Envia JSON, devolve sucesso ou `{ code, fields, retryAfter }`; 401 em página do painel leva a `/entrar?sessao=encerrada` |
| Textos de erro | `lib/error-messages.ts` | Código para texto em português |
| Acesso no servidor | `lib/access.ts` | `getAccess()` consulta `/me` uma vez por página; `requireStore()` redireciona |
| Menu | `app/painel/dashboard-shell.tsx` e `menu-items.ts` | Itens por papel, nome da loja, pessoa e "Sair" |
| Páginas | `app/entrar`, `app/cadastro`, `app/sem-loja`, `app/painel/*` | |

**O acesso é conferido em cada página, não no `layout`.** A documentação do Next.js avisa que um `layout` não roda de novo ao navegar. Ali, papel ou loja alterados só apareceriam ao recarregar. Por isso o menu é desenhado por um componente que cada página usa.

**Quem vai para onde**

| Abre | Sem sessão | Sessão sem loja | Sessão com loja |
|---|---|---|---|
| `/` | `/entrar` | `/entrar` → `/sem-loja` | `/entrar` → `/painel/pedidos` |
| `/entrar` | Formulário | `/sem-loja` (*) | `/painel/pedidos` |
| `/cadastro` | Formulário completo | Só nome e endereço da loja | `/painel/pedidos` (*) |
| `/sem-loja` | `/entrar` (*) | Explicação, "Cadastrar minha loja" e "Sair" | `/painel/pedidos` (*) |
| `/painel/*` | `/entrar` | `/sem-loja` | Página |

(*) A spec não define; é a proposta.

**Aviso de sessão encerrada (AUTH-33).** `/entrar` mostra o aviso quando o cookie existe mas não vale mais, ou quando a navegação partiu de uma página do painel (cabeçalho `Referer`, conferido no Chrome). Quem nunca entrou vê só o formulário (AUTH-31).

**Formulários.** `method="post"`, para a senha nunca ir para o endereço se o JavaScript não carregar. `autocomplete` com `username`, `current-password` e `new-password`. A validação é só da api; a tela não repete as regras.

---

## Data Models

Uma migration, `20261225000000_identity_and_tenants`. O SQL foi aplicado no protótipo com `florize_migrator`, e o Prisma não acusou diferença entre schema e banco.

| Tabela | Colunas |
|---|---|
| `tenants` | `id`, `name`, `slug`, `timezone` (`America/Sao_Paulo`), `phone` (nulo), `is_pickup_enabled` (`true`), `min_lead_hours` (2), `max_advance_days` (30), `is_published` (`false`), `created_at` |
| `users` | `id`, `name`, `email`, `password_hash`, `created_at` |
| `memberships` | `tenant_id`, `user_id`, `role`, `created_at`, `revoked_at`; chave `(tenant_id, user_id)` |
| `sessions` | `id`, `user_id`, `token_hash`, `created_at`, `last_used_at`, `expires_at` |

```sql
ALTER TABLE tenants
  ADD CONSTRAINT tenants_name_ck CHECK (char_length(name) BETWEEN 1 AND 80),
  ADD CONSTRAINT tenants_slug_ck CHECK (slug ~ '^[a-z0-9-]{3,50}$');
ALTER TABLE users
  ADD CONSTRAINT users_name_ck CHECK (char_length(name) BETWEEN 1 AND 80),
  ADD CONSTRAINT users_email_ck CHECK (char_length(email) <= 254 AND email = lower(btrim(email)));
ALTER TABLE memberships ADD CONSTRAINT memberships_role_ck CHECK (role IN ('owner', 'staff'));
ALTER TABLE sessions ADD CONSTRAINT sessions_token_hash_ck CHECK (octet_length(token_hash) = 32);

CREATE UNIQUE INDEX memberships_one_active_idx ON memberships (user_id) WHERE revoked_at IS NULL;
CREATE INDEX sessions_user_idx ON sessions (user_id);

GRANT SELECT, INSERT ON tenants, users, memberships TO florize_app;
GRANT SELECT, INSERT, DELETE ON sessions TO florize_app;
GRANT UPDATE (last_used_at) ON sessions TO florize_app;
-- `FOR SHARE` exige permissão de UPDATE em ao menos uma coluna.
GRANT UPDATE (password_hash) ON users TO florize_app;
```

- **Nenhuma das quatro tem RLS**, como define o `DATABASE_DESIGN`: são lidas antes de a loja ser conhecida. `memberships` já está nas exceções do `check-rls`; as outras três não têm `tenant_id`.
- O RLS é provado com `test_items` e `test_notes`, criadas só nos testes, com o bloco de política do `DATABASE_DESIGN`.
- `florize_app` recebe só o que esta spec usa. Em `users`, só `password_hash` pode mudar: o login precisa da permissão para travar a linha, e `equipe-e-senha` a usa para trocar a senha. Cada spec seguinte acrescenta a própria permissão.
- As chaves estrangeiras usam `ON DELETE RESTRICT`.
- O endereço de retirada não é criado aqui; nasce em `configuracao-da-loja`.

---

## Foundation Tests That Change

Comportamento já testado que muda. Nenhum critério `FUND` deixa de valer.

| Teste | O que muda | Motivo |
|---|---|---|
| `apps/api/src/shared/config/env.unit.test.ts:19` | O objeto esperado ganha `LISTEN_ADDRESS` e `WEB_ORIGIN` | Variáveis novas |
| `apps/api/test/api-process.int.test.ts:83` | O outro servidor passa a ocupar a porta em `127.0.0.1` | Conferido no macOS: com um em todos os endereços e outro em 127.0.0.1, os dois abrem, e o teste falharia |
| `apps/api/test/api-process.int.test.ts:100` e `fixtures/api-with-test-routes.mjs` | Rotas de teste marcadas como públicas; `POST` com `Origin` | Guards globais no `AppModule` |
| `apps/api/test/request-log.int.test.ts:199` | Confere `code` em vez de `statusCode` no corpo | Formato único |
| `apps/api/test/unexpected-error.int.test.ts:254` | O 404 passa a ter corpo constante, sem a mensagem | AUTH-36 |
| `apps/api/test/migrations.int.test.ts:83` | Mais uma migration na lista | Migration nova |
| `apps/web/src/app/page.unit.test.tsx` | Removido, com a página provisória | AUTH-66 |
| `apps/web/test/api-fetch.int.test.ts:67-115` | Os quatro abrem `/painel/pedidos` com cookie, em vez de `/`; a rota registrada vira `/api/v1/me` | A página que consultava a api deixa de existir |
| `apps/web/test/pages.int.test.ts` (`design-system`) | `/` vira `/entrar`, e o título esperado muda | AUTH-66 |
| `scripts/test/environment.stack.test.ts:67` | Confere o título de `/entrar` | AUTH-66 |

O 503 com banco fora do ar substitui um 500 que nenhum teste cobre.

---

## Execution Model

A regra padrão da skill executa as fases em sequência. Como na `design-system`, a proposta é rodar parte ao mesmo tempo:

| Onda | Fases | Agentes | Arquivos de cada um |
|---|---|---|---|
| 1 | 1 (base) | 1 | `shared/`, migration, `compose.yaml`, ESLint |
| 2 | 2 (contas e sessões), 3 (lojas e isolamento), 4 (web) | 3 | `identity/` e `shared/rate-limit/`; `tenants/`; `apps/web/` e o teste do ambiente |
| 3 | 5 (rotas da api) | 1 | `tenants/`, `app.module.ts` e `apps/api/test/`. Começa quando 2 e 3 terminam, mesmo com a 4 em andamento |
| 4 | 6 (fechamento) | 1 | Testes de ponta a ponta |

- Cada agente trabalha em uma cópia separada (`git worktree`) e não edita `tasks.md` nem `spec.md`; o orquestrador marca as tarefas.
- Testes com navegador ou banco rodam um por vez, com uma trava comum.
- São três pull requests para a `develop`: base; api e web; fechamento.

---

## Error Handling Strategy

| Error Scenario | Handling | User Impact |
|---|---|---|
| Campo inválido | 422 com `fields` | Erro abaixo de cada campo; valores mantidos |
| Endereço ou e-mail em uso, inclusive em corrida | Conferência antes e índice único como garantia; 409 | Erro no campo; nada criado |
| Senha errada ou e-mail sem conta | 401 igual, com tempo parecido | "E-mail ou senha incorretos." |
| Limite atingido | 429 com `Retry-After` | "Tente de novo em N minutos." |
| Banco fora do ar | 503, registro no log | "Não foi possível entrar agora. Tente de novo." |
| Api desligada | Resposta fora do formato | A mesma frase; e-mail mantido |
| Sessão encerrada | 401 | `/entrar` com aviso |
| Vínculo revogado | 403 `NO_ACTIVE_STORE` | `/sem-loja` |
| `Origin` ausente ou errado | 403 `INVALID_ORIGIN` | Erro genérico; só ocorre fora das nossas páginas |
| Painel com a api fora do ar | `app/painel/error.tsx` | Erro com "Tentar de novo" |

---

## Risks & Concerns

| Concern | Location | Impact | Mitigation |
|---|---|---|---|
| Um 5xx diferente de 500 sai sem registro no log | `unexpected-error.filter.ts:38-41` | Falha invisível | T3 registra todo 5xx |
| Banco fora do ar vira 500 | `unexpected-error.filter.ts:20` | Contraria a AUTH-56 | T5 |
| A api escuta em todos os endereços | `run-api.ts:10` | Api de desenvolvimento aberta na rede local | T1 |
| `check-rls` confere só se o RLS está ligado, e não se a política existe ou está certa | `scripts/check-rls.ts:15-24` | Tabela com política errada passaria no CI | O apoio de acesso cruzado (T15) testa o efeito; ampliar o `check-rls` é decisão à parte |
| Cadastro sem limite de tentativas | spec, linha 63 | Um robô cria lojas, gasta CPU com hash e descobre e-mails com conta | O hash só roda após a validação; rever em `publicacao-aws` |
| `X-Forwarded-For` falso | `create-http-app.ts` | Burlaria o limite por IP | Em produção, a api confia em um salto, o do proxy reverso, que precisa gravar o cabeçalho. No computador, a web repassa o valor recebido, e o risco é aceito |
| Quem tem muitos endereços IPv6 troca de IP à vontade | `attempt-limiter.ts` | Mais tentativas por e-mail | Aceito nesta versão; agrupar por bloco `/64` é a evolução |
| Reiniciar a api zera o limite | `attempt-limiter.ts` | Mais 5 tentativas a cada reinício | Aceito |
| Cookie `Secure` em `http://localhost` no Safari | - | O login local pode falhar no Safari | A correção no WebKit é de abril de 2026, sem versão do Safari confirmada; usar Chrome ou Firefox |
| `crypto.argon2` é recente | `engines` em `package.json` | Falha em Node anterior ao 24.7 | T9 restringe `engines`; o CI lê a versão dali |

---

## Tech Decisions

| Decision | Choice | Rationale |
|---|---|---|
| Rota da pessoa atual | `GET /me`, em `tenants` | Reúne pessoa e loja; `identity` não pode conhecer `tenants` |
| Confiança no proxy | 1 salto | Só o proxy reverso fica entre o navegador e a api |
| IDs | `uuidv7()` do PostgreSQL 18 | Sem biblioteca, em ordem de criação |
| `SameSite=Lax` sem token de CSRF | `Origin` obrigatório | ADR 0006 |
| Validação só no servidor | A web traduz códigos | Uma regra em um lugar |

**Propostas para o `STATE.md`, se o design for aprovado:**

- **AD-033**: senha com `crypto.argon2` do Node (19 MiB, 2 passagens) e `engines >=24.7 <25`. *Alcance: login, convite e troca de senha.*
- **AD-034**: a api escuta em `127.0.0.1` por padrão (`LISTEN_ADDRESS`), e `WEB_ORIGIN` lista os endereços aceitos em escrita. *Alcance: ambiente local, Docker e publicação.*
- **AD-035**: guards globais no `AppModule`, com `@Access` por rota e `staff` como padrão. *Alcance: toda rota da api.*

**Complementos propostos ao guia:** `inTransaction` para tabelas sem RLS (seção 3); 413 `PAYLOAD_TOO_LARGE` e 415 `UNSUPPORTED_MEDIA_TYPE` (seção 6); `ALREADY_HAS_STORE` entre os 409; `tenantId` e `userId` como IDs aceitos no log (seção 9).
