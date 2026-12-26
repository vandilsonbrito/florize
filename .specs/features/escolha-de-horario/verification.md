# Escolha de horário verification

**Verdict**: PASS
**Proofs**: `proofs.md` at 5021ac9
**Verifier**: independent (author != verifier), in a session of its own

Nenhum defeito de comportamento foi encontrado. F1 e F2, da primeira rodada, estão fechados. A segunda rodada olhou só o que mudou desde cf0eec7 e achou uma lacuna de teste, de gravidade baixa (F3, em HORA-77), fechada em 5021ac9 e conferida repetindo a quebra.

## Checks

| Check | Test | Holds |
| --- | --- | --- |
| C1 | `time-choice.int.test.ts` `HORA-01 opens the step from the cart, for the arrangements in it`; picture in screens.md | yes |
| C2 | `availability-dates.int.test.ts` `HORA-02 HORA-03 takes the reserved arrangements from the record, or shows the week` | yes |
| C3 | `storefront-availability-promise.int.test.ts` `HORA-03 HORA-04 reserves every time shown as possible and none of the others` | yes |
| C4 | `time-choice.int.test.ts` `HORA-04 offers a time with room for the whole cart, with its vacancies` | yes |
| C5 | `time-choice.int.test.ts` `HORA-05 (caso de it.each)` | yes |
| C6 | `time-choice.int.test.ts` `HORA-06 (caso de it.each)` | yes |
| C7 | `availability-dates.int.test.ts` `HORA-07 HORA-73 tells by the second when the notice of a time ended` | yes |
| C8 | `availability-dates.int.test.ts` `HORA-08 offers from today to the limit of days of the store, and no date after it` | yes |
| C9 | `availability-dates.int.test.ts` `HORA-09 HORA-62 leaves a blocked time out, and closes a date with blocked ones only` | yes |
| C10 | `time-choice.int.test.ts` `HORA-10 (caso de it.each)` | yes |
| C11 | `availability-dates.int.test.ts` `HORA-11 keeps a time that left the week in the date that has its record` | yes |
| C12 | `availability-dates.int.test.ts` `HORA-12 leaves a new time out of the date where it crosses a record of an old one` | yes |
| C13 | `time-choice.int.test.ts` `HORA-13 keeps the same times and vacancies in both ways to receive` | yes |
| C14 | `time-choice.int.test.ts` `HORA-14 shows 7 days from today of the store, on a device in another time zone` | yes |
| C15 | `time-choice.int.test.ts` `HORA-15 shows the 7 days that follow "Outra data" in the same grid` | yes |
| C16 | `time-choice.int.test.ts` `HORA-61 crosses out a time whose lead time is over` | yes |
| C17 | `time-choice.int.test.ts` `HORA-62 (caso de it.each)` | yes |
| C18 | `time-choice.int.test.ts` `HORA-63 (caso de it.each)` | yes |
| C19 | `availability-dates.int.test.ts` `HORA-64 uses the record in one time and the new number of the week in the other` | yes |
| C20 | `availability-dates.int.test.ts` `HORA-10 HORA-72 closes a closed date and a date with no time, and no other` | yes |
| C21 | `availability-dates.int.test.ts` `HORA-07 HORA-73 tells by the second when the notice of a time ended` | yes |
| C22 | `time-choice.int.test.ts` `HORA-74 counts every arrangement of the cart after "Ver horários"` | yes |
| C23 | `storefront-availability.int.test.ts` `HORA-75 AGEN-81 shows a closed date as closed and never says why` | yes |
| C24 | `time-choice.int.test.ts` `HORA-16 looks the CEP up at its eighth number, with nothing else to touch` | yes |
| C25 | `time-choice.int.test.ts` `HORA-17 adds the fee of the area to the total` | yes |
| C26 | `time-choice.int.test.ts` `HORA-18 (caso de it.each)` | yes |
| C27 | `time-choice.int.test.ts` `HORA-19 (caso de it.each)` | yes |
| C28 | `time-choice.int.test.ts` `HORA-20 asks for a served CEP %s` | yes |
| C29 | `time-choice.int.test.ts` `HORA-21 shows where to fetch the order, without fee and without CEP` | yes |
| C30 | `time-choice.int.test.ts` `HORA-22 offers only delivery with the pickup off` | yes |
| C31 | `time-choice.int.test.ts` `HORA-23 offers only pickup without an active area` | yes |
| C32 | `time-choice.int.test.ts` `HORA-24 gives the CEP back after the pickup` | yes |
| C33 | `time-choice.int.test.ts` `HORA-65 never suggests the pickup of a store without one` | yes |
| C34 | `time-choice.int.test.ts` `HORA-25 shows the neighborhood and the city before the fee` | yes |
| C35 | `time-choice.int.test.ts` `HORA-26 shows only the city before the fee without a neighborhood` | yes |
| C36 | `viacep.int.test.ts` `HORA-27 HORA-60 answers no address when ViaCEP %s` | yes |
| C37 | `time-choice.int.test.ts` `HORA-28 tells the step of the data that the address is %s` | yes |
| C38 | `storefront-address.int.test.ts` `HORA-29 keeps the area and its fee when ViaCEP answers another city` | yes |
| C39 | `storefront-address.int.test.ts` `HORA-30 asks ViaCEP from the api, with the CEP, and answers the address` | yes |
| C40 | `time-choice.int.test.ts` `HORA-31 shows the fee and the times without waiting for the address` | yes |
| C41 | `time-choice.int.test.ts` `HORA-32 shows the times of the day touched, with the first possible one chosen` | yes |
| C42 | `time-choice.int.test.ts` `HORA-33 marks the time touched and clears the one before` | yes |
| C43 | `time-choice.int.test.ts` `HORA-34 writes in the summary what is chosen` | yes |
| C44 | `time-choice.int.test.ts` `HORA-35 opens the step of the data with what was chosen` | yes |
| C45 | `time-choice.int.test.ts` `HORA-36 takes no vacancy when a time is used` | yes |
| C46 | `time-choice.int.test.ts` `HORA-37 does not go on without a chosen time` | yes |
| C47 | `time-choice.int.test.ts` `HORA-38 says that no date serves %i and keeps the cart` | yes |
| C48 | `time-choice.int.test.ts` `HORA-39 goes back to the cart with the same items` | yes |
| C49 | `time-choice.int.test.ts` `HORA-40 gives the choice back after the step of the data, and asks again` | yes |
| C50 | `time-choice.int.test.ts` `HORA-66 opens with the first possible day and time chosen` | yes |
| C51 | `time-choice.int.test.ts` `HORA-67 shows the times for 1 arrangement with the cart empty` | yes |
| C52 | `time-choice.int.test.ts` `HORA-68 offers the arrangements, and not to go on, with the cart empty` | yes |
| C53 | `time-choice.int.test.ts` `HORA-76 says that the step of the data is not there yet, and keeps everything` | yes |
| C54 | `time-choice.int.test.ts` `HORA-41 shows the failure of the capture at %i px`; picture in screens.md | yes |
| C55 | `time-choice.int.test.ts` `HORA-42 comes back with the times and the CEP already given` | yes |
| C56 | `time-choice.int.test.ts` `HORA-43 talks to the store on WhatsApp, without an order number` | yes |
| C57 | `time-choice.int.test.ts` `HORA-44 shows blocks while it asks, with nothing to choose` | yes |
| C58 | `storefront.int.test.ts` `HORA-45 shows the closest possible time, of today` | yes |
| C59 | `storefront.int.test.ts` `HORA-46 writes the short date when it is not today` | yes |
| C60 | `storefront-availability.int.test.ts` `HORA-47 passes over a time that ended its notice, is blocked or is closed` | yes |
| C61 | `storefront.int.test.ts` `HORA-48 shows the page without the line when the query %s` | yes |
| C62 | `storefront.int.test.ts` `HORA-69 asks for 1 arrangement, whatever is in the cart` | yes |
| C63 | `storefront.int.test.ts` `HORA-70 has no line without a possible time up to the limit` | yes |
| C64 | `availability-dates.int.test.ts` `HORA-49 takes today from the time zone of the store` | yes |
| C65 | `time-choice.int.test.ts` `HORA-50 speaks of one arrangement in the singular` | yes |
| C66 | `storefront-availability.int.test.ts` `HORA-51 refuses the quantity "%s" and gives no time` | yes |
| C67 | `storefront-address.int.test.ts` `HORA-52 refuses "%s" without calling ViaCEP` | yes |
| C68 | `storefront-availability.int.test.ts` `HORA-15 HORA-53 moves between the groups up to the limit of days of the store` | yes |
| C69 | `storefront-availability.int.test.ts` `HORA-54 answers the same 404 for a store that is not published or does not exist` | yes |
| C70 | `time-choice.int.test.ts` `HORA-71 shows no page for a store unpublished before %s is asked` | yes |
| C71 | `availability-dates.int.test.ts` `HORA-55 reads only the store asked for, even where row-level security does not apply` | yes |
| C72 | `time-choice.int.test.ts` `HORA-57 shows only the result of the last CEP` | yes |
| C73 | `storefront-availability-promise.int.test.ts` `HORA-58 refuses with 409 the place that was taken after it was shown` | yes |
| C74 | `time-choice.int.test.ts` `HORA-59 has no horizontal scroll at %i px` | yes |
| C75 | `viacep.int.test.ts` `HORA-27 HORA-60 answers no address when ViaCEP %s` | yes |
| C76 | `time-choice.int.test.ts` `HORA-77 says that the week shown is full with %i in the cart` e `HORA-77 offers no time to use in a full week, and the buttons leave it`; a condição "outra data tem" fica em `HORA-38 says that no date serves %i and keeps the cart` | yes |

