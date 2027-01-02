# Acompanhamento do pedido verification

**Verdict**: PASS
**Proofs**: `proofs.md` at 44595eb
**Verifier**: independent agent (author != verifier)

Os 50 critérios da primeira entrega funcionam nos exemplos testados. Os quatro achados da primeira rodada (em edc3ff3) estão corrigidos: cada defeito, plantado de novo em 875cc94, faz um teste falhar. O e-mail do comprador sai com parte escondida (AD-063) e o endereço inteiro não apareceu nas respostas públicas, no HTML nem nos dados que o Next envia. Nenhum achado novo; o ponto sobre endereços curtos, em Observations, foi resolvido em 44595eb, depois da verificação em 875cc94.

## Checks

| Check | Test | Holds |
| --- | --- | --- |
| C1 | `screens.md`, `vitrine-07-acompanhamento`; `tracking.int.test.ts` `ACOM-01` | yes |
| C2 | `tracking.int.test.ts` `ACOM-02 shows an order that is %s` | yes - quatro situações na entrega |
| C3 | `tracking-texts.unit.test.ts` `ACOM-03` | yes |
| C4 | `tracking-texts.unit.test.ts` `ACOM-04` | yes - o defeito da etapa a mais foi pego |
| C5 | `tracking.int.test.ts` `ACOM-05` | yes - fuso America/Manaus |
| C6 | `tracking.int.test.ts` `ACOM-06` | yes |
| C7 | `tracking.int.test.ts` `ACOM-07`; `order-tracking.int.test.ts` `ACOM-18 shows exactly` | yes - a garantia de não vazar é o corpo exato da api |
| C8 | `tracking.int.test.ts` `ACOM-08` | yes |
| C9 | `tracking.int.test.ts` `ACOM-09`; `order-tracking.int.test.ts` `ACOM-18 shows exactly` | yes - o texto do cartão na resposta foi pego |
| C10 | `tracking.int.test.ts` `ACOM-10` | yes |
| C11 | `order-tracking.int.test.ts` `ACOM-11` | yes |
| C12 | `tracking.int.test.ts` `ACOM-13` | yes |
| C13 | `tracking.int.test.ts` `ACOM-14` | yes - o 200 no lugar do 404 foi pego |
| C14 | `order-tracking.int.test.ts` `ACOM-15 keeps only the hash` | yes |
| C15 | `tracking.int.test.ts` `ACOM-16` | yes - a falta de noindex foi pega |
| C16 | `link-pages.unit.test.ts` `ACOM-17`; `tracking.int.test.ts` `ACOM-17` | yes - a falta de no-referrer foi pega |
| C17 | `order-tracking.int.test.ts` `ACOM-18 changes nothing` | yes |
| C18 | `tracking.int.test.ts` `ACOM-19` | yes |
| C19 | `tracking.int.test.ts` `ACOM-20` | yes |
| C20 | `tracking.int.test.ts` `ACOM-21` | yes |
| C21 | `tracking.int.test.ts` `ACOM-40` | yes |
| C22 | `order-tracking.int.test.ts` `ACOM-41` | yes - três anos depois |
| C23 | `order-tracking.int.test.ts` `ACOM-42` | yes - provado na api; a página fica fora do layout da loja e não consulta a publicação |
| C24 | `tracking-texts.unit.test.ts` `ACOM-58` | yes - as nove células da tabela |
| C25 | `tracking.int.test.ts` `ACOM-22` | yes |
| C26 | `tracking-texts.unit.test.ts` `ACOM-23` | yes |
| C27 | `tracking.int.test.ts` `ACOM-24` | yes |
| C28 | `tracking.int.test.ts` `ACOM-25` | yes |
| C29 | `tracking-texts.unit.test.ts` `ACOM-43`; `tracking-journey.int.test.ts` `ACOM-55` | yes - tirar o aviso da página é pego pela jornada |
| C30 | `tracking-texts.unit.test.ts` `ACOM-44` | yes |
| C31 | `order-confirmed-email.int.test.ts` `ACOM-26 ACOM-27`; `order-email-texts.unit.test.ts` `ACOM-26` | yes |
| C32 | `order-confirmed-email.int.test.ts` `ACOM-26 ACOM-27` | yes - um segundo destinatário foi pego |
| C33 | `order-confirmed-email.int.test.ts` `ACOM-28` e `ACOM-31 ACOM-28 ACOM-38` | yes - o link escrito no log do worker foi pego |
| C34 | `order-confirmed-email.int.test.ts` `ACOM-29` | yes |
| C35 | `order-confirmed-email.int.test.ts` `ACOM-30` | yes - esperas de 30 e 60 s |
| C36 | `order-confirmed-email.int.test.ts` `ACOM-31` | yes |
| C37 | `order-confirmed-email.int.test.ts` `ACOM-32` | yes |
| C38 | `order-dispatched-email.int.test.ts` `ACOM-55` | yes - fora da transação e na repetição foram pegos |
| C39 | `order-dispatched-email.int.test.ts` `ACOM-55 ACOM-56`; `order-email-texts.unit.test.ts` `ACOM-56` | yes |
| C40 | `order-dispatched-email.int.test.ts` `ACOM-57` | yes |
| C41 | `screens.md`, `vitrine-06b-pagamento-confirmado`; `payment-confirmed.int.test.ts` `ACOM-48` | yes |
| C42 | `payment-confirmed.int.test.ts` `ACOM-49` | yes |
| C43 | `payment-confirmed.int.test.ts` `ACOM-50` | yes |
| C44 | `payment-confirmed.int.test.ts` `ACOM-51` | yes |
| C45 | `payment-confirmed.int.test.ts` `ACOM-52` | yes - tirar `in_preparation` foi pego |
| C46 | `payment-confirmed.int.test.ts` `ACOM-53` | yes |
| C47 | `customer-data-step.int.test.ts` `ACOM-54` | yes |
| C48 | `tracking.int.test.ts` `ACOM-37` | yes |
| C49 | `order-confirmed-email.int.test.ts` `ACOM-31 ACOM-28 ACOM-38` | yes |
| C50 | `tracking-texts.unit.test.ts` `ACOM-39`; `tracking.int.test.ts` e `payment-confirmed.int.test.ts` `ACOM-39` | yes - o fuso em UTC nas duas telas foi pego |

