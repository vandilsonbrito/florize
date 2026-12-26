# Vitrine e carrinho Tasks

## Execution Protocol (MANDATORY -- do not skip)

Implement these tasks with the `tlc-spec-driven` skill: **activate it by name and follow its Execute flow and Critical Rules.** Do not search for skill files by filesystem path. The skill is the source of truth for the full flow (per-task cycle, sub-agent delegation, the walk, check_proofs, the Verifier and the screens sub-agent).

**If the skill cannot be activated, STOP and tell the user - do not proceed without it.**

---

**Design**: `.specs/features/vitrine-e-carrinho/design.md`
**Status**: Approved
**Approved**: 2026-12-25 - user: "aprovo o plano, pode seguir e mergear os três PRs"
**Build**: `pnpm build`; `pnpm typecheck`; `pnpm lint`
**Run unit**: `pnpm test:unit --reporter=verbose`
**Run integration**: `pnpm test:integration --reporter=verbose`
**Run stack**: `pnpm test:stack --reporter=verbose`

---

## Before Execute

1. Design e tarefas aprovados pelo usuário em 25/12/2026.
2. Quem constrói lê `docs/architecture/ENGINEERING_GUIDE.md` e o `design.md` antes da primeira tarefa.
3. As fases 1 e 2 rodam ao mesmo tempo. A fase 3 usa uma api falsa com o Contrato HTTP do design.
4. São três pull requests: fases 1 e 2; fase 3; fase 4 com a verificação.

---

## Test Coverage Matrix

> Generated from codebase, project guidelines, and spec - confirm before Execute. Guidelines found: `CONTRIBUTING.md`, `vitest.config.ts`, `docs/architecture/ENGINEERING_GUIDE.md` (seção 8).

| Code Layer | Required Test Type | Coverage Expectation | Location Pattern | Run Command |
| ---------- | ------------------ | -------------------- | ---------------- | ----------- |
| Funções puras: regras do carrinho e schemas | unit | Todos os ramos e os limites exatos da spec | `apps/**/src/**/*.unit.test.ts` | `pnpm test:unit` |
| Carrinho no navegador | unit | Um teste por regra de gravação, com armazenamento bloqueado e corrompido. A página repete no Chromium | `apps/web/src/lib/cart/*.unit.test.ts` | `pnpm test:unit` |
| Services, repositórios e rotas | integration | Um teste por critério, com PostgreSQL e SeaweedFS reais e duas lojas: sucesso, 404 e 422 | `apps/api/test/*.int.test.ts` | `pnpm test:integration` |
| Páginas e fotos na web | integration | Um teste por critério, no Chromium, contra uma api falsa com o contrato do design. A jornada usa tudo real | `apps/web/test/*.int.test.ts` | `pnpm test:integration` |
| Contêineres | integration | A vitrine pelo ambiente completo | `scripts/test/*.stack.test.ts` | `pnpm test:stack` |

## Gate Check Commands

> Generated from codebase - confirm before Execute.

| Gate Level | When to Use | Command |
| ---------- | ----------- | ------- |
| Quick | Tarefas só com testes de unidade | `pnpm lint && pnpm typecheck && pnpm test:unit` |
| Full | Tarefas com banco, armazenamento ou navegador. Durante as fases, só os arquivos do próprio grupo; a suíte inteira roda ao juntar os grupos | `pnpm lint && pnpm typecheck && pnpm test:unit && pnpm test:integration` |
| Stack | Tarefas que mudam `compose.yaml` ou os contêineres | O mesmo de Full, mais `pnpm test:stack` |
| Build | Fim de cada fase | `pnpm build && pnpm lint && pnpm typecheck && pnpm test:unit && pnpm test:integration` |

---

## Execution Plan

As setas mostram só dependências dentro da fase. As de fases anteriores estão em cada tarefa.

### Phase 1: Api e fotos

```
T1 → T2
T2 → T4
T3 → T4
T4 → T5
T4 → T6
T5 → T7
T6 → T7
```

### Phase 2: Regras do carrinho (web)

```
T8 → T9
```

### Phase 3: Páginas (web)

```
T10 → T11
T10 → T12
T12 → T13
T13 → T14
T14 → T15
T15 → T16
T10 → T21
```

### Phase 4: Fechamento

```
T17
T18
T19
T20
```

---

## Task Breakdown

### Phase 1 tasks: Api e fotos

#### T1: Criar a cópia pequena da foto

**What**: Uma cópia JPG de até 800 px, com fundo branco, junto da foto que já é preparada
**Where**: `apps/web/src/app/painel/produtos/prepare-photo.ts`
**Depends on**: None
**Requirement**: VITR-04, VITR-56

**Done when**:

- [x] Uma foto de 1.600×1.200 gera também uma JPG de 800×600; uma menor que 800 px não é aumentada
- [x] Um PNG com transparência vira JPG com fundo branco
- [x] A foto grande continua igual à de hoje
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(web): make a small copy of a photo`

#### T2: Enviar e conferir as duas cópias

**What**: `POST /product-photos` autoriza os dois arquivos, a tela envia os dois e o salvamento confere os dois
**Where**: `apps/api/src/catalog/photos.service.ts`
**Depends on**: T1
**Requirement**: VITR-04, VITR-56

**Done when**:

- [x] A autorização da cópia aceita 1.048.576 bytes e recusa 1.048.577
- [x] Um produto não é salvo se uma das duas não chegou ou não começa como foto
- [x] Se qualquer envio falha, a foto falha uma vez só, e "Tentar de novo" envia as duas
- [x] Os testes de `produtos` continuam passando
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat: upload a small copy of each photo`

