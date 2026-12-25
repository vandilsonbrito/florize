# Produtos Design

**Spec**: `.specs/features/produtos/spec.md` (aprovada em 25/12/2026)
**Status**: Approved
**Approved**: 2026-12-25 - user: "aprovo o plano, pode seguir e mergear os três PRs"

Segue `docs/architecture/ENGINEERING_GUIDE.md` (AD-032), citado aqui como "guia".

"Conferido" quer dizer executado em um protótipo descartável, com Node 24.24, SeaweedFS 4.59, a biblioteca da AWS 3.1197.0 e Chromium. O restante segue peças que já existem no código.

**Duas dependências novas na api, `@aws-sdk/client-s3` e `@aws-sdk/s3-request-presigner`, gratuitas (Apache-2.0). Nenhum serviço pago agora.** No ambiente local, as fotos ficam no SeaweedFS, que já sobe com o projeto. Na AWS, ficarão no S3, cujo custo é tratado em `publicacao-aws`.

---

## Architecture Overview

A foto vai do navegador direto para o armazenamento. A api só autoriza o envio e, ao salvar o produto, confere o que chegou.

```mermaid
sequenceDiagram
  participant N as navegador
  participant A as api
  participant S as armazenamento
  participant D as PostgreSQL
  N->>N: abre a imagem, reduz se passar de 1.600 px e calcula o SHA-256
  N->>A: pede autorização: tipo, tamanho e SHA-256
  A-->>N: ID da foto e endereço assinado, válido por 5 min
  N->>S: envia o arquivo (PUT), com a porcentagem na tela
  Note over S: recusa arquivo, tipo ou tamanho diferente do autorizado
  N->>A: salva o produto com a lista de IDs das fotos
  A->>S: lê os 8 primeiros bytes de cada foto nova, fora de transação
  A->>D: BEGIN; trava o produto; grava dados e fotos; COMMIT
```

Um endereço assinado leva uma autorização calculada com a chave secreta da api. Quem o tem consegue fazer só aquele envio, até vencer. SHA-256 é uma impressão digital do arquivo: mudar um byte muda o resultado.

| Parte | O que ganha |
|---|---|
| `catalog` (módulo novo na api) | Produtos, fotos e a porta para o armazenamento |
| Banco | Tabelas `products` e `product_images`, com RLS |
| Web | Lista, formulário, envio de fotos e arquivamento em `/painel/produtos` |

---

## Options and Recommendations

A primeira opção de cada tabela é a recomendada.

### 1. Como autorizar o envio da foto

| Opção | A favor | Contra |
|---|---|---|
| **A. Endereço assinado de `PUT` com tipo, tamanho e SHA-256 (recomendada)** | Vale para um arquivo exato. O navegador envia o arquivo puro | O navegador calcula o SHA-256: 19 ms para 10 MB (conferido) |
| B. Formulário assinado (`POST`) com limite de tamanho | Aceita qualquer arquivo até o limite, sem calcular nada | Sem o SHA-256, a autorização aceita outro arquivo do mesmo tamanho (conferido), contra a PROD-28. Exige mais uma biblioteca |
| C. Enviar pela api | Um só endereço | A api carregaria arquivos de 10 MB. Contraria o C4 |

Conferido no SeaweedFS com a opção A:

| Tentativa | Resposta |
|---|---|
| Arquivo autorizado, de 1.000 bytes e de 10 MB | 200 |
| Outro arquivo do mesmo tamanho | 400 `BadDigest` |
| Outro tamanho, outro tipo ou outro SHA-256 | 403 `SignatureDoesNotMatch` |
| Mesmo arquivo de novo, no mesmo endereço | 200, sem efeito: o conteúdo é igual |
| Autorização vencida | 403 `AccessDenied` |
| Leitura sem assinatura | 403 |

**Consequência útil:** uma foto conferida uma vez não pode ser trocada depois, porque a autorização só aceita os mesmos bytes.

### 2. Como falar com o armazenamento

| Opção | A favor | Contra |
|---|---|---|
| **A. Biblioteca oficial da AWS (recomendada)** | Mantida pela AWS. Na EC2, obtém sozinha as credenciais temporárias, sem chave fixa | 19 MB na imagem da api |
| B. `aws4fetch` (MIT) | Pequena | Última versão em 2024. As credenciais temporárias da EC2 ficariam por nossa conta |
| C. Escrever a assinatura | Sem dependência | Código de segurança próprio, sem ganho |

