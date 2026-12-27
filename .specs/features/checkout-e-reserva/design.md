# Checkout e reserva Design

**Spec**: `.specs/features/checkout-e-reserva/spec.md`
**Status**: Approved
**Approved**: 2026-12-26 - user: "Sim, continue"

Segue `docs/architecture/ENGINEERING_GUIDE.md` (AD-032) e as seções 4 a 7 de `DATABASE_DESIGN.md`. O plano vem da leitura do código em 26/12/2026; nada foi executado.

**Nenhum serviço pago e nenhuma dependência nova.** Duas migrations criam sete tabelas.

---

## Architecture Overview

```mermaid
sequenceDiagram
  participant C as Cliente
  participant A as Api
  participant B as Banco
  participant P as Pagamento simulado
  participant W as Worker
  C->>A: POST orders + Idempotency-Key
  A->>B: procura a chave
  A->>B: Transação 1: confere valores, ocupa vagas, grava pedido e tarefa de 20 min
  A->>P: cria a página (até 10 s)
  A->>B: Transação 2: trava o pedido e grava o pagamento
  A-->>C: endereço da página de pagamento
  W->>P: aos 20 min, foi pago?
  W->>B: trava o pedido, marca expired e devolve as vagas
```

| Parte | O que ganha |
|---|---|
| `orders` (novo) | Criar, repetir, expirar e mostrar o pedido |
| `payments` (novo) | Porta `PaymentProvider`, provedor simulado e tabelas do pagamento |
| `scheduling` | Diz por que recusou; aceita procurar o primeiro horário depois de outro |
| `catalog` | Entrega ao pedido nome, preço e situação dos produtos |
| Web | Etapa de dados, aviso na escolha de horário e página de pagamento |

---

## Options and Recommendations

### 1. Como responder à repetição da mesma compra

| Opção | A favor | Contra |
|---|---|---|
| **A. Procurar a chave antes e, em qualquer recusa, procurar de novo (recomendada)** | Uma regra só cobre clique duplo, última vaga, chave repetida no banco e limite de tentativas | Uma leitura a mais em cada recusa |
| B. Travar a chave no início | Uma tentativa por vez | Mais uma trava, e a segunda espera a chamada de rede da primeira |

### 2. Onde o provedor simulado guarda o estado

| Opção | A favor | Contra |
|---|---|---|
| **A. Não guarda: sempre responde "não pago" (recomendada)** | Nenhuma tabela só para simular. Os testes trocam o provedor por um com respostas escolhidas | Na demonstração, todo pedido expira até a feature do Asaas |
| B. Tabela com botão "Pagar" | A demonstração pagaria | Sem a confirmação, que é de `pagamento-asaas`, o botão não faria nada |

### 3. Número do pedido

| Opção | A favor | Contra |
|---|---|---|
| **A. Sequencial por loja, a partir de 1001 (recomendada)** | Igual às telas ("Pedido 1036") e fácil de ditar | O comprador estima quantos pedidos a loja teve. Pedidos da mesma loja fazem fila por milissegundos |
| B. Sorteado | Não revela volume | Pode repetir e pedir nova tentativa |

---

## Code Reuse Analysis

### Existing Components to Leverage

| Component | Location | How to Use |
|---|---|---|
| Reserva e devolução | `apps/api/src/scheduling/application/reservations.ts` | `reserve` e `release`, na transação do pedido |
| Taxa e retirada | `apps/api/src/scheduling/application/delivery-lookup.ts` | `lookup(tx, cep)`, exportado |
| Disponibilidade | `apps/api/src/scheduling/domain/availability.ts` | Separa horário cheio de não disponível |
| Limite de tentativas | `apps/api/src/shared/rate-limit/attempt-limiter.ts` | 10 por hora, só pelo IP |
| Link secreto | `apps/api/src/shared/links/link-token.ts` | Nova finalidade `order` (AD-038) |
| Outbox | `apps/api/src/shared/outbox/` | Tarefa `order.expire`, com hora marcada |
| Carrinho e escolha | `apps/web/src/lib/cart/`, `apps/web/src/lib/time-choice.ts` | A escolha passa a guardar início e fim do horário |
| `PaymentDeadline`, `ScreenState`, `StatusBadge`, `Alert`, `Field`, `CheckoutSteps` | `apps/web/src/components/` | Como estão |

