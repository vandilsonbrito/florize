# Vitrine e carrinho Design

**Spec**: `.specs/features/vitrine-e-carrinho/spec.md` (aprovada em 25/12/2026)
**Status**: Approved
**Approved**: 2026-12-25 - user: "aprovo o plano, pode seguir e mergear os três PRs"

Segue `docs/architecture/ENGINEERING_GUIDE.md` (AD-032), citado aqui como "guia".

"Medido" quer dizer executado nesta máquina, com o Chromium. O restante segue peças que já existem no código ou a documentação do Next.js 16.5.

**Nenhum serviço pago. Uma ferramenta de teste nova, `lighthouse` (Apache-2.0, gratuita), que não vai para a aplicação.**

---

## Architecture Overview

A página é montada no servidor a cada visita, então preço e disponibilidade são sempre os atuais. O carrinho vive só no navegador.

```mermaid
sequenceDiagram
  participant N as navegador
  participant W as web
  participant A as api
  participant S as armazenamento
  N->>W: abre /loja/casa-jacinta
  W->>A: GET /stores/casa-jacinta
  A-->>W: loja publicada, ou 404 igual para todas as outras
  W->>A: GET /stores/casa-jacinta/products
  W-->>N: página com 24 arranjos
  N->>S: baixa a cópia pequena das fotos que estão perto da tela
  Note over N: adicionar, mudar e remover gravam no próprio navegador
  N->>W: abre o carrinho
  N->>A: GET /stores/casa-jacinta/products?ids=...
  A-->>N: preço atual dos que estão à venda
  Note over N: quem não voltou na resposta está indisponível
```

| Parte | O que ganha |
|---|---|
| `catalog` (api) | Rotas públicas da loja e uma cópia pequena de cada foto |
| `tenants` (api) | O perfil público passa a ter o ID e o telefone da loja |
| Banco | Nada muda |
| Web | Páginas em `/loja/[slug]` e as regras do carrinho |

---

## Options and Recommendations

A primeira opção de cada tabela é a recomendada.

### 1. Como deixar as fotos leves na vitrine

Hoje cada foto tem um arquivo só, de até 1.600 px. A lista mostra 24 em espaços pequenos.

| Opção | A favor | Contra |
|---|---|---|
| **A. O navegador da loja cria também uma cópia de 800 px ao enviar (recomendada)** | Sem custo no servidor e sem biblioteca. O caminho do envio já existe | Dois arquivos por foto. As fotos já enviadas no ambiente local precisam ser enviadas de novo |
| B. O Next.js reduz a foto quando alguém abre a página | Nada muda no envio | Gasta processador da única máquina. O endereço assinado muda a cada hora, e cada foto seria reduzida de novo |
| C. Usar a foto grande | Nenhum trabalho | Quem rola a página inteira baixa cerca de 9,6 MB no celular, em vez de 1,7 MB |

Medido com as fotos do projeto, em JPG com qualidade 0,85:

| Maior lado | Peso médio |
|---|---|
| 1.600 px, foto de celular (medido em `produtos`) | 400 KB |
| 1.024 px | 99 KB |
| **800 px** | **72 KB** |
| 640 px | 52 KB |

800 px cobre o maior espaço do cartão: 346 px no computador com tela de alta densidade e 173 px no celular. WebP teria metade do peso, mas o Safari não cria esse formato no navegador.

### 2. Guardar ou não a página pronta

| Opção | A favor | Contra |
|---|---|---|
| **A. Montar a cada visita (recomendada)** | Loja despublicada e arranjo desligado somem na hora (VITR-05, VITR-50) | Duas consultas pequenas por visita |
| B. Guardar a página por alguns segundos | Menos consultas | O cliente veria arranjo que já saiu, e o endereço assinado das fotos poderia vencer |

### 3. Onde guardar o carrinho

| Opção | A favor | Contra |
|---|---|---|
| **A. `localStorage`, com código nosso (recomendada)** | Sobrevive a fechar o navegador e avisa as outras abas. Sem biblioteca | Cerca de 100 linhas nossas |
| B. Cookie | O servidor saberia do carrinho | A mensagem do cartão iria ao servidor em toda visita, contra a VITR-46 |
| C. Biblioteca de estado | Menos código de sincronização | Mais uma dependência para um caso só |

### 4. Como medir os 2,5 segundos

| Opção | A favor | Contra |
|---|---|---|
| **A. Lighthouse na suíte de testes (recomendada)** | É a medida pedida pela RNF-08, repetida em todo PR | Ferramenta de desenvolvimento de cerca de 20 MB. Alguns segundos a mais no CI |
| B. Medir à mão antes de publicar | Nada a instalar | Uma mudança futura poderia deixar a página lenta sem ninguém ver |

