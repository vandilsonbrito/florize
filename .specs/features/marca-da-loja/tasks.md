# Marca da loja Tasks

## Execution Protocol (MANDATORY -- do not skip)

Implement these tasks with the `tlc-spec-driven` skill: **activate it by name and follow its Execute flow and Critical Rules.** Do not search for skill files by filesystem path. The skill is the source of truth for the full flow (per-task cycle, sub-agent delegation, the walk, check_proofs, the Verifier and the screens sub-agent).

**If the skill cannot be activated, STOP and tell the user - do not proceed without it.**

---

**Design**: `.specs/features/marca-da-loja/design.md`
**Status**: Approved
**Approved**: 2027-01-02 - user: "sim, aprovo o plano, pode passar aos agentes"
**Build**: `pnpm build`; `pnpm typecheck`; `pnpm lint`
**Run unit**: `pnpm test:unit --reporter=verbose`
**Run integration**: `pnpm test:integration --reporter=verbose`

---

## Before Execute

1. Quem constrói lê `docs/architecture/ENGINEERING_GUIDE.md` e o `design.md` antes da primeira tarefa.
2. As fases 1 e 2 correm ao mesmo tempo: as telas usam uma api falsa que segue o Contrato HTTP do design.
3. São cinco pull requests: plano; fase 1; fase 2; fase 3; fases 4 a 6, com a verificação.
4. Um teste antigo só muda quando o critério dele está em "Critérios substituídos" da spec ou quando a resposta da api ganhou campos.

---

## Test Coverage Matrix

> Generated from codebase, project guidelines, and spec - confirm before Execute. Guidelines found: `CONTRIBUTING.md`, `vitest.config.ts`, `docs/architecture/ENGINEERING_GUIDE.md` (seção 8).

| Code Layer | Required Test Type | Coverage Expectation | Location Pattern | Run Command |
| ---------- | ------------------ | -------------------- | ---------------- | ----------- |
| Funções puras, schemas e cores | unit | Todos os ramos e os limites exatos da spec | `apps/**/src/**/*.unit.test.ts`, `apps/web/test/*.unit.test.ts` | `pnpm test:unit` |
| Casos de uso, repositórios e rotas | integration | Um teste por critério, com PostgreSQL e armazenamento reais e duas lojas: sucesso, 401, 403, 404, 422 e 503 | `apps/api/test/*.int.test.ts` | `pnpm test:integration` |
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

### Phase 1: Api

```
T5
T1 → T2
T2 → T3
T2 → T4
```

### Phase 2: Painel

```
T10
T6 → T7
T7 → T8
T8 → T9
```

### Phase 3: Marca na vitrine

```
T11 → T12
T11 → T13
```

### Phase 4: Compra em duas colunas

```
T14
T15 → T16
T15 → T17
```

### Phase 5: Pagamento e pedido

```
T20
T18 → T19
```

### Phase 6: Fechamento

```
T21
```

---

## Task Breakdown

### Phase 1 tasks: Api

#### T1: Compartilhar as fotos

**What**: `PhotosModule` em `shared`, com o serviço, o armazenamento, a conferência do conteúdo e o schema que hoje são de `catalog`
**Where**: `apps/api/src/shared/photos/photos.module.ts`
**Depends on**: None
**Requirement**: base de MARC-03 e MARC-13

**Done when**:

- [ ] Os testes de fotos e de produtos passam sem mudar o que conferem
- [ ] O worker sobe sem as variáveis do armazenamento
- [ ] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `refactor(api): share the photo storage between modules`

#### T2: Guardar a logo e a cor

**What**: Migration, `brand-colors.ts`, `StorePagesModule` e as duas colunas em Configurações
**Where**: `apps/api/src/tenants/store-settings.service.ts`
**Depends on**: T1
**Requirement**: MARC-05, MARC-06, MARC-12, MARC-13, MARC-14, MARC-17

**Done when**:

- [ ] A logo enviada por outra loja recebe 422, e a anterior fica
- [ ] Uma cor fora da paleta não grava nenhum campo
- [ ] Com o armazenamento fora do ar, salvar sem trocar a logo funciona
- [ ] Uma loja que já existia fica com `rose`
- [ ] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(api): keep the logo and the colour of a store`

#### T3: Mostrar a marca a qualquer pessoa

**What**: `logoUrl` e `brandColor` em `GET /stores/{slug}`
**Where**: `apps/api/src/tenants/stores.controller.ts`
**Depends on**: T2
**Requirement**: MARC-38

**Done when**:

- [ ] Duas lojas recebem, cada uma, a própria logo e a própria cor
- [ ] Uma loja não publicada continua em 404, sem nenhum dado
- [ ] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(api): show the brand of a store`

