# Marca da loja Specification

**Approved**: 2027-01-02 - user: "sim, aprovo a spec, pode montar o plano"

## Problem Statement

O Florize atende várias floriculturas, mas toda vitrine mostra a logo, a cor, a frase e a foto do Florize. A loja parece uma página do Florize, e não a loja dela. No computador, as telas de compra ficam em uma coluna de 560 px, com o resto da tela branco. Esta spec dá à loja a própria marca, redesenha a compra para o computador e mostra à loja o link completo da vitrine.

## Goals

- [ ] A pessoa `owner` envia a logo, escolhe a cor e vê as duas em toda a compra, da vitrine ao acompanhamento.
- [ ] Nenhuma tela do cliente mostra a logo do Florize; só o texto "Feito com Florize" no rodapé.
- [ ] A partir de 900 px, as telas de compra usam duas colunas, com o resumo ao lado.
- [ ] A loja acha e abre a própria vitrine pelo painel, sem montar o endereço à mão.

## Out of Scope

| Feature | Reason |
| --- | --- |
| Página de vendas do Florize em `/` | É a entrega seguinte, e aproveita a frase e a foto que saem da vitrine (AD-064) |
| Cor livre, fora da paleta | A paleta pronta garante texto legível (AD-064) |
| Fonte própria, tema escuro e texto de boas-vindas editável | Ninguém pediu |
| Ícone da aba do navegador com a marca da loja | Continua o do Florize |
| Logo e cor nos e-mails | Os e-mails são só texto |
| Recortar ou ajustar a logo na tela | A logo aparece inteira, no tamanho do cabeçalho |
| Logo em SVG ou WebP | O envio de fotos aceita só JPG e PNG, e a logo usa o mesmo caminho |
| Apagar do armazenamento a logo trocada | As fotos trocadas dos produtos também ficam guardadas |
| Domínio próprio da loja | Ninguém pediu |
| Marca da loja no painel | O painel é do Florize |

---

## Assumptions & Open Questions

Linha com uma AD: resposta do usuário. As outras são padrões menores, aprovados com a spec.

| Assumption / decision | Chosen default | Rationale | Confirmed? |
| --- | --- | --- | --- |
| Logo e cor próprias | A loja define as duas em Configurações | Cada loja precisa da própria marca | y - AD-064 |
| Como escolher a cor | Paleta pronta com 8 cores | Todo texto fica legível sem aviso de contraste | y - AD-064 |
| Nome Florize na vitrine | Só "Feito com Florize", pequeno, no rodapé | A vitrine é da loja | y - AD-064 |
| Topo da vitrine | Sem frase grande e sem foto. Ficam o texto, os dois botões e a próxima vaga | Pedido do usuário | y - AD-064 |
| Desenho das telas | O das imagens desta spec | Desenho visto e aceito | y - AD-065 |
| Arranjos na tela de pagamento | Aparecem no resumo, com dia, horário e valores | Sem eles, a coluna da direita fica quase vazia | y - AD-065 |
| Loja que não escolheu nada, nova ou já existente | Nome em texto e cor "Rosa" | É o mais próximo do que existe hoje | y - aprovado com a spec |
| "Rosa" um pouco mais escuro que o atual | `#A83F65`, a cor de link que já existe | O rosa dos botões de hoje não fica legível como texto em fundo claro | y - aprovado com a spec |
| Cores de situação, erro, aviso e foco | Iguais em todas as lojas | Verde, azul e vermelho têm significado | y - aprovado com a spec |
| "Ver minha loja" com a loja não publicada | Não aparece | A vitrine responde 404 nesse estado | y - aprovado com a spec |
| Quem vê "Ver minha loja" | `owner` e `staff` | A vitrine é pública | y - aprovado com a spec |
| Logo na tela de pagamento, de pedido confirmado e de acompanhamento | Não é link, e não há menu nem carrinho | A loja pode estar despublicada, e o pedido já foi feito | y - aprovado com a spec |
| Tela de reserva expirada | Cabeçalho e cor da loja, uma coluna, sem resumo do pedido | O pedido não vale mais, e os botões levam a refazê-lo | y - aprovado com a spec |
| Endereço no rodapé do acompanhamento | Só na retirada | Na entrega, a api não devolve o endereço, que pode ser a casa da pessoa | y - aprovado com a spec |
| Lista de arranjos nas etapas de horário e de dados, no celular | Não aparece; ficam dia, horário e valores | Acabou de ser vista no carrinho, e a tela já é longa | y - aprovado com a spec |

