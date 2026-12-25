# Produtos Tasks

## Execution Protocol (MANDATORY -- do not skip)

Implement these tasks with the `tlc-spec-driven` skill: **activate it by name and follow its Execute flow and Critical Rules.** Do not search for skill files by filesystem path. The skill is the source of truth for the full flow (per-task cycle, sub-agent delegation, the walk, check_proofs, the Verifier and the screens sub-agent).

**If the skill cannot be activated, STOP and tell the user - do not proceed without it.**

---

**Design**: `.specs/features/produtos/design.md`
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
3. A fase 1 entra na `develop` antes das outras. Depois dela, a fase 2 roda ao mesmo tempo que as fases 3 e 4: a web segue o Contrato HTTP do design contra uma api falsa.
4. São três pull requests: fase 1; fases 2 a 4; fase 5 com a verificação.

---

## Test Coverage Matrix

> Generated from codebase, project guidelines, and spec - confirm before Execute. Guidelines found: `CONTRIBUTING.md`, `vitest.config.ts`, `docs/architecture/ENGINEERING_GUIDE.md` (seção 8).

| Code Layer | Required Test Type | Coverage Expectation | Location Pattern | Run Command |
| ---------- | ------------------ | -------------------- | ---------------- | ----------- |
| Funções puras: preço, textos, busca, conteúdo da foto e schemas | unit | Todos os ramos e os limites exatos da spec | `apps/**/src/**/*.unit.test.ts` | `pnpm test:unit` |
| Services, repositórios e rotas | integration | Um teste por critério, com PostgreSQL e SeaweedFS reais e duas lojas: sucesso, 401, 403, 404, 409, 422, 503 e concorrência | `apps/api/test/*.int.test.ts` | `pnpm test:integration` |
| Migration e permissões | integration | Cada restrição no limite, e o que `florize_app` não pode fazer | `apps/api/test/*.int.test.ts` | `pnpm test:integration` |
| Páginas e fotos na web | integration | Um teste por critério, no Chromium, contra uma api falsa com o contrato do design. A jornada usa tudo real | `apps/web/test/*.int.test.ts` | `pnpm test:integration` |
| Contêineres | integration | O envio de uma foto pelo ambiente completo | `scripts/test/*.stack.test.ts` | `pnpm test:stack` |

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

### Phase 1: Base

```
T2 → T3
T1
```

### Phase 2: Api

```
T4 → T6
T5 → T6
T6 → T7
T6 → T8
T7 → T9
T9 → T10
T8 → T11
T10 → T11
```

### Phase 3: Lista (web)

```
T12 → T13
T12 → T14
```

### Phase 4: Formulário (web)

```
T16 → T18
T17 → T18
T15 → T19
T18 → T19
T19 → T20
```

### Phase 5: Fechamento

```
T21
T22
T23
```

---

## Task Breakdown

### Phase 1 tasks: Base

#### T1: Guardar produtos e fotos

**What**: Migration e schema do Prisma com `products` e `product_images`, como em Data Models, e as correções de documentos listadas no fim do `design.md`
**Where**: `apps/api/prisma/migrations/20261227000000_products/migration.sql`
**Depends on**: None
**Requirement**: PROD-35, PROD-44, PROD-50, PROD-70, PROD-76

**Done when**:

- [x] Cada `CHECK` aceita o valor no limite e recusa o seguinte: nome, descrição, preço, posição da foto e arquivado à venda
- [x] `florize_app` não apaga produto nem altera `id`, `tenant_id` e `created_at`; apaga linhas de `product_images`
- [x] Uma foto não aponta para o produto de outra loja
- [x] `check-rls` aprova as duas tabelas, e o Prisma não acusa diferença entre schema e migrations
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(api): add the products tables`

#### T2: Configurar o armazenamento de fotos

**What**: Variáveis `S3_BUCKET`, `S3_REGION`, `S3_ENDPOINT` e `S3_PUBLIC_ENDPOINT`, só na api, com os valores locais em `compose.yaml` e `infra/local.env`
**Where**: `apps/api/src/shared/config/env.ts`
**Depends on**: None
**Requirement**: PROD-27

**Done when**:

- [x] A api não inicia sem `S3_BUCKET` e diz só o nome da variável
- [x] O worker inicia sem nenhuma variável do armazenamento
- [x] O ambiente em contêineres sobe com a porta `S3_PORT` padrão e com outra
- [x] A verificação `stack` passa

**Tests**: unit
**Gate**: stack
**Commit**: `feat(api): configure the photo storage`

#### T3: Autorizar, conferir e mostrar um arquivo

**What**: Porta `PhotoStorage` e a implementação com a biblioteca da AWS, testada com um SeaweedFS real
**Where**: `apps/api/src/catalog/s3-photo-storage.ts`
**Depends on**: T2
**Requirement**: PROD-19, PROD-25, PROD-28

**Done when**:

- [x] O envio autorizado de 10.485.760 bytes é aceito
- [x] São recusados: outro arquivo do mesmo tamanho, outro tamanho, outro tipo e uma autorização vencida
- [x] `readStart` devolve os primeiros bytes, `null` para arquivo inexistente e erro em até 7 s com o serviço parado
- [x] O endereço de leitura não muda dentro da mesma hora; sem assinatura, a leitura é recusada
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(api): sign the uploads of photos`