#### T4: Levar a marca ao link do pedido

**What**: `logoUrl` e `brandColor` em `GET /order-links/{token}`
**Where**: `apps/api/src/orders/application/read-order-tracking.ts`
**Depends on**: T2
**Requirement**: MARC-71

**Done when**:

- [ ] Uma loja despublicada continua com logo e cor
- [ ] O conjunto de campos da resposta é exatamente o do contrato
- [ ] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(api): send the brand of the store with an order`

#### T5: Dizer se a loja está publicada

**What**: `isPublished` em `GET /me`
**Where**: `apps/api/src/tenants/me.controller.ts`
**Depends on**: None
**Requirement**: MARC-22, MARC-24

**Done when**:

- [ ] `owner` e `staff` recebem o estado atual
- [ ] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(api): tell who signed in if the store is published`

### Phase 2 tasks: Painel

#### T6: Definir a paleta

**What**: As 8 cores nos tokens e `brand.css`, com os fundos claros
**Where**: `apps/web/src/styles/brand.css`
**Depends on**: None
**Requirement**: MARC-16

**Done when**:

- [x] O teste calcula o contraste das 8 cores sobre branco, a 7% e a 12%, e com texto branco
- [x] Painel e login continuam com as cores de hoje
- [x] A verificação `quick` passa

**Tests**: unit
**Gate**: quick
**Commit**: `feat(web): add the colours that a store can choose`

#### T7: Escolher a cor

**What**: Cartão "Aparência da vitrine" com as 8 cores
**Where**: `apps/web/src/app/painel/configuracoes/brand-card.tsx`
**Depends on**: T6
**Requirement**: MARC-04, MARC-15

**Done when**:

- [x] As setas do teclado mudam a cor, e o nome aparece em texto
- [x] A cor recusada pela api mostra o erro no cartão
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(web): let the owner choose the colour of the store`

#### T8: Enviar a logo

**What**: Enviar, trocar, remover e recusar a logo, dentro do cartão
**Where**: `apps/web/src/app/painel/configuracoes/use-logo-upload.ts`
**Depends on**: T2, T7
**Requirement**: MARC-02, MARC-03, MARC-05, MARC-06, MARC-08, MARC-09, MARC-10, MARC-11

**Done when**:

- [x] Um arquivo com nome `.png` e outro conteúdo é recusado
- [x] Durante o envio, "Salvar alterações" não funciona
- [x] Um envio que cai mantém a logo anterior
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(web): let the owner send the logo of the store`

#### T9: Mostrar o link completo

**What**: "Seu link", "Copiar link" e as duas mensagens
**Where**: `apps/web/src/app/painel/configuracoes/store-link.tsx`
**Depends on**: T8
**Requirement**: MARC-01, MARC-18, MARC-19, MARC-20, MARC-21

**Done when**:

- [x] Tela de `.specs/features/marca-da-loja/captures/configuracoes-computador.png`
- [x] O link novo aparece depois de salvar, sem recarregar
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(web): show the whole link of the store`

#### T10: Abrir a loja pelo menu

**What**: "Ver minha loja", em outra aba
**Where**: `apps/web/src/components/dashboard-menu/dashboard-menu.tsx`
**Depends on**: T5
**Requirement**: MARC-22, MARC-23, MARC-24, MARC-25

**Done when**:

- [x] Publicar e despublicar mudam o menu sem novo login
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(web): open the store from the menu`

### Phase 3 tasks: Marca na vitrine

#### T11: Criar a moldura da loja

**What**: `StoreFrame`, `StoreLogo`, cabeçalho e rodapé com a marca, e as cores das telas do cliente
**Where**: `apps/web/src/components/store-frame/store-frame.tsx`
**Depends on**: T3, T6
**Requirement**: MARC-29, MARC-30, MARC-31, MARC-32, MARC-33, MARC-34, MARC-36, MARC-37, MARC-50, MARC-51, MARC-75, MARC-76

**Done when**:

- [x] Uma logo de 2000 × 100 px e outra de 100 × 2000 px cabem sem deformar
- [x] Um nome de 80 letras não cobre o menu nem o carrinho
- [x] Uma logo que não carrega dá lugar ao nome
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(web): dress the store with its own brand`

#### T12: Refazer a página da loja

**What**: Topo sem foto e sem frase grande, com a marca da loja
**Where**: `apps/web/src/app/loja/[slug]/page.tsx`
**Depends on**: T11
**Requirement**: MARC-07, MARC-26, MARC-27, MARC-28, MARC-38, MARC-39, MARC-79, MARC-80

**Done when**:

- [ ] Telas de `.specs/features/marca-da-loja/captures/loja-computador.png` e `.specs/features/marca-da-loja/captures/loja-celular.png`
- [ ] O teste de velocidade mede a página com logo
- [ ] A foto do topo sai de `apps/web`, e continua em `docs/design`
- [ ] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(web): open the store on its own arrangements`

#### T13: Pôr o arranjo em duas colunas

**What**: `TwoColumns` e a página do arranjo
**Where**: `apps/web/src/components/two-columns/two-columns.tsx`
**Depends on**: T11
**Requirement**: MARC-40, MARC-41

**Done when**:

- [x] Telas de `.specs/features/marca-da-loja/captures/arranjo-computador.png` e `.specs/features/marca-da-loja/captures/arranjo-celular.png`
- [x] O teste da coluna de 560 px passa a exigir as duas colunas
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(web): show an arrangement beside its photo`

### Phase 4 tasks: Compra em duas colunas

#### T14: Refazer o carrinho

**What**: Itens de um lado e resumo do outro; vazio em uma coluna
**Where**: `apps/web/src/app/loja/[slug]/carrinho/cart-view.tsx`
**Depends on**: T13
**Requirement**: MARC-42, MARC-43, MARC-58

**Done when**:

- [ ] Telas de `.specs/features/marca-da-loja/captures/carrinho-computador.png` e `.specs/features/marca-da-loja/captures/carrinho-celular.png`
- [ ] Preço mudado, item fora de venda e falha continuam como estão
- [ ] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(web): show the cart beside its total`

#### T15: Listar os arranjos do resumo

**What**: `ArrangementList`, com foto, quantidade, cartão e preço
**Where**: `apps/web/src/components/arrangement-list/arrangement-list.tsx`
**Depends on**: T6
**Requirement**: MARC-53, MARC-54

**Done when**:

- [x] Sem preço recebido, a lista não mostra preço
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(web): list what is being bought`

#### T16: Refazer a entrega e o horário

**What**: Resumo ao lado, em todos os estados
**Where**: `apps/web/src/app/loja/[slug]/horario/schedule-view.tsx`
**Depends on**: T13, T15
**Requirement**: MARC-44, MARC-45, MARC-52, MARC-55, MARC-56, MARC-57, MARC-81

**Done when**:

- [ ] Telas de `.specs/features/marca-da-loja/captures/entrega-e-horario-computador.png` e `.specs/features/marca-da-loja/captures/entrega-e-horario-celular.png`
- [ ] Quem perdeu o horário continua escolhendo só outro
- [ ] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(web): choose the time beside the order`

#### T17: Refazer os dados

**What**: Formulário de um lado, resumo e "Pagar com Pix" do outro
**Where**: `apps/web/src/app/loja/[slug]/dados/customer-form.tsx`
**Depends on**: T13, T15
**Requirement**: MARC-46, MARC-47, MARC-52, MARC-59, MARC-81

**Done when**:

- [ ] Telas de `.specs/features/marca-da-loja/captures/dados-computador.png` e `.specs/features/marca-da-loja/captures/dados-celular.png`
- [ ] Dois toques seguidos continuam criando um pedido só
- [ ] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(web): type the data beside the order`

### Phase 5 tasks: Pagamento e pedido

#### T18: Mostrar os arranjos no pagamento

**What**: Resumo montado no servidor, com a marca da loja
**Where**: `apps/web/src/app/(pagamento)/loja/[slug]/pagamento/[token]/payment-view.tsx`
**Depends on**: T4, T13, T15
**Requirement**: MARC-61, MARC-62, MARC-63, MARC-64, MARC-65, MARC-66, MARC-67

**Done when**:

- [x] Telas de `.specs/features/marca-da-loja/captures/pagamento-computador.png` e `.specs/features/marca-da-loja/captures/pagamento-celular.png`
- [x] O HTML e as respostas que chegam ao navegador não têm nome de quem recebe, bairro nem texto do cartão
- [x] Quando a reserva expira com a tela aberta, o resumo sai
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(web): show what is being paid for`

