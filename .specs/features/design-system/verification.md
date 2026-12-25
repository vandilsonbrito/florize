# Design System verification

**Verdict**: FAIL
**Proofs**: `proofs.md` at 4c1712e
**Verifier**: independent sub-agent (author != verifier)

O Verifier trouxe 11 achados, e o F12 veio do walk. Todos estão fechados, e as 93 provas passam em `4c1712e`. Dos 11, sete são só do código (o comportamento sai do critério), três são só da prova (o código está certo hoje, mas nada avisaria se deixasse de estar) e um é dos dois. Quatro são médios e sete são baixos.

## Checks

"yes" quer dizer que o teste falharia se a afirmação fosse falsa. "no" sempre aponta para um achado (F1 a F11).

| Check | Test | Holds |
| --- | --- | --- |
| C1 | `design-files.unit.test.ts` `DSYS-50 has the same names and values as the tokens of the design` | yes |
| C2 | `component-styles.unit.test.ts`, os `DSYS-51`: um por arquivo `.css`, um por componente `.tsx`, recusas e aceites | yes |
| C3 | `pages.int.test.ts` `DSYS-52 uses rosa-antigo as the highlight colour`, em 3 páginas | yes |
| C4 | `pages.int.test.ts` `DSYS-53 serves DM Sans by itself, without another address`, em 3 páginas | yes |
| C5 | `pages.int.test.ts` `DSYS-54 shows the text with the next font of font-sans when DM Sans does not load` | yes |
| C6 | `logo.unit.test.tsx` `DSYS-55 shows the unchanged drawing of the version`, nas 4 versões | yes |
| C7 | `pages.int.test.ts` `DSYS-56 shows florize-icone in the browser tab`, em 3 páginas | yes |
| C8 | `pages.int.test.ts` `DSYS-57 keeps the light theme when the system asks for dark`, em 3 páginas | yes |
| C9 | `pages.int.test.ts` `DSYS-58 declares Brazilian Portuguese as its language`, em 3 páginas | yes |
| C10 | `components-sheets.int.test.ts` `DSYS-59 shows the base components in the places of the capture`; a imagem é julgada em `screens.md` | yes - o teste segura a altura e a posição dos títulos, não a aparência |
| C11 | `button.int.test.ts` `DSYS-60 keeps the width, shows "Salvando" and is busy while it saves` | yes |
| C12 | `button.int.test.ts`, os dois `DSYS-61` (salvando, com mouse e teclado; indisponível) | yes |
| C13 | `field.int.test.ts`, os três `DSYS-62` (ao sair; com Enter; valor que entra sem o foco) | yes |
| C14 | `field.int.test.ts` `DSYS-63 does not show a new error while the person types` | yes |
| C15 | `field.int.test.ts` `DSYS-64 removes the error when the person corrects the value and leaves` | yes |
| C16 | `checkbox.int.test.ts` `DSYS-65 toggles when someone clicks the text` | yes |
| C17 | `switch.int.test.ts` `DSYS-66 changes the text and aria-checked, with the mouse and the keyboard` | yes |
| C18 | `status-badge.unit.test.tsx`, os `DSYS-67`: as 11 linhas são lidas de `Situacao.md` | yes |
| C19 | `tabs.int.test.ts` `DSYS-68 marks the tab and shows its content when someone clicks it` | yes |
| C20 | `tabs.int.test.ts` `DSYS-69 goes to the next tab with the arrows, around the ends too` | yes |
| C21 | `pagination.int.test.ts` `DSYS-70 marks the chosen page and tells the screen` | yes |
| C22 | `pagination.int.test.ts` `DSYS-71 stays in the first page` | yes |
| C23 | `pagination.int.test.ts` `DSYS-72 stays in the last page` | yes |
| C24 | `alert.unit.test.tsx` `DSYS-73 interrupts the person with an error` | yes |
| C25 | `alert.unit.test.tsx` `DSYS-74 does not interrupt the person with the tone`, nos 3 tons | yes |
| C26 | `toast.int.test.ts` `DSYS-75 goes away after 8 seconds`: ainda está lá aos 7.999 ms | yes |
| C27 | `toast.int.test.ts`, os seis `DSYS-76` (mouse, foco, os dois, troca do aviso sob o mouse, e a contagem que volta depois da ação, com mouse e teclado) | yes |
| C28 | `toast.int.test.ts` `DSYS-77 tells the page about the action and goes away` | yes |
| C29 | `confirm-dialog.int.test.ts` `DSYS-78 starts with the focus in the button that keeps everything` | yes |
| C30 | `confirm-dialog.int.test.ts`, os dois `DSYS-79` (nos dois sentidos; depois de clicar no texto) | yes |
| C31 | `confirm-dialog.int.test.ts` `DSYS-80 closes without the action, and gives the focus back`, com Esc e com o botão | yes |
| C32 | `table.int.test.ts` `DSYS-81 scrolls inside its own space, and the page does not` | yes |
| C33 | `loading.int.test.ts` `DSYS-82 stays still when the person asks for less movement` | yes |
| C34 | `toast.int.test.ts` `DSYS-136 only confirms the new status of an order, without "Desfazer"` | yes |
| C35 | `components-sheets.int.test.ts` `DSYS-83 shows the components of Florize in the places of the capture`; a imagem é julgada em `screens.md` | yes - o teste segura a altura e a posição dos títulos, não a aparência |
| C36 | `time-slot-picker.int.test.ts` `DSYS-84 shows the slots of the chosen day and selects the first that serves the cart` | yes |
| C37 | `time-slot-picker.int.test.ts` `DSYS-85 marks the chosen slot with a check and "selecionado", and tells the screen` | yes |
| C38 | `availability.unit.test.ts` `DSYS-86` (1 de 2 e 2 de 3) e `time-slot-picker.unit.test.tsx` `DSYS-86 makes a slot unavailable` | yes |
| C39 | `availability.unit.test.ts` e `time-slot-picker.unit.test.tsx`, os `DSYS-87` | yes |
| C40 | `availability.unit.test.ts` `DSYS-88 says that a day is closed, whatever its slots`; `time-slot-picker.unit.test.tsx` `DSYS-88 makes a day unavailable` e `DSYS-88 makes the slots of a day that closed unavailable, with nothing selected` | yes |
| C41 | `time-slot-picker.int.test.ts` `DSYS-89 tells the screen that the person wants another date` | yes |
| C42 | `capacity-indicator.unit.test.tsx` `DSYS-90 shows a petal for each vacancy, full when taken` (0, 7 e 12) | yes |
| C43 | `capacity-indicator.unit.test.tsx` `DSYS-91 shows only the text above 12 vacancies` (13) | yes |
| C44 | `describe-capacity.unit.test.ts` `DSYS-92 describes`, em 5 casos | yes |
| C45 | `payment-deadline.int.test.ts` `DSYS-93 shows the minutes and seconds between the hour of the server and the end` | yes |
| C46 | `payment-deadline.int.test.ts` `DSYS-94 shows the same time in a device that is`, em 3 relógios | yes - para um relógio errado desde o início. Mudar o relógio com a página aberta é limite aceito pelo usuário em 2026-12-24 ("sim, aceito esse limite do contador"), registrado em `contracts.md` (F3) |
| C47 | `payment-deadline.int.test.ts` `DSYS-95 announces the last 5 minutes` | yes |
| C48 | `payment-deadline.int.test.ts` `DSYS-96 announces the last minute` | yes |
| C49 | `payment-deadline.int.test.ts` `DSYS-97 announces nothing else, from the start to the end` | yes |
| C50 | `payment-deadline.int.test.ts` `DSYS-98 stops at 00:00 and tells the screen once` | yes |
| C51 | `cep-field.int.test.ts`, os três `DSYS-99` (com a tecla Delete), e os `DSYS-99` de `cep.unit.test.ts` (com outro CEP colado sobre um completo) | yes |
| C52 | `cep-field.int.test.ts` `DSYS-100 asks for the lookup once, when the CEP reaches 8 numbers` | yes |
| C53 | `cep-field.int.test.ts` `DSYS-101 shows the result in a region that was already in the page` | yes |
| C54 | `order-card.unit.test.tsx` e `get-next-order-step.unit.test.ts`, os `DSYS-102`, nas 2 formas de entrega | yes |
| C55 | `order-card.unit.test.tsx` e `get-next-order-step.unit.test.ts`, os `DSYS-103`, nas 2 formas de entrega | yes |
| C56 | `order-card.unit.test.tsx` e `get-next-order-step.unit.test.ts`, os `DSYS-104` | yes |
| C57 | `order-card.unit.test.tsx` e `get-next-order-step.unit.test.ts`, os `DSYS-105` (retirada pronta; entrega que saiu) | yes |
| C58 | `order-card.unit.test.tsx` `DSYS-106 offers no action while`, nos 4 códigos e nas 2 formas de entrega | yes |
| C59 | `photo-upload.int.test.ts`, os três `DSYS-107` (botão; arrastado; solto na foto, no botão e no resto do componente); os 10 MB exatos estão em `validate-photos.unit.test.ts` | yes |
| C60 | `photo-upload.int.test.ts`, os dois `DSYS-108` (escolhido e arrastado) | yes |
| C61 | `photo-upload.int.test.ts` `DSYS-109 refuses a file of more than 10 MB, with the name and the limit` | yes |
| C62 | `photo-upload.int.test.ts` `DSYS-110 shows the name and the percentage of a file being sent` | yes |
| C63 | `photo-upload.int.test.ts` `DSYS-111 tells the screen which photo to remove`: remove a segunda de duas | yes |
| C64 | `timeline.int.test.ts` `DSYS-112 marks the current step, and the ones to come with a dashed outline` | yes |
| C65 | `build-order-timeline.unit.test.ts` `DSYS-113 has the 4 steps of a pickup, without "Saiu para entrega"` | yes |
| C66 | `product-card.int.test.ts` `DSYS-114 opens the product with a click on`, em 4 pontos do cartão | yes |
| C67 | `availability.unit.test.ts` `DSYS-137` (3 casos) e `time-slot-picker.unit.test.tsx` `DSYS-137 makes a day unavailable` | yes |
| C68 | `time-slot-picker.int.test.ts` `DSYS-138 strikes through a slot past its lead time and does not let it be chosen` | yes |
| C69 | `components-page.int.test.ts` `DSYS-115 lists the 28 components of the documents, and each name leads to its example` | yes |
| C70 | `components-page.int.test.ts` `DSYS-116 shows in the third part the components that no capture has` | yes |
| C71 | `components-page.int.test.ts` `DSYS-117 opens the dialog and the toast of the third part` | yes |
| C72 | `components-page.int.test.ts` `DSYS-118 works with the api and the database off` | yes |
| C73 | `icon-button.unit.test.tsx`, os três `DSYS-119` (botão, link, não compila sem o nome) | yes |
| C74 | `schedule-editor.unit.test.tsx` `DSYS-120 shows the vacancies and the reserved ones in each cell` | yes |
| C75 | `schedule-editor.unit.test.tsx` `DSYS-121 shows only the vacancies when the reserved ones are not given` | yes |
| C76 | `schedule-editor.int.test.ts` `DSYS-122 shows the vacancies without a way to change them` | yes |
| C77 | `schedule-editor.int.test.ts`, os três `DSYS-123` (marca ao sair, não acusa durante, retira no igual) | yes |
| C78 | `checkout-steps.unit.test.tsx` `DSYS-124 tells screen readers the current step`, nas 3 etapas | yes |
| C79 | `filter-group.int.test.ts` `DSYS-125 marks only the chosen filter and tells the screen` | yes |
| C80 | `dashboard-menu.int.test.ts` `DSYS-126 shows only the items it gets, and marks the current page` | yes |
| C81 | `components-layout.int.test.ts`, os quatro `DSYS-127` (toda parada do Tab; janela e aviso; setas; opção escolhida com o mouse) | yes |
| C82 | `components-layout.int.test.ts`, os `DSYS-128` (todos os controles em 320 e 1280 px; Filtros) | yes |
| C83 | `components-layout.int.test.ts` `DSYS-129 fits in a window of`, em 5 larguras | yes |
| C84 | `dashboard-menu.int.test.ts` `DSYS-139 shows the store, the person and the button "Sair"` | yes |
| C85 | `dashboard-menu.int.test.ts` `DSYS-140 tells the screen that someone wants to leave` | yes |
| C86 | `components-page.int.test.ts`, os `DSYS-141` (4 valores com 404, `on` com 200) | yes |
| C87 | `components-accessibility.int.test.ts`, os `DSYS-15` (4 estados em 2 larguras e um defeito plantado); `ci.unit.test.ts` `DSYS-15 includes the tests of the pages, with the accessibility ones, in the integration` | yes |
| C88 | `environment.stack.test.ts` `DSYS-142 shows the address of the components page, which opens in the image` | yes |
| C89 | `components-layout.int.test.ts`, os três `DSYS-133`, com 38 textos trocados | yes |
| C90 | `availability.unit.test.ts` e `time-slot-picker.unit.test.tsx`, os `DSYS-134` | yes |

