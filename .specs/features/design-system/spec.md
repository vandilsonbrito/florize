# Design System Specification

**Approved**: 2026-12-24 - user: "aprovo a fundacao, separa o design-system"

## Problem Statement

As telas do Florize já foram desenhadas, mas só existem em HTML de referência. É preciso levar tokens, fonte, logo e componentes para o projeto, para que as doze specs de produto montem telas sem recriar botões, campos e avisos.

## Goals

- [ ] Os 28 componentes do design system estão em uma página, iguais às capturas, com as diferenças aprovadas, e utilizáveis pelo teclado.
- [ ] O CI reprova uma mudança que crie violação de acessibilidade dos níveis A e AA na página de componentes.

## Out of Scope

| Feature | Reason |
| ------- | ------ |
| Envio real de fotos | Pertence a `produtos`. Aqui há o servidor de arquivos local e o componente visual |
| Regras de disponibilidade, taxa, prazo e status | Pertencem às specs de cada fluxo. Os componentes recebem os dados prontos |
| Modo escuro, logo e cor próprias da loja | Fora da v1.0 (AD-002, AD-011) |
| Monorepo, ambiente local, CI e banco | Pertencem a `fundacao`, que vem antes. Esta spec acrescenta o axe ao CI e o endereço da página ao comando único |

---

## Assumptions & Open Questions

| Assumption / decision | Chosen default | Rationale | Confirmed? |
| --------------------- | -------------- | --------- | ---------- |
| Onde a página de componentes fica acessível | Só no ambiente local e no CI | É uma ferramenta de desenvolvimento e nenhum requisito a pede para visitantes. Item 65 dos detalhes aceitos | y - AD-024 |
| Largura das telas estreitas | A página funciona a partir de 320 px | É a largura exigida pelo critério de reorganização de conteúdo da WCAG 2.2 AA (RNF-07) | y - RNF-07 |
| Componentes sem captura | Seguem o exemplo `.html` e as regras `.md` de `docs/design/design-system/componentes/` | O comportamento já está descrito nesses arquivos, e o usuário avalia com a tela funcionando | y - AD-010 |

**Open questions:** none - all resolved or logged above

---

## User Stories

### P1: Aplicar a identidade do Florize ⭐ MVP

**User Story**: As a pessoa que constrói as telas, I want tokens (valores de cor, espaço e texto com nome), fonte e logo no projeto so that todas as páginas tenham a mesma aparência.

**Why P1**: Todos os componentes dependem desses valores. *Atende: AD-002, AD-011; design system.*

**Acceptance Criteria**:

1. The web SHALL oferecer os mesmos nomes e valores de `docs/design/design-system/tokens.css`. (DSYS-50)
2. The componentes SHALL obter cores, espaços da escala, raios e família da fonte dos tokens, sem repetir uma cor como valor fixo. (DSYS-51)
3. The token `destaque` SHALL valer `rosa-antigo` em todas as páginas. (DSYS-52)
4. The web SHALL servir a DM Sans do mesmo endereço das páginas, sem requisição a um serviço de fontes externo. (DSYS-53)
5. IF a DM Sans não carrega THEN a web SHALL mostrar os textos com a fonte reserva definida em `font-sans`. (DSYS-54)
6. The componente Logo SHALL oferecer as versões `principal`, `negativo`, `simbolo` e `icone`, com os desenhos de `docs/design/logo/` sem alteração. (DSYS-55)
7. The web SHALL usar `florize-icone` como ícone da aba do navegador. (DSYS-56)
8. WHILE o sistema da pessoa pede modo escuro, a web SHALL manter o tema claro. (DSYS-57)
9. The páginas da web SHALL declarar o idioma `pt-BR`. (DSYS-58)

**Independent Test**: abrir a página de componentes com a rede externa bloqueada e o sistema em modo escuro, e ver fonte, cores e logo corretas.

---

### P1: Usar os componentes base ⭐ MVP

**User Story**: As a pessoa que constrói as telas, I want botões, campos, avisos e tabelas prontos so that cada página trate só do seu conteúdo.

**Why P1**: Todas as telas da v1.0 usam esses componentes. *Atende: RNF-07, AD-007, AD-022, AD-024.*

**Acceptance Criteria**:

