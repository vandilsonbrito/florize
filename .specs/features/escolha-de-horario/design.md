# Escolha de horário Design

**Spec**: `.specs/features/escolha-de-horario/spec.md`
**Status**: Approved
**Approved**: 2026-12-26 - user: "Sim"

Segue `docs/architecture/ENGINEERING_GUIDE.md` (AD-032). Verificado para este plano em 26/12/2026: o ViaCEP respondeu a três consultas em cerca de 0,4 s, e um CEP desconhecido volta com status 200 e `{ "erro": "true" }`. Nenhum código foi executado.

**Nenhum serviço pago, nenhuma dependência nova e nenhuma mudança no banco.**

---

## Architecture Overview

```mermaid
flowchart LR
  L[Página da loja: Próxima vaga] --> D[GET availability]
  T[Tela Entrega e horário] --> D
  T --> C[GET delivery, já existe]
  T --> E[GET address]
  D --> B[(semana, registros e datas fechadas)]
  E --> C2[área atende o CEP?] --> V[ViaCEP, até 3 s]
```

| Parte | O que ganha |
|---|---|
| `scheduling` (api) | Consulta de disponibilidade e de endereço |
| `tenants` (api) | O perfil público diz se a loja faz entrega |
| Web | A tela no lugar da página temporária, a linha "Próxima vaga" e a página temporária da etapa de dados |

---

## Options and Recommendations

### 1. Onde calcular a disponibilidade

| Opção | A favor | Contra |
|---|---|---|
| **A. Uma consulta lê de hoje até o limite, e funções puras decidem (recomendada)** | Uma regra só para a semana mostrada, o primeiro horário e a próxima vaga. Testes rápidos | Lê todas as datas mesmo para mostrar 7. Com 30 dias e 6 horários por dia, são 180 linhas |
| B. Consultas separadas para a semana e para o primeiro horário | Lê menos no limite de 365 dias | A mesma regra escrita duas vezes, com risco de divergir |

A comparação da antecedência fica no SQL, com a mesma expressão que a reserva já usa, para as duas nunca discordarem.

### 2. Onde guardar a escolha

| Opção | A favor | Contra |
|---|---|---|
| **A. `sessionStorage`, por loja (recomendada)** | Volta ao recarregar e ao retornar da etapa de dados. Some ao fechar a aba | Não passa para outra aba |
| B. No endereço da página | Sem armazenamento | O CEP iria para o histórico e para os logs |

---

## Code Reuse Analysis

### Existing Components to Leverage

| Component | Location | How to Use |
|---|---|---|
| Regra de um dia | `apps/api/src/scheduling/infrastructure/slot.repository.ts` | `listDay` é o modelo da consulta de várias datas |
| Limites da reserva | `apps/api/src/scheduling/infrastructure/slot.repository.ts` | A expressão de antecedência de `takePlaces` |
| Consulta de CEP | `apps/api/src/scheduling/application/delivery-lookup.ts` | Decide se o ViaCEP é chamado |
| Áreas ligadas | `apps/api/src/tenants/active-delivery-areas.ts` | Responde se a loja faz entrega |
| `TimeSlotPicker`, `CepField`, `CheckoutSteps`, `ScreenState`, `Loading` | `apps/web/src/components/` | Como estão. Só o seletor passa a aceitar a grade sem "Outra data" |
| Datas e horas | `apps/web/src/app/painel/agenda/format-date.ts` e `week-rows.ts` | `formatDate` e `formatWindow` vão para `apps/web/src/lib/` |
| Log sem CEP | `apps/web/src/proxy.ts` | Já protege todo endereço com `cep`; nada muda |

### Integration Points

| System | Integration Method |
|---|---|
| `vitrine-e-carrinho` | `useCart` dá a quantidade e o subtotal |
| `agenda-e-capacidade` | Lê as tabelas da agenda. `Reservations` só entra nos testes |
| `checkout-e-reserva` | Lê a escolha salva e troca a página `/loja/[slug]/dados` |

---

## Components

### Disponibilidade (api)

- **Purpose**: dizer o que cada data oferece para uma quantidade.
- **Location**: `apps/api/src/scheduling/`: `infrastructure/availability.repository.ts`, `domain/availability.ts`, `application/read-availability.ts`, `presentation/storefront-availability.controller.ts`
- **Interfaces**:
  - `listDates(tx, { from, to, now, timezone, minLeadHours }): Promise<AvailableDate[]>`
  - `findFirst(dates, quantity)` e `getWeek(dates, date)`, funções puras
- **Dependencies**: `StoreScheduleService`, de `tenants`

### Endereço (api)

- **Purpose**: rua, bairro e cidade de um CEP atendido.
- **Location**: `apps/api/src/scheduling/infrastructure/viacep.ts` e `application/address-lookup.ts`
- **Interfaces**: `find(cep): Promise<Address | null>`, que nunca lança erro: registra o tipo da falha e devolve `null`
- **Dependencies**: `fetch` do Node e a variável `VIACEP_URL`, com o endereço oficial como padrão

A área é lida primeiro, em uma transação curta. O ViaCEP é chamado depois que ela termina, e só se o CEP é atendido.

### Contrato HTTP

| Rota | Quem | Sucesso | Erro |
|---|---|---|---|
| `GET /stores/{slug}/availability?quantity=&date=` | qualquer pessoa | 200 | 404; 422 |
| `GET /stores/{slug}/address?cep=` | qualquer pessoa | 200 | 404; 422 |
| `GET /stores/{slug}/delivery?cep=` | qualquer pessoa | já existe | 404; 422 |
| `GET /stores/{slug}` | qualquer pessoa | 200, passa a ter `isDeliveryOffered` | 404 |

