# Agenda e capacidade verification

**Verdict**: PASS
**Round**: 2
**Proofs**: `proofs.md` at b68f9a4
**Verifier**: independent session (author != verifier)

Commit verificado: `b68f9a4b28a7d4ec4770ac3a1f795e159e357ddf` (topo de `feat/schedule-web`), sobre a base `b34b15e`. A rodada 1 foi em `31d3bab`.

Os quatro achados da rodada 1 estão fechados. Não apareceu achado novo. O `validate_verification.py` ainda sai com 1 só pela C83 (AGEN-81), já conhecida e sem teste possível hoje.

## Como as provas rodaram

`check_proofs.py` com o escopo reduzido, porque a suíte inteira roda no CI do PR. O `tasks.md` foi reduzido só durante a execução e voltou ao original.

- Rodada 1 (`31d3bab`): agenda inteira, 288 testes, build, typecheck e lint (ESLint e Prettier, sem uma pasta local, fora do Git).
- Rodada 2 (`b68f9a4`): C1, C13, C48, C82, C98, C100 e Build, 9 linhas passaram (183 testes). Unidade `week-rows`, `window-draft` e `store-date`: 30 passaram.
- A `proofs.md` junta as duas: 108 passam, 1 falha (C83).

## Checks

| Check | Test | Holds |
| --- | --- | --- |
| C1 | foto `painel-05-agenda` (screens.md) | yes |
| C2 | `schedule-cards.int.test.ts` `AGEN-02 keeps what was typed in both forms when the tab changes` | yes |
| C3 | `schedule.int.test.ts` `AGEN-03 shows one row for each time, with "Fechado" where the time does not exist` | yes |
| C4 | `schedule.int.test.ts` `AGEN-04 shows no number of reservations` | yes |
| C5 | `schedule-week.int.test.ts` `AGEN-05 saves a time in each weekday chosen and returns the week`; `schedule.int.test.ts` `AGEN-05 adds the new time to the grid on each chosen day` | yes |
| C6 | `schedule-week.int.test.ts` `AGEN-06 changes the places of a time, which stays the same record`; `schedule.int.test.ts` `AGEN-06 saves the new number of vacancies of a day` | yes |
| C7 | `schedule-week.int.test.ts` `AGEN-07 takes a removed time out of the week, and keeps the others`; `schedule.int.test.ts` `AGEN-07 takes a time out of one day of the week` | yes |
| C8 | `schedule-day.int.test.ts` `AGEN-08 shows the times of the week, with their places free, in a date without records`; `schedule-day.int.test.ts` `AGEN-08 shows the vacancies of the week and no reservation in a new date` | yes |
| C9 | `schedule-tables.int.test.ts` `AGEN-09 refuses two times of one weekday that overlap`; `schedule.int.test.ts` `AGEN-09 says which day and which times cross, and keeps what is on the screen` | yes |
| C10 | `schedule-week.int.test.ts` `%s accepts these times (caso AGEN-10)` | yes |
| C11 | `schedule-week.int.test.ts` `%s accepts these times (caso AGEN-11)` | yes |
| C12 | `schedule-tables.int.test.ts` `AGEN-12 refuses an end at the start, before it or at midnight`; `schedule.int.test.ts` `%s shows the error on the end: %s to %s (caso AGEN-12)` | yes |
| C13 | `schedule-week.int.test.ts` `%s refuses %o and says which field (caso AGEN-13)`; `schedule.int.test.ts` `AGEN-13 marks the field of the vacancies that are refused: "%s"` (com `1e1` e `0x0A`) | yes |
| C14 | `schedule.int.test.ts` `AGEN-14 says that the week is empty` | yes |
| C15 | `schedule-week.int.test.ts` `AGEN-15 keeps the whole week of before when saving fails halfway`; `schedule-day.int.test.ts` `AGEN-15 keeps what was typed when the vacancies are not saved` | yes |
| C16 | `schedule.int.test.ts` `AGEN-67 asks for start, end, days and vacancies of a new time` | yes |
| C17 | `schedule.int.test.ts` `AGEN-68 leaves the grid as it was when giving up: %s` | yes |
| C18 | `schedule-week.int.test.ts` `AGEN-69 saves an edited time as the new one, and turns off the old one`; `schedule.int.test.ts` `AGEN-69 edits a time starting from its values` | yes |
| C19 | `schedule.int.test.ts` `AGEN-70 refuses a time without any day, on the field of the days` | yes |
| C20 | `schedule.int.test.ts` `AGEN-71 says what happens after the lead time` | yes |
| C21 | `schedule-week.int.test.ts` `%s refuses %o and says which field (caso AGEN-89)`; `schedule.int.test.ts` `%s shows the error on the end: %s to %s (caso AGEN-89)` | yes |
| C22 | `schedule.int.test.ts` `AGEN-91 accepts any hour and minute`; `schedule-week.int.test.ts` `%s accepts these times (caso AGEN-91)` | yes |
| C23 | `schedule-week.int.test.ts` `AGEN-92 ends with one of the two weeks, whole, when two are saved at once` | yes |
| C24 | `schedule-week.int.test.ts` `AGEN-93 saves neither the week nor the notice of a refused request` | yes |
| C25 | `schedule-day.int.test.ts` `AGEN-02 AGEN-94 keeps what was typed here when the week is saved` | yes |
| C26 | `schedule-tables.int.test.ts` `AGEN-95 keeps one time for each weekday, start and end` | yes |
| C27 | `schedule-block.int.test.ts` `AGEN-35 AGEN-16 blocks only that time in that date, and keeps a record of it` | yes |
| C28 | `schedule-tables.int.test.ts` `AGEN-17 does not let the application run: %s` | yes |
| C29 | `schedule-unchanged.int.test.ts` `AGEN-18 AGEN-19 AGEN-22 keeps the old time where it has a record and uses the new ones elsewhere`; `schedule-journey.int.test.ts` `AGEN-01 AGEN-18 AGEN-19 AGEN-22 AGEN-32 AGEN-43 AGEN-45 AGEN-75 sets the week, changes it around a reservation, blocks and closes` | yes |
| C30 | `schedule-unchanged.int.test.ts` `AGEN-18 AGEN-19 AGEN-22 keeps the old time where it has a record and uses the new ones elsewhere`; `schedule-journey.int.test.ts` `AGEN-01 AGEN-18 AGEN-19 AGEN-22 AGEN-32 AGEN-43 AGEN-45 AGEN-75 sets the week, changes it around a reservation, blocks and closes` | yes |
| C31 | `schedule-block.int.test.ts` `AGEN-65 AGEN-20 answers 404 to a time that the date does not offer` | yes |
| C32 | `schedule-week.int.test.ts` `AGEN-21 swaps one time for two inside it in a single save` | yes |
| C33 | `schedule-unchanged.int.test.ts` `AGEN-18 AGEN-19 AGEN-22 keeps the old time where it has a record and uses the new ones elsewhere`; `schedule.int.test.ts` `AGEN-22 AGEN-74 says how many dates did not change, and lists each one` | yes |
| C34 | `schedule-unchanged.int.test.ts` `AGEN-23 keeps no date on the first save, nor when the same week is saved again`; `schedule.int.test.ts` `AGEN-23 confirms without the notice of dates when none stayed behind` | yes |
| C35 | `schedule.int.test.ts` `AGEN-24 keeps the notice until it is dismissed` | yes |
| C36 | `schedule-unchanged.int.test.ts` `AGEN-25 keeps the places and the reservations of a date when the week has fewer` | yes |
| C37 | `schedule-unchanged.int.test.ts` `AGEN-72 AGEN-73 does not list a date that only has a record of another time` | yes |
| C38 | `schedule-unchanged.int.test.ts` `AGEN-72 AGEN-73 does not list a date that only has a record of another time` | yes |
| C39 | `schedule-unchanged.int.test.ts` `AGEN-74 AGEN-22 lists each date once, from today on and in order`; `schedule.int.test.ts` `AGEN-22 AGEN-74 says how many dates did not change, and lists each one` | yes |
| C40 | `schedule-day.int.test.ts` `AGEN-75 opens the date of the notice, without leaving the page` | yes |
| C41 | `schedule-access.int.test.ts` `AGEN-86 keeps the record of a reservation that came before the removal of the time` | yes |
| C42 | `schedule-unchanged.int.test.ts` `AGEN-103 offers the new time beside the old record only when they do not cross` | yes |
| C43 | `schedule-day.int.test.ts` `AGEN-26 opens on today of the store when the address has no date` | yes |
| C44 | `schedule-day.int.test.ts` `AGEN-27 shows the records of the date, with what is reserved and blocked, in order`; `schedule-day.int.test.ts` `AGEN-27 shows the times of the chosen date in order of start` | yes |
| C45 | `schedule-day.int.test.ts` `AGEN-28 shows no time in a weekday without times`; `schedule-day.int.test.ts` `AGEN-28 says that the date has no time` | yes |
| C46 | `schedule-day.int.test.ts` `AGEN-29 changes the places of one date only, and keeps the week`; `schedule-day.int.test.ts` `AGEN-29 saves the vacancies of one time on that date only` | yes |
| C47 | `schedule-day.int.test.ts` `AGEN-30 AGEN-33 accepts 7 places for 7 reserved, and refuses 6` | yes |
| C48 | foto `estado-painel-capacidade-menor` (screens.md) | yes |
| C49 | `schedule-day.int.test.ts` `AGEN-32 blocks the time from the alert, with the vacancies that it had` | yes |
| C50 | `schedule-day.int.test.ts` `AGEN-30 AGEN-33 accepts 7 places for 7 reserved, and refuses 6` | yes |
| C51 | `schedule-day.int.test.ts` `AGEN-34 never leaves more reserved than places, in 20 disputes` | yes |
| C52 | `schedule-day.int.test.ts` `AGEN-76 refuses %s places`; `schedule-day.int.test.ts` `AGEN-76 refuses "%s" vacancies on the field, without asking the api` | yes |
| C53 | `schedule-day.int.test.ts` `AGEN-77 AGEN-60 tells that a date ended by the calendar of the store`; `schedule-day.int.test.ts` `AGEN-77 shows a past date without any control to change it` | yes |
| C54 | `schedule-block.int.test.ts` `AGEN-78 refuses to block or release a date before today` | yes |
| C55 | `schedule-day.int.test.ts` `AGEN-83 opens "Por data" on the date of the address` | yes |
| C56 | `schedule-day.int.test.ts` `AGEN-84 opens "Por data" on today when the date of the address is "%s"` | yes |
| C57 | `schedule-reserve.int.test.ts` `AGEN-87 takes all the places asked for, or none` | yes |
| C58 | `schedule-reserve.int.test.ts` `AGEN-97 accepts exactly 10 of 50 reservations made at once` | yes |
| C59 | `schedule-reserve.int.test.ts` `AGEN-88 refuses more places than the time has, with no record of the date yet` | yes |
| C60 | `schedule-reserve.int.test.ts` `AGEN-98 refuses a date of another weekday` | yes |
| C61 | `schedule-reserve.int.test.ts` `AGEN-99 refuses a date before today and a time that already started` | yes |
| C62 | `schedule-reserve.int.test.ts` `AGEN-100 refuses the time of another store like one that does not exist` | yes |
| C63 | `schedule-reserve.int.test.ts` `AGEN-101 takes again only the places that were given back` | yes |
| C64 | `schedule-reserve.int.test.ts` `AGEN-102 refuses to give back more than what is reserved` | yes |
| C65 | `schedule-reserve.int.test.ts` `AGEN-90 keeps the record, apart from the week, after every place is given back` | yes |
| C66 | `schedule-block.int.test.ts` `AGEN-35 AGEN-16 blocks only that time in that date, and keeps a record of it`; `schedule-cards.int.test.ts` `AGEN-35 AGEN-104 warns before the time stops to follow the week, and blocks it` | yes |
| C67 | `schedule-block.int.test.ts` `AGEN-36 AGEN-37 refuses a new reservation and keeps what is reserved` | yes |
| C68 | `schedule-block.int.test.ts` `AGEN-36 AGEN-37 refuses a new reservation and keeps what is reserved` | yes |
| C69 | `schedule-block.int.test.ts` `AGEN-38 lists the blocks from today on, by date and start, with what is reserved`; `schedule-cards.int.test.ts` `AGEN-38 lists the blocked times with how many are reserved` | yes |
| C70 | `schedule-block.int.test.ts` `AGEN-39 AGEN-105 accepts reservations again up to the places of the record`; `schedule-cards.int.test.ts` `AGEN-39 AGEN-105 frees a time, which keeps the vacancies that it had` | yes |
| C71 | `schedule-block.int.test.ts` `AGEN-40 refuses the reservation that comes after the block, in 20 disputes` | yes |
| C72 | `schedule-cards.int.test.ts` `AGEN-35 AGEN-104 warns before the time stops to follow the week, and blocks it` | yes |
| C73 | `schedule-block.int.test.ts` `AGEN-39 AGEN-105 accepts reservations again up to the places of the record`; `schedule-cards.int.test.ts` `AGEN-39 AGEN-105 frees a time, which keeps the vacancies that it had` | yes |
| C74 | `schedule-closure.int.test.ts` `AGEN-41 AGEN-44 lists the closed dates from today on, in order, with the reason`; `schedule-cards.int.test.ts` `AGEN-41 AGEN-79 closes a date without reservation and without reason` | yes |
| C75 | `schedule-closure.int.test.ts` `AGEN-42 AGEN-43 refuses new reservations and keeps what is reserved` | yes |
| C76 | `schedule-closure.int.test.ts` `AGEN-42 AGEN-43 refuses new reservations and keeps what is reserved`; `schedule-day.int.test.ts` `AGEN-43 says that the date is closed and how many stay reserved` | yes |
| C77 | `schedule-closure.int.test.ts` `AGEN-41 AGEN-44 lists the closed dates from today on, in order, with the reason`; `schedule-cards.int.test.ts` `AGEN-44 AGEN-79 lists the closed dates from today on, in order, with the reason` | yes |
| C78 | `schedule-closure.int.test.ts` `AGEN-45 AGEN-64 reopens the date, except for the blocked times`; `schedule-cards.int.test.ts` `AGEN-45 reopens a date, which leaves the list` | yes |
| C79 | `store-date.unit.test.ts` `AGEN-46 tells a date before today of the store from today and later`; `schedule-cards.int.test.ts` `AGEN-46 refuses "%s" on the field of the date` | yes |
| C80 | `schedule-closure.int.test.ts` `AGEN-47 AGEN-64 keeps one entry, with the first reason, when closed twice`; `schedule-cards.int.test.ts` `AGEN-47 keeps one entry after a double click` | yes |
| C81 | `schedule-closure.int.test.ts` `AGEN-79 closes a date without a reason`; `schedule-cards.int.test.ts` `AGEN-44 AGEN-79 lists the closed dates from today on, in order, with the reason` | yes |
| C82 | `schedule-closure.int.test.ts` `AGEN-80 accepts a reason of 100 characters, and refuses 101`; `schedule-cards.int.test.ts` `AGEN-80 refuses a reason of more than 100 characters on its field` | yes |
| C83 | nenhum teste | no - já conhecido: nenhuma rota pública lê fechamentos; não conta como achado novo |
| C84 | `schedule-closure.int.test.ts` `AGEN-85 waits for a reservation in progress, and counts it` | yes |
| C85 | `schedule-closure.int.test.ts` `AGEN-106 refuses %s as what was seen reserved`; `schedule-cards.int.test.ts` `AGEN-106 says how many are reserved, and closes only after the confirmation` | yes |
| C86 | `schedule.int.test.ts` `AGEN-48 offers the three lead times` | yes |
| C87 | `schedule-week.int.test.ts` `AGEN-49 starts with no time and with 2 hours of notice`; `schedule.int.test.ts` `AGEN-49 shows the lead time of the store: %i hours` | yes |
| C88 | `schedule-reserve.int.test.ts` `AGEN-50 uses the notice that the owner saved last`; `schedule.int.test.ts` `AGEN-50 saves the lead time that was chosen` | yes |
| C89 | `schedule-access.int.test.ts` `AGEN-51 keeps what is reserved inside a notice that grew` | yes |
| C90 | `schedule-tables.int.test.ts` `AGEN-52 lets the application change the lead time to 2, 4 or 24 hours only` | yes |
| C91 | `schedule-reserve.int.test.ts` `AGEN-96 accepts exactly the notice before the start, and nothing less` | yes |
| C92 | `schedule-day.int.test.ts` `AGEN-53 AGEN-55 lets staff read a date and refuses every change the same way`; `schedule-staff.int.test.ts` `AGEN-53 shows the week and the lead time` | yes |
| C93 | `schedule-staff.int.test.ts` `AGEN-54 has no control to change the week` | yes |
| C94 | `schedule-block.int.test.ts` `AGEN-55 lets staff read the blocks and refuses every change the same way` | yes |
| C95 | `schedule-week.int.test.ts` `AGEN-56 answers 401 without a session` | yes |
| C96 | `schedule-block.int.test.ts` `AGEN-57 keeps the blocks of another store apart` | yes |
| C97 | `schedule-day.int.test.ts` `AGEN-82 answers 401 without a session and 403 to a revoked membership` | yes |
| C98 | `schedule-block.int.test.ts` e `schedule-closure.int.test.ts` `AGEN-58 keeps in the list a date that is still today where the store is`; `schedule-day.int.test.ts` `AGEN-58 AGEN-77 AGEN-60 tells that a date ended by the calendar of the store` | yes |
| C99 | `schedule-week.int.test.ts` `AGEN-59 keeps the same local hours when the time zone of the store changes` | yes |
| C100 | `schedule-day.int.test.ts` (web) `AGEN-60 shows the date and the times of the store on a device in %s` (Kiritimati e São Paulo) | yes |
| C101 | `schedule-day.int.test.ts` `AGEN-61 shows the loading component while the date is on its way` | yes |
| C102 | `schedule-day.int.test.ts` `AGEN-62 says that the date did not load, and tries again` | yes |
| C103 | `schedule-day.int.test.ts` `AGEN-63 keeps the page from scrolling to the side with a number to save` | yes |
| C104 | `schedule-block.int.test.ts` `AGEN-64 answers success to a repeated block or release, and changes nothing` | yes |
| C105 | `schedule-block.int.test.ts` `AGEN-65 AGEN-20 answers 404 to a time that the date does not offer`; `schedule-day.int.test.ts` `AGEN-65 says that the time does not exist any more, and reads the date again` | yes |
| C106 | `schedule-access.int.test.ts` `AGEN-66 records every change that was saved, without the reason of a closed date` | yes |

