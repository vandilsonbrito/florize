# Vitrine e carrinho verification

**Verdict**: PASS
**Proofs**: a feature não tem `proofs.md`; os testes foram lidos e os pontos de risco rodados em 16a6729; 798d7b7 só muda `.specs`
**Verifier**: independent agent (author != verifier)

Rodada 2, em 798d7b7. Nenhum defeito de produto contra um critério. Os textos da tela de carregamento dizem o que a tela faz, e o limite da quantidade está escrito sem esconder nada: os três checks continuam sem essa prova até `escolha-de-horario`.

## Checks

"sim" quer dizer que o teste falharia se a afirmação fosse falsa.

| Check | Test | Holds |
| --- | --- | --- |
| C1 | foto `vitrine-01-loja-celular.running.png` | sim - ver `screens.md` |
| C2 | foto `vitrine-01-loja-computador.running.png` | sim - ver `screens.md` |
| C3 | `storefront-products.int.test.ts`, `storefront.int.test.ts` `VITR-03` | sim |
| C4 | `storefront-products.int.test.ts`, `prepare-photo.int.test.ts`, `storefront-journey.int.test.ts` `VITR-04` | sim |
| C5 | `storefront-products.int.test.ts`, `storefront-journey.int.test.ts`, `storefront.int.test.ts` `VITR-05` | sim |
| C6 | `storefront.int.test.ts` `VITR-06` | sim |
| C7 | `storefront-store.int.test.ts`, `storefront.int.test.ts` `VITR-07` | sim |
| C8 | `storefront.int.test.ts` `VITR-08` | sim |
| C9 | `storefront.int.test.ts` `VITR-09` | sim |
| C10 | foto `estado-vitrine-carregando.running.png` | sim - ver `screens.md` |
| C11 | `storefront-products.int.test.ts`, `storefront.int.test.ts` `VITR-11` | sim |
| C12 | `storefront.int.test.ts` `VITR-12` | sim |
| C13 | `storefront-products.int.test.ts`, `storefront.int.test.ts` `VITR-57` | sim |
| C14 | `storefront-products.int.test.ts`, `append-new.unit.test.ts`, `storefront.int.test.ts` `VITR-58` | sim |
| C15 | `storefront.int.test.ts` `VITR-59` | sim |
| C16 | `storefront.int.test.ts` `VITR-60` | sim |
| C17 | `storefront.int.test.ts` `VITR-61` | sim |
| C18 | `storefront.int.test.ts` `VITR-62` | sim |
| C19 | `storefront.int.test.ts` `VITR-63` | não - só o endereço da tela; limite registrado em `tasks.md` |
| C20 | `storefront.int.test.ts` `VITR-64` | não - só o endereço da tela; limite registrado em `tasks.md` |
| C21 | `storefront-store.int.test.ts`, `storefront.int.test.ts` `VITR-65` | sim |
| C22 | `storefront-store.int.test.ts`, `storefront.int.test.ts` `VITR-66` | sim |
| C23 | `storefront-store.int.test.ts`, `storefront.int.test.ts` `VITR-67` | sim |
| C24 | `storefront.int.test.ts` `VITR-68` | sim |
| C25 | `storefront.int.test.ts` `VITR-69` | sim |
| C26 | `storefront-access.int.test.ts`, `storefront-store.int.test.ts`, `cart.int.test.ts` `VITR-13` | sim |
| C27 | `storefront-store.int.test.ts`, `storefront.int.test.ts` `VITR-14` | sim |
| C28 | `storefront-access.int.test.ts`, `storefront-product.int.test.ts`, `product-page.int.test.ts` `VITR-15` | sim |
| C29 | `storefront-product.int.test.ts`, `product-page.int.test.ts`, `storefront-journey.int.test.ts` `VITR-16` | sim |
| C30 | `storefront-access.int.test.ts`, `storefront.int.test.ts` `VITR-17` | sim |
| C31 | `storefront-access.int.test.ts`, `storefront-product.int.test.ts`, `storefront-products.int.test.ts` `VITR-18` | sim |
| C32 | `storefront-store.int.test.ts`, `storefront.int.test.ts` `VITR-70` | sim |
| C33 | `storefront-store.int.test.ts` `VITR-71` | sim, em parte - pagamento e acompanhamento ainda não existem (limite do design) |
| C34 | foto `vitrine-02-produto.running.png` | sim - ver `screens.md` |
| C35 | `product-page.int.test.ts` `VITR-20` | sim |
| C36 | `product-page.int.test.ts` `VITR-21` | sim |
| C37 | `cart.unit.test.ts`, `add-to-cart.int.test.ts` `VITR-22` | sim |
| C38 | `add-to-cart.int.test.ts` `VITR-23` | sim |
| C39 | `cart.unit.test.ts`, `add-to-cart.int.test.ts` `VITR-24` | sim |
| C40 | `cart-texts.unit.test.ts`, `add-to-cart.int.test.ts` `VITR-25` | sim |
| C41 | `cart.unit.test.ts`, `add-to-cart.int.test.ts` `VITR-26` | sim |
| C42 | `add-to-cart.int.test.ts` `VITR-27` | sim |
| C43 | `add-to-cart.int.test.ts`, `storefront-journey.int.test.ts` `VITR-28` | sim |
| C44 | `cart-storage.unit.test.ts`, `cart.unit.test.ts`, `add-to-cart.int.test.ts` `VITR-29` | sim |
| C45 | `cart.unit.test.ts`, `add-to-cart.int.test.ts` `VITR-72` | sim |
| C46 | `cart.unit.test.ts`, `add-to-cart.int.test.ts` `VITR-73` | sim |
| C47 | `cart.unit.test.ts`, `add-to-cart.int.test.ts` `VITR-74` | sim |
| C48 | foto `vitrine-03-carrinho.running.png` | sim - ver `screens.md` |
| C49 | `cart-texts.unit.test.ts`, `cart.int.test.ts` `VITR-31` | sim |
| C50 | `cart.unit.test.ts`, `cart.int.test.ts` `VITR-32` | sim |
| C51 | `cart.int.test.ts` `VITR-33` | sim |
| C52 | `cart.unit.test.ts`, `cart.int.test.ts` `VITR-34` | sim |
| C53 | `cart.int.test.ts` `VITR-35` | sim |
| C54 | `cart.unit.test.ts`, `cart.int.test.ts` `VITR-36` | sim |
| C55 | `cart.int.test.ts` `VITR-37` | não - só o endereço da tela; limite registrado em `tasks.md` |
| C56 | foto `estado-vitrine-carrinho-vazio.running.png` | sim - ver `screens.md` |
| C57 | `cart.int.test.ts` `VITR-39` | sim |
| C58 | `cart.int.test.ts` `VITR-40` | sim |
| C59 | `add-to-cart.int.test.ts`, `cart.int.test.ts` `VITR-75` | sim |
| C60 | `add-to-cart.int.test.ts`, `cart.int.test.ts` `VITR-76` | sim |
| C61 | `cart.unit.test.ts`, `add-to-cart.int.test.ts`, `storefront-journey.int.test.ts` `VITR-77` | sim |
| C62 | `cart.unit.test.ts`, `add-to-cart.int.test.ts` `VITR-78` | sim |
| C63 | `add-to-cart.int.test.ts` `VITR-79` | sim |
| C64 | `storefront-products.int.test.ts`, `cart.int.test.ts` `VITR-80` | sim |
| C65 | `cart.int.test.ts` `VITR-81` | sim |
| C66 | `cart-texts.unit.test.ts`, `cart.int.test.ts`, `storefront-journey.int.test.ts` `VITR-82` | sim |
| C67 | `cart.unit.test.ts`, `cart.int.test.ts` `VITR-83` | sim |
| C68 | `storefront-products.int.test.ts`, `cart.int.test.ts`, `storefront-journey.int.test.ts` `VITR-84` | sim |
| C69 | `cart-texts.unit.test.ts`, `cart.int.test.ts` `VITR-85` | sim |
| C70 | `cart.int.test.ts` `VITR-86` | sim |
| C71 | `cart-texts.unit.test.ts`, `cart.int.test.ts` `VITR-87` | sim |
| C72 | `cart-texts.unit.test.ts`, `cart.int.test.ts` `VITR-88` | sim |
| C73 | `cart.int.test.ts` `VITR-89` | sim |
| C74 | `cart-storage.unit.test.ts`, `cart.int.test.ts`, `storefront-journey.int.test.ts` `VITR-41` | sim |
| C75 | `cart-storage.unit.test.ts`, `cart.int.test.ts` `VITR-42` | sim |
| C76 | `cart-storage.unit.test.ts`, `cart.int.test.ts` `VITR-43` | sim |
| C77 | `cart-storage.unit.test.ts`, `cart.int.test.ts` `VITR-44` | sim |
| C78 | `cart-storage.unit.test.ts`, `cart.int.test.ts` `VITR-45` | sim |
| C79 | `storefront-products.int.test.ts`, `add-to-cart.int.test.ts` `VITR-46` | sim |
| C80 | `cart-storage.unit.test.ts` `VITR-90` | sim |
| C81 | `cart-storage.unit.test.ts` `VITR-91` | sim |
| C82 | `storefront-store.int.test.ts`, `cart-storage.unit.test.ts` `VITR-92` | sim |
| C83 | `cart.int.test.ts`, `product-page.int.test.ts`, `storefront.int.test.ts` `VITR-47` | sim |
| C84 | `schedule.int.test.ts` `VITR-93` | sim |
| C85 | `cart.int.test.ts`, `product-page.int.test.ts`, `storefront.int.test.ts` `VITR-48` | sim |
| C86 | `product-page.int.test.ts`, `storefront.int.test.ts` `VITR-49` | sim |
| C87 | `storefront-access.int.test.ts`, `storefront-store.int.test.ts`, `cart.int.test.ts` `VITR-50` | sim |
| C88 | `cart.int.test.ts`, `product-page.int.test.ts` `VITR-51` | sim |
| C89 | `storefront-products.int.test.ts` `VITR-52` | sim |
| C90 | `storefront-accessibility.int.test.ts`, `storefront.int.test.ts` `VITR-53` | sim |
| C91 | `storefront-access.int.test.ts`, `storefront-products.int.test.ts` `VITR-54` | sim |
| C92 | `add-to-cart.int.test.ts`, `storefront-accessibility.int.test.ts`, `storefront.int.test.ts` `VITR-55` | sim |
| C93 | `storefront-speed.int.test.ts` `VITR-56 opens the page of a store within 2.5 seconds` | sim - falha sem as melhorias (3,26 s); não percebe resposta lenta do servidor (ver observações) |
| C94 | `storefront.int.test.ts` `VITR-94` | sim |

