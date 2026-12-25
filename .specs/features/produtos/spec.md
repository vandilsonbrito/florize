# Produtos Specification

**Approved**: 2026-12-25 - user: "sim, pode criar os três terminais e aprovo a spec de produtos"

## Problem Statement

A loja precisa colocar seus arranjos à venda com foto, preço e descrição, e tirar um deles de venda no momento em que a flor acaba. Sem isso, o cliente compra algo que a equipe não consegue montar. Esta spec cobre o cadastro no painel; o que o cliente vê fica em `vitrine-e-carrinho`.

## Goals

- [ ] A pessoa com papel `owner` cadastra um arranjo com fotos e preço, e ele aparece na vitrine da loja publicada sem outro passo.
- [ ] Qualquer pessoa da equipe tira um arranjo de venda com um só controle, na lista.
- [ ] Nenhum pedido existente muda quando um produto é editado, fica indisponível ou é arquivado.

## Out of Scope

| Feature | Reason |
| --- | --- |
| Página da loja, página do produto e carrinho | Pertencem a `vitrine-e-carrinho` |
| Recusar o produto na criação do pedido e copiar nome e preço para o pedido | Pertencem a `checkout-e-reserva` (RN-11, RN-16). Esta spec define quando um produto está à venda |
| Menu do painel, sessão e tela de acesso negado | Pertencem a `cadastro-e-login` |
| Estoque de insumos e quantidade disponível por produto | Fora da v1.0 (PRD, seção 5). A disponibilidade é só ligada ou desligada |
| Lista de arquivados e restauração | O arquivamento é definitivo (AD-024, item 34) |
| Etapa própria para retirar a localização gravada na foto | Recusado pelo usuário (AD-024, item 42). Ela sai só como efeito da redução (PROD-82) |
| Guardar a foto original quando ela é reduzida | O sistema guarda só a versão reduzida (AD-040) |
| Apagar do armazenamento a foto removida ou não salva | Fica para antes do uso por lojas reais (AD-040) |
| Trocar a ordem das fotos ou a principal | Fora da v1.0 (AD-024, item 41) |
| Categorias, variações de tamanho, promoções | Nenhum requisito nem captura prevê |
| Apagar um produto do banco | Produtos são arquivados, nunca apagados (DATABASE_DESIGN, seção 1) |
| Como as fotos são servidas aos visitantes na AWS | Em aberto até a etapa 8 (C4_MODEL). Pertence a `publicacao-aws` |

---

## Situações de um produto

São duas informações diferentes, que não se substituem:

| Situação | O que significa | No painel | Na vitrine | Quem muda |
| --- | --- | --- | --- | --- |
| **À venda** | Interruptor ligado, com ao menos uma foto, não arquivado | Na lista, "Ligado" | Aparece e pode ser comprado | `owner` e `staff` |
| **Indisponível** | Interruptor desligado, não arquivado. Pausa: a flor acabou hoje | Na lista, "Desligado" | Não aparece | `owner` e `staff` |
| **Arquivado** | A loja não trabalha mais com o arranjo | Fora da lista e da busca | Não aparece | só `owner` |

Um produto sem foto está sempre indisponível. O arquivamento não tem volta.

---

## Assumptions & Open Questions

Decisões do usuário em 24/12/2026. "Item" é o número em `.specs/DETALHES-ACEITOS.md`, aceito pela AD-024.

| Assumption / decision | Chosen default | Rationale | Confirmed? |
| --- | --- | --- | --- |
| `staff` pode colocar um produto de volta à venda? | Sim, o interruptor funciona nos dois sentidos | Sem a volta, um toque errado só seria desfeito por `owner` | y - AD-024, item 33 |
| Um produto arquivado pode ser restaurado? | Não. O arquivamento pede confirmação e é definitivo | Quem quer pausar usa o interruptor | y - AD-024, item 34 |
| Um produto pode ficar à venda sem foto? | Não. Ele pode ser salvo, mas fica indisponível, inclusive quando a última foto é removida | A US-03 fala em arranjo "com foto e preço" | y - AD-024, item 35 |
| Limites de texto e preço | Nome até 80, descrição até 1.000, preço até R$ 10.000,00. Nomes repetidos são aceitos | Todo campo externo precisa de um limite | y - AD-024, item 40 |
| Trocar a foto principal ou a ordem das fotos | Não na v1.0. Vale a ordem de envio, e a primeira é a principal | A captura não desenha esse controle | y - AD-024, item 41 |
| Retirar da foto a localização (GPS) gravada pelo celular | **Recusado pelo usuário.** O sistema não retira a localização | Resposta do usuário: "não precisa tirar a loc das imgs". Risco aceito: uma foto tirada em casa pode revelar o endereço a quem baixar o arquivo. A redução da PROD-82 retira a localização das fotos grandes; as pequenas seguem com ela | y - AD-024, recusa do item 42 |
| Tamanho da foto guardada | O navegador reduz a foto antes do envio, até 1.600 pixels no maior lado. A original não fica guardada | Loja rápida (RNF-08) sem gasto no servidor. Opção 1A | y - AD-040 |
| Arquivo de foto removida ou não salva | Sai das telas e fica no armazenamento. Quem já tem o endereço ainda abre a foto | Evita uma tarefa que poderia apagar foto em uso. A limpeza vem antes do uso por lojas reais. Opção 2A | y - AD-040 |
| Descrição do produto | Opcional | Cadastro mais rápido; a US-03 pede só foto e preço. Opção 3A | y - AD-040 |
| Ordem da lista, busca, produto novo e salvamentos seguidos | Do mais novo ao mais antigo; busca ignora acentos e maiúsculas; produto novo começa ligado; vale o último salvamento | Mesma ordem da vitrine | y - AD-024, item 43 |