1. WHEN alguém abre a página de componentes em uma janela de 1280 px THEN a parte "Componentes base" SHALL corresponder a `.specs/features/design-system/captures/componentes-base.png`, com as diferenças da seção "Differences from the source". (DSYS-59)
2. WHILE um botão está salvando, ele SHALL manter a largura, mostrar "Salvando" e ter `aria-busy="true"`. (DSYS-60)
3. WHILE um botão está salvando ou indisponível, WHEN alguém o aciona o componente SHALL não disparar a ação. (DSYS-61)
4. WHEN alguém sai de um campo com valor inválido THEN o campo SHALL mostrar abaixo dele o ícone e a mensagem de erro recebida, ligados ao campo por `aria-describedby`, e ter `aria-invalid="true"`. (DSYS-62)
5. WHILE a pessoa digita em um campo que ainda não saiu do foco, o campo SHALL não mostrar um erro novo. (DSYS-63)
6. WHEN alguém corrige o valor e sai do campo THEN o campo SHALL retirar a mensagem de erro. (DSYS-64)
7. WHEN alguém clica no texto de uma caixa de marcação THEN a caixa SHALL alternar entre marcada e desmarcada. (DSYS-65)
8. WHEN alguém aciona um interruptor THEN ele SHALL alternar entre "Ligado" e "Desligado", no texto e em `aria-checked`. (DSYS-66)
9. The componente Situacao SHALL mostrar, para cada um dos 11 códigos, o ícone e o texto da tabela de `docs/design/design-system/componentes/Situacao.md`. (DSYS-67)
10. WHEN alguém clica em uma aba THEN as Abas SHALL marcar essa aba e mostrar o conteúdo dela. (DSYS-68)
11. WHEN alguém usa as setas do teclado com o foco em uma aba THEN as Abas SHALL passar para a aba vizinha. (DSYS-69)
12. WHEN alguém escolhe um número na Paginacao THEN o componente SHALL marcar essa página com `aria-current="page"` e informar a escolha à tela. (DSYS-70)
13. WHILE a primeira página está aberta, WHEN alguém aciona "Página anterior" a Paginacao SHALL continuar na primeira página. (DSYS-71)
14. WHILE a última página está aberta, WHEN alguém aciona "Próxima página" a Paginacao SHALL continuar na última página. (DSYS-72)
15. WHEN o Alerta informa um erro que interrompe a pessoa THEN ele SHALL usar `role="alert"`. (DSYS-73)
16. WHEN o Alerta informa sucesso, atenção ou informação THEN ele SHALL usar `role="status"`. (DSYS-74)
17. WHEN um aviso temporário completa 8 segundos na tela THEN ele SHALL desaparecer. (DSYS-75)
18. WHILE o foco ou o mouse está sobre um aviso temporário, a contagem dos 8 segundos SHALL ficar parada. (DSYS-76)
19. WHERE um aviso temporário tem uma ação, WHEN alguém a aciona o aviso SHALL informar a ação à tela e desaparecer. (DSYS-77)
20. WHEN uma Janela abre THEN o foco SHALL ir para o botão que mantém tudo como está. (DSYS-78)
21. WHILE uma Janela está aberta, a tecla Tab SHALL percorrer só os controles da Janela. (DSYS-79)
22. WHEN alguém aperta Esc ou aciona o botão que mantém tudo como está THEN a Janela SHALL fechar sem executar a ação, com o foco de volta no botão que a abriu. (DSYS-80)
23. WHILE a Tabela é mais larga que o espaço disponível, ela SHALL rolar na horizontal dentro do próprio espaço, sem criar rolagem horizontal na página. (DSYS-81)
24. WHILE o sistema da pessoa pede menos movimento, o Carregamento SHALL ficar parado. (DSYS-82)
25. WHEN um aviso temporário confirma uma mudança de situação do pedido THEN ele SHALL mostrar só a confirmação, sem "Desfazer". (DSYS-136)

**Independent Test**: comparar a página com a captura e percorrer todos os controles só com o teclado.

---

### P1: Usar os componentes próprios do Florize ⭐ MVP

**User Story**: As a pessoa que constrói as telas, I want o seletor de horário, o indicador de vagas e os demais componentes do negócio so that vitrine e painel mostrem a mesma informação do mesmo jeito.

