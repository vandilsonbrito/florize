# Configuração da loja screens

**Verifier**: independent agent (author != verifier)
**Round**: 1

| Screen | Compared with | Verdict | Finding |
| --- | --- | --- | --- |
| `captures/painel-07b-configuracoes.running.png` | `captures/painel-07b-configuracoes.png` | matches | nenhuma linha difere, com as diferenças aprovadas da spec |

A foto foi tirada em `65290a9`, da aplicação compilada, com api e banco reais, no Chromium, em 1280 de largura e escala 1,5, sem redimensionar: 1920×1094, o tamanho da captura. tasks.md tem `**Walked:** none`; cheguei ao estado assim: a `owner` Marina Lopes com sessão, a loja Casa Jacinta com telefone e endereço de retirada gravados e não publicada, e `/painel/configuracoes` aberta.

Sobre o botão de 54 px: não há botão grande nesta tela. "Salvar alterações" tem 44 px de altura, como na captura.

### `captures/painel-07b-configuracoes.running.png`

| Element | Result | Picture draws |
| --- | --- | --- |
| arranjo: menu lateral à esquerda, cabeçalho no alto, coluna larga à esquerda e coluna estreita à direita | same | |
| menu: logo `florize` | same | |
| menu: `Pedidos`, `Produtos`, `Agenda`, `Áreas de entrega`, `Equipe`, `Configurações`, cada um com ícone | same | |
| menu: `Configurações` destacado | same | |
| menu: linha separadora, loja `Casa Jacinta` e pessoa com o papel, no pé | same | `Marina Lopes, dona ou dono` em duas linhas e o botão `Sair`, diferenças aprovadas |
| título `Configurações` | same | |
| subtítulo | same | `Dados da loja online`, diferença aprovada |
| botão principal `Salvar alterações`, no alto à direita | same | |
| cartão `Loja`, na coluna larga | same | mais alto por causa das duas frases de ajuda |
| campos em duas colunas: `Nome da loja` e `Endereço da loja online` | same | |
| campos em duas colunas: `Telefone` e `Endereço para retirada` | same | com a ajuda `Fica público na vitrine.` abaixo de cada um, exigida pelo CONF-09 e não listada na tabela da spec |
| valores `Casa Jacinta`, `casa-jacinta`, `(41) 90000-0210`, `Rua das Camélias, 210` | same | |
| cartão `Aparência da vitrine`, com logo, cor de destaque e aviso de contraste | same | ausente, diferença aprovada; no lugar, o cartão `Datas dos pedidos`, previsto na última linha da tabela |
| cartão `Como o cliente vê`, na coluna estreita | same | ausente, diferença aprovada; no lugar, o cartão `Publicação`, previsto na última linha da tabela |
| frase `O painel continua sempre com a marca Florize.` | same | ausente, diferença aprovada |