## Findings

| Finding | Evidence | Fix | Closed |
| --- | --- | --- | --- |
| 1. Média, documento (VITR-10, C10): a tela de carregamento mudou e este commit não registra a mudança | Abrir a loja com a lista atrasada: cabeçalho, topo e rodapé reais, blocos só na lista (`apps/web/src/app/loja/[slug]/page.tsx`, `Suspense` em volta de `Arrangements`). `spec.md` (critério 10 e a tabela "Differences from the source") e `tasks.md` (C10) ainda pedem os blocos da captura. A decisão AD-046 foi registrada no commit 5dcf828, do branch `docs/schedule-plan`, que não está neste nem na `develop` | levar a AD-046 para este branch, acrescentar a linha na tabela de diferenças e ajustar o texto do critério 10 e do C10 | 798d7b7: AD-046 em `STATE.md`, linha na tabela de diferenças, critério 10 e C10 (foto `estado-vitrine-carregando.running.png`) |
| 2. Baixa, teste (VITR-37, 63, 64; C19, C20, C55): a quantidade levada à tela de horários não é conferida | Os testes de `storefront.int.test.ts` e `cart.int.test.ts` comparam só o endereço, igual com o carrinho vazio ou cheio | conferir a quantidade quando `escolha-de-horario` existir, ou registrar o limite na spec | 798d7b7: limite registrado no início de "Checks" em `tasks.md`; a prova fica com `escolha-de-horario` (HORA-01, 67 e 68) |
| 3. Baixa, produto, sem critério: voltar depois de "Ver mais arranjos" perde a lista carregada | Loja com 60 arranjos, "Ver mais arranjos", abrir o 41º, voltar: voltam 24. `apps/web/src/app/loja/[slug]/more-products.tsx` guarda a lista só em memória. Visto em 9872180; o arquivo não mudou | decidir se entra em alguma entrega | não conta para o veredito: sem critério, aguarda decisão do usuário |