### 3. Como mostrar as fotos no painel

A spec deixa a entrega aos visitantes na AWS para `publicacao-aws`.

| Opção | A favor | Contra |
|---|---|---|
| **A. Endereço assinado de leitura, feito pela api (recomendada)** | O armazenamento fica fechado. Funciona igual no SeaweedFS e no S3, sem configurar nada | O endereço vence e muda a cada hora |
| B. Armazenamento aberto para leitura | Endereço fixo, melhor para o cache | Antecipa a decisão da etapa 8 e exige configurar o acesso local |
| C. Passar as fotos pela api | Um só endereço | A api serviria todas as imagens |

- A assinatura usa a hora cheia e vale 2 horas. Dentro da mesma hora o endereço não muda (conferido), e o navegador reaproveita a foto já baixada.
- Assinar 120 endereços, uma página cheia, leva 37 ms (conferido). A assinatura é um cálculo local, sem rede.
- Trocar para a opção B depois muda um método só, `PhotoStorage.getUrl`.
- Efeito na AD-040: quem copiou o endereço de uma foto removida o perde em até 2 horas. É mais fechado do que o risco aceito.

### 4. Como buscar sem diferenciar acentos

| Opção | A favor | Contra |
|---|---|---|
| **A. Coluna `search_name`, preenchida pela api com o nome sem acentos e em minúsculas (recomendada)** | Uma função de três linhas, com teste rápido, usada ao salvar e ao buscar. Mantém a consulta no Prisma | Repete o nome em uma segunda coluna |
| B. Extensão `unaccent` do PostgreSQL | Sem coluna nova | Exige SQL manual na lista e mais uma extensão |

Os caracteres `%` e `_`, que o banco entende como "qualquer texto", são tratados como texto comum.

---

## Code Reuse Analysis

### Existing Components to Leverage

| Component | Location | How to Use |
|---|---|---|
| Acesso por rota | `apps/api/src/shared/http/access.ts` | `@Access('owner')` nas rotas de mudança; `staff` é o padrão |
| Transação com a loja | `apps/api/src/shared/database/database.service.ts` | `withTenant` em toda consulta |
| Erros, ID e páginas | `shared/errors/app-errors.ts`, `shared/http/id-param.ts`, `pagination.ts`, `required-text.ts` | Como estão. `optionalText` atende a descrição |
| Módulo `catalog` nas regras de importação | `eslint.boundaries.js` | Já previsto |
| Chamadas da web | `apps/web/src/lib/api-fetch.ts`, `api-client.ts`, `error-messages.ts` | Leitura no servidor, gravação no navegador e textos de erro |
| Acesso negado | `apps/web/src/app/painel/area-page.tsx` | `ownerOnly="o cadastro de produtos"` no formulário |
| Componentes | `table`, `switch`, `pagination`, `field`, `confirm-dialog`, `toast`, `alert`, `loading`, `screen-state` | Como estão |
| `PhotoUpload` | `apps/web/src/components/photo-upload/` | Ganha a lista de envios que falharam, com "Tentar de novo" |
| SeaweedFS | `compose.yaml` | Já sobe com o bucket `florize-photos`; aceita chamadas do navegador (conferido) |

### Integration Points

| System | Integration Method |
|---|---|
| `vitrine-e-carrinho` | Reaproveita as tabelas, `PhotoStorage.getUrl` e a definição de "à venda" |
| `checkout-e-reserva` | Copia nome e preço para o pedido. A chave `(tenant_id, id)` permite a ligação segura |
| `publicacao-aws` | Cria o bucket, a permissão da EC2 e a regra de CORS (permissão para o navegador enviar a outro endereço) |

---

## Components

### Produtos (api)

- **Purpose**: listar, ler, salvar, ligar, desligar e arquivar.
- **Location**: `apps/api/src/catalog/products.service.ts`, com `products.controller.ts`, `product.schemas.ts` e `product.repository.ts`
- **Interfaces**:
  - `list(tenantId, query): Promise<ProductPage>`
  - `get(tenantId, id): Promise<Product>`
  - `create(actor, input): Promise<Product>`, com o ID vindo da web
  - `update(actor, id, input): Promise<Product>`
  - `setAvailability(actor, id, isAvailable): Promise<void>`
  - `archive(actor, id): Promise<void>`