## Findings

| Finding | Evidence | Fix | Closed |
| --- | --- | --- | --- |
| F1 (baixa, HORA-57 e HORA-34): nenhum teste falha se a taxa do CEP anterior continuar na tela enquanto a do CEP novo não chega | Em `apps/web/src/lib/use-answer.ts:34`, trocar `answer?.ask === ask` por `answer !== undefined` deixa os 72 testes de `time-choice.int.test.ts` verdes. Passos: informar um CEP atendido, esperar a taxa, informar outro com a resposta presa. Esperado: nem taxa antiga nem "Usar este horário". Obtido com o código atual: correto; com o código quebrado: ninguém avisa | Com a consulta do segundo CEP presa, afirmar que a taxa antiga saiu e que "Usar este horário" não é oferecido | 21f6b90: `HORA-57 HORA-34 drops the fee of the CEP before while the next one is asked` |
| F2 (baixa, HORA-44): o teste não confere os blocos no formato dos dias e horários | Trocar `DAYS.map` e `SLOTS.map` por listas vazias em `apps/web/src/app/loja/[slug]/horario/schedule-skeleton.tsx:12` deixa os 72 testes verdes (`time-choice.int.test.ts`, HORA-44). Esperado: o teste falhar. Obtido: passa | Afirmar a quantidade de blocos de dia e de horário durante a consulta | 21f6b90: `HORA-44 shows blocks while it asks, with nothing to choose` |
| F3 (baixa, HORA-77 e HORA-38): nenhum teste falha se a frase da semana aparecer quando nenhuma data serve | Em `apps/web/src/app/loja/[slug]/horario/day-and-time.tsx:76`, trocar `!selection && availability.firstAvailable &&` por `!selection &&` deixa os 77 testes de `time-choice.int.test.ts` verdes. Passos: deixar todas as datas sem vaga para o carrinho e abrir a etapa. Esperado: só "Não há horários para 2 arranjos nas datas que a loja atende." Obtido com o código atual: correto; com o código quebrado: aparece também "... nesta semana. Veja outra semana.", que manda procurar o que não existe, e ninguém avisa | No teste `HORA-38`, afirmar que o texto não contém "nesta semana" (testado de forma descartável: com a quebra, os 2 casos falham) | 5021ac9: `HORA-38 says that no date serves %i and keeps the cart` |

