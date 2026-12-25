# Design System Tasks

## Execution Protocol (MANDATORY -- do not skip)

Implement these tasks with the `tlc-spec-driven` skill: **activate it by name and follow its Execute flow and Critical Rules.** Do not search for skill files by filesystem path. The skill is the source of truth for the full flow (per-task cycle, sub-agent delegation, the walk, check_proofs, the Verifier and the screens sub-agent).

**If the skill cannot be activated, STOP and tell the user - do not proceed without it.**

---

**Design**: `.specs/features/design-system/design.md`
**Contracts**: `.specs/features/design-system/contracts.md`
**Status**: Approved
**Approved**: 2026-12-24 - user: "aprovo o design e as 38 tarefas, com as recomendações"
**Build**: `pnpm build`; `pnpm typecheck`; `pnpm lint`
**Run unit**: `pnpm test:unit --reporter=verbose`
**Run integration**: `pnpm test:integration --reporter=verbose`
**Run stack**: `pnpm test:stack --reporter=verbose`

---

## Before Execute

1. A `fundacao` precisa estar concluída e na `develop`.
2. Branches de trabalho e pull requests para a `develop` seguem a AD-029. O merge é feito pelo usuário, com o CI verde.
3. As fases 2 a 6 rodam ao mesmo tempo, como descrito em `design.md`, seção Execution Model. As fases 1 e 7 rodam sozinhas.

---

## Test Coverage Matrix

> Generated from codebase, project guidelines, and spec - confirm before Execute. Guidelines found: `CONTRIBUTING.md`, `vitest.config.ts`; strong defaults applied to the rest.

| Code Layer | Required Test Type | Coverage Expectation | Location Pattern | Run Command |
| ---------- | ------------------ | -------------------- | ---------------- | ----------- |
| Funções puras dos componentes | unit | Todos os ramos e casos de borda de `contracts.md` | `apps/web/src/**/*.unit.test.ts` | `pnpm test:unit` |
| Componentes sem interação | unit | Texto, ícone e atributos de cada variação, a partir do HTML gerado | `apps/web/src/**/*.unit.test.tsx` | `pnpm test:unit` |
| Interação, foco, teclado, tempo e medidas | integration | Um teste por critério, no Chromium, contra o servidor de produção | `apps/web/test/*.int.test.ts` | `pnpm test:integration` |
| Aparência das partes 1 e 2 | integration | Altura conferida no teste; imagem comparada por um agente que não fez a tela | `.specs/features/design-system/captures/` | `pnpm test:integration` |
| Comando único | e2e | Endereço mostrado e página aberta na imagem Docker | `scripts/test/*.stack.test.ts` | `pnpm test:stack` |

## Gate Check Commands

> Generated from codebase - confirm before Execute.

| Gate Level | When to Use | Command |
| ---------- | ----------- | ------- |
| Quick | Tarefas só com testes de unidade | `pnpm lint && pnpm typecheck && pnpm test:unit` |
| Full | Tarefas com testes no navegador. Nas fases 2 a 6, só os arquivos do próprio grupo; a suíte inteira roda ao juntar os grupos | `pnpm lint && pnpm typecheck && pnpm test:unit && pnpm test:integration` |
| Stack | Comando único | `pnpm lint && pnpm typecheck && pnpm test:stack` |
| Build | Fim de cada fase | `pnpm build && pnpm lint && pnpm typecheck && pnpm test:unit && pnpm test:integration` |

---

## Execution Plan

A fase 1 vem primeiro e a fase 7 por último. As fases 2 a 6 não dependem umas das outras.

### Phase 1: Base

```
T1 → T2
T2 → T3
T2 → T4
T1 → T5
T2 → T5
T2 → T6
T5 → T6
T5 → T7
T5 → T8
```

### Phase 2: Formulários

```
T9 → T10
T11
T12
```

### Phase 3: Navegação e dados

```
T16 → T17
T13
T14
T15
```

### Phase 4: Avisos e estados

```
T18
T19
T20
T21
T22
```

### Phase 5: Compra

```
T23
T24
T25
T26
T27
```

### Phase 6: Pedido e painel

```
T28
T29
T30
T31
T32
```

### Phase 7: Fechamento

```
T33 → T34
T34 → T35
T35 → T36
T36 → T37
T37 → T38
```

---

## Task Breakdown

### Phase 1 tasks: Base

#### T1: Preparar os testes no navegador

**What**: Apoio que liga o servidor standalone e abre o Chromium, com `playwright`, `@axe-core/playwright` e `lucide-react` fixados, e o passo do Chromium no job `integration`
**Where**: `apps/web/test/browser.ts`
**Depends on**: None
**Requirement**: DSYS-58

**Done when**:

- [x] Um teste abre a página inicial no Chromium e confere o idioma
- [x] O CI instala só o Chromium, na versão do lockfile, e o teste do FUND-12 inclui o passo novo
- [x] Nenhum job novo em `ci.yml`
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `test(web): add browser tests`

---

#### T2: Levar os tokens e a fonte

**What**: Tokens, DM Sans e estilo global, com tema claro fixo
**Where**: `apps/web/src/styles/tokens.css`
**Depends on**: T1
**Requirement**: DSYS-50, DSYS-52, DSYS-53, DSYS-54, DSYS-57

**Done when**:

- [x] Nomes e valores iguais aos de `docs/design/design-system/tokens.css`
- [x] O build passa sem acessar a internet para buscar a fonte
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(web): add design tokens`

---

#### T3: Criar Logo

**What**: Quatro versões da logo e o ícone da aba
**Where**: `apps/web/src/components/logo/logo.tsx`
**Depends on**: T2
**Requirement**: DSYS-55, DSYS-56

**Done when**:

- [x] Desenhos iguais, byte a byte, aos de `docs/design/logo/`
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(web): add logo`

