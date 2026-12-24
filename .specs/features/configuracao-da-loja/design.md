# Configuração da loja Design

**Spec**: `.specs/features/configuracao-da-loja/spec.md` (aprovada em 24/12/2026)
**Status**: Approved
**Approved**: 2026-12-24 - user: "sim, faz o merge do #9 e aprovo os três designs"

Segue `docs/architecture/ENGINEERING_GUIDE.md` (AD-032), citado aqui como "guia", e reaproveita as peças do design de `cadastro-e-login`, que ainda é um rascunho. Se aquele design mudar, este precisa ser conferido de novo.

"Conferido" quer dizer executado em um protótipo descartável, com Node 24.24, PostgreSQL 18.7, Prisma 7.10.1, NestJS 12.7.6 e Zod 4.6.7. As telas não foram prototipadas.

**Nenhuma dependência nova e nenhum custo.**

---

## Architecture Overview

Tudo fica em `tenants`, um módulo simples: controller, service, repositório e uma função pura com a regra de publicação (RN-23). Salvar e publicar seguem os mesmos passos: travar a linha da loja, montar como ela ficaria, conferir a regra e gravar.

```mermaid
sequenceDiagram
  participant W as Tela de Configurações
  participant A as AccessGuard (login)
  participant S as StoreSettingsService
  participant D as PostgreSQL
  W->>A: PUT /api/v1/store/settings ou /store/publication
  A-->>W: 401 ou 403, antes de tocar na loja
  A->>S: loja do vínculo + entrada validada
  S->>D: BEGIN; SELECT ... FOR UPDATE na linha da loja
  Note over S,D: outra mudança da mesma loja espera aqui
  S->>S: findPublicationGaps(loja atual + mudança)
  S-->>W: 409 STORE_INCOMPLETE, com todas as pendências
  S->>D: UPDATE tenants; COMMIT
  D-->>S: endereço repetido: tenants_slug_key
  S-->>W: 409 SLUG_TAKEN
  S-->>W: 200 ou 204
```

---

## Options and Recommendations

A primeira opção de cada tabela é a recomendada.

### 1. O ciclo entre `tenants` e `scheduling`

`tenants` precisa saber se há área de entrega ativa, e `scheduling` já depende de `tenants`. A AD-032 decidiu a solução: `tenants` declara uma interface e `scheduling` a implementa. Falta decidir **o que existe agora**, quando ainda não há tabela de áreas.

| Opção | A favor | Contra |
|---|---|---|
| **A. Só a regra pura e a trava agora; a interface nasce em `areas-de-entrega` (recomendada)** | Nada sem uso. A regra já recebe `hasActiveDeliveryArea`, e o service passa `false`, que é a verdade enquanto não existem áreas | CONF-26 e CONF-48 são provados na regra, por teste de unidade. A prova pela api vem em `areas-de-entrega` |
| B. Declarar a interface agora, com uma implementação provisória que responde "não há área" | CONF-26 e CONF-48 já testados pela api, com uma implementação de teste | Uma classe e uma ligação que serão trocadas; o guia (seção 9) proíbe código para o futuro |
| C. Criar já um módulo `scheduling` mínimo | A ligação final fica pronta | Módulo inteiro sem função |

**O que existe nesta spec:** `findPublicationGaps`, a trava da linha da loja e a restrição do banco (opção 2).

**O que `areas-de-entrega` acrescenta**, só para registro:

1. Em `tenants`, a interface com um método, `hasActive(tx): Promise<boolean>`, no lugar do `false`.
2. Em `scheduling`, a implementação, que consulta as áreas da loja com o mesmo `tx`.
3. Toda mudança na retirada ou nas áreas trava primeiro a linha da loja, com a função desta spec, e depois confere a regra.

Conferido: um módulo `scheduling` com `@Global()` que exporta a implementação permite injetá-la em `tenants` sem import de volta, e a aplicação sobe. O NestJS recomenda usar módulos globais com moderação; aqui seria um só, por causa do ciclo.

### 2. Duas mudanças ao mesmo tempo (CONF-51)

