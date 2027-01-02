# Vitrine e carrinho Specification

**Approved**: 2026-12-25 - user: "aprovo a spec da vitrine-e-carrinho, pode seguir"

## Problem Statement

O cliente precisa conhecer os arranjos de uma floricultura e montar o pedido pelo celular, sem criar conta. Hoje ele depende de conversar com a loja para saber o que há e quanto custa. Esta spec cobre a página da loja, a página do produto e o carrinho, até o toque que leva à escolha do horário.

## Goals

- [ ] Um visitante de uma loja publicada vê os arranjos à venda, abre um deles e o coloca no carrinho sem fazer login.
- [ ] O carrinho continua igual depois de recarregar a página ou fechar e abrir o navegador.
- [ ] Uma loja não publicada não revela que existe.

## Out of Scope

| Feature | Reason |
| --- | --- |
| Cálculo e texto de "Próxima vaga" | Pertence a `escolha-de-horario`, na etapa 4 (AD-009). A captura a desenha e esta spec só reserva o lugar dela |
| Entrega ou retirada, CEP, dia e horário | Pertencem a `escolha-de-horario` |
| Criação do pedido, conferência final de preço e reserva | Pertencem a `checkout-e-reserva` (RN-11, RN-16) |
| Cadastro de produtos e definição de "à venda" | Pertencem a `produtos` |
| Publicar a loja, telefone e endereço | Pertencem a `configuracao-da-loja` |
| Logo e cor próprias da loja | Fora da v1.0 (AD-002) |
| Ranking de mais vendidos, busca e filtro na vitrine | Fora da v1.0 (AD-009); nenhuma captura prevê busca na vitrine |
| Conta do cliente e carrinho entre aparelhos | Fora da v1.0 (PRD, seção 5). O carrinho vive no navegador (RF-12) |

---

## Assumptions & Open Questions

Decisões do usuário em 24/12/2026. "Item" é o número em `.specs/DETALHES-ACEITOS.md`, aceito pela AD-024.

| Assumption / decision | Chosen default | Rationale | Confirmed? |
| --- | --- | --- | --- |
| O que o carrinho mostra quando um item ficou indisponível ou mudou de preço | Confere com o servidor ao abrir, mostra o preço antigo e o novo, e exige remover o indisponível para seguir | O cliente nunca paga um valor que não viu | y - AD-016 |
| Vitrine de uma loja despublicada | Página da loja, produto e carrinho respondem 404. Pagamento em andamento e acompanhamento continuam | Quem já comprou não perde o pedido | y - AD-015 |
| "Ver horários" e "Horários" com o carrinho vazio | Mostram horários para 1 arranjo, sem seguir adiante | A tela de horários precisa de uma quantidade | y - AD-024, item 36 |
| Horário de funcionamento no rodapé | Sai | Não existe no sistema, e a agenda é de produção | y - AD-024, item 4 |
| Endereço no rodapé | Só com a retirada ligada | Pode ser a casa da pessoa | y - AD-024, item 5 |
| "Contato" no menu do computador | Abre o WhatsApp da loja | Mesmo canal de "Falar com a loja" (AD-003) | y - AD-024, item 6 |
| Foto grande e frases do topo | Iguais em todas as lojas. A autorização de uso da foto do buquê está confirmada | Não há campo para isso. Resposta do usuário: "tenho autorização da foto" | y - AD-024, item 7 |
| Quantos arranjos a página mostra de início | 24, com "Ver mais arranjos" | 24 fecha linhas de 2 e de 3 colunas | y - AD-024, item 37 |
| Mensagem do cartão com quantidade 2 ou mais | Um cartão igual em cada arranjo. Mensagens diferentes ficam em linhas separadas | A mensagem é guardada por item, e o item tem quantidade | y - AD-024, item 38 |
| Mudar a mensagem de um item do carrinho | "Editar cartão" abre a página do produto com os dados do item e atualiza a mesma linha | O protótipo já leva "Escrever cartão" à página do produto | y - AD-024, item 8 |
| Destinos dos botões, sugestões, aviso rosa e prazo do carrinho | "Comprar flores" e "Arranjos" levam a "Nossos arranjos"; "Início", ao topo. O carrinho vazio sugere os 2 mais novos. O aviso some com 1 arranjo. O carrinho não vence | Comportamentos pequenos, fechados juntos | y - AD-024, item 39 |
| Tela de entrega e horário, até `escolha-de-horario` existir | Uma página simples diz que a etapa ainda não está disponível | A vitrine fica pronta antes da agenda, e a primeira publicação só vem depois das duas | y - usuário, 25/12/2026: "aprovo a spec da vitrine-e-carrinho, pode seguir" |
| Endereço no rodapé, até `areas-de-entrega` existir | Não aparece, com a retirada ligada ou não | Hoje a loja não consegue desligar a retirada, e o endereço pode ser a casa da pessoa | y - usuário, 25/12/2026: "aprovo a spec da vitrine-e-carrinho, pode seguir" |
| Contato com a loja no celular, que não tem o menu do computador | Link "Falar com a loja" no rodapé, nos dois tamanhos | Sem ele, quem está no celular só acharia o WhatsApp nas telas do pedido | y - AD-045 |

