# Banco de dados: Florize v1.0

| | |
|---|---|
| **Status** | Em construção. Existem `tenants`, `users`, `memberships`, `sessions`, `outbox_messages`, `invitations`, `password_reset_tokens`, `products`, `product_images`, `schedule_windows`, `capacity_slots`, `schedule_closures`, `orders`, `order_items`, `order_status_history`, `order_counters`, `order_links`, `payments` e `provider_checkouts`; as outras tabelas são proposta |
| **Atualizado em** | 26/12/2026 |

Os fluxos completos estão no [System Design](SYSTEM_DESIGN.md) e os motivos das escolhas, nos [ADRs](ADR/README.md). Os códigos RN, RF e RNF vêm dos [requisitos](../product/REQUIREMENTS.md).

> **O que já foi testado.** O SQL deste documento rodou em um PostgreSQL 14 local e temporário, com um esquema de rascunho. Os scripts ainda não estão no repositório.

## 1. Convenções

- **Nomes:** `snake_case`, em inglês, com tabelas no plural.
- **Chaves:** UUID. Nas tabelas da loja, a chave primária é `(tenant_id, id)`.
- **Chave estrangeira composta:** toda referência entre tabelas da loja inclui `tenant_id`. Assim, um pedido da loja A não consegue apontar para um horário da loja B.
- **Dinheiro:** `integer` em centavos, com sufixo `_cents` (RNF-10).
- **Instantes:** `timestamptz`, em UTC. A agenda usa `date` e `time` no fuso da loja, porque "sábado às 8h" é um horário local.
- **CEP:** `integer`, para comparar faixas. A tela recoloca os zeros à esquerda.
- **Status:** `text` com `CHECK`, e não `enum` do PostgreSQL. É mais fácil remover valores, e a comparação de `enum` limita o uso de índices com RLS (seção 6). Em troca, o Prisma não gera o tipo, que ficará no código.
- **Tokens:** o banco guarda só o hash, em `bytea` (RNF-04). O token de sessão é aleatório. Os de link (pedido, convite e recuperação de senha) são calculados por HMAC, um hash com chave secreta, a partir da finalidade e do ID da linha. Assim, o worker refaz o link para o e-mail sem que ele seja salvo.
- **Exclusão:** produtos são arquivados e vínculos são revogados. Nenhuma chave estrangeira apaga em cascata.

## 2. Diagramas

Os diagramas mostram só as colunas que explicam as relações. Nas tabelas da loja, `tenant_id` e `id` formam juntos a chave primária.

### Loja e acesso

```mermaid
erDiagram
    tenants ||--o{ memberships : "tem equipe"
    users ||--o{ memberships : "participa"
    tenants ||--o{ invitations : "convida"
    users ||--o{ sessions : "entra"
    users ||--o{ password_reset_tokens : "recupera senha"

    tenants {
        uuid id PK
        text slug UK
        text timezone
        text phone
        boolean is_pickup_enabled
        text pickup_address
        int min_lead_hours
        int max_advance_days
        boolean is_published
    }
    users {
        uuid id PK
        text name
        text email UK
        text password_hash
    }
    memberships {
        uuid tenant_id PK
        uuid user_id PK
        text role
        timestamptz revoked_at
    }
    invitations {
        uuid id PK
        uuid tenant_id FK
        bytea token_hash UK
        timestamptz accepted_at
    }
    sessions {
        uuid id PK
        uuid user_id FK
        bytea token_hash UK
        timestamptz last_used_at
        timestamptz expires_at
    }
    password_reset_tokens {
        uuid id PK
        uuid user_id FK
        bytea token_hash UK
    }
```

### Catálogo e agenda

```mermaid
erDiagram
    tenants ||--o{ products : "vende"
    products ||--o{ product_images : "tem fotos"
    tenants ||--o{ schedule_windows : "define semana"
    tenants ||--o{ schedule_closures : "fecha datas"
    tenants ||--o{ delivery_zones : "entrega em"
    schedule_windows ||--o{ capacity_slots : "gera por data"

    products {
        uuid tenant_id PK
        uuid id PK
        text search_name
        int price_cents
        boolean is_available
        timestamptz archived_at
    }
    product_images {
        uuid tenant_id PK
        uuid id PK
        uuid product_id FK
        text s3_key
        int position
    }
    schedule_windows {
        uuid tenant_id PK
        uuid id PK
        smallint weekday
        time starts_at
        time ends_at
        int capacity_units
        boolean is_active
    }
    schedule_closures {
        uuid tenant_id PK
        date closed_date PK
        text reason
    }
    capacity_slots {
        uuid tenant_id PK
        uuid id PK
        uuid window_id FK
        date slot_date
        time starts_at
        time ends_at
        int capacity_units
        int reserved_units
        boolean is_blocked
    }
    delivery_zones {
        uuid tenant_id PK
        uuid id PK
        int cep_start
        int cep_end
        int fee_cents
    }
```

