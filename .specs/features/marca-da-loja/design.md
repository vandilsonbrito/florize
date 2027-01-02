# Marca da loja Design

**Spec**: `.specs/features/marca-da-loja/spec.md`
**Status**: Approved
**Approved**: 2027-01-02 - user: "sim, aprovo o plano, pode passar aos agentes"

**Nenhum serviço pago e nenhuma dependência nova.** Há uma migration, que só acrescenta duas colunas.

---

## Architecture Overview

```mermaid
graph LR
    P[Configurações] -->|envia a logo| S[(Armazenamento de fotos)]
    P -->|salva logo e cor| T[api: tenants]
    T --> D[(tenants)]
    V[Telas de /loja/slug] -->|GET /stores/slug| T
    O[Pagamento, confirmado e acompanhamento] -->|GET /order-links/token| R[api: orders]
    R --> T
    V --> F[StoreFrame: logo e cor da loja]
    O --> F
```

A loja guarda o ID da logo e o nome da cor. A web transforma o nome em cor, dentro de um componente que envolve todas as telas do cliente.

## Options and Recommendations

### 1. Como `tenants` usa as fotos, que hoje são de `catalog`

`tenants` não pode importar `catalog`, e o worker, que carrega `tenants`, não tem as variáveis do armazenamento.

- **Escolhido: mover o serviço de fotos para `shared/photos` e pôr as rotas da loja em um módulo só da api.** É o mesmo recurso de `OrderEmailsModule`: o worker continua sem carregar o que só a api tem. As regras de importação não mudam.
- Uma interface em `tenants`, implementada por `catalog`: o worker também precisaria de uma implementação, só para não usá-la.
- Um serviço de logos separado, com armazenamento próprio: seriam duas cópias do mesmo envio.

### 2. O que o banco guarda da cor

- **Escolhido: o nome da cor, como `leaf`.** A api só aceita os 8 nomes, e o valor fica no CSS, como as outras cores.
- O código hexadecimal: a lista de valores ficaria também na api, e mudar um tom pediria uma migration.

### 3. De onde a página de pagamento lê os arranjos

- **Escolhido: a rota do acompanhamento, `GET /order-links/{token}`, lida uma vez no servidor da web.** Ela já devolve itens, dia, horário e valores. A rota do pagamento, consultada a cada 10 segundos, continua pequena.
- Acrescentar os itens à rota do pagamento: o mesmo resumo viajaria a cada consulta.

O resumo é montado no servidor da web. Nome de quem recebe e bairro, que essa rota também devolve, não vão para o navegador.

## Code Reuse Analysis

| O que existe | Uso |
|---|---|
| `PhotosService`, `S3PhotoStorage`, `POST /product-photos` | Envio, conferência e endereço da logo. Mudam de pasta, não de comportamento |
| `preparePhoto`, `uploadPhoto` | Preparar e enviar a logo no navegador |
| `useSaveSettings`, `Field`, `Card`, `Button`, `Toast` | Formulário de Configurações |
| `DashboardMenu`, `GET /me` | "Ver minha loja" |
| `StorefrontHeader`, `CartLink`, `StoreFooter`, `NextSlot` | Cabeçalho, rodapé e topo da loja |
| `usePriceCheck` | Foto atual de cada arranjo do carrinho, para o resumo |
| `OrderValues`, `OrderSummary`, `readTracking` | Valores e resumo |
| `--destaque` e `--destaque-texto` | Já são a cor dos botões, links e marcas de escolha |

## Components

### Fotos compartilhadas (api)

- **Onde:** `apps/api/src/shared/photos/`, com `PhotosModule`. Recebe de `catalog` o serviço, o armazenamento, a conferência do conteúdo e o schema.
- `PhotosService.findLogoUrl(tenantId, photoId)` devolve o endereço da cópia pequena, ou `null` sem logo.
- A recusa passa a receber o nome do campo, `photoIds` ou `logoPhotoId`.

### Logo e cor da loja (api)

- **Onde:** `apps/api/src/tenants/`. `StorePagesModule` fica com `StoresController`, `StoreSettingsController` e `StoreSettingsService`, e só o `AppModule` o importa.
- `brand-colors.ts` tem os 8 nomes. O schema de Configurações e o `CHECK` do banco os conferem.
- Ao salvar, o serviço confere a logo no armazenamento antes de abrir a transação, e só quando ela mudou. A chave do arquivo leva o ID da loja da sessão, então a logo de outra loja nunca é encontrada.
- `StoresService.findContact` passa a devolver `logoPhotoId` e `brandColor`. `ReadOrderTracking` troca o ID pelo endereço.

### Cores da loja (web)

- **Onde:** `apps/web/src/styles/brand.css`. As 8 cores entram em `tokens.css`, em `tokens.json` e na cópia de `docs/design`.
- `[data-brand='leaf']` define `--destaque` e `--destaque-texto`. Os fundos claros, `--destaque-fundo` e `--destaque-nevoa`, saem da mesma cor com `color-mix`, a 12% e a 7%.
- As telas do cliente trocam `--rosa-claro`, `--rosa-nevoa` e `--rosa-antigo` por esses nomes. No painel e no login, os valores continuam os de hoje.

### Moldura da loja (web)

