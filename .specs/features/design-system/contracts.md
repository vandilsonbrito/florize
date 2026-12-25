# Design System Contracts

Complemento de `design.md`: o que cada componente recebe, avisa à tela e guarda, as funções com teste próprio e os conflitos resolvidos entre os documentos. "Conferido" quer dizer medido no Chrome 159 com axe-core 4.14.1, sobre os exemplos aprovados ou um protótipo pequeno.

`CSS` é `docs/design/design-system/componentes.css`. `base.html` e `florize.html` são `docs/design/telas/componentes-base.html` e `componentes-florize.html`, as fontes das capturas.

## Regras que valem para todos

- **Pasta**: `apps/web/src/components/<nome-em-kebab>/`, com `button.tsx`, `button.module.css` e os testes. O repositório já usa kebab-case nos arquivos (`api-fetch.ts`).
- **Dados prontos**: textos como "R$ 189,00" e "Sexta, 7 de maio" chegam formatados. O componente só formata o que ele mesmo calcula (contagem, vagas, CEP).
- **Controlado pela tela**: valor e escolha vêm por prop; a mudança sai por função. Exceções: Tabs (aba aberta) e o que está em "Estado interno".
- **Ícone é `ReactNode`** (`icon={<Scissors />}`), nunca o componente (`icon={Scissors}`): uma página de servidor não pode passar função a um componente do navegador.
- **`'use client'`** só onde há estado, efeito ou função própria ligada a evento. Onde a tabela diz "servidor", o componente também funciona dentro de um componente do navegador.
- **IDs** com `useId`, porque a página repete exemplos.
- **Estilo global** (fora dos módulos): `tokens.css` e as linhas 2 a 5 de `CSS` (caixa, corpo, fonte dos controles e foco), mais `color-scheme: only light`, uma classe de texto só para leitor de tela e o giro com a regra de menos movimento.
- **Espaços**: `CSS` escreve `8px`, `12px`, `16px` como números. Ao levar para os módulos, valor que existe na escala vira `var(--espaco-*)`; 6, 10, 14, 18, 22 e 28 px não existem na escala e ficam como número (DSYS-51 fala em "espaços da escala").

## 1. Tabela dos 28 componentes

Regra de nomes: a AD-011 (`STATE.md:86`) manda código em inglês, então os nomes são traduzidos. A coluna "Código" traz os nomes definidos neste design. `Cep` e `fulfillment` seguem o banco (`cep_start`, `fulfillment_type`).

DSYS-51, 115, 127, 128, 129 e 133 valem para todos e não se repetem na coluna. Tamanho: P até meio dia de uma pessoa, M um dia, G mais que isso, só para comparar.

| # | Documento | Código | Critérios próprios | Roda em | Depende de | Tam. |
|---|---|---|---|---|---|---|
| 1 | Abas | `Tabs` | 68, 69 | navegador | - | P |
| 2 | Alerta | `Alert` | 73, 74 | servidor | - | P |
| 3 | AvisoTemporario | `Toast` | 75, 76, 77, 136 | navegador | Button | M |
| 4 | Botao | `Button` | 60, 61 | navegador | - | M |
| 5 | BotaoDeIcone | `IconButton` | 119 | servidor | - | P |
| 6 | Campo | `Field` | 62, 63, 64 | navegador | - | M |
| 7 | CampoCep | `CepField` | 99, 100, 101 | navegador | Field | M |
| 8 | Carregamento | `Loading` | 82 | servidor | - | P |
| 9 | Cartao | `Card` | - | servidor | - | P |
| 10 | CartaoDePedido | `OrderCard` | 102 a 106 | navegador | Button, StatusBadge | P |
| 11 | CartaoDeProduto | `ProductCard` | 114 | servidor | - | P |
| 12 | EditorDaAgenda | `ScheduleEditor` | 120 a 123 | navegador | Table (região de rolagem) | G |
| 13 | EnvioDeFotos | `PhotoUpload` | 107 a 111 | navegador | IconButton | G |
| 14 | EstadoDeTela | `ScreenState` | - | servidor | - | P |
| 15 | Etapas | `CheckoutSteps` | 124 | servidor | - | P |
| 16 | Filtros | `FilterGroup` | 125 | navegador | - | P |
| 17 | IndicadorDeCapacidade | `CapacityIndicator` | 90, 91, 92 | servidor | - | P |
| 18 | Interruptor | `Switch` | 66 | navegador | - | P |
| 19 | Janela | `ConfirmDialog` | 78, 79, 80 | navegador | Button | M |
| 20 | LinhaDoTempo | `Timeline` | 112, 113 | servidor | - | M |
| 21 | Logo | `Logo` | 55 | servidor | - | P |
| 22 | Marcacao | `Checkbox` e `RadioGroup` | 65 | servidor | - | P |
| 23 | MenuDoPainel | `DashboardMenu` | 126, 139, 140 | navegador | Logo, Button | M |
| 24 | Paginacao | `Pagination` | 70, 71, 72 | navegador | IconButton | P |
| 25 | PrazoDaReserva | `PaymentDeadline` | 93 a 98 | navegador | - | M |
| 26 | SeletorDeHorario | `TimeSlotPicker` | 84 a 89, 134, 137, 138 | navegador | - | G |
| 27 | Situacao | `StatusBadge` | 67 | servidor | - | P |
| 28 | Tabela | `Table` | 81 | servidor | - | M |