## O que foi quebrado de propósito

Um ponto por vez, com o arquivo restaurado depois.

| Quebra | Testes que falharam |
| --- | --- |
| Antecedência no limite exato (`>=` para `>`) | 2: HORA-07 e a prova de reserva |
| Antecedência zerada | 3: HORA-07, HORA-47 e a prova de reserva |
| Data fechada ignorada | 4: HORA-10, HORA-47, HORA-75 e a prova de reserva |
| Filtro de loja retirado da consulta | 1: HORA-55 sem row-level security (com ela, o banco ainda isola) |
| Taxa fora do total | 3: HORA-17, HORA-34, HORA-40 |
| Resposta antiga sem cancelamento | 1: HORA-57 |
| Resposta antiga sem cancelamento e sem a conferência da pergunta | 1: HORA-57 |
| CEP sem o desvio do proxy | 4: AREA-57 |
| Só a guarda `signal.aborted` do sucesso retirada | nenhum, e é esperado: o cancelamento já impede a resposta |
| Só a conferência da pergunta retirada | na primeira rodada, nenhum (F1); em 5b5ae81, 1: HORA-57 HORA-34 |
| Blocos de carregamento vazios | na primeira rodada, nenhum (F2); em 5b5ae81, 1: HORA-44 |
| Frase da semana sem olhar se há dia marcado | 4: os quatro casos de HORA-77 |
| Frase da semana nunca mostrada | 3: HORA-77 com 0, 1 e 2 no carrinho |
| Frase da semana com a quantidade do carrinho, e não a consultada | 1: HORA-77 com 0 no carrinho |
| Frase da semana sem olhar se outra data tem horário | em 5b5ae81, nenhum (F3); em 5021ac9, 2: os dois casos de HORA-38 |

