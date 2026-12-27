# Checkout e reserva Tasks

## Execution Protocol (MANDATORY -- do not skip)

Implement these tasks with the `tlc-spec-driven` skill: **activate it by name and follow its Execute flow and Critical Rules.** Do not search for skill files by filesystem path. The skill is the source of truth for the full flow (per-task cycle, sub-agent delegation, the walk, check_proofs, the Verifier and the screens sub-agent).

**If the skill cannot be activated, STOP and tell the user - do not proceed without it.**

---

**Design**: `.specs/features/checkout-e-reserva/design.md`
**Status**: Approved
**Approved**: 2026-12-26 - user: "Sim, continue"
**Build**: `pnpm build`; `pnpm typecheck`; `pnpm lint`
**Run unit**: `pnpm test:unit --reporter=verbose`
**Run integration**: `pnpm test:integration --reporter=verbose`

---

## Before Execute

1. Design e tarefas aprovados pelo usuário.
2. Quem constrói lê `docs/architecture/ENGINEERING_GUIDE.md` e o `design.md` antes da primeira tarefa.
3. As fases 1 e 2 são da api, em sequência. A fase 3 corre ao mesmo tempo, com uma api falsa que segue o Contrato HTTP do design.
4. São três pull requests: fase 1; fase 2; fases 3 e 4, com a verificação.

---

## Test Coverage Matrix

> Generated from codebase, project guidelines, and spec - confirm before Execute. Guidelines found: `CONTRIBUTING.md`, `vitest.config.ts`, `docs/architecture/ENGINEERING_GUIDE.md` (seção 8).

| Code Layer | Required Test Type | Coverage Expectation | Location Pattern | Run Command |
| ---------- | ------------------ | -------------------- | ---------------- | ----------- |
| Funções puras e schemas | unit | Todos os ramos e os limites exatos da spec | `apps/**/src/**/*.unit.test.ts` | `pnpm test:unit` |
| Casos de uso, repositórios e rotas | integration | Um teste por critério, com PostgreSQL real e duas lojas: sucesso, 401, 403, 404, 409, 422 e disputas | `apps/api/test/*.int.test.ts` | `pnpm test:integration` |
| Telas | integration | Um teste por critério, no Chromium, contra uma api falsa com o contrato do design. A jornada usa tudo real | `apps/web/test/*.int.test.ts` | `pnpm test:integration` |

## Gate Check Commands

> Generated from codebase - confirm before Execute.

| Gate Level | When to Use | Command |
| ---------- | ----------- | ------- |
| Quick | Tarefas só com testes de unidade | `pnpm lint && pnpm typecheck && pnpm test:unit` |
| Full | Tarefas com banco ou navegador. Durante as fases, só os arquivos do próprio grupo; a suíte inteira roda ao juntar os grupos | `pnpm lint && pnpm typecheck && pnpm test:unit && pnpm test:integration` |
| Build | Fim de cada fase | `pnpm build && pnpm lint && pnpm typecheck && pnpm test:unit && pnpm test:integration` |

---


## Execution Plan

As setas mostram só dependências dentro da fase. As de fases anteriores estão em cada tarefa.

### Phase 1: Pedido e reserva

```
T1 → T6
T2 → T6
T3 → T6
T4 → T6
T5 → T7
T6 → T7
T7 → T8
T7 → T9
```

### Phase 2: Pagamento simulado e prazo

```
T16
T10 → T11
T11 → T13
T12 → T13
T13 → T14
T14 → T15
```

### Phase 3: Telas

```
T17 → T19
T19 → T20
T18 → T21
T20 → T21
T21 → T22
T21 → T23
T17 → T24
T21 → T28
T24 → T28
T28 → T29
```

### Phase 4: Fechamento

```
T25
T26
T27
```

---

## Task Breakdown

### Phase 1 tasks: Pedido e reserva

#### T1: Criar as tabelas do pedido

**What**: Migration de `orders`, `order_items`, `order_status_history`, `order_counters` e `order_links`, com restrições, RLS e permissões
**Where**: `apps/api/prisma/migrations/20261230000000_orders/migration.sql`
**Depends on**: None
**Requirement**: CHEC-18

**Done when**:

- [x] Total diferente da soma, `expired` ocupando vaga e chave repetida na loja são recusados pelo banco
- [x] `check-rls` passa, com `order_links` entre as exceções
- [x] A loja A não lê nem altera pedidos da loja B
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(api): keep orders in the database`

#### T2: Dizer por que a reserva foi recusada

**What**: `SLOT_FULL`, `SLOT_UNAVAILABLE` ou 404 para horário de outra loja
**Where**: `apps/api/src/scheduling/application/reservations.ts`
**Depends on**: None
**Requirement**: CHEC-19, CHEC-20, CHEC-76, CHEC-92, CHEC-93

**Done when**:

- [x] Cheio, bloqueado, fechado, sem antecedência, além do limite, cruzado e dia errado têm teste
- [x] Os testes da agenda para horário cheio passam a exigir `SLOT_FULL`
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(api): tell a full time from an unavailable one`

#### T3: Ler os produtos de um pedido

**What**: Nome, preço e situação dos produtos, na transação de quem chama
**Where**: `apps/api/src/catalog/order-products.service.ts`
**Depends on**: None
**Requirement**: CHEC-24

**Done when**:

- [x] Produto de outra loja ou inexistente dá 404
- [x] Indisponível e arquivado voltam como fora de venda
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(api): read the products of an order`

#### T4: Comparar com o que o cliente viu

**What**: Função pura que calcula os totais e lista o que mudou
**Where**: `apps/api/src/orders/domain/quote.ts`
**Depends on**: None
**Requirement**: CHEC-21, CHEC-23, CHEC-98

**Done when**:

- [x] Um preço que sobe e outro que desce, com o mesmo total, são mudança
- [x] Retirada tem taxa zero
- [x] A verificação `quick` passa

**Tests**: unit
**Gate**: quick
**Commit**: `feat(api): compare an order with what the customer saw`

#### T5: Validar a compra

**What**: Schema do corpo e do cabeçalho `Idempotency-Key`
**Where**: `apps/api/src/orders/presentation/create-order.schema.ts`
**Depends on**: None
**Requirement**: CHEC-27, CHEC-33, CHEC-74, CHEC-75, CHEC-87, CHEC-117

**Done when**:

- [x] 20 arranjos passam e 21 não; 200 caracteres passam e 201 não
- [x] Limites exatos de cada campo
- [x] Sem chave, ou com chave que não é UUID, responde 400
- [x] A verificação `quick` passa

**Tests**: unit
**Gate**: quick
**Commit**: `feat(api): validate a purchase`

#### T6: Criar o pedido e ocupar as vagas

**What**: Transação única com valores, vagas, número, pedido, itens, histórico, link e tarefa
**Where**: `apps/api/src/orders/application/create-order.ts`
**Depends on**: T1, T2, T3, T4
**Requirement**: CHEC-04, CHEC-13, CHEC-14, CHEC-17, CHEC-22, CHEC-25, CHEC-26, CHEC-28, CHEC-73, CHEC-82, CHEC-94, CHEC-99, CHEC-101, CHEC-116

**Done when**:

- [x] Uma falha plantada em cada passo não deixa pedido nem vagas
- [x] O primeiro pedido da loja é o 1001
- [x] A recusa por valores traz o visto, o atual e o total novo
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(api): create an order and take its places together`

#### T7: Responder à compra e à repetição

**What**: `POST /stores/{slug}/orders`, com a chave procurada antes e em cada recusa
**Where**: `apps/api/src/orders/application/place-order.ts`
**Depends on**: T5, T6
**Requirement**: CHEC-29, CHEC-30, CHEC-31, CHEC-32, CHEC-35, CHEC-69, CHEC-71, CHEC-72, CHEC-79, CHEC-81, CHEC-100, CHEC-115

**Done when**:

- [x] Duas requisições iguais ao mesmo tempo dão um pedido
- [x] Clique duplo na última vaga devolve o pedido às duas
- [x] Loja despublicada: repetição funciona e pedido novo recebe 404
- [x] O log não tem nome, e-mail, telefone, endereço nem mensagem
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(api): answer a repeated purchase with the same order`

#### T8: Limitar as tentativas

**What**: 10 criações por hora por IP, somando as lojas
**Where**: `apps/api/src/orders/application/order-attempts.ts`
**Depends on**: T7
**Requirement**: CHEC-66, CHEC-68, CHEC-113, CHEC-114

**Done when**:

- [x] A 11ª recebe 429 com `Retry-After`
- [x] Recusa conta; repetição do mesmo pedido não
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(api): limit the orders of one address`

#### T9: Provar a disputa por vagas

**What**: 50 compras pela API para 10 vagas, e os defeitos plantados
**Where**: `apps/api/test/orders-dispute.int.test.ts`
**Depends on**: T7
**Requirement**: CHEC-15, CHEC-16

**Done when**:

- [x] Três rodadas com 10 aceitas e 40 respostas 409
- [x] Depois de cada rodada, as vagas ocupadas são a soma dos pedidos
- [x] Cada defeito plantado no SQL da reserva reprova ao menos um teste
- [x] A lista dos defeitos plantados está em `verification.md`, escrita na verificação final
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `test(api): fifty purchases for ten places`

### Phase 2 tasks: Pagamento simulado e prazo

#### T10: Exigir a escolha do provedor

**What**: Variável `PAYMENT_PROVIDER` na api e no worker, ligada no ambiente local
**Where**: `apps/api/src/shared/config/env.ts`
**Depends on**: None
**Requirement**: CHEC-47

**Done when**:

- [x] Sem a variável, a api e o worker não iniciam
- [x] `compose.yaml` e `infra/local.env` dizem `simulated`
- [x] A verificação `quick` passa

**Tests**: unit
**Gate**: quick
**Commit**: `feat(api): require the choice of the payment provider`

#### T11: Criar o provedor simulado

**What**: Porta `PaymentProvider` e a versão simulada
**Where**: `apps/api/src/payments/infrastructure/simulated-payment-provider.ts`
**Depends on**: T10
**Requirement**: CHEC-46

**Done when**:

- [x] O provedor dos testes simula criada, falha, silêncio, paga e não paga
- [x] A verificação `quick` passa

**Tests**: unit
**Gate**: quick
**Commit**: `feat(api): simulate the payment provider`

#### T12: Guardar o pagamento

**What**: Migration e repositório de `payments` e `provider_checkouts`
**Where**: `apps/api/src/payments/infrastructure/payment.repository.ts`
**Depends on**: None
**Requirement**: CHEC-106

**Done when**:

- [x] Um pedido tem no máximo um pagamento
- [x] Dois pedidos em aberto têm cada um a sua página
- [x] A loja A não lê o pagamento da loja B
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(api): keep the payment of an order`

#### T13: Abrir a página de pagamento

**What**: Chamada ao provedor fora da transação e gravação com o pedido travado
**Where**: `apps/api/src/orders/application/open-payment.ts`
**Depends on**: T7, T11, T12
**Requirement**: CHEC-36, CHEC-37, CHEC-38, CHEC-39, CHEC-40, CHEC-41, CHEC-44, CHEC-45, CHEC-78

**Done when**:

- [x] Aos 4 minutos, o prazo é de 11
- [x] Falha e silêncio de 10 segundos respondem 503 e mantêm as vagas
- [x] Duas páginas ao mesmo tempo: uma fica e a outra é cancelada
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(api): open the payment of an order`

#### T14: Expirar o pedido

**What**: Consulta ao provedor, devolução das vagas e tarefa `order.expire`
**Where**: `apps/api/src/orders/application/expire-order.ts`
**Depends on**: T13
**Requirement**: CHEC-42, CHEC-53, CHEC-54, CHEC-55, CHEC-56, CHEC-57, CHEC-58, CHEC-59, CHEC-60, CHEC-61, CHEC-80, CHEC-83, CHEC-104, CHEC-105, CHEC-107, CHEC-108

**Done when**:

- [x] 50 execuções ao mesmo tempo devolvem uma vez
- [x] Pago não expira; provedor fora do ar expira
- [x] Repetir a chave depois de 5 minutos sem página expira e responde 409
- [x] Um pedido expirado não muda o outro do mesmo cliente
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(api): give the places back when the time ends`

#### T15: Mostrar a situação do pagamento

**What**: `GET /order-links/{token}/payment`
**Where**: `apps/api/src/orders/presentation/order-links.controller.ts`
**Depends on**: T14
**Requirement**: CHEC-70

**Done when**:

- [x] Token alterado ou inexistente dá 404 com o mesmo corpo
- [x] Abre com a loja despublicada
- [x] O token não aparece nos logs
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(api): show the payment of an order by its link`