**Why P1**: São a base das telas de compra e de produção. *Atende: RNF-07, AD-005, AD-007, AD-024; apoia RF-06, RF-07, RF-09, RF-13 e RF-19.*

**Acceptance Criteria**:

1. WHEN alguém abre a página de componentes em uma janela de 1280 px THEN a parte "Componentes próprios do Florize" SHALL corresponder a `.specs/features/design-system/captures/componentes-florize.png`. (DSYS-83)
2. WHEN alguém escolhe um dia com vaga no SeletorDeHorario THEN ele SHALL mostrar os horários desse dia e selecionar o primeiro que tem vagas para o carrinho inteiro. (DSYS-84)
3. WHEN alguém escolhe um horário disponível THEN o SeletorDeHorario SHALL mostrá-lo com ícone de visto e a palavra "selecionado" e informar a escolha à tela. (DSYS-85)
4. IF um horário tem ao menos 1 vaga, mas menos que a quantidade do carrinho, THEN o SeletorDeHorario SHALL deixá-lo indisponível e informar quantas vagas há e quantas são necessárias, como em "Só 1 vaga, você precisa de 2". (DSYS-86)
5. IF um horário tem 0 vagas THEN o SeletorDeHorario SHALL deixá-lo indisponível com o texto "Esgotado". (DSYS-87)
6. IF a tela informa que um dia está fechado ou com todos os horários bloqueados THEN o SeletorDeHorario SHALL deixar o dia indisponível com o texto "Fechado". (DSYS-88)
7. WHEN alguém aciona "Outra data" THEN o SeletorDeHorario SHALL informar o pedido à tela, que define o que acontece em `escolha-de-horario`. (DSYS-89)
8. WHILE um horário tem até 12 vagas, o IndicadorDeCapacidade SHALL mostrar uma pétala por vaga, cheia para cada vaga ocupada, com o texto ao lado. (DSYS-90)
9. WHILE um horário tem mais de 12 vagas, o IndicadorDeCapacidade SHALL mostrar só o texto. (DSYS-91)
10. The IndicadorDeCapacidade SHALL usar "Livre" sem vaga ocupada, "7 de 10 vagas ocupadas" com ocupação parcial e "Esgotado, 10 de 10" com ocupação total, com os números do horário. (DSYS-92)
11. WHILE o prazo para pagar não terminou, o PrazoDaReserva SHALL mostrar em minutos e segundos a diferença entre o fim informado pelo servidor e a hora do servidor. (DSYS-93)
12. IF o relógio do aparelho está diferente do relógio do servidor THEN o PrazoDaReserva SHALL mostrar o mesmo tempo restante que mostraria com o relógio certo. (DSYS-94)
13. WHEN faltam 5 minutos para o fim do prazo THEN o PrazoDaReserva SHALL avisar por uma região `aria-live`. (DSYS-95)
14. WHEN falta 1 minuto para o fim do prazo THEN o PrazoDaReserva SHALL avisar por uma região `aria-live`. (DSYS-96)
15. The PrazoDaReserva SHALL não anunciar a contagem em outros momentos. (DSYS-97)
16. WHEN o prazo chega a zero THEN o PrazoDaReserva SHALL parar em 00:00 e informar o fim à tela. (DSYS-98)
17. WHEN alguém digita no CampoCep THEN ele SHALL aceitar só números, até 8, e mostrá-los no formato 80420-000. (DSYS-99)
18. WHEN o CEP completa 8 números THEN o CampoCep SHALL pedir a consulta à tela uma vez. (DSYS-100)
19. WHEN o resultado da consulta chega THEN o CampoCep SHALL mostrar o texto recebido em uma região `aria-live="polite"`. (DSYS-101)
20. WHILE um pedido está `confirmed`, o CartaoDePedido SHALL oferecer só a ação "Iniciar preparo". (DSYS-102)
21. WHILE um pedido está `in_preparation`, o CartaoDePedido SHALL oferecer só a ação "Marcar pronto". (DSYS-103)
22. WHILE um pedido de entrega está `ready`, o CartaoDePedido SHALL oferecer só a ação "Marcar saída". (DSYS-104)
23. WHILE um pedido de retirada está `ready` ou um pedido de entrega está `out_for_delivery`, o CartaoDePedido SHALL oferecer só a ação "Concluir". (DSYS-105)
24. WHILE um pedido está em `pending_payment`, `completed`, `expired` ou `cancelled`, o CartaoDePedido SHALL não oferecer ação de avanço. (DSYS-106)
25. WHEN alguém escolhe arquivos pelo botão ou os arrasta para o EnvioDeFotos THEN ele SHALL entregar à tela os arquivos JPG ou PNG de até 10 MB. (DSYS-107)
26. IF um arquivo não é JPG nem PNG THEN o EnvioDeFotos SHALL recusá-lo com o nome do arquivo e o motivo, como em "tulipas.heic não é JPG nem PNG". (DSYS-108)
27. IF um arquivo passa de 10 MB THEN o EnvioDeFotos SHALL recusá-lo com o nome do arquivo e o limite. (DSYS-109)
28. WHILE um arquivo está sendo enviado, o EnvioDeFotos SHALL mostrar o nome do arquivo e a porcentagem. (DSYS-110)
29. WHEN alguém aciona "Remover foto" THEN o EnvioDeFotos SHALL informar à tela qual foto deve sair. (DSYS-111)
30. The LinhaDoTempo SHALL marcar a etapa atual com `aria-current="step"` e as etapas futuras com contorno tracejado. (DSYS-112)
31. WHERE o pedido é para retirada, a LinhaDoTempo SHALL mostrar "Pronto para retirar" e "Retirado", sem a etapa "Saiu para entrega". (DSYS-113)
32. WHEN alguém clica em qualquer parte do CartaoDeProduto THEN o navegador SHALL abrir o endereço do produto. (DSYS-114)
33. IF um dia aberto não tem horário possível para o carrinho THEN o SeletorDeHorario SHALL deixar o dia indisponível com o texto "Esgotado". (DSYS-137)
34. IF a tela informa que a antecedência de um horário venceu THEN o SeletorDeHorario SHALL mostrá-lo riscado e indisponível, com o texto "Prazo encerrado". (DSYS-138)

