# Fundação Specification

**Approved**: 2026-12-24 - user: "aprovo a fundacao, separa o design-system"

## Problem Statement

O Florize ainda não tem código. Antes da primeira tela de negócio, é preciso ter um repositório que qualquer pessoa consiga subir, uma verificação automática que barre regressões e um banco em que o isolamento entre lojas não dependa de memória.

## Goals

- [ ] Um clone novo sobe com um comando, sem editar arquivo nem criar conta em serviço externo (RNF-09).
- [ ] O CI (verificação automática a cada mudança) executa lint, tipos, testes, build, migrations e isolamento, e impede a entrada de uma mudança com falha.
- [ ] O CI falha quando uma tabela de loja é criada sem Row-Level Security (RLS, a regra do PostgreSQL que filtra linhas por loja).

## Out of Scope

| Feature | Reason |
| ------- | ------ |
| Cadastro, login, sessão, contexto da loja e testes de acesso cruzado | Pertencem a `cadastro-e-login`. A fundação não tem recurso de loja |
| Tabela da outbox, execução de tarefas pelo worker e envio de e-mail | Pertencem a `equipe-e-senha` (AD-011). Aqui o worker só existe como processo |
| Ambiente na AWS e deploy | Pertencem a `publicacao-aws` |
| Teste de mutação | Só nas regras de reserva e de pagamento (AD-011) |
| Documentos previstos para a etapa 1 no roadmap (padrões de código, estratégia de testes, guia de API, modelo de ameaças) | Entrega de documentação, sem comportamento a testar nesta spec |
| Tokens, fonte, logo, componentes e verificação de acessibilidade | Pertencem a `design-system`, a spec seguinte. Aqui a web só precisa iniciar e responder |
| Envio real de fotos | Pertence a `produtos`. Aqui há só o servidor de arquivos local |

---

## Assumptions & Open Questions

| Assumption / decision | Chosen default | Rationale | Confirmed? |
| --------------------- | -------------- | --------- | ---------- |
| Branch que recebe os pull requests | `develop`; `main` guarda só versões prontas | AD-012 | y |
| Visibilidade do repositório no GitHub | Público | AD-012 | y |
| Mailpit e servidor compatível com S3 já sobem na fundação | Os dois fazem parte do comando único, mesmo sem uso até as etapas 2 e 3 | A AD-011 define os dois no ambiente local e põe a escolha do servidor de arquivos no design da fundação | y - AD-011 |
| Escolhas para o Design: versão do PostgreSQL, servidor compatível com S3, organização do monorepo, forma dos índices parciais no Prisma, caminho do endpoint de saúde e nome do cabeçalho de correlação | Decidir no `design.md`, conferindo versão, licença e manutenção | São escolhas técnicas, já previstas em DATABASE_DESIGN.md, seções 8 e 10 | y - técnico |
| Tempos do ambiente: 5 minutos para os processos ficarem saudáveis, 5 segundos para a saúde responder com o banco fora, 10 segundos para encerrar | Usar esses valores e rever com medições | Padrões técnicos para tornar os critérios testáveis. Dez segundos é o tempo que o Docker espera antes de forçar a parada | y - técnico |

**Open questions:** none - all resolved or logged above

---

## User Stories

### P1: Subir o ambiente local com um comando ⭐ MVP

**User Story**: As a pessoa desenvolvedora, I want subir tudo com um comando so that eu comece a trabalhar sem montar o ambiente à mão.

**Why P1**: É a definição de pronto da etapa 1. *Atende: RNF-09, AD-011.*

**Acceptance Criteria**:

