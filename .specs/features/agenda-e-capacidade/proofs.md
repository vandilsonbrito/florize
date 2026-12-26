# agenda-e-capacidade proofs

**HEAD**: b68f9a4
**Tree**: clean
**Shell**: /bin/sh
**Result**: 108 pass, 1 fail

Rodada 2. Em `b68f9a4` rodaram de novo C1, C13, C48, C82, C98, C100 e o Build (7 arquivos, 183 testes, todos passaram). As outras linhas vêm da rodada 1, em `31d3bab` (17 arquivos, 288 testes). Nas duas, o `check_proofs.py` rodou só o escopo da agenda, sem a suíte inteira. A única falha é a C83 (AGEN-81), já conhecida: não há rota pública que leia fechamentos.

| Check | Proof | Result |
| --- | --- | --- |
| C1 | `browser captures/painel-05-agenda.running.png` | pass |
| C2 | `run integration / ✓ AGEN-02` | pass |
| C3 | `run integration / ✓ AGEN-03` | pass |
| C4 | `run integration / ✓ AGEN-04` | pass |
| C5 | `run integration / ✓ AGEN-05` | pass |
| C6 | `run integration / ✓ AGEN-06` | pass |
| C7 | `run integration / ✓ AGEN-07` | pass |
| C8 | `run integration / ✓ AGEN-08` | pass |
| C9 | `run integration / ✓ AGEN-09` | pass |
| C10 | `run integration / ✓ AGEN-10` | pass |
| C11 | `run integration / ✓ AGEN-11` | pass |
| C12 | `run integration / ✓ AGEN-12` | pass |
| C13 | `run integration / ✓ AGEN-13` | pass |
| C14 | `run integration / ✓ AGEN-14` | pass |
| C15 | `run integration / ✓ AGEN-15` | pass |
| C16 | `run integration / ✓ AGEN-67` | pass |
| C17 | `run integration / ✓ AGEN-68` | pass |
| C18 | `run integration / ✓ AGEN-69` | pass |
| C19 | `run integration / ✓ AGEN-70` | pass |
| C20 | `run integration / ✓ AGEN-71` | pass |
| C21 | `run integration / ✓ AGEN-89` | pass |
| C22 | `run integration / ✓ AGEN-91` | pass |
| C23 | `run integration / ✓ AGEN-92` | pass |
| C24 | `run integration / ✓ AGEN-93` | pass |
| C25 | `run integration / ✓ AGEN-94` | pass |
| C26 | `run integration / ✓ AGEN-95` | pass |
| C27 | `run integration / ✓ AGEN-16` | pass |
| C28 | `run integration / ✓ AGEN-17` | pass |
| C29 | `run integration / ✓ AGEN-18` | pass |
| C30 | `run integration / ✓ AGEN-19` | pass |
| C31 | `run integration / ✓ AGEN-20` | pass |
| C32 | `run integration / ✓ AGEN-21` | pass |
| C33 | `run integration / ✓ AGEN-22` | pass |
| C34 | `run integration / ✓ AGEN-23` | pass |
| C35 | `run integration / ✓ AGEN-24` | pass |
| C36 | `run integration / ✓ AGEN-25` | pass |
| C37 | `run integration / ✓ AGEN-72` | pass |
| C38 | `run integration / ✓ AGEN-73` | pass |
| C39 | `run integration / ✓ AGEN-74` | pass |
| C40 | `run integration / ✓ AGEN-75` | pass |
| C41 | `run integration / ✓ AGEN-86` | pass |
| C42 | `run integration / ✓ AGEN-103` | pass |
| C43 | `run integration / ✓ AGEN-26` | pass |
| C44 | `run integration / ✓ AGEN-27` | pass |
| C45 | `run integration / ✓ AGEN-28` | pass |
| C46 | `run integration / ✓ AGEN-29` | pass |
| C47 | `run integration / ✓ AGEN-30` | pass |
| C48 | `browser captures/estado-painel-capacidade-menor.running.png` | pass |
| C49 | `run integration / ✓ AGEN-32` | pass |
| C50 | `run integration / ✓ AGEN-33` | pass |
| C51 | `run integration / ✓ AGEN-34` | pass |
| C52 | `run integration / ✓ AGEN-76` | pass |
| C53 | `run integration / ✓ AGEN-77` | pass |
| C54 | `run integration / ✓ AGEN-78` | pass |
| C55 | `run integration / ✓ AGEN-83` | pass |
| C56 | `run integration / ✓ AGEN-84` | pass |
| C57 | `run integration / ✓ AGEN-87` | pass |
| C58 | `run integration / ✓ AGEN-97` | pass |
| C59 | `run integration / ✓ AGEN-88` | pass |
| C60 | `run integration / ✓ AGEN-98` | pass |
| C61 | `run integration / ✓ AGEN-99` | pass |
| C62 | `run integration / ✓ AGEN-100` | pass |
| C63 | `run integration / ✓ AGEN-101` | pass |
| C64 | `run integration / ✓ AGEN-102` | pass |
| C65 | `run integration / ✓ AGEN-90` | pass |
| C66 | `run integration / ✓ AGEN-35` | pass |
| C67 | `run integration / ✓ AGEN-36` | pass |
| C68 | `run integration / ✓ AGEN-37` | pass |
| C69 | `run integration / ✓ AGEN-38` | pass |
| C70 | `run integration / ✓ AGEN-39` | pass |
| C71 | `run integration / ✓ AGEN-40` | pass |
| C72 | `run integration / ✓ AGEN-104` | pass |
| C73 | `run integration / ✓ AGEN-105` | pass |
| C74 | `run integration / ✓ AGEN-41` | pass |
| C75 | `run integration / ✓ AGEN-42` | pass |
| C76 | `run integration / ✓ AGEN-43` | pass |
| C77 | `run integration / ✓ AGEN-44` | pass |
| C78 | `run integration / ✓ AGEN-45` | pass |
| C79 | `run integration / ✓ AGEN-46` | pass |
| C80 | `run integration / ✓ AGEN-47` | pass |
| C81 | `run integration / ✓ AGEN-79` | pass |
| C82 | `run integration / ✓ AGEN-80` | pass |
| C83 | `run integration / ✓ AGEN-81` | **no test ran** |
| C84 | `run integration / ✓ AGEN-85` | pass |
| C85 | `run integration / ✓ AGEN-106` | pass |
| C86 | `run integration / ✓ AGEN-48` | pass |
| C87 | `run integration / ✓ AGEN-49` | pass |
| C88 | `run integration / ✓ AGEN-50` | pass |
| C89 | `run integration / ✓ AGEN-51` | pass |
| C90 | `run integration / ✓ AGEN-52` | pass |
| C91 | `run integration / ✓ AGEN-96` | pass |
| C92 | `run integration / ✓ AGEN-53` | pass |
| C93 | `run integration / ✓ AGEN-54` | pass |
| C94 | `run integration / ✓ AGEN-55` | pass |
| C95 | `run integration / ✓ AGEN-56` | pass |
| C96 | `run integration / ✓ AGEN-57` | pass |
| C97 | `run integration / ✓ AGEN-82` | pass |
| C98 | `run integration / ✓ AGEN-58` | pass |
| C99 | `run integration / ✓ AGEN-59` | pass |
| C100 | `run integration / ✓ AGEN-60` | pass |
| C101 | `run integration / ✓ AGEN-61` | pass |
| C102 | `run integration / ✓ AGEN-62` | pass |
| C103 | `run integration / ✓ AGEN-63` | pass |
| C104 | `run integration / ✓ AGEN-64` | pass |
| C105 | `run integration / ✓ AGEN-65` | pass |
| C106 | `run integration / ✓ AGEN-66` | pass |
| Build | `pnpm build` | pass |
| Build | `pnpm typecheck` | pass |
| Build | `pnpm exec eslint . && pnpm exec prettier --check . (sem uma pasta local, fora do Git)` | pass |