## Findings

| Finding | Evidence | Fix | Closed |
| --- | --- | --- | --- |
| 1. (média) AGEN-58: nada prova que "Datas fechadas" e "Horários bloqueados" usam o dia da loja | Troquei `getToday(timezone, new Date())` pelo dia em UTC em `apps/api/src/scheduling/application/list-blocks.ts:22` e `closures.ts:58`: os 151 testes `schedule-*` da API passaram. O código atual está certo (conferido às 23:59 e 00:00 de São Paulo e em `America/Noronha`). | Teste `AGEN-58` de integração que fecha e bloqueia o dia 6, põe o relógio em `2027-05-07T02:00:00Z` e espera o dia 6 nas duas listas | b68f9a4 |
| 2. (baixa) AGEN-60: o teste da tela não pega o erro de fuso que afeta o Brasil | Removi `timeZone: 'UTC'` de `apps/web/src/app/painel/agenda/format-date.ts:6`: os 119 testes web da agenda passaram com `TZ=UTC`. Em um aparelho em fuso negativo, a data apareceria um dia antes. `schedule-day.int.test.ts` usa só `Pacific/Kiritimati` | Repetir o teste com `timezoneId: 'America/Sao_Paulo'` e o servidor em outro fuso | b68f9a4 |
| 3. (baixa) AGEN-13: a grade da semana aceita texto que não é um número inteiro escrito | Passos: Agenda, digitar `1e1` (ou `0x0A`) nas vagas de sábado 8h às 10h, "Salvar agenda". Esperado: erro no campo. Obtido: "Agenda salva." e 10 vagas. `apps/web/src/app/painel/agenda/week-rows.ts:61` usa `Number()`; a aba "Por data" usa `/^[1-9]\d?$/` (`use-day-changes.ts:80`) | Validar a grade com a mesma expressão da aba "Por data", com um caso no teste AGEN-13 | 3fea8f6 |
| 4. (baixa) AGEN-80: a tela recusa motivo com menos de 100 caracteres quando há emojis, e a API aceita | `apps/web/src/app/painel/agenda/use-closures.ts:152` usa `.length` (conta um emoji como 2). Com 60 emojis a tela diz "Use até 100 caracteres."; a API respondeu 204 ao mesmo texto. Na tela, o resultado vem da leitura do código, não de uma execução | Contar com `[...texto].length` | c68c7bc |