1. WHEN alguém executa o comando único do README em um clone novo, com os pré-requisitos listados no README, THEN o ambiente SHALL iniciar web, api, worker, PostgreSQL, Mailpit e o servidor compatível com S3. (FUND-01)
2. The comando único SHALL funcionar em um clone novo sem criação nem edição manual de arquivo. (FUND-02)
3. WHEN os seis serviços estão saudáveis THEN o comando SHALL mostrar os endereços da web, da api e da caixa de e-mails do Mailpit. (FUND-03)
4. WHEN o banco está vazio THEN o ambiente SHALL aplicar todas as migrations antes de a api se declarar saudável. (FUND-04)
5. WHEN o comando é executado com o ambiente já ligado THEN o ambiente SHALL continuar ligado, com os dados do banco e os arquivos preservados. (FUND-05)
6. WHEN o ambiente é parado e ligado de novo THEN o banco e o servidor de arquivos SHALL manter os dados anteriores. (FUND-06)
7. IF uma porta necessária já está em uso THEN o comando SHALL terminar com código diferente de 0 e informar o número da porta. (FUND-07)
8. IF um serviço não fica saudável em 5 minutos, sem contar o download e a construção das imagens, THEN o comando SHALL terminar com código diferente de 0 e informar o nome do serviço. (FUND-08)
9. IF uma migration falha THEN o comando SHALL terminar com código diferente de 0 e informar o nome da migration. (FUND-09)
10. The ambiente local SHALL funcionar sem credencial real e sem conta em serviço externo. (FUND-10)
11. The Mailpit SHALL reter todo e-mail enviado no ambiente local, sem entregar nenhum a um destinatário externo. (FUND-11)

**Independent Test**: em uma máquina limpa, clonar, executar o comando e abrir os endereços mostrados.

---

### P1: Barrar mudanças com defeito no CI ⭐ MVP

**User Story**: As a pessoa desenvolvedora, I want que cada mudança seja verificada automaticamente so that um defeito conhecido não entre no projeto.

**Why P1**: É a outra metade da definição de pronto da etapa 1. *Atende: RNF-09, AD-012.*

**Acceptance Criteria**:

1. WHEN um pull request é aberto ou atualizado THEN o CI SHALL executar lint, verificação de tipos, testes e build da web, da api e do worker. (FUND-12)
2. WHEN um pull request é aberto ou atualizado THEN o CI SHALL aplicar todas as migrations em um PostgreSQL vazio, na mesma versão principal do ambiente local. (FUND-13)
3. WHEN um pull request é aberto ou atualizado THEN o CI SHALL executar o comando único em uma cópia limpa do repositório e confirmar que os seis serviços ficaram saudáveis. (FUND-14)
4. IF uma verificação falha THEN o CI SHALL marcar o pull request como reprovado e identificar a etapa que falhou. (FUND-16)
5. WHILE uma verificação obrigatória está reprovada ou em andamento, o GitHub SHALL impedir o merge em `develop` e em `main`. (FUND-17)
6. The testes que acessam o banco SHALL usar um PostgreSQL real, sem simulação do banco. (FUND-18)
7. The CI SHALL executar todas as verificações sem usar credencial de serviço externo. (FUND-19)
8. The branches `develop` e `main` SHALL receber mudanças só por pull request. (FUND-135)

**Independent Test**: abrir um pull request com um erro de tipo, ver a reprovação e o merge bloqueado; corrigir e ver a aprovação.

---

### P1: Proteger o banco desde a primeira tabela ⭐ MVP

**User Story**: As a pessoa responsável pelo produto, I want que o banco recuse acessos indevidos so that um descuido no código não mostre dados de uma loja para outra.

**Why P1**: Corrigir o usuário do banco depois de as tabelas existirem custa mais e deixa uma janela de risco. *Atende: RN-01, RNF-10; ADR 0002 e 0003.*

**Acceptance Criteria**:

1. The api e o worker SHALL acessar o PostgreSQL com o usuário da aplicação, diferente do usuário que executa as migrations. (FUND-20)
2. The usuário da aplicação SHALL não ser dono de tabela, não ser superusuário e não ter `BYPASSRLS`. (FUND-21)
3. IF o usuário da aplicação tenta criar, alterar ou remover uma tabela THEN o PostgreSQL SHALL recusar o comando com erro de permissão. (FUND-22)
4. WHEN uma migration cria uma tabela THEN as permissões do usuário da aplicação SHALL ser dadas por migration, sem comando manual no banco. (FUND-23)
5. WHEN o CI termina de aplicar as migrations THEN a verificação de isolamento SHALL procurar tabelas com a coluna `tenant_id` sem RLS ativa ou sem `FORCE`, ignorando só `memberships`, `invitations`, `provider_checkouts` e `outbox_messages`. (FUND-24)
6. IF existe uma tabela com `tenant_id` sem RLS ativa, fora das quatro exceções, THEN a verificação SHALL falhar e informar o nome da tabela. (FUND-25)
7. IF existe uma tabela com `tenant_id` e RLS ativa, mas sem `FORCE`, fora das quatro exceções, THEN a verificação SHALL falhar e informar o nome da tabela. (FUND-26)
8. The conexões da api e do worker com o banco SHALL usar o fuso UTC. (FUND-27)

