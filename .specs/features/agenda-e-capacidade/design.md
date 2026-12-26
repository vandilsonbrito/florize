# Agenda e capacidade Design

**Spec**: `.specs/features/agenda-e-capacidade/spec.md` (aprovada em 26/12/2026)
**Status**: Approved
**Approved**: 2026-12-26 - user: "aprovo os dois planos com as três escolhas, pode seguir"

Segue `docs/architecture/ENGINEERING_GUIDE.md` (AD-032), citado aqui como "guia", e o ADR 0004.

"Medido" quer dizer executado nesta máquina, em um PostgreSQL 18.7 temporário. O restante segue peças que já existem no código.

**Nenhum serviço pago e nenhuma dependência nova.**

---

## Architecture Overview

A semana é uma lista de horários. Uma data só ganha registro próprio quando alguém reserva, ajusta ou bloqueia um horário nela. Reservar é um comando do banco que confere e ocupa as vagas de uma vez.

```mermaid
sequenceDiagram
  participant C as quem reserva
  participant B as banco
  participant D as dona ou dono
  C->>B: entra na fila da loja, junto de outras reservas
  C->>B: cria o registro da data, se não existe
  C->>B: ocupa as vagas, se ainda cabem
  D->>B: salvar a semana, bloquear ou fechar
  Note over D,B: espera só as reservas que chegaram antes
  C->>B: confirma
  B-->>D: segue, já vendo as reservas
```

| Parte | O que ganha |
|---|---|
| `scheduling` (api) | Módulo novo: semana, datas, bloqueios, fechamentos, ocupar e devolver vagas |
| `tenants` (api) | Entrega a outros módulos o fuso, a antecedência e o limite de dias, e grava a antecedência |
| Banco | Três tabelas, a extensão `btree_gist` (já vem com o PostgreSQL) e uma permissão |
| Web | Tela `/painel/agenda` |

---

## Options and Recommendations

A primeira opção de cada tabela é a recomendada.

### 1. Como a api reconhece um horário da semana

| Opção | A favor | Contra |
|---|---|---|
| **A. Pelo dia, início e fim, sem ID vindo da tela (recomendada)** | Mudar o início já é um horário novo, como a spec pede. Repetir o envio não cria dois. Um horário recriado igual volta a ser o mesmo. Não há ID de outra loja para tratar | Muda o texto da AGEN-95, que falava em ID enviado |
| B. A tela envia o ID de cada horário | É como os produtos fazem | Mais regras: ID desconhecido, ID repetido e ID com horário mudado |

### 2. Como provar que os testes da reserva pegam defeitos

A AD-011 pede teste de mutação na reserva: estragar o código de propósito e ver um teste falhar.

| Opção | A favor | Contra |
|---|---|---|
| **A. Tirar uma condição por vez do comando de reserva, com um roteiro escrito (recomendada)** | Sem dependência. Atinge as condições que protegem as vagas, que estão no SQL | É executado à mão quando a reserva muda |
| B. Stryker, ferramenta gratuita | Automático | Não altera condições dentro do SQL, onde está a regra. Mais duas dependências e uma rodada lenta |

---

## Code Reuse Analysis

### Existing Components to Leverage

| Component | Location | How to Use |
|---|---|---|
| Transação da loja | `apps/api/src/shared/database/database.service.ts` | `withTenant` em todo caso de uso |
| Acesso por papel | `apps/api/src/tenants/access.guard.ts` | Leitura para a equipe; `@Access('owner')` em toda escrita |
| Restrição violada | `apps/api/src/shared/database/database-errors.ts` | Só como segunda barreira |
| Grade | `apps/web/src/components/schedule-editor/` | Ganha um espaço para as ações da linha |
| Abas | `apps/web/src/components/tabs/tabs.tsx` | Passa a aceitar a aba aberta por fora |
| `ConfirmDialog`, `Alert`, `Field`, `Checkbox`, `Loading`, `ScreenState`, `Toast` | `apps/web/src/components/` | Como estão |