**Open questions:** none - all resolved or logged above

---

## User Stories

### P1: Conhecer os arranjos da loja ⭐ MVP

**User Story**: Como cliente, quero abrir o endereço da loja e ver os arranjos à venda para escolher um presente. *(US-06, RF-10)*

**Why P1**: É a entrada de toda compra.

**Acceptance Criteria**:

1. WHEN alguém abre `/loja/[slug]` de uma loja publicada em uma tela de 390 px THEN o sistema SHALL mostrar a página da loja como em `.specs/features/vitrine-e-carrinho/captures/vitrine-01-loja-celular.png`, com as diferenças listadas nesta spec. (RF-10) `VITR-01` Substituído por MARC-27 (marca-da-loja).
2. WHEN alguém abre `/loja/[slug]` de uma loja publicada em uma tela de 1280 px THEN o sistema SHALL mostrar a página da loja como em `.specs/features/vitrine-e-carrinho/captures/vitrine-01-loja-computador.png`, com as diferenças listadas nesta spec. (RF-10) `VITR-02` Substituído por MARC-26 (marca-da-loja).
3. The system SHALL mostrar os produtos à venda em uma seção com o título "Nossos arranjos", do cadastrado mais recentemente ao mais antigo. (AD-009) `VITR-03`
4. The system SHALL mostrar em cada arranjo a foto principal, o nome e o preço atual, no formato "R$ 189,00". (RF-10) `VITR-04`
5. The system SHALL omitir da página da loja todo produto indisponível ou arquivado. (RN-16) `VITR-05`
6. WHEN o cliente toca em qualquer parte do cartão de um arranjo THEN o sistema SHALL abrir a página desse produto. (RF-11) `VITR-06`
7. The system SHALL mostrar o nome da loja em texto na página da loja, no celular e no computador, e usar a logo e a cor do Florize. (AD-002) `VITR-07` Substituído por MARC-29 a MARC-35 (marca-da-loja).
8. WHILE há itens no carrinho desta loja o sistema SHALL mostrar no ícone do carrinho a soma das quantidades. (RF-12) `VITR-08`
9. WHEN o cliente toca no ícone do carrinho THEN o sistema SHALL abrir o carrinho desta loja. (RF-12) `VITR-09`
10. WHILE os arranjos carregam o sistema SHALL mostrar o cabeçalho, o topo e o rodapé da loja já prontos e, no lugar da lista, os blocos de `.specs/features/vitrine-e-carrinho/captures/estado-vitrine-carregando.png`, com as diferenças listadas nesta spec, anunciados a leitores de tela como "Carregando os arranjos". (RF-10, AD-046) `VITR-10`
11. WHEN a loja publicada não tem nenhum produto à venda THEN o sistema SHALL dizer que ainda não há arranjos à venda, no lugar da lista. (RF-10) `VITR-11`
12. IF os arranjos não carregam THEN o sistema SHALL dizer que não foi possível carregar, informar que o carrinho está salvo e oferecer "Tentar de novo". (RF-10) `VITR-12`
13. WHEN a loja tem mais de 24 produtos à venda THEN o sistema SHALL mostrar os 24 mais novos e o botão "Ver mais arranjos". (AD-024 item 37, RNF-03) `VITR-57`
14. WHEN o cliente usa "Ver mais arranjos" THEN o sistema SHALL acrescentar até 24 arranjos seguintes abaixo dos que já estão na tela, sem repetir nenhum. (AD-024 item 37) `VITR-58`
15. WHEN não há mais arranjos a mostrar THEN o sistema SHALL esconder "Ver mais arranjos". (AD-024 item 37) `VITR-59`
16. IF "Ver mais arranjos" falha THEN o sistema SHALL manter os arranjos já mostrados, dizer que não foi possível carregar mais e permitir tentar de novo. (AD-024 item 37) `VITR-60`
17. WHEN o cliente usa "Comprar flores" ou "Arranjos" THEN o sistema SHALL levá-lo à seção "Nossos arranjos". (AD-024 item 39) `VITR-61`
18. WHEN o cliente usa "Início" THEN o sistema SHALL levá-lo ao topo da página da loja. (AD-024 item 39) `VITR-62`
19. WHILE o carrinho está vazio, WHEN o cliente usa "Ver horários" ou "Horários" o sistema SHALL abrir a tela de `escolha-de-horario` só para consulta, com 1 arranjo e sem seguir para os dados. (AD-024 item 36) `VITR-63`
20. WHILE há itens no carrinho, WHEN o cliente usa "Ver horários" ou "Horários" o sistema SHALL abrir a tela de `escolha-de-horario` com a quantidade total do carrinho. (RF-13) `VITR-64`
21. WHEN o cliente usa "Contato" THEN o sistema SHALL abrir uma conversa no WhatsApp com o telefone da loja, sem número de pedido. (AD-003, AD-024 item 6) `VITR-65`
22. WHILE a loja não tem como ligar ou desligar a retirada, o que chega com `areas-de-entrega`, o sistema SHALL não mostrar o endereço da loja no rodapé. (AD-024 item 5) `VITR-66`
23. WHILE a retirada está desligada o sistema SHALL não mostrar o endereço da loja no rodapé nem devolvê-lo na consulta pública da página. (AD-024 item 5) `VITR-67`
24. The system SHALL não mostrar horário de funcionamento no rodapé. (AD-024 item 4) `VITR-68`
25. The system SHALL usar a mesma foto grande, o título "Flores na hora que você marcar." e o mesmo texto de apoio em todas as lojas. (AD-024 item 7) `VITR-69` Substituído por MARC-28 (marca-da-loja).
26. The system SHALL mostrar no rodapé da página da loja, no celular e no computador, o link "Falar com a loja", que abre uma conversa no WhatsApp com o telefone da loja, sem número de pedido. (AD-003, AD-045) `VITR-94`