### Pedido e pagamento

```mermaid
erDiagram
    capacity_slots ||--o{ orders : "recebe"
    orders ||--|{ order_items : "contém"
    products ||--o{ order_items : "origina"
    orders ||--o{ order_status_history : "registra"
    orders ||--o| payments : "é pago por"
    orders ||--o| provider_checkouts : "é localizado por"

    orders {
        uuid tenant_id PK
        uuid id PK
        uuid slot_id FK
        text code UK
        text status
        text cancellation_reason
        int version
        int units
        boolean holds_capacity
        text idempotency_key UK
    }
    order_items {
        uuid tenant_id PK
        uuid id PK
        uuid order_id FK
        uuid product_id FK
        text product_name
        int unit_price_cents
        int quantity
    }
    order_status_history {
        uuid tenant_id PK
        uuid id PK
        uuid order_id FK
        text from_status
        text to_status
        uuid actor_user_id FK
    }
    payments {
        uuid tenant_id PK
        uuid id PK
        uuid order_id FK
        text checkout_url
        timestamptz checkout_expires_at
        text status
        int amount_cents
        int paid_amount_cents
    }
    provider_checkouts {
        text provider_checkout_id PK
        text provider_payment_id UK
        uuid tenant_id FK
        uuid order_id FK
    }
```

`payment_events` e `outbox_messages` não têm chave estrangeira: são registros de processamento.

O diagrama mostra o desenho completo. `orders.cancellation_reason`, `payments.paid_amount_cents`, `provider_checkouts.provider_payment_id` e a tabela `payment_events` ainda não existem. As colunas de hoje estão na seção 3.

## 3. Dicionário

### Tabelas globais, sem RLS

São lidas antes de a loja ser conhecida. Só o módulo responsável as acessa.

| Tabela | Guarda | Detalhe |
|---|---|---|
| `tenants` | A loja e sua configuração | Endereço público, telefone, fuso, antecedência, limite de dias, retirada ligada ou desligada e seu endereço. Telefone nulo até a loja informar; é exigido para publicar (RN-23) |
| `users` | Conta da equipe | E-mail único, salvo em minúsculas |
| `memberships` | Vínculo e papel | `owner` ou `staff`; `revoked_at` remove o acesso |
| `invitations` | Convite para `staff` | E-mail, hash, validade e aceite |
| `sessions` | Sessão da equipe | `expires_at` é o limite de 30 dias. Sem uso por 7 dias, `last_used_at` a invalida; ele é atualizado no máximo uma vez por hora |
| `password_reset_tokens` | Recuperação de senha | Hash e validade. Uma linha por conta: pedir de novo a troca, e usar a apaga |

Sair apaga a linha da sessão. Trocar a senha apaga todas as sessões do usuário ([ADR 0006](ADR/0006-authentication.md)).

### Tabelas da loja, com RLS

| Tabela | Guarda | Detalhe |
|---|---|---|
| `products` | Arranjos à venda | Arquivar é diferente de ficar indisponível |
| `product_images` | Fotos | Caminho no S3 e posição, de 0 a 5 |
| `schedule_windows` | Agenda semanal | Dia da semana de 0 (domingo) a 6 |
| `schedule_closures` | Datas fechadas | Uma linha por data |
| `capacity_slots` | Registro próprio de uma data | Nasce na primeira reserva ou ajuste (RN-09) |
| `delivery_zones` | Faixas de CEP e taxa | Faixas ativas não se cruzam |
| `orders` | Pedido, comprador e destinatário | `version` detecta mudança baseada em tela antiga |
| `order_items` | Itens comprados | Copia nome e preço (RN-11) |
| `order_status_history` | Mudanças de status | Só recebe inserções; autor nulo é o sistema |
| `order_counters` | Número do último pedido | Uma linha por loja; o primeiro pedido é o 1001 |
| `payments` | Pagamento e estorno | Um por pedido. Guarda a URL, para repetir a compra devolver o mesmo link |

`search_name` é o nome sem acentos e em minúsculas, preenchido pela aplicação, para a busca. Um produto está em uma destas situações:

