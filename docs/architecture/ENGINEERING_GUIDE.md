# Guia de engenharia

| | |
|---|---|
| **Status** | Aprovado em 24/12/2026 (AD-032) |
| **Base** | `develop` em 24/12/2026, ADRs 0001 a 0009, NestJS 12.7 e Prisma 7.10 |

Regras para quem constrói uma spec da api ou do worker. O porquê das decisões grandes está nos [ADRs](ADR/README.md). Git e commits estão no `CONTRIBUTING.md`; componentes de tela, na spec `design-system`.

Se uma spec aprovada contrariar este guia, pare e registre o conflito. Não escolha em silêncio.

## 1. Estrutura de um módulo

Os módulos são os do ADR 0001: `identity`, `tenants`, `catalog`, `scheduling`, `orders`, `payments`, `notifications` e `shared`. Cada um é uma pasta em `apps/api/src/`, ao lado de `health/`. Arquivos em kebab-case com o tipo no nome, e código em inglês, como já é hoje.

**Módulo simples** (`identity`, `tenants`, `catalog`, `notifications`): controller, service e repositório.

```
catalog/
  index.ts                 o que os outros módulos podem usar
  catalog.module.ts
  products.controller.ts   HTTP: valida, chama o service, devolve
  product.schemas.ts       schemas Zod das entradas
  products.service.ts      regras e transação
  product.repository.ts    consultas
```

**Módulo complexo** (`scheduling`, `orders`, `payments`): quatro camadas.

```
orders/
  index.ts
  orders.module.ts
  domain/          order-status.ts          regras puras, sem NestJS, Prisma ou HTTP
  application/     create-order.ts          um caso de uso por arquivo; abre a transação
  infrastructure/  order.repository.ts      Prisma e serviços externos
  presentation/    orders.controller.ts     HTTP
                   create-order.schema.ts
                   expire-order.task.ts     entrada do worker
```

- Não crie camada vazia. Um cadastro sem regra dentro de `scheduling`, como áreas de entrega, dispensa `domain/`. *Motivo: camada que só repassa chamadas dá trabalho e não protege nada.*
- Em módulo simples, uma regra que cresce vira uma função pura em arquivo próprio, como `store-publication.ts`. *Motivo: ganha teste rápido sem mudar o módulo inteiro.*
- Interface (porta) só para serviço externo: `PaymentProvider`, `EmailSender`. Repositório é uma classe comum. *Motivo: a porta tem duas implementações, a real e a falsa; o repositório tem uma e é testado com banco real.* Há uma exceção, para quebrar um ciclo entre módulos: `tenants` declara a interface que informa se há área de entrega ativa, e `scheduling` a implementa (AD-032).
- Use os nomes do negócio que estão nos requisitos e no banco: `slot`, `window`, `closure`, `reserve`, `release`. *Motivo: a regra escrita e o código ficam comparáveis.*

## 2. Quem pode importar quem

| Módulo | Pode importar |
|---|---|
| `orders` | `catalog`, `scheduling`, `payments`, `tenants` |
| `scheduling`, `catalog` | `tenants` |
| `tenants` | `identity` |
| `notifications` | `orders`, `tenants`, `identity` |
| `identity`, `payments` | nenhum |

Todos podem importar `shared`, e `shared` não importa nenhum.

- De outro módulo, importe só o `index.ts`, que expõe services e tipos, nunca repositórios. *Motivo: o resto pode mudar sem quebrar ninguém.*
- Um módulo não lê nem grava a tabela de outro, mesmo para um `JOIN`. *Motivo: a regra que protege o dado fica em um lugar só (ADR 0001).*
- Dentro de um módulo complexo: `presentation` → `application` → `domain` e `infrastructure`; `infrastructure` pode usar os tipos do `domain`. O `domain` importa só o próprio `domain` e `shared/errors`. *Motivo: a regra de negócio é testada sem banco e sem HTTP.*
- Se `payments` precisa avisar `orders`, ele grava uma tarefa na outbox, e `orders` a consome. *Motivo: evita dependência circular.*

**Como verificar** (a configurar, seção 10): `no-restricted-imports` e `no-restricted-syntax`, regras que já vêm no ESLint, montadas a partir da tabela acima em `eslint.config.js`. O `pnpm lint` já roda no CI. Elas recusam módulo fora da tabela, caminho que não termine em `index.js`, `domain/` importando outra camada e consulta fora de `*.repository.ts`. A posse das tabelas é conferida na revisão.

## 3. Transação e loja atual