## Conferência das correções (rodada 2)

Quebras em `b68f9a4`, com o código restaurado por `git checkout` depois.

| Quebra | Resultado |
| --- | --- |
| Listas com o dia em UTC | 2 falharam (AGEN-58 nos bloqueios e nos fechamentos), 151 passaram |
| Data da tela sem `timeZone: 'UTC'`, testes em UTC | falhou AGEN-60 em `America/Sao_Paulo` |
| Grade de volta a `Number()` | falhou AGEN-13 com `1e1` e com `0x0A` |
| Motivo de volta a `.length` | falhou AGEN-80 com emojis |

Pela tela, com a API falsa:

- `1e1`, `0x0A`, `07`, ` 7 `, `5.0` e `+5`: recusados na grade, na aba "Por data" (sem chamar a API) e no "Novo horário". `1` e `99`: aceitos nos três.
- A regra única (`isCapacity`) não mudou a aba "Por data" nem o "Novo horário", que já usavam a mesma expressão. Só a grade ficou mais estrita: antes salvava `07` e ` 7 ` como 7, agora recusa como as outras duas.
- Motivo: 100 emojis e 100 letras aceitos, 101 recusados; espaços nas pontas não contam. Emoji composto conta cada parte, na tela como na API.
- API real: vaga `null`, que é o que a grade envia para texto recusado, responde 422 no campo certo.