- **Dependencies**: `shared`, `PhotosService`
- **Reuses**: `withTenant`, `ConflictError`, `NotFoundError`, `getViolatedConstraint`

**Como um produto é salvo**

1. Em uma transação curta, lê o produto e os IDs das fotos que ele já tem. Não existe: 404. Arquivado: 409.
2. Fora de transação, confere no armazenamento só as fotos novas.
3. Em outra transação, trava a linha do produto, confere de novo se foi arquivado, grava os dados e troca a lista de fotos.

- **Criação repetida (PROD-08).** A segunda gravação com o mesmo ID vale como edição: fica um produto só, com os últimos dados enviados. Isso cobre a pessoa que corrige um campo depois de uma queda de conexão.
- **À venda.** Uma função pura decide: `photoCount > 0 && (requested ?? current)`. Produto novo começa com `current = true`.
- **Interruptor (PROD-39).** Na edição, o formulário só manda `isAvailable` se a pessoa mexeu nele. Sem o campo, vale o que está no banco. Um produto novo sempre manda o que a tela mostra: se a resposta do primeiro salvamento se perde, a nova tentativa não herda o "desligado" de um produto que foi gravado sem foto.
- **Trava (PROD-78).** Ligar o interruptor também trava a linha do produto antes de contar as fotos. Uma das duas mudanças espera a outra, e o resultado é sempre "indisponível".
- **Arquivar.** Preenche `archived_at` e desliga. Repetir não muda a data.
- **Logs.** `product created`, `product updated`, `product availability changed`, `product archived` e `photo refused`, com `tenantId`, `userId` e o ID. Nunca com nome, endereço assinado ou SHA-256.

### Fotos (api)

- **Purpose**: autorizar o envio e conferir o que chegou.
- **Location**: `apps/api/src/catalog/photos.service.ts`, `photos.controller.ts` e `photo-content.ts`
- **Interfaces**:
  - `authorize(actor, { contentType, size, sha256 }): Promise<PhotoUpload>`
  - `assertUploaded(actor, photoIds): Promise<void>`
  - `hasPhotoSignature(bytes): boolean`, função pura: início de JPG (`FF D8 FF`) ou de PNG (8 bytes fixos)
- **Dependencies**: `PhotoStorage`

O arquivo fica em `{loja}/{foto}`. A api monta esse caminho com a loja da sessão e nunca o recebe da tela, então o ID de uma foto de outra loja aponta para um arquivo que não existe.

### Armazenamento (api)

- **Purpose**: a porta para o serviço externo, como `EmailSender`.
- **Location**: `apps/api/src/catalog/photo-storage.ts` (interface) e `s3-photo-storage.ts`

```ts
interface PhotoStorage {
  authorizeUpload(key: string, file: { contentType: string; size: number; sha256: string }): Promise<string>;
  /** `null` quando o arquivo não existe. */
  readStart(key: string, bytes: number): Promise<Uint8Array | null>;
  getUrl(key: string): Promise<string>;
}
```

- `readStart` desiste em 3 s, com uma nova tentativa. As fotos novas, no máximo 6, são lidas ao mesmo tempo.
- Variáveis, só na api: `S3_BUCKET`, `S3_REGION`, `S3_ENDPOINT` e `S3_PUBLIC_ENDPOINT`. As duas últimas só existem no ambiente local: a api usa `seaweedfs:8333` por dentro, e o navegador, `127.0.0.1:8333`. A assinatura inclui o endereço, então a api assina com o que o navegador vai usar. As credenciais seguem os nomes padrão da AWS.

### Contrato HTTP

As fases da api e da web trabalham ao mesmo tempo contra esta tabela.

| Rota | Acesso | Corpo ou busca | Sucesso | Erros próprios |
|---|---|---|---|---|
| `GET /products` | `staff` | `?search=&page=&pageSize=` | 200, página abaixo | - |
| `GET /products/{id}` | `owner` | - | 200, produto | 404, também se arquivado |
| `POST /products` | `owner` | Produto, com `id` | 201, produto | 422; 409 `PRODUCT_ARCHIVED`; 503 `PHOTO_STORAGE_UNAVAILABLE` |
| `PUT /products/{id}` | `owner` | Produto, sem `id` | 200, produto | 404; os mesmos do `POST` |
| `PUT /products/{id}/availability` | `staff` | `{ "isAvailable": true }` | 204 | 404; 409 `PRODUCT_WITHOUT_PHOTO`, `PRODUCT_ARCHIVED` |
| `PUT /products/{id}/archive` | `owner` | - | 204 | 404 |
| `POST /product-photos` | `owner` | `{ "contentType", "size", "sha256" }` | 201, autorização abaixo | 422 |