---

## Code Reuse Analysis

### Existing Components to Leverage

| Component | Location | How to Use |
|---|---|---|
| Acesso `storefront` | `apps/api/src/tenants/access.guard.ts` | Já responde o mesmo 404 para loja inexistente e não publicada, e tira a loja do endereço |
| `kept` e `PRODUCT` | `apps/api/src/catalog/product.repository.ts` | Base das consultas públicas, com `isAvailable: true` |
| Páginas | `apps/api/src/shared/http/pagination.ts` | "Ver mais arranjos" usa o mesmo formato (guia, seção 7) |
| Envio de fotos | `apps/web/src/app/painel/produtos/prepare-photo.ts`, `upload-photo.ts` | Preparam e enviam a segunda cópia |
| `ProductCard` | `apps/web/src/components/product-card/` | Ganha o espaço neutro com o nome quando a foto falha |
| `ScreenState`, `IconButton`, `Field`, `Alert`, `Logo`, `Button`, `Loading` | `apps/web/src/components/` | Como estão |
| Leitura no servidor | `apps/web/src/lib/api-fetch.ts` | Com o ID de correlação |
| Foto do buquê | `apps/web/src/app/entrar/buque-astromelias.webp` | A mesma imagem, em dois tamanhos |

### Integration Points

| System | Integration Method |
|---|---|
| `escolha-de-horario` | Troca a página temporária em `/loja/[slug]/horario` e lê a quantidade com `useCart` |
| `areas-de-entrega` | Passa a devolver o endereço no perfil público quando a retirada está ligada |
| `checkout-e-reserva` | Lê os itens com `useCart` e confere tudo de novo |
| `pagamento-asaas` | Chama `clearCart(storeId)` ao confirmar o pedido |

---

## Components

### Cópia pequena da foto (api e web)

- **Purpose**: ter um arquivo leve para a lista.
- **Location**: `apps/api/src/catalog/photos.service.ts`; `apps/web/src/app/painel/produtos/prepare-photo.ts` e `upload-photo.ts`
- **Interfaces**:
  - `authorize(actor, { contentType, size, sha256, small: { size, sha256 } })`, que devolve duas autorizações para o mesmo ID
  - `getSmallUrl(key): Promise<string>`
- **Reuses**: `PhotoStorage`, sem mudança

O arquivo fica em `{loja}/{foto}-small`. É sempre JPG, com fundo branco, até 1 MB. A tela envia a pequena e depois a grande, e a porcentagem mostrada é a da grande. Se qualquer uma falha, a foto falha, com "Tentar de novo". Ao salvar o produto, a api confere as duas das fotos novas.

`POST /product-photos` passa a receber `small` e a devolver os dois endereços. Uma cópia maior que 1 MB responde 422, com `PHOTO_TOO_LARGE` em `small.size`.

```json
{ "id": "0b6f...", "url": "http://127.0.0.1:8333/...", "headers": { "Content-Type": "image/png" },
  "small": { "url": "http://127.0.0.1:8333/...-small", "headers": { "Content-Type": "image/jpeg" } } }
```

### Rotas públicas (api)

- **Purpose**: o que qualquer pessoa pode ler de uma loja publicada.
- **Location**: `apps/api/src/catalog/storefront-products.controller.ts` e `storefront-products.service.ts`; `apps/api/src/tenants/stores.controller.ts`
- **Interfaces**:
  - `list(tenantId, query): Promise<Page<StorefrontProduct>>`
  - `get(tenantId, id): Promise<StorefrontProductDetails>`
- **Reuses**: `ProductRepository`, com um filtro "à venda" único para as três leituras

#### Contrato HTTP

| Rota | Busca | Sucesso | Erro |
|---|---|---|---|
| `GET /stores/{slug}` | - | 200, perfil | 404 |
| `GET /stores/{slug}/products` | `?page=&pageSize=` ou `?ids=a,b` | 200, página | 404; 422 com ID malformado ou mais de 20 IDs |
| `GET /stores/{slug}/products/{id}` | - | 200, arranjo | 404 |

```json
{ "id": "018f...", "name": "Casa Jacinta", "phone": "41999990000" }
```

```json
{ "items": [{ "id": "7c1e...", "name": "Tulipas", "priceCents": 15900, "photoUrl": "http://127.0.0.1:8333/..." }],
  "page": 1, "pageSize": 24, "totalItems": 41 }
```

```json
{ "id": "7c1e...", "name": "Tulipas", "description": "Dez tulipas rosa.", "priceCents": 15900,
  "photos": [{ "id": "0b6f...", "url": "http://127.0.0.1:8333/..." }] }
```

