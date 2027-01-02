# Pedidos do dia verification

**Verdict**: PASS
**Proofs**: `proofs.md` at e9b76ff
**Verifier**: independent agent (author != verifier)

Escopo: os 73 critérios da primeira entrega. Nenhum defeito de comportamento apareceu. Os três achados da primeira rodada estão fechados.

O `validate_verification.py` vai apontar só a falta de `estado-painel-estorno-com-falha.running.png` até a entrega do cancelamento e estorno: a tela dessa captura ainda não existe, e nenhuma foto foi criada no lugar.

## Checks

| Check | Test | Holds |
| --- | --- | --- |
| C1 | `screens.md` `captures/painel-02-pedidos-do-dia.running.png` | yes |
| C2 | `day-orders.unit.test.ts` `PEDI-02 groups by the reserved time` | yes |
| C3 | `orders.int.test.ts` `PEDI-03 shows in each row` | yes |
| C4 | `orders.int.test.ts` `PEDI-04 shows in each time` | yes - a contagem de `pending_payment` na api é afirmada em `orders-day.int.test.ts` |
| C5 | `day-orders.unit.test.ts` `PEDI-05 with %i of 6` | yes - o texto "Esgotado" é afirmado pelo teste de tela do PEDI-04 |
| C6 | `day-orders.unit.test.ts` `PEDI-06 adds only` | yes |
| C7 | `day-orders.unit.test.ts` `PEDI-07 says how many` | yes |
| C8 | `orders.int.test.ts` `PEDI-08 says until when` | yes |
| C9 | `orders.int.test.ts` `PEDI-09 shows the day before, ... ignores the late answer` | yes |
| C10 | `orders.int.test.ts` `PEDI-10 asks again` | yes |
| C11 | `orders.int.test.ts` `PEDI-11 shows only` | yes |
| C12 | `day-orders.unit.test.ts` `PEDI-12 counts` | yes |
| C13 | `orders.int.test.ts` `PEDI-13 says that no order` | yes |
| C14 | `orders-day.int.test.ts` `PEDI-14 gives 101 orders in two blocks` | yes |
| C15 | `orders.int.test.ts` `PEDI-15 loads every block` | yes |
| C16 | `orders.int.test.ts` `PEDI-16 opens the order` | yes |
| C17 | `screens.md` `captures/estado-painel-dia-sem-pedidos.running.png` | yes - cabeçalho aprovado (AD-059) |
| C18 | `orders.int.test.ts` `PEDI-18 opens the date` | yes |
| C19 | `screens.md` `captures/estado-painel-erro.running.png` | yes |
| C20 | `orders.int.test.ts` `PEDI-20 gives no hour` | yes |
| C21 | `orders.int.test.ts` `PEDI-21 asks for the same date` | yes |
| C22 | `orders.int.test.ts` `PEDI-22 shows that it is loading` | yes |
| C23 | `orders-day.int.test.ts` `PEDI-23 never gives` | yes |
| C24 | `orders-day.int.test.ts` `PEDI-24 answers 401` | yes |
| C25 | `screens.md` `captures/painel-03-detalhe-do-pedido.running.png` | yes |
| C26 | `order-detail.int.test.ts` `PEDI-26 shows each card message` | yes |
| C27 | `order-detail.int.test.ts` `PEDI-27 shows the names` | yes |
| C28 | `order-detail.int.test.ts` `PEDI-28 shows every change` | yes |
| C29 | `order-detail.int.test.ts` `PEDI-29 shows who picks it up` | yes |
| C30 | `order-detail.int.test.ts` `PEDI-30 goes back` | yes |
| C31 | `orders-read.int.test.ts` `PEDI-31 answers the same 404` e o de `orders-advance.int.test.ts` | yes |
| C32 | `order-detail.int.test.ts` `PEDI-32 offers no action` | yes |
| C33 | `orders-read.int.test.ts` `PEDI-33 logs the ids` e o de `orders-advance.int.test.ts` | yes |
| C34 | `orders-advance.int.test.ts` `takes a delivery to the end` | yes |
| C35 | `orders-advance.int.test.ts` `takes a delivery to the end` | yes |
| C36 | `orders-advance.int.test.ts` `takes a delivery to the end` | yes |
| C37 | `orders-advance.int.test.ts` `takes a pickup from ready to completed` | yes |
| C38 | `orders-advance.int.test.ts` `takes a delivery to the end` | yes |
| C39 | `order-advance.int.test.ts` `PEDI-39 offers no way out` | yes |
| C40 | `orders-advance.int.test.ts` `PEDI-40 accepts only the paths` | yes - todos os pares de situação |
| C41 | `orders-advance.int.test.ts` `PEDI-41 saves nothing when the history cannot be written` | yes |
| C42 | `order-advance.int.test.ts` `PEDI-42 advances from the list` | yes |
| C43 | `orders-advance.int.test.ts` `PEDI-43 accepts the owner` | yes |
| C44 | `order-advance.int.test.ts` `PEDI-44 sends one change` | yes |
| C45 | `order-advance.int.test.ts` `PEDI-45 keeps the status` | yes |
| C46 | `order-advance.int.test.ts` `PEDI-36 PEDI-49 sends the version` | yes |
| C47 | `orders-advance.int.test.ts` `PEDI-50 tells who changed` | yes |
| C48 | `screens.md` `captures/estado-painel-situacao-ja-alterada.running.png` | yes - cabeçalho e detalhe aprovados (AD-059) |
| C49 | `order-advance.int.test.ts` `PEDI-52 updates the row` | yes |
| C50 | `orders-advance.int.test.ts` `PEDI-53 applies one of two` | yes |
| C51 | `orders-read.int.test.ts` `PEDI-85 names who made each change` | yes |
| C52 | `orders-advance.int.test.ts` `PEDI-86 answers 401` | yes |
| C53 | `orders-day.int.test.ts` `PEDI-87 keeps the orders` | yes |
| C54 | `orders.int.test.ts` `PEDI-88 shows no total` | yes |
| C55 | `orders.int.test.ts` `PEDI-89 breaks a long name` | yes |
| C56 | `day-orders.unit.test.ts` `PEDI-91 leaves the cancelled` | yes |
| C57 | `day-orders.unit.test.ts` `PEDI-94 orders each time` | yes |
| C58 | `orders.int.test.ts` `PEDI-17 PEDI-95 says that there is no order` | yes |
| C59 | `orders.int.test.ts` `PEDI-96 does not speak of vacancies` | yes |
| C60 | `order-detail.int.test.ts` `PEDI-97 shows the phone` | yes |
| C61 | `order-advance.int.test.ts` `PEDI-98 confirms the change for 8 seconds` | yes |
| C62 | `orders-advance.int.test.ts` `PEDI-104 advances the orders` e `orders-day.int.test.ts` `PEDI-104 lists the orders` | yes - avanço e lista |
| C63 | `payment-confirmed.int.test.ts` `PEDI-105 offers to approve` | yes |
| C64 | `orders-confirm.int.test.ts` `PEDI-106 writes the order` | yes |
| C65 | `orders-confirm.int.test.ts` `PEDI-107 keeps the places` | yes |
| C66 | `orders-simulated-payment.int.test.ts` `PEDI-108 answers 404` | yes |
| C67 | `orders-confirm.int.test.ts` `PEDI-109 refuses` e o de `orders-simulated-payment.int.test.ts` | yes |
| C68 | `orders-confirm.int.test.ts` `PEDI-110 keeps one record of 50` | yes |
| C69 | `orders-confirm.int.test.ts` `PEDI-111 applies only one` | yes |
| C70 | `payment-confirmed.int.test.ts` `PEDI-112 shows the number ... stops asking` | yes |
| C71 | `payment-confirmed.int.test.ts` `PEDI-113 empties the cart` | yes |
| C72 | `payment-confirmed.int.test.ts` `PEDI-114 keeps the cart` | yes |
| C73 | `payment-confirmed.int.test.ts` `PEDI-115 keeps the wait` | yes |