## Findings

| Finding | Evidence | Fix | Closed |
| --- | --- | --- | --- |
| 1. Média. O fuso usado para escrever "hoje" não tem teste (ACOM-39) | `apps/web/src/app/pedido/[token]/order-tracking.tsx` `todayIn(store.timezone)` e `pagamento/[token]/payment-confirmed.tsx` `todayIn(timezone)` trocados por `todayIn('UTC')`: 118 testes passam. O código atual está certo | Teste de navegador com o pedido no dia atual de uma loja em fuso cuja data difere da de UTC, nas duas páginas | a0bc734; `tracking.int.test.ts` e `payment-confirmed.int.test.ts` `ACOM-39` |
| 2. Média. A confirmação pode passar a agendar o e-mail fora da transação sem teste falhar | `apps/api/src/orders/application/confirm-order.ts`: `outbox.add` movido para depois da transação, 114 testes passam. `ACOM-26 schedules nothing when the confirmation is not saved` recusa antes de qualquer escrita. O código atual está certo | Como em `ACOM-55 does not change the order when the e-mail cannot be scheduled`: recusar a inserção na outbox e exigir o pedido em `pending_payment` | 36ece66; `order-confirmed-email.int.test.ts` `ACOM-26 does not confirm the order when the e-mail cannot be scheduled` |
| 3. Baixa. No pedido confirmado, o resumo escreve a data mesmo quando é hoje (ACOM-39) | `payment-confirmed.tsx`, `Summary`, `formatDate(order.date)`. Passos: pedido `confirmed` com `date` igual ao dia da loja, abrir a página de pagamento. Esperado: "hoje" no lugar da data. Obtido: a frase diz "Entregamos hoje, entre 10h e 12h." e o resumo diz "sáb., 2 de janeiro, 10h às 12h" | Escrever "hoje" no resumo, ou registrar a diferença na spec | 0c9d80f; `payment-confirmed.int.test.ts` `ACOM-39` |
| 4. Baixa. Nada testa o voltar do navegador depois que a página de pagamento leva ao acompanhamento | `leave-for-tracking.tsx` com `router.push` no lugar de `router.replace`: 118 testes passam. Com `push`, voltar cairia na página que leva de novo ao acompanhamento. O código atual está certo | Teste que volta no navegador depois do redirecionamento e chega à página anterior | 7b2a1d8; `payment-confirmed.int.test.ts` `ACOM-52 goes back to where the buyer was` |

## Defects planted

Um por vez, sempre desfeito.

| Defeito | Um teste falhou? |
| --- | --- |
| Aviso de saída agendado fora da transação | sim |
| Confirmação agendada depois da transação | **não** (achado 2) |
| Confirmação agendada na repetição | sim |
| Aviso de saída agendado na repetição | sim |
| Confirmação também para quem recebe | sim |
| Aviso de saída também para quem recebe | sim |
| Link da confirmação com a finalidade de convite | sim |
| Link do aviso de saída com a finalidade de convite | sim |
| Worker escreve o link no log | sim |
| E-mail enviado com o pedido cancelado | sim |
| Texto do cartão na resposta | sim |
| Rua na resposta | sim |
| 200 no lugar de 404 | sim |
| Sem `no-referrer` | sim |
| Sem `noindex` | sim |
| "Algo mudou?" na retirada | sim |
| "Algo mudou?" nunca aparece | sim |
| "Saiu para entrega" na retirada | sim |
| Pedido em preparo não vai ao acompanhamento | sim |
| Carrinho apagado de novo | sim |
| `push` no lugar de `replace` ao sair da página de pagamento | **não** (achado 4) |
| "hoje" da página do pedido calculado em UTC | **não** (achado 1) |
| "hoje" do pedido confirmado calculado em UTC | **não** (achado 1) |

