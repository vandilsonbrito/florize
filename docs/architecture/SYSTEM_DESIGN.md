# System Design: Florize v1.0

| | |
|---|---|
| **Status** | Proposto. Ainda não há código |
| **Atualizado em** | 02/01/2027 |

Este documento explica como as partes do sistema vão trabalhar juntas e o que acontece quando algo falha. O **porquê** de cada escolha está nos [ADRs](ADR/README.md), os diagramas estruturais no [modelo C4](C4_MODEL.md) e as tabelas em [banco de dados](DATABASE_DESIGN.md).

## 1. O que guia o desenho

| Força | Consequência |
|---|---|
| Nunca vender acima da capacidade ([RN-03](../product/REQUIREMENTS.md)) | A reserva é decidida pelo banco, em uma operação atômica |
| O Pix é confirmado por outro sistema, às vezes tarde | Todo pagamento aprovado termina em pedido confirmado ou estorno solicitado |
| Várias lojas no mesmo banco | O isolamento tem três barreiras: uma na aplicação e duas no banco |
| Processos caem no meio do trabalho | Efeitos externos são registrados no banco antes de serem executados |
| Equipe mínima e orçamento curto | Poucas peças para operar: um banco, sem Redis e sem microsserviços |

## 2. Visão geral

O Florize roda em três processos. A api é um **monólito modular**: uma única aplicação, dividida em módulos com fronteiras claras ([ADR 0001](ADR/0001-modular-monolith.md)). O worker usa o mesmo código, e a web é uma aplicação à parte, no mesmo repositório.

- **web** (Next.js): vitrine em `/loja/{slug}` e painel da equipe;
- **api** (NestJS): regras de negócio em `/api/v1`;
- **worker**: mesma imagem da api, com outro ponto de entrada. Executa o trabalho em segundo plano.

Web e api ficam no mesmo domínio, então não há CORS (liberação de acesso entre domínios). A web só conversa com a api e, no envio de fotos, com o S3. A api e o worker usam o PostgreSQL e o Asaas (pagamentos), e só o worker envia e-mails. A api também consulta o ViaCEP, serviço público e gratuito que sugere rua, bairro e cidade a partir do CEP.

## 3. Módulos

| Módulo | Responsabilidade |
|---|---|
| `identity` | Usuários, senhas e sessões |
| `tenants` | Lojas, configurações, vínculos e convites |
| `catalog` | Produtos e suas imagens |
| `scheduling` | Agenda, capacidade e áreas de entrega. Expõe `reserve` e `release` |
| `orders` | Pedidos, status e **orquestração do checkout** |
| `payments` | Cobrança e estorno, pela porta `PaymentProvider` |
| `notifications` | E-mails, pela porta `EmailSender` |
| `shared` | Conexão com o banco, outbox, contexto da loja e envio de fotos |

Uma **porta** é uma interface que esconde o serviço externo. `PaymentProvider` terá duas implementações: `AsaasProvider` e `FakePaymentProvider`, usada nos testes.

```mermaid
flowchart LR
    notifications --> orders
    notifications --> tenants
    notifications --> identity
    orders --> catalog
    orders --> scheduling
    orders --> payments
    orders --> tenants
    scheduling --> tenants
    catalog --> tenants
    tenants --> identity
```

Regras de dependência:

1. Um módulo **não lê a tabela de outro**. Ele chama o serviço de aplicação exposto.
2. Não há dependência circular. `payments` não conhece `orders`: é `orders` que trata o evento de pagamento e pede a `payments` a tradução e a consulta ao provedor.
3. `shared` não contém regra de negócio.
4. Só `scheduling`, `orders` e `payments` usam as camadas completas (`domain`, `application`, `infrastructure`, `presentation`). Os demais são mais enxutos.

## 4. Fluxos críticos

Uma regra vale para todos: **nenhuma chamada de rede acontece dentro de uma transação**. Assim, um serviço externo lento não segura travas no banco.