### Integration Points

| System | Integration Method |
|---|---|
| `checkout-e-reserva` | Chama `reserve` e `release` na transação do pedido |
| `escolha-de-horario` | Lê os horários de cada data deste módulo |
| `areas-de-entrega` | Mesmo módulo `scheduling`, em arquivos separados |
| `pedidos-do-dia` | Abre `/painel/agenda?data=2027-01-02` |

---

## Components

### Regras da semana (api)

- **Purpose**: decisões sem banco nem HTTP.
- **Location**: `apps/api/src/scheduling/domain/week.ts` e `store-date.ts`
- **Interfaces**:
  - `findOverlap(windows): [number, number] | null`, com a posição dos dois horários que se cruzam
  - `getToday(timezone, now): string`, como `"2027-05-06"`

### Casos de uso (api)

- **Purpose**: um arquivo por ação, cada um com a própria transação.
- **Location**: `apps/api/src/scheduling/application/`
- **Interfaces**:
  - `read-week.ts`, `save-week.ts`: a semana e a antecedência; ao salvar, devolve as datas que não mudaram
  - `read-day.ts`, `adjust-capacity.ts`, `block-window.ts`: um horário em uma data
  - `closures.ts`, `list-blocks.ts`: datas fechadas e horários bloqueados
  - `reservations.ts`: `reserve(tx, { windowId, date, units }): Promise<string>`, que devolve o ID do registro, e `release(tx, slotId, units): Promise<void>`
- **Dependencies**: `week.repository.ts`, `slot.repository.ts` e `closure.repository.ts`, em `infrastructure/`; `StoreScheduleService`, de `tenants`

`index.ts` expõe só `reserve` e `release`. Quem chama é dono da transação, então uma recusa desfaz tudo, inclusive o registro recém-criado.

**Ordem das travas:** fila da loja, depois horário. A fila é uma trava do PostgreSQL ligada ao ID da loja (`pg_advisory_xact_lock`), que acaba com a transação. As reservas entram nela juntas; salvar a semana, ajustar, bloquear e fechar entram sozinhas. Quem chega depois não passa na frente de quem espera. Devolver vagas mexe só na linha do horário.

**Pagamento atrasado:** `pagamento-asaas` precisa reservar sem exigir a antecedência (PAGA-62). Essa opção nasce lá, junto do primeiro uso e do teste dela.

### Contrato HTTP

| Rota | Quem | Sucesso | Erro |
|---|---|---|---|
| `GET /store/schedule` | equipe | 200, semana | - |
| `PUT /store/schedule` | `owner` | 200, semana e `unchangedDates` | 422 |
| `GET /store/schedule/days/{date}` | equipe | 200, dia | 422 |
| `PUT /store/schedule/days/{date}/windows/{id}` | `owner` | 200, dia | 404; 409 `CAPACITY_BELOW_RESERVED`; 422 |
| `PUT` e `DELETE .../windows/{id}/block` | `owner` | 200, dia | 404; 422 |
| `GET /store/schedule/blocks` | equipe | 200, página | 422 |
| `GET /store/schedule/closures` | equipe | 200, página | 422 |
| `PUT /store/schedule/closures/{date}` | `owner` | 204 | 409 `RESERVED_CHANGED`; 422 |
| `DELETE /store/schedule/closures/{date}` | `owner` | 204 | 422 |

```json
{ "today": "2026-12-26", "minLeadHours": 2,
  "windows": [{ "weekday": 6, "startsAt": "08:00", "endsAt": "12:00", "capacity": 10 }] }
```

```json
{ "date": "2027-01-02", "isPast": false, "closure": null,
  "windows": [{ "id": "018f...", "startsAt": "08:00", "endsAt": "12:00", "capacity": 10, "reserved": 7,
    "isBlocked": false, "followsWeek": false }] }
```