| Situação | No banco |
|---|---|
| À venda | `is_available`, com ao menos uma foto. A exigência da foto envolve duas tabelas e fica na aplicação |
| Indisponível | `is_available` falso e `archived_at` nulo |
| Arquivado | `archived_at` preenchido; o banco exige `is_available` falso. Não há volta |

`payments` separa o valor cobrado (`amount_cents`) do recebido (`paid_amount_cents`). Se forem diferentes, o pedido é cancelado, e é preciso saber quanto estornar.

#### Pedido e pagamento: colunas de hoje

Toda tabela desta lista, menos `order_counters`, `order_links` e `provider_checkouts`, tem `tenant_id` e `id`, que juntos são a chave.

| Tabela | Colunas próprias |
|---|---|
| `orders` | `slot_id`, `code` (texto, único na loja), `status`, `units`, `holds_capacity`, `idempotency_key` (UUID), `request_hash` (SHA-256 do pedido recebido), `fulfillment_type`, `items_total_cents`, `delivery_fee_cents`, `total_cents`, `buyer_name`, `buyer_email`, `buyer_phone`, `recipient_name`, `recipient_phone`, `is_buyer_recipient`, `delivery_cep` (inteiro), `delivery_street`, `delivery_number`, `delivery_complement`, `delivery_neighborhood`, `delivery_city`, `created_at`, `reservation_ends_at`, `version` (começa em 1 e soma 1 a cada mudança) |
| `order_items` | `order_id`, `product_id`, `product_name`, `unit_price_cents`, `quantity`, `message` |
| `order_status_history` | `order_id`, `from_status`, `to_status`, `actor_user_id`, `created_at` |
| `order_counters` | `tenant_id` (a chave), `last_code` |
| `order_links` | `token_hash` (a chave), `tenant_id`, `order_id` |
| `payments` | `order_id` (único), `amount_cents`, `status`, `checkout_url`, `checkout_expires_at` |
| `provider_checkouts` | `provider_checkout_id` (a chave), `tenant_id`, `order_id` (único na loja) |

A aplicação não apaga nenhuma delas. Ela só pode alterar `status`, `holds_capacity`, `reservation_ends_at` e `version` em `orders`, `last_code` em `order_counters` e `status` em `payments`.

### Tabelas técnicas, sem RLS

| Tabela | Guarda | Detalhe |
|---|---|---|
| `provider_checkouts` | De qual loja é cada checkout | O webhook (aviso enviado pelo provedor) não informa a loja |
| `payment_events` | Avisos recebidos | O ID do evento é a chave e barra repetições. `outcome` diz se foi processado, ignorado ou não associado |
| `outbox_messages` | Tarefas para o worker | Só IDs, com o `correlation_id` da requisição. `tenant_id` pode ser nulo: o aviso chega antes de se saber a loja |
| `order_links` | De qual loja e pedido é cada link secreto | Guarda só o hash do link |

## 4. Restrições que protegem as regras

O banco é a segunda barreira. A aplicação valida antes, para dar uma mensagem clara.

| Regra | Proteção no banco |
|---|---|
| RN-01 | `tenant_id` obrigatório, chave estrangeira composta e RLS |
| RN-02 | `units > 0` em `orders` e `quantity > 0` nos itens |
| RN-03, RN-08 | `CHECK (reserved_units >= 0 AND reserved_units <= capacity_units)` |
| RN-04, RN-05, RN-06 | Condições do `UPDATE` de reserva (seção 5) |
| RN-09 | `UNIQUE (tenant_id, window_id, slot_date)` |
| RN-22 | Índice único parcial em `memberships (user_id)`, só para vínculos ativos |
| RN-23 | `CHECK` em `tenants`: loja publicada tem telefone e, com a retirada ligada, endereço de retirada. As áreas de entrega, em outra tabela, ficam com a aplicação |
| RN-24, RN-25 | `EXCLUDE` impede horários cruzados em `schedule_windows` (ativos) e em `capacity_slots` |
| RN-12 | `EXCLUDE` impede áreas ativas sobrepostas, então um CEP tem no máximo uma taxa |
| RN-13 | Um pedido tem um só pagamento (`UNIQUE` em `payments`). Recusar valor recebido diferente e evento repetido chega com `pagamento-asaas` |
| RN-15 | `UNIQUE (tenant_id, idempotency_key)` em `orders` |
| RN-17, RN-19 | `status` limitado a valores conhecidos e coerente com `holds_capacity` |