## Findings

| Finding | Evidence | Fix | Closed |
| --- | --- | --- | --- |
| F1 (média, código). Se o dia escolhido fecha com a página aberta, os horários dele continuam escolhíveis. | `time-slot-picker.tsx:33` entrega o dia ao `SlotList`, que não olha `isClosed`. Executado: dia escolhido com `isClosed: true` e um horário de 5 vagas. O botão do dia saiu indisponível, com "Fechado", mas o horário saiu sem `disabled`, com `aria-pressed="true"` e "5 vagas, selecionado". `contracts.md` diz que fechado vence tudo, e o teste da função usa justamente um dia fechado com horários. | Não mostrar os horários de um dia fechado, ou deixá-los indisponíveis, com um teste do componente em que o dia fechado tem horários. | 5512ab0. C40: `time-slot-picker.unit.test.tsx` `DSYS-88 makes the slots of a day that closed unavailable, with nothing selected`, também com o `SlotList` sozinho |
| F2 (média, código). Um valor inválido que entra sem o foco no campo não mostra o erro. | `field.tsx:48` começa a "digitação" em qualquer mudança, e só sair do campo ou o Enter a termina. Executado no exemplo da página: pus `rafael@exemplo` no e-mail sem focar o campo, com os eventos `input` e `change`, e depois usei outro campo. O erro não apareceu e `aria-invalid` ficou ausente; só apareceu depois de focar o campo e sair dele. É assim que o preenchimento automático pode agir. Simulei os eventos, não usei um preenchimento real. | Só começar a digitação se o campo estiver com o foco (por exemplo, conferindo `document.activeElement`), com um teste que mude o valor sem foco. | 9e1e37c. C13: `field.int.test.ts` `DSYS-62 shows the error of a value that arrives without the focus in the field` |
| F3 (média, código). A contagem erra se o relógio do aparelho mudar enquanto a página está aberta. | `payment-deadline.tsx:65` calcula a diferença entre os relógios uma vez e depois lê `Date.now()`. Executado: aparelho 1 hora adiantado, corrigido depois de 10 s; o prazo passou de 13:30 para 73:29, quando o certo era 13:29. Com um relógio certo que pula 20 minutos, foi direto a 00:00 e avisaria o fim antes da hora. O limite não está entre os dois registrados em `contracts.md`. | Medir o tempo passado com `performance.now()`, que não muda com o relógio, e testar a troca do relógio durante a contagem. Conferir também a volta de uma aba suspensa. Se o limite for aceito, registrá-lo com o usuário. | 621d8f2. Limite aceito pelo usuário em 2026-12-24: "sim, aceito esse limite do contador". Sem mudança de código; registrado em `contracts.md`, em PaymentDeadline (C46) |
| F4 (média, código). Um arquivo solto no EnvioDeFotos fora do botão não é entregue, e o navegador o abre. | `photo-upload.tsx:108` só trata o arraste no botão. Executado com um arraste de verdade, pelo protocolo do Chromium: sobre a foto ao lado, nada foi entregue e o arquivo abriu em outra aba; sobre o botão, chegou `tulipas.jpg`. O critério fala em arrastar para o componente. | Tratar `dragover` e `drop` no elemento de fora do componente e testar o arquivo solto sobre uma foto. | d8b15f8. C59: `photo-upload.int.test.ts` `DSYS-107 takes, only once, a file dropped in any place of the component` |
| F5 (baixa, código). Colar um CEP novo com números a mais sobre um CEP completo não faz nada. | `cep.ts:37` devolve o CEP anterior sempre que chegam mais de 8 números. Executado no navegador: com 80420-000 todo selecionado, inserir "CEP 01310-100, casa 45" manteve 80420-000. Com o campo vazio, o mesmo texto virou 01310-100. | Guardar o anterior só quando um número foi acrescentado a ele, e não quando o texto foi trocado, com o caso em `cep.unit.test.ts`. | 87b9693. C51: `cep.unit.test.ts` `DSYS-99 takes another CEP pasted with more numbers` e `DSYS-99 cuts a paste over some numbers` |
| F6 (baixa, código). A tecla Delete antes do hífen apaga o número errado. | `cep.ts:21` trata Delete como Backspace. Executado: em 80420-123, com o cursor antes do hífen, Delete deu 80421-23 (apagou o 0). O esperado é 80420-23. O teste existente só cobre o Backspace. | Separar os dois casos (por exemplo, por `inputType`, que vale `deleteContentForward` no Delete) e testar a tecla. | 80d618c. C51: `cep-field.int.test.ts` `DSYS-99 deletes the number after the cursor with the Delete key` |
| F7 (baixa, código). A contagem não para quando um aviso novo aparece sob o mouse. | `toast.tsx:32` cria outro elemento a cada `id`, com `isHovered` em `false`, e o `onMouseEnter` não dispara nele. Executado com o relógio real: mouse sobre o aviso, troca por outro e espera de 9,5 s. O segundo sumiu, com o mouse em cima, parado ou movido 1 px. Sem a troca, o aviso ficou. | Pôr os eventos de mouse e de foco na região, que não é recriada, e testar a troca com o mouse em cima. | 2f4ae46. C27: `toast.int.test.ts` `DSYS-76 stays stopped when another toast takes its place under the mouse` |
| F8 (baixa, prova). Uma cor fixa escrita em um `.tsx` não reprova. | `component-styles.unit.test.ts:13` só lê arquivos `.css`. `style={{ color: '#B5486F' }}` ou `fill="#fff"` em um componente passaria. Procurei hoje nos `.tsx` de `apps/web/src`: não há nenhuma. | Procurar também cores nos `.tsx` de `components/`. | ddfbb0b. C2: `component-styles.unit.test.ts` `DSYS-51 takes the colours from the tokens`, um por componente, e 4 recusas |
| F9 (baixa, prova). As provas de C68 e C84 escolhem um teste que não segura o critério inteiro. | As duas usam `run unit`. Em `DSYS-138`, os testes de unidade não olham o riscado; em `DSYS-139`, o de unidade não olha a loja nem "Sair". Os testes de navegador com os mesmos IDs conferem tudo e passaram, mas a prova não os escolhe. | Trocar as duas provas para `run integration`. | 4c1712e. C68 e C84: as provas agora são `run integration` |
| F10 (baixa, prova). Nada percebe se o CI deixar de rodar o axe. | `ci.unit.test.ts:78` confere que o CI chama `pnpm test:integration`, mas nenhum teste lê o que esse comando faz. Tirar `--project web` dele em `package.json:17` deixaria o CI verde, sem o axe e sem os outros testes de navegador. Conclusão por leitura: não alterei o arquivo. | Conferir em `ci.unit.test.ts` que `test:integration` inclui o projeto `web`. | 43a423e. C87: `ci.unit.test.ts` `DSYS-15 includes the tests of the pages, with the accessibility ones, in the integration` |
| F11 (baixa, código e prova). O título do dia do SeletorDeHorario não quebra uma palavra longa. | `time-slot-picker.module.css`, `.heading`, não tem `overflow-wrap`, ao contrário dos outros textos livres (R17 de `contracts.md`). Executado em 320 px com o e-mail do próprio teste: a página foi a 523 px. Com um texto longo comum, quebra certo. O título não está em `FREE_TEXTS`. Na prática ele é uma data curta. | Pôr `overflow-wrap: anywhere` no título e incluí-lo em `FREE_TEXTS`. | 3af03b5. C89: `components-layout.int.test.ts` `DSYS-133 breaks the line of an e-mail and shows all of it`, com o título do dia na lista |
| F12 (média, código; achado do coordenador, fora da lista do Verifier). No motor do Safari, trocar a opção de um RadioGroup pelas setas tira o contorno do foco (DSYS-127). | `base.css`, `:focus-visible`. Executado no WebKit 27.2 do Playwright, no exemplo da página: depois da seta, a opção escolhida tem o foco, mas não casa com `:focus-visible`, e o contorno sai `none`. | O contorno também em `:focus` nas opções de rádio, com um teste no Chromium com a opção escolhida pelo mouse. | 3710d2e. C81: `components-layout.int.test.ts` `DSYS-127 shows the focus of the option of a group that was chosen with the mouse`; no WebKit, depois da correção, `solid 3px rgb(28, 95, 214)` nas duas setas |