**Independent Test**: na página de componentes, trocar dia e horário, digitar um CEP, enviar um arquivo inválido e deixar um prazo curto chegar a zero.

---

### P1: Consultar o catálogo completo em uma página ⭐ MVP

**User Story**: As a pessoa que constrói as telas, I want ver os 28 componentes juntos so that eu reutilize o que existe em vez de criar outro.

**Why P1**: É a entrega pedida em `docs/design/COMECE-AQUI.md` antes da primeira página. *Atende: RNF-07, AD-005, AD-010, AD-024.*

**Acceptance Criteria**:

1. The página de componentes SHALL mostrar os 28 componentes de `docs/design/design-system/componentes/`, cada um identificado pelo nome. (DSYS-115)
2. The página de componentes SHALL mostrar em uma terceira parte os componentes sem captura: Logo, Cartao, BotaoDeIcone, EditorDaAgenda, EstadoDeTela, Etapas, Filtros e MenuDoPainel. (DSYS-116)
3. WHEN alguém aciona o exemplo de Janela ou de AvisoTemporario na terceira parte THEN a página SHALL abrir o componente em funcionamento. (DSYS-117)
4. The página de componentes SHALL funcionar com a api e o banco desligados. (DSYS-118)
5. The BotaoDeIcone SHALL ter um nome acessível com a ação e o alvo. (DSYS-119)
6. WHERE a tela informa os arranjos reservados, o EditorDaAgenda SHALL mostrar as vagas e os reservados em cada célula. (DSYS-120)
7. WHERE a tela não informa os arranjos reservados, o EditorDaAgenda SHALL mostrar só as vagas. (DSYS-121)
8. WHERE a pessoa só pode ver a agenda, o EditorDaAgenda SHALL mostrar as vagas sem permitir edição. (DSYS-122)
9. IF a capacidade digitada fica abaixo do reservado THEN o EditorDaAgenda SHALL marcar a célula com `aria-invalid="true"` e informar o conflito à tela. (DSYS-123)
10. The Etapas SHALL oferecer a leitores de tela o texto da etapa atual, como "Etapa 2 de 3". (DSYS-124)
11. WHEN alguém aciona um filtro THEN os Filtros SHALL marcar só esse filtro com `aria-pressed="true"` e informar a escolha à tela. (DSYS-125)
12. The MenuDoPainel SHALL mostrar só os itens recebidos e marcar a página atual com `aria-current="page"`. (DSYS-126)
13. WHEN uma pessoa percorre a página com o teclado THEN cada controle SHALL mostrar o foco com contorno de 3 px na cor `foco`. (DSYS-127)
14. The controles SHALL ter área de toque de pelo menos 44 por 44 px, exceto os Filtros, com 40 px de altura e 8 px entre eles. (DSYS-128)
15. WHILE a janela tem entre 320 px e 1280 px de largura, a página de componentes SHALL mostrar todo o conteúdo sem rolagem horizontal da página. (DSYS-129)
16. The MenuDoPainel SHALL mostrar o nome da loja, o nome da pessoa e o botão "Sair". (DSYS-139)
17. WHEN alguém aciona "Sair" THEN o MenuDoPainel SHALL informar o pedido à tela, que encerra a sessão em `cadastro-e-login`. (DSYS-140)
18. IF alguém pede o endereço da página de componentes no ambiente publicado THEN a web SHALL responder 404. (DSYS-141)
19. WHEN um pull request é aberto ou atualizado THEN o CI SHALL executar o axe (verificador automático de acessibilidade) na página de componentes e exigir zero violações dos níveis A e AA da WCAG 2.2. (DSYS-15)
20. WHEN o comando único do ambiente local termina com sucesso THEN ele SHALL mostrar também o endereço da página de componentes. (DSYS-142)