### Phase 2 tasks: Api

#### T4: Autorizar o envio de uma foto

**What**: `POST /product-photos`, com service, limites de tipo e tamanho e log de recusa
**Where**: `apps/api/src/catalog/photos.service.ts`
**Depends on**: T1, T3
**Requirement**: PROD-19, PROD-20, PROD-21, PROD-27, PROD-28, PROD-65

**Done when**:

- [x] Só `owner` recebe a autorização, e o arquivo vai para o caminho da loja da sessão
- [x] 10.485.760 bytes são aceitos, e 10.485.761, recusados com `PHOTO_TOO_LARGE`; tipo diferente, com `INVALID_PHOTO_TYPE`
- [x] A recusa entra no log com o ID de correlação, sem endereço assinado nem SHA-256
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(api): authorize the upload of a photo`

#### T5: Validar os dados do produto

**What**: Schemas do produto e da busca
**Where**: `apps/api/src/catalog/product.schemas.ts`
**Depends on**: None
**Requirement**: PROD-09, PROD-10, PROD-11, PROD-23, PROD-68, PROD-69, PROD-70, PROD-81

**Done when**:

- [x] Os limites exatos de nome, descrição e preço são aceitos, e o valor seguinte, recusado com o código do design
- [x] Todos os campos inválidos aparecem de uma vez
- [x] Descrição vazia ou só com espaços vira nula
- [x] Mais de 6 fotos ou foto repetida são recusadas
- [x] A verificação `quick` passa

**Tests**: unit
**Gate**: quick
**Commit**: `feat(api): validate a product`

#### T6: Criar um produto

**What**: `POST /products`, com a conferência das fotos, a regra de "à venda" e o repositório
**Where**: `apps/api/src/catalog/products.service.ts`
**Depends on**: T4, T5
**Requirement**: PROD-03, PROD-08, PROD-11, PROD-22, PROD-29, PROD-35, PROD-45, PROD-67, PROD-71, PROD-73, PROD-76

**Done when**:

- [x] O mesmo ID enviado duas vezes, em sequência ou ao mesmo tempo, deixa um produto só, com os últimos dados
- [x] Texto com extensão `.jpg`, foto não enviada e foto de outra loja são recusados com `INVALID_PHOTO`, sem gravar nada
- [x] Sem foto, o produto é salvo e fica indisponível
- [x] Uma loja no corpo é ignorada
- [x] Com o armazenamento parado, responde 503 e não grava nada
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(api): create a product`

#### T7: Ler e editar um produto

**What**: `GET` e `PUT /products/{id}`
**Where**: `apps/api/src/catalog/products.controller.ts`
**Depends on**: T6
**Requirement**: PROD-04, PROD-13, PROD-39, PROD-51, PROD-72, PROD-74, PROD-75, PROD-84

**Done when**:

- [x] Dois salvamentos ao mesmo tempo terminam com os dados e as fotos de um deles, sem mistura
- [x] Sem `isAvailable`, vale a disponibilidade que está no banco
- [x] Tirar a última foto deixa o produto indisponível; pôr uma foto não o liga sozinho
- [x] A foto removida sai da resposta, e o arquivo continua no armazenamento
- [x] Editar só o preço funciona com o armazenamento parado
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(api): edit a product`

#### T8: Listar e buscar produtos

**What**: `GET /products`, com `search_name`, contagens e páginas
**Where**: `apps/api/src/catalog/product.repository.ts`
**Depends on**: T6
**Requirement**: PROD-31, PROD-49, PROD-53, PROD-56, PROD-58, PROD-64, PROD-79

**Done when**:

- [x] "zinia" encontra "Zínias do campo", e "%" e "_" só encontram nomes com esses caracteres
- [x] A ordem é do mais novo ao mais antigo, sem repetir nem perder item entre páginas com a mesma data
- [x] `summary` não muda com a busca nem com a página
- [x] Um pedido de 500 por página devolve 100
- [x] A lista usa um número fixo de consultas, com 1 ou com 100 produtos
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(api): list the products`

#### T9: Ligar e desligar um produto

**What**: `PUT /products/{id}/availability`
**Where**: `apps/api/src/catalog/products.service.ts`
**Depends on**: T7
**Requirement**: PROD-32, PROD-33, PROD-34, PROD-36, PROD-38, PROD-51, PROD-77, PROD-78

**Done when**:

- [x] `owner` e `staff` ligam e desligam; repetir responde sucesso
- [x] Sem foto, responde 409 `PRODUCT_WITHOUT_PHOTO`
- [x] Ligar ao mesmo tempo em que outra pessoa salva sem fotos termina indisponível, em 20 rodadas
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(api): change the availability of a product`

#### T10: Arquivar um produto

**What**: `PUT /products/{id}/archive`
**Where**: `apps/api/src/catalog/products.service.ts`
**Depends on**: T9
**Requirement**: PROD-47, PROD-49, PROD-50, PROD-51, PROD-52

**Done when**:

- [x] O produto sai da lista, da busca e das contagens
- [x] Repetir responde sucesso e mantém a data
- [x] Editar e ligar um arquivado respondem 409 `PRODUCT_ARCHIVED`
- [x] Nome, preço e fotos continuam no banco
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(api): archive a product`