**Open questions:** none - all resolved or logged above

---

## User Stories

### P1: Cadastrar e editar um arranjo ⭐ MVP

**User Story**: Como `owner`, quero cadastrar arranjos com nome, descrição e preço para o cliente escolher. *(US-03, RF-06, RN-11)*

**Why P1**: Sem produto não há vitrine nem pedido.

**Acceptance Criteria**:

1. WHEN `owner` usa "Editar" em um produto THEN o sistema SHALL mostrar o formulário preenchido com os dados desse produto, como em `.specs/features/produtos/captures/painel-04b-produto-formulario.png`. (RF-06) `PROD-01`
2. WHEN `owner` usa "Novo produto" THEN o sistema SHALL mostrar o mesmo formulário com nome, descrição, preço e fotos vazios. (RF-06) `PROD-02`
3. WHEN `owner` usa "Salvar produto" com dados válidos em um produto novo THEN o sistema SHALL criar um único produto na loja da sessão e voltar à lista, com ele visível. (RF-06, RN-01) `PROD-03`
4. WHEN `owner` usa "Salvar produto" com dados válidos em um produto existente THEN o sistema SHALL gravar os dados novos e voltar à lista, com os valores atualizados. (RF-06) `PROD-04`
5. WHEN `owner` usa "Cancelar" no formulário THEN o sistema SHALL voltar à lista sem aplicar nenhuma mudança feita desde a abertura, incluindo fotos enviadas, fotos removidas e o interruptor. (RF-06) `PROD-05`
6. WHILE o formulário está aberto, WHEN `owner` muda o interruptor "À venda na loja" THEN o sistema SHALL aplicar a mudança só ao usar "Salvar produto". (RF-06) `PROD-06`
7. WHILE um salvamento está em andamento o sistema SHALL mostrar "Salvando" no botão e ignorar novos acionamentos dele. (RF-06) `PROD-07`
8. IF o mesmo salvamento de produto novo chega duas vezes, por clique duplo ou nova tentativa após queda de conexão, THEN o sistema SHALL manter um só produto. (RF-06) `PROD-08`
9. IF o nome está vazio ou só tem espaços THEN o sistema SHALL não salvar e mostrar, abaixo do campo, o que falta. (RF-06) `PROD-09`
10. IF o preço está vazio, não é um número, é menor que R$ 0,01, é maior que R$ 10.000,00 ou tem mais de duas casas decimais THEN o sistema SHALL não salvar e mostrar, abaixo do campo, como corrigir. (RF-06, RNF-10, AD-024 item 40) `PROD-10`
11. WHEN `owner` salva o preço "189,00" THEN o sistema SHALL guardar o inteiro 18900, em centavos. (RNF-10) `PROD-11`
12. IF o salvamento falha por erro do servidor ou queda de conexão THEN o sistema SHALL manter na tela tudo o que foi digitado, dizer que nada foi salvo e permitir tentar de novo. (RF-06) `PROD-12`
13. WHEN `owner` muda o preço ou o nome de um produto que já está em um pedido THEN o sistema SHALL manter nome, preço e total daquele pedido sem alteração. (RN-11) `PROD-13`
14. WHEN `owner` abre "Novo produto" THEN o sistema SHALL mostrar o interruptor "À venda na loja" em "Ligado". (AD-024 item 43) `PROD-67`
15. IF o nome tem mais de 80 caracteres THEN o sistema SHALL não salvar e dizer, abaixo do campo, que o limite é 80. (AD-024 item 40) `PROD-68`
16. IF a descrição tem mais de 1.000 caracteres THEN o sistema SHALL não salvar e dizer, abaixo do campo, que o limite é 1.000. (AD-024 item 40) `PROD-69`
17. WHEN o nome tem 80 caracteres, a descrição tem 1.000 e o preço é R$ 10.000,00 THEN o sistema SHALL salvar o produto. (AD-024 item 40) `PROD-70`
18. WHEN `owner` salva um produto com o mesmo nome de outro da loja THEN o sistema SHALL aceitar os dois. (AD-024 item 40) `PROD-71`
19. WHEN dois formulários do mesmo produto são salvos, um depois do outro, THEN o sistema SHALL manter nome, descrição, preço e fotos do último salvamento. (AD-024 item 43) `PROD-72`
20. WHEN `owner` salva um produto com a descrição vazia ou só com espaços THEN o sistema SHALL salvar o produto sem descrição. (AD-040) `PROD-81`