`Card` e `ScreenState` não têm critério próprio: entram por DSYS-115 e DSYS-116.

**Bibliotecas.** Nenhum caso justifica uma biblioteca de componentes. Entra só `lucide-react` (ícones, já decidido; licença ISC, sem custo). Conferido na versão 1.96.0: os 28 exemplos e as duas folhas usam desenhos idênticos aos da biblioteca. Os casos difíceis e a solução nativa: janela (`<dialog>`), abas (cerca de 20 linhas), arrastar arquivos (eventos do navegador) e máscara do CEP (uma função pura).

## 2. Interfaces

Tipos comuns:

```ts
import type { ComponentProps, ComponentPropsWithoutRef, ReactNode } from 'react';

type OrderStatus =
  | 'pending_payment' | 'confirmed' | 'in_preparation' | 'ready'
  | 'out_for_delivery' | 'completed' | 'expired' | 'cancelled';
type RefundStatus = 'refund_pending' | 'refunded' | 'refund_failed';
type FulfillmentType = 'delivery' | 'pickup';
```

### Button

```ts
interface ButtonBaseProps {
  children: ReactNode;
  variant?: 'primary' | 'secondary' | 'outline' | 'quiet' | 'danger' | 'danger-outline';
  size?: 'default' | 'large'; // 44 px ou 54 px
  fullWidth?: boolean;
  icon?: ReactNode; // 18 px
}
type ButtonProps = ButtonBaseProps & (
  | { href: string }
  | ({ href?: undefined; saving?: boolean; savingText?: string } & Pick<
      ComponentProps<'button'>,
      'type' | 'disabled' | 'onClick' | 'ref' | 'aria-describedby'
    >)
);
```

- `href` desenha um link: as telas usam link com cara de botão (`painel-04a`, "Novo produto"; `vitrine-05`, "Pagar com Pix").
- Salvando usa `aria-busy="true"` e `aria-disabled="true"`, não `disabled`, para o foco não se perder. O clique é cancelado, o que também impede o envio do formulário com Enter. `disabled` continua nativo.
- **Largura**: conferido, "Salvar" tem 78 px e "Salvando" com ícone tem 126 px. Travar a largura inicial cortaria o texto. Solução: quando `saving` é informada (mesmo `false`), os dois conteúdos ocupam a mesma célula de um grid e o inativo fica com `visibility: hidden`. A largura é sempre a do maior e nunca muda. Botão sem `saving` não é afetado.
- Estado interno: nenhum.

### IconButton

```ts
interface IconButtonProps extends Pick<
  ComponentProps<'button'>, 'onClick' | 'aria-disabled' | 'ref'
> {
  label: string; // obrigatório: ação e alvo, "Remover Cravos rosa"
  icon: ReactNode; // 22 px
  bordered?: boolean;
  href?: string; // "Voltar", nas telas da vitrine
}
```

### Field

```ts
interface FieldBaseProps { label: string; optional?: boolean; help?: string; error?: string; size?: 'default' | 'large' }
type FieldProps = FieldBaseProps & (
  | ({ as?: 'input' } & Omit<ComponentPropsWithoutRef<'input'>, 'size' | 'id'>)
  | ({ as: 'select' } & Omit<ComponentPropsWithoutRef<'select'>, 'size' | 'id'>)
  | ({ as: 'textarea' } & Omit<ComponentPropsWithoutRef<'textarea'>, 'id'>)
);
```

- A tela valida em `onBlur` ou no envio e passa `error`. O componente não valida.
- Estado interno: se a pessoa está digitando e qual erro estava visível quando começou. Enquanto digita, mostra o erro antigo (nem aparece um novo, nem some o atual). Ao sair, mostra `error`. Enter em campo de uma linha também encerra a digitação, senão o erro do envio ficaria escondido.
- `aria-describedby` junta os ids da ajuda e do erro. `size="large"` são os 52 px do CEP na vitrine (`Campo.md:3`).

### CepField