#### T11: Provar o isolamento e os registros

**What**: Testes de acesso cruzado, papéis e logs de todas as rotas
**Where**: `apps/api/test/products-access.int.test.ts`
**Depends on**: T8, T10
**Requirement**: PROD-42, PROD-43, PROD-44, PROD-45, PROD-65, PROD-80

**Done when**:

- [x] Para cada rota: 401 sem sessão, 403 com vínculo revogado e, nas de `owner`, 403 para `staff` antes de procurar o produto
- [x] Com o produto da loja B, a loja A recebe o mesmo corpo de um produto inexistente, e nada muda
- [x] Cada mudança gera um registro com o ID de correlação, sem nome, endereço assinado nem SHA-256
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `test(api): keep each store to its own products`

### Phase 3 tasks: Lista (web)

#### T12: Mostrar a lista de produtos

**What**: Página com tabela, contagens, carregamento, erro e lista vazia, como em `.specs/features/produtos/captures/painel-04a-produtos.png`
**Where**: `apps/web/src/app/painel/produtos/page.tsx`
**Depends on**: None
**Requirement**: PROD-30, PROD-31, PROD-40, PROD-57, PROD-59, PROD-60, PROD-61, PROD-62, PROD-63, PROD-64

**Done when**:

- [x] A tela confere com `.specs/features/produtos/captures/painel-04a-produtos.png`, com as diferenças aprovadas
- [x] `staff` não vê "Novo produto" nem "Editar"
- [x] Sem foto, há um espaço neutro e 0 em "Fotos"
- [x] A 320 px, só a tabela rola para o lado
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(web): list the products`

#### T13: Buscar e trocar de página

**What**: Busca e página no endereço, com a espera de 300 ms
**Where**: `apps/web/src/app/painel/produtos/product-search.tsx`
**Depends on**: T12
**Requirement**: PROD-53, PROD-54, PROD-55, PROD-56, PROD-57

**Done when**:

- [x] Digitar busca uma vez depois da pausa e volta à primeira página
- [x] Limpar mostra a lista completa
- [x] Sem resultado, a tela cita o texto digitado e oferece limpar
- [x] Voltar no navegador recupera a busca anterior
- [x] Uma página que não existe mais abre a última
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(web): search the products`

#### T14: Ligar e desligar na lista

**What**: Interruptor que muda na hora e volta se falhar
**Where**: `apps/web/src/app/painel/produtos/availability-switch.tsx`
**Depends on**: T12
**Requirement**: PROD-32, PROD-33, PROD-34, PROD-37, PROD-77

**Done when**:

- [x] A mudança aparece antes da resposta, e as contagens do topo acompanham
- [x] Em falha, volta à posição anterior e diz que nada foi salvo
- [x] Sem foto, fica "Desligado" e diz o motivo
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(web): change the availability in the list`

### Phase 4 tasks: Formulário (web)

#### T15: Entender o preço digitado

**What**: Funções que convertem "189,00" em 18900 e de volta
**Where**: `apps/web/src/app/painel/produtos/price.ts`
**Depends on**: None
**Requirement**: PROD-10, PROD-11

**Done when**:

- [x] Aceita "189", "189,5", "189,00" e "1.890,00"
- [x] Recusa vazio, texto, "0", "10.000,01", "1,999" e "189.00", com o texto de como corrigir
- [x] A verificação `quick` passa

**Tests**: unit
**Gate**: quick
**Commit**: `feat(web): read a typed price`

#### T16: Preparar uma foto

**What**: Abrir, reduzir até 1.600 px e calcular o SHA-256
**Where**: `apps/web/src/app/painel/produtos/prepare-photo.ts`
**Depends on**: None
**Requirement**: PROD-21, PROD-22, PROD-82, PROD-83

**Done when**:

- [x] Uma foto de 4.000×3.000 marcada como deitada sai em pé, com 1.200×1.600 e o mesmo formato
- [x] 1.600 px seguem byte a byte iguais; 1.601 px são reduzidos
- [x] Texto, GIF e JPG cortado com extensão `.jpg` são recusados com o nome
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(web): reduce a photo before the upload`

#### T17: Mostrar o envio que falhou

**What**: `PhotoUpload` com a lista de falhas, "Tentar de novo" e os arquivos que ficaram de fora
**Where**: `apps/web/src/components/photo-upload/photo-upload.tsx`
**Depends on**: None
**Requirement**: PROD-23, PROD-25

**Done when**:

- [x] Cada falha tem nome, motivo e "Tentar de novo" com o nome do arquivo para leitor de tela
- [x] A página de componentes mostra o estado novo
- [x] Os testes atuais do componente continuam passando
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(web): retry the upload of a photo`

#### T18: Enviar as fotos

**What**: Autorizar, enviar com porcentagem, falhar e tentar de novo
**Where**: `apps/web/src/app/painel/produtos/use-photo-uploads.ts`
**Depends on**: T16, T17
**Requirement**: PROD-14, PROD-15, PROD-16, PROD-17, PROD-18, PROD-19, PROD-20, PROD-23, PROD-24, PROD-25, PROD-26

**Done when**:

- [x] Vários arquivos vão juntos, e as fotos entram na ordem em que foram escolhidas
- [x] Um arquivo recusado não interrompe os outros
- [x] Com 5 fotos e 3 arquivos, entra 1, e a tela cita os 2 que ficaram de fora
- [x] "Tentar de novo" pede uma autorização nova
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(web): upload the photos of a product`

#### T19: Criar e editar um produto

**What**: Páginas do formulário e o salvamento, como em `.specs/features/produtos/captures/painel-04b-produto-formulario.png`
**Where**: `apps/web/src/app/painel/produtos/product-form.tsx`
**Depends on**: T15, T18
**Requirement**: PROD-01, PROD-02, PROD-03, PROD-04, PROD-05, PROD-06, PROD-07, PROD-08, PROD-09, PROD-10, PROD-12, PROD-26, PROD-39, PROD-41, PROD-51, PROD-67, PROD-68, PROD-69, PROD-72, PROD-73, PROD-74, PROD-76

**Done when**:

