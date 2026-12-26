# Áreas de entrega Design

**Spec**: `.specs/features/areas-de-entrega/spec.md` (aprovada em 26/12/2026)
**Status**: Approved
**Approved**: 2026-12-26 - user: "aprovo os dois planos com as três escolhas, pode seguir"

Segue `docs/architecture/ENGINEERING_GUIDE.md` (AD-032), citado aqui como "guia". Nada foi executado para este plano: ele usa peças que já existem no código e a restrição de faixas já escrita em `DATABASE_DESIGN.md`.

**Nenhum serviço pago e nenhuma dependência nova.**

---

## Architecture Overview

Uma função só responde se um CEP é atendido e por quanto. O painel e a vitrine a usam hoje, e o checkout vai usar depois.

```mermaid
flowchart LR
  P[Testar um CEP, no painel] --> R[lookup]
  V[Consulta da vitrine] --> R
  C[checkout-e-reserva, depois] --> R
  R --> Z[(áreas ligadas da loja)]
  R --> T[a loja oferece retirada?]
```

| Parte | O que ganha |
|---|---|
| `scheduling` (api) | Cadastro das áreas e a consulta de CEP |
| `tenants` (api) | Ligar e desligar a retirada, o endereço no perfil público e a regra de publicação completa |
| Banco | Uma tabela e uma permissão |
| Web | Tela `/painel/areas` e o endereço no rodapé da loja |

---

## Options and Recommendations

### 1. Como `tenants` sabe se há área ligada

A regra de publicação está em `tenants`, e as áreas, em `scheduling`, que já importa `tenants`. A AD-032 decidiu que `tenants` declara a pergunta e `scheduling` responde. Falta dizer como o NestJS junta os dois.

| Opção | A favor | Contra |
|---|---|---|
| **A. Um módulo global pequeno em `scheduling`, só com essa resposta (recomendada)** | Sem dependência em círculo. A api e o worker importam uma linha a mais | Um módulo `@Global`, o segundo do projeto junto do banco |
| B. `forwardRef`, que aceita o círculo | Nenhum módulo novo | Esconde a dependência circular que o guia proíbe |

---

## Code Reuse Analysis

### Existing Components to Leverage

| Component | Location | How to Use |
|---|---|---|
| Regra de publicação | `apps/api/src/tenants/store-publication.ts` | `findPublicationGaps`, como está |
| Trava da loja | `apps/api/src/tenants/store.repository.ts` | `lock` antes de qualquer interruptor (AD-036) |
| Criação repetida | `apps/api/src/catalog/products.service.ts` | O mesmo caminho: cria se falta, trava e grava os dados do último envio |
| Páginas | `apps/api/src/shared/http/pagination.ts` | Lista de até 100 por resposta |
| Leitura do preço | `apps/web/src/app/painel/produtos/price.ts` | A parte comum vai para `apps/web/src/lib/read-amount.ts`; preço e taxa ficam com os próprios limites |
| `CepField`, `Switch`, `Table`, `Field`, `ScreenState`, `Loading` | `apps/web/src/components/` | Como estão |

### Integration Points

| System | Integration Method |
|---|---|
| `configuracao-da-loja` | Publicar e salvar passam a contar as áreas ligadas de verdade |
| `vitrine-e-carrinho` | O rodapé mostra `pickupAddress`, e os testes da VITR-66 mudam |
| `escolha-de-horario` | Usa `GET /stores/{slug}/delivery` |
| `checkout-e-reserva` | Chama `lookup` na transação do pedido |

---

## Components

### Áreas (api)

- **Purpose**: cadastro, interruptor e consulta de CEP.
- **Location**: `apps/api/src/scheduling/`: `presentation/delivery-areas.controller.ts`, `application/delivery-areas.service.ts`, `application/delivery-lookup.ts`, `infrastructure/delivery-area.repository.ts`
- **Interfaces**:
  - `list`, `get`, `create`, `update`, `setActive`
  - `lookup(tx, cep): Promise<DeliveryAnswer>`
- **Dependencies**: `StorePublicationService`, de `tenants`

É um cadastro simples, então não tem a camada `domain` (guia, seção 1).

### Publicação e retirada (api)

- **Purpose**: nenhuma mudança deixa uma loja publicada sem forma de entrega.
- **Location**: `apps/api/src/tenants/store-publication.service.ts`, `pickup.controller.ts` e `active-delivery-areas.ts` (a pergunta que `scheduling` responde)
- **Interfaces**:
  - `lock(tx): Promise<LockedStore>`
  - `assertKeepsPublished(tx, store): Promise<void>`, que lê as áreas ligadas e recusa com 409

Desligar uma área: trava a loja, desliga e confere. Se a loja publicada ficou sem forma de entrega, a recusa desfaz tudo. Ligar ou desligar a retirada confere antes de gravar.

### Contrato HTTP

| Rota | Quem | Sucesso | Erro |
|---|---|---|---|
| `GET /store/areas` | `owner` | 200, página | 422 |
| `POST /store/areas` | `owner` | 200, área | 409 `AREA_OVERLAP`; 422 |
| `GET /store/areas/{id}` | `owner` | 200, área | 404 |
| `PUT /store/areas/{id}` | `owner` | 200, área | 404; 409 `AREA_OVERLAP`; 422 |
| `PUT /store/areas/{id}/active` | `owner` | 204 | 404; 409 `AREA_OVERLAP` ou `STORE_INCOMPLETE` |
| `GET /store/areas/lookup?cep=` | `owner` | 200, resultado | 422 |
| `GET /store/pickup` | `owner` | 200, situação | - |
| `PUT /store/pickup` | `owner` | 204 | 409 `STORE_INCOMPLETE` |
| `GET /stores/{slug}/delivery?cep=` | qualquer pessoa | 200, resultado | 404; 422 |
| `GET /stores/{slug}` | qualquer pessoa | 200, passa a ter `pickupAddress` | 404 |