Em `tenants`, o banco também limita o telefone a 10 ou 11 números, o endereço de retirada (`pickup_address`) a 200 caracteres e os dias futuros a um valor de 1 a 365. A aplicação só pode alterar as colunas editadas em Configurações, a publicação e `min_lead_hours`, que a tela Agenda edita e o banco limita a 2, 4 ou 24 horas; `is_pickup_enabled` espera a tela que o edita.

Na agenda, `schedule_windows` aceita um só horário por dia da semana, início e fim; `capacity_slots`, um só registro por horário e data. As vagas vão de 1 a 99, o fim vem depois do início e o motivo de uma data fechada tem até 100 caracteres. A aplicação não apaga horários nem registros, e não muda o dia ou as horas deles: um horário que sai da semana é desligado (`is_active`).

O banco **não** garante sozinho que `units` seja a soma dos itens nem que a passagem entre dois status seja permitida. Isso fica no domínio, com testes.

```sql
-- Regras do pedido
ALTER TABLE orders
  ADD CONSTRAINT orders_status_ck CHECK (status IN (
    'pending_payment', 'confirmed', 'in_preparation', 'ready',
    'out_for_delivery', 'completed', 'expired', 'cancelled')),
  ADD CONSTRAINT orders_units_ck CHECK (units > 0),
  ADD CONSTRAINT orders_total_ck CHECK (
    items_total_cents > 0 AND delivery_fee_cents >= 0
    AND total_cents = items_total_cents + delivery_fee_cents),
  ADD CONSTRAINT orders_fulfillment_ck CHECK (
    (fulfillment_type = 'pickup' AND delivery_fee_cents = 0
      AND num_nonnulls(delivery_cep, delivery_street, delivery_number, delivery_complement,
                       delivery_neighborhood, delivery_city) = 0)
    OR (fulfillment_type = 'delivery'
      AND num_nulls(delivery_cep, delivery_street, delivery_number,
                    delivery_neighborhood, delivery_city) = 0)),
  ADD CONSTRAINT orders_capacity_ck CHECK (
    CASE status
      WHEN 'expired' THEN NOT holds_capacity
      WHEN 'cancelled' THEN true
      ELSE holds_capacity
    END),
  ADD CONSTRAINT orders_request_hash_ck CHECK (octet_length(request_hash) = 32);
ALTER TABLE order_items
  ADD CONSTRAINT order_items_quantity_ck CHECK (quantity > 0),
  ADD CONSTRAINT order_items_price_ck CHECK (unit_price_cents > 0);
ALTER TABLE order_links
  ADD CONSTRAINT order_links_token_hash_ck CHECK (octet_length(token_hash) = 32);
```

O motivo do cancelamento ainda não existe. Ele chega com a coluna `cancellation_reason` e esta restrição:

```sql
-- Regra futura do cancelamento
ALTER TABLE orders
  ADD CONSTRAINT orders_cancellation_ck CHECK (
    (status = 'cancelled') = (cancellation_reason IS NOT NULL)
    AND cancellation_reason IN ('owner_request', 'paid_too_late', 'amount_mismatch'));
```

Cancelar após o início do preparo não devolve vagas. Com isso, vale sempre: `reserved_units` é a soma de `units` dos pedidos do horário com `holds_capacity = true`. Os testes conferem essa igualdade.

```sql
-- Regras do pagamento e do aviso
ALTER TABLE payments
  ADD CONSTRAINT payments_status_ck CHECK (status IN (
    'pending', 'paid', 'expired', 'refund_pending', 'refunded', 'refund_failed')),
  ADD CONSTRAINT payments_amount_ck CHECK (amount_cents > 0);
```

As regras do valor recebido e do aviso chegam com `pagamento-asaas`:

```sql
-- Regras futuras do pagamento e do aviso
ALTER TABLE payments
  ADD CONSTRAINT payments_paid_amount_ck CHECK (paid_amount_cents > 0),
  ADD CONSTRAINT payments_received_ck CHECK (
    (status IN ('pending', 'expired')) = (paid_at IS NULL)
    AND (paid_at IS NULL) = (paid_amount_cents IS NULL)),
  ADD CONSTRAINT payments_paid_ck CHECK (
    status <> 'paid' OR paid_amount_cents = amount_cents);

ALTER TABLE payment_events
  ADD CONSTRAINT payment_events_outcome_ck CHECK (
    (processed_at IS NULL) = (outcome IS NULL)
    AND outcome IN ('processed', 'ignored', 'unmatched'));
```