**Open questions:** none - all resolved or logged above

---

## Critérios substituídos

Estes critérios de outras specs deixam de valer quando esta for entregue. As imagens antigas continuam como histórico, e as desta spec passam a valer.

| Critério | O que dizia | Passa a valer |
| --- | --- | --- |
| VITR-01, VITR-02 | Página da loja como nas capturas antigas | MARC-26 a MARC-27 |
| VITR-07 | Logo e cor do Florize, com o nome da loja em texto | MARC-29 a MARC-35 |
| VITR-19 | Página do produto como na captura antiga | MARC-40 a MARC-41 |
| VITR-69 | Mesma foto grande e mesmo título em todas as lojas | MARC-28 |
| VITR-51, PAGA-59, ACOM-21 | Coluna central de até 560 px | MARC-48 a MARC-49 |
| PAGA-103, ACOM-40 | Nome da loja em texto no pagamento e no acompanhamento | MARC-70 |
| ACOM-01, ACOM-48, CONF-01 | Composição das capturas antigas | MARC-72, MARC-73, MARC-68, MARC-69 e MARC-01 |
| Composição das capturas do carrinho, de entrega e horário e de dados | Uma coluna, com a logo do Florize | MARC-42 a MARC-47 |

Os outros critérios dessas specs continuam valendo, com os mesmos textos e comportamentos.

---

## Paleta

| Nome | Cor |
| --- | --- |
| Rosa | `#A83F65` |
| Vinho | `#7A1F3D` |
| Terracota | `#A8482B` |
| Mostarda | `#855800` |
| Folha | `#1F6B4A` |
| Azul | `#2B5C8A` |
| Lavanda | `#6B4C9A` |
| Grafite | `#35343C` |

---

## User Stories

### P1: Dar à loja a própria marca ⭐ MVP

**User Story**: Como `owner`, quero enviar a logo e escolher a cor da loja para o cliente reconhecer a minha floricultura.

**Why P1**: Sem isso, toda loja tem a cara do Florize. Atende RF-05.

**Acceptance Criteria**:

1. WHEN um `owner` abre "Configurações" de uma loja publicada e com logo THEN o sistema SHALL mostrar a tela de `.specs/features/marca-da-loja/captures/configuracoes-computador.png` (RF-05, AD-065) `MARC-01`
2. WHILE a loja não tem logo o sistema SHALL mostrar no cartão "Aparência da vitrine" a frase "Sem logo, a vitrine mostra o nome da loja." e o botão "Enviar logo" (AD-064) `MARC-02`
3. WHEN o `owner` escolhe um JPG ou PNG de até 10 MB THEN o sistema SHALL mostrar a logo no cartão, sem mudar a vitrine até "Salvar alterações" (AD-064) `MARC-03`
4. WHEN o `owner` escolhe uma das 8 cores THEN o sistema SHALL marcá-la no cartão, sem mudar a vitrine até "Salvar alterações" (AD-064) `MARC-04`
5. WHEN o `owner` usa "Salvar alterações" THEN o sistema SHALL gravar a logo e a cor junto com os outros campos da tela (CONF-03, AD-064) `MARC-05`
6. WHEN o `owner` usa "Remover" e salva THEN a loja SHALL ficar sem logo (AD-064) `MARC-06`
7. WHEN a logo ou a cor é salva THEN a vitrine SHALL usá-la na próxima página aberta pelo cliente (AD-064) `MARC-07`
8. IF o arquivo escolhido não é JPG nem PNG pelo conteúdo, qualquer que seja o nome, THEN o sistema SHALL recusá-lo, dizer "[nome do arquivo] não é JPG nem PNG" e manter a logo anterior (AD-064) `MARC-08`
9. IF o arquivo escolhido passa de 10 MB THEN o sistema SHALL recusá-lo, dizer "[nome do arquivo] passa de 10 MB" e manter a logo anterior (AD-064) `MARC-09`
10. IF o envio do arquivo falha THEN o sistema SHALL manter a logo anterior, dizer que não foi possível enviar e permitir escolher o arquivo de novo (AD-064) `MARC-10`
11. WHILE o arquivo está sendo enviado o sistema SHALL dizer que a logo está sendo enviada e não permitir salvar (AD-064) `MARC-11`
12. IF a api recebe uma cor fora da paleta THEN o sistema SHALL responder 422 com o erro no campo e não gravar nenhum campo do envio (CONF-05, AD-064) `MARC-12`
13. IF a api recebe uma logo que não foi enviada por aquela loja THEN o sistema SHALL responder 422 e manter a logo anterior (RN-01, AD-064) `MARC-13`
14. IF um `staff` chama a api para enviar a logo ou gravar a cor THEN o sistema SHALL responder 403 sem alterar nada (CONF-16, AD-064) `MARC-14`
15. The system SHALL mostrar o nome de cada cor em texto e permitir escolhê-la só com o teclado (RNF-07) `MARC-15`
16. The system SHALL ter contraste de pelo menos 4,5:1 em cada cor da paleta, tanto com texto branco sobre ela quanto com ela como texto sobre branco e sobre os fundos claros da loja (RNF-07) `MARC-16`
17. The system SHALL dar a toda loja que não escolheu cor a cor "Rosa" (AD-064) `MARC-17`