```json
{ "name": "Buquê de astromélias", "description": "Astromélias em rosa.", "priceCents": 18900,
  "isAvailable": true, "photoIds": ["0b6f..."] }
```

```json
{ "id": "7c1e...", "name": "Buquê de astromélias", "description": "Astromélias em rosa.",
  "priceCents": 18900, "isAvailable": true,
  "photos": [{ "id": "0b6f...", "url": "http://127.0.0.1:8333/..." }] }
```

```json
{ "items": [{ "id": "7c1e...", "name": "Buquê de astromélias", "priceCents": 18900,
              "isAvailable": true, "photoCount": 3, "photoUrl": "http://127.0.0.1:8333/..." }],
  "page": 1, "pageSize": 20, "totalItems": 7, "summary": { "total": 7, "onSale": 6 } }
```

```json
{ "id": "0b6f...", "url": "http://127.0.0.1:8333/...",
  "headers": { "Content-Type": "image/jpeg", "x-amz-checksum-sha256": "..." } }
```

| Campo | Regra | Código |
|---|---|---|
| `name` | Obrigatório, até 80 | `REQUIRED`, `TOO_LONG` |
| `description` | Vazio vira nulo, até 1.000 | `TOO_LONG` |
| `priceCents` | Inteiro de 1 a 1.000.000 | `INVALID_PRICE` |
| `photoIds` | Até 6, sem repetir, cada um já enviado e com conteúdo de JPG ou PNG | `TOO_MANY_PHOTOS`, `INVALID_PHOTO` |
| `contentType`, `size` | JPG ou PNG; de 1 a 10.485.760 bytes (10 × 1.024 × 1.024, o valor que a tela já usa) | `INVALID_PHOTO_TYPE`, `PHOTO_TOO_LARGE` |

- `totalItems` conta o resultado da busca. `summary` conta a loja inteira e não muda com a busca (PROD-31).
- A ordem é `created_at` e depois `id`, do mais novo ao mais antigo.
- Tipo e tamanho são conferidos no service, e não no schema, para que a recusa entre no log (PROD-65).

### Telas

- **Purpose**: `/painel/produtos`, `/painel/produtos/novo` e `/painel/produtos/{id}`.
- **Location**: `apps/web/src/app/painel/produtos/`

| Arquivo | Função |
|---|---|
| `page.tsx`, `product-table.tsx`, `product-search.tsx`, `products-skeleton.tsx` | Lista, busca, páginas e carregamento |
| `availability-switch.tsx` | Muda na hora e volta se falhar |
| `novo/page.tsx`, `[id]/page.tsx`, `product-form.tsx`, `use-save-product.ts` | Formulário e salvamento |
| `use-photo-uploads.ts`, `prepare-photo.ts`, `upload-photo.ts` | Reduzir, calcular, enviar, falhar e tentar de novo |
| `archive-product.tsx` | Confirmação e arquivamento |
| `price.ts`, `describe-products.ts` | Funções com teste de unidade |

**Comportamento**

- **Busca e página ficam no endereço**, `?busca=tulipa&pagina=2`. A lista é montada no servidor. Digitar espera 300 ms antes de buscar e volta à primeira página. Uma página que não existe mais abre a última.
- **Preço.** Aceita "189", "189,5", "189,00" e "1.890,00". Recusa "189.00", que pode ser lido de dois jeitos, com "Use vírgula nos centavos. Exemplo: 189,00.".
- **Reduzir a foto.** O navegador abre a imagem, já com o lado certo para cima, e desenha em 1.600 px. JPG usa qualidade 0,85. Conferido: uma foto de 4.000×3.000 com a marca de "deitada" virou 1.200×1.600 em pé, de 4,7 MB para 0,4 MB, em 125 ms. Uma foto de até 1.600 px segue igual.
- **Arquivo falso.** Se o navegador não consegue abrir a imagem, a tela diz "x.jpg não é JPG nem PNG" e nada é enviado. Conferido com texto, GIF e JPG cortado. A api repete a conferência ao salvar.
- **Mais de 6 fotos.** As primeiras entram até completar 6, e a tela diz quais ficaram de fora.
- **Produto sem foto.** Depois de salvar, a lista mostra "Produto salvo. Ele precisa de uma foto para ficar à venda.".
- **Arquivar.** Botão no fim do formulário de edição. A janela cita o nome e avisa que não dá para desfazer.
- **Cancelar** volta à lista. Nada foi gravado no produto, porque tudo vai junto em "Salvar produto".

