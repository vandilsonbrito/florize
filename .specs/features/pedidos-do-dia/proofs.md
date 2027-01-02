# pedidos-do-dia proofs

**HEAD**: e9b76ff
**Tree**: clean
**Shell**: /bin/sh
**Result**: 76 pass, 0 fail

| Check | Proof | Result |
| --- | --- | --- |
| C1 | `browser captures/painel-02-pedidos-do-dia.running.png` | pass |
| C2 | `run unit / ✓ PEDI-02` | pass |
| C3 | `run integration / ✓ PEDI-03` | pass |
| C4 | `run integration / ✓ PEDI-04` | pass |
| C5 | `run unit / ✓ PEDI-05` | pass |
| C6 | `run unit / ✓ PEDI-06` | pass |
| C7 | `run unit / ✓ PEDI-07` | pass |
| C8 | `run integration / ✓ PEDI-08` | pass |
| C9 | `run integration / ✓ PEDI-09` | pass |
| C10 | `run integration / ✓ PEDI-10` | pass |
| C11 | `run integration / ✓ PEDI-11` | pass |
| C12 | `run unit / ✓ PEDI-12` | pass |
| C13 | `run integration / ✓ PEDI-13` | pass |
| C14 | `run integration / ✓ PEDI-14` | pass |
| C15 | `run integration / ✓ PEDI-15` | pass |
| C16 | `run integration / ✓ PEDI-16` | pass |
| C17 | `browser captures/estado-painel-dia-sem-pedidos.running.png` | pass |
| C18 | `run integration / ✓ PEDI-18` | pass |
| C19 | `browser captures/estado-painel-erro.running.png` | pass |
| C20 | `run integration / ✓ PEDI-20` | pass |
| C21 | `run integration / ✓ PEDI-21` | pass |
| C22 | `run integration / ✓ PEDI-22` | pass |
| C23 | `run integration / ✓ PEDI-23` | pass |
| C24 | `run integration / ✓ PEDI-24` | pass |
| C25 | `browser captures/painel-03-detalhe-do-pedido.running.png` | pass |
| C26 | `run integration / ✓ PEDI-26` | pass |
| C27 | `run integration / ✓ PEDI-27` | pass |
| C28 | `run integration / ✓ PEDI-28` | pass |
| C29 | `run integration / ✓ PEDI-29` | pass |
| C30 | `run integration / ✓ PEDI-30` | pass |
| C31 | `run integration / ✓ PEDI-31` | pass |
| C32 | `run integration / ✓ PEDI-32` | pass |
| C33 | `run integration / ✓ PEDI-33` | pass |
| C34 | `run integration / ✓ PEDI-34` | pass |
| C35 | `run integration / ✓ PEDI-35` | pass |
| C36 | `run integration / ✓ PEDI-36` | pass |
| C37 | `run integration / ✓ PEDI-37` | pass |
| C38 | `run integration / ✓ PEDI-38` | pass |
| C39 | `run integration / ✓ PEDI-39` | pass |
| C40 | `run integration / ✓ PEDI-40` | pass |
| C41 | `run integration / ✓ PEDI-41` | pass |
| C42 | `run integration / ✓ PEDI-42` | pass |
| C43 | `run integration / ✓ PEDI-43` | pass |
| C44 | `run integration / ✓ PEDI-44` | pass |
| C45 | `run integration / ✓ PEDI-45` | pass |
| C46 | `run integration / ✓ PEDI-49` | pass |
| C47 | `run integration / ✓ PEDI-50` | pass |
| C48 | `browser captures/estado-painel-situacao-ja-alterada.running.png` | pass |
| C49 | `run integration / ✓ PEDI-52` | pass |
| C50 | `run integration / ✓ PEDI-53` | pass |
| C51 | `run integration / ✓ PEDI-85` | pass |
| C52 | `run integration / ✓ PEDI-86` | pass |
| C53 | `run integration / ✓ PEDI-87` | pass |
| C54 | `run integration / ✓ PEDI-88` | pass |
| C55 | `run integration / ✓ PEDI-89` | pass |
| C56 | `run unit / ✓ PEDI-91` | pass |
| C57 | `run unit / ✓ PEDI-94` | pass |
| C58 | `run integration / ✓ PEDI-95` | pass |
| C59 | `run integration / ✓ PEDI-96` | pass |
| C60 | `run integration / ✓ PEDI-97` | pass |
| C61 | `run integration / ✓ PEDI-98` | pass |
| C62 | `run integration / ✓ PEDI-104` | pass |
| C63 | `run integration / ✓ PEDI-105` | pass |
| C64 | `run integration / ✓ PEDI-106` | pass |
| C65 | `run integration / ✓ PEDI-107` | pass |
| C66 | `run integration / ✓ PEDI-108` | pass |
| C67 | `run integration / ✓ PEDI-109` | pass |
| C68 | `run integration / ✓ PEDI-110` | pass |
| C69 | `run integration / ✓ PEDI-111` | pass |
| C70 | `run integration / ✓ PEDI-112` | pass |
| C71 | `run integration / ✓ PEDI-113` | pass |
| C72 | `run integration / ✓ PEDI-114` | pass |
| C73 | `run integration / ✓ PEDI-115` | pass |
| Build | `pnpm build` | pass |
| Build | `pnpm typecheck` | pass |
| Build | `pnpm exec eslint . && pnpm exec prettier --check . '!<local-only folder>/**'` | pass |