### 4.1 Checkout com reserva

```mermaid
sequenceDiagram
    participant C as Cliente
    participant A as API
    participant DB as PostgreSQL
    participant P as Asaas
    C->>A: POST /stores/{slug}/orders + Idempotency-Key
    A->>DB: Transação 1: valida, reserva vagas,<br/>cria pedido e agenda order.expire em 20 min
    alt sem vaga
        A-->>C: 409, escolha outro horário
    else vaga reservada
        A->>P: cria checkout Pix (expira em até 15 min)
        P-->>A: id e URL
        A->>DB: Transação 2: grava pagamento e mapa do checkout
        A-->>C: URL de pagamento
    end
```

- A **chave de idempotência** identifica a tentativa de compra. Repetir a mesma chave com os mesmos dados devolve o mesmo pedido; com dados diferentes, retorna 422.
- Em um clique duplo pela última vaga, a segunda requisição pode encontrar o horário cheio por causa da primeira. Por isso, a chave é consultada de novo antes de responder 409.
- Se duas requisições criarem checkouts para o mesmo pedido, a restrição única do banco escolhe um. O outro é cancelado.
- O checkout sempre vence pelo menos 5 minutos antes da reserva: `minutesToExpire = min(15, minutos restantes - 5)`. Como o Asaas exige no mínimo 10 minutos, só é possível criá-lo nos **primeiros 5 minutos** do pedido.
- Passado esse prazo sem pagamento criado, repetir a chave expira o pedido, devolve as vagas e responde 409. O cliente recomeça com uma chave nova.
- A transação 2 confere se o pedido ainda está em `pending_payment`. Se não estiver, o checkout recém-criado é cancelado.

O mecanismo da reserva está no [ADR 0004](ADR/0004-capacity-reservation.md).

Hoje o provedor é simulado (`PAYMENT_PROVIDER=simulated`): a "URL de pagamento" é a própria página do pedido na vitrine, e nenhum pagamento é confirmado.

**Contrato da compra**

| Rota | Sucesso | Erros |
|---|---|---|
| `POST /stores/{slug}/orders`, com `Idempotency-Key` (UUID) | 201 `{ "paymentUrl" }`, também na repetição | 400; 404; 409; 422; 429; 503 |
| `GET /order-links/{token}` | 200, o pedido como a página de acompanhamento o mostra | 404 |
| `GET /order-links/{token}/payment` | 200 | 404 |
| `POST /order-links/{token}/simulated-payment`, só com o pagamento simulado | 200, com o corpo da situação do pagamento | 404; 409 `ORDER_EXPIRED` |
| `GET /stores/{slug}` | 200, com `isPaymentSimulated` | 404 |
| `GET /stores/{slug}/availability` | 200; `after=AAAA-MM-DDThh:mm` é opcional e faz `firstAvailable` ser o primeiro depois dele | 404; 422 |

O corpo da compra leva `items` (`productId`, `quantity`, `message`, `seenPriceCents`), `slot` (`windowId`, `date`), `fulfillment` (`delivery` ou `pickup`), `seenFeeCents`, `buyer` (`name`, `email`, `phone`), `recipient` (`name`, `phone`, ou `null` se é o comprador) e `address` (`cep`, `street`, `number`, `complement`, `neighborhood`, `city`, ou `null` na retirada).

A situação do pagamento responde `code`, `status`, `isSimulated`, `totalCents`, `paymentEndsAt` (`null` enquanto não há página), `reservationEndsAt`, `serverNow`, `buyerEmail` (com parte escondida, como `ra•••@exemplo.com`, porque o link pode ser encaminhado) e `store` (`id`, `slug`, `name`, `timezone`).