**Independent Test**: Como `owner`, enviar uma logo, escolher "Azul", salvar e abrir a vitrine: logo e cor novas. Como `staff`, receber 403.

---

### P1: Encontrar a própria vitrine ⭐ MVP

**User Story**: Como `owner`, quero ver e copiar o link completo da loja para abrir e divulgar a vitrine.

**Why P1**: O campo mostra só o final do endereço, e quem o digita depois do domínio recebe 404. Atende RF-05.

**Acceptance Criteria**:

1. The system SHALL mostrar em "Configurações", abaixo de "Endereço da loja online", "Seu link: " e o endereço completo da vitrine salvo, com o domínio em que o painel está aberto e `/loja/[slug]` (AD-064) `MARC-18`
2. WHEN o `owner` usa "Copiar link" THEN o sistema SHALL copiar esse endereço e dizer "Link copiado" (AD-064) `MARC-19`
3. IF o navegador não permite copiar THEN o sistema SHALL dizer "Não foi possível copiar. Selecione o link e copie." (AD-064) `MARC-20`
4. WHEN o endereço da loja online é trocado e salvo THEN o sistema SHALL mostrar o link novo sem recarregar a página (CONF-43) `MARC-21`
5. WHILE a loja está publicada o painel SHALL mostrar "Ver minha loja" no menu, para `owner` e `staff` (AD-064) `MARC-22`
6. WHEN a pessoa usa "Ver minha loja" THEN o sistema SHALL abrir a vitrine em outra aba (AD-064) `MARC-23`
7. WHILE a loja não está publicada o painel SHALL não mostrar "Ver minha loja" (CONF-31) `MARC-24`
8. WHEN o `owner` publica ou despublica a loja THEN o menu SHALL mostrar ou esconder "Ver minha loja" sem exigir novo login (CONF-30, CONF-31) `MARC-25`

**Independent Test**: Publicar a loja, copiar o link, abri-lo em uma janela anônima e ver a vitrine.

---

### P1: Ver a loja com a marca dela ⭐ MVP

**User Story**: Como cliente, quero ver a marca e os arranjos da floricultura assim que abro o link para saber que estou no lugar certo.

**Why P1**: É a primeira impressão da loja. Atende RF-10 e US-06.

**Acceptance Criteria**:

1. WHEN alguém abre `/loja/[slug]` de uma loja publicada em uma tela de 1280 px THEN o sistema SHALL mostrar a página como em `.specs/features/marca-da-loja/captures/loja-computador.png` (RF-10, AD-065) `MARC-26`
2. WHEN alguém abre `/loja/[slug]` de uma loja publicada em uma tela de 390 px THEN o sistema SHALL mostrar a página como em `.specs/features/marca-da-loja/captures/loja-celular.png` (RF-10, AD-065) `MARC-27`
3. The página da loja SHALL não mostrar a foto do buquê do Florize nem o título "Flores na hora que você marcar." (AD-064) `MARC-28`
4. WHERE a loja tem logo, o cabeçalho das telas do cliente SHALL mostrá-la inteira, sem cortar nem deformar, com o nome da loja como texto alternativo (AD-064) `MARC-29`
5. WHERE a loja não tem logo, o cabeçalho das telas do cliente SHALL mostrar o nome dela em texto (AD-064) `MARC-30`
6. IF a imagem da logo não carrega THEN o cabeçalho SHALL mostrar o nome da loja (AD-064) `MARC-31`
7. WHEN o cliente usa a logo ou o nome no cabeçalho de uma página de `/loja/[slug]` THEN o sistema SHALL abrir a página da loja (AD-064) `MARC-32`
8. The botões, links, marcas de escolha e fundos claros das telas do cliente SHALL usar a cor da loja (AD-064) `MARC-33`
9. The situações do pedido, os avisos, os erros e o contorno de foco SHALL ter as mesmas cores em todas as lojas (RNF-07) `MARC-34`
10. The telas do cliente SHALL não mostrar a logo do Florize (AD-064) `MARC-35`
11. The rodapé da página da loja, do arranjo e do acompanhamento SHALL mostrar o nome da loja, "Falar com a loja" e o texto "Feito com Florize" (AD-064) `MARC-36`
12. WHILE a retirada está desligada, o rodapé da página da loja e do arranjo SHALL não mostrar o endereço da loja (VITR-67) `MARC-37`
13. WHEN duas lojas têm logos e cores diferentes THEN cada vitrine SHALL mostrar só a logo e a cor da própria loja (RN-01) `MARC-38`
14. IF a loja não existe ou não está publicada THEN a página 404 SHALL não mostrar logo, cor nem nome de loja (VITR-13, VITR-14) `MARC-39`