#### T16: Procurar o horário seguinte

**What**: Parâmetro `after` na disponibilidade
**Where**: `apps/api/src/scheduling/application/read-availability.ts`
**Depends on**: None
**Requirement**: CHEC-49, CHEC-50

**Done when**:

- [x] `firstAvailable` vem depois do horário informado, em ordem de data e hora
- [x] Sem horário depois, é `null`
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(api): find the first time after another`

### Phase 3 tasks: Telas

#### T17: Guardar os dados digitados

**What**: Dados do comprador e de quem recebe, por aba e por loja
**Where**: `apps/web/src/lib/customer-data.ts`
**Depends on**: None
**Requirement**: CHEC-52, CHEC-89, CHEC-90, CHEC-91

**Done when**:

- [x] Dado antigo ou alterado à mão é ignorado
- [x] A verificação `quick` passa

**Tests**: unit
**Gate**: quick
**Commit**: `feat(web): keep what the customer typed`

#### T18: Repetir ou trocar a chave da compra

**What**: Chave guardada com o conteúdo enviado
**Where**: `apps/web/src/lib/purchase-key.ts`
**Depends on**: None
**Requirement**: CHEC-43, CHEC-102, CHEC-103

**Done when**:

- [x] Mesmo conteúdo, mesma chave; qualquer mudança, chave nova
- [x] Pedido expirado apaga a chave
- [x] A verificação `quick` passa

**Tests**: unit
**Gate**: quick
**Commit**: `feat(web): repeat the key of the same purchase`

#### T19: Montar a etapa de dados

**What**: Formulário de quem compra e de quem recebe, com `captures/vitrine-05-dados.png`
**Where**: `apps/web/src/app/loja/[slug]/dados/customer-form.tsx`
**Depends on**: T17
**Requirement**: CHEC-01, CHEC-02, CHEC-03, CHEC-09, CHEC-10, CHEC-11, CHEC-12, CHEC-77, CHEC-85

**Done when**:

- [x] Sem horário escolhido, volta à escolha
- [x] Carrinho vazio mostra o estado que já existe
- [x] Retirada pede só o nome e o celular, opcional
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(web): ask who buys and who receives`

#### T20: Pedir o endereço

**What**: Endereço pronto ou campos para digitar, número e complemento
**Where**: `apps/web/src/app/loja/[slug]/dados/address-fields.tsx`
**Depends on**: T19
**Requirement**: CHEC-05, CHEC-06, CHEC-07, CHEC-08, CHEC-86, CHEC-88

**Done when**:

- [x] Sem rua, bairro ou cidade do ViaCEP, os três campos aparecem com o que veio
- [x] "Trocar" preserva os dados
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(web): ask for the address of the delivery`

#### T21: Pagar com Pix

**What**: Envio, espera, limite de tentativas e pagamento que não abriu
**Where**: `apps/web/src/app/loja/[slug]/dados/use-purchase.ts`
**Depends on**: T18, T20
**Requirement**: CHEC-34, CHEC-67

**Done when**:

- [x] Dois toques enviam uma compra
- [x] 503 mostra que o pagamento não abriu e repete a mesma chave
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(web): send the purchase once`

#### T22: Mostrar o que mudou

**What**: Valores antigo e novo, total novo e produto fora de venda
**Where**: `apps/web/src/app/loja/[slug]/dados/changed-values.tsx`
**Depends on**: T21
**Requirement**: CHEC-95, CHEC-96, CHEC-97

**Done when**:

- [x] O pedido novo só sai com outro toque
- [x] Produto fora de venda leva ao carrinho
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(web): show what changed before paying`

#### T23: Avisar que o horário caiu

**What**: Aviso na escolha de horário, com `captures/estado-vitrine-horario-esgotado.png`
**Where**: `apps/web/src/app/loja/[slug]/horario/lost-time-alert.tsx`
**Depends on**: T21
**Requirement**: CHEC-48, CHEC-51, CHEC-109, CHEC-110, CHEC-111

**Done when**:

- [x] Três textos: preenchido, não disponível e pagamento não abriu
- [x] O horário seguinte vem marcado e citado
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(web): tell that the time was lost`

#### T24: Criar a página de pagamento

**What**: Prazo com o aviso de simulação e a tela de `captures/estado-vitrine-reserva-expirada.png`
**Where**: `apps/web/src/app/(pagamento)/loja/[slug]/pagamento/[token]/page.tsx`
**Depends on**: T17
**Requirement**: CHEC-62, CHEC-63, CHEC-64, CHEC-65, CHEC-112, CHEC-118

**Done when**:

- [x] A tela de expirado só aparece com a resposta do servidor
- [x] Abre com a loja despublicada
- [x] O token entra em `PATHS_WITH_TOKEN` do proxy
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(web): show the payment and its end`

#### T28: Ajustar os textos da simulação

**What**: Rodapé da etapa de dados e tela de reserva expirada conforme `isPaymentSimulated` da loja e `isSimulated` do pagamento
**Where**: `apps/web/src/app/loja/[slug]/dados/customer-form.tsx`
**Depends on**: T21, T24
**Requirement**: CHEC-119, CHEC-120

**Done when**:

- [x] Os dois valores testados nas duas telas
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(web): say that the payment is simulated`

#### T29: Não prometer o e-mail na simulação

**What**: Frase abaixo do e-mail conforme `isPaymentSimulated` da loja
**Where**: `apps/web/src/app/loja/[slug]/dados/buyer-fields.tsx`
**Depends on**: T28
**Requirement**: CHEC-121

**Done when**:

- [x] Os dois valores testados, e o campo sem descrição apontando para nada
- [x] A verificação `full` passa nos arquivos da etapa de dados e da compra

**Tests**: integration
**Gate**: full
**Commit**: `feat(web): promise no e-mail while the payment is simulated`

### Phase 4 tasks: Fechamento

#### T25: Percorrer a compra com tudo real