## Exemplos próprios

Roteiros descartáveis, em uma pasta local, fora do Git.

- Mostrado como possível contra a reserva: semana trocada depois de registros, horário novo cruzando antigo, bloqueio, data fechada, antecedências de 2, 4 e 24 h, 1, 3 e 20 arranjos, às 22h30 da loja (já outro dia em UTC). 450 combinações possíveis, nenhuma divergência.
- Virada da meia-noite e 1 ms depois do limite da antecedência; limite de 1, 6, 7 e 365 dias; datas 1900-01-01 e 9999-12-31.
- Quantidades, datas e CEPs estranhos: todos 422, sem chamada ao ViaCEP.
- Duas lojas: área, horários e motivo da data fechada de uma não aparecem na outra; despublicada, as quatro rotas respondem 404.
- ViaCEP parado com 30 consultas abertas: taxa e horários em 59 ms, nenhuma transação aberta, respostas em 3 s. Corpo que não termina, redirecionamento, conexão derrubada e respostas inválidas: nenhum CEP no log da api.
- Web com a api fora do ar: nenhum CEP na saída do servidor web.
- Semana sem horário (HORA-77): escolha salva em semana que lotou, com a tela reaberta, na primeira e na segunda semana; semana só com dias fechados; semana só com prazo encerrado; última semana antes do limite, com "Próxima semana" desligado; nenhuma data; 320 px com 0 e 5 arranjos, sem rolagem lateral e sem achado de acessibilidade. A frase combinou com os botões: na primeira semana há só "Outra data", que leva à semana seguinte.
- Telas: CEPs e semanas fora de ordem, escolha salva vencida, sem vaga ou fora do limite, loja só com retirada ou só com entrega, despublicada com a tela aberta, carrinho com 0, 1 e 20, e 320 px.

## Observações (não são achados)

- **Semana sem vaga e escolha guardada.** Numa semana sem horário a escolha é guardada sem data: recarregar a página de novo volta à primeira semana com horário. Nenhum critério é quebrado, e já era assim antes de HORA-77.
- **`sessionStorage` alterado à mão.** `apps/web/src/lib/time-choice.ts` aceita qualquer texto em `date`. A api responde 422 a `date=abc` (conferido na primeira rodada), e a tela pede essa data: a falha ao carregar volta a cada "Tentar de novo" até fechar a aba. Só acontece com alteração manual.
- **Já conhecidos:** caixas `full` abertas, status "Pending" na spec, rotas públicas sem limite de leituras e tempo de resposta sob carga.
- **Aceitos pelo usuário (AD-052):** título da falha com 28 px, rótulo do CEP com 15 px e "Outra data" em uma linha.

## Provas e o que não rodou

- `proofs.md`: 79 linhas verdes em 5021ac9; build, typecheck, eslint e prettier; 296 testes em 15 arquivos.
- O `run integration` não inclui os testes de unidade. Todo critério tem prova de integração ou de tela; os testes de unidade, que repetem parte deles, rodaram à parte na primeira rodada (cf0eec7): 192 passaram em 13 arquivos. Não foram repetidos.
- Não rodaram: a suíte inteira (roda no GitHub), o ViaCEP real, a imagem Docker e a medida de 300 ms da RNF-01.