### Faixas de CEP

`EXCLUDE` é uma restrição que recusa linhas em conflito entre si, mesmo com cadastros simultâneos.

```sql
-- Faixas de CEP
CREATE EXTENSION IF NOT EXISTS btree_gist;

ALTER TABLE delivery_zones
  ADD CONSTRAINT delivery_zones_range_ck
    CHECK (cep_start >= 0 AND cep_end <= 99999999 AND cep_start <= cep_end),
  ADD CONSTRAINT delivery_zones_no_overlap
    EXCLUDE USING gist (
      tenant_id WITH =,
      int4range(cep_start, cep_end, '[]') WITH &&
    ) WHERE (is_active);
```

### Horários que não se cruzam

A primeira restrição protege a agenda semanal (RN-24). A segunda protege cada data, inclusive quando a agenda muda e a data mantém os horários antigos (RN-25). O intervalo não inclui o fim, então 8h às 10h e 10h às 12h não se cruzam.

```sql
-- Horários sem sobreposição
ALTER TABLE schedule_windows
  ADD CONSTRAINT schedule_windows_no_overlap
    EXCLUDE USING gist (
      tenant_id WITH =,
      weekday WITH =,
      tsrange(DATE '2000-01-01' + starts_at, DATE '2000-01-01' + ends_at) WITH &&
    ) WHERE (is_active);

ALTER TABLE capacity_slots
  ADD CONSTRAINT capacity_slots_no_overlap
    EXCLUDE USING gist (
      tenant_id WITH =,
      tsrange(slot_date + starts_at, slot_date + ends_at) WITH &&
    );
```

A data `2000-01-01` só serve para transformar hora em intervalo. Ao trocar um horário, a aplicação desativa o antigo antes de criar o novo, na mesma transação.

### Isolamento com RLS

RLS (Row-Level Security) faz o PostgreSQL filtrar linhas por uma política. `FORCE` a aplica também ao dono da tabela. Sem loja definida, a consulta devolve zero linhas ([ADR 0003](ADR/0003-multi-tenancy.md)).

```sql
-- Isolamento por loja (repetido nas dez tabelas da loja)
ALTER TABLE capacity_slots ENABLE ROW LEVEL SECURITY;
ALTER TABLE capacity_slots FORCE ROW LEVEL SECURITY;

CREATE POLICY tenant_isolation ON capacity_slots
  USING (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid)
  WITH CHECK (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid);
```

Cada transação começa definindo a loja. O `true` faz o valor sumir no fim dela:

```sql
-- Contexto da loja
SELECT set_config('app.tenant_id', $1, true);
```

O usuário da aplicação não é dono das tabelas nem tem `BYPASSRLS`. Ele não altera `order_status_history` e não apaga pedidos nem pagamentos.

Um teste no CI lista tabelas com `tenant_id` sem proteção, em todos os schemas que não são do PostgreSQL. As cinco exceções só valem no schema `public`. O resultado esperado é vazio:

```sql
-- Tabelas da loja sem RLS
SELECT n.nspname, c.relname
FROM pg_class c
JOIN pg_namespace n ON n.oid = c.relnamespace
JOIN pg_attribute a ON a.attrelid = c.oid AND a.attname = 'tenant_id' AND NOT a.attisdropped
WHERE c.relkind = 'r'
  AND n.nspname NOT LIKE 'pg\_%' AND n.nspname <> 'information_schema'
  AND NOT (c.relrowsecurity AND c.relforcerowsecurity)
  AND NOT (n.nspname = 'public' AND c.relname IN
    ('memberships', 'invitations', 'provider_checkouts', 'outbox_messages',
     'order_links'));
```

## 5. Reserva e liberação

### Reservar

Parâmetros: `$1` loja, `$2` janela, `$3` data, `$4` quantidade, `$5` fuso, `$6` antecedência mínima em horas, `$7` limite de dias, `$8` hora atual. Os comandos rodam na mesma transação, a de quem chama, e uma recusa desfaz tudo.

A hora atual vem do processo, e não do `now()` do banco, para o teste poder fixá-la.

```sql
-- Reserva, passo 0: entrar na fila da loja, junto de outras reservas
SELECT pg_advisory_xact_lock_shared(hashtextextended($1, 0));
```