**Independent Test**: Publicar uma loja com 3 produtos à venda, 1 indisponível e 1 arquivado: a página mostra 3, na ordem do mais novo ao mais antigo.

---

### P1: Não revelar o que não é público ⭐ MVP

**User Story**: Como `owner`, quero que minha loja só apareça depois de publicada para configurá-la com calma. *(US-06, RN-01)*

**Why P1**: É critério de aceite da US-06 e parte do isolamento entre lojas.

**Acceptance Criteria**:

1. IF alguém abre a página da loja, de um produto ou do carrinho de uma loja não publicada THEN o sistema SHALL responder 404 com a página não encontrada. (US-06, RN-27) `VITR-13`
2. IF o endereço de loja não existe THEN o sistema SHALL responder 404 com a mesma página, sem diferença visível em relação à loja não publicada. (US-06, RN-01) `VITR-14`
3. IF alguém abre a página de um produto de outra loja pelo endereço desta THEN o sistema SHALL responder 404. (RN-01) `VITR-15`
4. IF alguém abre a página de um produto indisponível, arquivado ou inexistente THEN o sistema SHALL responder 404 e oferecer um caminho para os arranjos da loja publicada. (RN-16, captura `painel-04b-produto-formulario` de `produtos`: "Desligado, some da vitrine sem apagar pedidos.") `VITR-16`
5. The system SHALL definir a loja da vitrine somente pelo endereço da página, ignorando qualquer loja informada no corpo da requisição. (ADR 0003) `VITR-17`
6. The system SHALL devolver nas consultas públicas de produto só o identificador, o nome, a descrição, o preço e as fotos. (RN-01) `VITR-18`
7. WHEN alguém abre o endereço online antigo de uma loja que trocou de endereço, e nenhuma outra loja o usa, THEN o sistema SHALL responder 404, sem redirecionar nem citar o endereço novo. (AD-024 item 23, par da CONF-43) `VITR-70`
8. WHILE a loja não está publicada o sistema SHALL continuar abrindo as páginas de pagamento e de acompanhamento de pedidos já feitos, definidas em `pagamento-asaas` e `acompanhamento`. (RN-27, AD-015) `VITR-71`

**Independent Test**: Abrir a mesma loja antes e depois de publicar, e abrir um produto da loja B pelo endereço da loja A.

---

### P1: Ver um arranjo e colocá-lo no carrinho ⭐ MVP

**User Story**: Como cliente, quero ver as fotos do arranjo, escolher a quantidade e escrever o cartão para montar o presente. *(US-06, RF-11, RF-12)*

**Why P1**: Sem isso não há o que comprar.

**Acceptance Criteria**:

1. WHEN o cliente abre a página de um produto à venda THEN o sistema SHALL mostrá-la como em `.specs/features/vitrine-e-carrinho/captures/vitrine-02-produto.png`. (RF-11) `VITR-19` Substituído por MARC-40 e MARC-41 (marca-da-loja).
2. WHILE o produto tem mais de uma foto, WHEN o cliente passa para outra foto, por toque ou por teclado, o sistema SHALL mostrá-la e atualizar a posição no formato "2 de 3". (RF-11) `VITR-20`
3. WHEN o cliente usa a seta de voltar THEN o sistema SHALL abrir a página da loja. (RF-11) `VITR-21`
4. The system SHALL iniciar a quantidade em 1 e não permitir valor menor que 1. (RF-11) `VITR-22`
5. WHEN o cliente usa "Aumentar" ou "Diminuir" THEN o sistema SHALL mudar a quantidade em 1 e mostrar no botão o preço multiplicado por ela, no formato "Adicionar ao carrinho, R$ 378,00". (RF-11) `VITR-23`
6. IF aumentar a quantidade faria a soma dela com o que já está no carrinho passar de 20 arranjos THEN o sistema SHALL não aumentar e dizer que cada pedido leva até 20 arranjos. (AD-007) `VITR-24`
7. WHEN o cliente digita a mensagem do cartão THEN o sistema SHALL mostrar quantos caracteres restam, no formato "Restam 136 de 200 caracteres". (AD-007) `VITR-25`
8. IF o texto digitado ou colado passa de 200 caracteres THEN o sistema SHALL manter só os 200 primeiros. (AD-007) `VITR-26`
9. WHEN o cliente usa "Adicionar ao carrinho" com a mensagem em branco THEN o sistema SHALL aceitar o item sem mensagem. (RF-12) `VITR-27`
10. WHEN o cliente usa "Adicionar ao carrinho" THEN o sistema SHALL guardar produto, quantidade, mensagem e o preço mostrado no carrinho desta loja e abrir o carrinho. (RF-12, RN-28) `VITR-28`
11. IF a quantidade a adicionar faria o carrinho passar de 20 arranjos THEN o sistema SHALL não adicionar o item, manter o carrinho como estava e dizer que cada pedido leva até 20 arranjos. (AD-007) `VITR-29`
12. WHEN o cliente adiciona um arranjo que já está no carrinho com a mesma mensagem, ou os dois sem mensagem, THEN o sistema SHALL somar a quantidade na linha existente. (AD-024 item 38) `VITR-72`
13. WHEN o cliente adiciona um arranjo que já está no carrinho com mensagem diferente THEN o sistema SHALL criar outra linha. (AD-024 item 38) `VITR-73`
14. WHEN uma linha com mensagem tem quantidade 2 ou mais THEN o sistema SHALL guardar uma só mensagem na linha, que vale como um cartão igual para cada arranjo dela. (AD-024 item 38) `VITR-74`