RLS é o filtro por loja feito pelo próprio PostgreSQL. Ele só funciona dentro de uma transação que diz qual é a loja. Toda leitura ou escrita em tabela de loja passa por `withTenant`:

```ts
// shared/database: `client` é o cliente do Prisma dentro da transação
withTenant<T>(tenantId: string, work: (tx: TenantTransaction) => Promise<T>): Promise<T> {
  return this.client.$transaction(async (client) => {
    await client.$queryRaw`SELECT set_config('app.tenant_id', ${tenantId}, true)`;
    return work({ client, tenantId });
  });
}
```

- Para gravar em tabelas sem RLS antes de existir uma loja, como no cadastro, use `inTransaction((tx) => ...)`. *Motivo: o tipo do `tx` impede passá-lo a um repositório de tabela de loja.*
- Quem abre a transação é o service (módulo simples) ou o caso de uso (complexo), nunca o controller, o repositório ou um interceptor global. *Motivo: a compra precisa de duas transações com uma chamada de rede no meio.*
- O `tx` é passado como parâmetro, também entre módulos: `scheduling.reserve(tx, ...)`. *Motivo: fica visível que pedido e vaga são gravados juntos.*
- Nenhuma chamada de rede dentro da transação. *Motivo: um serviço lento seguraria travas e uma das conexões do banco.*
- Dentro da transação, uma consulta por vez, sem `Promise.all`. *Motivo: a transação usa uma conexão só, que executa uma consulta de cada vez.*
- Quem altera um pedido existente trava o pedido, depois o horário, e confere a situação de novo. *Motivo: evita que duas transações esperem uma pela outra.*
- Erro de restrição do banco é tratado fora do `withTenant`. *Motivo: depois do erro, o PostgreSQL recusa qualquer outro comando naquela transação.*

**De onde vem a loja:**

| Entrada | Origem |
|---|---|
| Painel | Vínculo ativo da pessoa da sessão, lido no banco a cada requisição |
| Vitrine | Endereço da loja na rota, `/stores/{slug}/...` |
| Worker | `tenant_id` da tarefa ou, no aviso do Asaas, `provider_checkouts` |

- A loja nunca vem de corpo, query ou cabeçalho. Se vier, é ignorada. *Motivo: AUTH-35; quem chama não escolhe a loja.*
- Toda rota exige sessão, a menos que esteja marcada como pública. *Motivo: esquecer a marca fecha a rota, em vez de abri-la.*
- Tabelas sem RLS (`users`, `sessions`, `memberships` e as demais do `DATABASE_DESIGN`) são lidas antes de a loja ser conhecida, fora do `withTenant`, e só pelo módulo dono. *Motivo: nelas o banco não protege de um filtro esquecido.*
- O papel é conferido antes de procurar o recurso. *Motivo: o 403 não revela se o recurso existe (AUTH-49).*

**Tarefa do worker:** (1) lê o estado em `withTenant`; (2) chama a rede, fora de transação e com tempo limite menor que o `locked_until`; (3) abre outro `withTenant`, trava, confere o estado de novo e grava. *Motivo: a entrega é "ao menos uma vez", então toda tarefa pode repetir e chegar fora de ordem.* A tarefa é criada na mesma transação da mudança e leva só IDs, tipo e o ID de correlação.

## 4. Repositórios com Prisma

- Só `*.repository.ts` consulta o banco, e recebe o `tx`. *Motivo: há um lugar só para conferir o filtro de loja.*
- Filtre sempre por `tenantId: tx.tenantId`, mesmo com RLS. *Motivo: são barreiras diferentes, e uma cobre a falha da outra (ADR 0003).*
- Use `select` com os campos necessários e `take` em toda lista. *Motivo: menos dados lidos, e dado pessoal não sai por engano.*
- Devolva tipos do módulo, não o modelo do Prisma. *Motivo: mudar uma coluna não muda a API sozinho.*
- Use SQL manual (`$queryRaw` com template) na reserva, nas travas e na fila. Nunca `$queryRawUnsafe`. *Motivo: o template envia os valores como parâmetros e evita injeção de SQL.*
- "Conferir e depois gravar" precisa de uma proteção: `UPDATE` com condição, trava ou restrição única. *Motivo: duas requisições podem passar juntas pela conferência.*
- Para saber qual restrição falhou, use uma função única em `shared/database`. *Motivo: no Prisma 7.10 a chave única gera `P2002`, mas `CHECK` e `EXCLUDE` geram `P2039` ou, em SQL manual, `P2010`, com o nome da restrição só na mensagem.*
- Toda migration que cria tabela de loja traz `tenant_id`, chave `(tenant_id, id)`, RLS com `FORCE`, política e `GRANT` para `florize_app`. *Motivo: sem o `GRANT` a api não acessa a tabela; sem o resto, o `check-rls` reprova ou o isolamento falha.*