**What**: Jornada da loja até a reserva expirada, com api, worker e PostgreSQL
**Where**: `apps/web/test/checkout-journey.int.test.ts`
**Depends on**: T14, T24
**Requirement**: Success Criteria

**Done when**:

- [x] Comprar, perder o horário e expirar passam em um navegador
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `test(web): the whole purchase`

#### T26: Conferir largura e acessibilidade

**What**: As três telas em 390 px e no axe
**Where**: `apps/web/test/checkout-accessibility.int.test.ts`
**Depends on**: T24
**Requirement**: CHEC-84

**Done when**:

- [x] Sem rolagem horizontal e sem falha de nível AA
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `test(web): the checkout for everyone`

#### T27: Atualizar os documentos

**What**: Tabelas, contratos e códigos de erro como ficaram
**Where**: `docs/architecture/DATABASE_DESIGN.md`
**Depends on**: T14
**Requirement**: Success Criteria

**Done when**:

- [x] Cada tabela e código criado está nos documentos
- [x] A verificação `build` passa

**Tests**: none
**Gate**: build
**Commit**: `docs: describe orders as they are`

---

## Checks

**C1** - WHEN o cliente usa "Usar este horário" na etapa anterior THEN o sistema SHALL mostrar a etapa de `.specs/features/checkout-e-reserva/captures/vitrine-05-dados.png`, com o horário, os arranjos, a entrega e o total escolhidos. (CHEC-01, AC 1)
Proof: browser captures/vitrine-05-dados.running.png

**C2** - O sistema SHALL exigir nome completo, e-mail e celular com DDD de quem compra. (CHEC-02, AC 2)
Proof: run integration | ✓ CHEC-02

**C3** - WHEN o cliente marca "Outra pessoa, é um presente" THEN o sistema SHALL pedir o nome de quem recebe e, como opcional, o celular. (CHEC-03, AC 3)
Proof: run integration | ✓ CHEC-03

**C4** - WHEN o cliente marca "Eu mesmo" THEN o sistema SHALL esconder nome e celular de quem recebe e gravar no pedido os do comprador como destinatário, com a indicação de que são a mesma pessoa. (CHEC-04, AC 4)
Proof: run integration | ✓ CHEC-04

**C5** - WHILE a forma de receber é entrega o sistema SHALL exigir o número do endereço e aceitar o complemento vazio. (CHEC-05, AC 5)
Proof: run integration | ✓ CHEC-05

**C6** - WHEN a consulta do CEP devolveu rua, bairro e cidade THEN o sistema SHALL mostrar rua, bairro, cidade e CEP prontos, sem pedir que o cliente os digite. (CHEC-06, AC 6)
Proof: run integration | ✓ CHEC-06

**C7** - IF a consulta do CEP falhou ou não devolveu rua, bairro ou cidade THEN o sistema SHALL pedir rua, bairro e cidade em campos obrigatórios, já preenchidos com as partes que vieram. (CHEC-07, AC 7)
Proof: run integration | ✓ CHEC-07

**C8** - WHEN o cliente usa "Trocar" ao lado do endereço THEN o sistema SHALL voltar à escolha de horário para mudar o CEP, com os dados já digitados preservados. (CHEC-08, AC 8)
Proof: run integration | ✓ CHEC-08

**C9** - IF um campo obrigatório está vazio ou inválido ao sair dele ou ao usar "Pagar com Pix" THEN o sistema SHALL mostrar o erro abaixo do campo e não criar pedido. (CHEC-09, AC 9)
Proof: run integration | ✓ CHEC-09

**C10** - IF o e-mail não tem formato válido, o celular do comprador não tem 11 números, contando o DDD, ou o celular de quem recebe foi informado sem os 11 números THEN o sistema SHALL tratar o campo como inválido. (CHEC-10, AC 10)
Proof: run integration | ✓ CHEC-10

**C11** - O sistema SHALL não pedir CPF nem dados bancários em nenhuma etapa. (CHEC-11, AC 11)
Proof: run integration | ✓ CHEC-11

**C12** - IF o cliente abre a etapa de dados sem ter escolhido um horário THEN o sistema SHALL levá-lo à escolha de horário. (CHEC-12, AC 12)
Proof: run integration | ✓ CHEC-12

**C13** - WHILE a forma de receber é retirada o sistema SHALL pedir, de quem retira, só o nome e o celular, este opcional. (CHEC-85, AC 13)
Proof: run integration | ✓ CHEC-85

**C14** - WHILE a forma de receber é retirada o sistema SHALL não mostrar endereço, CEP, número, complemento, a frase "Só ligamos se não encontrarmos ninguém no endereço." nem a linha "Entrega" dos valores. (CHEC-86, AC 14)
Proof: run integration | ✓ CHEC-86

**C15** - IF nome ou rua passa de 120 caracteres, bairro ou cidade de 80, complemento de 60, número de 10 ou e-mail de 254 THEN o sistema SHALL tratar o campo como inválido. (CHEC-87, AC 15)
Proof: run unit | ✓ CHEC-87

**C16** - WHEN o cliente informa um número com letras, como "s/n", dentro de 10 caracteres THEN o sistema SHALL aceitá-lo. (CHEC-88, AC 16)
Proof: run integration | ✓ CHEC-88

**C17** - WHEN o cliente recarrega a etapa na mesma aba THEN o sistema SHALL recuperar os dados digitados. (CHEC-89, AC 17)
Proof: run unit | ✓ CHEC-89

**C18** - WHEN o cliente fecha a aba e abre a etapa em outra THEN o sistema SHALL mostrar os campos vazios. (CHEC-90, AC 18)
Proof: run unit | ✓ CHEC-90

**C19** - O sistema SHALL deixar para `pagamento-asaas` apagar o carrinho e os dados do comprador, e não apagá-los ao criar, recusar ou expirar um pedido. (CHEC-91, AC 19)
Proof: run unit | ✓ CHEC-91

**C20** - WHEN o cliente usa "Pagar com Pix" com dados válidos e há vagas THEN o sistema SHALL criar o pedido em `pending_payment` e ocupar uma vaga por arranjo, na mesma operação. (CHEC-13, AC 1)
Proof: run integration | ✓ CHEC-13