## Corrigidos desde a primeira passada (9872180)

Cada um foi visto falhar com a quebra feita de propósito e desfeita.

| Item | Quebra | Resultado |
| --- | --- | --- |
| dois toques em "Adicionar" somavam 2 | tirar a trava do segundo toque | falham os dois `VITR-28 adds only once` |
| linhas do cartão juntas no carrinho | tirar `white-space: pre-wrap` | falha `VITR-76 shows the lines` |
| `VITR-06` só clicava na foto | link só na foto | falha no nome e no preço |
| `VITR-90` sem teste | carrinho vencendo em 30 dias | falha `VITR-90` |

Outras quebras desta passada: pedir todas as fotos da lista de uma vez (falha, 22 fotos contra o teto de 12); a página esperar a lista para mostrar o topo (falha `VITR-10 VITR-56`); não contar a foto movida antes do JavaScript (falha `VITR-20`); desfazer as melhorias de velocidade (falha `VITR-56`, 2,9 a 3,3 s).

As quebras da primeira passada (limite de 20, carrinho por loja, loja pelo endereço, loja não publicada, arranjo indisponível, resposta atrasada, mensagem com código, carrinho em log ou endereço, preço novo) foram feitas em 9872180; o código desses pontos não mudou depois.

## Exemplos tentados em 16a6729