**Independent Test**: Abrir duas lojas publicadas, uma com logo e "Folha", outra sem logo: cada uma com a própria marca, sem a do Florize.

---

### P1: Comprar com conforto no computador ⭐ MVP

**User Story**: Como cliente, quero ver o que estou comprando ao lado do que preciso preencher para comprar sem rolar a tela toda.

**Why P1**: Hoje as telas de compra parecem de celular em uma tela grande. Atende RF-11 a RF-14.

**Acceptance Criteria**:

1. WHEN o cliente abre a página de um arranjo em 1280 px THEN o sistema SHALL mostrá-la como em `.specs/features/marca-da-loja/captures/arranjo-computador.png` (AD-065) `MARC-40`
2. WHEN o cliente abre a página de um arranjo em 390 px THEN o sistema SHALL mostrá-la como em `.specs/features/marca-da-loja/captures/arranjo-celular.png` (AD-065) `MARC-41`
3. WHEN o cliente abre o carrinho com itens em 1280 px THEN o sistema SHALL mostrá-lo como em `.specs/features/marca-da-loja/captures/carrinho-computador.png` (AD-065) `MARC-42`
4. WHEN o cliente abre o carrinho com itens em 390 px THEN o sistema SHALL mostrá-lo como em `.specs/features/marca-da-loja/captures/carrinho-celular.png` (AD-065) `MARC-43`
5. WHEN o cliente escolhe CEP atendido, dia e horário em 1280 px THEN o sistema SHALL mostrar a etapa como em `.specs/features/marca-da-loja/captures/entrega-e-horario-computador.png` (AD-065) `MARC-44`
6. WHEN o cliente escolhe CEP atendido, dia e horário em 390 px THEN o sistema SHALL mostrar a etapa como em `.specs/features/marca-da-loja/captures/entrega-e-horario-celular.png` (AD-065) `MARC-45`
7. WHEN o cliente abre a etapa "Seus dados" em 1280 px THEN o sistema SHALL mostrá-la como em `.specs/features/marca-da-loja/captures/dados-computador.png` (AD-065) `MARC-46`
8. WHEN o cliente abre a etapa "Seus dados" em 390 px THEN o sistema SHALL mostrá-la como em `.specs/features/marca-da-loja/captures/dados-celular.png` (AD-065) `MARC-47`
9. WHILE a janela tem 900 px ou mais, as telas de arranjo, carrinho com itens, horário, dados, pagamento, pedido confirmado e acompanhamento SHALL mostrar o conteúdo em duas colunas (AD-064) `MARC-48`
10. WHILE a janela tem menos de 900 px, essas telas SHALL mostrar o conteúdo em uma coluna, com o resumo depois do conteúdo (AD-064) `MARC-49`
11. WHILE a janela tem 900 px ou mais, as páginas de arranjo, carrinho, horário e dados SHALL mostrar o menu "Início", "Arranjos", "Horários" e "Contato" e o ícone do carrinho (AD-064) `MARC-50`
12. WHEN o cliente usa "Arranjos" no menu fora da página da loja THEN o sistema SHALL abrir a página da loja na seção "Nossos arranjos" (AD-064) `MARC-51`
13. WHILE a janela tem 900 px ou mais, o resumo das etapas de horário e de dados SHALL mostrar cada arranjo do carrinho com foto, nome, preço e se tem cartão (AD-064) `MARC-52`
14. WHEN um arranjo tem mais de uma unidade THEN o resumo SHALL mostrar a quantidade junto do nome, como "2 × Tulipas", e o preço multiplicado por ela (VITR-23) `MARC-53`
15. IF a foto de um arranjo do resumo não está disponível THEN o sistema SHALL mostrar um espaço neutro no lugar dela e manter nome e preço (ACOM-37) `MARC-54`
16. WHILE o cliente ainda não escolheu um horário, o resumo da etapa de horário SHALL mostrar os arranjos e o subtotal, sem dia, horário nem botão para seguir (HORA-37) `MARC-55`
17. WHILE a entrega está escolhida sem um CEP atendido, o resumo SHALL mostrar "Informe um CEP atendido para continuar." no lugar do botão (HORA-20) `MARC-56`
18. WHILE o carrinho está vazio, a etapa de horário SHALL mostrar "Escolher arranjos" no lugar do resumo (VITR-63, HORA-68) `MARC-57`
19. WHILE o carrinho está vazio, a página do carrinho SHALL mostrar o estado vazio atual em uma coluna, com o cabeçalho e a cor da loja (AD-064) `MARC-58`
20. WHEN o cliente aperta Enter em um campo da etapa "Seus dados" THEN o sistema SHALL enviar o formulário como o botão "Pagar com Pix" (RNF-07) `MARC-59`
21. WHEN o cliente percorre uma tela de duas colunas só com o teclado THEN o foco SHALL passar pelo conteúdo e depois pelo resumo (RNF-07) `MARC-60`
22. WHERE o cliente escolheu retirada, o resumo das etapas de horário e de dados SHALL mostrar "Retirada na loja" e não mostrar a linha "Entrega" (HORA-34) `MARC-81`

