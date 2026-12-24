# Fundação verification

**Verdict**: FAIL
**Proofs**: `proofs.md` at 1165387
**Verifier**: independent sub-agent (author != verifier)

Há 11 achados. Sete são do código (o comportamento sai do critério) e quatro são da prova (o código está certo hoje, mas nada avisaria se deixasse de estar). Nenhum mostra dados de uma loja para outra.

## Checks

"yes" quer dizer que o teste falharia se a afirmação fosse falsa. "no" sempre aponta para um achado (F1 a F11).

| Check | Test | Holds |
| --- | --- | --- |
| C1 | `environment.stack.test.ts` `FUND-01 starts the web, the api, the worker, PostgreSQL, Mailpit and the file server` | yes |
| C2 | `environment.stack.test.ts` `FUND-02 starts from a copy with only the versioned files, without creating any` | yes |
| C3 | `environment.stack.test.ts` `FUND-03 shows the addresses of the web, the api and the mailbox, with the ports in use` | yes |
| C4 | `environment.stack.test.ts` `FUND-04 applies every migration to the empty database before the api starts` | yes |
| C5 | `environment.stack.test.ts` `FUND-05 keeps the services running and the data when the command is repeated` | yes |
| C6 | `environment.stack.test.ts` `FUND-06 keeps the database and the files after a stop, even with new containers` | yes |
| C7 | `checks.stack.test.ts` `FUND-07 fails and shows each port in use with the variable that changes it` | yes |
| C8 | `environment.stack.test.ts`, os quatro `FUND-08` (tempo de construção, api, worker, serviço de que o Docker desistiu) | no - provam o nome do serviço e a saída, mas não os 5 minutos (F7) |
| C9 | `environment.stack.test.ts` `FUND-09 fails and names the migration that failed, also when repeated` | yes |
| C10 | `environment.stack.test.ts` `FUND-10 uses only credentials made for this environment and no external service` | yes |
| C11 | `environment.stack.test.ts` `FUND-11 keeps every e-mail in Mailpit and delivers none` | no - prova a não entrega, mas não olha os e-mails depois de uma parada, quando eles somem (F4) |
| C12 | `ci.unit.test.ts`, os três `FUND-12` (eventos, comandos, nenhum job pulado) | yes |
| C13 | `ci.unit.test.ts` `FUND-13 applies every migration to an empty PostgreSQL` | yes |
| C14 | `gh run view` no job `stack`; também `ci.unit.test.ts` `FUND-14 starts the environment from a clean copy and confirms the six services` | no - a prova escolhida não consegue falhar (F8); o teste de unidade segura as etapas |
| C15 | walk no PR 6; conferido com `gh run view 51651936710`: job `check` reprovado na etapa `Check types` | yes |
| C16 | `gh api` das regras de `develop` e `main`; também `ci.unit.test.ts` `FUND-17 requires every job, by its exact name, before a merge` | no - a prova só vê que a regra existe, não quais verificações ela exige (F9) |
| C17 | `roles.int.test.ts` `FUND-18 runs the database tests on a real PostgreSQL, in the pinned version` | yes |
| C18 | `ci.unit.test.ts`, os dois `FUND-19` (sem credencial, ações fixadas por commit) | yes |
| C19 | `database.service.int.test.ts` `FUND-20 connects as the application role, not as the role that runs migrations` | no - o próprio teste escolhe o usuário; o configurado para a api e o worker não é conferido (F2) |
| C20 | `roles.int.test.ts`, os três `FUND-21` (poderes, outro papel, dono) | yes |
| C21 | `migrations.int.test.ts` `FUND-22 refuses to let the application role create, alter or drop a table` | yes |
| C22 | `migrations.int.test.ts` `FUND-23 gives the application role access to a new table by migration alone` | yes |
| C23 | `gh run view` no job `database`; também `ci.unit.test.ts` `FUND-24 looks for tables without isolation after the migrations` | no - a prova escolhida não consegue falhar (F8); o teste de unidade segura a etapa |
| C24 | `check-rls.int.test.ts`, os três `FUND-25` (sem RLS, particionada, exceções) | no - só cria tabelas no schema `public`; fora dele a verificação passa (F10) |
| C25 | `check-rls.int.test.ts`, os dois `FUND-26` (sem `FORCE`, exceções) | no - o mesmo limite de C24 (F10) |
| C26 | `database.service.int.test.ts` `FUND-27 uses UTC even when the database defaults to another time zone` | yes - para o endereço usado hoje; ver F11 |
| C27 | `health.int.test.ts` `FUND-28 answers 200 while the database responds`; `api-process.int.test.ts` `FUND-28 answers on the configured port` | yes |
| C28 | `health.int.test.ts` `FUND-29 answers 503 within 5 seconds`, com o banco parado e congelado | yes |
| C29 | `health.int.test.ts` `FUND-30 answers 200 again when the database is back, without restarting the api` | yes |
| C30 | `health.int.test.ts` `FUND-31 answers a request that has no credentials` | yes |
| C31 | `health.int.test.ts`, os `FUND-32`, que comparam o corpo inteiro com o banco no ar, parado e congelado | yes |
| C32 | `environment.stack.test.ts` `FUND-33 runs the worker from the image of the api, with another entry point` | yes |
| C33 | `worker-process.int.test.ts` `FUND-34 records that it is ready once it is connected to the database` | yes |
| C34 | `worker-process.int.test.ts` `FUND-35 keeps running without tasks after its idle database connection is closed` | yes |
| C35 | `worker-process.int.test.ts` `FUND-36 records the failure and tries every 2 seconds until the database is there` | yes |
| C36 | `environment.stack.test.ts` `FUND-37 leaves the worker without a published port and without a listening one` | yes |
| C37 | `api-process.int.test.ts` e `worker-process.int.test.ts`, todos os `FUND-38` | no - sempre esperam o processo ficar pronto; um sinal no começo da partida não sai com 0 (F3) |
| C38 | `api-process.int.test.ts` `FUND-39 first answers the request in progress, which can still use the database` | no - só testa 3 segundos; entre 9 e 10 a requisição é cortada (F1) |
| C39 | `logger-options.unit.test.ts`, os três `FUND-40` | yes |
| C40 | `request-log.int.test.ts` `FUND-41 puts the id of the request in every record, across waits and concurrent requests` | yes |
| C41 | `request-log.int.test.ts`, os três `FUND-42` (recebido, novo, corpo ilegível) | yes |
| C42 | `api-fetch.int.test.ts`, os dois `FUND-43` | yes |
| C43 | `request-log.int.test.ts`, os `FUND-44` (64 caracteres e seis valores recusados) | yes |
| C44 | `request-log.int.test.ts`, os dois `FUND-45` | no - só requisições que chegam à rota; com corpo ilegível o padrão da rota se perde (F5) |
| C45 | `unexpected-error.int.test.ts`, `api-process.int.test.ts`, `describe-error.unit.test.ts` e `logger-options.unit.test.ts`, todos os `FUND-46` | yes |
| C46 | `request-log.int.test.ts`, os `FUND-47` | yes |
| C47 | `unexpected-error.int.test.ts`, os `FUND-48` | yes |
| C48 | `unexpected-error.int.test.ts` `FUND-49 records the error with the id of the response` | yes |
| C49 | `checks.stack.test.ts`, os dois `FUND-130` (desligado, não instalado) | yes |
| C50 | `env.unit.test.ts`, os `FUND-131`; a saída do processo está nos `FUND-131` de `api-process.int.test.ts` e `worker-process.int.test.ts` | no - nenhum caso tem um endereço de banco sem servidor, que é aceito (F6) |
| C51 | `migrations.int.test.ts` `FUND-132 applies each migration once when two commands run at the same time` | yes |
| C52 | `gh api` das regras de `develop` e `main`, tipo `pull_request` | yes - conferido também que ninguém pode contornar a regra; ver F9 |