### Integration Points

| System | Integration Method |
|---|---|
| `pagamento-asaas` | Troca o provedor, confirma o pedido e completa a tabela `payments` |
| `acompanhamento` | Usa o mesmo link secreto e a tabela `order_links` |

---

## Components

### Criar o pedido (api)

- **Purpose**: transformar uma compra em um pedido com vagas, uma vez só.
- **Location**: `apps/api/src/orders/application/`
- **Interfaces**:
  - `PlaceOrder.execute(slug, key, ip, request): Promise<{ token, paymentUrl }>`: repetição, limite, criação e pagamento
  - `CreateOrder.execute(tenantId, key, request): Promise<PlacedOrder>`: a transação 1
  - `OpenPayment.execute(order): Promise<string>`: chamada ao provedor e transação 2
- **Dependencies**: `catalog`, `scheduling`, `payments`, `tenants`

Ordem dentro da transação 1: produtos e taxa, comparação com o que o cliente viu, vagas, número, pedido, itens, histórico, link e tarefa. As leituras vêm antes para a linha do horário ficar travada pelo menor tempo.

A rota é pública e procura a loja pelo endereço, publicada ou não. Um pedido já feito responde à repetição mesmo com a loja despublicada; um pedido novo recebe 404.

### Expirar o pedido (worker e api)

- **Purpose**: devolver as vagas uma única vez.
- **Location**: `apps/api/src/orders/application/expire-order.ts`
- **Interfaces**: `execute(tenantId, orderId): Promise<void>`, usado pela tarefa aos 20 minutos e pela repetição depois dos 5 minutos sem página
- Se o provedor diz que foi pago, nada muda e um log registra o caso. `pagamento-asaas` põe a confirmação nesse ponto.

### Pagamento (api e worker)

- **Purpose**: abrir, consultar e cancelar a página de pagamento.
- **Location**: `apps/api/src/payments/`
- **Interfaces**:
  - `PaymentProvider.createCheckout({ amountCents, code, minutes, returnUrl }): Promise<{ id, url }>`
  - `PaymentProvider.isPaid(id): Promise<boolean>` e `PaymentProvider.cancel(id): Promise<void>`
- O provedor simulado devolve como `url` o próprio `returnUrl`: `/loja/[slug]/pagamento/[token]`.

`PAYMENT_PROVIDER` não tem valor padrão e, por enquanto, só aceita `simulated`. Sem ela, a api e o worker não iniciam. A página diz "Pagamento simulado. Nada será cobrado."

### Prazo da página

`minutos = min(15, parte inteira dos minutos restantes da reserva - 5)`. Com menos de 10, a página não é criada: o pedido expira na hora.

### Contrato HTTP

| Rota | Quem | Sucesso | Erro |
|---|---|---|---|
| `POST /stores/{slug}/orders` | qualquer pessoa | 201, também na repetição | 400; 404; 409; 422; 429; 503 |
| `GET /order-links/{token}/payment` | quem tem o link | 200 | 404 |
| `GET /stores/{slug}/availability?...&after=2027-05-07T10:00` | qualquer pessoa | já existe; `after` é opcional | 404; 422 |

```json
{
  "items": [{ "productId": "018f...", "quantity": 2, "message": "Parabéns", "seenPriceCents": 15400 }],
  "slot": { "windowId": "018f...", "date": "2027-05-07" },
  "fulfillment": "delivery",
  "seenFeeCents": 1800,
  "buyer": { "name": "Rafael Nogueira", "email": "rafael@exemplo.com", "phone": "41900000142" },
  "recipient": { "name": "Célia Nogueira", "phone": null },
  "address": { "cep": "80420000", "street": "Rua Fictícia", "number": "85", "complement": null, "neighborhood": "Batel", "city": "Curitiba" }
}
```