- `weekday` vai de 0 (domingo) a 6. `closure` é `null` ou `{ "reason": "Feriado" }`, e `reason` pode ser `null`.
- `followsWeek` é falso quando existe registro próprio. A tela usa isso para o aviso antes de bloquear.
- Horários cruzados: 422 com `WINDOWS_OVERLAP` nas duas posições, como `windows.0` e `windows.1`.
- Vagas abaixo do reservado: 409 com `details.reservedUnits`.
- Fechar leva `{ "reason": "Feriado", "expectedReservedUnits": 30 }`, o total que a pessoa viu. Se o total mudou, 409 com `details.reservedUnits`, e a tela pede a confirmação com o número novo.
- Um horário que a data não oferece, inclusive um novo escondido por um registro antigo, responde 404 ao ajustar, bloquear ou liberar, sem criar registro.
- Data anterior a hoje: 422 com `PAST_DATE` em `date`.
- A semana aceita até 168 horários (24 por dia). Bloqueios e fechamentos vêm em páginas, no formato do guia.
- `PUT /store/schedule` recebe a semana sem `today`: `{ "minLeadHours": 2, "windows": [...] }`.
- `PUT .../windows/{id}` recebe `{ "capacity": 8 }`. `PUT .../block` não tem corpo.
- `unchangedDates` é a lista de datas, como `["2027-01-02"]`, vazia quando nenhuma ficou de fora.
- Item de `blocks`: `{ "date": "2027-01-02", "windowId": "018f...", "startsAt": "08:00", "endsAt": "12:00", "reserved": 9 }`.
- Item de `closures`: `{ "date": "2027-01-02", "reason": "Feriado" }`, e `reason` pode ser `null`.

### Tela Agenda (web)

- **Purpose**: `/painel/agenda`, com as abas "Semana padrão" e "Por data".
- **Location**: `apps/web/src/app/painel/agenda/`

| Arquivo | Função |
|---|---|
| `page.tsx`, `schedule-screen.tsx` | Lê a semana no servidor e guarda o que foi digitado nas duas abas |
| `week-rows.ts` | Funções puras: lista da api em linhas da grade, e o contrário |
| `week-tab.tsx`, `window-form.tsx`, `lead-time.tsx` | Grade, "Novo horário", editar, remover e antecedência |
| `unchanged-dates.tsx` | Aviso com as datas, cada uma com link |
| `day-tab.tsx`, `day-windows.tsx`, `use-day.ts` | Horários de uma data |
| `closures-card.tsx`, `blocks-card.tsx` | Fechar, reabrir, bloquear e liberar |

O que foi digitado fica em `schedule-screen.tsx`, acima das abas, e por isso não se perde ao trocar. "Fechar uma data" lê o dia antes, para dizer quantos arranjos estão reservados, e envia esse total.

---

## Data Models

Todas com `tenant_id`, chave `(tenant_id, id)` quando há `id`, RLS forçado e permissão só do necessário.

| Tabela | Colunas | Restrições |
|---|---|---|
| `schedule_windows` | `id`, `weekday`, `starts_at`, `ends_at`, `capacity_units`, `is_active` | Fim depois do início; vagas de 1 a 99; um só por dia, início e fim; os ativos não se cruzam |
| `capacity_slots` | `id`, `window_id`, `slot_date`, `starts_at`, `ends_at`, `capacity_units`, `reserved_units`, `is_blocked` | Um por horário e data; reservado entre 0 e as vagas; sem cruzar na mesma data |
| `schedule_closures` | `closed_date`, `reason` | Chave `(tenant_id, closed_date)`; motivo de até 100 caracteres |
| `tenants` | `min_lead_hours`, que já existe | Só 2, 4 ou 24; a api passa a poder mudar |

**Salvar a semana**, em uma transação: entra na fila da loja; desliga os horários que saíram; cria, religa ou atualiza os que vieram; procura as datas que não mudaram.

**Datas que não mudaram**: registros de hoje em diante do próprio horário alterado, ou de um horário antigo que cruza com ele.