**Independent Test**: Fazer uma compra inteira em 1280 px e outra em 390 px.

---

### P1: Pagar e confirmar vendo o que comprei ⭐ MVP

**User Story**: Como cliente, quero ver os arranjos na hora de pagar para conferir o pedido antes do Pix.

**Why P1**: Hoje a tela de pagamento mostra só o total. Atende RF-16.

**Acceptance Criteria**:

1. WHILE o pedido está em `pending_payment`, a página de pagamento em 1280 px SHALL ser como em `.specs/features/marca-da-loja/captures/pagamento-computador.png` (AD-065) `MARC-61`
2. WHILE o pedido está em `pending_payment`, a página de pagamento em 390 px SHALL ser como em `.specs/features/marca-da-loja/captures/pagamento-celular.png` (AD-065) `MARC-62`
3. The resumo da página de pagamento SHALL mostrar o número do pedido, cada arranjo com foto, nome, quantidade e se tem cartão, o dia, o horário, o valor dos arranjos, a entrega e o total (AD-065) `MARC-63`
4. The resumo da página de pagamento SHALL usar os nomes e os valores gravados na compra, mesmo que o produto tenha mudado (RN-11) `MARC-64`
5. The página de pagamento SHALL não mostrar nem receber da api o texto do cartão, o endereço de entrega ou o telefone de quem recebe (RNF-06, ACOM-09) `MARC-65`
6. WHERE o pedido é para retirada, o resumo SHALL não mostrar a linha "Entrega" (PAGA-51) `MARC-66`
7. WHEN o pedido está em `expired` THEN a página de pagamento SHALL mostrar a mensagem atual em uma coluna, com o cabeçalho e a cor da loja e sem o resumo do pedido (PAGA-54) `MARC-67`
8. WHEN o pedido está em `confirmed` THEN a tela de pedido confirmado em 1280 px SHALL ser como em `.specs/features/marca-da-loja/captures/confirmado-computador.png` (AD-065) `MARC-68`
9. WHEN o pedido está em `confirmed` THEN a tela de pedido confirmado em 390 px SHALL ser como em `.specs/features/marca-da-loja/captures/confirmado-celular.png` (AD-065) `MARC-69`
10. The telas de pagamento, de pedido confirmado e de acompanhamento SHALL mostrar a logo ou o nome da loja sem link, sem menu e sem carrinho (AD-064) `MARC-70`
11. WHILE a loja está despublicada, as telas de pagamento, de pedido confirmado e de acompanhamento SHALL continuar com a logo e a cor da loja (RN-27, AD-015) `MARC-71`