**C21** - IF qualquer parte da criação falha antes de terminar THEN o sistema SHALL não deixar pedido nem vagas ocupadas. (CHEC-14, AC 2)
Proof: run integration | ✓ CHEC-14

**C22** - WHEN 50 compras de 1 arranjo, com chaves diferentes e vindas de 50 IPs diferentes, chegam ao mesmo tempo para um horário com 10 vagas THEN o sistema SHALL aceitar exatamente 10. (CHEC-15, AC 3)
Proof: run integration | ✓ CHEC-15

**C23** - WHEN essa disputa termina THEN o sistema SHALL ter respondido 409 às outras 40 e registrado 10 pedidos e 10 arranjos reservados no horário. (CHEC-16, AC 4)
Proof: run integration | ✓ CHEC-16

**C24** - WHEN compras de quantidades diferentes disputam o mesmo horário THEN o sistema SHALL aceitar uma compra só se couberem todos os arranjos dela, sem reserva parcial. (CHEC-17, AC 5)
Proof: run integration | ✓ CHEC-17

**C25** - O sistema SHALL manter os arranjos reservados de cada horário iguais à soma dos arranjos dos pedidos que ocupam vaga nele. (CHEC-18, AC 6)
Proof: run integration | ✓ CHEC-18

**C26** - IF o horário está cheio, bloqueado, em data fechada, com a antecedência mínima vencida ou além do limite de dias futuros no momento da criação THEN o sistema SHALL responder 409 e não criar pedido. (CHEC-19, AC 7)
Proof: run integration | ✓ CHEC-19

**C27** - IF o horário escolhido cruza, naquela data, com um horário antigo que tem registro próprio THEN o sistema SHALL responder 409 e não criar pedido. (CHEC-20, AC 8)
Proof: run integration | ✓ CHEC-20

**C28** - O sistema SHALL calcular itens, taxa e total com os valores do servidor e usar os valores enviados pelo navegador só para saber o que o cliente viu, nunca para cobrar. (CHEC-21, AC 9)
Proof: run unit | ✓ CHEC-21

**C29** - WHEN o pedido é criado THEN o sistema SHALL guardar nele o nome, o preço, a quantidade e a mensagem do cartão de cada item, e não mudá-los quando o produto mudar depois. (CHEC-22, AC 10)
Proof: run integration | ✓ CHEC-22

**C30** - WHILE a forma de receber é retirada o sistema SHALL criar o pedido com taxa de R$ 0,00. (CHEC-23, AC 11)
Proof: run unit | ✓ CHEC-23

**C31** - IF um produto está indisponível ou arquivado no momento da criação THEN o sistema SHALL recusar o pedido e não ocupar vagas. (CHEC-24, AC 12)
Proof: run integration | ✓ CHEC-24

**C32** - IF a entrega usa um CEP que não está em uma área ativa no momento da criação THEN o sistema SHALL recusar o pedido e não ocupar vagas. (CHEC-25, AC 13)
Proof: run integration | ✓ CHEC-25

**C33** - IF a forma de receber não é oferecida pela loja no momento da criação THEN o sistema SHALL recusar o pedido e não ocupar vagas. (CHEC-26, AC 14)
Proof: run integration | ✓ CHEC-26

**C34** - IF a soma dos arranjos passa de 20 THEN o sistema SHALL recusar o pedido e não ocupar vagas. (CHEC-27, AC 15)
Proof: run unit | ✓ CHEC-27

**C35** - WHEN o pedido é criado THEN o sistema SHALL dar a ele um número único na loja e um link secreto que não pode ser deduzido desse número. (CHEC-28, AC 16)
Proof: run integration | ✓ CHEC-28

**C36** - WHEN a compra usa um horário que já saiu da semana padrão mas tem registro próprio na data THEN o sistema SHALL aceitá-la conforme as vagas do registro. (CHEC-92, AC 17)
Proof: run integration | ✓ CHEC-92

**C37** - WHEN a compra usa um horário sem registro em uma data em que outro horário já tem registro, sem cruzar com ele, THEN o sistema SHALL aceitá-la conforme as vagas da semana padrão. (CHEC-93, AC 18)
Proof: run integration | ✓ CHEC-93

**C38** - WHEN um pedido para retirada é criado THEN o sistema SHALL gravar nele o nome de quem retira e o celular, quando informado. (CHEC-116, AC 19)
Proof: run integration | ✓ CHEC-116

**C39** - IF um pedido para retirada chega sem o nome de quem retira THEN o sistema SHALL recusá-lo e não ocupar vagas. (CHEC-117, AC 20)
Proof: run unit | ✓ CHEC-117

**C40** - IF o preço de um item ou a taxa no servidor é diferente do que o cliente viu ao usar "Pagar com Pix" THEN o sistema SHALL responder 409, sem criar pedido, ocupar vagas ou abrir pagamento. (CHEC-94, AC 1)
Proof: run integration | ✓ CHEC-94

**C41** - WHEN essa recusa acontece THEN o sistema SHALL mostrar o que mudou, com o valor antigo e o novo, e o total novo. (CHEC-95, AC 2)
Proof: run integration | ✓ CHEC-95

**C42** - WHEN o cliente usa "Pagar com Pix" de novo depois de ver o total novo THEN o sistema SHALL criar o pedido com esse total. (CHEC-96, AC 3)
Proof: run integration | ✓ CHEC-96

**C43** - WHILE o cliente não usa "Pagar com Pix" de novo o sistema SHALL não criar pedido com o total novo. (CHEC-97, AC 4)
Proof: run integration | ✓ CHEC-97

**C44** - IF um preço sobe e outro desce de modo que o total fica igual THEN o sistema SHALL recusar do mesmo jeito e mostrar os itens que mudaram. (CHEC-98, AC 5)
Proof: run unit | ✓ CHEC-98

**C45** - IF a recusa foi por produto indisponível ou arquivado THEN o sistema SHALL dizer qual é o produto, mostrar o total sem ele e levar ao carrinho para removê-lo. (CHEC-99, AC 6)
Proof: run integration | ✓ CHEC-99

**C46** - WHEN o preço muda depois de o pedido existir e a mesma chave é repetida THEN o sistema SHALL devolver o pedido original com o total original. (CHEC-100, AC 7)
Proof: run integration | ✓ CHEC-100