```json
{ "paymentUrl": "https://.../loja/casa-jacinta/pagamento/Zk3..." }
```

```json
{
  "status": "pending_payment", "isSimulated": true, "totalCents": 32600,
  "paymentEndsAt": "2027-05-06T16:27:00.000Z", "reservationEndsAt": "2027-05-06T16:32:00.000Z",
  "serverNow": "2027-05-06T16:12:00.000Z",
  "store": { "id": "018f...", "slug": "casa-jacinta", "name": "Casa Jacinta", "timezone": "America/Sao_Paulo" }
}
```

`GET /stores/{slug}`, que já existe, passa a responder também `isPaymentSimulated`, com o que a configuração diz do provedor (AD-055):

```json
{ "id": "018f...", "name": "Casa Jacinta", "phone": "41999990000", "pickupAddress": null, "isDeliveryOffered": true, "isPaymentSimulated": true }
```

- `recipient: null` quer dizer que o comprador recebe ou retira. `address` é `null` na retirada.
- Na primeira entrega (só a reserva), a resposta do `POST` traz `token`; `paymentUrl` entra com o pagamento, no lugar dele.
- `paymentEndsAt` é `null` enquanto o pedido não tem página de pagamento.
- `after` faz `firstAvailable` ignorar os horários até aquele, e o grupo de dias mostrado acompanha.

| 409 | Quando | `details` |
|---|---|---|
| `SLOT_FULL` | Não cabem todos os arranjos | nenhum |
| `SLOT_UNAVAILABLE` | Bloqueado, data fechada, fora do prazo ou cruzado com outro | nenhum |
| `PRICES_CHANGED` | Preço ou taxa diferente do visto | `{ priceChanges: [{ productId, name, seenPriceCents, priceCents }], feeChange: { seenFeeCents, feeCents } \| null, totalCents }` |
| `PRODUCT_UNAVAILABLE` | Produto fora de venda | `{ unavailable: [{ productId, name }], totalCents }`, com o total sem eles |
| `FULFILLMENT_UNAVAILABLE` | CEP sem área ativa ou forma de receber desligada | nenhum |
| `ORDER_EXPIRED` | A chave é de um pedido expirado | nenhum |

Com produto fora de venda e valor mudado ao mesmo tempo, a resposta é `PRODUCT_UNAVAILABLE`. `priceChanges` pode vir vazio, quando só a taxa mudou. Um produto em duas linhas do carrinho pode aparecer duas vezes, e a tela mostra uma.

### Etapa de dados (web)

- **Location**: `apps/web/src/app/loja/[slug]/dados/`
- Os dados digitados ficam no `sessionStorage` da loja.
- A chave da compra é guardada junto do conteúdo enviado. Conteúdo igual repete a chave; qualquer mudança cria outra.
- Recusas: horário leva a `/horario?aviso=...&depois=...`; valores e produtos aparecem na própria etapa.

### Página de pagamento (web)

- **Location**: `apps/web/src/app/(pagamento)/loja/[slug]/pagamento/[token]/`
- O grupo de rotas `(pagamento)` não muda o endereço. Ele evita o layout da vitrine, que responde 404 com a loja despublicada.
- Mostra o prazo enquanto o pedido espera e, só quando o servidor diz `expired`, a tela da captura. Consulta de novo a cada 10 segundos.

---

## Data Models