**Independent Test**: Abrir um produto, escolher 2, escrever um cartão, adicionar e ver o item no carrinho com os mesmos dados.

---

### P1: Rever o carrinho ⭐ MVP

**User Story**: Como cliente, quero rever e ajustar o que escolhi para seguir para o horário com o pedido certo. *(US-06, RF-12, RN-02)*

**Why P1**: A quantidade do carrinho decide quais horários podem ser oferecidos.

**Acceptance Criteria**:

1. WHILE há itens no carrinho, WHEN o cliente o abre o sistema SHALL mostrá-lo como em `.specs/features/vitrine-e-carrinho/captures/vitrine-03-carrinho.png`. (RF-12) `VITR-30` Composição da tela substituída por MARC-42 e MARC-43 (marca-da-loja).
2. The system SHALL mostrar no título a soma das quantidades, com "1 arranjo no carrinho" no singular e "2 arranjos no carrinho" no plural. (RF-12) `VITR-31`
3. WHEN o cliente aumenta ou diminui a quantidade de um item THEN o sistema SHALL atualizar na hora o valor do item, a soma do título e o subtotal. (RF-12) `VITR-32`
4. WHILE a quantidade de um item é 1 o sistema SHALL manter "Diminuir" desabilitado; tirar o item é papel de "Remover". (RF-12) `VITR-33`
5. WHILE o carrinho soma 20 arranjos o sistema SHALL manter "Aumentar" desabilitado em todos os itens e dizer que cada pedido leva até 20 arranjos. (AD-007) `VITR-34`
6. WHEN o cliente usa "Remover" em um item THEN o sistema SHALL tirá-lo do carrinho e atualizar o título e o subtotal. (RF-12) `VITR-35`
7. The system SHALL mostrar o subtotal como a soma de preço atual vezes quantidade dos itens à venda, sem taxa de entrega. (RF-12, RN-28) `VITR-36`
8. WHILE todos os itens do carrinho estão à venda, WHEN o cliente usa "Escolher entrega e horário" o sistema SHALL abrir a tela de `escolha-de-horario` com a quantidade total do carrinho. (RF-12, RF-13) `VITR-37`
9. WHEN o carrinho não tem itens, na abertura ou depois de remover o último, THEN o sistema SHALL mostrar `.specs/features/vitrine-e-carrinho/captures/estado-vitrine-carrinho-vazio.png`. (RF-12) `VITR-38`
10. WHEN o cliente usa "Ver todos os arranjos" no carrinho vazio THEN o sistema SHALL abrir a página da loja. (RF-12) `VITR-39`
11. WHEN o cliente usa "Voltar" no carrinho THEN o sistema SHALL abrir a página da vitrine de onde ele veio ou, se abriu o carrinho direto, a página da loja. (RF-12) `VITR-40`
12. WHEN o cliente usa "Escrever cartão" em um item sem mensagem THEN o sistema SHALL abrir a página do produto com a quantidade do item e a mensagem vazia. (AD-024 item 8) `VITR-75`
13. WHEN o cliente usa "Editar cartão" em um item com mensagem THEN o sistema SHALL abrir a página do produto com a quantidade e a mensagem do item. (AD-024 item 8) `VITR-76`
14. WHEN o cliente salva a edição de um item THEN o sistema SHALL atualizar a mesma linha, sem criar outra, e voltar ao carrinho. (AD-024 item 8) `VITR-77`
15. IF a mensagem editada fica igual à de outra linha do mesmo arranjo THEN o sistema SHALL juntar as duas linhas e somar as quantidades. (AD-024 item 38) `VITR-78`
16. WHEN o cliente volta da edição sem salvar THEN o sistema SHALL manter o item como estava. (AD-024 item 8) `VITR-79`
17. WHEN o cliente abre o carrinho THEN o sistema SHALL conferir com o servidor o preço e a disponibilidade de cada item. (RN-28, AD-016) `VITR-80`
18. WHILE a conferência está em andamento o sistema SHALL mostrar os itens salvos e manter "Escolher entrega e horário" desabilitado. (RN-28) `VITR-81`
19. WHEN o preço atual de um item é diferente do que o cliente viu THEN o sistema SHALL mostrar no item o preço antigo e o novo. (RN-28, AD-016) `VITR-82`
20. WHEN o cliente segue para entrega e horário depois de ver o preço novo THEN o sistema SHALL passar a tratar esse preço como o visto e não repetir o aviso. (RN-28, AD-016) `VITR-83`
21. WHEN um item do carrinho não está mais à venda THEN o sistema SHALL marcá-lo como indisponível, tirá-lo do subtotal e oferecer só "Remover" para ele. (RN-16, RN-28, AD-016) `VITR-84`
22. WHILE há item indisponível no carrinho o sistema SHALL manter "Escolher entrega e horário" desabilitado e dizer que é preciso remover o item para continuar. (RN-28, AD-016) `VITR-85`
23. IF a conferência falha THEN o sistema SHALL manter os itens com os preços salvos, dizer que não foi possível confirmar os preços e oferecer "Tentar de novo", sem impedir de seguir, porque `checkout-e-reserva` confere outra vez antes de reservar. (RN-28) `VITR-86`
24. WHILE o carrinho soma 1 arranjo o sistema SHALL não mostrar o aviso sobre preparar os arranjos juntos. (AD-024 item 39) `VITR-87`
25. WHILE o carrinho soma 2 arranjos ou mais o sistema SHALL mostrar o aviso com a quantidade total do carrinho como número mínimo de vagas. (RN-02) `VITR-88`
26. WHEN o carrinho está vazio THEN o sistema SHALL sugerir os 2 produtos à venda mais novos da loja, ou os que houver. (AD-024 item 39) `VITR-89`