**Independent Test**: criar, em um teste, uma tabela com `tenant_id` sem proteção e ver a verificação falhar com o nome dela.

---

### P1: Saber se a api e o worker estão funcionando ⭐ MVP

**User Story**: As a pessoa que opera o sistema, I want consultar a saúde da api e ver o worker em execução so that eu perceba uma falha sem adivinhar.

**Why P1**: O comando único, o CI e a publicação na AWS dependem desse sinal. *Atende: ROADMAP etapa 1; ADR 0001.*

**Acceptance Criteria**:

1. WHEN o endpoint de saúde é consultado e o banco responde THEN a api SHALL responder 200. (FUND-28)
2. IF o banco está fora ou não responde THEN o endpoint de saúde SHALL responder 503 em até 5 segundos. (FUND-29)
3. WHEN o banco volta a responder THEN o endpoint de saúde SHALL voltar a responder 200 sem reiniciar a api. (FUND-30)
4. The endpoint de saúde SHALL responder sem autenticação. (FUND-31)
5. The resposta do endpoint de saúde SHALL conter só a situação da api e do banco, sem endereço, usuário, versão ou texto de erro interno. (FUND-32)
6. The worker SHALL usar a mesma imagem da api, com outro ponto de entrada. (FUND-33)
7. WHEN o worker inicia e conecta ao banco THEN ele SHALL registrar no log que está pronto. (FUND-34)
8. WHILE não existem tarefas para executar, o worker SHALL continuar em execução. (FUND-35)
9. IF o banco está fora quando o worker inicia THEN o worker SHALL registrar a falha e tentar conectar de novo até conseguir. (FUND-36)
10. The worker SHALL não receber requisições de fora do ambiente. (FUND-37)
11. WHEN a api ou o worker recebe o sinal de parada THEN o processo SHALL encerrar com código 0 em até 10 segundos. (FUND-38)
12. WHEN a api recebe o sinal de parada com uma requisição em andamento que termina dentro dos 10 segundos THEN ela SHALL responder a essa requisição antes de encerrar. (FUND-39)

**Independent Test**: parar o banco, ver 503; religar, ver 200; parar o worker e conferir o código de saída.

---

### P1: Investigar um problema pelos logs ⭐ MVP

**User Story**: As a pessoa que opera o sistema, I want seguir uma requisição pelos logs so that eu encontre a causa sem expor dados de clientes.

**Why P1**: Todas as specs seguintes escrevem logs; o formato e a proteção precisam vir antes. *Atende: RNF-06.*

**Acceptance Criteria**:

1. The api e o worker SHALL escrever cada registro de log como uma linha JSON com instante em UTC, nível, nome do processo e mensagem. (FUND-40)
2. WHEN a api recebe uma requisição THEN ela SHALL incluir o mesmo ID de correlação em todos os registros dessa requisição. (FUND-41)
3. WHEN a api responde THEN ela SHALL devolver o ID de correlação em um cabeçalho da resposta. (FUND-42)
4. WHEN o servidor da web chama a api THEN a api SHALL registrar o mesmo ID de correlação usado pela web. (FUND-43)
5. IF o ID de correlação recebido tem mais de 64 caracteres ou algo além de letras, números e hífen THEN a api SHALL descartá-lo e gerar um novo. (FUND-44)
6. WHEN uma requisição termina THEN a api SHALL registrar método, padrão da rota, código de resposta e duração em milissegundos. (FUND-45)
7. The logs SHALL não conter senha, token, cookie, cabeçalho de autorização, nome, e-mail, telefone, endereço nem mensagem do cartão. (FUND-46)
8. WHEN o endereço de uma requisição contém um token THEN o log SHALL mostrar o padrão da rota, sem o valor do token. (FUND-47)
9. IF ocorre um erro inesperado na api THEN ela SHALL responder 500 com o ID de correlação e sem detalhes internos. (FUND-48)
10. IF ocorre um erro inesperado na api THEN ela SHALL registrar o erro com o mesmo ID de correlação devolvido na resposta. (FUND-49)