**Independent Test**: Fazer um pedido com dois arranjos, ver os dois na tela de pagamento, simular o pagamento e ver a confirmação.

---

### P1: Acompanhar o pedido com a marca da loja ⭐ MVP

**User Story**: Como cliente, quero reconhecer a loja na página do pedido para confiar no link que recebi.

**Why P1**: É a página que o cliente reabre até a entrega. Atende RF-18.

**Acceptance Criteria**:

1. WHEN o cliente abre `/pedido/[token]` de um pedido em `in_preparation` em 1280 px THEN o sistema SHALL mostrar a página como em `.specs/features/marca-da-loja/captures/acompanhamento-computador.png` (AD-065) `MARC-72`
2. WHEN o cliente abre `/pedido/[token]` de um pedido em `in_preparation` em 390 px THEN o sistema SHALL mostrar a página como em `.specs/features/marca-da-loja/captures/acompanhamento-celular.png` (AD-065) `MARC-73`
3. WHERE o pedido é para entrega, o rodapé do acompanhamento SHALL não mostrar o endereço da loja (ACOM-07, ACOM-08) `MARC-74`

**Independent Test**: Abrir o link de uma entrega em preparo nos dois tamanhos.

---

## Edge Cases

- WHEN o nome da loja tem 80 caracteres e não há logo THEN o cabeçalho SHALL mostrar o nome sem rolagem horizontal e sem cobrir o menu ou o carrinho (CONF-39) `MARC-75`
- WHEN a logo é muito larga ou muito alta THEN o cabeçalho SHALL limitá-la a 48 px de altura e 240 px de largura, mantendo a proporção (AD-064) `MARC-76`
- The telas desta spec SHALL funcionar em 320, 390, 900, 1280 e 1920 px de largura, sem rolagem horizontal da página (RNF-07) `MARC-77`
- The telas desta spec SHALL não ter violação WCAG 2.2 AA no axe em 320, 390 e 1280 px (RNF-07) `MARC-78`
- The página da loja SHALL manter LCP de até 2,5 s no Lighthouse em perfil móvel, agora com a logo e sem a foto grande (RNF-08, VITR-56) `MARC-79`
- IF os dados de uma tela de `/loja/[slug]` não carregam THEN o sistema SHALL manter a mensagem de erro atual e a opção de tentar de novo (VITR-12) `MARC-80`

## Implicit-Requirement Dimensions

| Dimension | Coverage |
| --- | --- |
| Input validation & bounds | MARC-08, MARC-09, MARC-12, e as duas primeiras de "Edge Cases" |
| Failure / partial-failure states | MARC-10, MARC-20, logo ou foto que não carrega, e erro de carregamento em "Edge Cases" |
| Idempotency / retry / duplicate handling | CONF-04 continua valendo para "Salvar alterações" |
| Auth boundaries & rate limits | MARC-13, MARC-14. Limite de tentativas N/A because o RNF-05 cobre só login, recuperação de senha e checkout |
| Concurrency / ordering | N/A because a última gravação vale, como nos outros campos de Configurações |
| Data lifecycle / expiry | Logo trocada fica guardada, como as fotos de produto (ver "Out of Scope") |
| Observability | A recusa de um arquivo é registrada como a das fotos de produto, sem dados pessoais (RNF-06) |
| External-dependency failure | MARC-10, para o armazenamento de arquivos |
| State-transition integrity | N/A because nenhuma situação de pedido muda |

---

## Requirement Traceability