---

#### T4: Vigiar os estilos dos componentes

**What**: Teste que lê todos os `.module.css` e recusa cor, raio, fonte ou espaço da escala escritos como valor fixo
**Where**: `apps/web/test/component-styles.unit.test.ts`
**Depends on**: T2
**Requirement**: DSYS-51

**Done when**:

- [x] O teste falha com uma cor fixa plantada
- [x] A verificação `quick` passa

**Tests**: unit
**Gate**: quick
**Commit**: `test(web): refuse fixed values in styles`

---

#### T5: Criar a página de componentes

**What**: Rota `/componentes` com três partes, um arquivo de exemplo vazio por componente já importado, e a variável `COMPONENTS_PAGE` no `compose.yaml` e no `pnpm dev`
**Where**: `apps/web/src/app/componentes/page.tsx`
**Depends on**: T1, T2
**Requirement**: DSYS-118, DSYS-141

**Done when**:

- [x] Sem a variável, ou com outro valor, a resposta é 404
- [x] Nenhum `loading.tsx` nem `<Suspense>` acima da verificação
- [x] Cada grupo consegue preencher os exemplos sem editar arquivo comum
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(web): add components page`

---

#### T6: Criar Button

**What**: Componente Botao
**Where**: `apps/web/src/components/button/button.tsx`
**Depends on**: T2, T5
**Requirement**: DSYS-60, DSYS-61

**Done when**:

- [x] Largura igual antes e durante o salvamento
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(web): add button`

---

#### T7: Criar IconButton

**What**: Componente BotaoDeIcone
**Where**: `apps/web/src/components/icon-button/icon-button.tsx`
**Depends on**: T5
**Requirement**: DSYS-119

**Done when**:

- [x] Sem `label`, o código não compila
- [x] A verificação `quick` passa

**Tests**: unit
**Gate**: quick
**Commit**: `feat(web): add icon button`

---

#### T8: Criar StatusBadge

**What**: Componente Situacao
**Where**: `apps/web/src/components/status-badge/status-badge.tsx`
**Depends on**: T5
**Requirement**: DSYS-67

**Done when**:

- [x] Um código sem texto ou ícone não compila
- [x] Tipos comuns de situação em arquivo próprio
- [x] A verificação `quick` passa

**Tests**: unit
**Gate**: quick
**Commit**: `feat(web): add status badge`

---

### Phase 2 tasks: Formulários

#### T9: Criar Field

**What**: Componente Campo
**Where**: `apps/web/src/components/field/field.tsx`
**Depends on**: T5
**Requirement**: DSYS-62, DSYS-63, DSYS-64

**Done when**:

- [x] Interface igual à de `contracts.md`
- [x] Funções puras do componente com os casos de borda de `contracts.md`
- [x] Exemplo preenchido na página, só com dados fictícios
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(web): add field`

---

#### T10: Criar CepField

**What**: Componente CampoCep
**Where**: `apps/web/src/components/cep-field/cep-field.tsx`
**Depends on**: T9
**Requirement**: DSYS-99, DSYS-100, DSYS-101

**Done when**:

- [x] Interface igual à de `contracts.md`
- [x] Funções puras do componente com os casos de borda de `contracts.md`
- [x] Exemplo preenchido na página, só com dados fictícios
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(web): add cep field`

---

#### T11: Criar Checkbox e RadioGroup

**What**: Componente Marcacao
**Where**: `apps/web/src/components/checkbox/checkbox.tsx`
**Depends on**: T5
**Requirement**: DSYS-65

**Done when**:

- [x] Interface igual à de `contracts.md`
- [x] Exemplo com as variações do documento
- [x] Exemplo preenchido na página, só com dados fictícios
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(web): add checkbox`

---

#### T12: Criar Switch

**What**: Componente Interruptor
**Where**: `apps/web/src/components/switch/switch.tsx`
**Depends on**: T5
**Requirement**: DSYS-66

**Done when**:

- [x] Interface igual à de `contracts.md`
- [x] Exemplo com as variações do documento
- [x] Exemplo preenchido na página, só com dados fictícios
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(web): add switch`

---

### Phase 3 tasks: Navegação e dados

#### T13: Criar Tabs

**What**: Componente Abas
**Where**: `apps/web/src/components/tabs/tabs.tsx`
**Depends on**: T5
**Requirement**: DSYS-68, DSYS-69

**Done when**:

- [x] Interface igual à de `contracts.md`
- [x] Funções puras do componente com os casos de borda de `contracts.md`
- [x] Exemplo preenchido na página, só com dados fictícios
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(web): add tabs`

---

#### T14: Criar Pagination

**What**: Componente Paginacao
**Where**: `apps/web/src/components/pagination/pagination.tsx`
**Depends on**: T7
**Requirement**: DSYS-70, DSYS-71, DSYS-72

**Done when**:

- [x] Interface igual à de `contracts.md`
- [x] Funções puras do componente com os casos de borda de `contracts.md`
- [x] Exemplo preenchido na página, só com dados fictícios
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(web): add pagination`

---

#### T15: Criar FilterGroup

**What**: Componente Filtros
**Where**: `apps/web/src/components/filter-group/filter-group.tsx`
**Depends on**: T5
**Requirement**: DSYS-125

**Done when**:

- [x] Interface igual à de `contracts.md`
- [x] Exemplo com as variações do documento
- [x] Exemplo preenchido na página, só com dados fictícios
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(web): add filter group`

---

#### T16: Criar Table

**What**: Componente Tabela
**Where**: `apps/web/src/components/table/table.tsx`
**Depends on**: T5
**Requirement**: DSYS-81

**Done when**:

- [x] Interface igual à de `contracts.md`
- [x] Exemplo com as variações do documento
- [x] Exemplo preenchido na página, só com dados fictícios
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(web): add table`

---

#### T17: Criar ScheduleEditor

**What**: Componente EditorDaAgenda
**Where**: `apps/web/src/components/schedule-editor/schedule-editor.tsx`
**Depends on**: T16
**Requirement**: DSYS-120, DSYS-121, DSYS-122, DSYS-123

**Done when**:

- [x] Interface igual à de `contracts.md`
- [x] Funções puras do componente com os casos de borda de `contracts.md`
- [x] Exemplo preenchido na página, só com dados fictícios
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(web): add schedule editor`

---

### Phase 4 tasks: Avisos e estados

#### T18: Criar Alert

**What**: Componente Alerta
**Where**: `apps/web/src/components/alert/alert.tsx`
**Depends on**: T5
**Requirement**: DSYS-73, DSYS-74

**Done when**:

- [x] Interface igual à de `contracts.md`
- [x] Exemplo com as variações do documento
- [x] Exemplo preenchido na página, só com dados fictícios
- [x] A verificação `quick` passa

**Tests**: unit
**Gate**: quick
**Commit**: `feat(web): add alert`

---

#### T19: Criar Toast

**What**: Componente AvisoTemporario
**Where**: `apps/web/src/components/toast/toast.tsx`
**Depends on**: T6
**Requirement**: DSYS-75, DSYS-76, DSYS-77, DSYS-136

**Done when**:

- [x] Interface igual à de `contracts.md`
- [x] Funções puras do componente com os casos de borda de `contracts.md`
- [x] Exemplo preenchido na página, só com dados fictícios
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(web): add toast`

---

#### T20: Criar ConfirmDialog

**What**: Componente Janela
**Where**: `apps/web/src/components/confirm-dialog/confirm-dialog.tsx`
**Depends on**: T6
**Requirement**: DSYS-78, DSYS-79, DSYS-80

**Done when**:

- [x] Interface igual à de `contracts.md`
- [x] Exemplo com as variações do documento
- [x] Exemplo preenchido na página, só com dados fictícios
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(web): add confirm dialog`

---

#### T21: Criar Loading

**What**: Componente Carregamento
**Where**: `apps/web/src/components/loading/loading.tsx`
**Depends on**: T5
**Requirement**: DSYS-82

**Done when**:

- [x] Interface igual à de `contracts.md`
- [x] Exemplo com as variações do documento
- [x] Exemplo preenchido na página, só com dados fictícios
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(web): add loading`

---

#### T22: Criar ScreenState

**What**: Componente EstadoDeTela
**Where**: `apps/web/src/components/screen-state/screen-state.tsx`
**Depends on**: T5
**Requirement**: apoio a DSYS-115 e DSYS-116

**Done when**:

- [x] Interface igual à de `contracts.md`
- [x] Exemplo com as variações do documento
- [x] Exemplo preenchido na página, só com dados fictícios
- [x] Aparece na página com o conteúdo do documento (apoio a DSYS-115 e DSYS-116)
- [x] A verificação `quick` passa

**Tests**: unit
**Gate**: quick
**Commit**: `feat(web): add screen state`

---

### Phase 5 tasks: Compra

#### T23: Criar TimeSlotPicker

**What**: Componente SeletorDeHorario
**Where**: `apps/web/src/components/time-slot-picker/time-slot-picker.tsx`
**Depends on**: T5
**Requirement**: DSYS-84, DSYS-85, DSYS-86, DSYS-87, DSYS-88, DSYS-89, DSYS-134, DSYS-137, DSYS-138

**Done when**:

- [x] Interface igual à de `contracts.md`
- [x] Funções puras do componente com os casos de borda de `contracts.md`
- [x] Exemplo preenchido na página, só com dados fictícios
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(web): add time slot picker`

---

#### T24: Criar CapacityIndicator

**What**: Componente IndicadorDeCapacidade
**Where**: `apps/web/src/components/capacity-indicator/capacity-indicator.tsx`
**Depends on**: T5
**Requirement**: DSYS-90, DSYS-91, DSYS-92

**Done when**:

- [x] Interface igual à de `contracts.md`
- [x] Funções puras do componente com os casos de borda de `contracts.md`
- [x] Exemplo preenchido na página, só com dados fictícios
- [x] A verificação `quick` passa

**Tests**: unit
**Gate**: quick
**Commit**: `feat(web): add capacity indicator`

---

#### T25: Criar PaymentDeadline

**What**: Componente PrazoDaReserva
**Where**: `apps/web/src/components/payment-deadline/payment-deadline.tsx`
**Depends on**: T5
**Requirement**: DSYS-93, DSYS-94, DSYS-95, DSYS-96, DSYS-97, DSYS-98

**Done when**:

- [x] Interface igual à de `contracts.md`
- [x] Funções puras do componente com os casos de borda de `contracts.md`
- [x] Exemplo preenchido na página, só com dados fictícios
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(web): add payment deadline`

---

#### T26: Criar CheckoutSteps

**What**: Componente Etapas
**Where**: `apps/web/src/components/checkout-steps/checkout-steps.tsx`
**Depends on**: T5
**Requirement**: DSYS-124

**Done when**:

- [x] Interface igual à de `contracts.md`
- [x] Exemplo com as variações do documento
- [x] Exemplo preenchido na página, só com dados fictícios
- [x] A verificação `quick` passa

**Tests**: unit
**Gate**: quick
**Commit**: `feat(web): add checkout steps`

---