**Independent Test**: abrir a página com a api desligada, contar os 28 nomes e repetir a visita a 320 px, só com o teclado.

---

## Edge Cases

- IF o texto de um componente é maior que o espaço disponível THEN o componente SHALL quebrar a linha e manter o texto inteiro visível. (DSYS-133)
- WHEN nenhum horário do dia escolhido tem vagas para o carrinho inteiro THEN o SeletorDeHorario SHALL ficar sem horário selecionado. (DSYS-134)

---

## Implicit-Requirement Dimensions

| Dimension | Resolution |
| --------- | ---------- |
| Input validation & bounds | CEP e arquivos: DSYS-99 e DSYS-107 a DSYS-109 |
| Failure / partial-failure states | Fonte que não carrega: DSYS-54. Os componentes de alerta, erro e estado de tela mostram a falha recebida |
| Idempotency / retry / duplicate handling | N/A because os componentes não gravam dados |
| Auth boundaries & rate limits | A página de componentes responde 404 no ambiente publicado (DSYS-141). Papéis: N/A because o componente só mostra os itens recebidos |
| Concurrency / ordering | N/A because não há dado compartilhado |
| Data lifecycle / expiry | N/A because nenhum dado é guardado |
| Observability | N/A because não há operação de servidor |
| External-dependency failure | A fonte vem do mesmo endereço, sem serviço externo (DSYS-53), e a página funciona com a api desligada (DSYS-118) |
| State-transition integrity | N/A because o CartaoDePedido só reflete o status recebido; `pedidos-do-dia` valida a mudança |

---

## Requirement Traceability