**Independent Test**: Com dois itens, mudar uma quantidade, remover um e depois o outro, conferindo título, subtotal e a tela de carrinho vazio.

---

### P1: Manter o carrinho no navegador ⭐ MVP

**User Story**: Como cliente, quero que meu carrinho continue lá para não recomeçar se a página recarregar. *(US-06, RF-12)*

**Why P1**: É critério de aceite da US-06, e outras telas prometem "Seu carrinho está salvo".

**Acceptance Criteria**:

1. WHEN o cliente recarrega a página ou fecha e abre o navegador THEN o sistema SHALL mostrar os mesmos itens, quantidades e mensagens. (US-06) `VITR-41`
2. The system SHALL manter um carrinho separado para cada loja. (RF-12, RN-01) `VITR-42`
3. WHEN o cliente adiciona um item em uma aba e outro em uma segunda aba da mesma loja THEN o sistema SHALL manter os dois itens no carrinho. (RF-12) `VITR-43`
4. IF os dados salvos do carrinho estão corrompidos ou em um formato desconhecido THEN o sistema SHALL abrir o carrinho vazio, sem quebrar a página. (RF-12) `VITR-44`
5. IF o navegador não permite salvar dados THEN o sistema SHALL avisar que o carrinho não será guardado ao fechar a página. (RF-12) `VITR-45`
6. The system SHALL manter a mensagem do cartão só no navegador até a criação do pedido, sem enviá-la à API nas consultas da vitrine nem gravá-la em logs. (RNF-06, DATABASE_DESIGN seção 9) `VITR-46`
7. The system SHALL manter o carrinho sem prazo de validade, até o cliente remover os itens ou `pagamento-asaas` esvaziá-lo ao mostrar o pedido confirmado. (AD-024 itens 39 e 58) `VITR-90`
8. WHEN `pagamento-asaas` esvazia o carrinho de uma loja THEN o sistema SHALL manter iguais os carrinhos das outras lojas no mesmo navegador. (RF-12, RN-01) `VITR-91`
9. WHEN o endereço online da loja muda THEN o sistema SHALL manter o carrinho ligado à loja, no endereço novo, sem mostrá-lo em outra loja que passe a usar o endereço antigo. (RF-12, RN-01, AD-024 item 23) `VITR-92`

**Independent Test**: Montar carrinhos em duas lojas, fechar o navegador, abrir de novo e conferir que cada loja tem o seu.

---

## Edge Cases

