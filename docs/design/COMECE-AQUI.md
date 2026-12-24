# Florize: telas e design system

Tudo o que foi aprovado no desenho, já ajustado aos [requisitos](../product/REQUIREMENTS.md) e à [arquitetura](../architecture/SYSTEM_DESIGN.md) do projeto. Se houver conflito, valem os requisitos. Aqui não há código de produção: os HTML mostram o visual, os textos e o comportamento.

## Como usar

1. Abra o Claude Code na raiz do projeto e cole o pedido abaixo.
2. Peça uma etapa por vez e compare cada página com a imagem dela.

### Pedido para colar

```text
Leia docs/design/COMECE-AQUI.md e docs/design/design-system/README.md antes de escrever código.
Vamos construir as páginas do Florize em Next.js, React e TypeScript, seguindo a estrutura que o projeto já tem.

Etapa 1: leve os tokens (docs/design/design-system/tokens.css), a fonte DM Sans, a logo e os
componentes de docs/design/design-system/componentes para o projeto, como componentes React tipados.
Mostre o plano e uma página com todos os componentes antes de seguir.
Etapa 2: vitrine, na ordem de compra. Etapa 3: painel. Etapa 4: estados críticos.

Em cada página, abra o HTML e a imagem correspondentes. Mantenha textos, medidas, cores e estados.
Não copie os estilos em linha nem o interacao.js: use os componentes e os tokens.
Não invente regra de negócio: o que não estiver nos requisitos nem em .specs deve ser perguntado a mim.
```

## O que tem na pasta

| Pasta | Conteúdo |
|---|---|
| `design-system/README.md` | Regras de texto, cor, tipografia, espaço, fotos e acessibilidade |
| `design-system/tokens.css` e `tokens.json` | Os mesmos valores em CSS e em JSON |
| `design-system/componentes.css` | Estilo de referência dos componentes |
| `design-system/componentes/` | 28 componentes, cada um com exemplo (`.html`) e regras de uso (`.md`) |
| `telas/` | 33 telas e 2 folhas de componentes em HTML. Abra no navegador |
| `imagens/` | A imagem de cada tela, com o mesmo nome |
| `logo/`, `fotos/` | Logo em SVG e fotos de exemplo |

Nas telas interativas, `{{ nome }}` é um valor de `renderVals()`, `<sc-if>` é uma condição e `<sc-for>` é uma lista. A lógica fica no fim do arquivo. O `interacao.js` só faz a demonstração funcionar.

## Telas e rotas

A vitrine fica em `/loja/[slug]`, como no System Design. As demais rotas são sugestão. `[token]` é o código secreto do link: o número do pedido não serve, porque é fácil de adivinhar.

### Vitrine, primeiro para celular, sem login

| Tela | Arquivo | Rota sugerida |
|---|---|---|
| Página da loja | `vitrine-01-loja-celular` e `vitrine-01-loja-computador` | `/loja/[slug]` |
| Produto e mensagem do cartão (interativa) | `vitrine-02-produto` | `/loja/[slug]/produtos/[produto]` |
| Carrinho | `vitrine-03-carrinho` | `/loja/[slug]/carrinho` |
| Entrega ou retirada, CEP, dia e horário (interativa) | `vitrine-04-entrega-e-horario` | `/loja/[slug]/horario` |
| Comprador e destinatário | `vitrine-05-dados` | `/loja/[slug]/dados` |
| Volta do Asaas, em confirmação | `vitrine-06a-pagamento-em-confirmacao` | `/loja/[slug]/pagamento/[token]` |
| Volta do Asaas, confirmado | `vitrine-06b-pagamento-confirmado` | a mesma, conforme a situação |
| Acompanhamento por link | `vitrine-07-acompanhamento` | `/pedido/[token]` |

A versão de computador só foi desenhada para a página da loja. Nas outras, a sugestão é uma coluna central de até 560 px.

### Painel, com login

| Tela | Arquivo | Rota sugerida | Quem acessa |
|---|---|---|---|
| Login | `painel-01a-login` | `/entrar` | todos |
| Cadastro da loja | `painel-01b-cadastro` | `/cadastro` | todos |
| Convite | `painel-01c-convite` | `/convite/[token]` | convidado |
| Recuperar senha | `painel-01d-recuperar-senha` | `/recuperar-senha` | todos |
| Pedidos do dia | `painel-02-pedidos-do-dia` | `/painel/pedidos` | `owner` e `staff` |
| Detalhe do pedido (interativa) | `painel-03-detalhe-do-pedido` | `/painel/pedidos/[pedido]` | os dois; cancelar só `owner` |
| Produtos | `painel-04a-produtos` | `/painel/produtos` | os dois; `staff` só marca como indisponível |
| Formulário de produto | `painel-04b-produto-formulario` | `/painel/produtos/[produto]` | `owner` |
| Agenda (interativa) | `painel-05-agenda` | `/painel/agenda` | os dois; `staff` só vê |
| Áreas de entrega | `painel-06-areas-de-entrega` | `/painel/areas` | `owner` |
| Equipe | `painel-07a-equipe` | `/painel/equipe` | `owner` |
| Configurações da loja (interativa) | `painel-07b-configuracoes` | `/painel/configuracoes` | `owner` |

### Estados críticos