**Independent Test**: Entrar como `owner`, criar um produto, editar o preço, cancelar uma segunda edição e conferir a lista após cada passo.

---

### P1: Enviar e remover fotos ⭐ MVP

**User Story**: Como `owner`, quero enviar fotos do arranjo para o cliente ver o que vai receber. *(US-03, RF-06)*

**Why P1**: A foto é o que vende o arranjo, e a vitrine depende dela.

**Acceptance Criteria**:

1. WHEN `owner` usa "Enviar fotos" e escolhe um ou mais arquivos, ou os arrasta para essa área, THEN o sistema SHALL enviar cada um e mostrar seu nome e a porcentagem enviada. (RF-06) `PROD-14`
2. WHEN o envio de uma foto termina THEN o sistema SHALL mostrá-la no formulário, depois das que já existiam. (RF-06) `PROD-15`
3. The system SHALL marcar a primeira foto do produto, e só ela, com "Principal". (RF-06) `PROD-16`
4. WHEN `owner` usa "Remover foto" THEN o sistema SHALL tirar a foto do formulário. (RF-06) `PROD-17`
5. WHEN a foto principal é removida e há outras THEN o sistema SHALL passar "Principal" para a seguinte. (RF-06) `PROD-18`
6. WHEN o arquivo é JPG ou PNG e tem exatamente 10 MB THEN o sistema SHALL aceitá-lo. (AD-007) `PROD-19`
7. IF o arquivo passa de 10 MB THEN o sistema SHALL recusá-lo e dizer o nome do arquivo e o limite de 10 MB. (US-03, AD-007) `PROD-20`
8. IF o arquivo não é JPG nem PNG THEN o sistema SHALL recusá-lo com o nome e o motivo, no formato "tulipas.heic não é JPG nem PNG". (US-03, AD-007) `PROD-21`
9. IF o conteúdo do arquivo não é uma imagem JPG ou PNG, mesmo com extensão `.jpg` ou `.png`, THEN o sistema SHALL recusá-lo e não associá-lo a nenhum produto. (US-03) `PROD-22`
10. IF o envio levaria o produto a mais de 6 fotos THEN o sistema SHALL aceitar só até completar 6 e dizer quais arquivos ficaram de fora. (AD-007) `PROD-23`
11. IF um arquivo do grupo é recusado THEN o sistema SHALL continuar o envio dos demais. (RF-06) `PROD-24`
12. IF o envio de uma foto falha por queda de conexão ou indisponibilidade do armazenamento THEN o sistema SHALL dizer qual arquivo falhou, permitir tentar de novo e manter os outros campos e fotos do formulário. (RF-06) `PROD-25`
13. WHILE há foto sendo enviada o sistema SHALL impedir "Salvar produto" e dizer que o envio está em andamento. (RF-06) `PROD-26`
14. The system SHALL emitir a autorização temporária de envio só para `owner`, para um único arquivo e para a loja da sessão. (RN-01, C4_MODEL nível 2) `PROD-27`
15. IF a autorização de envio venceu ou é usada para um arquivo diferente do autorizado THEN o sistema SHALL recusar o envio. (RN-01) `PROD-28`
16. WHILE uma foto enviada não pertence a um produto salvo o sistema SHALL não mostrá-la na lista nem na vitrine. (RF-06) `PROD-29`
17. WHEN `owner` salva um produto sem nenhuma foto e com o interruptor ligado THEN o sistema SHALL salvar os dados, deixar o produto indisponível e dizer que ele precisa de uma foto para ficar à venda. (AD-024 item 35) `PROD-73`
18. WHEN `owner` remove a última foto de um produto à venda e usa "Salvar produto" THEN o sistema SHALL salvar, tirar o produto de venda e dizer que ele precisa de uma foto para voltar. (AD-024 item 35) `PROD-74`
19. WHEN `owner` põe uma foto em um produto indisponível e salva sem ligar o interruptor THEN o sistema SHALL mantê-lo indisponível. (AD-024 item 35) `PROD-75`
20. The system SHALL manter as fotos na ordem em que foram enviadas, sem oferecer troca de ordem nem de foto principal. (AD-024 item 41) `PROD-76`
21. WHEN o maior lado da foto escolhida passa de 1.600 pixels THEN o sistema SHALL reduzi-la no navegador, antes do envio, para 1.600 pixels no maior lado, com a mesma proporção, o mesmo formato e o mesmo lado para cima. (RNF-08, AD-040) `PROD-82`
22. WHEN o maior lado da foto escolhida tem até 1.600 pixels THEN o sistema SHALL enviá-la sem alteração. (AD-040) `PROD-83`
23. WHEN uma foto é removida de um produto salvo, ou enviada e não salva, THEN o sistema SHALL tirá-la das telas e manter o arquivo no armazenamento. (AD-040) `PROD-84`