- WHEN o nome do arranjo ocupa mais de uma linha THEN o sistema SHALL mostrá-lo inteiro, sem cobrir o preço. `VITR-47`
- WHILE a tela de `escolha-de-horario` não existe, WHEN o cliente abre o endereço dela THEN o sistema SHALL dizer que a etapa ainda não está disponível, manter o carrinho e oferecer a volta à loja. `VITR-93` Substituído por `HORA-01`, de `escolha-de-horario`, quando a etapa passou a existir.
- IF nome, descrição ou mensagem contém marcação HTML THEN o sistema SHALL mostrá-la como texto, sem executá-la. `VITR-48`
- WHEN uma foto não carrega THEN o sistema SHALL manter o espaço dela e mostrar o nome do arranjo. `VITR-49`
- WHEN a loja é despublicada com um cliente navegando THEN o sistema SHALL responder 404 na próxima página de loja, produto ou carrinho e não apagar o carrinho do navegador. (RN-27) `VITR-50`
- WHILE a tela é mais larga que 560 px o sistema SHALL mostrar as páginas de produto e carrinho em uma coluna central de até 560 px. (COMECE-AQUI) `VITR-51` Substituído por MARC-48 e MARC-49 (marca-da-loja).
- IF a API recebe um pedido de mais de 100 produtos por página THEN o sistema SHALL devolver no máximo 100. (RNF-03) `VITR-52`
- WHILE a pessoa pede menos movimento no sistema dela o sistema SHALL mostrar os blocos de carregamento sem animação. `VITR-53`
- The system SHALL registrar as falhas de leitura da vitrine em log estruturado, com ID de correlação e sem o conteúdo do carrinho. (RNF-06) `VITR-54`
- The system SHALL passar no axe, sem violações de nível AA, na página da loja, no produto e no carrinho, com todos os controles operáveis por teclado. (RNF-07) `VITR-55`
- The system SHALL ter LCP de até 2,5 s na página da loja, medido com o Lighthouse em perfil móvel. (RNF-08) `VITR-56`

---

## Implicit-Requirement Dimensions

| Dimension | Where it is covered |
| --- | --- |
| Input validation & bounds | VITR-22, VITR-24, VITR-26, VITR-29, VITR-48, VITR-52 |
| Failure / partial-failure states | VITR-12, VITR-44, VITR-45, VITR-49, VITR-60, VITR-86 |
| Idempotency / retry / duplicate handling | N/A because esta spec não grava nada no servidor. Itens repetidos no carrinho: VITR-72, VITR-73, VITR-78 |
| Auth boundaries & rate limits | VITR-13 a VITR-18, VITR-67. Limite de tentativas: N/A because o RNF-05 não inclui leituras públicas |
| Concurrency / ordering | VITR-43, VITR-58, VITR-80 a VITR-85 |
| Data lifecycle / expiry | VITR-41, VITR-46, VITR-50, VITR-90, VITR-92 |
| Observability | VITR-54 |
| External-dependency failure | VITR-49 (armazenamento de fotos). Não há outro serviço externo |
| State-transition integrity | VITR-05, VITR-16, VITR-50, VITR-71, VITR-85 |

## Dependencies

- `design-system`: componentes.
- `produtos`: definição de "à venda", ordem das fotos e data de criação do produto.
- `configuracao-da-loja`: publicação, nome, endereço e telefone da loja.
- `areas-de-entrega`: retirada ligada ou desligada. É ela que passa a mostrar no rodapé o endereço de quem deixou a retirada ligada.
- `escolha-de-horario`: "Próxima vaga", tela de horários, consulta para 1 arranjo (VITR-63) e o destino de VITR-37.
- `checkout-e-reserva`: confere preço e disponibilidade de novo, recusa sem reservar se algo mudou (RN-28) e nunca apaga o carrinho.
- `pagamento-asaas`: esvazia o carrinho ao mostrar o pedido confirmado.

---

## Requirement Traceability