| Opção | A favor | Contra |
|---|---|---|
| **A. `SELECT ... FOR UPDATE` na linha da loja, e um `CHECK` como segunda barreira (recomendada)** | A segunda mudança espera, lê o valor novo e responde 409 com a pendência certa. Serve também para as áreas, que ficam em outra tabela. O `CHECK` impede loja publicada sem telefone mesmo por SQL | O `CHECK` não enxerga as áreas |
| B. `UPDATE` com a regra no `WHERE` | Um comando só | Zero linhas não diz qual pendência falta. A regra ficaria duplicada em SQL |
| C. Só o `CHECK` | Menos código | A recusa vira erro de banco, sem listar todas as pendências (CONF-29) |

Conferido em 50 rodadas de "publicar" contra "apagar o telefone": uma aceita, a outra 409, e nenhuma loja publicada sem telefone.

`FOR UPDATE` faz um pedido novo da mesma loja esperar os poucos milissegundos da gravação. A variante `FOR NO KEY UPDATE` evitaria isso, mas trocar o endereço online usa a trava forte de qualquer jeito.

A transação usa `withTenant`, e não `inTransaction`: o repositório só consegue mexer na loja da transação, e a consulta às áreas (com RLS) caberá na mesma transação sem mudança.

### 3. Loja no endereço da api (CONF-17)

**Conflito.** A CONF-17 (`spec.md:93`) pede 404 quando a requisição pede "pelo endereço" a configuração de outra loja. Mas a AUTH-34 e o guia (seção 3) definem a loja do painel só pelo vínculo, então nenhum endereço do painel leva uma loja.

| Opção | A favor | Contra |
|---|---|---|
| **A. `/store/settings`, sem identificador (recomendada)** | Não há como pedir outra loja. Um endereço inventado, como `/stores/{id}/settings`, não existe e responde o 404 padrão; a outra loja fica igual. A CONF-17 é cumprida como está escrita | O 404 vem de a rota não existir, e não de uma conferência |
| B. `/stores/{id}/settings`, comparando com o vínculo | O 404 é uma decisão explícita | Um identificador que não serve para nada, e uma conferência a mais para esquecer em cada rota |
| C. Mudar a CONF-17 | Texto igual ao comportamento | Reabre uma spec aprovada sem ganho |

Um identificador em corpo, query ou cabeçalho continua ignorado (AUTH-35): responde sobre a própria loja. O teste cobre os dois casos. O critério não foi alterado; a leitura precisa da confirmação do usuário.

### 4. Endereço online disputado (CONF-06, CONF-35)

| Opção | A favor | Contra |
|---|---|---|
| **A. Tentar gravar e traduzir o erro da chave única `tenants_slug_key` (recomendada)** | Um caminho só, com ou sem corrida. Vale contra cadastro e contra edição | O erro é tratado fora da transação, como manda o guia |
| B. Consultar antes e também traduzir o erro | Evita abrir a gravação | Dois caminhos para o mesmo resultado |
| C. Tabela de endereços já usados | Permitiria reservar ou redirecionar | A AD-024 decidiu que o antigo fica livre |

Conferido em 30 rodadas com duas lojas pedindo o mesmo endereço: sempre uma aceita e uma recusada. O endereço abandonado fica livre no mesmo instante (CONF-45), sem código próprio.

### 5. Como a tela salva

| Opção | A favor | Contra |
|---|---|---|
| **A. `PUT` com os seis campos da tela (recomendada)** | Um schema simples e uma gravação que pode ser repetida. A antecedência e a retirada não fazem parte dela (CONF-10) | Duas abas abertas: a última a salvar vence |
| B. `PATCH` só com o que mudou | Duas abas não se atrapalham | A tela calcula diferenças, e a api trata cada campo como opcional |
| C. `PUT` com número de versão | Avisa que a tela está velha | Coluna nova e um erro a mais; só há uma pessoa `owner` por loja |

### 6. Lista de fusos

| Opção | A favor | Contra |
|---|---|---|
| **A. Constante com os 16 fusos na api, e outra com os nomes em português na web (recomendada)** | Explícita. Nomes com acento, como "São Paulo" | Duas listas; o teste da jornada salva cada opção da tela na api real |
| B. `Intl.Locale('pt-BR').getTimeZones()` | Sem lista na api | A lista mudaria com a versão do Node, e os nomes continuam faltando |
| C. A api envia a lista com os nomes | Uma lista só | Texto em português na api, contra o guia (seção 6) |