**Independent Test**: No formulário, enviar de uma vez um JPG válido, um HEIC, um texto renomeado para `.jpg` e um arquivo acima do limite. Só o primeiro entra, e cada recusa tem nome e motivo.

---

### P1: Ver a lista e tirar um arranjo de venda ⭐ MVP

**User Story**: Como pessoa da equipe, quero marcar um arranjo como indisponível para não vender o que não dá para montar. *(US-03, RF-06, RN-16)*

**Why P1**: A capacidade não sabe se há flores; o interruptor é a proteção da loja (ADR 0004).

**Acceptance Criteria**:

1. WHEN `owner` abre "Produtos" THEN o sistema SHALL mostrar a lista como em `.specs/features/produtos/captures/painel-04a-produtos.png`. (RF-06) `PROD-30`
2. The system SHALL mostrar no topo o total de produtos não arquivados da loja e quantos estão à venda, sem mudar com a busca nem com a página. (RF-06) `PROD-31`
3. WHEN `owner` desliga o interruptor de um produto na lista THEN o sistema SHALL marcá-lo como indisponível na hora e mostrar "Desligado". (RF-06) `PROD-32`
4. WHEN `owner` ou `staff` liga o interruptor de um produto indisponível que tem ao menos uma foto THEN o sistema SHALL colocá-lo à venda na hora e mostrar "Ligado". (RF-06, AD-024 item 33) `PROD-33`
5. WHEN `staff` desliga o interruptor de um produto à venda THEN o sistema SHALL marcá-lo como indisponível na hora e mostrar "Desligado". (REQUIREMENTS seção 3) `PROD-34`
6. The system SHALL considerar um produto à venda somente se o interruptor estiver ligado, ele tiver ao menos uma foto e não estiver arquivado. (RN-16, AD-024 item 35) `PROD-35`
7. WHEN um produto que está em um pedido fica indisponível THEN o sistema SHALL manter o pedido e a situação dele sem alteração. (RN-11, RN-16) `PROD-36`
8. IF a mudança do interruptor falha THEN o sistema SHALL voltar o controle à posição anterior e dizer que a mudança não foi salva. (RF-06) `PROD-37`
9. IF duas pessoas pedem a mesma situação para o mesmo produto THEN o sistema SHALL aceitar as duas e manter a situação pedida. (RF-06) `PROD-38`
10. WHILE `owner` tem o formulário aberto, WHEN outra pessoa muda a disponibilidade do produto e `owner` salva com ao menos uma foto e sem ter mexido no interruptor, o sistema SHALL manter a disponibilidade definida pela outra pessoa. (RF-06, RN-16) `PROD-39`
11. IF `owner` ou `staff` liga o interruptor de um produto sem foto THEN o sistema SHALL recusar com 409, manter "Desligado" e dizer que o produto precisa de uma foto para ficar à venda. (AD-024 item 35) `PROD-77`
12. IF uma pessoa liga o interruptor no mesmo momento em que outra salva o produto sem fotos THEN o sistema SHALL terminar com o produto indisponível. (AD-024 item 35) `PROD-78`
13. The system SHALL listar os produtos do cadastrado mais recentemente ao mais antigo, inclusive no resultado da busca. (AD-024 item 43) `PROD-79`

**Independent Test**: Desligar um produto como `staff` e conferir que ele deixa de ser listado entre os produtos à venda daquela loja.

---

### P1: Limitar o que cada papel e cada loja acessa ⭐ MVP

