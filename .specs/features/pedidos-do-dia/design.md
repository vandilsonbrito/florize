# Pedidos do dia Design

**Spec**: `.specs/features/pedidos-do-dia/spec.md`
**Status**: Approved
**Approved**: 2027-01-01 - user: "sim"

Vale para a primeira entrega da spec: confirmar o pagamento na simulação, lista do dia, detalhe e avanço da situação. **Nenhum serviço pago e nenhuma dependência nova.** Uma migration acrescenta uma coluna.

---

## Architecture Overview

```mermaid
graph LR
    C[Página de pagamento] -->|simular aprovação| A[api: orders]
    P[Painel: Pedidos] -->|ler o dia, ler um, avançar| A
    A -->|trava o pedido, grava situação e histórico| DB[(PostgreSQL)]
    W[worker: order.expire] -->|trava o mesmo pedido| DB
```

Toda mudança de situação segue o mesmo caminho: trava o pedido, confere a situação, grava a nova com `version + 1` e um registro no histórico, tudo em uma transação.

## Options and Recommendations

### 1. Como perceber uma tela antiga

- **Escolhido: coluna `version`.** A tela devolve a versão que leu; diferente da atual, a api recusa. É o desenho já registrado em `DATABASE_DESIGN.md`.
- Comparar só a situação: não exige coluna, mas deixa passar mudanças que não alteram a situação, como o estorno.

### 2. Onde fica a confirmação

- **Escolhido: um caso de uso `ConfirmOrder` em `orders`**, chamado agora pela rota da simulação e depois pelo aviso do Asaas. O botão só existe na simulação; a regra é uma só.
- Confirmar dentro do provedor simulado: esconderia a regra em um arquivo que sai quando o Asaas entrar.

### 3. Quem agrupa e soma o dia

- **Escolhido: a web, com funções puras e testadas.** Ela já carrega todos os pedidos da data, e os filtros trocam sem ir à api.
- A api entregar o resumo pronto: seriam duas consultas que podem discordar entre si.

## Code Reuse Analysis

| O que existe | Uso |
|---|---|
| `OrderRepository.lockStatus` e `addHistory` | Base de toda mudança de situação. `addHistory` passa a aceitar o autor |
| `useList` (web) | Carrega a data em blocos de 100 até o fim |
| `getNextOrderStep`, `StatusBadge`, `Timeline`, `FilterGroup`, `CapacityIndicator`, `Table`, `ScreenState`, toast | Telas do painel. Os textos do botão mudam entre lista e detalhe |
| `GET /store/schedule/days/{date}` | Vagas livres da tela de dia sem pedidos |
| `ChangeLogInterceptor`, `idPipe`, `dayParamsSchema` | Rotas do painel |
| `clearCart` e as chaves de dados e horário | Limpeza depois da confirmação |

## Components

### Confirmar o pedido (api)

- **Onde:** `apps/api/src/orders/application/confirm-order.ts`
- `execute(tenantId, orderId)`: trava o pedido. Se já está em `confirmed` ou depois, devolve sucesso sem gravar. Se está em `pending_payment`, com página de pagamento dentro do prazo, grava pedido, pagamento e histórico. Senão, `ConflictError('ORDER_EXPIRED')`.
- As vagas não mudam: o pedido já as ocupava.
- A rota da simulação fica em `order-links.controller.ts` e chama `SimulatePayment`, que responde 404 antes de qualquer leitura quando `PAYMENT_PROVIDER` não é `simulated`.

### Ler e avançar (api)

- **Onde:** `read-day-orders.ts`, `read-order.ts` e `advance-order.ts` em `orders/application`, com `store-orders.controller.ts`.
- `domain/next-status.ts` guarda os caminhos da RN-17 para entrega e retirada. É a única lista deles na api.
- `AdvanceOrder` trava o pedido, compara a versão e depois o caminho. Versão diferente: `ORDER_CHANGED`, com a última mudança do histórico. Caminho fora do diagrama: `INVALID_STATUS_CHANGE`.

### Painel (web)

- **Onde:** `apps/web/src/app/painel/pedidos/`. A data vai no endereço, em `?data=2027-05-07`; sem ela, é hoje no fuso da loja.
- `day-orders.ts` tem as funções puras: agrupar por horário, ordenar, contar por filtro e somar o que preparar.
- O detalhe é `pedidos/[id]/page.tsx`, lido no servidor. Depois de um `ORDER_CHANGED`, a tela busca o pedido de novo e mostra o aviso e a linha do tempo da captura.

### Contrato HTTP