| Requirement ID | Story | Phase | Status |
| --- | --- | --- | --- |
| MARC-01 | P1: Dar à loja a própria marca | T9 | Pending |
| MARC-02 | P1: Dar à loja a própria marca | T8 | Pending |
| MARC-03 | P1: Dar à loja a própria marca | T8 | Pending |
| MARC-04 | P1: Dar à loja a própria marca | T7 | Pending |
| MARC-05 | P1: Dar à loja a própria marca | T2, T8 | Pending |
| MARC-06 | P1: Dar à loja a própria marca | T2, T8 | Pending |
| MARC-07 | P1: Dar à loja a própria marca | T12 | Pending |
| MARC-08 | P1: Dar à loja a própria marca | T8 | Pending |
| MARC-09 | P1: Dar à loja a própria marca | T8 | Pending |
| MARC-10 | P1: Dar à loja a própria marca | T8 | Pending |
| MARC-11 | P1: Dar à loja a própria marca | T8 | Pending |
| MARC-12 | P1: Dar à loja a própria marca | T2 | Pending |
| MARC-13 | P1: Dar à loja a própria marca | T2 | Pending |
| MARC-14 | P1: Dar à loja a própria marca | T2 | Pending |
| MARC-15 | P1: Dar à loja a própria marca | T7 | Pending |
| MARC-16 | P1: Dar à loja a própria marca | T6 | Pending |
| MARC-17 | P1: Dar à loja a própria marca | T2 | Pending |
| MARC-18 | P1: Encontrar a própria vitrine | T9 | Pending |
| MARC-19 | P1: Encontrar a própria vitrine | T9 | Pending |
| MARC-20 | P1: Encontrar a própria vitrine | T9 | Pending |
| MARC-21 | P1: Encontrar a própria vitrine | T9 | Pending |
| MARC-22 | P1: Encontrar a própria vitrine | T5, T10 | Pending |
| MARC-23 | P1: Encontrar a própria vitrine | T10 | Pending |
| MARC-24 | P1: Encontrar a própria vitrine | T5, T10 | Pending |
| MARC-25 | P1: Encontrar a própria vitrine | T10 | Pending |
| MARC-26 | P1: Ver a loja com a marca dela | T12 | Pending |
| MARC-27 | P1: Ver a loja com a marca dela | T12 | Pending |
| MARC-28 | P1: Ver a loja com a marca dela | T12 | Pending |
| MARC-29 | P1: Ver a loja com a marca dela | T11 | Pending |
| MARC-30 | P1: Ver a loja com a marca dela | T11 | Pending |
| MARC-31 | P1: Ver a loja com a marca dela | T11 | Pending |
| MARC-32 | P1: Ver a loja com a marca dela | T11 | Pending |
| MARC-33 | P1: Ver a loja com a marca dela | T11 | Pending |
| MARC-34 | P1: Ver a loja com a marca dela | T11 | Pending |
| MARC-35 | P1: Ver a loja com a marca dela | T21 | Pending |
| MARC-36 | P1: Ver a loja com a marca dela | T11, T20 | Pending |
| MARC-37 | P1: Ver a loja com a marca dela | T11 | Pending |
| MARC-38 | P1: Ver a loja com a marca dela | T3, T12 | Pending |
| MARC-39 | P1: Ver a loja com a marca dela | T12 | Pending |
| MARC-40 | P1: Comprar com conforto no computador | T13 | Pending |
| MARC-41 | P1: Comprar com conforto no computador | T13 | Pending |
| MARC-42 | P1: Comprar com conforto no computador | T14 | Pending |
| MARC-43 | P1: Comprar com conforto no computador | T14 | Pending |
| MARC-44 | P1: Comprar com conforto no computador | T16 | Pending |
| MARC-45 | P1: Comprar com conforto no computador | T16 | Pending |
| MARC-46 | P1: Comprar com conforto no computador | T17 | Pending |
| MARC-47 | P1: Comprar com conforto no computador | T17 | Pending |
| MARC-48 | P1: Comprar com conforto no computador | T21 | Pending |
| MARC-49 | P1: Comprar com conforto no computador | T21 | Pending |
| MARC-50 | P1: Comprar com conforto no computador | T11 | Pending |
| MARC-51 | P1: Comprar com conforto no computador | T11 | Pending |
| MARC-52 | P1: Comprar com conforto no computador | T16, T17 | Pending |
| MARC-53 | P1: Comprar com conforto no computador | T15 | Pending |
| MARC-54 | P1: Comprar com conforto no computador | T15 | Pending |
| MARC-55 | P1: Comprar com conforto no computador | T16 | Pending |
| MARC-56 | P1: Comprar com conforto no computador | T16 | Pending |
| MARC-57 | P1: Comprar com conforto no computador | T16 | Pending |
| MARC-58 | P1: Comprar com conforto no computador | T14 | Pending |
| MARC-59 | P1: Comprar com conforto no computador | T17 | Pending |
| MARC-60 | P1: Comprar com conforto no computador | T21 | Pending |
| MARC-61 | P1: Pagar e confirmar vendo o que comprei | T18 | Pending |
| MARC-62 | P1: Pagar e confirmar vendo o que comprei | T18 | Pending |
| MARC-63 | P1: Pagar e confirmar vendo o que comprei | T18 | Pending |
| MARC-64 | P1: Pagar e confirmar vendo o que comprei | T18 | Pending |
| MARC-65 | P1: Pagar e confirmar vendo o que comprei | T18 | Pending |
| MARC-66 | P1: Pagar e confirmar vendo o que comprei | T18 | Pending |
| MARC-67 | P1: Pagar e confirmar vendo o que comprei | T18 | Pending |
| MARC-68 | P1: Pagar e confirmar vendo o que comprei | T19 | Pending |
| MARC-69 | P1: Pagar e confirmar vendo o que comprei | T19 | Pending |
| MARC-70 | P1: Pagar e confirmar vendo o que comprei | T20 | Pending |
| MARC-71 | P1: Pagar e confirmar vendo o que comprei | T4, T20 | Pending |
| MARC-72 | P1: Acompanhar o pedido com a marca da loja | T20 | Pending |
| MARC-73 | P1: Acompanhar o pedido com a marca da loja | T20 | Pending |
| MARC-74 | P1: Acompanhar o pedido com a marca da loja | T20 | Pending |
| MARC-75 | Edge Cases | T11 | Pending |
| MARC-76 | Edge Cases | T11 | Pending |
| MARC-77 | Edge Cases | T21 | Pending |
| MARC-78 | Edge Cases | T21 | Pending |
| MARC-79 | Edge Cases | T12 | Pending |
| MARC-80 | Edge Cases | T12 | Pending |
| MARC-81 | P1: Comprar com conforto no computador | T16, T17 | Pending |