---

## Data Models

Uma migration, `products`.

```sql
CREATE TABLE products (
  tenant_id    uuid NOT NULL REFERENCES tenants (id) ON DELETE RESTRICT,
  id           uuid NOT NULL,
  name         text NOT NULL,
  search_name  text NOT NULL,
  description  text,
  price_cents  integer NOT NULL,
  is_available boolean NOT NULL,
  created_at   timestamptz(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  archived_at  timestamptz(3),
  PRIMARY KEY (tenant_id, id),
  CONSTRAINT products_name_ck CHECK (char_length(name) BETWEEN 1 AND 80),
  CONSTRAINT products_description_ck CHECK (char_length(description) BETWEEN 1 AND 1000),
  CONSTRAINT products_price_ck CHECK (price_cents BETWEEN 1 AND 1000000),
  CONSTRAINT products_archived_ck CHECK (archived_at IS NULL OR NOT is_available)
);

CREATE TABLE product_images (
  tenant_id  uuid NOT NULL,
  id         uuid NOT NULL,
  product_id uuid NOT NULL,
  s3_key     text NOT NULL,
  position   integer NOT NULL,
  PRIMARY KEY (tenant_id, id),
  FOREIGN KEY (tenant_id, product_id) REFERENCES products (tenant_id, id) ON DELETE RESTRICT,
  CONSTRAINT product_images_position_ck CHECK (position BETWEEN 0 AND 5)
);
CREATE UNIQUE INDEX product_images_product_idx ON product_images (tenant_id, product_id, position);
```

- As duas têm RLS com `FORCE` e a política do projeto.
- `florize_app` lê, insere e altera produtos, mas não os apaga. `id`, `tenant_id` e `created_at` não podem ser alterados. Em `product_images`, lê, insere e apaga.
- O índice das fotos já estava no `DATABASE_DESIGN`; passa a ser único, para que duas fotos não ocupem a mesma posição.
- O banco limita a 6 fotos pela posição, mas não garante "à venda exige foto", que envolve duas tabelas. Essa regra fica na trava do service.

---

## Execution Model

| Onda | Fases | Agentes | Arquivos |
|---|---|---|---|
| 1 | 1 (base) | 1 | Banco, armazenamento, variáveis e `compose.yaml` |
| 2 | 2 (api) e 3 e 4 (telas) | 2, ao mesmo tempo | `apps/api/`; `apps/web/` |
| 3 | 5 (fechamento) | 1, e depois outro para verificar | Testes novos em `apps/web/test/` e `scripts/test/` |

- Três pull requests para a `develop`: base; api e telas; fechamento.
- Testes pesados rodam um por vez.

---

## Error Handling Strategy

| Error Scenario | Handling | User Impact |
|---|---|---|
| Campo inválido | 422 com todos os campos | Erro abaixo de cada campo; nada gravado |
| Tipo, tamanho ou conteúdo da foto errado | Recusa na tela; 422 na api | Nome do arquivo e motivo; os outros seguem |
| Envio da foto falha ou a autorização vence | A tela pede uma autorização nova em "Tentar de novo" | O resto do formulário fica |
| Armazenamento fora do ar ao salvar | 503 `PHOTO_STORAGE_UNAVAILABLE` | "Nada foi salvo", com tudo mantido na tela |
| Armazenamento fora do ar ao editar só o preço | Não é consultado | Salva normalmente |
| Produto arquivado em outra tela | 409 `PRODUCT_ARCHIVED` | "Este produto foi arquivado", com volta à lista |
| Ligar sem foto | 409 `PRODUCT_WITHOUT_PHOTO` | O controle volta a "Desligado", com o motivo |
| Produto de outra loja ou inexistente | 404 igual | Página não encontrada |
| Lista não carrega | `app/painel/error.tsx` | "Não foi possível carregar os produtos" e "Tentar de novo" |