Tamanho da foto do alerta: **não é diferença aprovada na spec**. A diferença aprovada (AD-005) cobre onde o alerta aparece, não o tamanho da foto. Era a foto versionada tirada fora do tamanho do desenho (1500x1050 contra 1440x957), sem defeito no produto. Refiz a foto em janela de 960x638 com escala 1,5.

## Quebras de propósito (rodada 1, `31d3bab`)

As três primeiras repetem itens de `validation.md`, escolhidas nesta verificação. O código voltou com `git checkout` depois de cada uma.

| Quebra | Resultado |
| --- | --- |
| Reserva sem a trava compartilhada (`shareSchedule`) | 4 falharam (AGEN-86 nas duas ordens, AGEN-40, AGEN-85) |
| Reserva sem conferir vagas livres | 7 falharam (AGEN-87, 88, 97, 101, 39, 29, 72) |
| Data fechada sem o filtro de loja (`c.tenant_id = s.tenant_id`) | 1 falhou (AGEN-100 sem RLS) |
| Listas com o dia em UTC | **nenhum falhou** (achado 1) |
| Data na tela sem `timeZone: 'UTC'`, testes em UTC | **nenhum falhou** (achado 2) |

## Exemplos próprios (roteiros descartáveis, não versionados)

- 50 reservas de 3 vagas para 10, em 3 datas: sempre 9 ocupadas e um registro. Quantidades misturadas de 1 a 4: nunca acima de 10.
- 50 reservas com remover, reduzir, trocar, bloquear, fechar ou ajustar no meio, 8 rodadas de cada: reservado sempre igual ao aceito e nunca acima das vagas; depois de bloquear ou fechar, nada entra. A mistura de fato aconteceu em bloquear e ajustar; em fechar e nas mudanças da semana as 10 vagas entraram em todas as rodadas (a ordem contrária é coberta por AGEN-85 e AGEN-86).
- 10 bloqueios e 10 fechamentos iguais ao mesmo tempo: um registro e um fechamento.
- Loja B com a mesma semana: salvar, fechar, reabrir, ajustar e bloquear não mudaram nenhuma linha da loja A; o aviso e a lista de B só mostram dados de B; ID de A em outra data dá 404.
- 23:59:59 e 00:00 de São Paulo: "hoje", data passada e as duas listas viram juntos; antecedência de 24 h e limite de 30 dias exatos.
- Entradas estranhas (NUL no motivo, 29/02/2027, 100 vagas, texto em vagas, ID inválido, horários repetidos, corpo vazio, página enorme): todas 404 ou 422, nenhum 500.
- Formulários "Fechar uma data" e "Novo horário" com dois ou mais erros, por clique, toque, Enter no campo, Enter no botão, Tab, soltar fora do botão e fora da janela: nada foi enviado com erro escondido; ao soltar fora, não há envio.
- `after-press.ts`: o menu nativo do `select` e um `mouseup` perdido (troca de janela) não dá para reproduzir no navegador sem tela. Pela leitura, a tarefa adiada roda no próximo clique ou tecla.
- Fusos `Asia/Tokyo` e `Pacific/Honolulu` no navegador: mesmas datas da loja.
- 320, 390 e 1280 px, seis estados (semana, formulário com erros, data, recusa, formulários abertos, confirmação): a página não rola para o lado.

## Fora desta verificação

- Suíte inteira (unit, demais integrações, `web-speed`, `stack`): fica para o CI. A jornada com tudo real roda dentro dos 288.
- Testes de unidade da feature: não rodados aqui.
- AGEN-37, 43 e 51 continuam provadas com `reserve`, sem pedidos.
- Navegadores: só Chromium.

Na rodada 2 não repeti as disputas, o isolamento e as larguras: o diff não toca reserva, rotas nem estilo. O `ci.yml` só aumenta o tempo limite do job de integração.

Já conhecidos, não contados: AGEN-81 sem teste; fechar data já fechada mantém o primeiro motivo; a tabela de status da spec ainda diz "Pending".