- As três rotas usam `@Access('storefront')`. O 404 tem sempre o mesmo corpo.
- `photoUrl` é a cópia pequena. `photos` são as grandes, na ordem da loja.
- `?ids=` devolve só os que estão à venda nesta loja. Quem falta está indisponível, sem dizer o motivo. O limite é 20, o de arranjos por pedido.
- O perfil não tem endereço nem dado algum da pessoa dona da loja.
- O registro de cada requisição guarda só o padrão da rota, e não a busca. Os IDs do carrinho não vão para o log.

### Regras do carrinho (web)

- **Purpose**: somar, juntar, limitar e editar, sem tela.
- **Location**: `apps/web/src/lib/cart/cart.ts` (funções puras), `cart-storage.ts` e `use-cart.ts`
- **Interfaces**:
  - `addItem`, `updateItem`, `changeQuantity`, `removeItem`: recebem o carrinho e devolvem outro
  - `useCart(storeId)`: itens, ações e se o navegador guarda dados
  - `clearCart(storeId)`

| Regra | Como |
|---|---|
| Uma linha por arranjo e mensagem | Espaços no começo e no fim da mensagem não contam |
| Até 20 arranjos | Conferido em toda mudança. Ao editar, a própria linha não conta em dobro |
| Um carrinho por loja | A chave é `florize:cart:{ID da loja}`. O endereço da loja pode mudar, e o ID não (VITR-92) |
| Duas abas | Toda mudança lê de novo o que está gravado antes de escrever, e o evento `storage` avisa a outra aba |
| Dado corrompido ou de outro formato | Conferido ao ler, com um número de versão. Se não serve, o carrinho abre vazio |
| Navegador que não guarda | O carrinho fica na memória da página, com o aviso |
| 200 caracteres | Emoji conta como 1, como na api |

### Páginas (web)

- **Purpose**: `/loja/[slug]`, `/loja/[slug]/produtos/[produto]`, `/loja/[slug]/carrinho` e `/loja/[slug]/horario`, os endereços sugeridos em `COMECE-AQUI.md`.
- **Location**: `apps/web/src/app/loja/[slug]/`

| Arquivo | Função |
|---|---|
| `layout.tsx`, `read-store.ts` | Lê a loja. Se não estiver publicada, responde o 404 geral do site |
| `page.tsx`, `storefront-header.tsx`, `hero.tsx`, `store-footer.tsx`, `storefront-skeleton.tsx`, `error.tsx` | Página da loja |
| `more-products.tsx` | "Ver mais arranjos", descartando ID repetido |
| `produtos/[produto]/page.tsx`, `photo-gallery.tsx`, `product-options.tsx`, `not-found.tsx` | Página do arranjo, para adicionar e para editar |
| `carrinho/page.tsx`, `cart-items.tsx`, `use-price-check.ts`, `empty-cart.tsx` | Carrinho |
| `horario/page.tsx` | Página temporária |

**Comportamento**

- **404 de verdade.** A loja é lida antes de qualquer envio ao navegador, para a resposta sair com o código 404. Só a lista de arranjos chega depois, com os blocos de carregamento.
- **Fotos do arranjo.** Uma faixa que desliza com o dedo e com as setas do teclado, sem biblioteca. Em aparelhos com mouse, aparecem duas setas sobre a foto, porque não há como deslizar.
- **Editar um item.** O endereço leva só um código da linha, `?item=...`. A mensagem do cartão nunca vai no endereço, que fica no histórico e nos registros. O botão diz "Salvar alterações, R$ 378,00".
- **Voltar do carrinho.** O ícone e "Adicionar ao carrinho" levam `?de={arranjo}` quando a pessoa está na página de um arranjo. Sem isso, a volta é para a loja.
- **Preço que mudou.** O carrinho guarda o preço que a pessoa viu. O novo só ocupa esse lugar quando ela segue para o horário.
- **Foto no carrinho.** O endereço de uma foto vence em até 2 horas, então não é guardado. Ele vem com a conferência de preços. Até lá, ou se ela falhar, o espaço mostra o nome.
- **Contato.** `https://wa.me/55{telefone}`, sem mensagem pronta.

---

## Data Models

Nenhuma tabela nova. No navegador:

```ts
interface SavedCart {
  version: 1;
  items: CartItem[];
}

interface CartItem {
  /** Identifica a linha, para editar sem pôr a mensagem no endereço. */
  id: string;
  productId: string;
  name: string;
  quantity: number;
  /** Vazia quando não há cartão. */
  message: string;
  /** O preço que o cliente viu. */
  seenPriceCents: number;
}
```