Conferido: o arquivo `zone.tab` da base IANA e o Node 24 trazem os mesmos 16 fusos.

---

## Code Reuse Analysis

### Existing Components to Leverage

As peças marcadas com (login) nascem em `cadastro-e-login`.

| Component | Location | How to Use |
|---|---|---|
| `withTenant`, `getViolatedConstraint` (login) | `apps/api/src/shared/database/` | Transação e erro da chave única |
| `ConflictError` (login) | `apps/api/src/shared/errors/app-errors.ts` | 409 com `fields` |
| `@Access`, `@Current`, `AccessGuard` (login) | `apps/api/src/shared/http/access.ts`, `apps/api/src/tenants/` | `owner` no painel, `storefront` na consulta pública |
| Repositório e `StoresController` (login) | `apps/api/src/tenants/` | Ganham as consultas e a rota pública |
| Schemas de nome e endereço da loja (login) | `apps/api/src/tenants/` | Os mesmos limites do cadastro |
| `tenantId` e `userId` no log (login) | `apps/api/src/shared/logging/logger-options.ts` | CONF-36, sem mudança |
| `apiFetch`, `requireStore`, cliente da api, `dashboard-shell.tsx`, `app/painel/error.tsx`, estado sem permissão (login) | `apps/web/src/` | Carregar, salvar, menu e erros |
| `Card`, `Field`, `Button`, `Alert`, `ConfirmDialog`, `Toast`, `Skeleton` | `apps/web/src/components/` (`design-system`) | Toda a tela |

### Integration Points

| System | Integration Method |
|---|---|
| `areas-de-entrega` | Usa `findPublicationGaps` e a trava da loja; acrescenta a interface da AD-032, a permissão da coluna `is_pickup_enabled` e a prova da CONF-26 e da CONF-48 pela api |
| `agenda-e-capacidade` | Acrescenta a permissão da coluna `min_lead_hours` |
| `vitrine-e-carrinho` | Amplia `GET /stores/{slug}` com o que a vitrine mostra |
| `escolha-de-horario` | Lê `timezone` e `max_advance_days` do banco a cada consulta |
| Link do WhatsApp | O telefone é guardado só com DDD e número. Quem monta o link acrescenta o `55` |

---

## Components

### Regra de publicação

- **Purpose**: responder, em um lugar só, o que falta para a loja cumprir a RN-23.
- **Location**: `apps/api/src/tenants/store-publication.ts`
- **Interfaces**:

```ts
interface PublicationFacts {
  phone: string | null; pickupAddress: string | null;
  isPickupEnabled: boolean; hasActiveDeliveryArea: boolean;
}
type PublicationGap = 'phone' | 'pickupAddress' | 'deliveryMethod';

function findPublicationGaps(store: PublicationFacts): PublicationGap[] {
  const gaps: PublicationGap[] = [];
  if (!store.phone) gaps.push('phone');
  if (store.isPickupEnabled && !store.pickupAddress) gaps.push('pickupAddress');
  if (!store.isPickupEnabled && !store.hasActiveDeliveryArea) gaps.push('deliveryMethod');
  return gaps;
}
```

- **Dependencies**: nenhuma

### Entrada

- **Purpose**: validar e normalizar os seis campos.
- **Location**: `apps/api/src/tenants/store-settings.schema.ts` e `brazil-timezones.ts`

| Campo | Regra | Código |
|---|---|---|
| `name`, `slug` | Os schemas do cadastro | `REQUIRED`, `TOO_LONG`, `TOO_SHORT`, `INVALID_SLUG` |
| `phone` | Tira parênteses, espaço e hífen; vazio vira nulo; senão, 10 ou 11 números | `INVALID_PHONE` |
| `pickupAddress` | Sem espaços nas pontas; vazio vira nulo; até 200 | `TOO_LONG` |
| `timezone` | Um dos 16 fusos | `INVALID_TIMEZONE` |
| `maxAdvanceDays` | Inteiro de 1 a 365 | `OUT_OF_RANGE` |

Conferido: os quatro últimos devolvem todos os erros de uma vez, no limite exato, e um campo a mais, como `minLeadHours`, é descartado.