#### T19: Refazer o pedido confirmado

**What**: Duas colunas, com a marca da loja
**Where**: `apps/web/src/app/(pagamento)/loja/[slug]/pagamento/[token]/payment-confirmed.tsx`
**Depends on**: T18
**Requirement**: MARC-68, MARC-69

**Done when**:

- [ ] Telas de `.specs/features/marca-da-loja/captures/confirmado-computador.png` e `.specs/features/marca-da-loja/captures/confirmado-celular.png`
- [ ] O carrinho continua sendo limpo uma vez só (PEDI-113, PEDI-114)
- [ ] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(web): confirm the order with the brand of the store`

#### T20: Refazer o acompanhamento

**What**: Duas colunas, rodapé e marca da loja
**Where**: `apps/web/src/app/pedido/[token]/order-tracking.tsx`
**Depends on**: T4, T13
**Requirement**: MARC-36, MARC-70, MARC-71, MARC-72, MARC-73, MARC-74

**Done when**:

- [x] Telas de `.specs/features/marca-da-loja/captures/acompanhamento-computador.png` e `.specs/features/marca-da-loja/captures/acompanhamento-celular.png`
- [x] Na entrega, o endereço da loja não aparece
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(web): track the order with the brand of the store`

### Phase 6 tasks: Fechamento

#### T21: Provar a compra com duas marcas

**What**: Duas lojas com logo e cor próprias compram do começo ao fim, com api, worker e banco reais; larguras, teclado e axe em todas as telas
**Where**: `apps/web/test/store-brand-journey.int.test.ts`
**Depends on**: T12, T17, T19, T20
**Requirement**: MARC-35, MARC-48, MARC-49, MARC-60, MARC-77, MARC-78

**Done when**:

- [ ] Uma loja compra em 1280 px e a outra em 390 px
- [ ] Nenhuma tela do cliente tem a logo do Florize
- [ ] As specs antigas marcam os critérios substituídos
- [ ] `SYSTEM_DESIGN.md` e o README descrevem o que passou a existir
- [ ] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `test(web): buy from two stores with their own brands`

---

## Checks

**C1** - WHEN um `owner` abre "Configurações" de uma loja publicada e com logo THEN o sistema SHALL mostrar a tela de `.specs/features/marca-da-loja/captures/configuracoes-computador.png`. (MARC-01, AC 1)
Proof: browser captures/configuracoes-computador.running.png

**C2** - WHILE a loja não tem logo o sistema SHALL mostrar no cartão "Aparência da vitrine" a frase "Sem logo, a vitrine mostra o nome da loja." e o botão "Enviar logo". (MARC-02, AC 2)
Proof: run integration | ✓ MARC-02

**C3** - WHEN o `owner` escolhe um JPG ou PNG de até 10 MB THEN o sistema SHALL mostrar a logo no cartão, sem mudar a vitrine até "Salvar alterações". (MARC-03, AC 3)
Proof: run integration | ✓ MARC-03

**C4** - WHEN o `owner` escolhe uma das 8 cores THEN o sistema SHALL marcá-la no cartão, sem mudar a vitrine até "Salvar alterações". (MARC-04, AC 4)
Proof: run integration | ✓ MARC-04

**C5** - WHEN o `owner` usa "Salvar alterações" THEN o sistema SHALL gravar a logo e a cor junto com os outros campos da tela. (MARC-05, AC 5)
Proof: run integration | ✓ MARC-05

**C6** - WHEN o `owner` usa "Remover" e salva THEN a loja SHALL ficar sem logo. (MARC-06, AC 6)
Proof: run integration | ✓ MARC-06

**C7** - WHEN a logo ou a cor é salva THEN a vitrine SHALL usá-la na próxima página aberta pelo cliente. (MARC-07, AC 7)
Proof: run integration | ✓ MARC-07

**C8** - IF o arquivo escolhido não é JPG nem PNG pelo conteúdo, qualquer que seja o nome, THEN o sistema SHALL recusá-lo, dizer "[nome do arquivo] não é JPG nem PNG" e manter a logo anterior. (MARC-08, AC 8)
Proof: run integration | ✓ MARC-08

**C9** - IF o arquivo escolhido passa de 10 MB THEN o sistema SHALL recusá-lo, dizer "[nome do arquivo] passa de 10 MB" e manter a logo anterior. (MARC-09, AC 9)
Proof: run integration | ✓ MARC-09