**Independent Test**: enviar uma requisição com dados pessoais fictícios, localizar os registros pelo ID devolvido e confirmar que nenhum dado aparece.

---

## Edge Cases

- IF o Docker não está em execução THEN o comando único SHALL terminar com código diferente de 0 e informar que o Docker precisa estar ligado. (FUND-130)
- IF uma variável de ambiente obrigatória está ausente ou inválida THEN a api e o worker SHALL encerrar na partida com código diferente de 0 e informar o nome da variável, sem o valor. (FUND-131)
- WHEN dois comandos de migration são executados ao mesmo tempo no mesmo banco THEN cada migration SHALL ser aplicada uma única vez. (FUND-132)

---

## Implicit-Requirement Dimensions

| Dimension | Resolution |
| --------- | ---------- |
| Input validation & bounds | Variáveis de ambiente e ID de correlação: FUND-44 e FUND-131 |
| Failure / partial-failure states | Porta ocupada, serviço que não sobe, migration com erro e banco fora têm critério próprio |
| Idempotency / retry / duplicate handling | Repetir o comando único preserva dados; migrations simultâneas são aplicadas uma vez; o worker tenta conectar de novo |
| Auth boundaries & rate limits | Usuário do banco sem privilégios e endpoint de saúde sem dados internos. Limite de tentativas: N/A because a fundação não tem login, recuperação de senha nem checkout (RNF-05) |
| Concurrency / ordering | Migrations antes da api saudável e uma única aplicação. Demais casos: N/A because não há dado de negócio |
| Data lifecycle / expiry | Os dados locais sobrevivem à parada. Prazos de retenção: N/A because nenhum dado pessoal é guardado aqui |
| Observability | História "Investigar um problema pelos logs" e endpoint de saúde |
| External-dependency failure | N/A because o ambiente local e o CI funcionam sem serviço externo; o banco, dependência interna, tem critérios de falha |
| State-transition integrity | N/A because não há entidade com status |

---

## Requirement Traceability

