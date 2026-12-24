# Fundação Design

**Spec**: `.specs/features/fundacao/spec.md`
**Status**: Approved

---

## Architecture Overview

Um comando constrói as imagens e sobe seis serviços no Docker. As migrations rodam em um contêiner próprio, que termina antes de a api iniciar.

```mermaid
graph TD
    CMD["node scripts/up.ts"] --> PRE["Confere Docker e portas"]
    PRE --> BUILD["Baixa e constrói as imagens"]
    BUILD --> PG[("PostgreSQL 18")]
    BUILD --> MAIL["Mailpit"]
    BUILD --> S3["SeaweedFS"]
    PG -->|"saudável"| MIG["migrate<br/>usuário florize_migrator"]
    MIG -->|"terminou com 0"| API["api<br/>usuário florize_app"]
    MIG -->|"terminou com 0"| WK["worker<br/>mesma imagem da api"]
    API -->|"saudável"| WEB["web"]
    WEB --> OK["Mostra os três endereços"]
```

O caminho de uma requisição, com o ID de correlação (um código que liga todos os registros de log da mesma requisição):

```mermaid
sequenceDiagram
    participant N as Navegador
    participant W as web
    participant A as api
    participant B as PostgreSQL
    N->>W: GET /
    W->>W: valida ou gera o X-Correlation-Id
    W->>A: GET /api/v1/health com X-Correlation-Id
    A->>B: SELECT 1, com limite de tempo
    B-->>A: resposta
    A-->>W: 200 ou 503, com o mesmo X-Correlation-Id
    A->>A: registra método, rota, código e duração
    W-->>N: página
```

### Como trabalhar no dia a dia

| Opção | Vantagem | Custo |
|---|---|---|
| **A. Tudo em contêiner pelo comando único, e `pnpm dev` para editar código (escolhida)** | O comando único usa as mesmas imagens do CI e da AWS. Ao editar, a api e a web rodam direto na máquina e recarregam rápido | Dois modos para conhecer |
| B. Contêineres com o código montado e recarga automática | Um modo só | Lento no macOS, e a imagem testada não é a que vai para produção |
| C. Só banco, Mailpit e fotos em contêiner | O mais simples | Não atende ao FUND-01, que pede web, api e worker no comando |

---

## Code Reuse Analysis

O repositório não tem código. São reaproveitados os SQLs de `docs/architecture/DATABASE_DESIGN.md` (consulta de tabelas sem RLS) e os módulos definidos no ADR 0001. Os componentes visuais ficam para a spec `design-system`.

### Integration Points

| System | Integration Method |
| ------ | ------------------ |
| PostgreSQL | `@prisma/adapter-pg`, com o usuário `florize_app` |
| Mailpit e SeaweedFS | Só sobem e ficam saudáveis. O uso começa em `equipe-e-senha` e `produtos` |
| GitHub Actions | `.github/workflows/ci.yml` |

---

## Components

### Estrutura do repositório

```
apps/
  api/                   api e worker (NestJS)
    prisma/              schema.prisma e migrations
    scripts/check-rls.ts
    src/main.ts          entrada da api
    src/worker.ts        entrada do worker
                         as duas tratam os sinais de parada antes de carregar o resto
    src/health/
    src/shared/          config, database, http, logging
    Dockerfile           alvos: runtime (api e worker) e migrate
  web/                   Next.js
infra/postgres/init/     criação dos dois usuários do banco
scripts/up.ts            comando único
scripts/check-*.ts       confere no GitHub a última execução do CI e as regras das branches
compose.yaml
.github/workflows/ci.yml
.github/rulesets/        proteção de develop e main
```

### Comando único