```json
{ "id": "018f...", "name": "Batel", "cepStart": "80420000", "cepEnd": "80440999", "feeCents": 1800, "isActive": true }
```

```json
{ "isServed": true, "areaName": "Batel", "feeCents": 1800, "isPickupOffered": true }
```

```json
{ "isEnabled": true, "address": "Rua das Camélias, 210, Batel" }
```

- CEP não atendido: `{ "isServed": false, "isPickupOffered": true }`.
- `POST /store/areas` recebe `{ "id": "018f...", "name": "Batel", "cepStart": "80420000", "cepEnd": "80440999", "feeCents": 1800 }`. O `id` é criado pela web, como em produtos, para o clique duplo não criar duas. O `PUT` recebe o mesmo, sem `id`.
- `PUT .../active` recebe `{ "isActive": true }`, e `PUT /store/pickup` recebe `{ "isEnabled": true }`.
- `AREA_OVERLAP` leva `details` com a outra área: `{ "name": "Batel", "cepStart": "80420000", "cepEnd": "80440999" }`. Sem `details` se ela mudou nesse instante.
- `pickupAddress` é `null` com a retirada desligada ou sem endereço.
- A api registra só o padrão da rota. A web grava o endereço inteiro quando um encaminhamento falha, então as duas consultas de CEP entram na lista protegida de `apps/web/src/proxy.ts`, como convite e senha.

### Telas (web)

- **Purpose**: `/painel/areas` e o endereço no rodapé.
- **Location**: `apps/web/src/app/painel/areas/` e `apps/web/src/app/loja/[slug]/store-footer.tsx`

| Arquivo | Função |
|---|---|
| `page.tsx`, `areas-table.tsx`, `area-switch.tsx` | Lista completa, lida em páginas de 100 |
| `area-form.tsx`, `read-area-form.ts` | Criar e editar, com `novo` e `[id]`, como em produtos |
| `cep-test.tsx`, `use-cep-test.ts` | Testar um CEP |
| `pickup-card.tsx` | Retirada, com os avisos |

---

## Data Models

| Tabela | Colunas | Restrições |
|---|---|---|
| `delivery_zones` | `tenant_id`, `id`, `name`, `cep_start`, `cep_end`, `fee_cents`, `is_active`, `created_at` | Chave `(tenant_id, id)`; nome de 1 a 60; CEP de 0 a 99999999 e início até o fim; taxa de 0 a 99999; as ligadas de uma loja não se cruzam; RLS forçado |
| `tenants` | `is_pickup_enabled`, que já existe | A api passa a poder mudar |

O CEP é número no banco e texto de 8 números na api, para o zero à esquerda não se perder.

---

## Execution Model

| Onda | Quem constrói | O quê |
|---|---|---|
| 1 | Fases 1 (api) e 2 (telas), ao mesmo tempo | A tela usa uma api falsa com o contrato acima |
| 2 | Fase 3 | Jornada com tudo real, acessibilidade e verificação |

Dois pull requests para a `develop`: a api; depois as telas, com o fechamento. Começa quando a api da agenda estiver pronta, porque as duas criam o módulo `scheduling`.

---

## Error Handling Strategy

| Error Scenario | Handling | User Impact |
|---|---|---|
| Faixa cruza com outra ligada | 409, nada é gravado | Nome e faixa da outra área |
| Última forma de entrega de loja publicada | 409 | O interruptor volta e a tela diz o que fazer |
| Ligar retirada sem endereço em loja publicada | 409 | O interruptor volta, com link para Configurações |
| Interruptor falha | Nada muda | O interruptor volta, com aviso |
| Teste de CEP falha | Nada muda | "Não foi possível testar", sem dizer que não atende |
| Lista não carrega | `ScreenState` de erro | "Tentar de novo" |

---

## Risks & Concerns

| Concern | Location (file:line) | Impact | Mitigation |
|---|---|---|---|
| Lojas com endereço salvo e retirada ligada passam a mostrar o endereço | `apps/web/src/app/loja/[slug]/store-footer.tsx` | O endereço pode ser a casa da pessoa | Decidido na AD-024 e na AD-049. O cartão avisa, e nada foi publicado ainda |
| O worker também carrega `tenants` | `apps/api/src/notifications/notifications.module.ts` | Sem a resposta das áreas, ele não inicia | O módulo global entra nos dois, com teste de início do worker |
| O banco não diz qual área está em conflito | `apps/api/src/shared/database/database-errors.ts` | Falta o nome na mensagem | Uma busca depois da recusa. Se a outra área mudou nesse meio tempo, a mensagem sai sem o nome |
| O proxy da frente, na AWS, também pode registrar o endereço | `publicacao-aws` | O CEP iria para o log | Aquela spec precisa tirar a busca do registro |
| Consulta pública sem limite de leituras | `apps/api/src/scheduling/presentation/` | Alguém pode ler em excesso | A RNF-05 não pede limite. Definir na publicação, no proxy |
| Mudar `price.ts` mexe em produtos | `apps/web/src/app/painel/produtos/price.ts` | Preço lido errado | Os testes de preço continuam iguais |

---

## Tech Decisions

| Decision | Choice | Rationale |
|---|---|---|
| Rota da retirada | Em `tenants` | A coluna é da loja, e um módulo não grava na tabela de outro |
| Resposta ao criar | 200, inclusive na repetição | Criar e repetir têm o mesmo resultado, como a AREA-54 pede |
