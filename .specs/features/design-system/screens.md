# Design System screens

**Verifier**: independent sub-agent (author != verifier)
**Round**: 1

| Screen | Compared with | Verdict | Finding |
| --- | --- | --- | --- |
| `captures/componentes-base.running.png` | `captures/componentes-base.png` | matches | nenhuma linha difere, com as 3 diferenças aprovadas da spec |
| `captures/componentes-florize.running.png` | `captures/componentes-florize.png` | matches | nenhuma linha difere |

As duas imagens foram tiradas de novo no commit `f5c7adf`, da aplicação já compilada, em janela de 1280 px com escala 1,5, sem redimensionar. Nas duas, o traço do texto sai um pouco mais fino que na captura (suavização da fonte): isso é peso de texto e fica só como nota. Medidas abaixo em pixels de CSS.

### `captures/componentes-base.running.png`

| Element | Result | Picture draws |
| --- | --- | --- |
| arranjo da página: título no alto e duas colunas; à esquerda Botão, Caixa de marcação e interruptor, Abas, Alerta e Tabela; à direita Campo e seleção, Etiqueta, Paginação, Aviso temporário, Janela de confirmação e Carregamento | same | |
| título `Componentes base` | same | |
| títulos das 11 seções: `Botão`, `Campo e seleção`, `Caixa de marcação e interruptor`, `Etiqueta`, `Abas`, `Paginação`, `Alerta`, `Aviso temporário`, `Janela de confirmação`, `Tabela`, `Carregamento` | same | |
| Botão, arranjo: três linhas, com `Excluir` sozinho na segunda | same | |
| botão `Principal`: fundo rosa, texto branco | same | |
| botão `Secundário`: fundo branco, contorno cinza | same | |
| botão `Discreto`: só texto sublinhado | same | |
| botão `Cancelar pedido`: contorno e texto vermelhos | same | |
| botão `Excluir`: fundo vermelho, texto branco | same | |
| botão `Indisponível`: fundo e texto cinza, contorno claro | same | |
| botão `Salvando`: fundo rosa, círculo aberto à esquerda do texto | same | nota: cerca de 2 px mais largo |
| botão `Foco visível`: contorno cinza e anel azul afastado do botão | same | nota: deslocado cerca de 2 px pela largura do botão anterior |
| Campo e seleção, arranjo: dois campos por linha, em duas linhas | same | |
| campo `Nome`: rótulo acima, valor `Célia Nogueira`, contorno cinza | same | |
| campo `E-mail`: rótulo acima, valor `rafael@exemplo`, contorno vermelho mais grosso | same | |
| erro do e-mail: ícone de exclamação em círculo e `Falta o final do e-mail, como .com.` abaixo do campo | same | |
| seleção `Papel`: rótulo acima, opção escolhida e seta à direita | same | `Funcionária ou funcionário`, diferença aprovada (AD-024); nota: seta cerca de 2 px mais perto da borda |
| campo `Complemento` com `(opcional)` em cinza e o exemplo `Apartamento, bloco` | same | |
| caixa `Com cartão` marcada: fundo rosa e visto branco | same | |
| caixa `Embrulho extra` desmarcada: contorno cinza, na mesma linha | same | |
| interruptor `Ligado`: fundo rosa, círculo branco à direita, texto ao lado | same | |
| interruptor `Desligado`: fundo branco com contorno, círculo cinza à esquerda, texto ao lado | same | |
| Etiqueta, arranjo: 11 etiquetas em três linhas, de 4, 4 e 3 | same | |
| etiqueta `Aguardando pagamento`: relógio, amarela com contorno | same | |
| etiqueta `Confirmado`: visto, verde clara com contorno | same | |
| etiqueta `Em preparo`: tesoura, azul clara com contorno | same | |
| etiqueta `Pronto`: caixa com visto, verde cheia | same | |
| etiqueta `Saiu para entrega`: caminhão, azul cheia | same | |
| etiqueta `Concluído`: visto duplo, cinza com contorno | same | |
| etiqueta `Expirado`: ampulheta, contorno tracejado | same | |
| etiqueta `Cancelado`: xis, vermelha clara com contorno | same | |
| etiqueta `Estorno solicitado`: seta de volta, amarela com contorno | same | |
| etiqueta `Estorno concluído`: visto em círculo, cinza com contorno | same | |
| etiqueta `Estorno falhou`: triângulo de alerta, vermelha cheia | same | |
| aba `Dados` marcada: texto rosa e traço rosa embaixo | same | |
| abas `Fotos` e `Histórico` sem marca | same | deslocadas até cerca de 4 px à direita, diferença aprovada (AD-030) |
| linha cinza sob as abas, na largura da coluna | same | |
| Paginação: seta para a esquerda, `1`, `2`, `3` e seta para a direita em uma linha; setas sem contorno | same | |
| página `1` marcada com fundo rosa; `2` e `3` com contorno cinza | same | |
| Alerta, arranjo: três faixas empilhadas na largura da coluna, ícone à esquerda, título em negrito e texto abaixo | same | |
| alerta verde: visto em círculo, `Agenda salva`, `Os novos horários já valem na vitrine.` | same | |
| alerta amarelo: relógio, `Faltam 5 minutos para pagar`, `Pague até 13h27 para manter o horário.` | same | |
| alerta vermelho: exclamação em círculo, `Não conseguimos salvar`, `Confira a internet e tente de novo.` | same | |
| aviso temporário: faixa preta mais estreita que a coluna, visto em círculo e `Pedido 1036 marcado como pronto` | same | |
| aviso temporário: botão `Desfazer` à direita | same | sem o botão, diferença aprovada (AD-022) |
| Janela, arranjo: caixa branca centrada sobre fundo cinza | same | |
| janela: título `Fechar a loja em 25 de junho?` | same | |
| janela: texto `Nenhum horário desse dia aparece na vitrine. Você pode reabrir depois.`, em duas linhas | same | |
| janela: botões `Fechar data` (rosa) e `Voltar` (contorno), nessa ordem, à esquerda | same | |
| Tabela, cabeçalho: `Área`, `CEP` e `Taxa`, com `Taxa` alinhada à direita e linha escura abaixo | same | |
| Tabela, linha `Batel`, `80420 a 80440`, `R$ 18,00`, com linha clara abaixo | same | |
| Tabela, linha `Centro`, `80010 a 80060`, `R$ 15,00`, com linha clara abaixo | same | |
| Carregamento: círculo rosa aberto e `Carregando pedidos` | same | |
| Carregamento: duas barras cinza, a segunda mais curta | same | |