| Quando acontece | Arquivo | O que a tela garante |
|---|---|---|
| Página carregando | `estado-vitrine-carregando` | Blocos no formato do conteúdo |
| Carrinho sem itens | `estado-vitrine-carrinho-vazio` | Caminho de volta aos arranjos |
| Falha ao carregar horários | `estado-vitrine-erro` | Tentar de novo, com o carrinho salvo |
| A última vaga foi vendida durante a compra | `estado-vitrine-horario-esgotado` | Carrinho salvo e próximo horário já marcado |
| Passaram os 20 minutos sem pagamento | `estado-vitrine-reserva-expirada` | Recomeçar a escolha sem redigitar dados |
| O Pix chegou depois do prazo e não há vaga | `estado-vitrine-pago-com-atraso` | Pedido cancelado e estorno solicitado |
| Outra pessoa já mudou o pedido | `estado-painel-situacao-ja-alterada` | Mostra quem e quando; a ação não é aplicada |
| Capacidade menor que o já reservado (interativa) | `estado-painel-capacidade-menor` | Não salva; sugere bloquear o horário |
| O Asaas recusou o estorno | `estado-painel-estorno-com-falha` | Tentar de novo |
| Funcionário abre área da dona ou do dono | `estado-painel-sem-permissao` | Volta aos pedidos |
| Dia sem pedidos | `estado-painel-dia-sem-pedidos` | Leva à agenda |
| Painel sem conexão | `estado-painel-erro` | Diz desde quando os dados estão parados |

## Regras que as telas seguem

- Cada arranjo ocupa uma vaga. Um horário só pode ser escolhido se tiver vagas para o carrinho inteiro.
- Escolher o horário não reserva. A vaga é ocupada no servidor ao tocar em "Pagar com Pix", junto com a criação do pedido.
- A reserva dura 20 minutos. A página de pagamento vence em até 15, sempre pelo menos 5 minutos antes da reserva. Os dois prazos vêm do servidor.
- O Florize não pede CPF nem dados bancários. O comprador os informa no Asaas.
- Voltar do Asaas não significa pago. A tela fica "em confirmação" até o servidor confirmar.
- Entrega por faixa de CEP com taxa fixa. CEP fora da área oferece retirada, se a loja aceitar.
- Comprador e destinatário são pessoas separadas.
- Ordem do pedido: `pending_payment`, `confirmed`, `in_preparation`, `ready`, `out_for_delivery`, `completed`. Na retirada, `ready` vai direto para `completed`. Fora da sequência: `expired` e `cancelled`.
- O estorno tem situação própria, ao lado da situação do pedido. Os códigos são `refund_pending`, `refunded` e `refund_failed`.
- Cancelar um pedido confirmado devolve as vagas. Depois do início do preparo, não devolve.
- Na v1.0, a vitrine e o painel usam a marca e a cor do Florize. A loja aparece pelo nome, em texto.
- WCAG 2.2 AA, situação nunca só por cor, página principal visível em até 2,5 s.

## Onde o produto difere das telas

Decidido em 24/12/2026. O registro completo está em `.specs/STATE.md`.

| Tela | O que muda | Decisão |
|---|---|---|
| `painel-07b-configuracoes` | Sai o cartão "Aparência da vitrine". O campo Telefone fica | AD-002 |
| `vitrine-07-acompanhamento`, `estado-vitrine-pago-com-atraso`, `estado-vitrine-erro` | "Falar com a loja" abre o WhatsApp da loja | AD-003 |
| `painel-05-agenda`, `estado-painel-capacidade-menor` | Duas abas: "Semana padrão", sem reservas, e "Por data", com vagas e reservas | AD-005 |
| `vitrine-01-loja-celular` e `vitrine-01-loja-computador` | "Mais pedidos" vira "Nossos arranjos", do mais novo ao mais antigo | AD-009 |
| `estado-painel-estorno-com-falha` | Sai o botão "Abrir o Asaas" | AD-009 |
| `painel-07a-equipe` | Entra o botão "Cancelar convite" | AD-018 |
| `painel-05-agenda` | Entram "Novo horário", editar e remover. A frase sobre a antecedência diz que o horário aparece como encerrado | AD-020, AD-024 |
| `vitrine-04-entrega-e-horario` | Horário com a antecedência vencida aparece riscado, com "Prazo encerrado" | AD-024 |
| `vitrine-05-dados` | Na retirada, pede só nome e celular de quem retira | AD-024 |
| `componentes-base` | O aviso de mudança de situação não tem "Desfazer" | AD-022 |
| `painel-02-pedidos-do-dia` | Entram o filtro "Cancelados" e o aviso de estorno com falha | AD-023 |

Textos e detalhes menores que mudam em várias telas, como "Dona ou dono" e "Funcionária ou funcionário", estão na AD-024.

O modo escuro fica fora da v1.0. Os limites estão nos [requisitos](../product/REQUIREMENTS.md).

## Telas sem desenho

São montadas com os componentes do design system, a partir do comportamento descrito na spec (AD-010):

- Aba "Por data" da Agenda (RF-08).
- Formulário de área de entrega (RF-09).
- Arquivar produto (RF-06).
- Fuso horário, publicação da loja e limite de dias futuros (RF-05, RN-05).
- Criar a senha nova, depois do link de recuperação (RF-03).
- Convite usado, vencido ou aberto por quem já tem conta (US-02).
- Endereço digitado à mão, quando a consulta do CEP falha (RN-26).
- Pedido cancelado porque o valor pago é diferente do total (RN-21).
- Agenda e produtos como o funcionário vê.

## Antes de ir ao ar

- Lojas, pessoas, preços e endereços são exemplos.
- O buquê de astromélias foi recortado da foto de referência enviada, com autorização de uso confirmada em 24/12/2026.
- As outras fotos são do Flickr, licença CC BY 2.0, e pedem crédito. Os nomes estão em `fotos/README.md`.
- A DM Sans tem licença aberta (SIL OFL), incluída em `design-system/fonts/`.