| Requirement ID | Story | Phase | Status |
| --- | --- | --- | --- |
| VITR-01 | P1: Conhecer os arranjos da loja | T10, T20 | Verified |
| VITR-02 | P1: Conhecer os arranjos da loja | T10 | Verified |
| VITR-03 | P1: Conhecer os arranjos da loja | T4, T10 | Verified |
| VITR-04 | P1: Conhecer os arranjos da loja | T1, T2, T4, T10, T20 | Verified |
| VITR-05 | P1: Conhecer os arranjos da loja | T4, T10, T17 | Verified |
| VITR-06 | P1: Conhecer os arranjos da loja | T10 | Verified |
| VITR-07 | P1: Conhecer os arranjos da loja | T3, T10 | Verified |
| VITR-08 | P1: Conhecer os arranjos da loja | T10 | Verified |
| VITR-09 | P1: Conhecer os arranjos da loja | T10 | Verified |
| VITR-10 | P1: Conhecer os arranjos da loja | T10 | Verified |
| VITR-11 | P1: Conhecer os arranjos da loja | T10 | Verified |
| VITR-12 | P1: Conhecer os arranjos da loja | T10 | Verified |
| VITR-13 | P1: Não revelar o que não é público | T3, T7, T10, T14, T20 | Verified |
| VITR-14 | P1: Não revelar o que não é público | T3, T7, T10 | Verified |
| VITR-15 | P1: Não revelar o que não é público | T6, T7, T12 | Verified |
| VITR-16 | P1: Não revelar o que não é público | T6, T12, T17 | Verified |
| VITR-17 | P1: Não revelar o que não é público | T7, T10 | Verified |
| VITR-18 | P1: Não revelar o que não é público | T4, T6, T7 | Verified |
| VITR-19 | P1: Ver um arranjo e colocá-lo no carrinho | T6, T12 | Verified |
| VITR-20 | P1: Ver um arranjo e colocá-lo no carrinho | T12 | Verified |
| VITR-21 | P1: Ver um arranjo e colocá-lo no carrinho | T12 | Verified |
| VITR-22 | P1: Ver um arranjo e colocá-lo no carrinho | T8, T13 | Verified |
| VITR-23 | P1: Ver um arranjo e colocá-lo no carrinho | T13 | Verified |
| VITR-24 | P1: Ver um arranjo e colocá-lo no carrinho | T8, T13 | Verified |
| VITR-25 | P1: Ver um arranjo e colocá-lo no carrinho | T13 | Verified |
| VITR-26 | P1: Ver um arranjo e colocá-lo no carrinho | T8, T13 | Verified |
| VITR-27 | P1: Ver um arranjo e colocá-lo no carrinho | T13 | Verified |
| VITR-28 | P1: Ver um arranjo e colocá-lo no carrinho | T13, T17 | Verified |
| VITR-29 | P1: Ver um arranjo e colocá-lo no carrinho | T8, T13 | Verified |
| VITR-30 | P1: Rever o carrinho | T14 | Verified |
| VITR-31 | P1: Rever o carrinho | T8, T14 | Verified |
| VITR-32 | P1: Rever o carrinho | T8, T14 | Verified |
| VITR-33 | P1: Rever o carrinho | T14 | Verified |
| VITR-34 | P1: Rever o carrinho | T8, T14 | Verified |
| VITR-35 | P1: Rever o carrinho | T14 | Verified |
| VITR-36 | P1: Rever o carrinho | T8, T14, T15 | Verified |
| VITR-37 | P1: Rever o carrinho | T15, T16 | Implementing |
| VITR-38 | P1: Rever o carrinho | T14 | Verified |
| VITR-39 | P1: Rever o carrinho | T14 | Verified |
| VITR-40 | P1: Rever o carrinho | T14 | Verified |
| VITR-41 | P1: Manter o carrinho no navegador | T9, T14, T17 | Verified |
| VITR-42 | P1: Manter o carrinho no navegador | T9, T14 | Verified |
| VITR-43 | P1: Manter o carrinho no navegador | T9, T14 | Verified |
| VITR-44 | P1: Manter o carrinho no navegador | T9, T14 | Verified |
| VITR-45 | P1: Manter o carrinho no navegador | T9, T14 | Verified |
| VITR-46 | P1: Manter o carrinho no navegador | T5, T9 | Verified |
| VITR-47 | Edge Cases | T10, T12 | Verified |
| VITR-48 | Edge Cases | T10, T12 | Verified |
| VITR-49 | Edge Cases | T10, T12 | Verified |
| VITR-50 | Edge Cases | T3, T7, T10, T17 | Verified |
| VITR-51 | Edge Cases | T12, T14 | Verified |
| VITR-52 | Edge Cases | T4 | Verified |
| VITR-53 | Edge Cases | T10, T18 | Verified |
| VITR-54 | Edge Cases | T5, T7 | Verified |
| VITR-55 | Edge Cases | T18 | Verified |
| VITR-56 | Edge Cases | T1, T2, T19 | Verified |
| VITR-57 | P1: Conhecer os arranjos da loja | T4, T11 | Verified |
| VITR-58 | P1: Conhecer os arranjos da loja | T4, T11 | Verified |
| VITR-59 | P1: Conhecer os arranjos da loja | T11 | Verified |
| VITR-60 | P1: Conhecer os arranjos da loja | T11 | Verified |
| VITR-61 | P1: Conhecer os arranjos da loja | T10 | Verified |
| VITR-62 | P1: Conhecer os arranjos da loja | T10 | Verified |
| VITR-63 | P1: Conhecer os arranjos da loja | T10, T16 | Implementing |
| VITR-64 | P1: Conhecer os arranjos da loja | T10, T16 | Implementing |
| VITR-65 | P1: Conhecer os arranjos da loja | T3, T10 | Verified |
| VITR-66 | P1: Conhecer os arranjos da loja | T3, T10 | Verified |
| VITR-67 | P1: Conhecer os arranjos da loja | T3, T10 | Verified |
| VITR-68 | P1: Conhecer os arranjos da loja | T10 | Verified |
| VITR-69 | P1: Conhecer os arranjos da loja | T10 | Verified |
| VITR-94 | P1: Conhecer os arranjos da loja | T21 | Verified |
| VITR-70 | P1: Não revelar o que não é público | T3, T10 | Verified |
| VITR-71 | P1: Não revelar o que não é público | T3, T10 | Verified |
| VITR-72 | P1: Ver um arranjo e colocá-lo no carrinho | T8, T13 | Verified |
| VITR-73 | P1: Ver um arranjo e colocá-lo no carrinho | T8, T13 | Verified |
| VITR-74 | P1: Ver um arranjo e colocá-lo no carrinho | T8, T13 | Verified |
| VITR-75 | P1: Rever o carrinho | T13, T14 | Verified |
| VITR-76 | P1: Rever o carrinho | T13, T14 | Verified |
| VITR-77 | P1: Rever o carrinho | T8, T13 | Verified |
| VITR-78 | P1: Rever o carrinho | T8, T13 | Verified |
| VITR-79 | P1: Rever o carrinho | T13 | Verified |
| VITR-80 | P1: Rever o carrinho | T5, T15 | Verified |
| VITR-81 | P1: Rever o carrinho | T15 | Verified |
| VITR-82 | P1: Rever o carrinho | T15, T17 | Verified |
| VITR-83 | P1: Rever o carrinho | T15 | Verified |
| VITR-84 | P1: Rever o carrinho | T5, T15, T17 | Verified |
| VITR-85 | P1: Rever o carrinho | T15 | Verified |
| VITR-86 | P1: Rever o carrinho | T15 | Verified |
| VITR-87 | P1: Rever o carrinho | T8, T14 | Verified |
| VITR-88 | P1: Rever o carrinho | T8, T14 | Verified |
| VITR-89 | P1: Rever o carrinho | T14 | Verified |
| VITR-90 | P1: Manter o carrinho no navegador | T9 | Verified |
| VITR-91 | P1: Manter o carrinho no navegador | T9 | Verified |
| VITR-92 | P1: Manter o carrinho no navegador | T3, T9 | Verified |
| VITR-93 | Edge Cases | T16 | Verified |