## Output

### Rodada 1, `31d3bab`

`Run integration` - exit 0

```
 ✓ |web| apps/web/test/schedule-staff.int.test.ts > the schedule of the staff > AGEN-54 has no control to change the week 666ms
 ✓ |web| apps/web/test/schedule-accessibility.int.test.ts > the schedule, from 320 to 1,280 px > AGEN-63 has no axe violation for the staff at 640 px 1206ms
 ✓ |web| apps/web/test/schedule-staff.int.test.ts > the schedule of the staff > AGEN-53 shows the vacancies, the reserved ones and both lists of a date 1161ms
 ✓ |web| apps/web/test/schedule-staff.int.test.ts > the schedule of the staff > AGEN-54 has no control to change a date, but the choice of the date 680ms
 ✓ |web| apps/web/test/schedule-accessibility.int.test.ts > the schedule, from 320 to 1,280 px > AGEN-63 has no axe violation for the staff at 1280 px 1236ms
 ✓ |web| apps/web/test/schedule-staff.int.test.ts > the schedule of the staff > AGEN-53 AGEN-54 fits a window of 320 px 1164ms
 ✓ |web| apps/web/test/schedule-accessibility.int.test.ts > the schedule, from 320 to 1,280 px > AGEN-02 creates a time, saves and closes a date with the keyboard at 320 px 1259ms
 ✓ |web| apps/web/test/schedule-accessibility.int.test.ts > the schedule, from 320 to 1,280 px > AGEN-02 creates a time, saves and closes a date with the keyboard at 390 px 1272ms
 ✓ |web| apps/web/test/schedule-accessibility.int.test.ts > the schedule, from 320 to 1,280 px > AGEN-02 creates a time, saves and closes a date with the keyboard at 640 px 1251ms
 ✓ |web| apps/web/test/schedule-accessibility.int.test.ts > the schedule, from 320 to 1,280 px > AGEN-02 creates a time, saves and closes a date with the keyboard at 1280 px 1239ms

 Test Files  17 passed (17)
      Tests  288 passed (288)
   Start at  12:39:33
   Duration  105.39s (tests 96%, import 3%)
```