### `captures/componentes-florize.running.png`

| Element | Result | Picture draws |
| --- | --- | --- |
| arranjo da página: título no alto e duas colunas; à esquerda Seletor, Cartão de pedido e Linha do tempo; à direita Indicador, Aviso de prazo, Campo de CEP, CEP fora da área, Envio de fotos e Cartão de produto | same | nota: alguns blocos cerca de 1 px mais abaixo |
| título `Componentes próprios do Florize` | same | |
| títulos das 9 seções: `Seletor de data e horário`, `Indicador de capacidade`, `Aviso de prazo para pagar`, `Campo de CEP`, `CEP fora da área`, `Cartão de pedido para a produção`, `Envio de fotos`, `Linha do tempo do pedido`, `Cartão de produto` | same | |
| Seletor, arranjo dos dias: duas linhas de quatro, com dia da semana, número e situação empilhados | same | |
| dias `qui. 6`, `sáb. 8`, `ter. 11` e `qua. 12`: `Com vaga`, contorno cinza | same | |
| dia `sex. 7` escolhido: `Com vaga`, fundo rosa e texto branco | same | |
| dia `dom. 9`: número riscado, `Esgotado`, fundo cinza sem contorno | same | |
| dia `seg. 10`: número riscado, `Fechado`, fundo cinza sem contorno | same | |
| botão `Outra data`: ícone de calendário acima do texto, contorno cinza | same | |
| subtítulo `Sexta, 7 de maio` | same | |
| Seletor, arranjo dos horários: quatro faixas empilhadas, ícone e horário à esquerda, situação à direita | same | |
| horário `8h às 10h`: ícone de proibido, riscado, `Esgotado`, fundo cinza | same | |
| horário `10h às 12h`: visto em círculo, `5 vagas, selecionado`, fundo rosa | same | |
| horário `14h às 16h`: círculo vazio, `5 vagas`, contorno cinza | same | |
| horário `16h às 18h`: ícone de proibido, riscado, `Só 1 vaga, você precisa de 2`, fundo cinza | same | |
| legenda `Três estados: disponível (círculo vazio), selecionado (visto e fundo cheio) e indisponível (riscado, com o motivo).`, em duas linhas | same | |
| indicador `Livre`: 10 pétalas vazias, texto ao lado | same | |
| indicador `7 de 10 vagas ocupadas`: 7 pétalas cheias e 3 vazias, texto ao lado | same | |
| indicador `Esgotado, 10 de 10`: 10 pétalas cheias, texto ao lado | same | |
| aviso de prazo: faixa amarela, cronômetro, `Pague até 13h27` e `sex., 7 de maio, 10h às 12h` | same | |
| aviso de prazo: contagem `13:40` grande, à direita | same | |
| campo `CEP de quem vai receber`: rótulo acima, valor `80420-000`, contorno cinza | same | |
| resultado do CEP: visto em círculo e `Batel, Curitiba. Entrega por R$ 18,00.`, em verde | same | |
| campo `CEP` fora da área: rótulo acima, valor `81900-000`, contorno vermelho mais grosso | same | |
| erro do CEP: exclamação em círculo e `Não atendemos esta região. Confira o CEP ou escolha retirar na loja.` | same | |
| cartão de pedido, arranjo: contorno claro, quantidade à esquerda, dados no meio e botão à direita | same | |
| cartão de pedido: quantidade `2`, `Buquê de astromélias` e `Pedido 1036, 8h às 10h, com cartão` | same | |
| cartão de pedido: etiqueta `Em preparo` com tesoura | same | |
| cartão de pedido: botão rosa `Marcar pronto` com ícone de caixa | same | |
| envio de fotos, arranjo: miniatura à esquerda, área de envio à direita e progresso abaixo | same | |
| miniatura do buquê com botão branco de lixeira no canto inferior direito | same | |
| área de envio tracejada: ícone de imagem com sinal de mais, `Enviar fotos` e `JPG ou PNG, até 10 MB` | same | |
| progresso: `Enviando tulipas.jpg, 60%` e barra rosa até 60% sobre trilho cinza | same | |
| linha do tempo, arranjo: quatro etapas na vertical, marca redonda à esquerda e texto à direita | same | |
| etapa `Pagamento confirmado`, `qui., 6 de maio, 13h15`: visto em círculo verde claro, linha verde até a próxima | same | |
| etapa `Em preparo`, `hoje, 9h50`: tesoura em círculo azul cheio, linha cinza até a próxima | same | |
| etapa `Pronto`: caixa em círculo tracejado, texto cinza, linha cinza até a próxima | same | |
| etapa `Saiu para entrega`: caminhão em círculo tracejado, texto cinza, sem linha depois | same | |
| cartão de produto, arranjo: dois cartões lado a lado sobre fundo cinza, foto acima, nome e preço abaixo | same | |
| produto `Buquê de astromélias`, `R$ 189,00`, com a foto do buquê no mesmo recorte | same | |
| produto `Zínias do campo`, `R$ 119,00`, com a foto das zínias no mesmo recorte | same | |