**Medido:**

| O quê | Resultado |
|---|---|
| 50 reservas ao mesmo tempo, 10 vagas, data sem registro, 5 rodadas | 10 aceitas em todas, um registro, nenhum erro nem espera infinita |
| Trocar 8h às 12h por 8h às 10h e 10h às 12h em um salvamento | Aceito, e a data com registro apareceu na lista |
| Mudar a agenda com 50 reservas emendadas, 5 tentativas, limite de 2 s | Com a fila, as 5 passaram. Travando a linha da loja, as 5 foram recusadas. As reservas andaram na mesma velocidade |

Por que travar: a reserva lê a semana e ocupa as vagas em comandos separados, e a semana não pode mudar entre eles (AGEN-86).

---

## Execution Model

| Onda | Quem constrói | O quê |
|---|---|---|
| 1 | Fases 1 (api) e 2 (tela), ao mesmo tempo | A tela usa uma api falsa com o contrato acima |
| 2 | Fase 3 | Jornada com tudo real, acessibilidade e verificação |

Dois pull requests para a `develop`: a api; depois a tela, com o fechamento.

---

## Error Handling Strategy

| Error Scenario | Handling | User Impact |
|---|---|---|
| Horários cruzados | 422, nada é gravado | Diz o dia e os dois horários |
| Vagas abaixo do reservado | 409, nada é gravado | Campo em erro e alerta com "Bloquear horário" |
| Gravação falha | Transação desfeita | O que foi digitado fica na tela, com nova tentativa |
| Agenda não carrega | `ScreenState` de erro | "Tentar de novo", sem semana vazia |
| Horário de outra loja ou que não existe na data | 404 igual | "Este horário não existe mais", e o dia é lido de novo |
| Reserva recusada | `SLOT_UNAVAILABLE`, e a transação de quem chamou é desfeita | Definido em `checkout-e-reserva` |

---

## Risks & Concerns

| Concern | Location (file:line) | Impact | Mitigation |
|---|---|---|---|
| Reservas da mesma loja esperam enquanto a agenda é salva | `apps/api/src/scheduling/infrastructure/` | Uma espera curta | Transação curta, sem rede dentro |
| Configurações ainda travam a linha da loja | `apps/api/src/tenants/store.repository.ts` | Quando existirem pedidos, salvar Configurações pode não ter vez no pico | Conferir em `checkout-e-reserva`, que cria a tabela de pedidos |
| `Tabs` apaga o que foi digitado ao trocar de aba | `apps/web/src/components/tabs/tabs.tsx` | Contra a AGEN-02 | Os dados ficam acima das abas. Teste nos dois sentidos |
| `DATABASE_DESIGN.md` não mostra todas as colunas | `docs/architecture/DATABASE_DESIGN.md` | Documento e banco diferentes | A T1 atualiza o diagrama e os comandos |
| A captura mostra reservas na semana | `captures/painel-05-agenda.png` | Quem compara estranha | Já está nas diferenças da spec |
| Ainda não há pedidos | `spec.md`, AGEN-37, 43 e 51 | Não dá para provar com pedidos | Provado com reservas feitas por `reserve`; `checkout-e-reserva` repete com pedidos |
| Relógio nos testes de data | `apps/api/src/scheduling/domain/store-date.ts` | Teste que falha à noite | A hora atual vem do processo, e o teste a fixa |

---

## Tech Decisions

| Decision | Choice | Rationale |
|---|---|---|
| Horário editado | O antigo é desligado e nasce outro | O dia, o início e o fim nunca mudam em um registro |
| Horário removido e recriado igual | Volta a ser o mesmo | As datas com registro dele continuam ligadas a ele |
| Confirmação ao fechar | Leitura do dia e o total visto no envio | Ninguém fecha uma data com um número antigo |
| Bloquear uma data distante | Aceito, sem limite | A spec só recusa o passado |