**C47** - O sistema SHALL informar em cada resposta 409 um motivo próprio, que separe horário cheio, horário não mais disponível, valores alterados, produto fora de venda e pedido expirado. (CHEC-101, AC 8)
Proof: run integration | ✓ CHEC-101

**C48** - WHEN uma criação chega com os mesmos dados e a chave de um pedido daquela loja que não está `expired` THEN o sistema SHALL devolver o mesmo pedido e o mesmo link de pagamento, sem ocupar mais vagas. (CHEC-29, AC 1)
Proof: run integration | ✓ CHEC-29

**C49** - WHEN duas criações com a mesma chave e os mesmos dados chegam ao mesmo tempo THEN o sistema SHALL criar um só pedido e devolvê-lo às duas. (CHEC-30, AC 2)
Proof: run integration | ✓ CHEC-30

**C50** - WHEN um clique duplo disputa a última vaga e a segunda requisição encontra o horário cheio por causa da primeira THEN o sistema SHALL devolver à segunda o pedido da primeira, e não 409. (CHEC-31, AC 3)
Proof: run integration | ✓ CHEC-31

**C51** - IF uma criação chega com uma chave já usada e dados diferentes THEN o sistema SHALL responder 422 e manter o pedido original sem mudança. (CHEC-32, AC 4)
Proof: run integration | ✓ CHEC-32

**C52** - IF uma criação chega sem chave de compra THEN o sistema SHALL recusá-la e não criar pedido. (CHEC-33, AC 5)
Proof: run unit | ✓ CHEC-33

**C53** - WHILE a criação está em andamento o sistema SHALL mostrar que "Pagar com Pix" está em processamento e não aceitar outro toque. (CHEC-34, AC 6)
Proof: run integration | ✓ CHEC-34

**C54** - WHEN a mesma chave é usada em duas lojas diferentes THEN o sistema SHALL tratar as duas compras como independentes. (CHEC-35, AC 7)
Proof: run integration | ✓ CHEC-35

**C55** - WHEN o cliente volta da página de pagamento sem mudar nada e usa "Pagar com Pix" na mesma aba THEN o sistema SHALL repetir a mesma chave e levá-lo ao mesmo pedido. (CHEC-102, AC 1)
Proof: run unit | ✓ CHEC-102

**C56** - WHEN o cliente muda carrinho, horário, forma de receber ou dados e usa "Pagar com Pix" com um pedido ainda sem pagar THEN o sistema SHALL criar outro pedido, com chave nova. (CHEC-103, AC 2)
Proof: run unit | ✓ CHEC-103

**C57** - WHEN o segundo pedido é criado THEN o sistema SHALL manter o primeiro em `pending_payment`, com os mesmos dados, vagas e prazo. (CHEC-104, AC 3)
Proof: run integration | ✓ CHEC-104

**C58** - WHILE os dois pedidos aguardam pagamento o sistema SHALL contar as vagas dos dois, como 4 vagas ocupadas por dois pedidos de 2 arranjos no mesmo horário. (CHEC-105, AC 4)
Proof: run integration | ✓ CHEC-105

**C59** - WHILE as duas páginas de pagamento não venceram o sistema SHALL manter as duas pagáveis. (CHEC-106, AC 5)
Proof: run integration | ✓ CHEC-106

**C60** - IF as vagas presas pelo primeiro pedido deixam o horário sem espaço para o segundo THEN o sistema SHALL recusar o segundo com 409, como em qualquer horário cheio. (CHEC-107, AC 6)
Proof: run integration | ✓ CHEC-107

**C61** - WHEN o primeiro pedido completa 20 minutos sem pagamento THEN o sistema SHALL expirá-lo e devolver só as vagas dele, sem mudar o segundo. (CHEC-108, AC 7)
Proof: run integration | ✓ CHEC-108

**C62** - WHEN o pedido é criado THEN o sistema SHALL pedir a página de pagamento ao provedor só depois de o pedido e a reserva estarem gravados. (CHEC-36, AC 1)
Proof: run integration | ✓ CHEC-36

**C63** - WHEN a página é criada THEN o sistema SHALL levar o cliente a ela e guardar o link e o vencimento no pedido. (CHEC-37, AC 2)
Proof: run integration | ✓ CHEC-37

**C64** - O sistema SHALL dar à página de pagamento um vencimento de no máximo 15 minutos e pelo menos 5 minutos antes do fim da reserva. (CHEC-38, AC 3)
Proof: run integration | ✓ CHEC-38

**C65** - WHEN a página é criada 4 minutos depois do pedido THEN o sistema SHALL dar a ela 11 minutos de prazo. (CHEC-39, AC 4)
Proof: run integration | ✓ CHEC-39

**C66** - IF o provedor falha ou não responde em 10 segundos THEN o sistema SHALL manter o pedido e as vagas, dizer que o pagamento não abriu e permitir tentar de novo com a mesma chave. (CHEC-40, AC 5)
Proof: run integration | ✓ CHEC-40

**C67** - WHEN o cliente tenta de novo com a mesma chave nos primeiros 5 minutos do pedido THEN o sistema SHALL criar a página de pagamento para o mesmo pedido. (CHEC-41, AC 6)
Proof: run integration | ✓ CHEC-41

**C68** - IF a chave é repetida depois dos primeiros 5 minutos e o pedido ainda não tem página de pagamento THEN o sistema SHALL marcar o pedido como `expired`, devolver as vagas e responder 409. (CHEC-42, AC 7)
Proof: run integration | ✓ CHEC-42

**C69** - WHEN o cliente recebe esse 409 THEN o sistema SHALL levá-lo à escolha de horário, com o carrinho e os dados salvos, e dizer que o pagamento não abriu e que nada foi cobrado. (CHEC-109, AC 8)
Proof: run integration | ✓ CHEC-109

**C70** - WHEN o cliente recomeça depois de um pedido expirado por falta de página de pagamento THEN o sistema SHALL usar uma chave nova. (CHEC-43, AC 9)
Proof: run unit | ✓ CHEC-43

**C71** - IF duas requisições criam páginas de pagamento para o mesmo pedido THEN o sistema SHALL guardar só uma e cancelar a outra no provedor. (CHEC-44, AC 10)
Proof: run integration | ✓ CHEC-44