- **Purpose**: subir o ambiente e explicar qualquer falha.
- **Location**: `scripts/up.ts`
- **Interfaces**: `node scripts/up.ts`. Pré-requisitos: Docker com Compose e Node.js 24. Não precisa de `pnpm install`, porque o script só usa o que vem no Node.
- **Etapas**: confere o Docker, confere as portas, baixa e constrói as imagens, sobe os serviços e espera até 5 minutos. O prazo começa depois da construção.
- **Dependencies**: `compose.yaml`

As portas ficam só na própria máquina (`127.0.0.1`) e podem ser trocadas por variável de ambiente:

| Serviço | Porta | Variável |
|---|---|---|
| web | 3000 | `WEB_PORT` |
| api | 3001 | `API_PORT` |
| PostgreSQL | 5440 | `POSTGRES_PORT` |
| Mailpit, tela e envio | 8025 e 1025 | `MAILPIT_UI_PORT`, `MAILPIT_SMTP_PORT` |
| SeaweedFS | 8333 | `S3_PORT` |

### Configuração

- **Purpose**: ler e validar as variáveis de ambiente antes de iniciar.
- **Location**: `apps/api/src/shared/config/env.ts`
- **Interfaces**: `loadEnv(source: NodeJS.ProcessEnv): Env`. Em erro, lança `InvalidEnvError` só com os nomes das variáveis.
- **Dependencies**: Zod

### Banco

- **Purpose**: dar acesso ao PostgreSQL com limites de tempo e em UTC.
- **Location**: `apps/api/src/shared/database/database.service.ts`
- **Interfaces**:
  - `client: PrismaClient`
  - `ping(): Promise<boolean>`
- **Limites**: 2 s para conectar e 2 s para consultar. No pior caso são 4 s, abaixo dos 5 s do FUND-29.
- **Dependencies**: Prisma 7, `@prisma/adapter-pg`

### Verificação de isolamento

- **Purpose**: reprovar tabela com `tenant_id` sem RLS ou sem `FORCE`.
- **Location**: `apps/api/scripts/check-rls.ts`
- **Interfaces**: `findUnprotectedTables(client): Promise<string[]>`. O comando sai com 1 e lista os nomes.
- **Reuses**: a consulta de `DATABASE_DESIGN.md`, ampliada para tabelas particionadas.

### Logs e erros

- **Purpose**: escrever uma linha JSON por registro, sem dados pessoais.
- **Location**: `apps/api/src/shared/logging/` e `apps/api/src/shared/http/`
- **Interfaces**:
  - `resolveCorrelationId(received?: string): string`
  - `createLoggerOptions(processName: 'api' | 'worker')`
  - `UnexpectedErrorFilter`
- **Campos de uma requisição**: `time`, `level`, `name`, `msg`, `correlationId`, `method`, `route`, `statusCode`, `durationMs`. Nenhum outro dado da requisição entra. Dois campos completam a lista: `context`, com o nome da classe, e `err`, com `type`, `code` e `stack`. O logger descarta qualquer outro campo.
- **Dependencies**: `nestjs-pino`

### Saúde

- **Location**: `apps/api/src/health/health.controller.ts`
- **Interfaces**: `GET /api/v1/health` responde 200 `{"status":"ok","database":"up"}` ou 503 `{"status":"unavailable","database":"down"}`.

### Worker

- **Purpose**: manter vivo o processo que receberá as tarefas em `equipe-e-senha`.
- **Location**: `apps/api/src/run-worker.ts`, chamado por `apps/api/src/worker.ts`
- **Comportamento**: tenta conectar a cada 2 segundos, registra que está pronto e cria um arquivo de sinal, lido pelo teste de saúde do contêiner. Não abre porta.

### Web

- **Location**: `apps/web/src/`
- **Interfaces**:
  - `apiFetch(path, init?): Promise<Response>`, que envia o ID de correlação
  - `GET /`, página provisória com o nome do produto e a situação da api
  - `GET /healthz`, que responde 200 sem consultar a api
- **Variável**: `API_URL`, o endereço da api visto pelo servidor da web

---

## Data Models