| Requirement ID | Story | Phase | Status |
| -------------- | ----- | ----- | ------- |
| DSYS-15 | P1: Consultar o catálogo completo em uma página | T37 | Implementing |
| DSYS-50 | P1: Aplicar a identidade do Florize | T2 | Implementing |
| DSYS-51 | P1: Aplicar a identidade do Florize | T4 | Implementing |
| DSYS-52 | P1: Aplicar a identidade do Florize | T2 | Implementing |
| DSYS-53 | P1: Aplicar a identidade do Florize | T2 | Implementing |
| DSYS-54 | P1: Aplicar a identidade do Florize | T2 | Implementing |
| DSYS-55 | P1: Aplicar a identidade do Florize | T3 | Implementing |
| DSYS-56 | P1: Aplicar a identidade do Florize | T3 | Implementing |
| DSYS-57 | P1: Aplicar a identidade do Florize | T2 | Implementing |
| DSYS-58 | P1: Aplicar a identidade do Florize | T1 | Implementing |
| DSYS-59 | P1: Usar os componentes base | T33 | Implementing |
| DSYS-60 | P1: Usar os componentes base | T6 | Implementing |
| DSYS-61 | P1: Usar os componentes base | T6 | Implementing |
| DSYS-62 | P1: Usar os componentes base | T9 | Implementing |
| DSYS-63 | P1: Usar os componentes base | T9 | Implementing |
| DSYS-64 | P1: Usar os componentes base | T9 | Implementing |
| DSYS-65 | P1: Usar os componentes base | T11 | Implementing |
| DSYS-66 | P1: Usar os componentes base | T12 | Implementing |
| DSYS-67 | P1: Usar os componentes base | T8 | Implementing |
| DSYS-68 | P1: Usar os componentes base | T13 | Implementing |
| DSYS-69 | P1: Usar os componentes base | T13 | Implementing |
| DSYS-70 | P1: Usar os componentes base | T14 | Implementing |
| DSYS-71 | P1: Usar os componentes base | T14 | Implementing |
| DSYS-72 | P1: Usar os componentes base | T14 | Implementing |
| DSYS-73 | P1: Usar os componentes base | T18 | Implementing |
| DSYS-74 | P1: Usar os componentes base | T18 | Implementing |
| DSYS-75 | P1: Usar os componentes base | T19 | Implementing |
| DSYS-76 | P1: Usar os componentes base | T19 | Implementing |
| DSYS-77 | P1: Usar os componentes base | T19 | Implementing |
| DSYS-78 | P1: Usar os componentes base | T20 | Implementing |
| DSYS-79 | P1: Usar os componentes base | T20 | Implementing |
| DSYS-80 | P1: Usar os componentes base | T20 | Implementing |
| DSYS-81 | P1: Usar os componentes base | T16 | Implementing |
| DSYS-82 | P1: Usar os componentes base | T21 | Implementing |
| DSYS-83 | P1: Usar os componentes próprios do Florize | T34 | Implementing |
| DSYS-84 | P1: Usar os componentes próprios do Florize | T23 | Implementing |
| DSYS-85 | P1: Usar os componentes próprios do Florize | T23 | Implementing |
| DSYS-86 | P1: Usar os componentes próprios do Florize | T23 | Implementing |
| DSYS-87 | P1: Usar os componentes próprios do Florize | T23 | Implementing |
| DSYS-88 | P1: Usar os componentes próprios do Florize | T23 | Implementing |
| DSYS-89 | P1: Usar os componentes próprios do Florize | T23 | Implementing |
| DSYS-90 | P1: Usar os componentes próprios do Florize | T24 | Implementing |
| DSYS-91 | P1: Usar os componentes próprios do Florize | T24 | Implementing |
| DSYS-92 | P1: Usar os componentes próprios do Florize | T24 | Implementing |
| DSYS-93 | P1: Usar os componentes próprios do Florize | T25 | Implementing |
| DSYS-94 | P1: Usar os componentes próprios do Florize | T25 | Implementing |
| DSYS-95 | P1: Usar os componentes próprios do Florize | T25 | Implementing |
| DSYS-96 | P1: Usar os componentes próprios do Florize | T25 | Implementing |
| DSYS-97 | P1: Usar os componentes próprios do Florize | T25 | Implementing |
| DSYS-98 | P1: Usar os componentes próprios do Florize | T25 | Implementing |
| DSYS-99 | P1: Usar os componentes próprios do Florize | T10 | Implementing |
| DSYS-100 | P1: Usar os componentes próprios do Florize | T10 | Implementing |
| DSYS-101 | P1: Usar os componentes próprios do Florize | T10 | Implementing |
| DSYS-102 | P1: Usar os componentes próprios do Florize | T28 | Implementing |
| DSYS-103 | P1: Usar os componentes próprios do Florize | T28 | Implementing |
| DSYS-104 | P1: Usar os componentes próprios do Florize | T28 | Implementing |
| DSYS-105 | P1: Usar os componentes próprios do Florize | T28 | Implementing |
| DSYS-106 | P1: Usar os componentes próprios do Florize | T28 | Implementing |
| DSYS-107 | P1: Usar os componentes próprios do Florize | T31 | Implementing |
| DSYS-108 | P1: Usar os componentes próprios do Florize | T31 | Implementing |
| DSYS-109 | P1: Usar os componentes próprios do Florize | T31 | Implementing |
| DSYS-110 | P1: Usar os componentes próprios do Florize | T31 | Implementing |
| DSYS-111 | P1: Usar os componentes próprios do Florize | T31 | Implementing |
| DSYS-112 | P1: Usar os componentes próprios do Florize | T29 | Implementing |
| DSYS-113 | P1: Usar os componentes próprios do Florize | T29 | Implementing |
| DSYS-114 | P1: Usar os componentes próprios do Florize | T27 | Implementing |
| DSYS-115 | P1: Consultar o catálogo completo em uma página | T35 | Implementing |
| DSYS-116 | P1: Consultar o catálogo completo em uma página | T35 | Implementing |
| DSYS-117 | P1: Consultar o catálogo completo em uma página | T35 | Implementing |
| DSYS-118 | P1: Consultar o catálogo completo em uma página | T5 | Implementing |
| DSYS-119 | P1: Consultar o catálogo completo em uma página | T7 | Implementing |
| DSYS-120 | P1: Consultar o catálogo completo em uma página | T17 | Implementing |
| DSYS-121 | P1: Consultar o catálogo completo em uma página | T17 | Implementing |
| DSYS-122 | P1: Consultar o catálogo completo em uma página | T17 | Implementing |
| DSYS-123 | P1: Consultar o catálogo completo em uma página | T17 | Implementing |
| DSYS-124 | P1: Consultar o catálogo completo em uma página | T26 | Implementing |
| DSYS-125 | P1: Consultar o catálogo completo em uma página | T15 | Implementing |
| DSYS-126 | P1: Consultar o catálogo completo em uma página | T30 | Implementing |
| DSYS-127 | P1: Consultar o catálogo completo em uma página | T36 | Implementing |
| DSYS-128 | P1: Consultar o catálogo completo em uma página | T36 | Implementing |
| DSYS-129 | P1: Consultar o catálogo completo em uma página | T36 | Implementing |
| DSYS-133 | Edge Cases | T36 | Implementing |
| DSYS-134 | Edge Cases | T23 | Implementing |
| DSYS-136 | P1: Usar os componentes base | T19 | Implementing |
| DSYS-137 | P1: Usar os componentes próprios do Florize | T23 | Implementing |
| DSYS-138 | P1: Usar os componentes próprios do Florize | T23 | Implementing |
| DSYS-139 | P1: Consultar o catálogo completo em uma página | T30 | Implementing |
| DSYS-140 | P1: Consultar o catálogo completo em uma página | T30 | Implementing |
| DSYS-141 | P1: Consultar o catálogo completo em uma página | T5 | Implementing |
| DSYS-142 | P1: Consultar o catálogo completo em uma página | T38 | Implementing |