| Tabela | Colunas próprias | Observação |
|---|---|---|
| `orders` | `slot_id`, `code`, `status`, `units`, `holds_capacity`, `idempotency_key`, `request_hash`, `fulfillment_type`, três totais, comprador, destinatário, `is_buyer_recipient`, endereço, `created_at`, `reservation_ends_at` | RLS. `request_hash` é o SHA-256 do pedido recebido |
| `order_items` | `product_id`, `product_name`, `unit_price_cents`, `quantity`, `message` | RLS |
| `order_status_history` | `from_status`, `to_status`, `actor_user_id`, `created_at` | RLS, só inserção |
| `order_counters` | `last_code` | RLS, uma linha por loja |
| `order_links` | `token_hash`, `order_id` | Sem RLS, exceção já aprovada na AD-032 |
| `payments` | `order_id` único, `amount_cents`, `status`, `checkout_url`, `checkout_expires_at` | RLS. As colunas de valor recebido ficam para `pagamento-asaas` |
| `provider_checkouts` | `provider_checkout_id`, `order_id` | Sem RLS, já prevista no `check-rls` |

`version` e `cancellation_reason` ficam para as specs que as usam.

---

## Execution Model

| Onda | Quem constrói | O quê |
|---|---|---|
| 1 | Fases 1 e 2 (api), em sequência, e fase 3 (telas), ao mesmo tempo | A tela usa uma api falsa com o contrato acima |
| 2 | Fase 4 | Jornada com tudo real, acessibilidade e verificação |

Três pull requests para a `develop`: a reserva; o pagamento simulado e o prazo; as telas, com o fechamento.

---

## Error Handling Strategy

| Error Scenario | Handling | User Impact |
|---|---|---|
| Provedor falha ou passa de 10 s | 503 `PAYMENT_PROVIDER_UNAVAILABLE`; pedido e vagas ficam | "O pagamento não abriu", com nova tentativa |
| Repetição depois de 5 minutos sem página | Expira e responde 409 | Volta aos horários: "nada foi cobrado" |
| Página pronta para pedido que já expirou | Cancela a página no provedor | O mesmo 409 |
| Cancelar no provedor falha | Log; a página não foi entregue a ninguém | Nenhum |
| Limite de tentativas | 429 com `Retry-After` | Quando tentar de novo |
| Situação do pagamento não carrega | Mantém a última e oferece nova tentativa | Aviso na página |

---

## Risks & Concerns

| Concern | Location (file:line) | Impact | Mitigation |
|---|---|---|---|
| 50 compras fazem fila com limite de 2 s por consulta | `apps/api/src/shared/database/database.service.ts` | Uma compra que espera demais vira erro 500 em vez de 409 | Leituras antes da trava. O teste exige 40 respostas 409, em três rodadas |
| O limite de tentativas fica na memória | `apps/api/src/shared/rate-limit/attempt-limiter.ts` | Reiniciar a api zera a contagem | Aceito enquanto houver uma api, como no login |
| O token do pedido no endereço | `apps/web/src/proxy.ts` | Iria para o log em uma falha | A rota entra em `PATHS_WITH_TOKEN`, com teste |
| `SLOT_UNAVAILABLE` passa a ser dois códigos | `apps/api/src/scheduling/application/reservations.ts` | Testes da agenda esperam o código antigo para horário cheio | Eles passam a exigir `SLOT_FULL`, mais preciso |
| Configurações travam a linha da loja | `apps/api/src/tenants/store.repository.ts` | Disputa com as compras | O contador fica em tabela própria, e a compra não trava a loja |
| Produto muda entre a leitura e a gravação | `apps/api/src/catalog/` | Pedido com o preço de um instante antes | É o preço que o cliente viu; aceito |

---

## Tech Decisions

| Decision | Choice | Rationale |
|---|---|---|
| Teste de mutação da reserva (AD-011) | Defeitos plantados à mão no SQL e no prazo, cada um reprovado por um teste | A regra está em SQL, que ferramentas de mutação não alteram por dentro. Evita uma dependência |
| Abertura do link | Só pelo token; o endereço da loja no link não é conferido | Concilia CHEC-70 com PAGA-117: o link sobrevive à troca de endereço |
| Fim da reserva de quem expira antes | `reservation_ends_at` recebe a hora da expiração | A tela mostra a hora verdadeira |