- **Onde:** `apps/web/src/components/store-frame/`. Põe `data-brand` e o cabeçalho em volta da tela.
- `StoreLogo` mostra a imagem ou o nome. Se a imagem falha, mostra o nome.
- Cada página usa a moldura, porque o layout do Next.js não roda de novo entre uma página e outra. O layout também recebe `data-brand`, para o erro e o carregamento terem a cor da loja.
- No pagamento, no pedido confirmado e no acompanhamento, a moldura fica sem link, sem menu e sem carrinho.

### Duas colunas (web)

- **Onde:** `apps/web/src/components/two-columns/`. Recebe o conteúdo e o resumo, nessa ordem no HTML. Abaixo de 900 px, um fica embaixo do outro.
- A página fica com até 1184 px. As larguras das colunas são as das imagens.
- "Pagar com Pix" fica no resumo e aponta para o formulário com o atributo `form`. Assim, Enter em um campo continua enviando.

### Resumo dos arranjos (web)

- **Onde:** `apps/web/src/components/arrangement-list/`. Mostra foto ou espaço neutro, quantidade, nome, cartão e, quando recebe, o preço. Serve ao horário, aos dados, ao pagamento e ao pedido confirmado.

### Configurações e menu (web)

- `brand-card.tsx`: logo e cores. As cores são botões de opção do navegador (`radio`), e a logo escolhida fica em um campo escondido, para irem no mesmo envio.
- `store-link.tsx`: link completo, montado com o domínio aberto no navegador, e "Copiar link".
- "Ver minha loja" aparece no menu quando `GET /me` diz que a loja está publicada.

### Contrato HTTP

| Rota | Quem | O que muda |
|---|---|---|
| `GET /stores/{slug}` | qualquer pessoa | Ganha `logoUrl` e `brandColor` |
| `GET /order-links/{token}` | quem tem o link | `store` ganha `logoUrl` e `brandColor` |
| `GET /store/settings` | `owner` | Ganha `logoPhotoId`, `logoUrl` e `brandColor` |
| `PUT /store/settings` | `owner` | Aceita `logoPhotoId` e `brandColor`. Responde o mesmo que o `GET` |
| `GET /me` | quem entrou | `store` ganha `isPublished` |
| `POST /product-photos` | `owner` | Nada muda. Também recebe a logo |

```json
{ "logoPhotoId": "018f...", "logoUrl": "https://...", "brandColor": "leaf" }
```

- `brandColor`: `rose`, `wine`, `terracotta`, `mustard`, `leaf`, `blue`, `lavender` ou `graphite`.
- `logoPhotoId` e `logoUrl` são `null` sem logo. No `PUT`, `null` remove a logo, e um campo ausente mantém o que está salvo.
- Cor fora da lista: 422 com `{ "path": "brandColor", "code": "INVALID_COLOR" }`.
- Logo que a loja não enviou: 422 com `{ "path": "logoPhotoId", "code": "INVALID_PHOTO" }`.

## Data Models

```sql
ALTER TABLE tenants
  ADD COLUMN logo_photo_id UUID,
  ADD COLUMN brand_color TEXT NOT NULL DEFAULT 'rose';
-- CHECK com os 8 nomes e GRANT UPDATE das duas colunas para florize_app.
```

As lojas que já existem ficam com `rose` e sem logo.

## Error Handling Strategy

| Falha | O que acontece |
|---|---|
| Arquivo que não é JPG nem PNG, ou com mais de 10 MB | Recusado no navegador, com o nome do arquivo. A api confere de novo |
| O envio da logo cai | Mensagem no cartão. A logo anterior fica, e dá para escolher de novo |
| O armazenamento não responde ao salvar uma logo nova | 503, sem gravar nada. Salvar sem trocar a logo continua funcionando |
| A imagem da logo não carrega | O cabeçalho mostra o nome da loja |
| A busca das fotos do resumo falha | Espaço neutro. Nome, preço e botão continuam |
| O navegador não deixa copiar | Mensagem que pede para selecionar o link |

## Risks & Concerns

| Risco | Como é tratado |
|---|---|
| Uma loja ver ou usar a logo de outra | A chave do arquivo leva o ID da loja da sessão. Teste com duas lojas (MARC-13, MARC-38) |
| O worker deixar de subir por falta das variáveis de fotos | O módulo das rotas da loja só existe na api. `worker-process` já sobe o worker sem elas |
| A api nova e a web antiga juntas durante a entrega | Os campos novos são opcionais no `PUT`, e a web antiga ignora os que não conhece |
| A página do pagamento entregar dado de quem recebe | O resumo é montado no servidor. O teste procura nome, bairro e cartão no que chega ao navegador (MARC-65) |
| A mudança de layout quebrar textos e regras da compra | Os testes que já existem continuam. Só mudam os dos critérios substituídos na spec |
| A logo deixar a página da loja lenta | Vai a cópia pequena, de até 480 px (AD-067). O Lighthouse mede com logo (MARC-79) |

## Tech Decisions

| Decisão | Motivo |
|---|---|
| A logo usa a rota de fotos de produto | Mesmas regras de tipo, tamanho e permissão |
| A cópia pequena tem fundo branco | O cabeçalho é branco, então uma logo transparente aparece igual |
| A página do pagamento usa a mesma leitura também no pedido expirado | Logo e cor vêm de um lugar só |
| A lista de arranjos do resumo some por CSS no celular | Não há regra duplicada em JavaScript |
