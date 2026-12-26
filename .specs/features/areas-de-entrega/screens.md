# Áreas de entrega screens

**Verifier**: independent session (author != verifier)
**Round**: 2

Rodada 2 (`a56c359`): a tela de áreas não mudou, e o julgamento abaixo é o da rodada 1. A frase nova de Configurações (AREA-80, sem desenho; AD-050) foi conferida em fotos próprias a 320 e 1280 px: inteira, sob o campo, sem rolagem horizontal.

Foto própria no commit `9916c59`, em janela de 1280x720 com escala 1,5 (1920x1080, o tamanho do desenho), com a API falsa; saiu igual à versionada. Fotos descartáveis a 1280, 390 e 320 px da lista, vazio, textos longos, recusas e formulário: a página não rola na horizontal e nada escapa fora da tabela, que rola no próprio espaço.

| Screen | Compared with | Verdict | Finding |
| --- | --- | --- | --- |
| `captures/painel-06-areas-de-entrega.running.png` | `captures/painel-06-areas-de-entrega.png` | matches | 0 |

### `captures/painel-06-areas-de-entrega.running.png`

| Element | Result | Picture draws |
| --- | --- | --- |
| menu lateral: marca e seis itens, "Áreas de entrega" marcado | same |  |
| rodapé do menu: loja e pessoa | same | "dona ou dono" e botão "Sair" (diferenças aprovadas) |
| título "Áreas de entrega" e a frase abaixo | same |  |
| botão "+ Nova área" à direita | same |  |
| tabela: colunas Área, CEP de, CEP até, Taxa, Situação e ações | same | Taxa e Situação 2 px deslocadas |
| quatro linhas, com nomes, CEPs e taxas | same |  |
| interruptores: três "Ligado", um "Desligado" | same |  |
| botão "Editar" em cada linha | same |  |
| dois cartões lado a lado abaixo da tabela | same |  |
| cartão "Testar um CEP": rótulo, campo 81900-000 em vermelho | same |  |
| ícone e texto de região não atendida, em duas linhas | same |  |
| cartão "Retirada na loja": endereço e interruptor "Ligado" | same | mais o aviso de endereço público (aprovado) |