```ts
interface CepFieldProps {
  label: string;
  value: string; // só números, até 8
  onChange(digits: string): void;
  onComplete(cep: string): void; // uma vez, quando chega a 8 números
  result?: { tone: 'success' | 'error'; message: string };
  size?: 'default' | 'large';
}
```

- A tela apaga `result` em `onChange` e descarta resposta de um CEP que já mudou.
- `onComplete` é chamada no evento de digitação, nunca em efeito: no modo estrito do React, o efeito roda duas vezes em desenvolvimento.
- A região `aria-live="polite"` fica sempre na página, vazia no início. `inputmode="numeric"` e `autocomplete="postal-code"` são fixos. Estado interno: posição do cursor, corrigida depois da máscara.

### Checkbox e RadioGroup

```ts
interface CheckboxProps extends Omit<ComponentPropsWithoutRef<'input'>, 'type'> { label: string }
interface RadioGroupProps<Value extends string> {
  legend: string; // <fieldset> com <legend>, visível ou só para leitor de tela
  legendHidden?: boolean;
  name: string;
  options: { value: Value; label: string }[];
  value: Value;
  onChange(value: Value): void;
}
```

O `<label>` envolve o controle nativo e tem 44 px de altura. Sem estado interno.

### Switch

```ts
interface SwitchProps {
  label: string; // "Zínias do campo à venda": não muda com o estado
  checked: boolean;
  onChange(checked: boolean): void;
  disabled?: boolean;
}
```

"Ligado" e "Desligado" são do componente. Controlado: se o servidor recusar (PROD-77), a tela mantém `checked={false}`.

### StatusBadge

```ts
interface StatusBadgeProps { status: OrderStatus | RefundStatus }
```

Texto e ícone vêm de uma tabela única, tipada com `Record<OrderStatus | RefundStatus, …>`: faltar um código vira erro de compilação.

### Tabs

```ts
interface TabsProps {
  label: string;
  tabs: { id: string; label: string; content: ReactNode }[]; // a primeira começa aberta
}
```

Estado interno: aba aberta. As setas dão a volta e já ativam, como em `Abas.html:6` e no padrão da W3C. Só o painel aberto é desenhado; ele tem `role="tabpanel"`, `tabindex="0"` e `aria-labelledby`. `aria-controls` só na aba ativa (conferido: passa no axe).

### Pagination

```ts
interface PaginationProps { page: number; pageCount: number; onPageChange(page: number): void }
```

Setas com `aria-disabled` nas pontas, sem `disabled`: a captura mostra a seta com a aparência normal na página 1, e o foco não se perde. Os números quebram a linha em telas estreitas. Reticências não são pedidas.

### Alert

```ts
interface AlertProps {
  tone: 'success' | 'attention' | 'info' | 'error';
  title: string;
  children?: ReactNode;
  actions?: ReactNode;
}
```

`error` vira `role="alert"`; os outros, `role="status"`. O papel não é prop.

### Toast

```ts
interface ToastProps {
  toast: { id: string; message: string; action?: { label: string; onAction(): void } } | null;
  onDismiss(): void;
}
```

- Fica sempre montado: a região `role="status"` precisa existir antes do texto para o leitor de tela anunciar.
- Estado interno: tempo restante e se está parado. A pausa guarda o que falta, não reinicia. Novo `id` reinicia. Depois da ação, chama `onAction` e `onDismiss`.
- Exporta também `ToastContent`, só o visual: na captura o exemplo é fixo e não pode sumir em 8 s.

### ConfirmDialog

```ts
interface ConfirmDialogProps {
  open: boolean;
  title: string; // "Cancelar o pedido 1042?"
  children: ReactNode; // consequências
  confirmLabel: string;
  cancelLabel: string; // "Manter pedido"
  confirmVariant?: 'primary' | 'danger';
  saving?: boolean;
  onConfirm(): void;
  onCancel(): void; // Esc ou botão que mantém
}
```

- `<dialog role="alertdialog">` (papel permitido em `<dialog>`, segundo a MDN), com `aria-labelledby` e `aria-describedby`. Efeito liga `open` a `showModal()` e `close()`.
- **Foco inicial**: por padrão o navegador foca o primeiro controle, que é o botão perigoso (conferido). É preciso focar o botão que mantém logo após `showModal()`.
- **Tab**: conferido, só com o nativo o foco sai do último botão para o `BODY` (barra do navegador) antes de voltar. DSYS-79 e `Janela.md:3` pedem que fique preso, então entram umas 8 linhas que levam do último ao primeiro e o inverso.
- **Volta do foco**: conferido, `close()` devolve ao botão de origem, mas retirar o componente da página com a janela aberta perde o foco. A tela deve manter o componente montado e mudar `open`; o efeito também fecha ao desmontar.
- Exporta `ConfirmDialogContent`, para o exemplo parado sobre fundo cinza da captura.

