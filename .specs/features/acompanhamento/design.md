# Acompanhamento do pedido Design

**Spec**: `.specs/features/acompanhamento/spec.md`
**Status**: Approved
**Approved**: 2027-01-02 - user: "sim, aprovo o plano"

Vale para a primeira entrega da spec. **Nenhum serviço pago, nenhuma dependência nova e nenhuma migration.**

---

## Architecture Overview

```mermaid
graph LR
    C[Página do pedido] -->|ler pelo token| A[api: orders]
    P[Página de pagamento] -->|ler pelo token| A
    S[Confirmar ou avançar o pedido] -->|na mesma transação| O[(outbox_messages)]
    O --> W[worker: notifications]
    W -->|lê o pedido na hora do envio| A2[orders: OrderEmails]
    W -->|SMTP| M[E-mail do comprador]
```

A tarefa guarda só o ID do pedido. O worker lê o pedido e refaz o link na hora de enviar, como já faz com o convite e a troca de senha.

## Options and Recommendations

### 1. De onde a página lê o pedido

- **Escolhido: rota nova `GET /order-links/{token}`**, só com o que a página mostra. Endereço de entrega, e-mail e telefone de pessoas e texto do cartão não saem da api.
- Reaproveitar o detalhe do painel e esconder na tela: os dados pessoais iriam para o navegador de quem tem o link.

### 2. Quem decide a tela depois do pagamento

- **Escolhido: o servidor da web.** Quando a espera vê outra situação, a página pede ao servidor para se montar de novo. Ele mostra o pedido confirmado ou leva ao acompanhamento. É um caminho só, na abertura e na mudança.
- Decidir também no navegador: seriam duas cópias da regra.

### 3. Uma tarefa de e-mail ou duas

- **Escolhido: dois tipos, `order.confirmed_email` e `order.dispatched_email`, com um arquivo de tarefa cada**, como os dois e-mails que já existem.
- Um tipo só que olha a situação na hora do envio: se a loja avançar rápido, o cliente receberia duas vezes o mesmo aviso.

## Code Reuse Analysis

| O que existe | Uso |
|---|---|
| `OutboxService`, `OutboxRunner`, `EmailSender` | Fila, novas tentativas, desistência com alerta e envio. Nada muda neles |
| `createLinkToken`, `hashLinkToken`, `OrderRepository.findLink` | Link do pedido |
| `inOneLine`, em `invitation-email.task.ts` | Nomes escritos por pessoas dentro do e-mail. Passa para um arquivo de `notifications` |
| `OrderPanelRepository.find` e `listHistory`, `Reservations.findTime`, `OrderProductsService.findPhotoUrls` | Leitura do pedido |
| `buildOrderTimeline`, `ORDER_STEP_ICONS`, `Timeline`, `StatusBadge`, `Photo`, `ScreenState`, `Loading`, `Alert` | Telas |
| `formatLongDate`, `formatRecentMoment`, `todayIn`, `whatsappAddress` | Textos. `whatsappAddress` ganha a mensagem pronta e vai para `lib` |

## Components

### Ler o pedido pelo link (api)

- **Onde:** `apps/api/src/orders/application/read-order-tracking.ts`, com a rota em `order-links.controller.ts`.
- Acha o link pelo hash do token, lê o pedido dentro da loja e devolve o contrato abaixo. Token desconhecido: `NotFoundError`.
- `StoresService.findContact(tenantId)` dá nome, endereço da loja, telefone e endereço de retirada atuais, com a loja publicada ou não.
- `GET /order-links/{token}/payment` ganha `buyerEmail`, com parte escondida (AD-063), que só a tela de pedido confirmado mostra.

### E-mails (api e worker)

- `ConfirmOrder` e `AdvanceOrder` chamam `OutboxService.add` na transação que muda a situação. Avançar só agenda quando o destino é `out_for_delivery`.
- `OrderEmails.find(tenantId, orderId)`, exportado por `orders` em um módulo leve, como o da expiração, devolve o que os e-mails escrevem, ou `null` com o pedido em `cancelled`.
- **Onde:** `notifications/order-confirmed-email.task.ts` e `notifications/order-dispatched-email.task.ts`. O link usa o primeiro endereço de `WEB_ORIGIN`.

Confirmação, com o assunto `Pedido 1042 confirmado na Casa Jacinta`:

```text
Seu pedido 1042 na Casa Jacinta está confirmado.

1 × Buquê de astromélias
1 × Zínias do campo

Entrega: sexta, 7 de maio, entre 10h e 12h
Total pago: R$ 326,00

Para acompanhar o pedido, abra este link:
https://.../pedido/...
```

Na retirada, a linha é `Retirada: sexta, 7 de maio, entre 10h e 12h`, seguida do endereço da loja.