O ID aparece no fim de cada critério.

**Coverage:** 90 total, 90 mapped to tasks, 0 unmapped

---

## Differences from the source

| Source shows | Product shows | Confirmed |
| ------------ | ------------- | --------- |
| `componentes-base`: aviso "Pedido 1036 marcado como pronto" com o botão "Desfazer" | O mesmo aviso, sem "Desfazer". O exemplo de aviso com ação fica na terceira parte da página, com uma ação que não muda a situação de um pedido | y - AD-022 |
| `componentes-base`: opções "Funcionário" e "Dono" no campo Papel | "Funcionária ou funcionário" e "Dona ou dono" | y - AD-024 |
| `componentes-base`: aba "Fotos" com cerca de 40 px de largura | Largura mínima de 44 px, que desloca a aba vizinha cerca de 4 px | y - AD-030 |

A captura `componentes-florize` não tem diferença.

## Sources

- `docs/product/REQUIREMENTS.md` - RNF-07 e os limites da seção 5
- `.specs/STATE.md` - AD-002, AD-005, AD-007, AD-010, AD-011, AD-022, AD-024 e AD-026
- `docs/design/design-system/` - tokens, fonte e regras dos 28 componentes
- ![componentes-base](captures/componentes-base.png) - binding - botões, campos, marcação, interruptor, etiquetas, abas, paginação, alertas, aviso temporário, janela, tabela e carregamento
- ![componentes-florize](captures/componentes-florize.png) - binding - seletor de data e horário, indicador de capacidade, prazo para pagar, CEP, cartão de pedido, envio de fotos, linha do tempo e cartão de produto

---

## Success Criteria

- [ ] Os 28 componentes aparecem na página, com zero violações A e AA no axe.
- [ ] O usuário compara a página com as duas capturas, com as diferenças aprovadas, e a aceita.