### Table

```ts
interface TableProps<Row> {
  label: string;
  columns: { id: string; header: string; align?: 'start' | 'end'; width?: string; render(row: Row): ReactNode }[];
  rows: Row[];
  getRowKey(row: Row): string;
  minWidth?: number; // a captura usa 380
}
interface ScrollRegionProps { label: string; children: ReactNode }
```

A primeira coluna vira `<th scope="row">`. A rolagem é a `ScrollRegion` (`role="region"`, `tabindex="0"`, nome), usada também pela agenda. Como `render` é uma função, uma página de servidor pode usar `Table` só porque ela não tem `'use client'`: não acrescentar.

### Loading

```ts
interface LoadingProps { label: string; children?: ReactNode } // "Carregando pedidos"
interface SkeletonProps { width?: string; height?: string; aspectRatio?: string }
```

`Skeleton` monta o formato do conteúdo (`Carregamento.md:3`; `estado-vitrine-carregando` usa blocos de foto).

### Card e ScreenState

```ts
interface CardProps { title: string; headingLevel?: 2 | 3; children: ReactNode; actions?: ReactNode }
interface ScreenStateProps {
  icon: ReactNode; // 42 px
  title: string;
  headingLevel?: 1 | 2 | 3; // 1 nas telas; na página de componentes, 3
  children: ReactNode;
  action?: ReactNode;
}
```

### Logo

```ts
interface LogoProps { variant: 'principal' | 'negativo' | 'simbolo' | 'icone'; height: number; alt?: string } // alt padrão: "Florize"
```

Os valores seguem o texto literal do DSYS-55 e os nomes dos arquivos SVG.

### FilterGroup

```ts
interface FilterGroupProps<Id extends string> {
  label: string;
  filters: { id: Id; label: string; count: number }[];
  selected: Id;
  onSelect(id: Id): void;
}
```

### CheckoutSteps

```ts
interface CheckoutStepsProps { current: 1 | 2 | 3 } // sempre "de 3", Etapas.md:3
```

### CapacityIndicator

```ts
interface CapacityIndicatorProps { occupied: number; total: number }
```

### PaymentDeadline

```ts
interface PaymentDeadlineProps {
  endsAt: string; // ISO, do servidor
  serverNow: string; // hora do servidor quando a página foi montada
  title: string; // "Pague até 13h27"
  children?: ReactNode; // "sex., 7 de maio, 10h às 12h"
  onExpire(): void; // uma vez
}
```

- Estado interno: diferença entre os relógios, calculada uma vez ao iniciar, e o tempo restante. O primeiro desenho usa `endsAt - serverNow`, igual no servidor e no navegador.
- `role="timer"` não anuncia (`aria-live` implícito `off`, segundo a MDN). Os avisos vão para uma segunda região, oculta e sempre montada.
- Limites a registrar no design: o tempo entre o servidor responder e a página iniciar entra como folga a mais, de poucos segundos; e uma página recuperada do cache do navegador traz um `serverNow` velho, então a tela precisa buscar de novo. O servidor continua sendo quem expira.
- Limite aceito pelo usuário em 2026-12-24 ("sim, aceito esse limite do contador"): se o relógio do aparelho for mudado com a página aberta, o prazo mostra um tempo errado até a página ser recarregada. Um contador que ignora o relógio pode parar com a tela do celular bloqueada, e quem decide se a reserva venceu é o servidor.

### TimeSlotPicker

```ts
interface PickerSlot { id: string; label: string; vacancies: number; isPastLeadTime: boolean } // "10h às 12h"
interface PickerDay {
  date: string; // "2027-05-07"
  weekday: string; // "sex."
  dayOfMonth: number;
  month: string; // "maio"
  heading: string; // "Sexta, 7 de maio"
  isClosed: boolean; // fechado ou com todos os horários bloqueados
  slots: PickerSlot[];
}
interface TimeSlotPickerProps {
  days: PickerDay[];
  quantity: number; // arranjos no carrinho
  selectedDate: string;
  selectedSlotId: string | null;
  onSelect(selection: { date: string; slotId: string | null }): void;
  onRequestOtherDate(): void;
}
```

- Trocar o dia chama `onSelect` com o primeiro horário possível. Sem estado interno.
- Se o horário escolhido deixa de servir depois de uma atualização, ele aparece indisponível e nada fica selecionado; a tela decide o próximo (`estado-vitrine-horario-esgotado`).
- Duas partes exportadas, `DayGrid` e `SlotList`: `vitrine-04` põe uma frase entre elas e `estado-vitrine-horario-esgotado` inverte a ordem.
- Cada parte é um `role="group"` com nome. `HORA-09` já tira da lista o horário bloqueado, então não há estado "bloqueado".