**Acompanhamento pelo link.** `/pedido/[token]` abre sem login e sem prazo de validade, mesmo com a loja despublicada, e não se atualiza sozinha. Com o pedido em `pending_payment` ou `expired`, ela leva à página de pagamento; no caminho inverso, a página de pagamento mostra o pedido confirmado e, das situações seguintes, leva ao acompanhamento. `GET /order-links/{token}` responde `code`, `status`, `fulfillment`, `date`, `startsAt`, `endsAt`, `items` (`id`, `productName`, `quantity`, `hasMessage`, `photoUrl`), `itemsTotalCents`, `deliveryFeeCents`, `totalCents`, `recipientName`, `isBuyerRecipient`, `neighborhood`, `history` (`status`, `at`, do mais novo ao mais antigo) e `store` (`slug`, `name`, `timezone`, `phone`, `pickupAddress`, `logoUrl`, `brandColor`). Endereço de entrega, e-mail e telefone de pessoas e texto do cartão não saem por essa rota. `neighborhood` é `null` na retirada, `pickupAddress` é `null` na entrega, e uma loja despublicada pode ter `phone` e `pickupAddress` nulos.

| HTTP e código | Quando | `details` |
|---|---|---|
| 400 `IDEMPOTENCY_KEY_REQUIRED` | Sem chave, ou chave que não é UUID | |
| 404 `NOT_FOUND` | Loja inexistente ou fora do ar, produto ou horário de outra loja, link desconhecido | |
| 409 `SLOT_FULL` | Não cabem todos os arranjos | |
| 409 `SLOT_UNAVAILABLE` | Bloqueado, data fechada, fora do prazo ou cruzado com outro | |
| 409 `PRICES_CHANGED` | Preço ou taxa diferente do visto | `priceChanges`, `feeChange`, `totalCents` |
| 409 `PRODUCT_UNAVAILABLE` | Produto fora de venda | `unavailable`, `totalCents` |
| 409 `FULFILLMENT_UNAVAILABLE` | CEP sem área ativa ou retirada desligada | |
| 409 `ORDER_EXPIRED` | O pedido da chave expirou | |
| 422 `VALIDATION_FAILED` | Campo inválido; mais de 20 arranjos vem como `TOO_MANY_UNITS` em `fields` | |
| 422 `IDEMPOTENCY_KEY_REUSED` | Chave repetida com outros dados | |
| 429 `TOO_MANY_ATTEMPTS` | Mais de 10 tentativas por hora no mesmo IP, com `Retry-After` | |
| 503 `PAYMENT_PROVIDER_UNAVAILABLE` | A página não abriu; o pedido e as vagas ficam | |

**Contrato dos pedidos no painel**, para `owner` e `staff`

| Rota | Sucesso | Erros |
|---|---|---|
| `GET /store/orders/days/{date}?page=&pageSize=` | 200, os pedidos da data em blocos de até 100 | 401; 403; 422 |
| `GET /store/orders/{id}` | 200, o detalhe com o histórico | 401; 403; 404 |
| `POST /store/orders/{id}/status`, com `{ version, status }` | 200, com o corpo do detalhe | 401; 403; 404; 409; 422 |

| HTTP e código | Quando | `details` |
|---|---|---|
| 409 `ORDER_CHANGED` | A versão enviada não é a atual | `version`, `status`, `actorName` (`null` se foi o sistema), `changedAt` |
| 409 `INVALID_STATUS_CHANGE` | Caminho fora da RN-17 para entrega ou retirada | |

`GET /me` traz o fuso da loja em `store.timezone`, usado pela web para saber qual é o dia de hoje.

### 4.2 Webhook e confirmação

**Webhook** é a chamada que o provedor faz para avisar que algo aconteceu.

```mermaid
sequenceDiagram
    participant P as Asaas
    participant A as API
    participant DB as PostgreSQL
    participant W as Worker
    P->>A: CHECKOUT_PAID
    A->>A: confere o token do cabeçalho
    A->>DB: grava evento e mensagem na mesma transação
    A-->>P: 200
    W->>DB: pega a mensagem e descobre a loja pelo mapa
    W->>P: consulta a cobrança do checkout
    P-->>W: id, valor e status
    W->>DB: trava o pedido, confirma e agenda o e-mail
```