**C10** - IF o envio do arquivo falha THEN o sistema SHALL manter a logo anterior, dizer que não foi possível enviar e permitir escolher o arquivo de novo. (MARC-10, AC 10)
Proof: run integration | ✓ MARC-10

**C11** - WHILE o arquivo está sendo enviado o sistema SHALL dizer que a logo está sendo enviada e não permitir salvar. (MARC-11, AC 11)
Proof: run integration | ✓ MARC-11

**C12** - IF a api recebe uma cor fora da paleta THEN o sistema SHALL responder 422 com o erro no campo e não gravar nenhum campo do envio. (MARC-12, AC 12)
Proof: run integration | ✓ MARC-12

**C13** - IF a api recebe uma logo que não foi enviada por aquela loja THEN o sistema SHALL responder 422 e manter a logo anterior. (MARC-13, AC 13)
Proof: run integration | ✓ MARC-13

**C14** - IF um `staff` chama a api para enviar a logo ou gravar a cor THEN o sistema SHALL responder 403 sem alterar nada. (MARC-14, AC 14)
Proof: run integration | ✓ MARC-14

**C15** - The system SHALL mostrar o nome de cada cor em texto e permitir escolhê-la só com o teclado. (MARC-15, AC 15)
Proof: run integration | ✓ MARC-15

**C16** - The system SHALL ter contraste de pelo menos 4,5:1 em cada cor da paleta, tanto com texto branco sobre ela quanto com ela como texto sobre branco e sobre os fundos claros da loja. (MARC-16, AC 16)
Proof: run unit | ✓ MARC-16

**C17** - The system SHALL dar a toda loja que não escolheu cor a cor "Rosa". (MARC-17, AC 17)
Proof: run integration | ✓ MARC-17

**C18** - The system SHALL mostrar em "Configurações", abaixo de "Endereço da loja online", "Seu link: " e o endereço completo da vitrine salvo, com o domínio em que o painel está aberto e `/loja/[slug]`. (MARC-18, AC 1)
Proof: run integration | ✓ MARC-18

**C19** - WHEN o `owner` usa "Copiar link" THEN o sistema SHALL copiar esse endereço e dizer "Link copiado". (MARC-19, AC 2)
Proof: run integration | ✓ MARC-19

**C20** - IF o navegador não permite copiar THEN o sistema SHALL dizer "Não foi possível copiar. Selecione o link e copie.". (MARC-20, AC 3)
Proof: run integration | ✓ MARC-20

**C21** - WHEN o endereço da loja online é trocado e salvo THEN o sistema SHALL mostrar o link novo sem recarregar a página. (MARC-21, AC 4)
Proof: run integration | ✓ MARC-21

**C22** - WHILE a loja está publicada o painel SHALL mostrar "Ver minha loja" no menu, para `owner` e `staff`. (MARC-22, AC 5)
Proof: run integration | ✓ MARC-22

**C23** - WHEN a pessoa usa "Ver minha loja" THEN o sistema SHALL abrir a vitrine em outra aba. (MARC-23, AC 6)
Proof: run integration | ✓ MARC-23

**C24** - WHILE a loja não está publicada o painel SHALL não mostrar "Ver minha loja". (MARC-24, AC 7)
Proof: run integration | ✓ MARC-24

**C25** - WHEN o `owner` publica ou despublica a loja THEN o menu SHALL mostrar ou esconder "Ver minha loja" sem exigir novo login. (MARC-25, AC 8)
Proof: run integration | ✓ MARC-25

**C26** - WHEN alguém abre `/loja/[slug]` de uma loja publicada em uma tela de 1280 px THEN o sistema SHALL mostrar a página como em `.specs/features/marca-da-loja/captures/loja-computador.png`. (MARC-26, AC 1)
Proof: browser captures/loja-computador.running.png

**C27** - WHEN alguém abre `/loja/[slug]` de uma loja publicada em uma tela de 390 px THEN o sistema SHALL mostrar a página como em `.specs/features/marca-da-loja/captures/loja-celular.png`. (MARC-27, AC 2)
Proof: browser captures/loja-celular.running.png

**C28** - The página da loja SHALL não mostrar a foto do buquê do Florize nem o título "Flores na hora que você marcar.". (MARC-28, AC 3)
Proof: run integration | ✓ MARC-28