### OrderCard

```ts
interface OrderCardProps {
  quantity: number;
  title: string; // "Buquê de astromélias"
  details: string; // "Pedido 1036, 8h às 10h, com cartão"
  status: OrderStatus;
  fulfillment: FulfillmentType;
  saving?: boolean; // Botao.md:11
  onAdvance(next: OrderStatus): void;
}
```

### PhotoUpload

```ts
interface PhotoUploadProps {
  photos: { id: string; src: string; alt: string; isMain?: boolean }[];
  uploads: { id: string; fileName: string; percent: number }[];
  onFilesAccepted(files: File[]): void;
  onRemove(photoId: string): void;
}
```

- Estado interno: recusas da última escolha (mostradas em `role="alert"`) e o realce ao arrastar.
- Botão visível mais `<input type="file" multiple accept="image/jpeg,image/png" hidden>`. `accept` não barra o que é arrastado, então a validação roda nos dois caminhos. O valor do campo é limpo depois de cada escolha, para aceitar o mesmo arquivo de novo.
- O limite de 6 fotos é de `produtos` (PROD-23), não daqui.

### Timeline

```ts
interface TimelineStep {
  id: string;
  label: string;
  detail?: string; // "hoje, 9h50"
  icon: ReactNode; // 18 px
  state: 'done' | 'current' | 'upcoming';
}
interface TimelineProps { steps: TimelineStep[] }
```

Recebe as etapas prontas porque `estado-vitrine-pago-com-atraso` usa etapas próprias ("Reserva terminou", "Pix recebido"). As do pedido saem de `buildOrderTimeline` (seção 3), que garante DSYS-113.

### ProductCard

```ts
interface ProductCardProps { href: string; name: string; price: string; photo: { src: string } }
```

### DashboardMenu

```ts
interface DashboardMenuProps {
  storeName: string;
  personName: string;
  roleLabel?: string; // "dona ou dono": AUTH-51
  items: { href: string; label: string; icon: ReactNode; isCurrent: boolean }[];
  onSignOut(): void;
  isSigningOut?: boolean; // "Saindo", sem aceitar outro clique
}
```

### ScheduleEditor

```ts
interface ScheduleCell { capacity: string; reserved?: number; isInvalid?: boolean } // texto, porque o campo pode ficar vazio
interface CapacityConflict { rowId: string; columnId: string; capacity: number; reserved: number }
interface ScheduleEditorProps {
  label: string;
  columns: { id: string; label: string; accessibleLabel: string }[]; // "sex.", "sexta"
  rows: { id: string; label: string; cells: Record<string, ScheduleCell | null> }[]; // null = "Fechado"
  readOnly?: boolean;
  onCapacityChange?(rowId: string, columnId: string, capacity: string): void;
  onConflictsChange?(conflicts: CapacityConflict[]): void;
}
```

- Serve às duas abas da AD-005: "Semana padrão" sem `reserved`; "Por data" com `reserved` e uma coluna.
- Estado interno: célula em edição. O conflito é marcado ao sair dela (ver R13). O alerta com "Bloquear horário" é da tela.
- `isInvalid` cobre o número fora de 1 a 99 (AGEN-13), calculado pela tela.

## 3. Funções puras, com teste próprio

Ficam ao lado do componente, em arquivo próprio, sem React.