Saída para entrega, com o assunto `Seu pedido 1042 saiu para entrega`:

```text
O pedido 1042, da Casa Jacinta, saiu para entrega.

Horário combinado: sexta, 7 de maio, entre 10h e 12h

Para acompanhar o pedido, abra este link:
https://.../pedido/...
```

### Página do pedido (web)

- **Onde:** `apps/web/src/app/pedido/[token]/`. `page.tsx` lê no servidor, responde 404 antes de enviar qualquer parte da página e leva à página de pagamento em `pending_payment` e `expired`.
- `tracking-texts.ts` tem as funções puras: título e frase por situação, aviso "Algo mudou?" e mensagem do WhatsApp.
- `next.config.ts` inclui `/pedido/:token` nas regras de `Referrer-Policy` e de log. `metadata.robots` pede para não indexar.
- `error.tsx` mostra a falha e "Tentar de novo". Enquanto tenta, aparece o componente de carregamento.

### Pedido confirmado (web)

- **Onde:** `payment-confirmed.tsx`, na página de pagamento. Recebe o pagamento e o pedido já lidos pelo servidor.
- Quando a situação deixa de ser `pending_payment` e não é `expired`, a espera chama `router.refresh()` e continua na tela até a resposta.
- A limpeza do carrinho, feita uma vez por pedido, fica como está.

### Contrato HTTP

| Rota | Quem | Sucesso | Erro |
|---|---|---|---|
| `GET /order-links/{token}` | quem tem o link | 200 | 404 |
| `GET /order-links/{token}/payment` | quem tem o link | 200, agora também com `buyerEmail`, como `ra•••@exemplo.com` | 404 |

```json
{
  "code": "1042", "status": "in_preparation", "fulfillment": "delivery",
  "date": "2027-05-07", "startsAt": "10:00", "endsAt": "12:00",
  "items": [{ "id": "018f...", "productName": "Buquê de astromélias", "quantity": 1, "hasMessage": true, "photoUrl": "https://..." }],
  "itemsTotalCents": 30800, "deliveryFeeCents": 1800, "totalCents": 32600,
  "recipientName": "Célia Nogueira", "isBuyerRecipient": false, "neighborhood": "Batel",
  "history": [{ "status": "in_preparation", "at": "2027-05-07T12:50:00.000Z" }],
  "store": { "slug": "casa-jacinta", "name": "Casa Jacinta", "timezone": "America/Sao_Paulo", "phone": "41900000210", "pickupAddress": "Rua das Camélias, 210" }
}
```

- `history` vem da mais recente para a mais antiga, sem o nome de quem mudou.
- `neighborhood` é `null` na retirada. `photoUrl` é `null` sem foto. `store.pickupAddress` é `null` na entrega.
- `store.phone` e `store.pickupAddress` também podem ser `null` em uma loja despublicada que apagou o dado nas Configurações. Sem telefone, a web omite "Falar com a loja" e "Algo mudou?"; sem endereço na retirada, omite a linha do endereço.
- O preço de cada item não sai: nenhuma das duas telas o mostra.

## Data Models

Nada muda. `outbox_messages.type` já aceita os dois tipos novos, e `order_links` já guarda só o hash.

## Error Handling Strategy

| Falha | O que acontece |
|---|---|
| Token alterado, cortado ou inexistente | 404 com a página não encontrada, igual em todos os casos |
| A api não responde | "Não conseguimos carregar seu pedido", com "Tentar de novo" |
| O servidor de e-mail falha | Nova tentativa com espera crescente. O pedido e a página seguem |
| As tentativas acabam | Alerta no log com o ID da tarefa |
| Produto sem foto | Espaço neutro no lugar |

## Risks & Concerns

| Risco | Como é tratado |
|---|---|
| A mensagem de erro do servidor de e-mail pode citar o endereço do cliente | Teste com um servidor que recusa o endereço e procura por ele no log (ACOM-31) |
| Quem recebe o link encaminhado vê o pedido | A rota do pedido não traz endereço de entrega, e-mail nem telefone de pessoas, nem texto do cartão. O e-mail do comprador só existe na rota do pagamento, que o mesmo link abre, e sai da api com parte escondida (AD-063) |
| E-mail repetido se o worker cair entre enviar e registrar | Aceito (ADR 0007) |
| Uma tela de carregamento na primeira abertura impediria o 404 | O servidor responde a página pronta. O carregamento aparece em "Tentar de novo" |

## Tech Decisions

| Decisão | Motivo |
|---|---|
| E-mail em texto simples | Os dois que existem são assim |
| A página não se atualiza sozinha | Tempo real é da v1.2 |
| O telefone e o endereço de retirada são os atuais da loja | AD-002 e ACOM-25 |