**C29** - WHERE a loja tem logo, o cabeçalho das telas do cliente SHALL mostrá-la inteira, sem cortar nem deformar, com o nome da loja como texto alternativo. (MARC-29, AC 4)
Proof: run integration | ✓ MARC-29

**C30** - WHERE a loja não tem logo, o cabeçalho das telas do cliente SHALL mostrar o nome dela em texto. (MARC-30, AC 5)
Proof: run integration | ✓ MARC-30

**C31** - IF a imagem da logo não carrega THEN o cabeçalho SHALL mostrar o nome da loja. (MARC-31, AC 6)
Proof: run integration | ✓ MARC-31

**C32** - WHEN o cliente usa a logo ou o nome no cabeçalho de uma página de `/loja/[slug]` THEN o sistema SHALL abrir a página da loja. (MARC-32, AC 7)
Proof: run integration | ✓ MARC-32

**C33** - The botões, links, marcas de escolha e fundos claros das telas do cliente SHALL usar a cor da loja. (MARC-33, AC 8)
Proof: run integration | ✓ MARC-33

**C34** - The situações do pedido, os avisos, os erros e o contorno de foco SHALL ter as mesmas cores em todas as lojas. (MARC-34, AC 9)
Proof: run integration | ✓ MARC-34

**C35** - The telas do cliente SHALL não mostrar a logo do Florize. (MARC-35, AC 10)
Proof: run integration | ✓ MARC-35

**C36** - The rodapé da página da loja, do arranjo e do acompanhamento SHALL mostrar o nome da loja, "Falar com a loja" e o texto "Feito com Florize". (MARC-36, AC 11)
Proof: run integration | ✓ MARC-36

**C37** - WHILE a retirada está desligada, o rodapé da página da loja e do arranjo SHALL não mostrar o endereço da loja. (MARC-37, AC 12)
Proof: run integration | ✓ MARC-37

**C38** - WHEN duas lojas têm logos e cores diferentes THEN cada vitrine SHALL mostrar só a logo e a cor da própria loja. (MARC-38, AC 13)
Proof: run integration | ✓ MARC-38

**C39** - IF a loja não existe ou não está publicada THEN a página 404 SHALL não mostrar logo, cor nem nome de loja. (MARC-39, AC 14)
Proof: run integration | ✓ MARC-39

**C40** - WHEN o cliente abre a página de um arranjo em 1280 px THEN o sistema SHALL mostrá-la como em `.specs/features/marca-da-loja/captures/arranjo-computador.png`. (MARC-40, AC 1)
Proof: browser captures/arranjo-computador.running.png

**C41** - WHEN o cliente abre a página de um arranjo em 390 px THEN o sistema SHALL mostrá-la como em `.specs/features/marca-da-loja/captures/arranjo-celular.png`. (MARC-41, AC 2)
Proof: browser captures/arranjo-celular.running.png

**C42** - WHEN o cliente abre o carrinho com itens em 1280 px THEN o sistema SHALL mostrá-lo como em `.specs/features/marca-da-loja/captures/carrinho-computador.png`. (MARC-42, AC 3)
Proof: browser captures/carrinho-computador.running.png

**C43** - WHEN o cliente abre o carrinho com itens em 390 px THEN o sistema SHALL mostrá-lo como em `.specs/features/marca-da-loja/captures/carrinho-celular.png`. (MARC-43, AC 4)
Proof: browser captures/carrinho-celular.running.png

**C44** - WHEN o cliente escolhe CEP atendido, dia e horário em 1280 px THEN o sistema SHALL mostrar a etapa como em `.specs/features/marca-da-loja/captures/entrega-e-horario-computador.png`. (MARC-44, AC 5)
Proof: browser captures/entrega-e-horario-computador.running.png

**C45** - WHEN o cliente escolhe CEP atendido, dia e horário em 390 px THEN o sistema SHALL mostrar a etapa como em `.specs/features/marca-da-loja/captures/entrega-e-horario-celular.png`. (MARC-45, AC 6)
Proof: browser captures/entrega-e-horario-celular.running.png

**C46** - WHEN o cliente abre a etapa "Seus dados" em 1280 px THEN o sistema SHALL mostrá-la como em `.specs/features/marca-da-loja/captures/dados-computador.png`. (MARC-46, AC 7)
Proof: browser captures/dados-computador.running.png