| Função | Casos de borda |
|---|---|
| `getClockOffset(serverNow: string, clientNow: number): number` | aparelho 1 h adiantado, 1 h atrasado, igual |
| `getRemainingMs(endsAt: string, clientNow: number, offset: number): number` | nunca negativo; já vencido ao abrir; mesmo resultado com relógio errado |
| `formatCountdown(ms: number): string` | 820.000 → "13:40"; 1 ms → "00:01" (arredonda para cima); 0 → "00:00"; 15 min → "15:00" |
| `getDeadlineAnnouncement(previousMs: number, currentMs: number): string \| null` | cruza 5 min; cruza 1 min; cruza os dois de uma vez (aba parada): só o de 1 min; abre com 4 min: nada; exatamente 5:00; chega a 0: nada |
| `getSlotState(slot: PickerSlot, quantity: number): { available: boolean; note: string }` | "Prazo encerrado" vence as vagas; 0 → "Esgotado"; 1 de 2 → "Só 1 vaga, você precisa de 2"; 2 de 3 → "Só 2 vagas, você precisa de 3"; igual à quantidade → disponível; "1 vaga" no singular |
| `findFirstAvailableSlot(slots: PickerSlot[], quantity: number): string \| null` | primeiro sem vaga e segundo com; nenhum → `null`; lista vazia → `null` |
| `getDayState(day: PickerDay, quantity: number): { available: boolean; note: 'Com vaga' \| 'Esgotado' \| 'Fechado' }` | fechado vence tudo; sem vaga para o carrinho → "Esgotado"; todos com prazo encerrado → "Esgotado" (AD-024, item 20) |
| `formatCep(digits: string): string` | "" → ""; "80420" → "80420", sem hífen; "804200" → "80420-0"; 8 números → "80420-000" |
| `applyCepInput(previous: string, raw: string, caret: number): { digits: string; caret: number; isNewComplete: boolean }` | letras e espaços; colar "80420-000"; nono número ignorado, sem nova consulta; apagar o hífen apaga o número anterior; editar no meio; 8 → 7 → 8 consulta de novo; trocar um número com 8 já preenchidos |
| `validatePhotos(files: File[]): { accepted: File[]; rejected: { fileName: string; message: string }[] }` | exatamente 10 MB aceito; 1 byte a mais recusado; HEIC com tipo vazio; mistura de bons e ruins; tipo errado e grande: só o motivo do tipo; lista vazia |
| `getNextOrderStep(status: OrderStatus, fulfillment: FulfillmentType): { next: OrderStatus; label: string } \| null` | os 8 status com as 2 formas (16 casos); retirada em `out_for_delivery` → `null` |
| `buildOrderTimeline(input: { status: 'confirmed' \| 'in_preparation' \| 'ready' \| 'out_for_delivery' \| 'completed'; fulfillment: FulfillmentType; details: Partial<Record<OrderStatus, string>> })` | entrega com 5 etapas, retirada com 4; só uma atual; `completed` deixa a última como atual; sem data nas futuras. Devolve o nome da etapa; o componente liga o ícone |
| `describeCapacity(occupied: number, total: number): { text: string; showPetals: boolean }` | 0, parcial, total; 12 com pétalas e 13 sem; 1 de 1 |
| `findCapacityConflicts(rows): CapacityConflict[]` | igual ao reservado não conflita; vazio não conflita (é inválido, não menor); sem `reserved` nunca conflita; célula fechada |
| `getVisibleError(input: { isEditing: boolean; errorWhenEditingStarted?: string; error?: string }): string \| undefined` | erro novo durante a digitação; erro corrigido durante; ao sair; erro do servidor sem foco |
| `getNeighborIndex(index: number, count: number, key: string): number \| null` | dá a volta nas pontas; outras teclas → `null`; uma aba só |
| `getTargetPage(target: number, pageCount: number): number` | 0 → 1; última + 1 → última; uma página |
| `getToastRemaining(remaining: number, resumedAt: number, now: number): number` | parar e voltar duas vezes; parar aos 7,9 s; nunca negativo |

"10 MB": proponho `10 * 1024 * 1024` bytes. `produtos/spec.md:231` deixa o número para o design e exige o mesmo valor na tela e no servidor.

## 5. Conflitos e lacunas

### 5.1 O que o axe diz do visual aprovado (conferido)

Rodei o axe (níveis A e AA, 2.0 a 2.2) nos 28 `.html` e nas duas folhas, em 1280 e 320 px.

| Onde | Resultado | Correção |
|---|---|---|
| `SeletorDeHorario.html:6` e `florize.html:17` | **7 violações** `label-content-name-mismatch` (2.5.3, nível A): o `aria-label` "sex. 7 de maio, Com vaga" não contém o texto visível "sex. 7 Com vaga". Quem usa comando de voz não consegue acionar o botão pelo que lê | Tirar o `aria-label` e pôr " de maio, " em texto só para leitor de tela dentro do botão. Conferido: passa. Visual idêntico |
| `EditorDaAgenda.html:6`, `CSS:83` | Passa com campos, mas a versão só leitura (DSYS-122) em 320 px dá **1 violação** `scrollable-region-focusable` (2.1.1, A): não há como rolar pelo teclado | Usar a mesma região de `Tabela.html:6`. Conferido: passa |
| `Interruptor.html:6` | "Precisa de revisão" (não reprova): nome "Zínias… à venda", texto visível "Ligado" | Manter. "Ligado" é o estado, já dito por `aria-checked`, e a W3C diz que o nome do interruptor não pode mudar com o estado. Registrar a justificativa no teste |
| Os demais 25 | Zero violações | - |

Contrastes calculados: todos os pares de texto passam de 4,5:1. O menor é branco sobre `rosa-antigo`, 5,10:1. `rosa-antigo` sobre `rosa-claro` dá 4,35:1 e não é usado (o menu usa `rosa-escuro`, 6,06:1). Foco sobre `tinta`, no aviso temporário: 3,16:1, passa.

O axe não vê, mas precisa de cuidado:

- O texto de exemplo do campo usa a cor padrão do Chrome (4,61:1). Em outro navegador pode ficar abaixo. Definir `::placeholder` com `texto-suave` e opacidade 1.
- As pétalas têm `role="img"` com o mesmo texto que está ao lado (`IndicadorDeCapacidade.html:6`): o leitor de tela lê duas vezes. O texto é obrigatório, então as pétalas ficam `aria-hidden`.
- `alt` igual ao nome do produto (`florize.html:47`) também repete. Vale `alt=""` de `CartaoDeProduto.html:6`.
- Três botões "Remover foto" iguais (`painel-04b`). DSYS-119 pede ação e alvo: "Remover foto 1", "Remover foto 2". Começa com o texto do DSYS-111.
- `role="alert"` dentro de `aria-live="polite"` (`painel-05-agenda`, `estado-painel-capacidade-menor`) pode anunciar duas vezes. Usar só o alerta.
- `target-size` (WCAG 2.2) vem desligada no axe. Só roda se a tag `wcag22aa` for pedida (conferido).

### 5.2 Resolvidos pelas regras existentes

Regra usada: critério da spec, depois captura (a spec diz "binding"), depois `.md`, depois `.html` e `CSS`.

| # | Conflito | Arquivo e linha | Recomendação |
|---|---|---|---|
| R1 | A spec aponta as capturas para `features/fundacao/captures/`, que não existe | `spec.md:69`, `spec.md:107`; o certo está em `spec.md:317-318` | Corrigir o caminho para `features/design-system/captures/`. Só texto |
| R2 | Abas dos exemplos não têm o conteúdo de cada aba | `Abas.html:6`, `base.html:31`; `spec.md:78` | Criar `tabpanel`, como na seção 2 |
| R3 | Erro com `role="status"` na folha | `base.html:36` contra `Alerta.md:3` e `spec.md:83` | `role="alert"` |
| R4 | Janela parada na captura, `<dialog>` na regra; `role="dialog"`, `alertdialog` e título de 19 ou 20 px | `base.html:40`, `Janela.html:6`, `Janela.md:3` | Parte 1 mostra `ConfirmDialogContent` parado, com 19 px; parte 3 abre a janela real, com `alertdialog` |
| R5 | O aviso some em 8 s, mas a captura o mostra fixo | `base.html:38`, `spec.md:85` | Parte 1 usa `ToastContent`; o vivo fica na parte 3 |
| R6 | Relógio anda, a captura mostra 13:40; e falta um prazo curto para testar o zero | `florize.html:26`, `spec.md:142` | Parte 2 começa em 13:40 e a imagem é tirada com o relógio parado; um segundo exemplo, curto, na parte 3 |
| R7 | Captura com 4 etapas, sem "Entregue"; a regra tem 5 | `florize.html:41-44`, `LinhaDoTempo.html:6`, `acompanhamento/spec.md:54` | `Timeline` recebe as etapas. A parte 2 passa as 4 da captura; a parte 3 mostra entrega completa e retirada |
| R8 | "Principal" sobre a foto não está na captura | `florize.html:39` contra `EnvioDeFotos.html:6`, `EnvioDeFotos.md:3`, PROD-16 | `isMain` vem da tela. Parte 2 sem a marca; parte 3 com ela |
| R9 | CEP: 52 px, letra de 17 px e canto de 6 px na captura; 48, 16 e 4 px no CSS. O segundo CEP da captura é o campo comum | `florize.html:29` e `:34`, `CSS:31`, `Campo.md:3` | `size="large"` com as medidas da captura, usando `raio-cartao` |
| R10 | Linha do tempo: 15 px e altura livre (65 e 54 px) na captura; 16 px e mínimo de 62 px no CSS (conferido) | `florize.html:41-44`, `CSS:131-132` | Seguir a captura |
| R11 | Etiqueta com traço 2,4 e envio com 1,8 na captura; regra diz 2 | `base.html:29`, `florize.html:39`, `README.md:44` | Seguir a captura nesses dois; 2 no resto. Tamanhos 16, 24 e 26 também existem, fora da lista do README |
| R12 | Tabela: borda na última linha, colunas 40/36/24% e largura mínima de 380 px na captura; o CSS tira a borda e não tem mínimo. Sem o mínimo, a tabela do exemplo cabe em 320 px e não rola (conferido) | `base.html:43-45`, `CSS:84-88` | Seguir a captura; `width` e `minWidth` |
| R13 | A agenda marca conflito a cada tecla: ao digitar "10", o "1" já acusa erro | `painel-05-agenda`, função `renderVals`; `Campo.md:8` | Marcar ao sair da célula, como nos outros campos |
| R14 | Capacidade, remoção de foto, `CSS` do pedido e giro: medidas pequenas divergem | foto de 120 px (`florize.html:39`) contra 140 (`EnvioDeFotos.html:6`); giro rosa (`base.html:48`) contra cor do texto (`Carregamento.html:6`); título do dia com 17 px (`florize.html:18`) contra 20 (`SeletorDeHorario.html:6`) | Seguir a captura |
| R15 | O exemplo do seletor não tem "Outra data" e marca quinta como esgotada; a captura mostra os dois ao contrário | `SeletorDeHorario.html:6`, `florize.html:18` e `:54` | Usar os dados da captura |
| R16 | DSYS-134 parece contradizer DSYS-137: um dia sem horário possível nem pode ser escolhido | `spec.md:139`, `spec.md:182` | Os dois valem: o caso 134 ocorre na abertura ou quando a última vaga some com o dia já escolhido |
| R17 | "O componente SHALL quebrar a linha" contra `white-space:nowrap` e altura fixa | `spec.md:181`; `CSS:48`, `:106`, `:147` | `min-height` no lugar de `height` na etiqueta; tirar `nowrap` da etiqueta, do horário e do menu; `overflow-wrap: anywhere` nos textos livres. Conferido: um e-mail longo no Alerta alarga a página para 695 px em janela de 320. `nowrap` fica só em preços e números |
| R18 | O menu "vira duas colunas no topo" no celular, mas o CSS só tem uma coluna de 200 px | `MenuDoPainel.md:3`, `CSS:146` | As telas já resolvem sem ponto de quebra: itens com base de 150 px que quebram, e painel lateral de 216 px que sobe quando falta espaço (`painel-05-agenda.html:15`). Levar isso |
| R19 | O exemplo do menu não tem marca, loja, pessoa nem "Sair"; DSYS-139 não cita o papel, AUTH-51 cita | `MenuDoPainel.html:6`, `spec.md:169`, `cadastro-e-login/spec.md:187` | Seguir a composição das telas mais "Sair"; `roleLabel` opcional |
| R20 | Os títulos das capturas não são os nomes dos componentes ("Etiqueta", "Aviso de prazo para pagar", dois em "Caixa de marcação e interruptor") | `base.html:24`, `:28`, `florize.html:25`; `spec.md:154` | Manter os títulos nas partes 1 e 2 e pôr, na parte 3, um índice com os 28 nomes (documento e código) e link para cada exemplo |
| R21 | A parte 1 não mostra o Alerta de informação nem o Botão `contorno` | `base.html:36` contra `Alerta.html:6`; `Botao.md:7` | Exemplos extras na parte 3 |
| R22 | A folha tem 1280 px fixos e duas colunas | `base.html:14-15`, `spec.md:168` | Mesma grade em 1280 px, uma coluna quando estreita |
| R23 | Página existe no contêiner local, que usa a mesma imagem de produção, mas deve dar 404 publicada | `spec.md:171`, `spec.md:173`, `compose.yaml`, `apps/web/Dockerfile` | Variável de ambiente lida a cada requisição, ligada só no `compose.yaml`, no `pnpm dev` e no CI. Ausente = 404. Endereço proposto: `/componentes` |
| R24 | O `Dockerfile` da web não copia a pasta `public/` | `apps/web/Dockerfile`, estágio `runtime` | Importar logo, fonte e fotos pelo código (vão para `.next/static`, já copiada). Ícone em `app/icon.svg`. Nada em `public/` |
| R25 | A imagem da web é montada só com `apps/web`; os originais estão em `docs/` | `apps/web/Dockerfile`, linha `COPY apps/web apps/web` | Copiar tokens, fonte e logos para `apps/web/src` e testar que são iguais aos originais |
| R26 | `next/font` trocaria o nome da fonte e quebraria `font-sans` | `tokens.css:2`, `:67`; `spec.md:47` | Manter o `@font-face` do arquivo, importado no layout |
| R27 | Fotos da captura têm enquadramento próprio (46% e 60%) | `florize.html:47` | Ajuste só no CSS da página de exemplos. Produto real: centro |
| R28 | Documento diz que cada loja troca a cor | `tokens.json:57`, `:62` contra AD-002 e `README.md:16` | Vale a AD-002. Corrigir o texto do JSON em outra hora |
| R29 | `CartaoDePedido` não aparece em nenhuma tela desenhada: `painel-02` usa tabela | `painel-02-pedidos-do-dia.html`, `spec.md:126-130` | Construir como a spec pede. `getNextOrderStep` serve às duas formas |
| R30 | A grade precisará de editar e remover horário | AD-020, `agenda-e-capacidade/spec.md:67`, `:78` | Fora daqui: nenhum critério DSYS pede. Entra em `agenda-e-capacidade` |