## Findings

| Finding | Evidence | Fix | Closed |
| --- | --- | --- | --- |
| Baixa: PEDI-104 pede a lista e o avanço com a loja despublicada, e só o avanço é provado | `apps/api/test/orders-advance.int.test.ts:309` é o único teste do critério; nenhum teste despublica a loja e lê `GET /store/orders/days/{date}` | teste que despublica a loja e lista os pedidos da data | e9b76ff - `orders-day.int.test.ts` `PEDI-104 lists the orders of a store that is no longer published` |
| Média: as telas "dia sem pedidos" e "situação já alterada" divergem das capturas, e a diferença não está em "Differences from the source" | `screens.md`; PEDI-17 (data, setas e "Atualizar" acima do vazio) e PEDI-51 (data, "Voltar aos pedidos" e detalhe abaixo da linha do tempo). Já conhecido, aguarda decisão de produto | aprovar as diferenças na spec ou mudar as telas | 1e2a7c3 - duas linhas em "Differences from the source" (AD-059); `screens.md` rodada 2 |
| Baixa: no resumo, produtos com a mesma quantidade saem em ordem alfabética, e a captura traz outra ordem | `apps/web/src/app/painel/pedidos/day-orders.ts:105`; captura "Tulipas, Zínias, Lavandas", tela "Lavandas, Tulipas, Zínias" | aprovar a ordem em "Differences from the source" | 9fea756 - empates na ordem da tela; `day-orders.unit.test.ts` `PEDI-07 keeps equal quantities in the order of the screen` |