A fila é uma trava do PostgreSQL ligada ao ID da loja, que acaba com a transação. Salvar a semana, ajustar vagas, bloquear, liberar, fechar e reabrir entram sozinhos (`pg_advisory_xact_lock`), e quem chega depois não passa na frente de quem espera. Sem ela, a semana poderia mudar entre os passos 1 e 2, e o total de uma data poderia mudar durante o fechamento.

```sql
-- Reserva, passo 1: garantir o registro da data
INSERT INTO capacity_slots
  (tenant_id, window_id, slot_date, starts_at, ends_at, capacity_units)
SELECT tenant_id, id, $3::date, starts_at, ends_at, capacity_units
FROM schedule_windows
WHERE tenant_id = $1::uuid AND id = $2::uuid
  AND is_active
  AND weekday = EXTRACT(DOW FROM $3::date)
ON CONFLICT DO NOTHING;
```

Sem indicar colunas, o `ON CONFLICT` cobre também a restrição de horários cruzados: o registro não é criado, o passo 2 encontra zero linhas e o horário aparece como indisponível.

```sql
-- Reserva, passo 2: ocupar as vagas
UPDATE capacity_slots s
SET reserved_units = s.reserved_units + $4::int
WHERE s.tenant_id = $1::uuid AND s.window_id = $2::uuid AND s.slot_date = $3::date
  AND NOT s.is_blocked
  AND s.reserved_units + $4::int <= s.capacity_units
  AND (s.slot_date + s.starts_at) AT TIME ZONE $5::text
      >= $8::timestamptz + make_interval(hours => $6::int)
  AND s.slot_date <= ($8::timestamptz AT TIME ZONE $5::text)::date + $7::int
  AND NOT EXISTS (
    SELECT 1 FROM schedule_closures c
    WHERE c.tenant_id = s.tenant_id AND c.closed_date = s.slot_date)
RETURNING s.id;
```

Compras simultâneas fazem fila na linha do horário, e cada uma confere as vagas com o valor já atualizado pela anterior. **Zero linhas** significa que o horário não está disponível, e a transação é desfeita ([ADR 0004](ADR/0004-capacity-reservation.md)).

Num clique duplo pela última vaga, a segunda requisição também recebe zero linhas, embora o pedido exista. Por isso, antes de responder 409, a aplicação procura a `idempotency_key`. Se encontrar, trata a requisição como repetição (RN-15).

**Pagamento atrasado (RN-14):** o worker trava o pedido e repete os passos 0 e 2 com `$6 = 0`. Isso recusa um horário que já começou, foi fechado, bloqueado ou está cheio, sem exigir de novo a antecedência mínima. A opção de reservar sem antecedência ainda não existe no código: nasce em `pagamento-asaas`.

**Disponibilidade:** parte das janelas ativas e usa `capacity_slots` quando há registro. Precisa incluir também registros de janelas desativadas, que continuam valendo (RN-09), e esconder janelas que cruzam com eles na mesma data (RN-25). O dia da semana de uma janela não será editável: a loja desativa a antiga e cria outra.

### Devolver as vagas uma única vez

A expiração já usa este caminho, sem motivo: o passo 1 grava `status = 'expired'`, `holds_capacity = false`, `version + 1` e a hora em que a reserva terminou, com a condição `status = 'pending_payment'`. O SQL abaixo é o desenho completo.

Expiração, cancelamento em `confirmed` e valor pago divergente usam o mesmo caminho. O primeiro comando pertence ao módulo de pedidos: `$3` é o status novo, `$4` o esperado e `$5` o motivo do cancelamento, nulo na expiração.

```sql
-- Liberação, passo 1: soltar a reserva no pedido
UPDATE orders
SET status = $3::text, cancellation_reason = $5::text,
    holds_capacity = false, version = version + 1
WHERE tenant_id = $1::uuid AND id = $2::uuid
  AND status = $4::text
  AND holds_capacity
RETURNING slot_id, units;
```

**Só se uma linha voltar**, o módulo de agenda executa o segundo, na mesma transação, com o `slot_id` e o `units` recebidos. Ele mexe só na linha do horário e não entra na fila da loja. Zero linhas significa que a devolução passaria do total reservado, e ela é recusada:

```sql
-- Liberação, passo 2: devolver as vagas ao horário
UPDATE capacity_slots
SET reserved_units = reserved_units - $3::int
WHERE tenant_id = $1::uuid AND id = $2::uuid AND reserved_units >= $3::int;
```

Uma segunda tentativa espera a primeira terminar, encontra o status alterado e recebe zero linhas.

### Resultado dos testes locais