- Toque triplo: 1 arranjo. Voltar e adicionar de novo, voltar duas vezes e avançar: dá para adicionar; editar o cartão duas vezes grava a última. Voltar, voltar e avançar sem esperar: a tela e o endereço terminam coerentes (na loja ou no produto, conforme a corrida), sem tela presa.
- Moldura das fotos a 320, 390, 640 e 1280 px, com fotos lentas, com fotos que falham e nas sugestões do carrinho vazio: nenhum cartão mudou de posição ou tamanho ao rolar, sem rolagem lateral.
- Cartão a 320 px com palavra de 200 letras, 198 quebras de linha, só quebras, só espaços, CRLF e recuos: sem rolagem lateral; o texto aparece como foi digitado.
- Foto do topo no celular: nos pixels da foto tirada, o fundo da imagem fica entre 250 e 255 perto das bordas; não há retângulo visível.

## Observações (não são achados)

- O teste de velocidade não percebeu um atraso de 3 s posto na resposta da página (a página de fato levou 3,1 s; o Lighthouse marcou 1,7 a 2,0 s). O perfil móvel simula a rede e não repassa essa espera. O critério pede essa medida; quem quiser vigiar o servidor precisa de outra.
- Cartão só com espaços ou só com quebras aparece como mensagem em branco entre aspas, e não como "Sem mensagem". Já era assim; nenhum critério trata disso.
- O critério 10 passou a citar o rodapé; o teste `VITR-10` confere topo, título e blocos, não o cabeçalho nem o rodapé. Quem prova essas partes é a foto.
- O limite escrito em `tasks.md` fala do total do carrinho. O "1 arranjo, sem seguir" do VITR-63 está em HORA-67 e HORA-68. "Ver horários" com itens no carrinho (VITR-64) não tem critério próprio na spec de `escolha-de-horario`: vale conferir quando ela for planejada.
- Não rodados nesta verificação: a suíte inteira e o teste de contêineres. Os registros da execução em 16a6729 mostram 840 de unidade, 804 de integração, 816 de tela, 1 de velocidade e 29 de contêineres. A primeira execução de contêineres estourou o tempo de preparação (20 min) e a segunda passou.