#### T27: Criar ProductCard

**What**: Componente CartaoDeProduto
**Where**: `apps/web/src/components/product-card/product-card.tsx`
**Depends on**: T5
**Requirement**: DSYS-114

**Done when**:

- [x] Interface igual à de `contracts.md`
- [x] Exemplo com as variações do documento
- [x] Exemplo preenchido na página, só com dados fictícios
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(web): add product card`

---

### Phase 6 tasks: Pedido e painel

#### T28: Criar OrderCard

**What**: Componente CartaoDePedido
**Where**: `apps/web/src/components/order-card/order-card.tsx`
**Depends on**: T6, T8
**Requirement**: DSYS-102, DSYS-103, DSYS-104, DSYS-105, DSYS-106

**Done when**:

- [x] Interface igual à de `contracts.md`
- [x] Funções puras do componente com os casos de borda de `contracts.md`
- [x] Exemplo preenchido na página, só com dados fictícios
- [x] A verificação `quick` passa

**Tests**: unit
**Gate**: quick
**Commit**: `feat(web): add order card`

---

#### T29: Criar Timeline

**What**: Componente LinhaDoTempo
**Where**: `apps/web/src/components/timeline/timeline.tsx`
**Depends on**: T5
**Requirement**: DSYS-112, DSYS-113

**Done when**:

- [x] Interface igual à de `contracts.md`
- [x] Funções puras do componente com os casos de borda de `contracts.md`
- [x] Exemplo preenchido na página, só com dados fictícios
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(web): add timeline`

---

#### T30: Criar DashboardMenu

**What**: Componente MenuDoPainel
**Where**: `apps/web/src/components/dashboard-menu/dashboard-menu.tsx`
**Depends on**: T3, T6
**Requirement**: DSYS-126, DSYS-139, DSYS-140

**Done when**:

- [x] Interface igual à de `contracts.md`
- [x] Exemplo com as variações do documento
- [x] Exemplo preenchido na página, só com dados fictícios
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(web): add dashboard menu`

---

#### T31: Criar PhotoUpload

**What**: Componente EnvioDeFotos
**Where**: `apps/web/src/components/photo-upload/photo-upload.tsx`
**Depends on**: T7
**Requirement**: DSYS-107, DSYS-108, DSYS-109, DSYS-110, DSYS-111

**Done when**:

- [x] Interface igual à de `contracts.md`
- [x] Funções puras do componente com os casos de borda de `contracts.md`
- [x] Exemplo preenchido na página, só com dados fictícios
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(web): add photo upload`

---

#### T32: Criar Card

**What**: Componente Cartao
**Where**: `apps/web/src/components/card/card.tsx`
**Depends on**: T5
**Requirement**: apoio a DSYS-115 e DSYS-116

**Done when**:

- [x] Interface igual à de `contracts.md`
- [x] Exemplo com as variações do documento
- [x] Exemplo preenchido na página, só com dados fictícios
- [x] Aparece na página com o conteúdo do documento (apoio a DSYS-115 e DSYS-116)
- [x] A verificação `quick` passa

**Tests**: unit
**Gate**: quick
**Commit**: `feat(web): add card`

---

### Phase 7 tasks: Fechamento

#### T33: Montar a parte 1

**What**: "Componentes base" na mesma disposição da captura
**Where**: `apps/web/src/app/componentes/base-part.tsx`
**Depends on**: T32
**Requirement**: DSYS-59

**Done when**:

- [x] Imagem gerada a 1280 px com escala 1,5, igual a `.specs/features/design-system/captures/componentes-base.png`, com as diferenças aprovadas
- [x] O teste confere a altura da parte
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(web): match the base components sheet`

---

#### T34: Montar a parte 2

**What**: "Componentes próprios do Florize" na mesma disposição da captura, com o relógio parado na imagem
**Where**: `apps/web/src/app/componentes/florize-part.tsx`
**Depends on**: T33
**Requirement**: DSYS-83

**Done when**:

- [x] Imagem gerada a 1280 px com escala 1,5, igual a `.specs/features/design-system/captures/componentes-florize.png`
- [x] O teste confere a altura da parte
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(web): match the florize components sheet`

---

#### T35: Montar a parte 3 e o índice

**What**: Componentes sem captura, exemplos em funcionamento e índice com os 28 nomes
**Where**: `apps/web/src/app/componentes/other-part.tsx`
**Depends on**: T34
**Requirement**: DSYS-115, DSYS-116, DSYS-117

**Done when**:

- [x] Um prazo curto chega a zero no exemplo
- [x] Pedido de retirada e de entrega na linha do tempo
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(web): list every component`

---

#### T36: Conferir teclado, medidas e larguras

**What**: Testes da página inteira e as correções que eles pedirem
**Where**: `apps/web/test/components-layout.int.test.ts`
**Depends on**: T35
**Requirement**: DSYS-127, DSYS-128, DSYS-129, DSYS-133

**Done when**:

- [x] Larguras de 320, 375, 768, 1024 e 1280 px
- [x] Texto longo e e-mail sem espaço em cada componente de texto livre
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `test(web): check focus, touch areas and widths`

---

#### T37: Exigir zero violações no axe

**What**: axe na página, em 1280 e 320 px, com a janela e o aviso abertos
**Where**: `apps/web/test/components-accessibility.int.test.ts`
**Depends on**: T36
**Requirement**: DSYS-15

**Done when**:

- [x] Etiquetas de WCAG 2.0 a 2.2, níveis A e AA, incluindo `wcag22aa`
- [x] O teste falha com um defeito plantado
- [x] Itens que o axe não decide têm justificativa no teste
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `test(web): require zero accessibility violations`

---

#### T38: Mostrar o endereço no comando único

**What**: `node scripts/up.ts` mostra o endereço da página
**Where**: `scripts/up.ts`
**Depends on**: T37
**Requirement**: DSYS-142

**Done when**:

- [x] O teste do FUND-03 inclui o endereço novo
- [x] A página responde 200 na imagem Docker
- [x] README em português e inglês com o endereço
- [x] A verificação `stack` passa

**Tests**: e2e
**Gate**: stack
**Commit**: `feat: show the components page address`

---

## Checks

O título de cada teste começa pelo ID do critério.

**C1** - The web SHALL oferecer os mesmos nomes e valores de `docs/design/design-system/tokens.css`. (DSYS-50, AC 1)
Proof: run unit | ✓ DSYS-50

**C2** - The componentes SHALL obter cores, espaços da escala, raios e família da fonte dos tokens, sem repetir uma cor como valor fixo. (DSYS-51, AC 2)
Proof: run unit | ✓ DSYS-51

**C3** - The token `destaque` SHALL valer `rosa-antigo` em todas as páginas. (DSYS-52, AC 3)
Proof: run integration | ✓ DSYS-52

**C4** - The web SHALL servir a DM Sans do mesmo endereço das páginas, sem requisição a um serviço de fontes externo. (DSYS-53, AC 4)
Proof: run integration | ✓ DSYS-53

**C5** - IF a DM Sans não carrega THEN a web SHALL mostrar os textos com a fonte reserva definida em `font-sans`. (DSYS-54, AC 5)
Proof: run integration | ✓ DSYS-54

**C6** - The componente Logo SHALL oferecer as versões `principal`, `negativo`, `simbolo` e `icone`, com os desenhos de `docs/design/logo/` sem alteração. (DSYS-55, AC 6)
Proof: run unit | ✓ DSYS-55

**C7** - The web SHALL usar `florize-icone` como ícone da aba do navegador. (DSYS-56, AC 7)
Proof: run integration | ✓ DSYS-56

**C8** - WHILE o sistema da pessoa pede modo escuro, a web SHALL manter o tema claro. (DSYS-57, AC 8)
Proof: run integration | ✓ DSYS-57

**C9** - The páginas da web SHALL declarar o idioma `pt-BR`. (DSYS-58, AC 9)
Proof: run integration | ✓ DSYS-58

**C10** - WHEN alguém abre a página de componentes em uma janela de 1280 px THEN a parte "Componentes base" SHALL corresponder a `.specs/features/design-system/captures/componentes-base.png`, com as diferenças da seção "Differences from the source". (DSYS-59, AC 1)
Proof: browser captures/componentes-base.running.png

**C11** - WHILE um botão está salvando, ele SHALL manter a largura, mostrar "Salvando" e ter `aria-busy="true"`. (DSYS-60, AC 2)
Proof: run integration | ✓ DSYS-60

**C12** - WHILE um botão está salvando ou indisponível, WHEN alguém o aciona o componente SHALL não disparar a ação. (DSYS-61, AC 3)
Proof: run integration | ✓ DSYS-61

**C13** - WHEN alguém sai de um campo com valor inválido THEN o campo SHALL mostrar abaixo dele o ícone e a mensagem de erro recebida, ligados ao campo por `aria-describedby`, e ter `aria-invalid="true"`. (DSYS-62, AC 4)
Proof: run integration | ✓ DSYS-62

**C14** - WHILE a pessoa digita em um campo que ainda não saiu do foco, o campo SHALL não mostrar um erro novo. (DSYS-63, AC 5)
Proof: run integration | ✓ DSYS-63

**C15** - WHEN alguém corrige o valor e sai do campo THEN o campo SHALL retirar a mensagem de erro. (DSYS-64, AC 6)
Proof: run integration | ✓ DSYS-64

**C16** - WHEN alguém clica no texto de uma caixa de marcação THEN a caixa SHALL alternar entre marcada e desmarcada. (DSYS-65, AC 7)
Proof: run integration | ✓ DSYS-65

**C17** - WHEN alguém aciona um interruptor THEN ele SHALL alternar entre "Ligado" e "Desligado", no texto e em `aria-checked`. (DSYS-66, AC 8)
Proof: run integration | ✓ DSYS-66

**C18** - The componente Situacao SHALL mostrar, para cada um dos 11 códigos, o ícone e o texto da tabela de `docs/design/design-system/componentes/Situacao.md`. (DSYS-67, AC 9)
Proof: run unit | ✓ DSYS-67

**C19** - WHEN alguém clica em uma aba THEN as Abas SHALL marcar essa aba e mostrar o conteúdo dela. (DSYS-68, AC 10)
Proof: run integration | ✓ DSYS-68

**C20** - WHEN alguém usa as setas do teclado com o foco em uma aba THEN as Abas SHALL passar para a aba vizinha. (DSYS-69, AC 11)
Proof: run integration | ✓ DSYS-69

**C21** - WHEN alguém escolhe um número na Paginacao THEN o componente SHALL marcar essa página com `aria-current="page"` e informar a escolha à tela. (DSYS-70, AC 12)
Proof: run integration | ✓ DSYS-70

**C22** - WHILE a primeira página está aberta, WHEN alguém aciona "Página anterior" a Paginacao SHALL continuar na primeira página. (DSYS-71, AC 13)
Proof: run integration | ✓ DSYS-71

**C23** - WHILE a última página está aberta, WHEN alguém aciona "Próxima página" a Paginacao SHALL continuar na última página. (DSYS-72, AC 14)
Proof: run integration | ✓ DSYS-72

**C24** - WHEN o Alerta informa um erro que interrompe a pessoa THEN ele SHALL usar `role="alert"`. (DSYS-73, AC 15)
Proof: run unit | ✓ DSYS-73

**C25** - WHEN o Alerta informa sucesso, atenção ou informação THEN ele SHALL usar `role="status"`. (DSYS-74, AC 16)
Proof: run unit | ✓ DSYS-74

**C26** - WHEN um aviso temporário completa 8 segundos na tela THEN ele SHALL desaparecer. (DSYS-75, AC 17)
Proof: run integration | ✓ DSYS-75

**C27** - WHILE o foco ou o mouse está sobre um aviso temporário, a contagem dos 8 segundos SHALL ficar parada. (DSYS-76, AC 18)
Proof: run integration | ✓ DSYS-76

**C28** - WHERE um aviso temporário tem uma ação, WHEN alguém a aciona o aviso SHALL informar a ação à tela e desaparecer. (DSYS-77, AC 19)
Proof: run integration | ✓ DSYS-77

**C29** - WHEN uma Janela abre THEN o foco SHALL ir para o botão que mantém tudo como está. (DSYS-78, AC 20)
Proof: run integration | ✓ DSYS-78

**C30** - WHILE uma Janela está aberta, a tecla Tab SHALL percorrer só os controles da Janela. (DSYS-79, AC 21)
Proof: run integration | ✓ DSYS-79

**C31** - WHEN alguém aperta Esc ou aciona o botão que mantém tudo como está THEN a Janela SHALL fechar sem executar a ação, com o foco de volta no botão que a abriu. (DSYS-80, AC 22)
Proof: run integration | ✓ DSYS-80

**C32** - WHILE a Tabela é mais larga que o espaço disponível, ela SHALL rolar na horizontal dentro do próprio espaço, sem criar rolagem horizontal na página. (DSYS-81, AC 23)
Proof: run integration | ✓ DSYS-81

**C33** - WHILE o sistema da pessoa pede menos movimento, o Carregamento SHALL ficar parado. (DSYS-82, AC 24)
Proof: run integration | ✓ DSYS-82

**C34** - WHEN um aviso temporário confirma uma mudança de situação do pedido THEN ele SHALL mostrar só a confirmação, sem "Desfazer". (DSYS-136, AC 25)
Proof: run integration | ✓ DSYS-136

**C35** - WHEN alguém abre a página de componentes em uma janela de 1280 px THEN a parte "Componentes próprios do Florize" SHALL corresponder a `.specs/features/design-system/captures/componentes-florize.png`. (DSYS-83, AC 1)
Proof: browser captures/componentes-florize.running.png

**C36** - WHEN alguém escolhe um dia com vaga no SeletorDeHorario THEN ele SHALL mostrar os horários desse dia e selecionar o primeiro que tem vagas para o carrinho inteiro. (DSYS-84, AC 2)
Proof: run integration | ✓ DSYS-84

**C37** - WHEN alguém escolhe um horário disponível THEN o SeletorDeHorario SHALL mostrá-lo com ícone de visto e a palavra "selecionado" e informar a escolha à tela. (DSYS-85, AC 3)
Proof: run integration | ✓ DSYS-85

**C38** - IF um horário tem ao menos 1 vaga, mas menos que a quantidade do carrinho, THEN o SeletorDeHorario SHALL deixá-lo indisponível e informar quantas vagas há e quantas são necessárias, como em "Só 1 vaga, você precisa de 2". (DSYS-86, AC 4)
Proof: run unit | ✓ DSYS-86

**C39** - IF um horário tem 0 vagas THEN o SeletorDeHorario SHALL deixá-lo indisponível com o texto "Esgotado". (DSYS-87, AC 5)
Proof: run unit | ✓ DSYS-87

**C40** - IF a tela informa que um dia está fechado ou com todos os horários bloqueados THEN o SeletorDeHorario SHALL deixar o dia indisponível com o texto "Fechado". (DSYS-88, AC 6)
Proof: run unit | ✓ DSYS-88

**C41** - WHEN alguém aciona "Outra data" THEN o SeletorDeHorario SHALL informar o pedido à tela, que define o que acontece em `escolha-de-horario`. (DSYS-89, AC 7)
Proof: run integration | ✓ DSYS-89

**C42** - WHILE um horário tem até 12 vagas, o IndicadorDeCapacidade SHALL mostrar uma pétala por vaga, cheia para cada vaga ocupada, com o texto ao lado. (DSYS-90, AC 8)
Proof: run unit | ✓ DSYS-90

**C43** - WHILE um horário tem mais de 12 vagas, o IndicadorDeCapacidade SHALL mostrar só o texto. (DSYS-91, AC 9)
Proof: run unit | ✓ DSYS-91

**C44** - The IndicadorDeCapacidade SHALL usar "Livre" sem vaga ocupada, "7 de 10 vagas ocupadas" com ocupação parcial e "Esgotado, 10 de 10" com ocupação total, com os números do horário. (DSYS-92, AC 10)
Proof: run unit | ✓ DSYS-92

**C45** - WHILE o prazo para pagar não terminou, o PrazoDaReserva SHALL mostrar em minutos e segundos a diferença entre o fim informado pelo servidor e a hora do servidor. (DSYS-93, AC 11)
Proof: run integration | ✓ DSYS-93

**C46** - IF o relógio do aparelho está diferente do relógio do servidor THEN o PrazoDaReserva SHALL mostrar o mesmo tempo restante que mostraria com o relógio certo. (DSYS-94, AC 12)
Proof: run integration | ✓ DSYS-94

**C47** - WHEN faltam 5 minutos para o fim do prazo THEN o PrazoDaReserva SHALL avisar por uma região `aria-live`. (DSYS-95, AC 13)
Proof: run integration | ✓ DSYS-95

**C48** - WHEN falta 1 minuto para o fim do prazo THEN o PrazoDaReserva SHALL avisar por uma região `aria-live`. (DSYS-96, AC 14)
Proof: run integration | ✓ DSYS-96

**C49** - The PrazoDaReserva SHALL não anunciar a contagem em outros momentos. (DSYS-97, AC 15)
Proof: run integration | ✓ DSYS-97

**C50** - WHEN o prazo chega a zero THEN o PrazoDaReserva SHALL parar em 00:00 e informar o fim à tela. (DSYS-98, AC 16)
Proof: run integration | ✓ DSYS-98

**C51** - WHEN alguém digita no CampoCep THEN ele SHALL aceitar só números, até 8, e mostrá-los no formato 80420-000. (DSYS-99, AC 17)
Proof: run integration | ✓ DSYS-99

**C52** - WHEN o CEP completa 8 números THEN o CampoCep SHALL pedir a consulta à tela uma vez. (DSYS-100, AC 18)
Proof: run integration | ✓ DSYS-100

**C53** - WHEN o resultado da consulta chega THEN o CampoCep SHALL mostrar o texto recebido em uma região `aria-live="polite"`. (DSYS-101, AC 19)
Proof: run integration | ✓ DSYS-101

**C54** - WHILE um pedido está `confirmed`, o CartaoDePedido SHALL oferecer só a ação "Iniciar preparo". (DSYS-102, AC 20)
Proof: run unit | ✓ DSYS-102

**C55** - WHILE um pedido está `in_preparation`, o CartaoDePedido SHALL oferecer só a ação "Marcar pronto". (DSYS-103, AC 21)
Proof: run unit | ✓ DSYS-103

**C56** - WHILE um pedido de entrega está `ready`, o CartaoDePedido SHALL oferecer só a ação "Marcar saída". (DSYS-104, AC 22)
Proof: run unit | ✓ DSYS-104

**C57** - WHILE um pedido de retirada está `ready` ou um pedido de entrega está `out_for_delivery`, o CartaoDePedido SHALL oferecer só a ação "Concluir". (DSYS-105, AC 23)
Proof: run unit | ✓ DSYS-105

**C58** - WHILE um pedido está em `pending_payment`, `completed`, `expired` ou `cancelled`, o CartaoDePedido SHALL não oferecer ação de avanço. (DSYS-106, AC 24)
Proof: run unit | ✓ DSYS-106

**C59** - WHEN alguém escolhe arquivos pelo botão ou os arrasta para o EnvioDeFotos THEN ele SHALL entregar à tela os arquivos JPG ou PNG de até 10 MB. (DSYS-107, AC 25)
Proof: run integration | ✓ DSYS-107

**C60** - IF um arquivo não é JPG nem PNG THEN o EnvioDeFotos SHALL recusá-lo com o nome do arquivo e o motivo, como em "tulipas.heic não é JPG nem PNG". (DSYS-108, AC 26)
Proof: run integration | ✓ DSYS-108

**C61** - IF um arquivo passa de 10 MB THEN o EnvioDeFotos SHALL recusá-lo com o nome do arquivo e o limite. (DSYS-109, AC 27)
Proof: run integration | ✓ DSYS-109

**C62** - WHILE um arquivo está sendo enviado, o EnvioDeFotos SHALL mostrar o nome do arquivo e a porcentagem. (DSYS-110, AC 28)
Proof: run integration | ✓ DSYS-110

**C63** - WHEN alguém aciona "Remover foto" THEN o EnvioDeFotos SHALL informar à tela qual foto deve sair. (DSYS-111, AC 29)
Proof: run integration | ✓ DSYS-111

**C64** - The LinhaDoTempo SHALL marcar a etapa atual com `aria-current="step"` e as etapas futuras com contorno tracejado. (DSYS-112, AC 30)
Proof: run integration | ✓ DSYS-112

**C65** - WHERE o pedido é para retirada, a LinhaDoTempo SHALL mostrar "Pronto para retirar" e "Retirado", sem a etapa "Saiu para entrega". (DSYS-113, AC 31)
Proof: run unit | ✓ DSYS-113

**C66** - WHEN alguém clica em qualquer parte do CartaoDeProduto THEN o navegador SHALL abrir o endereço do produto. (DSYS-114, AC 32)
Proof: run integration | ✓ DSYS-114

**C67** - IF um dia aberto não tem horário possível para o carrinho THEN o SeletorDeHorario SHALL deixar o dia indisponível com o texto "Esgotado". (DSYS-137, AC 33)
Proof: run unit | ✓ DSYS-137

**C68** - IF a tela informa que a antecedência de um horário venceu THEN o SeletorDeHorario SHALL mostrá-lo riscado e indisponível, com o texto "Prazo encerrado". (DSYS-138, AC 34)
Proof: run integration | ✓ DSYS-138

**C69** - The página de componentes SHALL mostrar os 28 componentes de `docs/design/design-system/componentes/`, cada um identificado pelo nome. (DSYS-115, AC 1)
Proof: run integration | ✓ DSYS-115

**C70** - The página de componentes SHALL mostrar em uma terceira parte os componentes sem captura: Logo, Cartao, BotaoDeIcone, EditorDaAgenda, EstadoDeTela, Etapas, Filtros e MenuDoPainel. (DSYS-116, AC 2)
Proof: run integration | ✓ DSYS-116

**C71** - WHEN alguém aciona o exemplo de Janela ou de AvisoTemporario na terceira parte THEN a página SHALL abrir o componente em funcionamento. (DSYS-117, AC 3)
Proof: run integration | ✓ DSYS-117

**C72** - The página de componentes SHALL funcionar com a api e o banco desligados. (DSYS-118, AC 4)
Proof: run integration | ✓ DSYS-118

**C73** - The BotaoDeIcone SHALL ter um nome acessível com a ação e o alvo. (DSYS-119, AC 5)
Proof: run unit | ✓ DSYS-119

**C74** - WHERE a tela informa os arranjos reservados, o EditorDaAgenda SHALL mostrar as vagas e os reservados em cada célula. (DSYS-120, AC 6)
Proof: run unit | ✓ DSYS-120

**C75** - WHERE a tela não informa os arranjos reservados, o EditorDaAgenda SHALL mostrar só as vagas. (DSYS-121, AC 7)
Proof: run unit | ✓ DSYS-121

**C76** - WHERE a pessoa só pode ver a agenda, o EditorDaAgenda SHALL mostrar as vagas sem permitir edição. (DSYS-122, AC 8)
Proof: run integration | ✓ DSYS-122

**C77** - IF a capacidade digitada fica abaixo do reservado THEN o EditorDaAgenda SHALL marcar a célula com `aria-invalid="true"` e informar o conflito à tela. (DSYS-123, AC 9)
Proof: run integration | ✓ DSYS-123

**C78** - The Etapas SHALL oferecer a leitores de tela o texto da etapa atual, como "Etapa 2 de 3". (DSYS-124, AC 10)
Proof: run unit | ✓ DSYS-124

**C79** - WHEN alguém aciona um filtro THEN os Filtros SHALL marcar só esse filtro com `aria-pressed="true"` e informar a escolha à tela. (DSYS-125, AC 11)
Proof: run integration | ✓ DSYS-125

**C80** - The MenuDoPainel SHALL mostrar só os itens recebidos e marcar a página atual com `aria-current="page"`. (DSYS-126, AC 12)
Proof: run integration | ✓ DSYS-126

**C81** - WHEN uma pessoa percorre a página com o teclado THEN cada controle SHALL mostrar o foco com contorno de 3 px na cor `foco`. (DSYS-127, AC 13)
Proof: run integration | ✓ DSYS-127

**C82** - The controles SHALL ter área de toque de pelo menos 44 por 44 px, exceto os Filtros, com 40 px de altura e 8 px entre eles. (DSYS-128, AC 14)
Proof: run integration | ✓ DSYS-128

**C83** - WHILE a janela tem entre 320 px e 1280 px de largura, a página de componentes SHALL mostrar todo o conteúdo sem rolagem horizontal da página. (DSYS-129, AC 15)
Proof: run integration | ✓ DSYS-129

**C84** - The MenuDoPainel SHALL mostrar o nome da loja, o nome da pessoa e o botão "Sair". (DSYS-139, AC 16)
Proof: run integration | ✓ DSYS-139

**C85** - WHEN alguém aciona "Sair" THEN o MenuDoPainel SHALL informar o pedido à tela, que encerra a sessão em `cadastro-e-login`. (DSYS-140, AC 17)
Proof: run integration | ✓ DSYS-140

**C86** - IF alguém pede o endereço da página de componentes no ambiente publicado THEN a web SHALL responder 404. (DSYS-141, AC 18)
Proof: run integration | ✓ DSYS-141

**C87** - WHEN um pull request é aberto ou atualizado THEN o CI SHALL executar o axe (verificador automático de acessibilidade) na página de componentes e exigir zero violações dos níveis A e AA da WCAG 2.2. (DSYS-15, AC 19)
Proof: run integration | ✓ DSYS-15

**C88** - WHEN o comando único do ambiente local termina com sucesso THEN ele SHALL mostrar também o endereço da página de componentes. (DSYS-142, AC 20)
Proof: run stack | ✓ DSYS-142

**C89** - IF o texto de um componente é maior que o espaço disponível THEN o componente SHALL quebrar a linha e manter o texto inteiro visível. (DSYS-133, Edge Cases)
Proof: run integration | ✓ DSYS-133

**C90** - WHEN nenhum horário do dia escolhido tem vagas para o carrinho inteiro THEN o SeletorDeHorario SHALL ficar sem horário selecionado. (DSYS-134, Edge Cases)
Proof: run unit | ✓ DSYS-134

---

## Handoff

**Settled mid-build:** none
**Dispatched:** batch 1 (fase 1, T1 a T8) em `f2e3044`; fases 2 a 6 (T9 a T32), uma por agente, em `f95f310`; fase 7 (T33 a T38) em `60aa485`; Verifier e agente de telas, em paralelo, em `f5c7adf`
**Walked:** `/componentes` em `30c9023`, com a web compilada, `API_URL=http://localhost:1` e `COMPONENTS_PAGE=on`. As duas capturas ficam nas partes 1 e 2, ao abrir a página em uma janela de 1280 px, escala 1,5, com `reducedMotion: 'reduce'` e o relógio parado em `2027-05-07T16:13:20Z`; nenhuma ação é necessária. Os 163 testes de tela rodaram também nos motores do Firefox (159 passam; os outros 4 leem o nome da fonte com aspas) e do Safari (144 passam). No do Safari, o Tab pula botões e links por padrão e o clique não dá foco a botões, o que os testes supõem. Conferido à parte nele: a tabela rola pelas setas, e a janela prende o foco e o devolve a quem a abriu pelo teclado. Defeito encontrado: ao trocar de opção pelas setas, o motor do Safari não mostrava o contorno do foco; corrigido em `3710d2e` e conferido no mesmo motor

---

## Phase Execution Map

```
Phase 1 → Phase 2, Phase 3, Phase 4, Phase 5, Phase 6 → Phase 7
```