**User Story**: Como `owner`, quero que só eu mude o catálogo da minha loja para evitar erro de preço e acesso alheio. *(RN-01, REQUIREMENTS seção 3)*

**Why P1**: Isolamento entre lojas é objetivo da v1.0.

**Acceptance Criteria**:

1. WHEN `staff` abre "Produtos" THEN o sistema SHALL mostrar a lista, a busca e os interruptores, sem "Novo produto", "Editar" nem opção de arquivar. (AD-010, REQUIREMENTS seção 3) `PROD-40`
2. IF `staff` abre o endereço do formulário de produto THEN o sistema SHALL mostrar a tela de acesso negado definida em `cadastro-e-login`, sem dados do formulário. (REQUIREMENTS seção 3) `PROD-41`
3. IF `staff` pede à API para criar, editar ou arquivar um produto, ou para enviar ou remover uma foto, THEN o sistema SHALL responder 403 e não mudar nada, mesmo que o produto não exista ou seja de outra loja. (REQUIREMENTS seção 3) `PROD-42`
4. IF alguém sem sessão válida chama qualquer operação de produtos do painel THEN o sistema SHALL responder 401. (RF-02) `PROD-43`
5. IF uma pessoa com o papel exigido pede para ver, editar, arquivar, mudar a disponibilidade ou enviar foto de um produto de outra loja THEN o sistema SHALL responder o mesmo 404 de um produto inexistente e não mudar nada. (RN-01) `PROD-44`
6. IF a requisição informa uma loja no corpo THEN o sistema SHALL usar somente a loja da sessão. (RN-01, ADR 0003) `PROD-45`
7. IF o vínculo da pessoa com a loja foi revogado THEN o sistema SHALL responder 403 a qualquer operação de produtos, antes de procurar o produto. (RN-01) `PROD-80`

**Independent Test**: Com duas lojas, repetir cada operação usando a sessão da loja A e o identificador de um produto da loja B: todas respondem 404.

---

### P2: Arquivar um arranjo

**User Story**: Como `owner`, quero arquivar um arranjo que não vendo mais para manter a lista limpa sem perder os pedidos antigos. *(RF-06, RN-16)*

**Why P2**: É obrigatório na v1.0, mas a loja já consegue vender e pausar sem ele. Não tem captura (AD-010).

**Acceptance Criteria**:

1. WHEN `owner` pede para arquivar um produto a partir do formulário dele THEN o sistema SHALL abrir uma confirmação que cita o nome do produto e diz que ele sai da lista e da vitrine, que os pedidos existentes continuam e que não dá para desfazer. (RF-06, AD-024 item 34) `PROD-46`
2. WHEN `owner` confirma o arquivamento THEN o sistema SHALL arquivar o produto e voltar à lista, sem ele. (RF-06) `PROD-47`
3. WHEN `owner` desiste da confirmação, pelo botão ou por Esc, THEN o sistema SHALL fechar a janela sem arquivar. (RF-06) `PROD-48`
4. The system SHALL excluir produtos arquivados da lista, da busca e das contagens do painel. (RF-06) `PROD-49`
5. WHEN um produto que está em pedidos é arquivado THEN o sistema SHALL manter nos pedidos o nome, o preço e a foto do produto. (RN-11) `PROD-50`
6. IF uma tela antiga tenta editar ou ligar um produto já arquivado THEN o sistema SHALL recusar com 409, não mudar nada e dizer que o produto foi arquivado. (RF-06) `PROD-51`
7. IF o mesmo arquivamento é pedido duas vezes THEN o sistema SHALL responder com sucesso às duas e manter a data do primeiro. (RF-06) `PROD-52`

**Independent Test**: Arquivar um produto com pedido e conferir a lista, a busca e o pedido.

---

### P2: Buscar e percorrer a lista

**User Story**: Como pessoa da equipe, quero achar um arranjo pelo nome para agir rápido no meio da produção. *(RF-06, AD-009)*

**Why P2**: Só faz falta quando o catálogo cresce.

**Acceptance Criteria**:

1. WHEN a pessoa digita em "Buscar produto" THEN o sistema SHALL mostrar só os produtos não arquivados cujo nome contém o texto digitado, em qualquer posição, sem diferenciar acentos nem maiúsculas. (RF-06, AD-009, AD-024 item 43) `PROD-53`
2. WHEN a pessoa limpa a busca THEN o sistema SHALL mostrar de novo a lista completa, na primeira página. (RF-06) `PROD-54`
3. IF nenhum produto corresponde à busca THEN o sistema SHALL dizer que nada foi encontrado para o texto digitado e permitir limpar a busca. (RF-06) `PROD-55`
4. WHEN a lista ou o resultado da busca tem mais de 20 produtos THEN o sistema SHALL mostrar 20 por página e permitir ir à página anterior e à seguinte. (AD-007, RNF-03) `PROD-56`
5. WHEN há 20 produtos ou menos THEN o sistema SHALL não mostrar o controle de páginas. (AD-007) `PROD-57`
6. IF a API recebe um pedido de mais de 100 produtos por página THEN o sistema SHALL devolver no máximo 100. (RNF-03) `PROD-58`

**Independent Test**: Com 21 produtos, conferir 20 na primeira página, 1 na segunda e a busca trazendo um item da segunda.

---

## Edge Cases

- WHEN a loja ainda não tem produtos THEN o sistema SHALL dizer que não há arranjos cadastrados e oferecer "Novo produto" somente a `owner`. `PROD-59`
- WHILE a lista carrega o sistema SHALL mostrar blocos no formato da tabela, sem texto de erro nem de lista vazia. `PROD-60`
- IF a lista não carrega THEN o sistema SHALL dizer que não foi possível carregar os produtos e oferecer "Tentar de novo". `PROD-61`
- WHILE a janela é mais estreita que a tabela o sistema SHALL rolar a tabela na horizontal dentro do próprio espaço, sem rolagem horizontal da página. `PROD-62`
- IF nome ou descrição contém marcação HTML THEN o sistema SHALL mostrá-la como texto, sem executá-la. `PROD-63`
- WHEN um produto não tem foto THEN o sistema SHALL mostrar na lista um espaço neutro no lugar dela e 0 em "Fotos". `PROD-64`
- The system SHALL registrar criação, edição, arquivamento, mudança de disponibilidade e recusa de foto em log estruturado com ID de correlação, sem a autorização de envio no texto. (RNF-06) `PROD-65`
- The system SHALL passar no axe, sem violações de nível AA, na lista e no formulário, com todos os controles operáveis por teclado. (RNF-07) `PROD-66`

---

## Implicit-Requirement Dimensions

| Dimension | Where it is covered |
| --- | --- |
| Input validation & bounds | PROD-09, PROD-10, PROD-20 a PROD-23, PROD-63, PROD-68 a PROD-70, PROD-81 a PROD-83. O número exato de bytes de "10 MB" é escolha do Design, com o mesmo valor na tela e no servidor |
| Failure / partial-failure states | PROD-12, PROD-24, PROD-25, PROD-37, PROD-61 |
| Idempotency / retry / duplicate handling | PROD-07, PROD-08, PROD-38, PROD-52 |
| Auth boundaries & rate limits | PROD-27, PROD-40 a PROD-45, PROD-80. Limite de tentativas: N/A because o RNF-05 só o exige em login, recuperação de senha e checkout |
| Concurrency / ordering | PROD-39, PROD-51, PROD-72, PROD-78 |
| Data lifecycle / expiry | PROD-28, PROD-29, PROD-50, PROD-84. A limpeza dos arquivos sem uso vem antes do uso por lojas reais (AD-040) |
| Observability | PROD-65 |
| External-dependency failure | PROD-25 (armazenamento de fotos) |
| State-transition integrity | PROD-35, PROD-46, PROD-49, PROD-51, PROD-73 a PROD-75, PROD-77 |

## Dependencies

- `design-system`: componentes.
- `fundacao`: banco com isolamento por loja e armazenamento de fotos local.
- `cadastro-e-login`: sessão, papéis, loja da sessão, menu e tela de acesso negado.
- `vitrine-e-carrinho` e `checkout-e-reserva` usam a definição de "à venda" de PROD-35.
- `acompanhamento` e `pedidos-do-dia` mostram a foto do produto de um pedido, inclusive depois de arquivado (PROD-50).

---

## Requirement Traceability

