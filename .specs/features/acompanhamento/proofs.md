# acompanhamento proofs

**HEAD**: 44595eb
**Tree**: clean
**Shell**: /bin/sh
**Result**: 53 pass, 0 fail

| Check | Proof | Result |
| --- | --- | --- |
| C1 | `browser captures/vitrine-07-acompanhamento.running.png` | pass |
| C2 | `run integration / ✓ ACOM-02` | pass |
| C3 | `run unit / ✓ ACOM-03` | pass |
| C4 | `run unit / ✓ ACOM-04` | pass |
| C5 | `run integration / ✓ ACOM-05` | pass |
| C6 | `run integration / ✓ ACOM-06` | pass |
| C7 | `run integration / ✓ ACOM-07` | pass |
| C8 | `run integration / ✓ ACOM-08` | pass |
| C9 | `run integration / ✓ ACOM-09` | pass |
| C10 | `run integration / ✓ ACOM-10` | pass |
| C11 | `run integration / ✓ ACOM-11` | pass |
| C12 | `run integration / ✓ ACOM-13` | pass |
| C13 | `run integration / ✓ ACOM-14` | pass |
| C14 | `run integration / ✓ ACOM-15` | pass |
| C15 | `run integration / ✓ ACOM-16` | pass |
| C16 | `run unit / ✓ ACOM-17` | pass |
| C17 | `run integration / ✓ ACOM-18` | pass |
| C18 | `run integration / ✓ ACOM-19` | pass |
| C19 | `run integration / ✓ ACOM-20` | pass |
| C20 | `run integration / ✓ ACOM-21` | pass |
| C21 | `run integration / ✓ ACOM-40` | pass |
| C22 | `run integration / ✓ ACOM-41` | pass |
| C23 | `run integration / ✓ ACOM-42` | pass |
| C24 | `run unit / ✓ ACOM-58` | pass |
| C25 | `run integration / ✓ ACOM-22` | pass |
| C26 | `run unit / ✓ ACOM-23` | pass |
| C27 | `run integration / ✓ ACOM-24` | pass |
| C28 | `run integration / ✓ ACOM-25` | pass |
| C29 | `run unit / ✓ ACOM-43` | pass |
| C30 | `run unit / ✓ ACOM-44` | pass |
| C31 | `run integration / ✓ ACOM-26` | pass |
| C32 | `run integration / ✓ ACOM-27` | pass |
| C33 | `run integration / ✓ ACOM-28` | pass |
| C34 | `run integration / ✓ ACOM-29` | pass |
| C35 | `run integration / ✓ ACOM-30` | pass |
| C36 | `run integration / ✓ ACOM-31` | pass |
| C37 | `run integration / ✓ ACOM-32` | pass |
| C38 | `run integration / ✓ ACOM-55` | pass |
| C39 | `run integration / ✓ ACOM-56` | pass |
| C40 | `run integration / ✓ ACOM-57` | pass |
| C41 | `browser captures/vitrine-06b-pagamento-confirmado.running.png` | pass |
| C42 | `run integration / ✓ ACOM-49` | pass |
| C43 | `run integration / ✓ ACOM-50` | pass |
| C44 | `run integration / ✓ ACOM-51` | pass |
| C45 | `run integration / ✓ ACOM-52` | pass |
| C46 | `run integration / ✓ ACOM-53` | pass |
| C47 | `run integration / ✓ ACOM-54` | pass |
| C48 | `run integration / ✓ ACOM-37` | pass |
| C49 | `run integration / ✓ ACOM-38` | pass |
| C50 | `run unit / ✓ ACOM-39` | pass |
| Build | `pnpm build` | pass |
| Build | `pnpm typecheck` | pass |
| Build | `pnpm exec eslint . && pnpm exec prettier --check . '!<local-only folder>/**'` | pass |

## Output

`Run integration` - exit 0

```
 ✓ |web| apps/web/test/payment-deadline.int.test.ts > PaymentDeadline > DSYS-93 shows the minutes and seconds between the hour of the server and the end 653ms
 ✓ |web| apps/web/test/payment-deadline.int.test.ts > PaymentDeadline > DSYS-94 shows the same time in a device that is 1 hour ahead 310ms
 ✓ |web| apps/web/test/payment-deadline.int.test.ts > PaymentDeadline > DSYS-94 shows the same time in a device that is 1 hour behind 310ms
 ✓ |web| apps/web/test/payment-deadline.int.test.ts > PaymentDeadline > DSYS-94 shows the same time in a device that is in another year 348ms
 ✓ |web| apps/web/test/payment-deadline.int.test.ts > PaymentDeadline > DSYS-95 announces the last 5 minutes 351ms
 ✓ |web| apps/web/test/payment-deadline.int.test.ts > PaymentDeadline > DSYS-96 announces the last minute 358ms
 ✓ |web| apps/web/test/payment-deadline.int.test.ts > PaymentDeadline > DSYS-97 announces nothing else, from the start to the end 515ms
 ✓ |web| apps/web/test/payment-deadline.int.test.ts > PaymentDeadline > DSYS-98 stops at 00:00 and tells the screen once 443ms

 Test Files  6 passed (6)
      Tests  137 passed (137)
   Start at  11:18:26
   Duration  57.85s (tests 97%, import 3%)

$ pnpm -r --if-present run build
```

`Run unit` - exit 0

```
 ✓ |unit| apps/web/src/components/table/table.unit.test.tsx > Table > has the first column as the header of the row 1ms
 ✓ |unit| apps/web/src/components/table/table.unit.test.tsx > Table > has a name for screen readers 0ms
 ✓ |unit| apps/api/test/dev-script.unit.test.ts > starts the worker together with the api in development 2ms
 ✓ |unit| apps/web/test/dev-script.unit.test.ts > starts the development server only on the loopback address 2ms
 ✓ |unit| apps/api/test/seaweedfs-image.unit.test.ts > tests with the same SeaweedFS image as the local environment 2ms
 ✓ |unit| apps/web/src/app/loja/[slug]/dados/start-address.unit.test.ts > the address that the step starts with > CHEC-06 keeps what the screen shows when the CEP gives the three parts 1ms
 ✓ |unit| apps/web/src/app/loja/[slug]/dados/start-address.unit.test.ts > the address that the step starts with > CHEC-07 keeps what was typed while the CEP misses one of the parts 0ms

 Test Files  100 passed (100)
      Tests  1147 passed (1147)
   Start at  11:19:24
   Duration  10.03s (import 50%, tests 41%, transform 5%, worker 3%)

    Isolate  100 workers spawned · ~95ms startup each (spawn + environment, per file)
             at least ~4.67s faster with isolate: false — reuses workers across files instead of one per file
```