Nenhuma tabela de negócio. A primeira migration só ajusta permissões: retira de todos o acesso ao schema `public` e devolve ao `florize_app` o direito de uso.

| Usuário | Papel |
|---|---|
| `florize_migrator` | Dono do banco e das tabelas. Usado só pelas migrations |
| `florize_app` | Usado pela api e pelo worker. Sem posse de tabelas, sem superusuário e sem `BYPASSRLS` |

Os usuários nascem fora das migrations, porque têm senha. As permissões ficam nas migrations (FUND-23).

---

## Error Handling Strategy

| Error Scenario | Handling | User Impact |
| -------------- | -------- | ----------- |
| Docker desligado | Para antes de construir | "O Docker precisa estar ligado" |
| Porta ocupada | Para antes de construir | Número da porta e a variável que a troca |
| Migration com erro | Lê o nome no log do contêiner `migrate` | Nome da migration |
| Serviço não fica saudável em 5 minutos | Para de esperar | Nome do serviço e o comando para ver o log |
| Variável ausente ou inválida | Processo termina com código 1 | Nome da variável, sem o valor |
| Banco fora | Saúde responde 503; o worker tenta de novo | A api continua ligada e se recupera sozinha |
| Erro inesperado na api | 500 com `code`, `message` genérica e `correlationId` | O código serve para achar o registro |
| Parada demora demais | Aos 9,7 segundos, encerra com código 0. A folga até os 10 segundos cobre o próprio encerramento | Requisição acima desse tempo é interrompida |

---

## Risks & Concerns

O repositório ainda não tem código, então a coluna de local aponta para o arquivo planejado.

| Concern | Location (file:line) | Impact | Mitigation |
| ------- | -------------------- | ------ | ---------- |
| O NestJS encerra com código 143 na configuração padrão (medido) | `apps/api/src/main.ts` | Reprova o FUND-38 | Usar `useProcessExit`, que saiu com 0 no teste |
| Uma classe que estende o `PrismaClient` não é reconhecida por `instanceof` (medido) | `apps/api/src/shared/database/database.service.ts` | Confunde testes e código | Guardar o cliente dentro do serviço, sem herança |
| A mensagem de um erro do banco pode conter dados pessoais | `apps/api/src/shared/http/` | Quebra o FUND-46 | Registrar tipo, código e pilha do erro, sem a mensagem |
| O PostgreSQL 18.7 reiniciou sozinho uma vez, com 50 conexões simultâneas | `compose.yaml` | Ambiente instável | Não se repetiu em outras 900 conexões: 750 com usuário inexistente e 150 de reserva. Causa desconhecida. O contêiner reinicia sozinho e a api se reconecta; se voltar a acontecer, investigar pelo log |
| O limite de 2 s por consulta vale para todo o serviço de banco | `apps/api/src/shared/database/database.service.ts` | Uma reserva que espera na fila de uma trava pode ser cortada antes da hora | Rever o limite no design de `checkout-e-reserva` e medir com reservas simultâneas |
| O log do PostgreSQL repete valores recusados: um e-mail convertido em data apareceu inteiro | `compose.yaml` | Dado pessoal no log do banco, fora do alcance do FUND-46, que trata da api e do worker | Rever em `publicacao-aws`, antes de guardar o log do banco |
| O motivo da falha do banco não é registrado | `apps/api/src/shared/database/database.service.ts` | Uma senha errada parece banco fora do ar | Aceito por enquanto. Um registro futuro pode ter só o código do erro, sem a mensagem |
| Uma `HttpException` 5xx diferente de 500 envia ao cliente a mensagem escrita no código e não gera registro de erro | `apps/api/src/shared/http/unexpected-error.filter.ts` | Um detalhe interno escrito nessa mensagem chegaria ao cliente | Nenhuma rota faz isso hoje. Usar só mensagens genéricas nesses erros e conferir em toda revisão de código |
| O logger não protege dados escritos no próprio texto da mensagem | `apps/api/src/shared/logging/logger-options.ts` | Um `logger.log` com e-mail no texto quebra o FUND-46 | Mensagens de log são textos fixos, sem valores interpolados. Conferir em toda revisão de código |
| Um sinal de parada recebido antes de o Node executar a primeira linha não é tratado | `apps/api/src/main.ts` e `apps/api/src/worker.ts` | Em contêiner, o sinal é ignorado e o Docker força a parada depois do prazo, com código 137 | Aceito: nenhum código do projeto roda antes disso. Medido em contêiner: cerca de 20 ms, e 152 ms na primeira execução. Dali em diante o sinal é tratado, também durante o carregamento dos módulos: 12 paradas entre 0 e 1 s do início saíram com 0 |
| No `pnpm dev`, a api e a web aceitam conexões de outros aparelhos da mesma rede | `apps/web/package.json` | Expõe dados locais em uma rede pública | Hoje só há a página provisória e a saúde. Restringir a `127.0.0.1` antes de `cadastro-e-login` |
| Testes com limite de tempo falharam uma vez com a máquina sobrecarregada (FUND-38 e FUND-39) | `apps/api/test/api-process.int.test.ts` | Reprovação falsa em um CI lento | Rodar a integração e o ambiente completo em etapas separadas do CI, e acompanhar as primeiras execuções |
| O PostgreSQL 18 mudou a pasta de dados no Docker | `compose.yaml` | Dados perdidos ao recriar o contêiner | Montar o volume em `/var/lib/postgresql`, com teste do FUND-06 |
| A saúde da api depende do banco | `apps/api/src/health/health.controller.ts` | Na AWS, uma queda do banco pode fazer o balanceador trocar contêineres sãos | Decidir no design de `publicacao-aws` qual endereço o balanceador consulta |
| As imagens ocupam alguns GB; a do SeaweedFS tem 1,08 GB | `compose.yaml` | Primeira execução lenta e disco cheio | Informar o espaço necessário no README |
| Uma ação de terceiros no CI pode ser alterada | `.github/workflows/ci.yml` | Código estranho no CI | Fixar cada ação pelo código do commit e dar ao CI só permissão de leitura |

