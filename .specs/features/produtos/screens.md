# Produtos screens

**Verifier**: independent agent (author != verifier)
**Round**: 1

| Screen | Compared with | Verdict | Finding |
| --- | --- | --- | --- |
| `captures/painel-04a-produtos.running.png` | `captures/painel-04a-produtos.png` | matches | nenhuma linha difere, com as diferenças aprovadas da spec |
| `captures/painel-04b-produto-formulario.running.png` | `captures/painel-04b-produto-formulario.png` | matches | nenhuma linha difere, com as diferenças aprovadas da spec |

As fotos foram tiradas em `fc8961b` e valem para `112343d`, que não muda o que as duas telas desenham. São da aplicação compilada, com api, banco e armazenamento reais, no Chromium, com escala 1,5 e sem redimensionar: a lista em 1920×1265 e o formulário em 1920×1080. tasks.md tem `**Walked:** none`; cheguei aos estados assim: a `owner` Marina Lopes cria a loja Casa Jacinta pelo cadastro; os sete produtos da captura são criados pela api, o primeiro da lista por último, com `Astromélias lilás` desligado; as fotos são recortes das próprias capturas, por isso o enquadramento delas não é comparado. A lista é `/painel/produtos`; o formulário é a edição de `Buquê de astromélias`.

### `captures/painel-04a-produtos.running.png`

| Element | Result | Picture draws |
| --- | --- | --- |
| arranjo: menu lateral à esquerda; na coluna principal, cabeçalho, busca e tabela | same | |
| menu: logo `florize` | same | |
| menu: `Pedidos`, `Produtos`, `Agenda`, `Áreas de entrega`, `Equipe`, `Configurações`, cada um com ícone | same | |
| menu: `Produtos` destacado | same | |
| menu: linha separadora, loja `Casa Jacinta` e pessoa com o papel, no pé | same | `Marina Lopes, dona ou dono` em duas linhas e o botão `Sair`, diferenças aprovadas; o bloco sobe para dar lugar ao botão |
| título `Produtos` | same | |
| subtítulo `7 arranjos, 6 à venda` | same | |
| botão principal `Novo produto`, com ícone, no alto à direita | same | |
| campo `Buscar produto`, com o rótulo acima e `Nome do arranjo` dentro | same | |
| tabela: cabeçalhos `Produto`, `Preço`, `Fotos`, `À venda` e a coluna de ações sem título | same | `Preço` e `Fotos` 2 px à esquerda (px da foto) |
| linhas separadoras e altura de cada linha | same | |
| sete linhas na ordem da captura, do `Buquê de astromélias` ao `Astromélias lilás` | same | |
| foto quadrada pequena, com cantos arredondados, antes do nome | same | |
| preços `R$ 189,00` a `R$ 139,00`, alinhados à direita | same | |
| números de fotos 3, 2, 2, 4, 1, 2 e 1, alinhados à direita | same | |
| interruptor com `Ligado` nas seis primeiras linhas | same | |
| interruptor com `Desligado` na última linha | same | |
| botão `Editar` em cada linha | same | |

### `captures/painel-04b-produto-formulario.running.png`

| Element | Result | Picture draws |
| --- | --- | --- |
| arranjo: menu lateral; cabeçalho; à esquerda os campos e o interruptor, à direita as fotos | same | |
| menu: logo, seis itens com ícone e `Produtos` destacado | same | |
| menu: linha separadora, loja e pessoa com o papel, no pé | same | `dona ou dono` e o botão `Sair`, diferenças aprovadas |
| título `Editar produto` | same | |
| subtítulo `Buquê de astromélias` | same | |
| botões `Cancelar` (contorno) e `Salvar produto` (cheio), no alto à direita | same | |
| campo `Nome` preenchido | same | |
| campo `Descrição`, grande, preenchido em três linhas, com a alça no canto | same | |
| campo `Preço (R$)`, curto, com `189,00` | same | |
| linha separadora acima de `À venda na loja` | same | |
| título `À venda na loja` e texto `Desligado, some da vitrine sem apagar pedidos.` | same | o texto é um pouco maior que o da captura, e o bloco fica até 8 px mais abaixo |
| interruptor ligado com `Ligado`, à direita do bloco | same | |
| título `Fotos` | same | |
| três fotos lado a lado, verticais, com cantos arredondados | same | |
| selo `Principal` só na primeira | same | |
| botão de lixeira em cada foto, embaixo à direita | same | |
| área tracejada com ícone, `Enviar fotos` e `JPG ou PNG, até 10 MB` | same | |
| nada abaixo do interruptor e das fotos | same | linha separadora e botão `Arquivar produto`: a captura não desenha o arquivamento, que a spec pede no formulário (PROD-46, AD-010) |