**Coverage:** 94 total, 94 mapped to tasks, 0 unmapped

---

## Differences from the source

| Source shows | Product shows | Confirmed |
| --- | --- | --- |
| `vitrine-01-loja-celular`: seção "Mais pedidos" | Seção "Nossos arranjos", com os produtos à venda, do mais novo ao mais antigo | y - AD-009 |
| `vitrine-01-loja-computador`: seção "Mais pedidos", com 3 arranjos | Seção "Nossos arranjos", com os produtos à venda, do mais novo ao mais antigo | y - AD-009 |
| `vitrine-01-loja-celular` e `vitrine-01-loja-computador`: linha "Próxima vaga" | A linha aparece a partir da etapa 4, entregue por `escolha-de-horario` | y - AD-009 |
| `vitrine-01-loja-computador`: sem o nome da loja | O nome da loja aparece em texto | y - AD-002 |
| `vitrine-01-loja-celular` e `vitrine-01-loja-computador`: sem botão para ver outros arranjos | "Ver mais arranjos" quando há mais de 24 à venda | y - AD-024 (item 37) |
| `vitrine-01-loja-celular`: horário de funcionamento no rodapé | Nada | y - AD-024 (item 4) |
| `vitrine-01-loja-celular` e `vitrine-01-loja-computador`: rodapé sem contato | Link "Falar com a loja" no rodapé | y - AD-045 |
| `vitrine-01-loja-celular`: endereço da loja sempre no rodapé | Nada, até `areas-de-entrega`. Depois, só com a retirada ligada | y - AD-024 (item 5) e aprovação da spec |
| `estado-vitrine-carregando`: blocos no lugar do topo e do título da seção | O cabeçalho, o topo, o título da seção e o rodapé já aparecem. Os blocos ficam só no lugar da lista | y - AD-046 |
| `vitrine-03-carrinho`: item com mensagem sem opção de mudá-la | "Editar cartão" | y - AD-024 (item 8) |
| `vitrine-03-carrinho`: só o preço atual do item | Preço antigo e novo quando o preço mudou, e marca de indisponível quando o item saiu de venda | y - AD-016 |

## Sources

- `docs/product/REQUIREMENTS.md` - RF-10, RF-11, RF-12, RN-01, RN-02, RN-11, RN-16, RN-27, RN-28, RNF-03, RNF-06, RNF-07, RNF-08 e limites
- `docs/product/USER_STORIES.md` - US-06
- `.specs/STATE.md` - AD-002 (nome da loja em texto), AD-003 (contato), AD-007 (limites), AD-009 ("Nossos arranjos" e "Próxima vaga"), AD-015 (loja despublicada), AD-016 (mudança de preço), AD-024 (itens 4 a 8, 23, 36 a 39 e 58)
- `docs/design/COMECE-AQUI.md` - rotas e coluna central de até 560 px
- `docs/design/telas/` - destino de cada link das capturas
- ![vitrine-01-loja-celular](captures/vitrine-01-loja-celular.png) - binding - página da loja no celular, com topo, arranjos em duas colunas e rodapé
- ![vitrine-01-loja-computador](captures/vitrine-01-loja-computador.png) - binding - página da loja no computador, com menu e arranjos em três colunas
- ![vitrine-02-produto](captures/vitrine-02-produto.png) - binding - produto com fotos, quantidade, mensagem do cartão e botão com o total
- ![vitrine-03-carrinho](captures/vitrine-03-carrinho.png) - binding - carrinho com dois itens, aviso de vagas e subtotal
- ![estado-vitrine-carregando](captures/estado-vitrine-carregando.png) - binding - blocos de carregamento da página da loja
- ![estado-vitrine-carrinho-vazio](captures/estado-vitrine-carrinho-vazio.png) - binding - carrinho sem itens, com sugestões e volta à loja

---

## Success Criteria

- [ ] Um visitante vai da página da loja ao carrinho com um arranjo em até 3 toques: abrir o arranjo, adicionar e conferir.
- [ ] O carrinho sobrevive a recarregar e a reabrir o navegador nos testes ponta a ponta.
- [ ] Os testes de loja não publicada e de produto de outra loja respondem 404.
