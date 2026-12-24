O Florize é uma loja online para floriculturas que só oferece horários que a equipe consegue atender. São duas experiências com a mesma base: a **vitrine**, acolhedora e feita primeiro para o celular, e o **painel da loja**, claro e denso, para uso no meio da produção.

## Como escrevemos

- Português do Brasil, próximo, direto e calmo. Fale com "você".
- O erro diz o que aconteceu e o que fazer: "Este horário acabou de ser preenchido. Escolha outro; seu carrinho está salvo."
- Botão com verbo e alvo: "Usar este horário", "Marcar pronto", "Cancelar e estornar".
- Diga o que foi preservado: "Nada foi cobrado", "Seu carrinho está salvo".
- Nada de emoji, exclamação ou texto todo em maiúsculas. Só a primeira letra maiúscula nos títulos.
- Valores: R$ 326,00. Datas: sex., 7 de maio. Horários: 10h às 12h, 13h32. CEP: 80420-000.
- Use espaço sem quebra dentro de valores e datas curtas.

## Cores

- Fundo `branco`, texto `tinta`, apoio em `texto-suave`. O rosa é usado com economia: uma ação principal por tela e um bloco em `rosa-claro`.
- `destaque` é a cor de ação da vitrine. Na v1.0, vale sempre `rosa-antigo`: a loja não troca a cor.
- O painel usa sempre `rosa-antigo`.
- Texto rosa sobre `rosa-claro` usa `rosa-escuro`, porque `rosa-antigo` fica em 4,35:1.
- Verde, azul, amarelo e vermelho só para situações e avisos, sempre com ícone e texto.
- Só há tema claro. O modo escuro ainda não foi definido.

## Tipografia

- DM Sans em tudo, pesos 400, 500, 600 e 700. O nome na logo é desenho, não fonte.
- Vitrine com texto de 16 px (`vitrine-texto`); painel com 15 px (`painel-texto`).
- Títulos em 700, com entrelinha curta e `text-wrap: balance`.
- Números de preço, vaga e relógio com `tabular-nums`.

## Espaço e forma

- Vitrine: margem lateral de `espaco-20`, seções separadas por `espaco-24`, ação principal presa no fim da tela.
- Painel: menu lateral de 216 px, conteúdo com `espaco-32`, cartões separados por `espaco-20`.
- Cantos pequenos: `raio-controle` em botões e campos, `raio-cartao` em cartões e horários. Só etiquetas, filtros e interruptores são arredondados.
- Sem sombra e sem degradê. Separação por espaço, `linha` ou fundo `cinza-claro`.

## Fotos

- Fotos reais, com fundo claro e uniforme. A flor é a protagonista, sem pessoas.
- O buquê de astromélias aparece inteiro, com cabo e laço, centralizado e com respiro. Nunca corte o cabo.
- Fotos de produto em 4 por 5.

## Ícones

- Lucide, traço de 2 px, tamanhos 14, 18, 20 e 22 px; 42 px nas telas de estado.
- Ícone sozinho só em `BotaoDeIcone`, com nome acessível.

## Acessibilidade

- WCAG 2.2 AA. Texto com 4,5:1, controles e ícones com 3:1.
- Foco visível em `foco`, 3 px, em todos os controles. Toque de pelo menos 44 px (filtros têm 40 px, com 8 px entre eles).
- Situação nunca só por cor.
- Respeite o pedido de menos movimento do sistema.

## Movimento

- Só o giro de carregamento, 1 s, linear. Mudanças de estado são imediatas.