**C72** - IF o pedido não está mais em `pending_payment` quando a página fica pronta THEN o sistema SHALL cancelar a página e não a entregar ao cliente. (CHEC-45, AC 11)
Proof: run integration | ✓ CHEC-45

**C73** - WHERE o pagamento simulado está ligado na configuração o sistema SHALL usar o provedor falso, que nos testes é capaz de simular página criada, falha, falta de resposta, pagamento aprovado e pagamento ausente. (CHEC-46, AC 12)
Proof: run unit | ✓ CHEC-46

**C74** - IF a configuração não diz qual provedor de pagamento usar THEN o sistema SHALL recusar a inicialização da API e do worker, sem ligar o simulado por conta própria. (CHEC-47, AC 13)
Proof: run unit | ✓ CHEC-47

**C75** - WHILE o pagamento simulado está ligado o sistema SHALL dizer na página de pagamento "Pagamento simulado. Nada será cobrado.". (CHEC-118, AC 14)
Proof: run integration | ✓ CHEC-118

**C76** - WHEN o cliente usa "Pagar com Pix" e a última vaga já foi ocupada por outra compra THEN o sistema SHALL mostrar `.specs/features/checkout-e-reserva/captures/estado-vitrine-horario-esgotado.png` com a disponibilidade atualizada. (CHEC-48, AC 1)
Proof: browser captures/estado-vitrine-horario-esgotado.running.png

**C77** - WHEN essa tela aparece THEN o sistema SHALL deixar marcado o primeiro horário possível depois do recusado, em ordem de data e hora, e citá-lo no aviso. (CHEC-49, AC 2)
Proof: run integration | ✓ CHEC-49

**C78** - IF não há horário possível depois do recusado THEN o sistema SHALL não marcar nenhum, retirar do aviso a frase "Já marcamos o próximo com vaga" e permitir escolher outro dia. (CHEC-50, AC 3)
Proof: run integration | ✓ CHEC-50

**C79** - WHEN o cliente usa "Usar este horário" nessa tela THEN o sistema SHALL abrir a etapa de dados com o novo horário e tudo o que ele já tinha digitado. (CHEC-51, AC 4)
Proof: run integration | ✓ CHEC-51

**C80** - O sistema SHALL manter o carrinho e os dados digitados depois de qualquer recusa da criação do pedido. (CHEC-52, AC 5)
Proof: run unit | ✓ CHEC-52

**C81** - IF o horário caiu por bloqueio, data fechada ou antecedência vencida THEN o sistema SHALL mostrar a mesma tela com o título "Este horário não está mais disponível". (CHEC-110, AC 6)
Proof: run integration | ✓ CHEC-110

**C82** - WHILE a loja não oferece retirada o sistema SHALL não sugerir retirar na loja em nenhum aviso de recusa. (CHEC-111, AC 7)
Proof: run integration | ✓ CHEC-111

**C83** - WHEN o pedido completa 20 minutos em `pending_payment` e o provedor informa que não houve pagamento THEN o sistema SHALL marcá-lo como `expired` e devolver todas as vagas dele ao horário. (CHEC-53, AC 1)
Proof: run integration | ✓ CHEC-53

**C84** - WHILE o worker está ativo o sistema SHALL concluir essa expiração até 60 segundos depois dos 20 minutos. (CHEC-54, AC 2)
Proof: run integration | ✓ CHEC-54

**C85** - WHILE o pedido tem menos de 20 minutos e já tem página de pagamento o sistema SHALL manter as vagas ocupadas, mesmo que a página tenha vencido. (CHEC-55, AC 3)
Proof: run integration | ✓ CHEC-55

**C86** - O sistema SHALL consultar o provedor antes de expirar um pedido que tem página de pagamento. (CHEC-56, AC 4)
Proof: run integration | ✓ CHEC-56

**C87** - IF o provedor informa que o pedido foi pago THEN o sistema SHALL não expirá-lo e entregá-lo ao fluxo de confirmação de `pagamento-asaas`. (CHEC-57, AC 5)
Proof: run integration | ✓ CHEC-57

**C88** - IF o provedor está fora do ar nessa consulta THEN o sistema SHALL expirar o pedido e devolver as vagas. (CHEC-58, AC 6)
Proof: run integration | ✓ CHEC-58

**C89** - WHEN a expiração do mesmo pedido é executada 50 vezes ao mesmo tempo THEN o sistema SHALL devolver as vagas uma única vez. (CHEC-59, AC 7)
Proof: run integration | ✓ CHEC-59

**C90** - WHEN expiração e confirmação disputam o mesmo pedido THEN o sistema SHALL aplicar só uma delas e deixar as vagas de acordo com o status final. (CHEC-60, AC 8)
Proof: run integration | ✓ CHEC-60

**C91** - IF o worker esteve parado quando o prazo venceu THEN o sistema SHALL expirar o pedido e devolver as vagas quando ele voltar. (CHEC-61, AC 9)
Proof: run integration | ✓ CHEC-61

**C92** - WHEN o cliente abre a página de pagamento de um pedido `expired` THEN o sistema SHALL mostrar `.specs/features/checkout-e-reserva/captures/estado-vitrine-reserva-expirada.png`, com a hora em que a reserva terminou, no fuso da loja. (CHEC-62, AC 10)
Proof: browser captures/estado-vitrine-reserva-expirada.running.png

**C93** - WHILE o servidor não marcou o pedido como `expired` o sistema SHALL não mostrar essa tela, mesmo que o relógio do navegador já tenha passado do prazo. (CHEC-63, AC 11)
Proof: run integration | ✓ CHEC-63

**C94** - WHEN o cliente usa "Escolher horário de novo" THEN o sistema SHALL abrir a escolha de horário com carrinho, CEP e dados preservados e uma chave de compra nova. (CHEC-64, AC 12)
Proof: run integration | ✓ CHEC-64

**C95** - WHEN o cliente usa "Ver carrinho" THEN o sistema SHALL abrir o carrinho com os mesmos itens. (CHEC-65, AC 13)
Proof: run integration | ✓ CHEC-65