**Coverage:** 81 total, 81 mapped to tasks, 0 unmapped

---

## Differences from the source

| Source shows | Product shows | Confirmed |
| --- | --- | --- |
| Nada: as imagens foram feitas para esta spec | Igual às imagens, com a marca e os dados de cada loja | y - AD-065 |

## Sources

- `docs/product/REQUIREMENTS.md` - RF-05, RF-10, RF-11, RF-16, RF-18, RN-01, RN-11, RN-27, RNF-06, RNF-07, RNF-08
- `.specs/STATE.md` - AD-064 (marca da loja) e AD-065 (desenho e arranjos no pagamento)

- ![loja-computador](captures/loja-computador.png) - binding - página da loja, em 1280 px de largura
- ![loja-celular](captures/loja-celular.png) - binding - página da loja, em 390 px de largura
- ![arranjo-computador](captures/arranjo-computador.png) - binding - página do arranjo, em 1280 px de largura
- ![arranjo-celular](captures/arranjo-celular.png) - binding - página do arranjo, em 390 px de largura
- ![carrinho-computador](captures/carrinho-computador.png) - binding - carrinho com dois arranjos, em 1280 px de largura
- ![carrinho-celular](captures/carrinho-celular.png) - binding - carrinho com dois arranjos, em 390 px de largura
- ![entrega-e-horario-computador](captures/entrega-e-horario-computador.png) - binding - entrega, dia e horário escolhidos, em 1280 px de largura
- ![entrega-e-horario-celular](captures/entrega-e-horario-celular.png) - binding - entrega, dia e horário escolhidos, em 390 px de largura
- ![dados-computador](captures/dados-computador.png) - binding - dados do comprador e de quem recebe, em 1280 px de largura
- ![dados-celular](captures/dados-celular.png) - binding - dados do comprador e de quem recebe, em 390 px de largura
- ![pagamento-computador](captures/pagamento-computador.png) - binding - pagamento em espera, com os arranjos, em 1280 px de largura
- ![pagamento-celular](captures/pagamento-celular.png) - binding - pagamento em espera, com os arranjos, em 390 px de largura
- ![confirmado-computador](captures/confirmado-computador.png) - binding - pedido confirmado, em entrega, em 1280 px de largura
- ![confirmado-celular](captures/confirmado-celular.png) - binding - pedido confirmado, em entrega, em 390 px de largura
- ![acompanhamento-computador](captures/acompanhamento-computador.png) - binding - pedido em preparo, em entrega, em 1280 px de largura
- ![acompanhamento-celular](captures/acompanhamento-celular.png) - binding - pedido em preparo, em entrega, em 390 px de largura
- ![configuracoes-computador](captures/configuracoes-computador.png) - binding - Configurações com a aparência da vitrine e o link completo, em 1280 px de largura

---

## Success Criteria

- [ ] Duas lojas de teste, com logos e cores diferentes, fazem uma compra inteira sem mostrar a logo do Florize ao cliente.
- [ ] A compra inteira funciona em 1280 px e em 390 px, igual às imagens.
- [ ] Os testes de isolamento, de velocidade e de acessibilidade continuam passando.