## Findings

| Finding | Evidence | Fix | Closed |
| --- | --- | --- | --- |
| F1 (média, código). A api corta uma requisição que terminaria dentro dos 10 segundos. | `apps/api/src/shared/process/run-process.ts:8` encerra aos 9 s. Executado: com 8.500 ms a requisição recebeu 200; com 9.400 ms a conexão foi cortada e o processo saiu 0 em 9.013 ms. O teste (`api-process.int.test.ts:142`) só usa 3.000 ms. | Aproximar o limite de 10 s (por exemplo, 9.800 ms) e testar uma requisição de cerca de 9.400 ms. Se a folga de 1 s for desejada, levar a decisão ao usuário. | `8f6e1cc` - C38: `FUND-39 answers a request that ends 9.3 seconds after the signal` |
| F2 (média, prova). Nada percebe se a api e o worker passarem a usar o usuário das migrations. | Troquei `florize_app` por `florize_migrator` em `compose.yaml:13`: passaram 19 de 19 testes do ambiente e 50 de 50 de unidade. O teste de FUND-20 monta o próprio endereço (`database.service.int.test.ts:28`), e o de FUND-10 só exige o prefixo `local-only-`. No HEAD o usuário está certo. | No teste do ambiente, conferir que o `DATABASE_URL` da api e do worker usa `florize_app` e difere do usuário do `migrate`; fazer o mesmo com `infra/local.env`. | `0fadd08` - C19: `FUND-20` no ambiente completo (api, worker e migrate) e na unidade (`infra/local.env`) |
| F3 (média, código). Um sinal de parada no começo da partida não encerra com código 0. | O sinal só é tratado em `run-process.ts:28`, depois de carregar todos os módulos. Executado em contêiner: `docker stop` até 0,2 s depois do início fez a api e o worker saírem com 137 em 15 a 16 s; a partir de 0,4 s, saíram com 0. Fora do contêiner, o processo morre pelo sinal até cerca de 300 ms. | Tratar os sinais antes de carregar o resto, com um arquivo de entrada pequeno que depois faz `import()`, e testar o sinal logo após iniciar. | `45836f4` - C37: `FUND-38 ends with code 0 while it still loads its modules`, na api e no worker |
| F4 (média, código). O Mailpit perde todos os e-mails quando o ambiente é parado. | `compose.yaml:113` não define volume nem `MP_DATABASE`. Executado: 730 e-mails guardados; depois de `docker compose stop` e `node scripts/up.ts`, 0. O comando (`scripts/up.ts:254`) e o README dizem que parar não perde os dados. | Guardar o banco do Mailpit em um volume e conferir os e-mails depois da parada. Se a perda for aceitável, confirmar com o usuário e corrigir as duas frases. | `2ff0e16` - C11: `FUND-06 keeps the database, the files and the e-mails after a stop` |
| F5 (baixa, código). O log perde o padrão da rota quando o corpo não pode ser lido. | Executado: `POST` com corpo `{` em uma rota que existe registrou `route: unmatched` e status 400, igual a um endereço que não existe. A causa é `request-log.ts:43`: a rota ainda não foi escolhida. O teste do corpo ilegível (`request-log.int.test.ts:120`) não confere `route`. | Ler o corpo depois de escolher a rota, ou registrar um valor próprio para esse caso, e conferir `route` no teste. | `b3b40db` - C44: `FUND-45 records the pattern of the route when the body` (quatro casos) |
| F6 (baixa, código). Um `DATABASE_URL` sem servidor nem banco é aceito na partida. | Executado: `postgresql://` e `postgresql:florize` passaram por `loadEnv` (`env.ts:4`). A falha só apareceria depois, como banco fora do ar, sem o nome da variável. | Exigir servidor e nome do banco no endereço e incluir os dois casos em `env.unit.test.ts`. | `1c47600` - C50: `FUND-131`, casos sem servidor e sem banco |
| F7 (baixa, prova). O limite de 5 minutos não tem teste. | Troquei `5 * 60` por `50 * 60` em `scripts/up.ts:16`: passaram 19 de 19 testes do ambiente. Todos os testes de limite usam `UP_TIMEOUT_SECONDS`. | Conferir o valor padrão em um teste de unidade, sem esperar os 5 minutos. | `f3b9c71` - C8: `FUND-08 waits 5 minutes when UP_TIMEOUT_SECONDS` (quatro casos) |
| F8 (baixa, prova). As provas de C14 e C23 não conseguem falhar por um defeito. | Elas escolhem a última execução com `--status success` e perguntam se um job dela teve sucesso. Se a execução mais recente falhar, uma antiga é usada. | Usar como prova os testes de unidade FUND-14 e FUND-24, ou consultar a última execução sem filtrar por sucesso e conferir o commit. | `f1ee872` - C14 e C23: `node scripts/check-ci-run.ts`, com `stack` e `database` |
| F9 (baixa, prova). A prova de C16 não vê quais verificações o GitHub exige, e a de C52 não vê quem pode contornar a regra. | A prova procura só o tipo da regra; com apenas `check` exigido, continuaria verde. O teste FUND-17 lê o arquivo do repositório, não o GitHub. Conferi hoje: os cinco jobs são exigidos nas duas branches, `bypass_actors` está vazio e `current_user_can_bypass` é `never`. | Comparar na prova os nomes exigidos no GitHub com os do arquivo, e conferir `bypass_actors`. | `260d277` - C16 e C52: `node scripts/check-branch-rules.ts`, com `required_status_checks` e `pull_request` |
| F10 (baixa, código). A verificação de isolamento só olha o schema `public`. | `apps/api/scripts/check-rls.ts:17`. Executado: a tabela `sales.orders`, com `tenant_id` e sem RLS, passou com saída 0 e a mensagem de que toda tabela está protegida. O limite vem de `DATABASE_DESIGN.md:376`, mas FUND-24 a FUND-26 não o citam. | Procurar em todos os schemas que não são do sistema e mostrar o schema no nome, ou falhar se existir outro schema. | `bec04ad` - C24 e C25: `FUND-25` e `FUND-26 names a tenant table of another schema` |
| F11 (baixa, código). O fuso UTC se perde se o endereço do banco trouxer `options`. | `database.service.ts:21`. Executado, com o banco em `America/Sao_Paulo`: acrescentar `?options=-c%20statement_timeout%3D5000` ao endereço fez a conexão usar `America/Sao_Paulo`. Nenhum endereço do projeto usa `options` hoje. | Recusar `options` no `DATABASE_URL`, ou definir o fuso de um modo que o endereço não substitua, com teste. | `1c47600` - C50: `FUND-131`, casos com `options` no endereço |