**C96** - WHILE os dados do comprador não estão na aba em que a tela de reserva expirada foi aberta o sistema SHALL não mostrar a frase "Seu carrinho e os dados de entrega continuam salvos.". (CHEC-112, AC 14)
Proof: run integration | ✓ CHEC-112

**C97** - WHEN o mesmo IP faz a 11ª tentativa de criar pedido em 60 minutos THEN o sistema SHALL responder 429 e não ocupar vagas. (CHEC-66, AC 1)
Proof: run integration | ✓ CHEC-66

**C98** - WHEN esse limite é atingido THEN o sistema SHALL dizer ao cliente que houve muitas tentativas e quando ele pode tentar de novo. (CHEC-67, AC 2)
Proof: run integration | ✓ CHEC-67

**C99** - O sistema SHALL somar as tentativas do mesmo IP em todas as lojas. (CHEC-68, AC 3)
Proof: run integration | ✓ CHEC-68

**C100** - WHEN uma requisição repete a chave e os dados de um pedido que já existe THEN o sistema SHALL não contá-la como tentativa. (CHEC-113, AC 4)
Proof: run integration | ✓ CHEC-113

**C101** - WHEN uma criação é recusada, por qualquer motivo, THEN o sistema SHALL contá-la como tentativa. (CHEC-114, AC 5)
Proof: run integration | ✓ CHEC-114

**C102** - IF a compra cita um produto ou um horário de outra loja THEN o sistema SHALL responder 404 e não criar pedido. (CHEC-69, AC 6)
Proof: run integration | ✓ CHEC-69

**C103** - IF o link secreto de um pedido está alterado ou não existe THEN o sistema SHALL responder 404, qualquer que seja o endereço de loja usado. (CHEC-70, AC 7)
Proof: run integration | ✓ CHEC-70

**C104** - IF a loja não existe ou não está publicada THEN o sistema SHALL responder 404 à criação de pedido novo. (CHEC-71, AC 8)
Proof: run integration | ✓ CHEC-71

**C105** - WHEN a loja é despublicada com um pedido em `pending_payment` THEN o sistema SHALL manter o pedido, a reserva, o prazo e a repetição da mesma chave funcionando. (CHEC-115, AC 9)
Proof: run integration | ✓ CHEC-115

**C106** - O sistema SHALL descobrir a loja da compra pelo endereço acessado e ignorar qualquer loja enviada no corpo da requisição. (CHEC-72, AC 10)
Proof: run integration | ✓ CHEC-72

**C107** - WHEN o carrinho tem exatamente 20 arranjos e o horário tem 20 vagas livres THEN o sistema SHALL aceitar o pedido. (CHEC-73, Edge Cases)
Proof: run integration | ✓ CHEC-73

**C108** - IF um item tem quantidade zero, negativa ou não inteira THEN o sistema SHALL recusar o pedido e não ocupar vagas. (CHEC-74, Edge Cases)
Proof: run unit | ✓ CHEC-74

**C109** - IF a mensagem do cartão tem mais de 200 caracteres THEN o sistema SHALL recusar o pedido e não ocupar vagas. (CHEC-75, Edge Cases)
Proof: run unit | ✓ CHEC-75

**C110** - IF a data pedida não cai no dia da semana do horário escolhido e não há registro próprio dele nessa data THEN o sistema SHALL responder 409 e não criar pedido. (CHEC-76, Edge Cases)
Proof: run integration | ✓ CHEC-76

**C111** - IF o carrinho está vazio ao abrir a etapa de dados THEN o sistema SHALL mostrar o estado de carrinho vazio de `vitrine-e-carrinho`. (CHEC-77, Edge Cases)
Proof: run integration | ✓ CHEC-77

**C112** - WHEN a resposta da criação se perde por falha de rede THEN o sistema SHALL permitir que o cliente tente de novo com a mesma chave e receba o mesmo pedido. (CHEC-78, Edge Cases)
Proof: run integration | ✓ CHEC-78

**C113** - WHEN a chave repetida é de um pedido `expired` THEN o sistema SHALL responder 409 e não reabrir o pedido. (CHEC-79, Edge Cases)
Proof: run integration | ✓ CHEC-79

**C114** - WHEN um pedido já criado tem o horário bloqueado ou a data fechada pela loja THEN o sistema SHALL manter o pedido, a reserva e o prazo dele. (CHEC-80, Edge Cases)
Proof: run integration | ✓ CHEC-80

**C115** - WHEN o pedido é criado, expira ou é recusado THEN o sistema SHALL registrar um log estruturado com ID de correlação, ID da loja, resultado e motivo, sem nome, e-mail, telefone, endereço ou mensagem. (CHEC-81, Edge Cases)
Proof: run integration | ✓ CHEC-81

**C116** - WHEN o pedido muda de status THEN o sistema SHALL registrar no histórico o status anterior, o novo e o horário, com o sistema como autor. (CHEC-82, Edge Cases)
Proof: run integration | ✓ CHEC-82

**C117** - IF a tarefa de expiração atinge o limite de tentativas THEN o sistema SHALL marcá-la como falha definitiva e gerar um alerta. (CHEC-83, Edge Cases)
Proof: run integration | ✓ CHEC-83

**C118** - WHEN a tela tem 390 px de largura ou mais THEN o sistema SHALL mostrar a etapa de dados e os dois estados sem rolagem horizontal. (CHEC-84, Edge Cases)
Proof: run integration | ✓ CHEC-84

**C119** - WHILE o pagamento simulado está ligado o sistema SHALL dizer no rodapé da etapa de dados "Pagamento simulado. Nada será cobrado.", no lugar de "O CPF e o Pix ficam na página do Asaas. Depois você volta para cá.". (CHEC-119, AC 15)
Proof: run integration | ✓ CHEC-119

**C120** - WHILE o pagamento simulado está ligado o sistema SHALL não mostrar o aviso "Já pagou?" na tela de reserva expirada. (CHEC-120, AC 15)
Proof: run integration | ✓ CHEC-120

**C121** - WHILE o pagamento simulado está ligado o sistema SHALL não mostrar, abaixo do e-mail na etapa de dados, a frase "Enviamos aqui o link para acompanhar o pedido.". (CHEC-121, AC 16)
Proof: run integration | ✓ CHEC-121

---

## Handoff

**Dispatched:** none
**Settled mid-build:** none
**Walked:** none
