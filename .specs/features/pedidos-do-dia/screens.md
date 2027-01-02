# Pedidos do dia screens

**Verifier**: independent agent (author != verifier)
**Round**: 2

Na rodada 2 as três fotos que divergiam foram refeitas em e9b76ff e só as linhas diferentes foram julgadas de novo. As fotos foram tiradas no navegador, no tamanho de cada captura, contra uma api falsa com o contrato do design. Nas três telas de estado o menu é escondido, porque a captura só desenha o conteúdo. `estado-painel-estorno-com-falha` é de outra entrega.

| Screen | Compared with | Verdict | Finding |
| --- | --- | --- | --- |
| `captures/painel-02-pedidos-do-dia.running.png` | `captures/painel-02-pedidos-do-dia.png` | matches | - |
| `captures/painel-03-detalhe-do-pedido.running.png` | `captures/painel-03-detalhe-do-pedido.png` | matches | - |
| `captures/estado-painel-situacao-ja-alterada.running.png` | `captures/estado-painel-situacao-ja-alterada.png` | matches | - |
| `captures/estado-painel-erro.running.png` | `captures/estado-painel-erro.png` | matches | - |
| `captures/estado-painel-dia-sem-pedidos.running.png` | `captures/estado-painel-dia-sem-pedidos.png` | matches | - |

### `captures/painel-02-pedidos-do-dia.running.png`

| Element | Result | Picture draws |
| --- | --- | --- |
| menu lateral com "Pedidos" ativo | same |  |
| rodapé: loja, pessoa e papel | same | "dona ou dono" e "Sair", aprovados |
| data e "Atualizado às 9h42" | same |  |
| setas, "Hoje" e "Atualizar" | same |  |
| resumo: total 14 e quantidades | same | nomes completos, aprovados; em duas linhas por causa deles |
| resumo: ordem dos produtos | same | Tulipas, Zínias, Lavandas, como a captura |
| filtros | same | "Cancelados (0)", aprovado, em segunda linha |
| quatro horários com vagas, marcas e "Esgotado" | same |  |
| colunas e linhas, selos, ícones, "Com cartão" | same | ordem por situação e número, aprovada |
| "Reservado até 9h55" | same |  |
| botões das linhas | same | "Concluir" no 1031, aprovado |
| janela | same | o horário das 16h e o rodapé ficam abaixo da dobra e aparecem ao rolar; efeito do filtro e dos nomes completos, aprovados |

### `captures/painel-03-detalhe-do-pedido.running.png`

| Element | Result | Picture draws |
| --- | --- | --- |
| menu e rodapé | same | aprovado |
| título, data, horário e "Voltar aos pedidos" | same |  |
| faixa de situação com "Iniciar preparo" | same | "Cancelar pedido" fora, aprovado |
| itens, fotos, preços e mensagem | same | foto das zínias sem fundo cinza visível, é a própria imagem |
| taxa e "Total pago com Pix" | same | "Imprimir" fora, aprovado |
| destinatário e comprador | same |  |
| histórico | same | sem "pelo Asaas", aprovado |

### `captures/estado-painel-situacao-ja-alterada.running.png`

| Element | Result | Picture draws |
| --- | --- | --- |
| título "Pedido 1042" | same |  |
| aviso com pessoa, ação e hora | same |  |
| faixa com situação, autor e "Marcar como pronto" | same |  |
| linha do tempo com três passos | same |  |
| cabeçalho | same | data, horário e "Voltar aos pedidos", aprovados (AD-059) |
| abaixo da linha do tempo | same | o detalhe do pedido continua, aprovado (AD-059) |

### `captures/estado-painel-erro.running.png`

| Element | Result | Picture draws |
| --- | --- | --- |
| ícone, título, frase e "Tentar de novo" | same | texto um pouco maior e bloco mais alto na janela |

### `captures/estado-painel-dia-sem-pedidos.running.png`

| Element | Result | Picture draws |
| --- | --- | --- |
| ícone, título e "Ver agenda" | same | texto um pouco maior e bloco mais baixo na janela |
| frase | same | "assim que são feitos", aprovada |
| cabeçalho | same | data, "Atualizado às", setas, "Hoje" e "Atualizar", aprovados (AD-059) |