## Exemplos próprios

Todos em testes temporários, removidos depois:

- Confirmação, expiração, repetição da compra e segunda confirmação ao mesmo tempo, 20 rodadas: um só resultado (`confirmed` ou `expired`), um pedido, um registro novo no histórico, vagas iguais à soma dos pedidos.
- Simulação com provedor `asaas`, `SIMULATED`, vazio e ausente: 404. Link alterado, cortado, com letra a mais ou em maiúsculas: 404. O link de um pedido não muda o outro.
- Lista, detalhe e avanço com sessão de outra loja, sem sessão e com vínculo encerrado no meio (`staff` e `owner`): 404, 401 e 403, sem mudança. Loja enviada na requisição não muda o resultado.
- Duas pessoas com destinos diferentes ao mesmo tempo; versão antiga, futura e muito grande; versão certa com caminho proibido; retirada indo para entrega: recusados sem mudança.
- 201 pedidos em blocos de 100, 100, 1 e 0, sem repetir nem faltar; página 0 e datas inválidas: 422.
- Nome, contato, endereço, mensagem e token ausentes do log da api em compra, confirmação, leitura, avanço, recusas e corpo inválido. Log do servidor web não examinado.
- A 320 px, com palavras sem espaço muito longas, nada escapa na lista, no detalhe, na recusa, no dia vazio e no erro.
- Toque duplo com resposta rápida na lista: um só envio.

## Defeitos introduzidos de propósito

Um por vez, sempre desfeitos; todos derrubaram algum teste: confirmar sem travar; confirmar depois do prazo; confirmar duas vezes; não somar a versão; não comparar a versão; aceitar caminho fora da RN-17; histórico sem autor; 404 da simulação removido; carrinho apagado de novo ao reabrir; "Todos" contando cancelados; soma incluindo `ready`; resposta atrasada de outra data (as duas proteções juntas); segundo toque sem trava; aviso de 12 segundos.

Tirar só a chave por data da lista não derruba teste, porque a busca já descarta a resposta antiga.

## Segunda rodada, em e9b76ff

- Com a lista exigindo loja publicada (defeito introduzido e desfeito), só o teste novo do PEDI-104 cai.
- Com os empates de volta à ordem alfabética, caem os dois testes do PEDI-07; com os empates na ordem recebida, cai o teste da ordem da tela.
- 1d29657 muda só testes. O teste antigo da agenda cai porque `{ name: 'Agenda' }` casa com o link "Agenda" do menu e com o "Ver agenda" do dia vazio, dois links corretos com destinos diferentes. O defeito era do teste. Com o nome exato, os 43 testes do arquivo passam.

## Observações, sem contar como achado

- A suíte inteira não rodou aqui; rodaram a unidade inteira (96 arquivos, 1098 testes), os da funcionalidade na api (19 arquivos, 221 testes) e os de tela (8 arquivos, 128 testes).
- Avanço recusado com 404 ou `INVALID_STATUS_CHANGE` mostra "Confira a internet e tente de novo". Nenhum critério cobre esses casos.
- Na rastreabilidade da spec, T1 a T6 ainda aparecem como `Pending`.
- Já conhecidos: caixas e status da spec, e `ENGINEERING_GUIDE.md` seções 8 e 10 desatualizadas.