### Configurações

- **Purpose**: ler, salvar, publicar e despublicar.
- **Location**: `apps/api/src/tenants/store-settings.service.ts`, com `store-settings.controller.ts` e o repositório de lojas
- **Interfaces**:
  - `get(tenantId): Promise<StoreSettings>`
  - `save(tenantId, input): Promise<StoreSettings>`
  - `setPublished(tenantId, userId, isPublished): Promise<void>`
  - No repositório: `lock(tx)`, que trava e lê; `updateSettings(tx, input)`; `updatePublication(tx, isPublished)`
- **Dependencies**: `shared`
- **Reuses**: `withTenant`, `ConflictError`, `getViolatedConstraint`

```ts
save(tenantId, input)
  withTenant: loja = lock(tx); assertCanStayPublished({ ...loja, ...input }); updateSettings(tx, input)
  erro em tenants_slug_key → ConflictError('SLUG_TAKEN')
```

- `assertCanStayPublished` não faz nada se a loja resultante não está publicada (CONF-49). Se está, qualquer pendência vira 409.
- `setPublished` usa a mesma conferência. Se o estado já é o pedido, não grava nem registra no log (CONF-32).
- O registro é feito depois do `COMMIT`: `store published` ou `store unpublished`, com `tenantId` e `userId`. O ID de correlação já entra sozinho.

### Contrato HTTP

As fases da api e da web trabalham ao mesmo tempo contra esta tabela.

| Rota | Acesso | Corpo | Sucesso | Erros próprios |
|---|---|---|---|---|
| `GET /store/settings` | `owner` | - | 200, objeto abaixo | - |
| `PUT /store/settings` | `owner` | Os seis campos, sem `isPublished` | 200, objeto abaixo, já normalizado | 422; 409 `SLUG_TAKEN`, `STORE_INCOMPLETE` |
| `PUT /store/publication` | `owner` | `{ "isPublished": true }` | 204 | 422; 409 `STORE_INCOMPLETE` |
| `GET /stores/{slug}` | `storefront` | - | 200 `{ "name": "Casa Jacinta" }` | 404 `NOT_FOUND` |

```json
{ "name": "Casa Jacinta", "slug": "casa-jacinta", "phone": "41900000210",
  "pickupAddress": "Rua das Camélias, 210", "timezone": "America/Sao_Paulo",
  "maxAdvanceDays": 30, "isPublished": false }
```

```json
{ "code": "STORE_INCOMPLETE", "message": "The store does not meet the publication rule",
  "fields": [{ "path": "phone", "code": "REQUIRED_TO_PUBLISH" },
             { "path": "pickupAddress", "code": "REQUIRED_TO_PUBLISH" }] }
```

- As pendências vão em `fields`, que o cliente da web já entende. `deliveryMethod` não é um campo da tela: ela o mostra no cartão de publicação, com o link para "Áreas de entrega".
- `GET /stores/{slug}` nasce aqui porque a publicação é conferida por ela (`spec.md:48`), e o login só tem rotas de teste para a vitrine. Devolve só o nome; `vitrine-e-carrinho` acrescenta o resto.

### Tela

- **Purpose**: a página `/painel/configuracoes`.
- **Location**: `apps/web/src/app/painel/configuracoes/`

| Arquivo | Função |
|---|---|
| `page.tsx` | Servidor. `requireStore()`; para `staff`, o estado sem permissão, sem consultar as configurações; para `owner`, menu e formulário dentro de `<Suspense>` |
| `settings-skeleton.tsx` | Blocos no formato do conteúdo (CONF-13) |
| `settings-form.tsx` | Navegador. Valores, erros e envio |
| `publication-card.tsx` | Situação, botão e pendências |
| `format-phone.ts`, `timezones.ts`, `publication-messages.ts` | Funções e textos com teste de unidade |

**Disposição.** O cartão "Loja", com os quatro campos em duas colunas, e "Salvar alterações" no alto, como na captura. Abaixo, o cartão "Datas dos pedidos", com fuso e limite de dias. À direita, no lugar de "Como o cliente vê", o cartão "Publicação". Em tela estreita, uma coluna.

**Comportamento**