#### T3: Mostrar o perfil público da loja

**What**: `GET /stores/{slug}` com ID, nome e telefone
**Where**: `apps/api/src/tenants/stores.service.ts`
**Depends on**: None
**Requirement**: VITR-07, VITR-13, VITR-14, VITR-50, VITR-65, VITR-66, VITR-67, VITR-70, VITR-71, VITR-92

**Done when**:

- [x] Loja inexistente, não publicada e com endereço antigo recebem o mesmo 404
- [x] A resposta tem só `id`, `name` e `phone`, com a retirada ligada ou desligada
- [x] Trocar o endereço da loja mantém o ID
- [x] Despublicar muda só a publicação: nenhuma outra linha do banco é alterada
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(api): show the public profile of a store`

#### T4: Listar os arranjos à venda

**What**: `GET /stores/{slug}/products`, em páginas
**Where**: `apps/api/src/catalog/storefront-products.service.ts`
**Depends on**: T2, T3
**Requirement**: VITR-03, VITR-04, VITR-05, VITR-18, VITR-52, VITR-57, VITR-58

**Done when**:

- [x] Só entram os que estão à venda, do mais novo ao mais antigo, sem repetir entre páginas com a mesma data
- [x] Cada item tem só ID, nome, preço e o endereço da cópia pequena
- [x] Um pedido de 500 por página devolve 100
- [x] O número de consultas não muda com 1 ou com 100 arranjos
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(api): list what a store sells`

#### T5: Conferir os itens do carrinho

**What**: `?ids=` na mesma rota
**Where**: `apps/api/src/catalog/product.schemas.ts`
**Depends on**: T4
**Requirement**: VITR-46, VITR-54, VITR-80, VITR-84

**Done when**:

- [x] Volta só o que está à venda nesta loja, com o preço atual
- [x] 20 IDs são aceitos; 21 ou um ID malformado respondem 422
- [x] Os IDs não aparecem em nenhum registro
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(api): check the items of a cart`

#### T6: Mostrar um arranjo

**What**: `GET /stores/{slug}/products/{id}`
**Where**: `apps/api/src/catalog/storefront-products.controller.ts`
**Depends on**: T4
**Requirement**: VITR-15, VITR-16, VITR-18, VITR-19

**Done when**:

- [x] Indisponível, arquivado, inexistente, malformado e de outra loja recebem o mesmo 404
- [x] As fotos vêm grandes e na ordem da loja
- [x] A resposta não tem disponibilidade, data nem arquivo interno
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(api): show a product of a store`

#### T7: Provar o isolamento e os registros

**What**: Acesso cruzado, loja no corpo ou na busca e falhas de leitura
**Where**: `apps/api/test/storefront-access.int.test.ts`
**Depends on**: T5, T6
**Requirement**: VITR-13, VITR-14, VITR-15, VITR-17, VITR-18, VITR-50, VITR-54

**Done when**:

- [x] Para cada rota: a loja B nunca aparece pelo endereço da loja A, e uma loja informada pelo cliente é ignorada
- [x] Despublicar fecha as três rotas na requisição seguinte
- [x] Com o banco parado, a falha entra no log com o ID de correlação e sem a busca
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `test(api): keep the storefront to its own store`

### Phase 2 tasks: Regras do carrinho (web)

#### T8: Escrever as regras do carrinho

**What**: Adicionar, juntar, editar, remover, limitar e somar, em funções puras
**Where**: `apps/web/src/lib/cart/cart.ts`
**Depends on**: None
**Requirement**: VITR-22, VITR-24, VITR-26, VITR-29, VITR-31, VITR-32, VITR-34, VITR-36, VITR-72, VITR-73, VITR-74, VITR-77, VITR-78, VITR-87, VITR-88

**Done when**:

- [x] 19 arranjos aceitam mais 1; 20 não aceitam, e o carrinho fica igual
- [x] A mesma mensagem soma na linha; outra mensagem cria outra linha
- [x] Editar para uma mensagem que já existe junta as duas linhas, sem passar de 20
- [x] 200 caracteres com emoji são aceitos, e o 201º é cortado
- [x] A verificação `quick` passa

**Tests**: unit
**Gate**: quick
**Commit**: `feat(web): add the rules of the cart`

#### T9: Guardar o carrinho no navegador

**What**: Leitura conferida, gravação, aviso entre abas e uso em memória
**Where**: `apps/web/src/lib/cart/use-cart.ts`
**Depends on**: T8
**Requirement**: VITR-41, VITR-42, VITR-43, VITR-44, VITR-45, VITR-46, VITR-90, VITR-91, VITR-92

**Done when**:

- [x] Duas abas que adicionam ao mesmo tempo mantêm os dois itens
- [x] Texto inválido, versão desconhecida e campos trocados abrem o carrinho vazio, sem erro
- [x] Com o armazenamento bloqueado, o carrinho funciona e o aviso aparece
- [x] Esvaziar o de uma loja mantém o de outra
- [x] A verificação `quick` passa

**Tests**: unit
**Gate**: quick
**Commit**: `feat(web): keep the cart in the browser`