## 5. Validação

- Todo corpo, query, parâmetro de rota e resposta de serviço externo passa por um schema Zod na borda. *Motivo: daí para dentro, os tipos são confiáveis.*
- No controller: `@Body({ schema })`, com o `StandardSchemaValidationPipe` do NestJS 12 registrado em `createHttpApp`. *Motivo: é nativo e o Zod já está instalado.*
- A mensagem de cada regra do schema é o código do erro: `z.string().min(10, 'TOO_SHORT')`. *Motivo: a web traduz o código e mostra o texto certo no campo.*
- Não use `z.strictObject` em entradas. *Motivo: campo desconhecido, como uma loja no corpo, deve ser ignorado, e não recusado.*
- O schema confere formato e tamanho. Regra que depende do banco fica no service ou no domínio. *Motivo: a borda não conhece o estado do sistema.*

## 6. Erros

Todo erro tem o mesmo corpo. `fields` e `details` só aparecem quando existem.

```json
{ "code": "VALIDATION_FAILED", "message": "Invalid fields",
  "fields": [{ "path": "items.0.quantity", "code": "TOO_SMALL" }] }
```

- `code` é estável e em `UPPER_SNAKE_CASE`, como o `INTERNAL_ERROR` que já existe. `message` é em inglês, para quem programa. *Motivo: a tela decide pelo código, e o texto em português fica na web.*
- `fields` também vale para 409 ligado a um campo, como endereço em uso. `details` leva o que a tela precisa mostrar, como a situação atual do pedido (PEDI-50) ou o total novo (CHEC-95).
- O ID de correlação vai sempre no cabeçalho `X-Correlation-Id`. No corpo, só no 500. *Motivo: os 404 precisam ter corpo idêntico (AUTH-36).*

| HTTP | Quando | `code` |
|---|---|---|
| 400 | Corpo ilegível; aviso do Asaas sem ID ou tipo; compra sem `Idempotency-Key` | `BAD_REQUEST`, `IDEMPOTENCY_KEY_REQUIRED` |
| 401 | Sem sessão; login errado; token do aviso inválido | `UNAUTHENTICATED`, `INVALID_CREDENTIALS` |
| 403 | Papel insuficiente; vínculo revogado; `Origin` errado | `FORBIDDEN`, `NO_ACTIVE_STORE`, `INVALID_ORIGIN` |
| 404 | Não existe, é de outra loja, loja não publicada ou ID malformado | `NOT_FOUND`, sempre igual |
| 409 | O pedido é válido, mas o estado atual não permite | Um por motivo: `SLOT_FULL`, `SLOT_UNAVAILABLE`, `PRICES_CHANGED`, `PRODUCT_UNAVAILABLE`, `FULFILLMENT_UNAVAILABLE`, `ORDER_EXPIRED`, `ORDER_CHANGED`, `SLUG_TAKEN`, `EMAIL_TAKEN`, `STORE_INCOMPLETE`, `ALREADY_IN_TEAM`, `INVITATION_OPEN`, `INVITATION_CHANGED`, `CANNOT_REMOVE_OWNER`, `PRODUCT_ARCHIVED`, `PRODUCT_WITHOUT_PHOTO`... |
| 413 e 415 | Corpo grande demais; formato não aceito | `PAYLOAD_TOO_LARGE`, `UNSUPPORTED_MEDIA_TYPE` |
| 422 | Campo inválido; chave de compra repetida com outros dados | `VALIDATION_FAILED`, `IDEMPOTENCY_KEY_REUSED` |
| 429 | Limite de tentativas, com o cabeçalho `Retry-After` | `TOO_MANY_ATTEMPTS` |
| 500 | Erro inesperado | `INTERNAL_ERROR` |
| 503 | Asaas falhou ao abrir o pagamento; banco ou armazenamento de fotos fora do ar | `PAYMENT_PROVIDER_UNAVAILABLE`, `SERVICE_UNAVAILABLE`, `PHOTO_STORAGE_UNAVAILABLE` |

Os status vêm das specs. Os códigos também citados são `INTERNAL_ERROR` (no código) e `payment_provider_unavailable` (PAGA-11, aqui em maiúsculas); os outros nomes são propostos. A rota de saúde mantém a resposta própria.