**C47** - WHEN o cliente abre a etapa "Seus dados" em 390 px THEN o sistema SHALL mostrá-la como em `.specs/features/marca-da-loja/captures/dados-celular.png`. (MARC-47, AC 8)
Proof: browser captures/dados-celular.running.png

**C48** - WHILE a janela tem 900 px ou mais, as telas de arranjo, carrinho com itens, horário, dados, pagamento, pedido confirmado e acompanhamento SHALL mostrar o conteúdo em duas colunas. (MARC-48, AC 9)
Proof: run integration | ✓ MARC-48

**C49** - WHILE a janela tem menos de 900 px, essas telas SHALL mostrar o conteúdo em uma coluna, com o resumo depois do conteúdo. (MARC-49, AC 10)
Proof: run integration | ✓ MARC-49

**C50** - WHILE a janela tem 900 px ou mais, as páginas de arranjo, carrinho, horário e dados SHALL mostrar o menu "Início", "Arranjos", "Horários" e "Contato" e o ícone do carrinho. (MARC-50, AC 11)
Proof: run integration | ✓ MARC-50

**C51** - WHEN o cliente usa "Arranjos" no menu fora da página da loja THEN o sistema SHALL abrir a página da loja na seção "Nossos arranjos". (MARC-51, AC 12)
Proof: run integration | ✓ MARC-51

**C52** - WHILE a janela tem 900 px ou mais, o resumo das etapas de horário e de dados SHALL mostrar cada arranjo do carrinho com foto, nome, preço e se tem cartão. (MARC-52, AC 13)
Proof: run integration | ✓ MARC-52

**C53** - WHEN um arranjo tem mais de uma unidade THEN o resumo SHALL mostrar a quantidade junto do nome, como "2 × Tulipas", e o preço multiplicado por ela. (MARC-53, AC 14)
Proof: run integration | ✓ MARC-53

**C54** - IF a foto de um arranjo do resumo não está disponível THEN o sistema SHALL mostrar um espaço neutro no lugar dela e manter nome e preço. (MARC-54, AC 15)
Proof: run integration | ✓ MARC-54

**C55** - WHILE o cliente ainda não escolheu um horário, o resumo da etapa de horário SHALL mostrar os arranjos e o subtotal, sem dia, horário nem botão para seguir. (MARC-55, AC 16)
Proof: run integration | ✓ MARC-55

**C56** - WHILE a entrega está escolhida sem um CEP atendido, o resumo SHALL mostrar "Informe um CEP atendido para continuar." no lugar do botão. (MARC-56, AC 17)
Proof: run integration | ✓ MARC-56

**C57** - WHILE o carrinho está vazio, a etapa de horário SHALL mostrar "Escolher arranjos" no lugar do resumo. (MARC-57, AC 18)
Proof: run integration | ✓ MARC-57

**C58** - WHILE o carrinho está vazio, a página do carrinho SHALL mostrar o estado vazio atual em uma coluna, com o cabeçalho e a cor da loja. (MARC-58, AC 19)
Proof: run integration | ✓ MARC-58

**C59** - WHEN o cliente aperta Enter em um campo da etapa "Seus dados" THEN o sistema SHALL enviar o formulário como o botão "Pagar com Pix". (MARC-59, AC 20)
Proof: run integration | ✓ MARC-59

**C60** - WHEN o cliente percorre uma tela de duas colunas só com o teclado THEN o foco SHALL passar pelo conteúdo e depois pelo resumo. (MARC-60, AC 21)
Proof: run integration | ✓ MARC-60

**C61** - WHERE o cliente escolheu retirada, o resumo das etapas de horário e de dados SHALL mostrar "Retirada na loja" e não mostrar a linha "Entrega". (MARC-81, AC 22)
Proof: run integration | ✓ MARC-81

**C62** - WHILE o pedido está em `pending_payment`, a página de pagamento em 1280 px SHALL ser como em `.specs/features/marca-da-loja/captures/pagamento-computador.png`. (MARC-61, AC 1)
Proof: browser captures/pagamento-computador.running.png

**C63** - WHILE o pedido está em `pending_payment`, a página de pagamento em 390 px SHALL ser como em `.specs/features/marca-da-loja/captures/pagamento-celular.png`. (MARC-62, AC 2)
Proof: browser captures/pagamento-celular.running.png

**C64** - The resumo da página de pagamento SHALL mostrar o número do pedido, cada arranjo com foto, nome, quantidade e se tem cartão, o dia, o horário, o valor dos arranjos, a entrega e o total. (MARC-63, AC 3)
Proof: run integration | ✓ MARC-63