### Phase 3 tasks: Páginas (web)

#### T10: Mostrar a página da loja

**What**: Topo, arranjos, rodapé, carregamento, erro e 404, como em `.specs/features/vitrine-e-carrinho/captures/vitrine-01-loja-celular.png` e `.specs/features/vitrine-e-carrinho/captures/vitrine-01-loja-computador.png`
**Where**: `apps/web/src/app/loja/[slug]/page.tsx`
**Depends on**: T4, T9
**Requirement**: VITR-01, VITR-02, VITR-03, VITR-04, VITR-05, VITR-06, VITR-07, VITR-08, VITR-09, VITR-10, VITR-11, VITR-12, VITR-13, VITR-14, VITR-17, VITR-47, VITR-48, VITR-49, VITR-50, VITR-53, VITR-61, VITR-62, VITR-63, VITR-64, VITR-65, VITR-66, VITR-67, VITR-68, VITR-69, VITR-70, VITR-71

**Done when**:

- [x] Loja não publicada responde com o código 404, e não 200
- [x] As duas telas conferem com as capturas, com as diferenças aprovadas
- [x] O carregamento confere com `estado-vitrine-carregando.png`, com a diferença da AD-046
- [x] Sem o interruptor de retirada, o endereço não está na página nem na resposta da api
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(web): show the page of a store`

#### T11: Ver mais arranjos

**What**: Botão que acrescenta 24, com falha e nova tentativa
**Where**: `apps/web/src/app/loja/[slug]/more-products.tsx`
**Depends on**: T10
**Requirement**: VITR-57, VITR-58, VITR-59, VITR-60

**Done when**:

- [x] Com 24 não há botão; com 25 há, e ele some depois de usado
- [x] Um arranjo novo no meio não aparece duas vezes
- [x] Depois de carregar, o foco vai para o primeiro arranjo novo
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(web): show more products of a store`

#### T12: Mostrar um arranjo

**What**: Fotos, preço, descrição e 404, como em `.specs/features/vitrine-e-carrinho/captures/vitrine-02-produto.png`
**Where**: `apps/web/src/app/loja/[slug]/produtos/[produto]/page.tsx`
**Depends on**: T6, T10
**Requirement**: VITR-15, VITR-16, VITR-19, VITR-20, VITR-21, VITR-47, VITR-48, VITR-49, VITR-51

**Done when**:

- [x] A tela confere com a captura
- [x] A foto muda com o dedo, com o teclado e com as setas, e "2 de 3" acompanha
- [x] Com uma foto só não há contador nem setas; sem descrição, não sobra espaço
- [x] A 1.280 px, a coluna tem 560 px e fica no centro
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(web): show a product of a store`

#### T13: Adicionar e editar um item

**What**: Quantidade, mensagem do cartão e gravação
**Where**: `apps/web/src/app/loja/[slug]/produtos/[produto]/product-options.tsx`
**Depends on**: T12
**Requirement**: VITR-22, VITR-23, VITR-24, VITR-25, VITR-26, VITR-27, VITR-28, VITR-29, VITR-72, VITR-73, VITR-74, VITR-75, VITR-76, VITR-77, VITR-78, VITR-79

**Done when**:

- [x] O total do botão acompanha a quantidade
- [x] A mensagem não aparece no endereço nem em nenhuma requisição
- [x] Editar muda a mesma linha; voltar sem salvar não muda nada
- [x] Um código de linha que não existe mais abre o arranjo como novo
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(web): add a product to the cart`

#### T14: Mostrar o carrinho

**What**: Itens, quantidades, remoção, subtotal e vazio, como em `.specs/features/vitrine-e-carrinho/captures/vitrine-03-carrinho.png` e `.specs/features/vitrine-e-carrinho/captures/estado-vitrine-carrinho-vazio.png`
**Where**: `apps/web/src/app/loja/[slug]/carrinho/page.tsx`
**Depends on**: T13
**Requirement**: VITR-13, VITR-30, VITR-31, VITR-32, VITR-33, VITR-34, VITR-35, VITR-36, VITR-38, VITR-39, VITR-40, VITR-41, VITR-42, VITR-43, VITR-44, VITR-45, VITR-51, VITR-75, VITR-76, VITR-87, VITR-88, VITR-89

**Done when**:

- [x] As duas telas conferem com as capturas
- [x] Remover o último item mostra o carrinho vazio, com o foco no título
- [x] "Voltar" leva ao arranjo de onde a pessoa veio ou, sem ele, à loja
- [x] O aviso cita o total de arranjos a partir de 2 e some com 1
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(web): show the cart`

#### T15: Conferir preços e disponibilidade

**What**: Conferência ao abrir o carrinho, com preço antigo e novo, indisponível e falha
**Where**: `apps/web/src/app/loja/[slug]/carrinho/use-price-check.ts`
**Depends on**: T5, T14
**Requirement**: VITR-36, VITR-37, VITR-80, VITR-81, VITR-82, VITR-83, VITR-84, VITR-85, VITR-86

**Done when**:

- [x] Enquanto confere, os itens aparecem e o botão espera
- [x] O preço novo só vira o visto quando a pessoa segue
- [x] Com item indisponível, o botão fica parado e diz o que fazer
- [x] Se a conferência falha, dá para seguir
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(web): check the prices of the cart`

#### T16: Avisar que o horário ainda não existe