| Requirement ID | Story | Phase | Status |
| --- | --- | --- | --- |
| PROD-01 | P1: Cadastrar e editar um arranjo | T19 | Implementing |
| PROD-02 | P1: Cadastrar e editar um arranjo | T19 | Implementing |
| PROD-03 | P1: Cadastrar e editar um arranjo | T6, T19, T21 | Implementing |
| PROD-04 | P1: Cadastrar e editar um arranjo | T7, T19, T21 | Implementing |
| PROD-05 | P1: Cadastrar e editar um arranjo | T19, T21 | Implementing |
| PROD-06 | P1: Cadastrar e editar um arranjo | T19 | Implementing |
| PROD-07 | P1: Cadastrar e editar um arranjo | T19 | Implementing |
| PROD-08 | P1: Cadastrar e editar um arranjo | T6, T19 | Implementing |
| PROD-09 | P1: Cadastrar e editar um arranjo | T5, T19 | Implementing |
| PROD-10 | P1: Cadastrar e editar um arranjo | T5, T15, T19 | Implementing |
| PROD-11 | P1: Cadastrar e editar um arranjo | T5, T6, T15 | Implementing |
| PROD-12 | P1: Cadastrar e editar um arranjo | T19 | Implementing |
| PROD-13 | P1: Cadastrar e editar um arranjo | T7 | Implementing |
| PROD-14 | P1: Enviar e remover fotos | T18, T21, T23 | Implementing |
| PROD-15 | P1: Enviar e remover fotos | T18, T21 | Implementing |
| PROD-16 | P1: Enviar e remover fotos | T18 | Implementing |
| PROD-17 | P1: Enviar e remover fotos | T18 | Implementing |
| PROD-18 | P1: Enviar e remover fotos | T18 | Implementing |
| PROD-19 | P1: Enviar e remover fotos | T3, T4, T18 | Implementing |
| PROD-20 | P1: Enviar e remover fotos | T4, T18 | Implementing |
| PROD-21 | P1: Enviar e remover fotos | T4, T16 | Implementing |
| PROD-22 | P1: Enviar e remover fotos | T6, T16 | Implementing |
| PROD-23 | P1: Enviar e remover fotos | T5, T17, T18 | Implementing |
| PROD-24 | P1: Enviar e remover fotos | T18 | Implementing |
| PROD-25 | P1: Enviar e remover fotos | T3, T17, T18 | Implementing |
| PROD-26 | P1: Enviar e remover fotos | T18, T19 | Implementing |
| PROD-27 | P1: Enviar e remover fotos | T2, T4 | Implementing |
| PROD-28 | P1: Enviar e remover fotos | T3, T4 | Implementing |
| PROD-29 | P1: Enviar e remover fotos | T6 | Implementing |
| PROD-30 | P1: Ver a lista e tirar um arranjo de venda | T12 | Implementing |
| PROD-31 | P1: Ver a lista e tirar um arranjo de venda | T8, T12 | Implementing |
| PROD-32 | P1: Ver a lista e tirar um arranjo de venda | T9, T14 | Implementing |
| PROD-33 | P1: Ver a lista e tirar um arranjo de venda | T9, T14 | Implementing |
| PROD-34 | P1: Ver a lista e tirar um arranjo de venda | T9, T14, T21 | Implementing |
| PROD-35 | P1: Ver a lista e tirar um arranjo de venda | T1, T6 | Implementing |
| PROD-36 | P1: Ver a lista e tirar um arranjo de venda | T9 | Implementing |
| PROD-37 | P1: Ver a lista e tirar um arranjo de venda | T14 | Implementing |
| PROD-38 | P1: Ver a lista e tirar um arranjo de venda | T9 | Implementing |
| PROD-39 | P1: Ver a lista e tirar um arranjo de venda | T7, T19 | Implementing |
| PROD-40 | P1: Limitar o que cada papel e cada loja acessa | T12 | Implementing |
| PROD-41 | P1: Limitar o que cada papel e cada loja acessa | T19 | Implementing |
| PROD-42 | P1: Limitar o que cada papel e cada loja acessa | T11 | Implementing |
| PROD-43 | P1: Limitar o que cada papel e cada loja acessa | T11 | Implementing |
| PROD-44 | P1: Limitar o que cada papel e cada loja acessa | T1, T11 | Implementing |
| PROD-45 | P1: Limitar o que cada papel e cada loja acessa | T6, T11 | Implementing |
| PROD-46 | P2: Arquivar um arranjo | T20 | Implementing |
| PROD-47 | P2: Arquivar um arranjo | T10, T20, T21 | Implementing |
| PROD-48 | P2: Arquivar um arranjo | T20 | Implementing |
| PROD-49 | P2: Arquivar um arranjo | T8, T10 | Implementing |
| PROD-50 | P2: Arquivar um arranjo | T1, T10 | Implementing |
| PROD-51 | P2: Arquivar um arranjo | T7, T9, T10, T19, T20 | Implementing |
| PROD-52 | P2: Arquivar um arranjo | T10 | Implementing |
| PROD-53 | P2: Buscar e percorrer a lista | T8, T13 | Implementing |
| PROD-54 | P2: Buscar e percorrer a lista | T13 | Implementing |
| PROD-55 | P2: Buscar e percorrer a lista | T13 | Implementing |
| PROD-56 | P2: Buscar e percorrer a lista | T8, T13 | Implementing |
| PROD-57 | P2: Buscar e percorrer a lista | T12, T13 | Implementing |
| PROD-58 | P2: Buscar e percorrer a lista | T8 | Implementing |
| PROD-59 | Edge Cases | T12 | Implementing |
| PROD-60 | Edge Cases | T12 | Implementing |
| PROD-61 | Edge Cases | T12 | Implementing |
| PROD-62 | Edge Cases | T12 | Implementing |
| PROD-63 | Edge Cases | T12 | Implementing |
| PROD-64 | Edge Cases | T8, T12 | Implementing |
| PROD-65 | Edge Cases | T4, T11 | Implementing |
| PROD-66 | Edge Cases | T22 | Implementing |
| PROD-67 | P1: Cadastrar e editar um arranjo | T6, T19 | Implementing |
| PROD-68 | P1: Cadastrar e editar um arranjo | T5, T19 | Implementing |
| PROD-69 | P1: Cadastrar e editar um arranjo | T5, T19 | Implementing |
| PROD-70 | P1: Cadastrar e editar um arranjo | T1, T5 | Implementing |
| PROD-71 | P1: Cadastrar e editar um arranjo | T6 | Implementing |
| PROD-72 | P1: Cadastrar e editar um arranjo | T7, T19 | Implementing |
| PROD-73 | P1: Enviar e remover fotos | T6, T19 | Implementing |
| PROD-74 | P1: Enviar e remover fotos | T7, T19 | Implementing |
| PROD-75 | P1: Enviar e remover fotos | T7 | Implementing |
| PROD-76 | P1: Enviar e remover fotos | T1, T6, T19 | Implementing |
| PROD-77 | P1: Ver a lista e tirar um arranjo de venda | T9, T14 | Implementing |
| PROD-78 | P1: Ver a lista e tirar um arranjo de venda | T9 | Implementing |
| PROD-79 | P1: Ver a lista e tirar um arranjo de venda | T8 | Implementing |
| PROD-80 | P1: Limitar o que cada papel e cada loja acessa | T11 | Implementing |
| PROD-81 | P1: Cadastrar e editar um arranjo | T5 | Implementing |
| PROD-82 | P1: Enviar e remover fotos | T16 | Implementing |
| PROD-83 | P1: Enviar e remover fotos | T16 | Implementing |
| PROD-84 | P1: Enviar e remover fotos | T7, T21 | Implementing |