## Output

`Run unit` - exit 0

```
 ✓ |unit| scripts/test/start-limit.unit.test.ts > time for the environment to start > FUND-08 waits 5 minutes when UP_TIMEOUT_SECONDS is zero 0ms
 ✓ |unit| scripts/test/start-limit.unit.test.ts > time for the environment to start > FUND-08 waits the seconds of UP_TIMEOUT_SECONDS when it is set 0ms
 ✓ |unit| apps/web/src/app/painel/configuracoes/format-phone.unit.test.ts > formatPhone > CONF-08 formats the phone 1ms
 ✓ |unit| apps/web/src/app/painel/configuracoes/format-phone.unit.test.ts > formatPhone > CONF-02 leaves the field empty when the store has no phone 0ms
 ✓ |unit| apps/api/test/dev-script.unit.test.ts > starts the worker together with the api in development 1ms
 ✓ |unit| apps/web/src/app/loja/[slug]/append-new.unit.test.ts > VITR-58 appends only what is not on the screen yet 1ms
 ✓ |unit| apps/web/test/dev-script.unit.test.ts > starts the development server only on the loopback address 1ms

 Test Files  96 passed (96)
      Tests  1098 passed (1098)
   Start at  22:09:08
   Duration  6.95s (import 51%, tests 41%, transform 5%, worker 3%)

    Isolate  96 workers spawned · ~67ms startup each (spawn + environment, per file)
             at least ~3.15s faster with isolate: false — reuses workers across files instead of one per file
```

`Run integration` - exit 0

```
 ✓ |web| apps/web/test/order-detail.int.test.ts > an order > PEDI-31 shows the page of not found for an order of another store 435ms
 ✓ |web| apps/web/test/payment-deadline.int.test.ts > PaymentDeadline > DSYS-98 stops at 00:00 and tells the screen once 769ms
 ✓ |web| apps/web/test/order-detail.int.test.ts > an order > PEDI-25 fits the order at 320 px 1124ms
 ✓ |web| apps/web/test/order-detail.int.test.ts > an order > PEDI-25 fits the order at 390 px 460ms
 ✓ |web| apps/web/test/order-detail.int.test.ts > an order > PEDI-25 fits the order at 1280 px 455ms
 ✓ |web| apps/web/test/order-card.int.test.ts > OrderCard > DSYS-102 DSYS-103 DSYS-104 DSYS-105 asks for each step of a delivery 470ms
 ✓ |web| apps/web/test/order-card.int.test.ts > OrderCard > DSYS-105 completes a pickup that is ready, without the step of the delivery 302ms
 ✓ |web| apps/web/test/order-card.int.test.ts > OrderCard > breaks the line of a long text instead of leaving a narrow window 185ms

 Test Files  8 passed (8)
      Tests  128 passed (128)
   Start at  22:10:59
   Duration  45.52s (tests 97%, import 3%)

$ pnpm -r --if-present run build
```