| Cenário | Resultado |
|---|---|
| 50 reservas simultâneas para 10 vagas, 3 rodadas | 10 aceitas em cada rodada |
| 50 liberações simultâneas do mesmo pedido, 3 rodadas | 1 liberação em cada rodada |
| Expiração e confirmação disputando o mesmo pedido, 20 rodadas | Um só vencedor em cada uma, com vagas corretas |
| Clique duplo na última vaga | Um pedido; a repetição o encontrou pela chave |
| Data de outro dia da semana, bloqueada, fechada, próxima, passada ou distante demais | Recusadas |
| Acesso a outra loja, CEP sobreposto, total ou status incoerente | Recusados |
| Horário cruzado na semana, e horário novo que cruza com o registro de uma data | Recusados; encostados foram aceitos |
| 50 criações simultâneas do registro da mesma data | 1 criado |
| Segundo vínculo ativo da mesma conta | Recusado; aceito após revogar o primeiro |

## 6. Índices

Chaves primárias e restrições `UNIQUE` já criam índices. Além delas:

```sql
-- Índices adicionais
CREATE UNIQUE INDEX memberships_one_active_idx ON memberships (user_id) WHERE revoked_at IS NULL;
CREATE UNIQUE INDEX invitations_one_open_idx ON invitations (tenant_id, email)
  WHERE accepted_at IS NULL AND cancelled_at IS NULL AND replaced_at IS NULL;
CREATE INDEX sessions_user_idx ON sessions (user_id);
CREATE UNIQUE INDEX product_images_product_idx ON product_images (tenant_id, product_id, position);
CREATE INDEX capacity_slots_date_idx ON capacity_slots (tenant_id, slot_date);
CREATE INDEX orders_slot_idx ON orders (tenant_id, slot_id);
CREATE INDEX order_items_order_idx ON order_items (tenant_id, order_id);
CREATE INDEX order_status_history_order_idx
  ON order_status_history (tenant_id, order_id, created_at);
CREATE INDEX outbox_messages_ready_idx ON outbox_messages (available_at)
  WHERE processed_at IS NULL AND dead_at IS NULL;
```

| Índice | Consulta que o justifica |
|---|---|
| `memberships_one_active_idx` | Loja do usuário após o login; também garante a RN-22 |
| `invitations_one_open_idx` | Convites da loja no painel; também garante um convite aberto por e-mail e loja |
| `sessions_user_idx` | Apagar todas as sessões ao trocar a senha |
| `product_images_product_idx` | Fotos de um produto, em ordem; impede duas na mesma posição |
| `capacity_slots_date_idx` | Disponibilidade e agenda de um período |
| `orders_slot_idx` | Pedidos do dia: a data leva aos horários, e estes aos pedidos (RF-19) |
| `order_items_order_idx` | Itens de um pedido |
| `order_status_history_order_idx` | Linha do tempo do pedido |
| `outbox_messages_ready_idx` | Próximo lote do worker; mensagens concluídas saem do índice |

As restrições únicas atendem outras buscas, como `slug`, `email`, `code`, hashes de token e a conta de um link de senha. `provider_payment_id` localiza a loja quando o aviso de estorno não traz o checkout.

**Sem índice próprio, de propósito:** status do pedido, porque a data já reduz a lista; produtos, janelas e áreas de entrega, porque a chave primária já separa a loja e se esperam poucas linhas (hipótese).

**Efeito da RLS nos índices.** Com RLS, uma condição da consulta só entra na busca do índice se o operador for `LEAKPROOF`, isto é, garantidamente incapaz de revelar valores de linhas escondidas. Comparações de `uuid`, `text`, `date` e `integer` são. As de `enum` e de intervalos não são. No teste, o operador de intervalo deixou de usar o índice de CEP com RLS ativa. A busca de taxa usará `cep_start <= $2 AND cep_end >= $2` entre as áreas da loja.

## 7. Transações e travas

O nível de isolamento é o padrão, `READ COMMITTED`. Nenhuma chamada de rede ocorre dentro de uma transação.

| Transação | Ordem das escritas |
|---|---|
| Criar pedido | horário → contador → pedido, itens, histórico, link e outbox |
| Salvar checkout | trava o pedido e confere `pending_payment` → pagamento → `provider_checkouts` |
| Confirmar no prazo | pedido → pagamento → histórico e outbox |
| Confirmar com atraso | pedido → horário → pagamento → histórico e outbox |
| Expirar, cancelar em `confirmed` ou recusar valor divergente | pedido → horário → pagamento → histórico e outbox |
| Avançar status | pedido → histórico e outbox |
| Ajustar capacidade ou bloquear | horário |
| Receber webhook | evento → outbox |
| Pegar lote da outbox | mensagens, com `FOR UPDATE SKIP LOCKED` |