**Coverage:** 84 total, 84 mapped to tasks, 0 unmapped

---

## Differences from the source

| Source shows | Product shows | Confirmed |
| --- | --- | --- |
| `painel-04a-produtos` e `painel-04b-produto-formulario`: "dona" ao lado do nome da pessoa no menu | "Dona ou dono", feito em `cadastro-e-login` | y - AD-024 (item 1) |
| `painel-04a-produtos` e `painel-04b-produto-formulario`: menu sem opção de sair | Botão "Sair" junto do nome da loja e da pessoa, feito em `cadastro-e-login` | y - AD-024 (item 2) |

O que as capturas não desenham (arquivar, visão de `staff`, paginação, produto sem foto, estados de carregamento, vazio e erro) está nos critérios, conforme a AD-010.

## Sources

- `docs/product/REQUIREMENTS.md` - RF-06, RN-01, RN-11, RN-16, RNF-03, RNF-06, RNF-07, RNF-10, permissões e limites
- `docs/product/USER_STORIES.md` - US-03
- `.specs/STATE.md` - AD-007 (limites), AD-009 (busca por nome), AD-010 (telas sem imagem), AD-024 (itens 1, 2, 33 a 35 e 40 a 43), AD-040 (fotos e descrição)
- `docs/architecture/C4_MODEL.md` e `ADR/0003-multi-tenancy.md` - envio direto da foto e isolamento por loja
- `docs/design/design-system/componentes/` - EnvioDeFotos, Interruptor, Janela, Paginacao, Tabela, Campo, MenuDoPainel
- ![painel-04a-produtos](captures/painel-04a-produtos.png) - binding - lista de produtos com busca, preço, número de fotos, interruptor e "Editar", vista por `owner`
- ![painel-04b-produto-formulario](captures/painel-04b-produto-formulario.png) - binding - formulário de edição com nome, descrição, preço, interruptor e fotos

---

## Success Criteria

- [ ] Uma pessoa com papel `owner` cadastra um arranjo com 3 fotos sem sair do formulário.
- [ ] Todos os testes de acesso cruzado de produtos e fotos respondem 404.
- [ ] Nenhum pedido muda de valor nos testes que editam, desligam e arquivam o produto comprado.