## Own examples

Todos em `f5c7adf`, com arquivos descartáveis fora do projeto, já apagados.

| Rule | Value tried | Result |
| --- | --- | --- |
| DSYS-86, 87 e 137 | 99 arranjos com 98 e com 99 vagas; 5 arranjos com dois horários de 3 e 4 vagas | "Só 98 vagas, você precisa de 99"; disponível; dia "Esgotado" |
| DSYS-84 | Primeiro horário com 9 vagas e prazo encerrado, depois 4 e 5 vagas, para 5 arranjos | escolhe o de 5 |
| DSYS-88 | Dia escolhido que fecha com um horário de 5 vagas | horário continua escolhível (F1) |
| DSYS-90 a 92 | 11 de 12, 0 de 13, 98 de 99, 99 de 99, 1 de 1 | todos certos |
| DSYS-93, 95 e 96 | 59.999 ms, 60.001 ms, 60 e 100 minutos; passar de 300.001 a 300.000 ms, e de 300.000 a 299.000 ms | todos certos |
| DSYS-94 | Relógio corrigido em 1 hora durante a contagem; relógio que pula 20 minutos | 73:29 e 00:00 em vez de 13:29 (F3) |
| DSYS-99 e 100 | "CEP: 01310-100" colado, números árabes, CEP digitado sobre outro selecionado | todos certos |
| DSYS-99 | Texto com números a mais sobre um CEP completo; tecla Delete antes do hífen | ignorado (F5); apaga o número errado (F6) |
| DSYS-62 | Valor inválido que entra sem o foco | sem erro (F2) |
| DSYS-107 a 109 | `A.JPG` com `IMAGE/JPEG`, 10 MB menos 1 byte, SVG com nome `.jpg`, PNG de 30 MB, pasta | todos certos |
| DSYS-107 | Arquivo solto sobre a foto e sobre o botão | abre em outra aba (F4); entregue |
| DSYS-123 | 98 para 99, 99 para 99, 0 para 0, -1, `abc`, `5,5`; dois conflitos e depois um corrigido | todos certos |
| DSYS-76 | Aviso trocado por outro com o mouse em cima | some (F7) |
| DSYS-80 | Abrir com Enter e fechar com Esc três vezes seguidas | fecha sempre, sem executar a ação |
| DSYS-112 | Retirada em `confirmed` e em `completed` | uma só etapa atual |
| DSYS-129 | As 961 larguras de 320 a 1280 px, com a página como abre | nenhuma com rolagem horizontal |
| DSYS-133 | E-mail longo em 10 textos fora da lista do teste | horário, vagas, indicador, agenda e tabela quebram; título do dia não (F11); os outros quatro estão em Observations |

## Observations

Não contam como achados. Ficam para o autor decidir.

- O EnvioDeFotos aceita um JPG de 0 byte. A spec só fala em tipo e tamanho máximo.
- No EditorDaAgenda, uma capacidade só com espaços conta como 0 e vira conflito. Vazia, não conta.
- O preço do CartaoDeProduto não quebra a linha: com "De R$ 119,00 até R$ 1.249,00, conforme o tamanho e a data", a página de 320 px foi a 424. É a exceção escrita em R17 de `contracts.md`, mas DSYS-133 não a cita.
- A etiqueta de situação e o interruptor também alargam a página com um e-mail longo, mas os textos deles são fixos e cabem. O conteúdo de uma aba é da tela que a usa.

## Not judged

- As imagens `captures/*.running.png`: são de `screens.md`. Das duas capturas de origem, não vi critério ou check que as contrarie fora das diferenças aprovadas.
- O preenchimento automático real, o Safari e o Firefox: tudo foi executado no Chromium.
- O comando único: li o teste e a saída em `proofs.md`, sem subir o ambiente de novo.
