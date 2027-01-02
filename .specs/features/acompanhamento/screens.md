# Acompanhamento do pedido screens

**Verifier**: independent agent (author != verifier)
**Round**: 2

Fotos refeitas pelo verificador, no build de produção com a api falsa: 390×1150 e 390×844, escala 2. Na segunda rodada só a de pedido confirmado foi refeita, por causa de AD-063.

| Screen | Compared with | Verdict | Finding |
| --- | --- | --- | --- |
| `captures/vitrine-07-acompanhamento.running.png` | `captures/vitrine-07-acompanhamento.png` | matches | nenhuma linha difere |
| `captures/vitrine-06b-pagamento-confirmado.running.png` | `captures/vitrine-06b-pagamento-confirmado.png` | matches | nenhuma linha difere além das aprovadas |

### `captures/vitrine-07-acompanhamento.running.png`

| Element | Result | Picture draws |
| --- | --- | --- |
| cabeçalho: logo florize à esquerda | same | à direita, o nome da loja (diferença aprovada) |
| faixa azul da situação | same |  |
| selo "Em preparo" com tesoura | same |  |
| título "Estamos montando seus arranjos" em duas linhas | same |  |
| frase "A entrega sai para chegar hoje, entre 10h e 12h." | same |  |
| título "Pedido 1042" | same |  |
| etapa concluída "Pagamento confirmado", com data, marca verde | same | a data segue o dia da foto |
| etapa atual "Em preparo", "hoje, 9h50", marca azul | same |  |
| etapas futuras "Pronto", "Saiu para entrega", "Entregue", tracejadas, com ícones | same |  |
| linha que liga as etapas, verde até a atual | same |  |
| título "O que vai" | same |  |
| item com foto, "Buquê de astromélias" e "Com cartão para Célia" | same |  |
| item com foto, "Zínias do campo" | same | o fundo da foto é branco; na captura o contorno cinza aparece mais |
| linha com alfinete "Entrega para Célia Nogueira, no Batel" | same |  |
| "Total pago" e "R$ 326,00" | same |  |
| divisória antes do rodapé | same |  |
| frase "Algo mudou? Fale com a loja antes de sair para entrega." | same | aprovada com condição |
| botão secundário "Falar com a loja" com balão, largura toda | same |  |

### `captures/vitrine-06b-pagamento-confirmado.running.png`

| Element | Result | Picture draws |
| --- | --- | --- |
| faixa rosa no topo | same | com o nome da loja (diferença aprovada) |
| círculo verde com marca | same |  |
| título "As flores da Célia estão garantidas." | same | "de Célia" (diferença aprovada) |
| frase "Entregamos na sexta, 7 de maio, entre 10h e 12h." em duas linhas | same |  |
| selo "Confirmado" centrado | same |  |
| cartão rosa: foto, "Pedido 1042", "2 arranjos para Célia", "sex., 7 de maio, 10h às 12h" | same |  |
| "2 arranjos" e "R$ 308,00" | same |  |
| "Entrega" e "R$ 18,00" | same |  |
| "Total pago" e "R$ 326,00" em destaque | same |  |
| envelope e "Enviamos o link do pedido para rafael@exemplo.com." | same | "ra•••@exemplo.com" (diferença aprovada); abaixo, o aviso de pagamento simulado (diferença aprovada) |
| divisória antes do rodapé | same |  |
| botão principal "Acompanhar pedido" | same |  |
| link "Voltar para a loja" | same | abaixo da janela de 844 px: o aviso aprovado empurra o rodapé e a página rola. Sem o aviso, o link fica visível |
