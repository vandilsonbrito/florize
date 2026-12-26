# Vitrine e carrinho screens

**Verifier**: independent agent (author != verifier)
**Round**: 2

| Screen | Compared with | Verdict | Finding |
| --- | --- | --- | --- |
| `captures/vitrine-01-loja-celular.running.png` | `captures/vitrine-01-loja-celular.png` | matches | nenhuma linha difere, com as diferenças aprovadas |
| `captures/vitrine-01-loja-computador.running.png` | `captures/vitrine-01-loja-computador.png` | matches | nenhuma linha difere, com as diferenças aprovadas |
| `captures/vitrine-02-produto.running.png` | `captures/vitrine-02-produto.png` | matches | nenhuma linha difere, com as diferenças aprovadas |
| `captures/vitrine-03-carrinho.running.png` | `captures/vitrine-03-carrinho.png` | matches | nenhuma linha difere, com as diferenças aprovadas |
| `captures/estado-vitrine-carregando.running.png` | `captures/estado-vitrine-carregando.png` | matches | as 3 linhas que diferiam são a diferença aprovada (AD-046), agora na tabela da spec |
| `captures/estado-vitrine-carrinho-vazio.running.png` | `captures/estado-vitrine-carrinho-vazio.png` | matches | nenhuma linha difere, com as diferenças aprovadas |

As fotos foram tiradas em 16a6729, da aplicação compilada, no Chromium, sem redimensionar: celular com escala 2 em 390 px e computador com escala 1,5 em 1280 px. A api é a de teste, com os arranjos e preços das capturas e as fotos de `docs/design/fotos`. Elas valem para 798d7b7, que não muda o código. tasks.md tem `**Walked:** none`; cheguei aos estados pelo endereço, com o carrinho gravado no navegador; no carregamento, a api segura a lista; a foto do produto é de um celular com toque.

### `captures/vitrine-01-loja-celular.running.png`

| Element | Result | Picture draws |
| --- | --- | --- |
| cabeçalho: logo à esquerda, sacola com o número 2 à direita | same |  |
| título "Flores na hora que você marcar." e texto de apoio | same |  |
| botões "Comprar flores" e "Ver horários" lado a lado | same | "Ver horários" um pouco mais largo |
| linha "Próxima vaga" | same | não aparece: diferença aprovada |
| foto do buquê centrada, fundo branco | same | sem retângulo visível |
| faixa rosada com o título da seção | same | "Nossos arranjos": diferença aprovada |
| seis cartões em duas colunas, na ordem, com foto, nome e preço | same |  |
| rodapé: nome da loja | same |  |
| rodapé: endereço e horário | same | não aparecem: diferença aprovada; em troca "Falar com a loja", aprovado |

### `captures/vitrine-01-loja-computador.running.png`

| Element | Result | Picture draws |
| --- | --- | --- |
| menu: logo, "Início" marcado, "Arranjos", "Horários", "Contato", sacola com 2 | same | o sublinhado de "Início" é mais largo que o texto e os itens ficam mais juntos |
| topo em duas colunas: título, texto e botões à esquerda, buquê à direita | same | o buquê fica cerca de 12% menor e o topo cerca de 100 px mais baixo (px da foto) |
| linha "Próxima vaga" | same | não aparece: diferença aprovada |
| faixa rosada com o título da seção | same | "Nossos arranjos": aprovado |
| três cartões em três colunas, foto larga, nome e preço na mesma linha | same |  |
| rodapé | same | a captura não tem; nome da loja e "Falar com a loja": aprovados |

### `captures/vitrine-02-produto.running.png`

| Element | Result | Picture draws |
| --- | --- | --- |
| foto no alto, de borda a borda, com o botão de voltar sobre ela | same |  |
| contador "1 de 3" no canto | same |  |
| nome, preço e descrição | same |  |
| "Quantidade" com menos, 1 e mais em uma caixa | same | o menos fica apagado em 1 |
| seção rosada "Mensagem do cartão", instrução, campo preenchido | same |  |
| "Restam 136 de 200 caracteres" | same |  |
| botão "Adicionar ao carrinho, R$ 189,00" no pé, com linha acima | same |  |

### `captures/vitrine-03-carrinho.running.png`

| Element | Result | Picture draws |
| --- | --- | --- |
| barra: voltar, "Carrinho", símbolo da marca | same |  |
| título "2 arranjos no carrinho" | same |  |
| item 1: foto, nome em duas linhas, preço, cartão entre aspas | same |  |
| item 1: ligação para mudar o cartão | same | "Editar cartão": diferença aprovada |
| item 2: foto, nome, preço, "Sem mensagem. Escrever cartão" | same |  |
| menos, quantidade, mais e lixeira em cada item; linha entre itens | same | o menos fica apagado em 1 |
| aviso rosado das 2 vagas, com ícone | same |  |
| pé: "Subtotal R$ 308,00", texto da taxa e "Escolher entrega e horário" | same |  |

### `captures/estado-vitrine-carregando.running.png`

| Element | Result | Picture draws |
| --- | --- | --- |
| cabeçalho: logo | same | a sacola aparece junto |
| cinco blocos cinza no lugar do título, do texto e do botão | same | título, texto, botões e foto reais: diferença aprovada (AD-046) |
| um bloco no lugar do título da seção | same | o título real "Nossos arranjos" sobre faixa rosada: aprovado |
| quatro blocos de cartão em duas colunas, com duas linhas cada | same |  |
| fim da tela nos blocos | same | o rodapé com o nome da loja e "Falar com a loja": aprovado |

### `captures/estado-vitrine-carrinho-vazio.running.png`

| Element | Result | Picture draws |
| --- | --- | --- |
| barra: voltar, "Carrinho", símbolo da marca | same |  |
| ícone de sacola em círculo rosado | same |  |
| "Seu carrinho está vazio" e texto em duas linhas | same |  |
| duas sugestões com foto, nome e preço | same |  |
| botão "Ver todos os arranjos" no pé | same |  |