- Domínio e services lançam erros de `shared/errors` (`ConflictError('SLOT_FULL')`), sem citar HTTP. O filtro global escolhe o status. *Motivo: o worker usa as mesmas regras e não responde HTTP.*
- Nunca coloque detalhe interno em uma mensagem de erro, e nunca engula uma exceção. *Motivo: hoje um 5xx diferente de 500 chega ao cliente sem registro no log.*

## 7. Respostas, datas, dinheiro e listas

- JSON em camelCase. Um recurso é devolvido direto, sem envelope. *Motivo: menos uma camada para a web abrir.*
- Dinheiro é inteiro em centavos, com sufixo `Cents`: `priceCents: 18900`. *Motivo: RNF-10; decimal arredonda errado. A web converte "189,00".*
- Instante é texto ISO em UTC: `"2027-05-07T11:00:00.000Z"`. Data da agenda é `"2027-05-07"` e hora é `"08:00"`, no fuso da loja. *Motivo: "sábado às 8h" é um horário local.*
- "Hoje" é calculado no servidor, com o fuso da loja. *Motivo: o aparelho pode estar em outro fuso.*
- Lista: `{ "items": [], "page": 1, "pageSize": 20, "totalItems": 41 }`, com `?page=` e `?pageSize=`. *Motivo: o componente de paginação precisa do número de páginas.*
- `pageSize` acima de 100 vira 100, sem erro (PROD-58). A ordem termina sempre no `id`. *Motivo: sem desempate, um item pode repetir ou sumir entre páginas.*
- "Ver mais" e pedidos do dia usam o mesmo formato, e a web descarta `id` repetido. *Motivo: um item novo empurra os outros para a página seguinte.*
- Repetir uma ação que já está no estado pedido responde sucesso (AGEN-64, CONF-32, PROD-52). Se a tela manda a versão e ela mudou, responde 409. *Motivo: clique duplo não é erro; tela antiga é.*

## 8. Testes

Escreva o teste antes do código e veja-o falhar pelo motivo certo. *Motivo: prova que o teste detecta a falta da regra.* O nome começa com o ID do critério, como em `FUND-48 answers 500...`.

| Nível | O que testar | Onde |
|---|---|---|
| Unidade | Regras do domínio, funções puras e schemas, com os limites exatos | `*.unit.test.ts`, ao lado do código |
| Integração | Rota completa com PostgreSQL real: sucesso, 401, 403, 404, 409, 422, restrições e concorrência | `apps/api/test/*.int.test.ts` |
| Ambiente | Contêineres e comandos do projeto | `scripts/test/*.stack.test.ts` |
| Ponta a ponta | A jornada de compra e a operação. Ferramenta ainda não definida | Etapa 7 |
| Mutação | Só regras de reserva e pagamento (AD-011). Mede se os testes pegam um defeito plantado | Etapas 5 e 6 |

- Todo recurso de loja tem teste de acesso cruzado: a loja A lê e altera algo da loja B e recebe 404. *Motivo: é a pior falha possível no produto.*
- Não simule o banco nem o repositório. Simule só o que é externo, pela porta. *Motivo: um banco falso não prova RLS, travas nem restrições.*
- Toda tarefa do worker tem teste de execução repetida. *Motivo: a repetição vai acontecer.*

## 9. O que não fazer

- Agregado, evento de domínio, CQRS ou repositório genérico por formalidade. *Motivo: custo sem problema que o justifique neste tamanho.*
- Interface com uma só implementação, ou opção "para o futuro". *Motivo: é código que ninguém usa e todos leem.*
- Dependência nova sem dizer custo, licença e alternativa. *Motivo: tudo que entra precisa ser mantido por uma pessoa.*
- Dado pessoal ou valor interpolado em log. IDs como `tenantId`, `userId` e `taskId` podem, só se forem um UUID. *Motivo: o logger descarta campos fora da lista, mas não protege o texto da mensagem.*
- Exclusão em cascata, ou apagar produto, pedido ou pagamento. *Motivo: o histórico da venda se perderia.*

## 10. Peças de `shared` que ainda não existem

| Peça | Nasce em |
|---|---|
| `withTenant`, `shared/errors`, filtro no formato da seção 6, pipe de validação, sessão e papel, regras do ESLint | `cadastro-e-login` |
| Outbox: gravar tarefa, buscar lote, repetir e desistir | `equipe-e-senha` |

Mudar este guia segue o mesmo caminho do código: pull request com o motivo.