| Rota | Quem | Sucesso | Erro |
|---|---|---|---|
| `POST /order-links/{token}/simulated-payment` | quem tem o link | 200, com o mesmo corpo de `GET .../payment` | 404; 409 `ORDER_EXPIRED` |
| `GET /order-links/{token}/payment` | quem tem o link | 200, agora também com `code` e qualquer situação | 404 |
| `GET /me` | sessão | `store` ganha `timezone` | como hoje |
| `GET /store/orders/days/{date}?page=1&pageSize=100` | `staff` e `owner` | 200 | 401; 403; 422 |
| `GET /store/orders/{id}` | `staff` e `owner` | 200 | 401; 403; 404 |
| `POST /store/orders/{id}/status` | `staff` e `owner` | 200, com o corpo do detalhe | 401; 403; 404; 409; 422 |

Lista, com `items` em ordem de criação para os blocos não se repetirem:

```json
{
  "items": [{
    "id": "018f...", "code": "1036", "version": 3, "status": "in_preparation", "units": 2,
    "fulfillment": "delivery", "recipientName": "Paulo Reis", "neighborhood": "Centro",
    "reservationEndsAt": "2027-05-06T16:32:00.000Z",
    "items": [{ "productId": "018f...", "productName": "Buquê de astromélias", "quantity": 2, "hasMessage": true }],
    "slot": { "id": "018f...", "startsAt": "08:00", "endsAt": "10:00", "capacity": 6, "reserved": 6 }
  }],
  "page": 1, "pageSize": 100, "totalItems": 1
}
```

Detalhe:

```json
{
  "id": "018f...", "code": "1042", "version": 2, "status": "confirmed",
  "date": "2027-05-07", "startsAt": "10:00", "endsAt": "12:00", "fulfillment": "delivery",
  "reservationEndsAt": "2027-05-06T16:32:00.000Z",
  "items": [{ "id": "018f...", "productName": "Zínias do campo", "unitPriceCents": 11900, "quantity": 1, "message": null, "photoUrl": "https://..." }],
  "itemsTotalCents": 30800, "deliveryFeeCents": 1800, "totalCents": 32600,
  "recipient": { "name": "Célia Nogueira", "phone": null },
  "buyer": { "name": "Rafael Nogueira", "phone": "41900000142", "email": "rafael@exemplo.com" },
  "address": { "cep": "80420000", "street": "Rua Fictícia", "number": "85", "complement": "ap. 32", "neighborhood": "Batel", "city": "Curitiba" },
  "history": [{ "status": "confirmed", "at": "2027-05-06T16:15:00.000Z", "actorName": null }]
}
```

Avançar: `{ "version": 2, "status": "in_preparation" }`.

| 409 | Quando | `details` |
|---|---|---|
| `ORDER_CHANGED` | A versão enviada não é a atual | `{ version, status, actorName, changedAt }`; `actorName` é `null` quando foi o sistema |
| `INVALID_STATUS_CHANGE` | Caminho fora da RN-17 para aquela forma de receber | nenhum |

- `history` vem da mais recente para a mais antiga. `address` e `neighborhood` são `null` na retirada.
- `photoUrl` é a foto atual do produto, ou `null`. Nome e preço são os gravados na compra.
- Na tela, o valor do item é preço vezes quantidade.

## Data Models

Migration `20270101000000_order_version`: `orders.version INTEGER NOT NULL DEFAULT 1`, com `CHECK (version > 0)` e permissão de alterar só essa coluna nova para a aplicação. Expirar, confirmar e avançar somam 1. Os pedidos existentes ficam com 1.

`order_status_history` já aceita autor. O nome vem de `users`, então quem saiu da equipe continua no histórico.

## Error Handling Strategy

| Falha | O que a pessoa vê |
|---|---|
| Um bloco da lista não chega | Tela de erro com "Tentar de novo", sem totais parciais |
| Busca falha depois de uma carga boa | Tela de erro com a hora da última carga |
| Outra pessoa mudou o pedido | Aviso com quem, o quê e quando, e a situação atual |
| Avanço sem resposta | A situação anterior fica, com aviso de que a mudança não foi aplicada |
| Simulação falha | A espera continua, com aviso |

## Risks & Concerns

| Risco | Como é tratado |
|---|---|
| Confirmar e expirar ao mesmo tempo | Os dois travam o pedido primeiro; quem chega depois encontra outra situação (PEDI-111) |
| A simulação confirmar pedido em uma loja com pagamento real | 404 quando o provedor não é o simulado, com teste (PEDI-108) |
| Limpar o carrinho novo de quem reabre a página | Uma marca no navegador, por pedido, guarda que a limpeza já foi feita (PEDI-114) |
| Nome, endereço ou mensagem no log | Só IDs, com teste (PEDI-33) |

## Tech Decisions

| Decisão | Motivo |
|---|---|
| A lista usa página e tamanho, como áreas e bloqueios | `useList` já lê assim |
| A resposta do avanço é o detalhe inteiro | A lista usa só situação e versão; uma resposta serve às duas telas |
| Sem atualização automática da lista | Tempo real é da v1.2 |