A mensagem do cartão fica legível no navegador de quem escreveu. A spec pede isso (VITR-46), e outra pessoa que use o mesmo aparelho consegue lê-la.

---

## Execution Model

| Onda | Fases | Arquivos |
|---|---|---|
| 1 | 1 (foto pequena e rotas da api) e 2 (regras do carrinho), ao mesmo tempo | `apps/api/` e o envio de fotos; `apps/web/src/lib/cart/` |
| 2 | 3 (páginas) | `apps/web/src/app/loja/` |
| 3 | 4 (fechamento) | Testes, medição e verificação independente |

Três pull requests para a `develop`, um por onda. Testes pesados rodam um por vez.

---

## Error Handling Strategy

| Error Scenario | Handling | User Impact |
|---|---|---|
| Loja inexistente, despublicada ou com endereço antigo | 404 igual | "Página não encontrada" |
| Arranjo indisponível, arquivado, inexistente ou de outra loja | 404 igual | A página oferece "Ver os arranjos da loja" |
| Arranjos não carregam | `error.tsx` | "Não foi possível carregar", com o carrinho salvo e "Tentar de novo" |
| "Ver mais arranjos" falha | Mantém os que estão na tela | Aviso e o mesmo botão |
| Conferência de preços falha | Mantém os preços salvos | Aviso, "Tentar de novo" e o caminho livre para seguir |
| Foto não carrega | Mantém o espaço | Nome do arranjo no lugar |
| Navegador não guarda dados | Carrinho na memória | Aviso de que ele some ao fechar a página |
| Dado do carrinho corrompido | Carrinho vazio | Nenhum erro na tela |

---

## Risks & Concerns

| Concern | Location (file:line) | Impact | Mitigation |
|---|---|---|---|
| Fotos enviadas antes desta mudança não têm a cópia pequena | `apps/api/src/catalog/photos.service.ts` | No ambiente local, aparecem com o nome no lugar da foto | Nada foi publicado. Basta enviá-las de novo no formulário |
| O 404 no `layout.tsx` com o código HTTP certo ainda não foi executado | `apps/web/src/app/loja/[slug]/layout.tsx` | Sem ele, a loja não publicada responderia 200 | A T10 começa pelo teste do código da resposta |
| Loja despublicada com o cliente já navegando nela | `produtos/[produto]/not-found.tsx` | Ao tocar em um arranjo, ele vê o 404 do arranjo, e o da loja só no toque seguinte | Aceito: ele já conhecia a loja, e nada novo é mostrado |
| "Ver mais" por número de página | Guia, seção 7 | Se um arranjo sai de venda no meio, outro pode não aparecer até recarregar | Aceito no guia. Nenhum aparece repetido |
| A foto grande do topo pesa 196 KB | `apps/web/src/app/entrar/buque-astromelias.webp` | É provavelmente o maior elemento, o que a LCP mede | Uma versão menor para o celular, e a medição na T19 |
| A medição varia com a carga da máquina | T19 | Falha sem defeito | O Lighthouse calcula o tempo com rede e processador simulados. Vale a mediana de 3 |
| A medição usa a rede simulada, e não a AWS | `spec.md`, VITR-56 | O número real pode ser outro | `publicacao-aws` mede de novo |
| Rotas públicas sem limite de leituras | `storefront-products.controller.ts` | Alguém pode ler a vitrine em excesso | A spec não pede limite (RNF-05). Definir na publicação, no proxy |
| Pagamento e acompanhamento ainda não existem | `spec.md`, VITR-71, 90 e 91 | Não podem ser provados com pedidos | O teste prova que despublicar não muda mais nada e que esvaziar um carrinho mantém os outros. As specs donas repetem |
| Safari e Firefox | `photo-gallery.tsx`, `prepare-photo.ts` | Os testes só rodam no Chromium | Conferir nos navegadores reais antes de publicar |

---

## Tech Decisions

| Decision | Choice | Rationale |
|---|---|---|
| Endereço das rotas | `/stores/{slug}/products` | O guia define a loja no caminho |
| Conferência do carrinho | A mesma rota da lista, com `?ids=` | Uma regra só de "à venda" e nenhuma rota a mais |
| Mais de 24 arranjos | Página de 24 e botão | Decidido na spec |
| Lista do painel | Continua com a foto grande | Fora do pedido. Pode usar a pequena depois |

**Registrado no `STATE.md`** como AD-044:

- (Substituído pela AD-067: até 480 px.) Cada foto tem uma cópia JPG de até 800 px, criada no navegador ao enviar e usada nas listas da vitrine. *Alcance: produtos, vitrine-e-carrinho e publicacao-aws.*