- **Carregar.** Uma falha na consulta cai em `app/painel/error.tsx`, do login, com "Tentar de novo". Nenhum campo é desenhado (CONF-14).
- **Salvar.** O formulário passa a mostrar os valores da resposta, e um aviso temporário diz "Alterações salvas.". `router.refresh()` redesenha o menu com o nome novo sem perder o que está na tela, segundo a documentação do Next.js (CONF-11).
- **Trocar o endereço.** Se o endereço digitado é diferente do salvo, abre `ConfirmDialog` antes do envio: "Trocar o endereço da loja online?", "O link antigo deixa de funcionar na hora e pode ser usado por outra loja.", com os botões "Trocar endereço" e "Não trocar agora".
- **Publicação.** `Alert` de sucesso, "Loja publicada", ou de informação, "Loja não publicada", com ícone, texto e o botão "Publicar loja" ou "Despublicar loja". Sem confirmação ao despublicar, como na spec.
- **Pendências.** O texto depende da ação. Ao publicar: "Informe e salve um telefone para publicar.". Ao salvar uma loja publicada: "Informe um telefone ou despublique a loja antes.". O "salve" importa porque publicar usa o que está no servidor.
- **Fuso.** A lista mostra a cidade, "São Paulo", com a ajuda "Escolha a cidade com o mesmo horário da sua loja.". O valor é `America/Sao_Paulo`.
- **Dados públicos.** Telefone e endereço de retirada têm a ajuda "Fica público na vitrine." (CONF-09).

---

## Data Models

Uma migration, `20261226000000_store_settings`. Conferido: aplica com `florize_migrator`, e o Prisma não acusa diferença entre schema e banco.

```sql
ALTER TABLE tenants
  ADD COLUMN pickup_address text,
  ADD CONSTRAINT tenants_phone_ck CHECK (phone ~ '^[0-9]{10,11}$'),
  ADD CONSTRAINT tenants_pickup_address_ck CHECK (char_length(pickup_address) BETWEEN 1 AND 200),
  ADD CONSTRAINT tenants_max_advance_days_ck CHECK (max_advance_days BETWEEN 1 AND 365),
  ADD CONSTRAINT tenants_published_ck CHECK (
    NOT is_published
    OR (phone IS NOT NULL AND (NOT is_pickup_enabled OR pickup_address IS NOT NULL)));

GRANT UPDATE (name, slug, phone, pickup_address, timezone, max_advance_days, is_published)
  ON tenants TO florize_app;
```

- `phone` e as outras colunas já nascem no login. Só `pickup_address` é nova; o nome é proposta, porque o `DATABASE_DESIGN` descreve o campo sem nomeá-lo.
- **Permissão por coluna.** `min_lead_hours` e `is_pickup_enabled` ficam de fora. Conferido: `florize_app` recebe `42501` ao tentar mudá-las. Assim o banco também garante a CONF-10, até a spec dona de cada coluna liberar a dela.
- `FOR UPDATE` exige permissão de `UPDATE` em ao menos uma coluna, segundo a documentação do PostgreSQL. Conferido com estas permissões.
- O fuso não tem `CHECK`: seria uma terceira cópia da lista.
- `tenants` não tem RLS. O isolamento vem do `where id = tx.tenantId` no repositório e dos testes com duas lojas.

---

## Execution Model

| Onda | Fases | Agentes | Arquivos |
|---|---|---|---|
| 1 | 1 (base) | 1 | Todos os arquivos que `equipe-e-senha` também edita |
| 2 | 2 (api) e 3 (web) | 2, ao mesmo tempo | `apps/api/`; `apps/web/` |
| 3 | 4 (fechamento) | 1 | Só testes novos em `apps/web/test/` |

**Com `equipe-e-senha`.** As duas specs mudam `schema.prisma`, a lista de `migrations.int.test.ts`, `tenants.module.ts` e os textos de erro da web. Por isso essas mudanças ficam todas na fase 1, que é curta. Regra: a base de uma spec entra na `develop` antes de a base da outra começar. Depois disso, as fases 2, 3 e 4 podem rodar junto com as fases dela. O design de `equipe-e-senha` ainda não existia quando este foi escrito; essa lista precisa ser conferida contra ele.