## Own examples

Todos no HEAD, com arquivos descartáveis já apagados do projeto.

| Rule | Value tried | Result |
| --- | --- | --- |
| FUND-39 | Requisição que termina 8.500 ms e 9.400 ms depois do sinal | 200; cortada (F1) |
| FUND-38 | `docker stop` a 0, 0,2, 0,4 e 1,5 s do início, na api e no worker | 137, 137, 0, 0 (F3) |
| FUND-11 | 730 e-mails, acima do limite padrão de 500 do Mailpit | 730 guardados; 0 depois de parar e ligar (F4) |
| FUND-45 | Corpo `{` em rota existente | `route: unmatched` (F5) |
| FUND-131 | `postgresql://`, `postgresql:florize` | aceitos (F6) |
| FUND-25 | Tabela em outro schema; `"Orders"` com maiúscula; `memberships_old` | passou sem aviso (F10); acusada; acusada |
| FUND-27 | Endereço com `options`; com `application_name` | fuso errado (F11); UTC |
| FUND-29 | 60 consultas de saúde ao mesmo tempo, com o banco congelado | todas 503, a mais lenta em 2.057 ms |
| FUND-48 e FUND-49 | Erro de biblioteca com `statusCode: 404` e dados na mensagem | 500 genérico, com registro e sem os dados |
| FUND-40 | Todas as linhas de log dos contêineres da api e do worker | 25 linhas, todas JSON com os quatro campos |

## Observations

Não contam como achados. Ficam para o autor decidir.

- Cabeçalhos grandes demais (20 mil caracteres) recebem 431 do próprio Node.js, sem ID de correlação e sem registro no log.
- As respostas da api trazem o cabeçalho `X-Powered-By: Express`, que mostra a tecnologia, sem a versão.
- O log do PostgreSQL repete valores recusados: um e-mail convertido em data apareceu inteiro. Os critérios falam dos logs da api e do worker, mas isso importa em `publicacao-aws`.
- Uma `HttpException` com status 502 envia ao cliente a mensagem escrita no código e não gera registro de erro. Só o 500 é protegido.
- O motivo da falha do banco nunca é registrado (`database.service.ts:31`). Uma senha errada parece banco fora do ar.
- Regras sem teste: o hook `.githooks/commit-msg` e o uso de um só ID em todas as chamadas de uma página (`api-fetch.ts:14`). Hoje cada página faz uma chamada só.

## Not judged

- O bloqueio do merge no GitHub não foi tentado: conferi as regras ativas e as execuções dos PRs 5 e 6.
- O registro do walk fica dentro do Handoff. Dali li a linha `**Walked:**` e, sem querer, o começo da linha `**Dispatched:**` em um diff. O resto não foi lido.