```json
{
  "today": "2027-05-06",
  "days": [
    {
      "date": "2027-05-06",
      "isClosed": false,
      "windows": [
        { "id": "018f...", "startsAt": "10:00", "endsAt": "12:00", "vacancies": 5, "isPastLeadTime": false }
      ]
    }
  ],
  "previousDate": null,
  "nextDate": "2027-05-13",
  "firstAvailable": { "date": "2027-05-06", "windowId": "018f...", "startsAt": "10:00", "endsAt": "12:00" }
}
```

```json
{ "address": { "street": "Rua Comendador Araújo", "neighborhood": "Centro", "city": "Curitiba", "state": "PR" } }
```

- `quantity` é obrigatória, de 1 a 20. `date` é opcional.
- Os dias são grupos de 7 contados a partir de hoje. A resposta traz o grupo que contém `date`; sem ela, o do primeiro horário possível; sem nenhum possível, o de hoje. O último grupo pode ter menos de 7 dias.
- `date` antes de hoje vale como hoje, e depois do limite vale como o limite.
- `previousDate` e `nextDate` são o valor de `date` para mudar de grupo, ou `null` nas pontas.
- `firstAvailable` considera todas as datas até o limite. É `null` quando não há horário possível.
- Um dia fechado, sem horários ou só com bloqueados vem com `isClosed: true` e `windows` vazio, sem dizer por quê.
- `address` é `null` se o ViaCEP falhou, se não conhece o CEP ou se a loja não o atende. Um campo vazio no ViaCEP vira `null`.

### Tela de entrega e horário (web)

- **Purpose**: escolher como receber, o dia e o horário.
- **Location**: `apps/web/src/app/loja/[slug]/horario/`

| Arquivo | Função |
|---|---|
| `page.tsx`, `schedule-view.tsx` | Loja lida no servidor; o restante, no navegador, porque o carrinho está nele |
| `use-availability.ts`, `to-picker-days.ts` | Consulta e textos do seletor |
| `receive-choice.tsx`, `use-delivery.ts` | Entrega ou retirada, CEP, taxa e endereço |
| `order-summary.tsx` | Data, horário, forma de receber, total e botão |
| `apps/web/src/lib/time-choice.ts` | Escolha salva no `sessionStorage` |
| `apps/web/src/app/loja/[slug]/dados/page.tsx` | Página temporária da etapa de dados |
| `apps/web/src/app/loja/[slug]/next-slot.tsx` | "Próxima vaga", carregada à parte para não atrasar a foto |

---

## Data Models

Nenhuma tabela muda. A escolha salva no navegador:

```ts
interface TimeChoice {
  method: 'delivery' | 'pickup';
  cep: string;
  feeCents: number | null;
  address: Address | null;
  date: string | null;
  windowId: string | null;
}
```

Ela é um rascunho. `checkout-e-reserva` confere de novo taxa, horário e vagas no servidor.

---

## Execution Model

| Onda | Quem constrói | O quê |
|---|---|---|
| 1 | Fases 1 (api) e 2 (telas), ao mesmo tempo | A tela usa uma api falsa com o contrato acima |
| 2 | Fase 3 | Jornada com tudo real, acessibilidade e verificação |

Dois pull requests para a `develop`: a api; depois as telas, com o fechamento.

---

## Error Handling Strategy

| Error Scenario | Handling | User Impact |
|---|---|---|
| Horários não carregam | Tela de falha da captura | "Tentar de novo" e "Falar com a loja" |
| Loja despublicada | 404 | Página não encontrada |
| Consulta da taxa falha | Nada é decidido | "Não foi possível consultar o CEP", com "Tentar de novo" |
| ViaCEP lento, com erro ou sem o CEP | `address: null` e log com o tipo da falha | Só a taxa aparece, e a compra continua |
| "Próxima vaga" não carrega | A linha some | O restante da página abre normalmente |
| Horário marcado deixa de existir ao voltar | Marca o primeiro possível do dia ou, sem ele, do grupo mostrado | O resumo mostra a nova escolha |

---

## Risks & Concerns

| Concern | Location (file:line) | Impact | Mitigation |
|---|---|---|---|
| A disponibilidade e a reserva discordam | `apps/api/src/scheduling/infrastructure/slot.repository.ts` | O cliente escolhe um horário que a reserva recusa | Um teste reserva cada horário mostrado como possível |
| Limite de 365 dias lê muitas linhas | `apps/api/src/scheduling/infrastructure/` | Resposta lenta | O teste cobre o limite máximo, e a RNF-01 é medida na publicação |
| Rotas públicas sem limite de leituras | `apps/api/src/scheduling/presentation/` | Alguém usa a loja para consultar o ViaCEP em excesso | Só CEPs atendidos chegam a ele. O limite fica para o proxy, na publicação |
| O ViaCEP não promete disponibilidade | `viacep.ts` | Sem endereço sugerido | A compra não depende dele (AD-008) |
| "Próxima vaga" desloca o topo da página | `apps/web/src/app/loja/[slug]/hero.tsx` | A página pula ao abrir | O espaço da linha fica reservado, e o teste de velocidade continua valendo |
| Perfil público ganha um campo | `apps/api/src/tenants/stores.service.ts` | Testes que comparam a resposta inteira mudam | O campo é só acrescentado |

---

## Tech Decisions

| Decision | Choice | Rationale |
|---|---|---|
| "Próxima vaga" | A mesma rota, com quantidade 1 | Uma rota a menos, e a regra não diverge |
| Endereço | Rota separada da taxa | A taxa aparece sem esperar o ViaCEP |
| Primeiro grupo mostrado | O que tem o primeiro horário possível | Em uma semana sem vaga, o cliente não precisa procurar |