- Cada agente trabalha em uma cópia separada (`git worktree`).
- Testes com navegador ou banco rodam um por vez, com a mesma trava do login.
- São dois pull requests para a `develop`: base; api, web e fechamento.

---

## Error Handling Strategy

| Error Scenario | Handling | User Impact |
|---|---|---|
| Campo inválido | 422 com todos os campos | Erro abaixo de cada campo; nada gravado |
| Endereço online em uso, inclusive em corrida | 409 `SLUG_TAKEN` | Erro no campo, sem dizer por quem |
| Publicar com pendências | 409 `STORE_INCOMPLETE` com todas | Erro nos campos e lista no cartão; link para "Áreas de entrega" quando falta forma de receber |
| Salvar quebraria a RN-23 | 409 `STORE_INCOMPLETE` | Explica o que informar ou despublicar; o digitado fica |
| Api fora do ar ao salvar ou publicar | Erro geral do cliente da web | "Tente de novo", com o digitado mantido |
| Api fora do ar ao abrir | `app/painel/error.tsx` | "Tentar de novo", sem campos |
| `staff` na página | Estado sem permissão | Nenhum dado das configurações |
| `staff` na api | 403 `FORBIDDEN` | Nada muda |

---

## Risks & Concerns

| Concern | Location (file:line) | Impact | Mitigation |
|---|---|---|---|
| Pedidos, vagas e pagamentos ainda não existem | `spec.md:117`, `:118`, `:142`, `:143` | CONF-22, 23, 53 e 54 não podem ser provadas com pedidos reais agora | O teste compara todas as tabelas antes e depois: só a linha da loja muda. `checkout-e-reserva` e `pedidos-do-dia` repetem a prova com pedidos |
| Não há consulta de datas | `spec.md:114`, `:115` | CONF-19 e 20 falam de algo que nasce depois | Prova que o valor novo é lido do banco na requisição seguinte; `escolha-de-horario` repete com datas |
| CONF-26 e CONF-48 dependem de áreas | `spec.md:133`, `:158` | Provadas só na regra | `areas-de-entrega` prova pela api e pela tela, como a spec já prevê em `:48` |
| Duas lojas trocando de endereço entre si no mesmo instante | `store-settings.service.ts` | Conferido: em 1 de 5 tentativas o PostgreSQL detecta espera mútua, e uma recebe 500 após cerca de 1 s. Nenhum dado errado | Aceito: exige duas lojas pedindo o endereço uma da outra ao mesmo tempo |
| Duas abas da mesma pessoa | `settings-form.tsx` | A última a salvar vence, inclusive no endereço online, sem a janela de aviso | Aceito: uma só pessoa `owner` por loja |
| O texto "pronto para o link do WhatsApp" pode levar a esquecer o `55` | `spec.md:182` | Link que não abre a conversa | Registrado em Integration Points |
| `tenants` sem RLS | `DATABASE_DESIGN.md:198` | Um filtro esquecido gravaria em outra loja | `where` sempre com `tx.tenantId`, e teste com duas lojas em cada escrita |

---

## Tech Decisions

| Decision | Choice | Rationale |
|---|---|---|
| Publicar e despublicar | Uma rota com o estado pedido | Repetir o pedido dá o mesmo resultado (CONF-32) |
| `withTenant` em `tenants`, que não tem RLS | Sim, nas escritas desta spec | O guia (`:97`) trata as tabelas globais como lidas antes de a loja ser conhecida; aqui ela já é conhecida, e a trava precisa caber na mesma transação das áreas |
| Regras de campo só na api | A tela não valida | Uma regra em um lugar, como no login |
| Data dos pedidos | Cartão "Datas dos pedidos" | Não há captura; nome proposto |

**Proposta para o `STATE.md`, se o design for aprovado**, no próximo número livre: toda mudança que possa quebrar a RN-23 trava a linha da loja antes de qualquer outra e usa `findPublicationGaps`; as rotas da própria loja ficam em `/store/...`, sem identificador. *Alcance: configuracao-da-loja e areas-de-entrega.*

**Complementos propostos:** `STORE_INCOMPLETE` entre os 409 do guia (seção 6); `pickup_address` e as restrições novas no `DATABASE_DESIGN`.