| Requirement ID | Story | Phase | Status |
| -------------- | ----- | ----- | ------- |
| FUND-01 | P1: Subir o ambiente local com um comando | T18 | Implementing |
| FUND-02 | P1: Subir o ambiente local com um comando | T20 | Implementing |
| FUND-03 | P1: Subir o ambiente local com um comando | T20 | Implementing |
| FUND-04 | P1: Subir o ambiente local com um comando | T18 | Implementing |
| FUND-05 | P1: Subir o ambiente local com um comando | T20 | Implementing |
| FUND-06 | P1: Subir o ambiente local com um comando | T18 | Implementing |
| FUND-07 | P1: Subir o ambiente local com um comando | T19 | Implementing |
| FUND-08 | P1: Subir o ambiente local com um comando | T20 | Implementing |
| FUND-09 | P1: Subir o ambiente local com um comando | T20 | Implementing |
| FUND-10 | P1: Subir o ambiente local com um comando | T18 | Implementing |
| FUND-11 | P1: Subir o ambiente local com um comando | T18 | Implementing |
| FUND-12 | P1: Barrar mudanças com defeito no CI | T23 | Implementing |
| FUND-13 | P1: Barrar mudanças com defeito no CI | T23 | Implementing |
| FUND-14 | P1: Barrar mudanças com defeito no CI | T24 | Implementing |
| FUND-16 | P1: Barrar mudanças com defeito no CI | T23 | Implementing |
| FUND-17 | P1: Barrar mudanças com defeito no CI | T25 | Implementing |
| FUND-18 | P1: Barrar mudanças com defeito no CI | T5 | Implementing |
| FUND-19 | P1: Barrar mudanças com defeito no CI | T23 | Implementing |
| FUND-20 | P1: Proteger o banco desde a primeira tabela | T8 | Implementing |
| FUND-21 | P1: Proteger o banco desde a primeira tabela | T5 | Implementing |
| FUND-22 | P1: Proteger o banco desde a primeira tabela | T6 | Implementing |
| FUND-23 | P1: Proteger o banco desde a primeira tabela | T6 | Implementing |
| FUND-24 | P1: Proteger o banco desde a primeira tabela | T23 | Implementing |
| FUND-25 | P1: Proteger o banco desde a primeira tabela | T7 | Implementing |
| FUND-26 | P1: Proteger o banco desde a primeira tabela | T7 | Implementing |
| FUND-27 | P1: Proteger o banco desde a primeira tabela | T8 | Implementing |
| FUND-28 | P1: Saber se a api e o worker estão funcionando | T12 | Implementing |
| FUND-29 | P1: Saber se a api e o worker estão funcionando | T12 | Implementing |
| FUND-30 | P1: Saber se a api e o worker estão funcionando | T12 | Implementing |
| FUND-31 | P1: Saber se a api e o worker estão funcionando | T12 | Implementing |
| FUND-32 | P1: Saber se a api e o worker estão funcionando | T12 | Implementing |
| FUND-33 | P1: Saber se a api e o worker estão funcionando | T18 | Implementing |
| FUND-34 | P1: Saber se a api e o worker estão funcionando | T14 | Implementing |
| FUND-35 | P1: Saber se a api e o worker estão funcionando | T14 | Implementing |
| FUND-36 | P1: Saber se a api e o worker estão funcionando | T14 | Implementing |
| FUND-37 | P1: Saber se a api e o worker estão funcionando | T18 | Implementing |
| FUND-38 | P1: Saber se a api e o worker estão funcionando | T13 | Implementing |
| FUND-39 | P1: Saber se a api e o worker estão funcionando | T13 | Implementing |
| FUND-40 | P1: Investigar um problema pelos logs | T9 | Implementing |
| FUND-41 | P1: Investigar um problema pelos logs | T10 | Implementing |
| FUND-42 | P1: Investigar um problema pelos logs | T10 | Implementing |
| FUND-43 | P1: Investigar um problema pelos logs | T15 | Implementing |
| FUND-44 | P1: Investigar um problema pelos logs | T10 | Implementing |
| FUND-45 | P1: Investigar um problema pelos logs | T10 | Implementing |
| FUND-46 | P1: Investigar um problema pelos logs | T11 | Implementing |
| FUND-47 | P1: Investigar um problema pelos logs | T10 | Implementing |
| FUND-48 | P1: Investigar um problema pelos logs | T11 | Implementing |
| FUND-49 | P1: Investigar um problema pelos logs | T11 | Implementing |
| FUND-130 | Edge Cases | T19 | Implementing |
| FUND-131 | Edge Cases | T3 | Implementing |
| FUND-132 | Edge Cases | T6 | Implementing |
| FUND-135 | P1: Barrar mudanças com defeito no CI | T25 | Implementing |

O ID aparece no fim de cada critério.

**Coverage:** 52 total, 52 mapped to tasks, 0 unmapped

---

## Sources

- `docs/product/REQUIREMENTS.md` - RN-01, RNF-06, RNF-09 e RNF-10
- `docs/product/ROADMAP.md` - escopo e definição de pronto da etapa 1
- `docs/architecture/DATABASE_DESIGN.md` - seções 4 e 8: usuários do banco, consulta de tabelas sem RLS e migrations
- `docs/architecture/C4_MODEL.md` e ADRs 0001, 0002, 0003 e 0007 - processos, módulos, banco e papel do worker
- `.specs/STATE.md` - AD-011, AD-012 e AD-026

---

## Success Criteria

- [ ] Em um clone novo, um comando deixa os seis serviços saudáveis, sem editar arquivo.
- [ ] O CI passa na versão entregue e reprova uma mudança com tabela de loja sem RLS.