"Token gravado na tarefa" não pôde ser plantado: a outbox só tem tipo, ID do registro, ID de correlação e datas, sem campo livre.

## Second round

Em 875cc94, um defeito por vez, sempre desfeito.

| Defeito | Um teste falhou? |
| --- | --- |
| Confirmação agendada depois da transação | sim |
| `push` no lugar de `replace` ao sair da página de pagamento | sim |
| "hoje" da página do pedido calculado em UTC | sim |
| "hoje" do pedido confirmado calculado em UTC | sim |
| Resumo do pedido confirmado com a data no dia de hoje | sim |
| Api devolvendo o e-mail inteiro | sim |
| Um ponto para cada letra escondida | sim |

E-mail do comprador (AD-063), com api, web, worker, banco e SMTP reais, em entrega e em retirada:

- `GET .../payment`, `POST .../simulated-payment`, `GET /order-links/{token}`, o HTML e os dados que o Next envia à página de pagamento e à do pedido não têm o endereço inteiro. Também não os corpos e cabeçalhos que o navegador recebeu a partir do toque em simular o pagamento.
- A confirmação dos dois pedidos e o aviso de saída para entrega chegaram ao endereço inteiro.
- Endereços de uma, duas e três letras antes do `@`, com maiúsculas, apóstrofo, `+` e espaços nas pontas: a resposta traz só o começo. Com mais de um `@` ou com acento, a compra é recusada (422). Gravados direto no banco com mais de um `@`, sai o começo e o domínio depois do último.

## Own examples

Da primeira rodada, em edc3ff3. Todos se comportaram como a spec pede, salvo o achado 3, já corrigido.

- Token em maiúsculas, em minúsculas, com um caractere a mais, com espaço, com byte nulo, com 5000 caracteres, de troca de senha: 404 na api. Na web, também com `/`, `?` e `%2F` codificados: 404 (`%2e%2e` é normalizado pelo endereço e redireciona). A api não escreveu o token no log.
- Campos a mais na resposta da api (rua, e-mail, texto do cartão) não chegam ao HTML nem aos dados que o Next envia à página.
- Web com a api respondendo 500, derrubando a conexão ou devolvendo um corpo sem sentido: o token não aparece no log do servidor web.
- Clique em "Falar com a loja": o pedido a `wa.me` sai sem `Referer`.
- SMTP fora do ar, mudo, lento depois de `DATA` e recusando o conteúdo com o e-mail do comprador na mensagem: o worker desiste em até 8,5 s por tentativa, sem e-mail nem token no log; o pedido segue `confirmed`.
- "hoje" em `Pacific/Kiritimati`, `Pacific/Pago_Pago` e `America/Sao_Paulo`, com a véspera e o dia seguinte: certo.
- Nomes de 74 letras sem espaço (loja, destinatário, produto, bairro, retirada, e-mail) a 320 px, quantidade 20: nada sai da janela.
- Espera do pagamento que já encontra o pedido em preparo: leva ao acompanhamento, limpa o carrinho uma vez, o carrinho novo fica, e voltar não cria laço.
- api com erro entre a aprovação e a tela de confirmado: aparece "Não foi possível abrir esta página"; "Tentar de novo" mostra o pedido confirmado e só então o carrinho é limpo.

## Observations

Não contam como achado; pedem decisão ou só registro.

- **Endereço de uma ou duas letras antes do `@`.** "jo@exemplo.com" sai como "jo•••@exemplo.com": todas as letras do endereço aparecem, e basta tirar os pontos para tê-lo inteiro. O teste `ACOM-48` espera exatamente isso, para os pontos não contarem o tamanho. Se a intenção de AD-063 é nunca mostrar o endereço todo, mostrar só a primeira letra quando há duas, e nenhuma quando há uma. Decisão de produto. **Resolvido depois desta verificação, em 44595eb:** pelo menos uma letra sempre fica escondida (`jo@` sai como `j•••@`, e `j@` como `•••@`), com teste de unidade e as provas repetidas nesse commit.
- Depois de "Acompanhar pedido", se a loja avança e a pessoa volta no navegador, a tela "Confirmado" guardada reaparece até recarregar.
- `orders-confirm.int.test.ts` `PEDI-110 keeps one record of 50 confirmations at once` falhou uma vez durante os defeitos plantados (em um defeito que não toca a confirmação) e passou 6 vezes seguidas depois. Instável sob carga.
- Já conhecidos: caixas e status "Pending" na spec e no plano; pedido concluído com a linha "Entrega de <dia>"; "no <bairro>" e "na <loja>" podem errar o gênero; sem carregamento na primeira abertura; `cancelled` sem tela nesta entrega; e-mail repetido se o worker cair (ADR 0007).

## Not tested

- A suíte inteira (roda na integração contínua). `check_proofs` rodou os arquivos da feature, a unidade, build, typecheck e lint.
- WhatsApp em um celular real e um provedor de e-mail real.
- Confirmação com atraso: ainda não há caminho que a produza.
- Leitor de tela.