---

## Risks & Concerns

| Concern | Location (file:line) | Impact | Mitigation |
|---|---|---|---|
| Pedidos ainda não existem | `spec.md`, PROD-13, 36 e 50 | Não podem ser provadas com pedidos reais agora | O teste compara todas as tabelas antes e depois e prova que nome, preço e fotos do arquivado continuam no banco. `checkout-e-reserva` repete com pedidos |
| A vitrine ainda não existe | `spec.md`, PROD-29, 47 e 49 | "Não aparece na vitrine" é provado pela situação guardada | `vitrine-e-carrinho` repete na página (VITR-05) |
| A lista usa a foto de até 1.600 px em um espaço pequeno | `product-table.tsx` | Baixa mais dados do que precisa | As fotos fora da tela só carregam ao rolar, e o endereço estável permite o cache. Miniaturas são assunto da vitrine |
| Arquivo com início de JPG e resto inválido, enviado sem usar a tela | `photo-content.ts` | Uma foto quebrada na própria loja | Aceito: só `owner` consegue, o tipo é fixo em imagem, e o navegador não a executa |
| Autorizações de envio sem limite de quantidade | `photos.controller.ts` | Um `owner` pode encher o armazenamento | Sem custo no ambiente local. Definir um limite antes de abrir na internet, com o de convites |
| Fotos sem uso ficam guardadas | AD-040 | O espaço só cresce | Já aceito; a limpeza vem antes de lojas reais |
| A foto pequena mantém a localização do celular | AD-024, item 42 | Pode revelar um endereço | Já aceito |
| Calcular o SHA-256 exige HTTPS ou `localhost` | `prepare-photo.ts` | Não envia fotos por um endereço HTTP comum | O ambiente publicado usa HTTPS (AD-025) |
| O teste de integração baixa a imagem do SeaweedFS, de 1,08 GB | `ci.yml` | O job `integration` fica mais lento | Medido: 9 min 13 s com a api e as telas, no limite de 15 min |
| No S3 real, sem a permissão `s3:ListBucket`, um arquivo inexistente responde 403, e não 404 | `s3-photo-storage.ts` | Uma foto não enviada daria 503 em vez de 422 | `publicacao-aws` dá essa permissão à api, só no bucket das fotos |
| Dois salvamentos ao mesmo tempo que trocam fotos entre dois produtos | `products.service.ts` | Um responde 500, e não 422 | Aceito: a tela não monta esse pedido, só `owner` consegue, e nada é gravado errado |
| Safari e Firefox | `prepare-photo.ts` | A redução foi conferida só no Chromium | Conferir no Safari real antes de publicar |

---

## Tech Decisions

| Decision | Choice | Rationale |
|---|---|---|
| Endereço da api | `/products`, com a loja da sessão | A loja nunca vem de quem chama |
| Autorização de envio | 5 minutos | Cobre uma foto de 10 MB em conexão lenta: a validade conta no início do envio no S3 |
| Envio sem avanço | 1 minuto | Um armazenamento que trava sem fechar a conexão vira a falha da PROD-25, com "Tentar de novo". Menos que isso poderia interromper uma conexão lenta |
| Fotos do produto | Apagar e inserir as linhas a cada salvamento | São no máximo 6, e a posição fica sempre certa |
| Porcentagem do envio | `XMLHttpRequest` | O `fetch` não informa o progresso do envio |
| Interruptor no formulário | `Switch`, como na captura | O comentário do componente pede caixa de seleção em formulários; a captura vale mais, e o comentário é corrigido |

**Registrado no `STATE.md`** como AD-043:

- Fotos em armazenamento fechado, com a biblioteca oficial da AWS: envio por endereço assinado para um arquivo exato e leitura por endereço assinado de até 2 horas. *Alcance: produtos, vitrine-e-carrinho e publicacao-aws.*

**Correções propostas nos documentos:**

- `DATABASE_DESIGN.md`: `search_name` em `products`, `product_images_product_idx` como único e a tabela de situações.
- Guia, seção 6: `PRODUCT_ARCHIVED` e `PRODUCT_WITHOUT_PHOTO` entre os 409, e `PHOTO_STORAGE_UNAVAILABLE` no 503.