**What**: Página temporária em `/loja/[slug]/horario`
**Where**: `apps/web/src/app/loja/[slug]/horario/page.tsx`
**Depends on**: T15
**Requirement**: VITR-37, VITR-63, VITR-64, VITR-93

**Done when**:

- [x] O carrinho continua igual depois de abrir e voltar
- [x] Uma loja não publicada responde 404 também aqui
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(web): say that the schedule is not ready`

#### T21: Falar com a loja pelo rodapé

**What**: Link "Falar com a loja" no rodapé da página da loja
**Where**: `apps/web/src/app/loja/[slug]/store-footer.tsx`
**Depends on**: T10
**Requirement**: VITR-94

**Done when**:

- [x] O link abre `https://wa.me/55{telefone}`, sem mensagem pronta, a 390 e a 1.280 px
- [x] As duas fotos da página da loja são refeitas
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(web): talk to the store from the footer`

### Phase 4 tasks: Fechamento

#### T17: Percorrer a jornada com tudo real

**What**: Navegador, web, api, PostgreSQL e SeaweedFS: abrir a loja, adicionar, editar, mudar o preço no painel, desligar um arranjo e despublicar
**Where**: `apps/web/test/storefront-journey.int.test.ts`
**Depends on**: T16
**Requirement**: VITR-05, VITR-16, VITR-28, VITR-41, VITR-50, VITR-82, VITR-84

**Done when**:

- [x] A jornada passa três vezes seguidas
- [x] A lista baixa a cópia pequena, e a página do arranjo, a grande
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `test(web): cover the journey of a customer`

#### T18: Conferir a acessibilidade

**What**: Axe e teclado em todos os estados
**Where**: `apps/web/test/storefront-accessibility.int.test.ts`
**Depends on**: T16
**Requirement**: VITR-53, VITR-55

**Done when**:

- [x] Sem violações AA a 320, 390, 640 e 1.280 px
- [x] Da loja ao carrinho só com o teclado, e o foco nunca se perde
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `test(web): check the storefront for accessibility`

#### T19: Medir o tempo da página

**What**: Lighthouse em perfil móvel, com a mediana de 3 medições
**Where**: `apps/web/test/storefront-speed.int.test.ts`
**Depends on**: T16
**Requirement**: VITR-56

**Done when**:

- [x] A mediana da LCP é de até 2,5 s, com 24 arranjos com foto, no teste `VITR-56 opens the page of a store within 2.5 seconds`
- [x] O teste falha quando a foto do topo é trocada por uma de 3 MB
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `test(web): measure how fast the storefront opens`

#### T20: Abrir a vitrine pelos contêineres

**What**: Loja publicada, lista com foto e 404 no ambiente que sobe com `node scripts/up.ts`
**Where**: `scripts/test/environment.stack.test.ts`
**Depends on**: T16
**Requirement**: VITR-01, VITR-04, VITR-13

**Done when**:

- [x] A foto pequena abre pelo endereço público, e a loja despublicada responde 404
- [x] A verificação `stack` passa

**Tests**: integration
**Gate**: stack
**Commit**: `test: open the storefront through the containers`

---

## Checks

O título de cada teste começa pelo ID do critério. Quando um critério tem uma parte na api e outra na tela, os dois testes levam o ID.

VITR-37, 63 e 64 são provadas só pelo endereço que abre. A tela de `escolha-de-horario` ainda é temporária e não mostra a quantidade: a spec dela prova que o total do carrinho chega.

VITR-71, 90 e 91 são provadas com o que existe hoje, porque ainda não há pagamento nem acompanhamento. As specs donas repetem essas provas (ver Risks & Concerns em `design.md`).

**C1** - WHEN alguém abre `/loja/[slug]` de uma loja publicada em uma tela de 390 px THEN o sistema SHALL mostrar a página da loja como em `.specs/features/vitrine-e-carrinho/captures/vitrine-01-loja-celular.png`, com as diferenças listadas nesta spec. (VITR-01, AC 1)
Proof: browser captures/vitrine-01-loja-celular.running.png

**C2** - WHEN alguém abre `/loja/[slug]` de uma loja publicada em uma tela de 1280 px THEN o sistema SHALL mostrar a página da loja como em `.specs/features/vitrine-e-carrinho/captures/vitrine-01-loja-computador.png`, com as diferenças listadas nesta spec. (VITR-02, AC 2)
Proof: browser captures/vitrine-01-loja-computador.running.png

**C3** - The system SHALL mostrar os produtos à venda em uma seção com o título "Nossos arranjos", do cadastrado mais recentemente ao mais antigo. (VITR-03, AC 3)
Proof: run integration | ✓ VITR-03

**C4** - The system SHALL mostrar em cada arranjo a foto principal, o nome e o preço atual, no formato "R$ 189,00". (VITR-04, AC 4)
Proof: run integration | ✓ VITR-04

**C5** - The system SHALL omitir da página da loja todo produto indisponível ou arquivado. (VITR-05, AC 5)
Proof: run integration | ✓ VITR-05

**C6** - WHEN o cliente toca em qualquer parte do cartão de um arranjo THEN o sistema SHALL abrir a página desse produto. (VITR-06, AC 6)
Proof: run integration | ✓ VITR-06

**C7** - The system SHALL mostrar o nome da loja em texto na página da loja, no celular e no computador, e usar a logo e a cor do Florize. (VITR-07, AC 7)
Proof: run integration | ✓ VITR-07

**C8** - WHILE há itens no carrinho desta loja o sistema SHALL mostrar no ícone do carrinho a soma das quantidades. (VITR-08, AC 8)
Proof: run integration | ✓ VITR-08

**C9** - WHEN o cliente toca no ícone do carrinho THEN o sistema SHALL abrir o carrinho desta loja. (VITR-09, AC 9)
Proof: run integration | ✓ VITR-09

**C10** - WHILE os arranjos carregam o sistema SHALL mostrar o cabeçalho, o topo e o rodapé da loja já prontos e, no lugar da lista, os blocos de `.specs/features/vitrine-e-carrinho/captures/estado-vitrine-carregando.png`, com as diferenças listadas nesta spec, anunciados a leitores de tela como "Carregando os arranjos". (VITR-10, AC 10)
Proof: browser captures/estado-vitrine-carregando.running.png

**C11** - WHEN a loja publicada não tem nenhum produto à venda THEN o sistema SHALL dizer que ainda não há arranjos à venda, no lugar da lista. (VITR-11, AC 11)
Proof: run integration | ✓ VITR-11

**C12** - IF os arranjos não carregam THEN o sistema SHALL dizer que não foi possível carregar, informar que o carrinho está salvo e oferecer "Tentar de novo". (VITR-12, AC 12)
Proof: run integration | ✓ VITR-12

**C13** - WHEN a loja tem mais de 24 produtos à venda THEN o sistema SHALL mostrar os 24 mais novos e o botão "Ver mais arranjos". (VITR-57, AC 13)
Proof: run integration | ✓ VITR-57

**C14** - WHEN o cliente usa "Ver mais arranjos" THEN o sistema SHALL acrescentar até 24 arranjos seguintes abaixo dos que já estão na tela, sem repetir nenhum. (VITR-58, AC 14)
Proof: run integration | ✓ VITR-58

**C15** - WHEN não há mais arranjos a mostrar THEN o sistema SHALL esconder "Ver mais arranjos". (VITR-59, AC 15)
Proof: run integration | ✓ VITR-59

**C16** - IF "Ver mais arranjos" falha THEN o sistema SHALL manter os arranjos já mostrados, dizer que não foi possível carregar mais e permitir tentar de novo. (VITR-60, AC 16)
Proof: run integration | ✓ VITR-60

**C17** - WHEN o cliente usa "Comprar flores" ou "Arranjos" THEN o sistema SHALL levá-lo à seção "Nossos arranjos". (VITR-61, AC 17)
Proof: run integration | ✓ VITR-61

**C18** - WHEN o cliente usa "Início" THEN o sistema SHALL levá-lo ao topo da página da loja. (VITR-62, AC 18)
Proof: run integration | ✓ VITR-62

**C19** - WHILE o carrinho está vazio, WHEN o cliente usa "Ver horários" ou "Horários" o sistema SHALL abrir a tela de `escolha-de-horario` só para consulta, com 1 arranjo e sem seguir para os dados. (VITR-63, AC 19)
Proof: run integration | ✓ VITR-63

**C20** - WHILE há itens no carrinho, WHEN o cliente usa "Ver horários" ou "Horários" o sistema SHALL abrir a tela de `escolha-de-horario` com a quantidade total do carrinho. (VITR-64, AC 20)
Proof: run integration | ✓ VITR-64

**C21** - WHEN o cliente usa "Contato" THEN o sistema SHALL abrir uma conversa no WhatsApp com o telefone da loja, sem número de pedido. (VITR-65, AC 21)
Proof: run integration | ✓ VITR-65

**C22** - WHILE a loja não tem como ligar ou desligar a retirada, o que chega com `areas-de-entrega`, o sistema SHALL não mostrar o endereço da loja no rodapé. (VITR-66, AC 22)
Proof: run integration | ✓ VITR-66

**C23** - WHILE a retirada está desligada o sistema SHALL não mostrar o endereço da loja no rodapé nem devolvê-lo na consulta pública da página. (VITR-67, AC 23)
Proof: run integration | ✓ VITR-67

**C24** - The system SHALL não mostrar horário de funcionamento no rodapé. (VITR-68, AC 24)
Proof: run integration | ✓ VITR-68

**C25** - The system SHALL usar a mesma foto grande, o título "Flores na hora que você marcar." e o mesmo texto de apoio em todas as lojas. (VITR-69, AC 25)
Proof: run integration | ✓ VITR-69

**C26** - IF alguém abre a página da loja, de um produto ou do carrinho de uma loja não publicada THEN o sistema SHALL responder 404 com a página não encontrada. (VITR-13, AC 1)
Proof: run stack | ✓ VITR-13

**C27** - IF o endereço de loja não existe THEN o sistema SHALL responder 404 com a mesma página, sem diferença visível em relação à loja não publicada. (VITR-14, AC 2)
Proof: run integration | ✓ VITR-14

**C28** - IF alguém abre a página de um produto de outra loja pelo endereço desta THEN o sistema SHALL responder 404. (VITR-15, AC 3)
Proof: run integration | ✓ VITR-15

**C29** - IF alguém abre a página de um produto indisponível, arquivado ou inexistente THEN o sistema SHALL responder 404 e oferecer um caminho para os arranjos da loja publicada. (VITR-16, AC 4)
Proof: run integration | ✓ VITR-16

**C30** - The system SHALL definir a loja da vitrine somente pelo endereço da página, ignorando qualquer loja informada no corpo da requisição. (VITR-17, AC 5)
Proof: run integration | ✓ VITR-17

**C31** - The system SHALL devolver nas consultas públicas de produto só o identificador, o nome, a descrição, o preço e as fotos. (VITR-18, AC 6)
Proof: run integration | ✓ VITR-18

**C32** - WHEN alguém abre o endereço online antigo de uma loja que trocou de endereço, e nenhuma outra loja o usa, THEN o sistema SHALL responder 404, sem redirecionar nem citar o endereço novo. (VITR-70, AC 7)
Proof: run integration | ✓ VITR-70

**C33** - WHILE a loja não está publicada o sistema SHALL continuar abrindo as páginas de pagamento e de acompanhamento de pedidos já feitos, definidas em `pagamento-asaas` e `acompanhamento`. (VITR-71, AC 8)
Proof: run integration | ✓ VITR-71

**C34** - WHEN o cliente abre a página de um produto à venda THEN o sistema SHALL mostrá-la como em `.specs/features/vitrine-e-carrinho/captures/vitrine-02-produto.png`. (VITR-19, AC 1)
Proof: browser captures/vitrine-02-produto.running.png

**C35** - WHILE o produto tem mais de uma foto, WHEN o cliente passa para outra foto, por toque ou por teclado, o sistema SHALL mostrá-la e atualizar a posição no formato "2 de 3". (VITR-20, AC 2)
Proof: run integration | ✓ VITR-20

**C36** - WHEN o cliente usa a seta de voltar THEN o sistema SHALL abrir a página da loja. (VITR-21, AC 3)
Proof: run integration | ✓ VITR-21

**C37** - The system SHALL iniciar a quantidade em 1 e não permitir valor menor que 1. (VITR-22, AC 4)
Proof: run integration | ✓ VITR-22

**C38** - WHEN o cliente usa "Aumentar" ou "Diminuir" THEN o sistema SHALL mudar a quantidade em 1 e mostrar no botão o preço multiplicado por ela, no formato "Adicionar ao carrinho, R$ 378,00". (VITR-23, AC 5)
Proof: run integration | ✓ VITR-23

**C39** - IF aumentar a quantidade faria a soma dela com o que já está no carrinho passar de 20 arranjos THEN o sistema SHALL não aumentar e dizer que cada pedido leva até 20 arranjos. (VITR-24, AC 6)
Proof: run integration | ✓ VITR-24

**C40** - WHEN o cliente digita a mensagem do cartão THEN o sistema SHALL mostrar quantos caracteres restam, no formato "Restam 136 de 200 caracteres". (VITR-25, AC 7)
Proof: run integration | ✓ VITR-25

**C41** - IF o texto digitado ou colado passa de 200 caracteres THEN o sistema SHALL manter só os 200 primeiros. (VITR-26, AC 8)
Proof: run integration | ✓ VITR-26

**C42** - WHEN o cliente usa "Adicionar ao carrinho" com a mensagem em branco THEN o sistema SHALL aceitar o item sem mensagem. (VITR-27, AC 9)
Proof: run integration | ✓ VITR-27

**C43** - WHEN o cliente usa "Adicionar ao carrinho" THEN o sistema SHALL guardar produto, quantidade, mensagem e o preço mostrado no carrinho desta loja e abrir o carrinho. (VITR-28, AC 10)
Proof: run integration | ✓ VITR-28

**C44** - IF a quantidade a adicionar faria o carrinho passar de 20 arranjos THEN o sistema SHALL não adicionar o item, manter o carrinho como estava e dizer que cada pedido leva até 20 arranjos. (VITR-29, AC 11)
Proof: run integration | ✓ VITR-29

**C45** - WHEN o cliente adiciona um arranjo que já está no carrinho com a mesma mensagem, ou os dois sem mensagem, THEN o sistema SHALL somar a quantidade na linha existente. (VITR-72, AC 12)
Proof: run integration | ✓ VITR-72

**C46** - WHEN o cliente adiciona um arranjo que já está no carrinho com mensagem diferente THEN o sistema SHALL criar outra linha. (VITR-73, AC 13)
Proof: run integration | ✓ VITR-73

**C47** - WHEN uma linha com mensagem tem quantidade 2 ou mais THEN o sistema SHALL guardar uma só mensagem na linha, que vale como um cartão igual para cada arranjo dela. (VITR-74, AC 14)
Proof: run integration | ✓ VITR-74

**C48** - WHILE há itens no carrinho, WHEN o cliente o abre o sistema SHALL mostrá-lo como em `.specs/features/vitrine-e-carrinho/captures/vitrine-03-carrinho.png`. (VITR-30, AC 1)
Proof: browser captures/vitrine-03-carrinho.running.png

**C49** - The system SHALL mostrar no título a soma das quantidades, com "1 arranjo no carrinho" no singular e "2 arranjos no carrinho" no plural. (VITR-31, AC 2)
Proof: run integration | ✓ VITR-31

**C50** - WHEN o cliente aumenta ou diminui a quantidade de um item THEN o sistema SHALL atualizar na hora o valor do item, a soma do título e o subtotal. (VITR-32, AC 3)
Proof: run integration | ✓ VITR-32

**C51** - WHILE a quantidade de um item é 1 o sistema SHALL manter "Diminuir" desabilitado; tirar o item é papel de "Remover". (VITR-33, AC 4)
Proof: run integration | ✓ VITR-33

**C52** - WHILE o carrinho soma 20 arranjos o sistema SHALL manter "Aumentar" desabilitado em todos os itens e dizer que cada pedido leva até 20 arranjos. (VITR-34, AC 5)
Proof: run integration | ✓ VITR-34

**C53** - WHEN o cliente usa "Remover" em um item THEN o sistema SHALL tirá-lo do carrinho e atualizar o título e o subtotal. (VITR-35, AC 6)
Proof: run integration | ✓ VITR-35

**C54** - The system SHALL mostrar o subtotal como a soma de preço atual vezes quantidade dos itens à venda, sem taxa de entrega. (VITR-36, AC 7)
Proof: run integration | ✓ VITR-36

**C55** - WHILE todos os itens do carrinho estão à venda, WHEN o cliente usa "Escolher entrega e horário" o sistema SHALL abrir a tela de `escolha-de-horario` com a quantidade total do carrinho. (VITR-37, AC 8)
Proof: run integration | ✓ VITR-37

**C56** - WHEN o carrinho não tem itens, na abertura ou depois de remover o último, THEN o sistema SHALL mostrar `.specs/features/vitrine-e-carrinho/captures/estado-vitrine-carrinho-vazio.png`. (VITR-38, AC 9)
Proof: browser captures/estado-vitrine-carrinho-vazio.running.png

**C57** - WHEN o cliente usa "Ver todos os arranjos" no carrinho vazio THEN o sistema SHALL abrir a página da loja. (VITR-39, AC 10)
Proof: run integration | ✓ VITR-39

**C58** - WHEN o cliente usa "Voltar" no carrinho THEN o sistema SHALL abrir a página da vitrine de onde ele veio ou, se abriu o carrinho direto, a página da loja. (VITR-40, AC 11)
Proof: run integration | ✓ VITR-40

**C59** - WHEN o cliente usa "Escrever cartão" em um item sem mensagem THEN o sistema SHALL abrir a página do produto com a quantidade do item e a mensagem vazia. (VITR-75, AC 12)
Proof: run integration | ✓ VITR-75

**C60** - WHEN o cliente usa "Editar cartão" em um item com mensagem THEN o sistema SHALL abrir a página do produto com a quantidade e a mensagem do item. (VITR-76, AC 13)
Proof: run integration | ✓ VITR-76

**C61** - WHEN o cliente salva a edição de um item THEN o sistema SHALL atualizar a mesma linha, sem criar outra, e voltar ao carrinho. (VITR-77, AC 14)
Proof: run integration | ✓ VITR-77

**C62** - IF a mensagem editada fica igual à de outra linha do mesmo arranjo THEN o sistema SHALL juntar as duas linhas e somar as quantidades. (VITR-78, AC 15)
Proof: run integration | ✓ VITR-78

**C63** - WHEN o cliente volta da edição sem salvar THEN o sistema SHALL manter o item como estava. (VITR-79, AC 16)
Proof: run integration | ✓ VITR-79

**C64** - WHEN o cliente abre o carrinho THEN o sistema SHALL conferir com o servidor o preço e a disponibilidade de cada item. (VITR-80, AC 17)
Proof: run integration | ✓ VITR-80

**C65** - WHILE a conferência está em andamento o sistema SHALL mostrar os itens salvos e manter "Escolher entrega e horário" desabilitado. (VITR-81, AC 18)
Proof: run integration | ✓ VITR-81

**C66** - WHEN o preço atual de um item é diferente do que o cliente viu THEN o sistema SHALL mostrar no item o preço antigo e o novo. (VITR-82, AC 19)
Proof: run integration | ✓ VITR-82

**C67** - WHEN o cliente segue para entrega e horário depois de ver o preço novo THEN o sistema SHALL passar a tratar esse preço como o visto e não repetir o aviso. (VITR-83, AC 20)
Proof: run integration | ✓ VITR-83

**C68** - WHEN um item do carrinho não está mais à venda THEN o sistema SHALL marcá-lo como indisponível, tirá-lo do subtotal e oferecer só "Remover" para ele. (VITR-84, AC 21)
Proof: run integration | ✓ VITR-84

**C69** - WHILE há item indisponível no carrinho o sistema SHALL manter "Escolher entrega e horário" desabilitado e dizer que é preciso remover o item para continuar. (VITR-85, AC 22)
Proof: run integration | ✓ VITR-85

**C70** - IF a conferência falha THEN o sistema SHALL manter os itens com os preços salvos, dizer que não foi possível confirmar os preços e oferecer "Tentar de novo", sem impedir de seguir, porque `checkout-e-reserva` confere outra vez antes de reservar. (VITR-86, AC 23)
Proof: run integration | ✓ VITR-86

**C71** - WHILE o carrinho soma 1 arranjo o sistema SHALL não mostrar o aviso sobre preparar os arranjos juntos. (VITR-87, AC 24)
Proof: run integration | ✓ VITR-87

**C72** - WHILE o carrinho soma 2 arranjos ou mais o sistema SHALL mostrar o aviso com a quantidade total do carrinho como número mínimo de vagas. (VITR-88, AC 25)
Proof: run integration | ✓ VITR-88

**C73** - WHEN o carrinho está vazio THEN o sistema SHALL sugerir os 2 produtos à venda mais novos da loja, ou os que houver. (VITR-89, AC 26)
Proof: run integration | ✓ VITR-89

**C74** - WHEN o cliente recarrega a página ou fecha e abre o navegador THEN o sistema SHALL mostrar os mesmos itens, quantidades e mensagens. (VITR-41, AC 1)
Proof: run integration | ✓ VITR-41

**C75** - The system SHALL manter um carrinho separado para cada loja. (VITR-42, AC 2)
Proof: run integration | ✓ VITR-42

**C76** - WHEN o cliente adiciona um item em uma aba e outro em uma segunda aba da mesma loja THEN o sistema SHALL manter os dois itens no carrinho. (VITR-43, AC 3)
Proof: run integration | ✓ VITR-43

**C77** - IF os dados salvos do carrinho estão corrompidos ou em um formato desconhecido THEN o sistema SHALL abrir o carrinho vazio, sem quebrar a página. (VITR-44, AC 4)
Proof: run integration | ✓ VITR-44

**C78** - IF o navegador não permite salvar dados THEN o sistema SHALL avisar que o carrinho não será guardado ao fechar a página. (VITR-45, AC 5)
Proof: run integration | ✓ VITR-45

**C79** - The system SHALL manter a mensagem do cartão só no navegador até a criação do pedido, sem enviá-la à API nas consultas da vitrine nem gravá-la em logs. (VITR-46, AC 6)
Proof: run integration | ✓ VITR-46

**C80** - The system SHALL manter o carrinho sem prazo de validade, até o cliente remover os itens ou `pagamento-asaas` esvaziá-lo ao mostrar o pedido confirmado. (VITR-90, AC 7)
Proof: run unit | ✓ VITR-90

**C81** - WHEN `pagamento-asaas` esvazia o carrinho de uma loja THEN o sistema SHALL manter iguais os carrinhos das outras lojas no mesmo navegador. (VITR-91, AC 8)
Proof: run unit | ✓ VITR-91

**C82** - WHEN o endereço online da loja muda THEN o sistema SHALL manter o carrinho ligado à loja, no endereço novo, sem mostrá-lo em outra loja que passe a usar o endereço antigo. (VITR-92, AC 9)
Proof: run integration | ✓ VITR-92

**C83** - WHEN o nome do arranjo ocupa mais de uma linha THEN o sistema SHALL mostrá-lo inteiro, sem cobrir o preço. (VITR-47, Edge Cases)
Proof: run integration | ✓ VITR-47

**C84** - WHILE a tela de `escolha-de-horario` não existe, WHEN o cliente abre o endereço dela THEN o sistema SHALL dizer que a etapa ainda não está disponível, manter o carrinho e oferecer a volta à loja. (VITR-93, Edge Cases)
Proof: run integration | ✓ VITR-93

**C85** - IF nome, descrição ou mensagem contém marcação HTML THEN o sistema SHALL mostrá-la como texto, sem executá-la. (VITR-48, Edge Cases)
Proof: run integration | ✓ VITR-48

**C86** - WHEN uma foto não carrega THEN o sistema SHALL manter o espaço dela e mostrar o nome do arranjo. (VITR-49, Edge Cases)
Proof: run integration | ✓ VITR-49

**C87** - WHEN a loja é despublicada com um cliente navegando THEN o sistema SHALL responder 404 na próxima página de loja, produto ou carrinho e não apagar o carrinho do navegador. (VITR-50, Edge Cases)
Proof: run integration | ✓ VITR-50

**C88** - WHILE a tela é mais larga que 560 px o sistema SHALL mostrar as páginas de produto e carrinho em uma coluna central de até 560 px. (VITR-51, Edge Cases)
Proof: run integration | ✓ VITR-51

**C89** - IF a API recebe um pedido de mais de 100 produtos por página THEN o sistema SHALL devolver no máximo 100. (VITR-52, Edge Cases)
Proof: run integration | ✓ VITR-52

**C90** - WHILE a pessoa pede menos movimento no sistema dela o sistema SHALL mostrar os blocos de carregamento sem animação. (VITR-53, Edge Cases)
Proof: run integration | ✓ VITR-53

**C91** - The system SHALL registrar as falhas de leitura da vitrine em log estruturado, com ID de correlação e sem o conteúdo do carrinho. (VITR-54, Edge Cases)
Proof: run integration | ✓ VITR-54

**C92** - The system SHALL passar no axe, sem violações de nível AA, na página da loja, no produto e no carrinho, com todos os controles operáveis por teclado. (VITR-55, Edge Cases)
Proof: run integration | ✓ VITR-55

**C93** - The system SHALL ter LCP de até 2,5 s na página da loja, medido com o Lighthouse em perfil móvel. (VITR-56, Edge Cases)
Proof: run integration | ✓ VITR-56 opens the page of a store within 2.5 seconds

**C94** - The system SHALL mostrar no rodapé da página da loja, no celular e no computador, o link "Falar com a loja", que abre uma conversa no WhatsApp com o telefone da loja, sem número de pedido. (VITR-94, AC 26)
Proof: run integration | ✓ VITR-94

---

## Handoff

**Dispatched:** none
**Settled mid-build:** none
**Walked:** none