**Regra:** quem altera um pedido existente trava o pedido antes do horário. Isso evita que duas transações esperem uma pela outra (deadlock). A criação começa pelo horário sem risco, porque ninguém mais enxerga o pedido novo.

## 8. Migrations com Prisma

Migration é um arquivo versionado que altera o banco. O fluxo será gerar com `prisma migrate dev --create-only`, editar o SQL e aplicar. O CI aplicará todas em um banco vazio.

| No `schema.prisma` | Em SQL manual |
|---|---|
| Tabelas, colunas e valores padrão | Extensão `btree_gist` |
| Chaves compostas e `UNIQUE` | `CHECK` e `EXCLUDE` |
| Índices comuns | RLS, políticas, usuários e permissões |

O Prisma 7 aceita índices parciais (com `WHERE`) como [recurso em Preview](https://www.prisma.io/docs/orm/prisma-schema/data-model/indexes). Usá-lo ou escrever SQL será decidido na etapa 1. Toda migration gerada será revisada, para não remover algo criado à mão.

### Mudança sem parada

No deploy, as versões antiga e nova convivem. Mudanças incompatíveis seguem três passos, em deploys separados:

1. **Expandir:** criar a coluna nova, aceitando nulo, e escrever nas duas.
2. **Migrar:** preencher os dados antigos em lotes e passar a ler da nova.
3. **Contrair:** remover a antiga quando nenhuma versão a usar.

Cuidados com tabelas em uso:

- definir `lock_timeout`, para a migration desistir em vez de formar fila;
- criar `CHECK` e chave estrangeira com `NOT VALID` e validar depois;
- criar índices com `CREATE INDEX CONCURRENTLY`, em migration própria, porque o comando não roda dentro de transação.

### Duas armadilhas da RLS

**Preenchimento de dados.** Com `FORCE`, um `UPDATE` do usuário de migrations sem loja definida altera **zero linhas, sem erro**. É preciso percorrer as lojas:

```sql
-- Preenchimento por loja (coluna de exemplo)
DO $$
DECLARE
  t uuid;
BEGIN
  FOR t IN SELECT id FROM tenants LOOP
    PERFORM set_config('app.tenant_id', t::text, true);
    UPDATE orders SET example_new_column = code
    WHERE tenant_id = t AND example_new_column IS NULL;
  END LOOP;
END $$;
```

**Backup lógico.** Com `FORCE`, o `pg_dump` falhou quando executado pelo dono das tabelas. Isso afeta o backup feito antes de destruir o ambiente na [AWS](ADR/0010-ec2-hosting.md). No teste, funcionou desligar `FORCE`, copiar e religar, o que deve ser feito com a aplicação parada.

## 9. Dados pessoais

| Tabela | Dados pessoais | Cuidado |
|---|---|---|
| `orders` | Nome, e-mail e telefone do comprador; nome, telefone e endereço do destinatário | Nunca em logs |
| `order_items` | `card_message` pode ser íntima | Mesmo cuidado do pedido |
| `users` | Nome, e-mail e hash da senha | O hash nunca sai do módulo de identidade |
| `sessions` | Horários de uso ligados a uma pessoa | Apagar as vencidas |
| `invitations` | E-mail do convidado | Apagar após aceite ou vencimento |
| `tenants` | Telefone e endereço de retirada, que podem ser pessoais | Ficam públicos na vitrine; a tela avisa a loja |
| `order_status_history` | Autor da mudança | Visível só à equipe |
| `outbox_messages`, `payment_events` | Nenhum | Só IDs; a outbox não guarda o erro, que vai para o log sem a mensagem |

CPF e dados bancários não são armazenados (RN-20).

## 10. Pontos em aberto

1. **Retenção:** prazo para anonimizar pedidos e limpar sessões, tokens, convites, eventos e mensagens concluídas.
2. **Versão do PostgreSQL:** fixar na etapa 1 e repetir os testes nela.
3. **Backup com RLS na AWS:** confirmar o procedimento no ambiente publicado. Se o banco ficar no RDS ([ADR 0010](ADR/0010-ec2-hosting.md)), considerar que o usuário principal dele [não é superusuário](https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/Appendix.PostgreSQL.CommonDBATasks.Roles.rds_superuser.html).