- [x] A tela confere com `.specs/features/produtos/captures/painel-04b-produto-formulario.png`, com as diferenças aprovadas
- [x] Uma nova tentativa depois de queda de conexão usa o mesmo ID
- [x] `isAvailable` só vai no envio se a pessoa mexeu no interruptor
- [x] `staff` vê o acesso negado, e a api não é consultada
- [x] Depois de salvar sem foto, a lista diz que o produto precisa de uma
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(web): create and edit a product`

#### T20: Arquivar pelo formulário

**What**: Botão, confirmação e volta à lista
**Where**: `apps/web/src/app/painel/produtos/archive-product.tsx`
**Depends on**: T19
**Requirement**: PROD-46, PROD-47, PROD-48, PROD-51

**Done when**:

- [x] A janela cita o nome do produto e os três efeitos
- [x] Esc e o botão de desistir não arquivam; durante o envio, a janela não fecha
- [x] Um produto já arquivado mostra o aviso e a volta à lista
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `feat(web): archive a product`

### Phase 5 tasks: Fechamento

#### T21: Percorrer a jornada com tudo real

**What**: Navegador, web, api, PostgreSQL e SeaweedFS: cadastrar com 3 fotos, editar, cancelar, desligar como `staff`, buscar e arquivar
**Where**: `apps/web/test/products-journey.int.test.ts`
**Depends on**: T20
**Requirement**: PROD-03, PROD-04, PROD-05, PROD-14, PROD-15, PROD-34, PROD-47, PROD-84

**Done when**:

- [x] A jornada passa três vezes seguidas
- [x] Com o armazenamento parado no meio, a foto falha e entra ao tentar de novo
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `test(web): cover the journey of a product`

#### T22: Conferir a acessibilidade

**What**: Axe e teclado em todos os estados da lista e do formulário
**Where**: `apps/web/test/products-accessibility.int.test.ts`
**Depends on**: T20
**Requirement**: PROD-66

**Done when**:

- [x] Sem violações AA a 320, 640 e 960 px
- [x] Todo controle funciona só com o teclado, e o foco volta ao lugar certo ao fechar a janela
- [x] A verificação `full` passa

**Tests**: integration
**Gate**: full
**Commit**: `test(web): check the products for accessibility`

#### T23: Enviar uma foto pelos contêineres

**What**: Envio pelo endereço público do ambiente que sobe com `node scripts/up.ts`
**Where**: `scripts/test/environment.stack.test.ts`
**Depends on**: T20
**Requirement**: PROD-14

**Done when**:

- [x] A foto autorizada pela api do contêiner é enviada, conferida ao salvar e aberta pelo endereço da lista
- [x] A verificação `stack` passa

**Tests**: integration
**Gate**: stack
**Commit**: `test: upload a photo through the containers`

---

## Checks

O título de cada teste começa pelo ID do critério. Quando um critério tem uma parte na api e outra na tela, os dois testes levam o ID; o check cita a linha que prova o critério inteiro.

PROD-13, 36 e 50 são provadas com o que existe hoje, porque ainda não há pedidos. PROD-29, 47 e 49 citam a vitrine, que também não existe: vale a situação guardada. As specs que criam pedidos e vitrine repetem essas provas (ver Risks & Concerns em `design.md`).

**C1** - WHEN `owner` usa "Editar" em um produto THEN o sistema SHALL mostrar o formulário preenchido com os dados desse produto, como em `.specs/features/produtos/captures/painel-04b-produto-formulario.png`. (PROD-01, AC 1)
Proof: browser captures/painel-04b-produto-formulario.running.png

**C2** - WHEN `owner` usa "Novo produto" THEN o sistema SHALL mostrar o mesmo formulário com nome, descrição, preço e fotos vazios. (PROD-02, AC 2)
Proof: run integration | ✓ PROD-02

**C3** - WHEN `owner` usa "Salvar produto" com dados válidos em um produto novo THEN o sistema SHALL criar um único produto na loja da sessão e voltar à lista, com ele visível. (PROD-03, AC 3)
Proof: run integration | ✓ PROD-03

**C4** - WHEN `owner` usa "Salvar produto" com dados válidos em um produto existente THEN o sistema SHALL gravar os dados novos e voltar à lista, com os valores atualizados. (PROD-04, AC 4)
Proof: run integration | ✓ PROD-04

**C5** - WHEN `owner` usa "Cancelar" no formulário THEN o sistema SHALL voltar à lista sem aplicar nenhuma mudança feita desde a abertura, incluindo fotos enviadas, fotos removidas e o interruptor. (PROD-05, AC 5)
Proof: run integration | ✓ PROD-05

**C6** - WHILE o formulário está aberto, WHEN `owner` muda o interruptor "À venda na loja" THEN o sistema SHALL aplicar a mudança só ao usar "Salvar produto". (PROD-06, AC 6)
Proof: run integration | ✓ PROD-06

**C7** - WHILE um salvamento está em andamento o sistema SHALL mostrar "Salvando" no botão e ignorar novos acionamentos dele. (PROD-07, AC 7)
Proof: run integration | ✓ PROD-07

**C8** - IF o mesmo salvamento de produto novo chega duas vezes, por clique duplo ou nova tentativa após queda de conexão, THEN o sistema SHALL manter um só produto. (PROD-08, AC 8)
Proof: run integration | ✓ PROD-08

**C9** - IF o nome está vazio ou só tem espaços THEN o sistema SHALL não salvar e mostrar, abaixo do campo, o que falta. (PROD-09, AC 9)
Proof: run integration | ✓ PROD-09

**C10** - IF o preço está vazio, não é um número, é menor que R$ 0,01, é maior que R$ 10.000,00 ou tem mais de duas casas decimais THEN o sistema SHALL não salvar e mostrar, abaixo do campo, como corrigir. (PROD-10, AC 10)
Proof: run integration | ✓ PROD-10

**C11** - WHEN `owner` salva o preço "189,00" THEN o sistema SHALL guardar o inteiro 18900, em centavos. (PROD-11, AC 11)
Proof: run integration | ✓ PROD-11

**C12** - IF o salvamento falha por erro do servidor ou queda de conexão THEN o sistema SHALL manter na tela tudo o que foi digitado, dizer que nada foi salvo e permitir tentar de novo. (PROD-12, AC 12)
Proof: run integration | ✓ PROD-12

**C13** - WHEN `owner` muda o preço ou o nome de um produto que já está em um pedido THEN o sistema SHALL manter nome, preço e total daquele pedido sem alteração. (PROD-13, AC 13)
Proof: run integration | ✓ PROD-13

**C14** - WHEN `owner` abre "Novo produto" THEN o sistema SHALL mostrar o interruptor "À venda na loja" em "Ligado". (PROD-67, AC 14)
Proof: run integration | ✓ PROD-67

**C15** - IF o nome tem mais de 80 caracteres THEN o sistema SHALL não salvar e dizer, abaixo do campo, que o limite é 80. (PROD-68, AC 15)
Proof: run integration | ✓ PROD-68

**C16** - IF a descrição tem mais de 1.000 caracteres THEN o sistema SHALL não salvar e dizer, abaixo do campo, que o limite é 1.000. (PROD-69, AC 16)
Proof: run integration | ✓ PROD-69

**C17** - WHEN o nome tem 80 caracteres, a descrição tem 1.000 e o preço é R$ 10.000,00 THEN o sistema SHALL salvar o produto. (PROD-70, AC 17)
Proof: run integration | ✓ PROD-70

**C18** - WHEN `owner` salva um produto com o mesmo nome de outro da loja THEN o sistema SHALL aceitar os dois. (PROD-71, AC 18)
Proof: run integration | ✓ PROD-71

**C19** - WHEN dois formulários do mesmo produto são salvos, um depois do outro, THEN o sistema SHALL manter nome, descrição, preço e fotos do último salvamento. (PROD-72, AC 19)
Proof: run integration | ✓ PROD-72

**C20** - WHEN `owner` salva um produto com a descrição vazia ou só com espaços THEN o sistema SHALL salvar o produto sem descrição. (PROD-81, AC 20)
Proof: run integration | ✓ PROD-81

**C21** - WHEN `owner` usa "Enviar fotos" e escolhe um ou mais arquivos, ou os arrasta para essa área, THEN o sistema SHALL enviar cada um e mostrar seu nome e a porcentagem enviada. (PROD-14, AC 1)
Proof: run integration | ✓ PROD-14

**C22** - WHEN o envio de uma foto termina THEN o sistema SHALL mostrá-la no formulário, depois das que já existiam. (PROD-15, AC 2)
Proof: run integration | ✓ PROD-15

**C23** - The system SHALL marcar a primeira foto do produto, e só ela, com "Principal". (PROD-16, AC 3)
Proof: run integration | ✓ PROD-16

**C24** - WHEN `owner` usa "Remover foto" THEN o sistema SHALL tirar a foto do formulário. (PROD-17, AC 4)
Proof: run integration | ✓ PROD-17

**C25** - WHEN a foto principal é removida e há outras THEN o sistema SHALL passar "Principal" para a seguinte. (PROD-18, AC 5)
Proof: run integration | ✓ PROD-18

**C26** - WHEN o arquivo é JPG ou PNG e tem exatamente 10 MB THEN o sistema SHALL aceitá-lo. (PROD-19, AC 6)
Proof: run integration | ✓ PROD-19

**C27** - IF o arquivo passa de 10 MB THEN o sistema SHALL recusá-lo e dizer o nome do arquivo e o limite de 10 MB. (PROD-20, AC 7)
Proof: run integration | ✓ PROD-20

**C28** - IF o arquivo não é JPG nem PNG THEN o sistema SHALL recusá-lo com o nome e o motivo, no formato "tulipas.heic não é JPG nem PNG". (PROD-21, AC 8)
Proof: run integration | ✓ PROD-21

**C29** - IF o conteúdo do arquivo não é uma imagem JPG ou PNG, mesmo com extensão `.jpg` ou `.png`, THEN o sistema SHALL recusá-lo e não associá-lo a nenhum produto. (PROD-22, AC 9)
Proof: run integration | ✓ PROD-22

**C30** - IF o envio levaria o produto a mais de 6 fotos THEN o sistema SHALL aceitar só até completar 6 e dizer quais arquivos ficaram de fora. (PROD-23, AC 10)
Proof: run integration | ✓ PROD-23

**C31** - IF um arquivo do grupo é recusado THEN o sistema SHALL continuar o envio dos demais. (PROD-24, AC 11)
Proof: run integration | ✓ PROD-24

**C32** - IF o envio de uma foto falha por queda de conexão ou indisponibilidade do armazenamento THEN o sistema SHALL dizer qual arquivo falhou, permitir tentar de novo e manter os outros campos e fotos do formulário. (PROD-25, AC 12)
Proof: run integration | ✓ PROD-25

**C33** - WHILE há foto sendo enviada o sistema SHALL impedir "Salvar produto" e dizer que o envio está em andamento. (PROD-26, AC 13)
Proof: run integration | ✓ PROD-26

**C34** - The system SHALL emitir a autorização temporária de envio só para `owner`, para um único arquivo e para a loja da sessão. (PROD-27, AC 14)
Proof: run integration | ✓ PROD-27

**C35** - IF a autorização de envio venceu ou é usada para um arquivo diferente do autorizado THEN o sistema SHALL recusar o envio. (PROD-28, AC 15)
Proof: run integration | ✓ PROD-28

**C36** - WHILE uma foto enviada não pertence a um produto salvo o sistema SHALL não mostrá-la na lista nem na vitrine. (PROD-29, AC 16)
Proof: run integration | ✓ PROD-29

**C37** - WHEN `owner` salva um produto sem nenhuma foto e com o interruptor ligado THEN o sistema SHALL salvar os dados, deixar o produto indisponível e dizer que ele precisa de uma foto para ficar à venda. (PROD-73, AC 17)
Proof: run integration | ✓ PROD-73

**C38** - WHEN `owner` remove a última foto de um produto à venda e usa "Salvar produto" THEN o sistema SHALL salvar, tirar o produto de venda e dizer que ele precisa de uma foto para voltar. (PROD-74, AC 18)
Proof: run integration | ✓ PROD-74

**C39** - WHEN `owner` põe uma foto em um produto indisponível e salva sem ligar o interruptor THEN o sistema SHALL mantê-lo indisponível. (PROD-75, AC 19)
Proof: run integration | ✓ PROD-75

**C40** - The system SHALL manter as fotos na ordem em que foram enviadas, sem oferecer troca de ordem nem de foto principal. (PROD-76, AC 20)
Proof: run integration | ✓ PROD-76

**C41** - WHEN o maior lado da foto escolhida passa de 1.600 pixels THEN o sistema SHALL reduzi-la no navegador, antes do envio, para 1.600 pixels no maior lado, com a mesma proporção, o mesmo formato e o mesmo lado para cima. (PROD-82, AC 21)
Proof: run integration | ✓ PROD-82

**C42** - WHEN o maior lado da foto escolhida tem até 1.600 pixels THEN o sistema SHALL enviá-la sem alteração. (PROD-83, AC 22)
Proof: run integration | ✓ PROD-83

**C43** - WHEN uma foto é removida de um produto salvo, ou enviada e não salva, THEN o sistema SHALL tirá-la das telas e manter o arquivo no armazenamento. (PROD-84, AC 23)
Proof: run integration | ✓ PROD-84

**C44** - WHEN `owner` abre "Produtos" THEN o sistema SHALL mostrar a lista como em `.specs/features/produtos/captures/painel-04a-produtos.png`. (PROD-30, AC 1)
Proof: browser captures/painel-04a-produtos.running.png

**C45** - The system SHALL mostrar no topo o total de produtos não arquivados da loja e quantos estão à venda, sem mudar com a busca nem com a página. (PROD-31, AC 2)
Proof: run integration | ✓ PROD-31

**C46** - WHEN `owner` desliga o interruptor de um produto na lista THEN o sistema SHALL marcá-lo como indisponível na hora e mostrar "Desligado". (PROD-32, AC 3)
Proof: run integration | ✓ PROD-32

**C47** - WHEN `owner` ou `staff` liga o interruptor de um produto indisponível que tem ao menos uma foto THEN o sistema SHALL colocá-lo à venda na hora e mostrar "Ligado". (PROD-33, AC 4)
Proof: run integration | ✓ PROD-33

**C48** - WHEN `staff` desliga o interruptor de um produto à venda THEN o sistema SHALL marcá-lo como indisponível na hora e mostrar "Desligado". (PROD-34, AC 5)
Proof: run integration | ✓ PROD-34

**C49** - The system SHALL considerar um produto à venda somente se o interruptor estiver ligado, ele tiver ao menos uma foto e não estiver arquivado. (PROD-35, AC 6)
Proof: run integration | ✓ PROD-35

**C50** - WHEN um produto que está em um pedido fica indisponível THEN o sistema SHALL manter o pedido e a situação dele sem alteração. (PROD-36, AC 7)
Proof: run integration | ✓ PROD-36

**C51** - IF a mudança do interruptor falha THEN o sistema SHALL voltar o controle à posição anterior e dizer que a mudança não foi salva. (PROD-37, AC 8)
Proof: run integration | ✓ PROD-37

**C52** - IF duas pessoas pedem a mesma situação para o mesmo produto THEN o sistema SHALL aceitar as duas e manter a situação pedida. (PROD-38, AC 9)
Proof: run integration | ✓ PROD-38

**C53** - WHILE `owner` tem o formulário aberto, WHEN outra pessoa muda a disponibilidade do produto e `owner` salva com ao menos uma foto e sem ter mexido no interruptor, o sistema SHALL manter a disponibilidade definida pela outra pessoa. (PROD-39, AC 10)
Proof: run integration | ✓ PROD-39

**C54** - IF `owner` ou `staff` liga o interruptor de um produto sem foto THEN o sistema SHALL recusar com 409, manter "Desligado" e dizer que o produto precisa de uma foto para ficar à venda. (PROD-77, AC 11)
Proof: run integration | ✓ PROD-77

**C55** - IF uma pessoa liga o interruptor no mesmo momento em que outra salva o produto sem fotos THEN o sistema SHALL terminar com o produto indisponível. (PROD-78, AC 12)
Proof: run integration | ✓ PROD-78

**C56** - The system SHALL listar os produtos do cadastrado mais recentemente ao mais antigo, inclusive no resultado da busca. (PROD-79, AC 13)
Proof: run integration | ✓ PROD-79

**C57** - WHEN `staff` abre "Produtos" THEN o sistema SHALL mostrar a lista, a busca e os interruptores, sem "Novo produto", "Editar" nem opção de arquivar. (PROD-40, AC 1)
Proof: run integration | ✓ PROD-40

**C58** - IF `staff` abre o endereço do formulário de produto THEN o sistema SHALL mostrar a tela de acesso negado definida em `cadastro-e-login`, sem dados do formulário. (PROD-41, AC 2)
Proof: run integration | ✓ PROD-41

**C59** - IF `staff` pede à API para criar, editar ou arquivar um produto, ou para enviar ou remover uma foto, THEN o sistema SHALL responder 403 e não mudar nada, mesmo que o produto não exista ou seja de outra loja. (PROD-42, AC 3)
Proof: run integration | ✓ PROD-42

**C60** - IF alguém sem sessão válida chama qualquer operação de produtos do painel THEN o sistema SHALL responder 401. (PROD-43, AC 4)
Proof: run integration | ✓ PROD-43

**C61** - IF uma pessoa com o papel exigido pede para ver, editar, arquivar, mudar a disponibilidade ou enviar foto de um produto de outra loja THEN o sistema SHALL responder o mesmo 404 de um produto inexistente e não mudar nada. (PROD-44, AC 5)
Proof: run integration | ✓ PROD-44

**C62** - IF a requisição informa uma loja no corpo THEN o sistema SHALL usar somente a loja da sessão. (PROD-45, AC 6)
Proof: run integration | ✓ PROD-45

**C63** - IF o vínculo da pessoa com a loja foi revogado THEN o sistema SHALL responder 403 a qualquer operação de produtos, antes de procurar o produto. (PROD-80, AC 7)
Proof: run integration | ✓ PROD-80

**C64** - WHEN `owner` pede para arquivar um produto a partir do formulário dele THEN o sistema SHALL abrir uma confirmação que cita o nome do produto e diz que ele sai da lista e da vitrine, que os pedidos existentes continuam e que não dá para desfazer. (PROD-46, AC 1)
Proof: run integration | ✓ PROD-46

**C65** - WHEN `owner` confirma o arquivamento THEN o sistema SHALL arquivar o produto e voltar à lista, sem ele. (PROD-47, AC 2)
Proof: run integration | ✓ PROD-47

**C66** - WHEN `owner` desiste da confirmação, pelo botão ou por Esc, THEN o sistema SHALL fechar a janela sem arquivar. (PROD-48, AC 3)
Proof: run integration | ✓ PROD-48

**C67** - The system SHALL excluir produtos arquivados da lista, da busca e das contagens do painel. (PROD-49, AC 4)
Proof: run integration | ✓ PROD-49

**C68** - WHEN um produto que está em pedidos é arquivado THEN o sistema SHALL manter nos pedidos o nome, o preço e a foto do produto. (PROD-50, AC 5)
Proof: run integration | ✓ PROD-50

**C69** - IF uma tela antiga tenta editar ou ligar um produto já arquivado THEN o sistema SHALL recusar com 409, não mudar nada e dizer que o produto foi arquivado. (PROD-51, AC 6)
Proof: run integration | ✓ PROD-51

**C70** - IF o mesmo arquivamento é pedido duas vezes THEN o sistema SHALL responder com sucesso às duas e manter a data do primeiro. (PROD-52, AC 7)
Proof: run integration | ✓ PROD-52

**C71** - WHEN a pessoa digita em "Buscar produto" THEN o sistema SHALL mostrar só os produtos não arquivados cujo nome contém o texto digitado, em qualquer posição, sem diferenciar acentos nem maiúsculas. (PROD-53, AC 1)
Proof: run integration | ✓ PROD-53

**C72** - WHEN a pessoa limpa a busca THEN o sistema SHALL mostrar de novo a lista completa, na primeira página. (PROD-54, AC 2)
Proof: run integration | ✓ PROD-54

**C73** - IF nenhum produto corresponde à busca THEN o sistema SHALL dizer que nada foi encontrado para o texto digitado e permitir limpar a busca. (PROD-55, AC 3)
Proof: run integration | ✓ PROD-55

**C74** - WHEN a lista ou o resultado da busca tem mais de 20 produtos THEN o sistema SHALL mostrar 20 por página e permitir ir à página anterior e à seguinte. (PROD-56, AC 4)
Proof: run integration | ✓ PROD-56

**C75** - WHEN há 20 produtos ou menos THEN o sistema SHALL não mostrar o controle de páginas. (PROD-57, AC 5)
Proof: run integration | ✓ PROD-57

**C76** - IF a API recebe um pedido de mais de 100 produtos por página THEN o sistema SHALL devolver no máximo 100. (PROD-58, AC 6)
Proof: run integration | ✓ PROD-58

**C77** - WHEN a loja ainda não tem produtos THEN o sistema SHALL dizer que não há arranjos cadastrados e oferecer "Novo produto" somente a `owner`. (PROD-59, caso de borda)
Proof: run integration | ✓ PROD-59

**C78** - WHILE a lista carrega o sistema SHALL mostrar blocos no formato da tabela, sem texto de erro nem de lista vazia. (PROD-60, caso de borda)
Proof: run integration | ✓ PROD-60

**C79** - IF a lista não carrega THEN o sistema SHALL dizer que não foi possível carregar os produtos e oferecer "Tentar de novo". (PROD-61, caso de borda)
Proof: run integration | ✓ PROD-61

**C80** - WHILE a janela é mais estreita que a tabela o sistema SHALL rolar a tabela na horizontal dentro do próprio espaço, sem rolagem horizontal da página. (PROD-62, caso de borda)
Proof: run integration | ✓ PROD-62

**C81** - IF nome ou descrição contém marcação HTML THEN o sistema SHALL mostrá-la como texto, sem executá-la. (PROD-63, caso de borda)
Proof: run integration | ✓ PROD-63

**C82** - WHEN um produto não tem foto THEN o sistema SHALL mostrar na lista um espaço neutro no lugar dela e 0 em "Fotos". (PROD-64, caso de borda)
Proof: run integration | ✓ PROD-64

**C83** - The system SHALL registrar criação, edição, arquivamento, mudança de disponibilidade e recusa de foto em log estruturado com ID de correlação, sem a autorização de envio no texto. (PROD-65, caso de borda)
Proof: run integration | ✓ PROD-65

**C84** - The system SHALL passar no axe, sem violações de nível AA, na lista e no formulário, com todos os controles operáveis por teclado. (PROD-66, caso de borda)
Proof: run integration | ✓ PROD-66

**C85** - WHEN `owner` abre "Editar" em um produto THEN o sistema SHALL preencher nome, descrição, preço, interruptor e fotos com o que está salvo. (PROD-01, AC 1)
Proof: run integration | ✓ PROD-01

**C86** - WHEN a pessoa digita "189,00", "189" ou "1.890,00" THEN a tela SHALL entender 18900, 18900 e 189000 centavos. (PROD-11, AC 11)
Proof: run unit | ✓ PROD-11

**C87** - WHEN `owner` envia uma foto no ambiente em contêineres THEN o sistema SHALL aceitá-la pelo endereço público do armazenamento. (PROD-14, AC 1)
Proof: run stack | ✓ PROD-14

---

## Handoff

**Settled mid-build:** none
**Dispatched:** fase 1 (T1 a T3) no PR #21; fases 2 a 4 (T4 a T20) no PR #22; fase 5 (T21 a T23); Verifier em `95621ac` (api), em `fc8961b` (telas) e em `112343d` (achados fechados)
**Walked:** none