A API só registra o evento. A decisão fica no worker, que consulta o Asaas em vez de confiar apenas no aviso. O retorno do navegador nunca confirma um pedido. `CHECKOUT_EXPIRED` e `CHECKOUT_CANCELED` atualizam o pagamento, mas as vagas só voltam no prazo de 20 minutos do pedido.

O valor da cobrança é fixo, então um valor diferente do total não deveria acontecer. Se acontecer, o pedido **não** é confirmado: ele é cancelado com o motivo registrado, o valor recebido é estornado e um alerta é gerado.

### 4.3 Expiração e pagamento atrasado

```mermaid
sequenceDiagram
    participant W as Worker
    participant P as Asaas
    participant DB as PostgreSQL
    Note over W: order.expire, 20 min após o pedido
    W->>P: o checkout foi pago?
    alt pago
        W->>DB: segue o fluxo de confirmação
    else não pago ou Asaas fora do ar
        W->>DB: trava o pedido, marca expired e devolve as vagas
    end
    Note over W: CHECKOUT_PAID chega para pedido expired
    W->>DB: trava o pedido e tenta reservar de novo
    alt horário futuro, aberto e com vaga
        W->>DB: confirmed
    else horário já começou, foi fechado ou está cheio
        W->>DB: cancelled e estorno agendado
    end
```

A consulta antes de expirar cobre o webhook perdido ou lento. Se o Asaas estiver fora, o pedido expira mesmo assim, e um pagamento que apareça depois segue o segundo caminho.

A recuperação exige que o horário ainda não tenha começado, no fuso da loja. A antecedência mínima não é conferida de novo, porque foi respeitada no momento da compra.

### 4.4 Cancelamento e estorno

```mermaid
sequenceDiagram
    participant O as Owner
    participant A as API
    participant DB as PostgreSQL
    participant W as Worker
    participant P as Asaas
    O->>A: cancela o pedido (com a versão que viu na tela)
    A->>DB: cancelled, refund_pending e payment.refund<br/>(devolve vagas só se estava confirmed)
    A-->>O: cancelado, estorno solicitado
    W->>P: já existe estorno desta cobrança?
    W->>P: se não existe, solicita o estorno
    alt aceito
        P->>A: PAYMENT_REFUNDED
        W->>DB: refunded
    else recusado
        W->>DB: refund_failed, visível ao owner
    end
```

O pagamento só vira `refunded` com a confirmação do provedor. A recusa pode vir na resposta, como saldo insuficiente, ou depois, em `PAYMENT_REFUND_DENIED`. O `owner` pode tentar de novo.

### 4.5 Concorrência entre fluxos

Expiração, confirmação e cancelamento podem disputar o mesmo pedido. Todos travam **primeiro o pedido, depois o horário**, conferem o status atual e só então agem. No checkout, o horário vem antes, mas o pedido ainda não é visível para ninguém. O campo `holds_capacity` garante que as vagas voltem uma única vez.

### 4.6 Marca da loja e telas de compra

- Cada loja tem a própria logo e uma cor, escolhida entre 8, em Configurações. A tabela `tenants` guarda o ID da foto e o nome da cor, e a web transforma o nome em cor. As duas valem da vitrine ao acompanhamento, e do Florize fica só o texto "Feito com Florize" no rodapé.
- A logo usa o envio das fotos de produto. Cada foto tem uma cópia de até 480 px, criada no navegador, usada na logo e nas listas.
- A partir de 900 px de largura, as telas de compra, do arranjo ao acompanhamento, têm duas colunas, com o resumo ao lado; abaixo disso, uma.

## 5. Outbox e worker

O **transactional outbox** grava o trabalho pendente em uma tabela, na mesma transação da mudança de negócio. Ou os dois são salvos, ou nenhum ([ADR 0007](ADR/0007-postgres-outbox.md)).

O worker:

1. pega um lote com `FOR UPDATE SKIP LOCKED`, que pula linhas já em uso por outro processo;
2. marca `locked_until` e encerra a transação;
3. executa a tarefa e registra o resultado;
4. em caso de erro, tenta de novo com espera crescente;
5. após o limite de tentativas, marca `dead_at` e gera um alerta.

Os e-mails de um pedido são duas tarefas. `order.confirmed_email` é agendada na transação que confirma o pedido, e `order.dispatched_email` na que o marca como saído para entrega. A tarefa guarda só o ID do pedido: o worker lê o pedido e refaz o link na hora de enviar, com o primeiro endereço de `WEB_ORIGIN`. Os dois vão só para o comprador, e um pedido já cancelado não recebe nenhum.

A entrega é **ao menos uma vez**: uma mensagem pode ser executada em duplicidade. Por isso, todo consumidor confere o estado atual antes de agir. O `locked_until` precisa ser maior que o tempo limite das chamadas externas.

## 6. Isolamento entre lojas

- **De onde vem a loja:** no painel, do vínculo do usuário autenticado; na vitrine, do slug; no worker, da mensagem ou do mapa de checkouts. Nunca do corpo da requisição.
- **Primeira barreira:** filtro explícito por `tenant_id` nos repositórios.
- **Segunda barreira:** Row-Level Security, regra do PostgreSQL que filtra linhas por loja. O contexto vale por transação; sem contexto, a consulta retorna zero linhas.
- **Terceira barreira:** chave estrangeira composta `(tenant_id, id)`. O PostgreSQL ignora a RLS ao verificar chaves estrangeiras; sem ela, um pedido poderia apontar para o produto de outra loja.
- **Exceções:** tabelas globais e técnicas não têm RLS e só são acessadas por módulos específicos.

Um recurso de outra loja responde 404, para não revelar que existe. Detalhes no [ADR 0003](ADR/0003-multi-tenancy.md).

## 7. Falhas e comportamento esperado

| Falha | O que acontece |
|---|---|
| Asaas fora no checkout | O pedido fica pendente. Repetir a mesma chave nos primeiros 5 minutos tenta de novo; depois, ele expira |
| Webhook duplicado | O ID do evento já existe. Responde 200 e nada muda |
| Webhook atrasado | Se o pedido expirou, tenta recuperar a vaga ou estorna |
| Webhook antes da gravação do checkout | O worker não encontra o mapa e tenta mais tarde |
| Evento de checkout órfão | Nunca haverá mapa. Após o limite de tentativas, é marcado como não associado. Só `CHECKOUT_PAID` gera alerta |
| Fila do webhook pausada (15 falhas seguidas) | A consulta antes de expirar ainda confirma os pagos. Confirmações de estorno esperam a fila ser reativada, em até 14 dias |
| Api cai antes da transação 1 terminar | Nada foi salvo. O cliente repete |
| Api cai entre a transação 1 e a criação do checkout | O pedido existe sem pagamento. A mesma chave continua de onde parou, ou ele expira |
| Api cai entre a criação do checkout e a transação 2 | Sobra um checkout órfão. É inofensivo: a URL nunca chegou ao cliente e expira em 15 min |
| Api cai antes de responder ao webhook | O Asaas reenvia. Se o evento já foi gravado, é tratado como duplicado |
| Worker cai com uma mensagem em mãos | O `locked_until` vence e a mensagem é retomada |
| Worker cai após pedir o estorno | Ao retomar, consulta os estornos antes de pedir outro |
| Worker parado | A vitrine continua, mas nada confirma nem expira. As vagas ficam presas até ele voltar |
| ViaCEP lento ou fora | O cliente digita o endereço e a compra continua. Taxa e atendimento não dependem dele |
| E-mail falha | O pedido não é afetado. Há novas tentativas e, em caso raro, um e-mail duplicado |
| Banco fora | O sistema para. O webhook responde erro e o Asaas reenvia |