### Rodada 2, `b68f9a4`

`Run integration` - exit 0

```
 ✓ |web| apps/web/test/schedule-day.int.test.ts > a date of the schedule > AGEN-76 refuses "" vacancies on the field, without asking the api 977ms
 ✓ |web| apps/web/test/schedule-day.int.test.ts > a date of the schedule > AGEN-65 says that the time does not exist any more, and reads the date again 1035ms
 ✓ |web| apps/web/test/schedule-day.int.test.ts > a date of the schedule > AGEN-15 keeps what was typed when the vacancies are not saved 1099ms
 ✓ |web| apps/web/test/schedule-day.int.test.ts > a date of the schedule > AGEN-43 says that the date is closed and how many stay reserved 936ms
 ✓ |web| apps/web/test/schedule-day.int.test.ts > a date of the schedule > AGEN-43 says that a closed date has no reserved one 675ms
 ✓ |web| apps/web/test/schedule-day.int.test.ts > a date of the schedule > AGEN-77 shows a past date without any control to change it 690ms
 ✓ |web| apps/web/test/schedule-day.int.test.ts > a date of the schedule > AGEN-62 says that the date did not load, and tries again 1066ms
 ✓ |web| apps/web/test/schedule-day.int.test.ts > a date of the schedule > AGEN-61 shows the loading component while the date is on its way 745ms
 ✓ |web| apps/web/test/schedule-day.int.test.ts > a date of the schedule > AGEN-02 AGEN-94 keeps what was typed here when the week is saved 820ms
 ✓ |web| apps/web/test/schedule-day.int.test.ts > a date of the schedule > AGEN-75 opens the date of the notice, without leaving the page 834ms

 Test Files  7 passed (7)
      Tests  183 passed (183)
   Start at  13:15:48
   Duration  64.39s (tests 97%, import 3%)
```