---

## Tech Decisions

| Decision | Choice | Rationale |
| -------- | ------ | --------- |
| Índices parciais | SQL manual na migration | A opção do Prisma ainda é Preview. No teste, o Prisma não tentou remover o índice escrito à mão |
| Módulos e testes | ESM e Vitest | São o padrão dos projetos novos do NestJS 12. A injeção de dependência funcionou sem plugin extra |
| Banco nos testes | Testcontainers, que liga um PostgreSQL descartável | Banco real, sem preparar nada à mão. É gratuito e exige Docker ligado |
| Servidor de fotos local | SeaweedFS 4.59 | Passou no envio pelo navegador com endereço assinado, recusou arquivo de outro tipo e acima do limite |
| Cabeçalho de correlação | `X-Correlation-Id` | Traduz "ID de correlação", o termo que os documentos já usam |
| Rota não encontrada no log | `route: "unmatched"` | O endereço digitado pode conter um token |
| Corpo que não pode ser lido | Recusado por um guard (verificação antes da rota), e não na leitura | O Express não escolhe a rota enquanto há um erro, e o log perderia o padrão dela. A resposta não muda; em um endereço que não existe, passa a ser 404 |
| Imagem base | `node:24.24-bookworm-slim` | As migrations rodaram nela sem instalar nada a mais |
| Build da web | Saída `standalone` do Next.js | Leva só os arquivos necessários; 34 MB no teste |
| Proteção das branches | Regras em arquivo, aplicadas com `gh api` | Ficam versionadas. Aplicar no GitHub exige sua autorização |

O que foi medido saiu de protótipos descartáveis, fora do repositório, em 24/12/2026.

As escolhas que valem para as próximas specs estão na AD-028.