## 8. Segurança

- **Equipe:** senha com Argon2id e sessão guardada no PostgreSQL, com token aleatório em cookie `HttpOnly`. Sessão, vínculo e papel são conferidos a cada requisição, então sair ou remover alguém vale na hora ([ADR 0006](ADR/0006-authentication.md)).
- **Cliente:** não tem login. Acessa o pedido por um link com token impossível de adivinhar na prática; o banco guarda só o hash.
- **Webhook:** token comparado em tempo constante, para que o tempo de resposta não ajude a adivinhá-lo.
- **Dados pessoais:** CPF e dados bancários ficam no Asaas. Logs e eventos de pagamento não guardam dados pessoais.
- **Abuso:** limite de tentativas em login, recuperação de senha e checkout. No checkout, também evita que alguém prenda vagas sem pagar.
- **Banco:** o usuário da aplicação não é dono das tabelas; as migrations usam outro usuário.

## 9. Observabilidade mínima

Os logs serão estruturados, com um ID de correlação que segue da requisição até a mensagem da outbox. Os sinais principais:

| Sinal | O que revela |
|---|---|
| Idade da mensagem vencida mais antiga | Worker parado ou atrasado |
| Mensagens com `dead_at` | Trabalho que exige uma pessoa |
| Pedidos pagos descobertos só na expiração | Webhook com problema |
| Estornos em `refund_failed` ou há muito tempo em `refund_pending` | Dinheiro do cliente sem solução |
| Tempo de resposta e erros da API e do webhook | Metas RNF-01 e RNF-02 |

Os limites de alerta serão definidos com o sistema rodando.

## 10. Limites conhecidos e quando evoluir

| Limite da v1.0 | Gatilho | Evolução |
|---|---|---|
| Uma instância da api, com limite de tentativas em memória | Precisar de 2+ instâncias | Redis para compartilhar os contadores |
| Um worker, consultando a tabela em intervalos | Atraso constante na outbox | Mais workers, já suportados por `SKIP LOCKED`; na v1.1, consumidores separados |
| Banco em uma única zona | Uso com lojas reais | Réplica em outra zona |
| Uma conta Asaas em sandbox | Cobrar de verdade | Repasse por loja ([ADR 0005](ADR/0005-payments-asaas.md)) |
| Uma máquina só para todos os processos ([ADR 0010](ADR/0010-ec2-hosting.md)) | Precisar de 2+ instâncias ou de deploy sem indisponibilidade | ECS Fargate com balanceador. Com a máquina parada, o webhook falha e a fila do Asaas pausa |

## 11. Próximas versões

- **v1.1, mensageria:** o worker passará a publicar as mensagens da outbox no RabbitMQ, e consumidores separados cuidarão de e-mails e pagamentos. Os agendamentos, como `order.expire`, continuam no PostgreSQL ([ADR 0009](ADR/0009-rabbitmq-messaging.md)).
- **v1.2, tempo real:** cada instância da api receberá os eventos do pedido pelo RabbitMQ e os enviará às telas conectadas a ela, com Socket.IO. O evento só avisa que algo mudou; a API continua sendo a fonte da verdade.
- **v1.3, assistente de IA:** será um módulo novo, com ferramentas só de leitura que chamam os serviços existentes. Herda o mesmo contexto de loja e o mesmo isolamento.

## 12. Pontos em aberto

| Ponto | Quando resolver |
|---|---|
| Tentativas e tempos de espera da outbox | Valor inicial: 10 tentativas, com espera que dobra a partir de 30 s. Revisão nas etapas 5 e 6, com testes |
| Limites dos alertas | Etapa 8, com o sistema rodando |
| Se o sandbox envia `CHECKOUT_PAID` e se o aviso de estorno identifica o checkout | Etapa 6 |
| Endereço interno da api para o servidor do Next.js e entrega das fotos | Etapa 8 |
| Prazo de retenção de dados pessoais | Antes de qualquer uso real |