**C65** - The resumo da página de pagamento SHALL usar os nomes e os valores gravados na compra, mesmo que o produto tenha mudado. (MARC-64, AC 4)
Proof: run integration | ✓ MARC-64

**C66** - The página de pagamento SHALL não mostrar nem receber da api o texto do cartão, o endereço de entrega ou o telefone de quem recebe. (MARC-65, AC 5)
Proof: run integration | ✓ MARC-65

**C67** - WHERE o pedido é para retirada, o resumo SHALL não mostrar a linha "Entrega". (MARC-66, AC 6)
Proof: run integration | ✓ MARC-66

**C68** - WHEN o pedido está em `expired` THEN a página de pagamento SHALL mostrar a mensagem atual em uma coluna, com o cabeçalho e a cor da loja e sem o resumo do pedido. (MARC-67, AC 7)
Proof: run integration | ✓ MARC-67

**C69** - WHEN o pedido está em `confirmed` THEN a tela de pedido confirmado em 1280 px SHALL ser como em `.specs/features/marca-da-loja/captures/confirmado-computador.png`. (MARC-68, AC 8)
Proof: browser captures/confirmado-computador.running.png

**C70** - WHEN o pedido está em `confirmed` THEN a tela de pedido confirmado em 390 px SHALL ser como em `.specs/features/marca-da-loja/captures/confirmado-celular.png`. (MARC-69, AC 9)
Proof: browser captures/confirmado-celular.running.png

**C71** - The telas de pagamento, de pedido confirmado e de acompanhamento SHALL mostrar a logo ou o nome da loja sem link, sem menu e sem carrinho. (MARC-70, AC 10)
Proof: run integration | ✓ MARC-70

**C72** - WHILE a loja está despublicada, as telas de pagamento, de pedido confirmado e de acompanhamento SHALL continuar com a logo e a cor da loja. (MARC-71, AC 11)
Proof: run integration | ✓ MARC-71

**C73** - WHEN o cliente abre `/pedido/[token]` de um pedido em `in_preparation` em 1280 px THEN o sistema SHALL mostrar a página como em `.specs/features/marca-da-loja/captures/acompanhamento-computador.png`. (MARC-72, AC 1)
Proof: browser captures/acompanhamento-computador.running.png

**C74** - WHEN o cliente abre `/pedido/[token]` de um pedido em `in_preparation` em 390 px THEN o sistema SHALL mostrar a página como em `.specs/features/marca-da-loja/captures/acompanhamento-celular.png`. (MARC-73, AC 2)
Proof: browser captures/acompanhamento-celular.running.png

**C75** - WHERE o pedido é para entrega, o rodapé do acompanhamento SHALL não mostrar o endereço da loja. (MARC-74, AC 3)
Proof: run integration | ✓ MARC-74

**C76** - WHEN o nome da loja tem 80 caracteres e não há logo THEN o cabeçalho SHALL mostrar o nome sem rolagem horizontal e sem cobrir o menu ou o carrinho. (MARC-75, Edge Cases)
Proof: run integration | ✓ MARC-75

**C77** - WHEN a logo é muito larga ou muito alta THEN o cabeçalho SHALL limitá-la a 48 px de altura e 240 px de largura, mantendo a proporção. (MARC-76, Edge Cases)
Proof: run integration | ✓ MARC-76

**C78** - The telas desta spec SHALL funcionar em 320, 390, 900, 1280 e 1920 px de largura, sem rolagem horizontal da página. (MARC-77, Edge Cases)
Proof: run integration | ✓ MARC-77

**C79** - The telas desta spec SHALL não ter violação WCAG 2.2 AA no axe em 320, 390 e 1280 px. (MARC-78, Edge Cases)
Proof: run integration | ✓ MARC-78

**C80** - The página da loja SHALL manter LCP de até 2,5 s no Lighthouse em perfil móvel, agora com a logo e sem a foto grande. (MARC-79, Edge Cases)
Proof: run integration | ✓ MARC-79

**C81** - IF os dados de uma tela de `/loja/[slug]` não carregam THEN o sistema SHALL manter a mensagem de erro atual e a opção de tentar de novo. (MARC-80, Edge Cases)
Proof: run integration | ✓ MARC-80

---

## Handoff

**Settled mid-build:** none
**Dispatched:** none
**Walked:** none
