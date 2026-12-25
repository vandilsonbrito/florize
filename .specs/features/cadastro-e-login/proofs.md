# cadastro-e-login proofs

**HEAD**: 873ac25
**Tree**: clean
**Shell**: /bin/sh
**Result**: 82 pass, 0 fail

| Check | Proof | Result |
| --- | --- | --- |
| C1 | `browser captures/painel-01b-cadastro.running.png` | pass |
| C2 | `run integration / ✓ AUTH-02` | pass |
| C3 | `run integration / ✓ AUTH-03` | pass |
| C4 | `run integration / ✓ AUTH-04` | pass |
| C5 | `run integration / ✓ AUTH-05` | pass |
| C6 | `run integration / ✓ AUTH-06` | pass |
| C7 | `run integration / ✓ AUTH-07` | pass |
| C8 | `run integration / ✓ AUTH-08` | pass |
| C9 | `run integration / ✓ AUTH-09` | pass |
| C10 | `run integration / ✓ AUTH-10` | pass |
| C11 | `run integration / ✓ AUTH-11` | pass |
| C12 | `run integration / ✓ AUTH-12` | pass |
| C13 | `run integration / ✓ AUTH-13` | pass |
| C14 | `run integration / ✓ AUTH-59` | pass |
| C15 | `run integration / ✓ AUTH-60` | pass |
| C16 | `run integration / ✓ AUTH-61` | pass |
| C17 | `run integration / ✓ AUTH-62` | pass |
| C18 | `browser captures/painel-01a-login.running.png` | pass |
| C19 | `run integration / ✓ AUTH-15` | pass |
| C20 | `run integration / ✓ AUTH-16` | pass |
| C21 | `run integration / ✓ AUTH-17` | pass |
| C22 | `run integration / ✓ AUTH-18` | pass |
| C23 | `run integration / ✓ AUTH-19` | pass |
| C24 | `run integration / ✓ AUTH-20` | pass |
| C25 | `run integration / ✓ AUTH-21` | pass |
| C26 | `run integration / ✓ AUTH-22` | pass |
| C27 | `run integration / ✓ AUTH-23` | pass |
| C28 | `run integration / ✓ AUTH-70` | pass |
| C29 | `run integration / ✓ AUTH-63` | pass |
| C30 | `run integration / ✓ AUTH-64` | pass |
| C31 | `run integration / ✓ AUTH-65` | pass |
| C32 | `run integration / ✓ AUTH-66` | pass |
| C33 | `run integration / ✓ AUTH-67` | pass |
| C34 | `run integration / ✓ AUTH-24` | pass |
| C35 | `run integration / ✓ AUTH-25` | pass |
| C36 | `run integration / ✓ AUTH-26` | pass |
| C37 | `run integration / ✓ AUTH-27` | pass |
| C38 | `run integration / ✓ AUTH-28` | pass |
| C39 | `run integration / ✓ AUTH-29` | pass |
| C40 | `run integration / ✓ AUTH-30` | pass |
| C41 | `run integration / ✓ AUTH-31` | pass |
| C42 | `run integration / ✓ AUTH-32` | pass |
| C43 | `run integration / ✓ AUTH-33` | pass |
| C44 | `run integration / ✓ AUTH-34` | pass |
| C45 | `run integration / ✓ AUTH-35` | pass |
| C46 | `run integration / ✓ AUTH-36` | pass |
| C47 | `run integration / ✓ AUTH-37` | pass |
| C48 | `run integration / ✓ AUTH-38` | pass |
| C49 | `run integration / ✓ AUTH-39` | pass |
| C50 | `run integration / ✓ AUTH-40` | pass |
| C51 | `run integration / ✓ AUTH-41` | pass |
| C52 | `run integration / ✓ AUTH-42` | pass |
| C53 | `run integration / ✓ AUTH-43` | pass |
| C54 | `run integration / ✓ AUTH-44` | pass |
| C55 | `run integration / ✓ AUTH-45` | pass |
| C56 | `run unit / ✓ AUTH-46` | pass |
| C57 | `run unit / ✓ AUTH-47` | pass |
| C58 | `browser captures/estado-painel-sem-permissao.running.png` | pass |
| C59 | `run integration / ✓ AUTH-49` | pass |
| C60 | `run integration / ✓ AUTH-50` | pass |
| C61 | `run integration / ✓ AUTH-51` | pass |
| C62 | `run integration / ✓ AUTH-52` | pass |
| C63 | `run integration / ✓ AUTH-68` | pass |
| C64 | `run integration / ✓ AUTH-69` | pass |
| C65 | `run integration / ✓ AUTH-53` | pass |
| C66 | `run integration / ✓ AUTH-54` | pass |
| C67 | `run integration / ✓ AUTH-55` | pass |
| C68 | `run integration / ✓ AUTH-56` | pass |
| C69 | `run integration / ✓ AUTH-57` | pass |
| C70 | `run integration / ✓ AUTH-58` | pass |
| C71 | `run integration / ✓ AUTH-71` | pass |
| C72 | `run integration / ✓ AUTH-48` | pass |
| C73 | `run integration / ✓ answers only on this machine when no address is set` | pass |
| C74 | `run unit / ✓ starts the development server only on the loopback address` | pass |
| C75 | `run unit / ✓ refuses a module outside the table` | pass |
| C75 | `run unit / ✓ refuses a query in` | pass |
| C76 | `run integration / ✓ answers every 404 with the same body` | pass |
| C77 | `run stack / ✓ AUTH-15 signs in through the containers` | pass |
| C78 | `run integration / ✓ AUTH-16 refuses a password changed during the sign in` | pass |
| Build | `pnpm build` | pass |
| Build | `pnpm typecheck` | pass |
| Build | `pnpm lint` | pass |

## Output

`Run integration` - exit 0

```
 ✓ |web| apps/web/test/product-card.int.test.ts > ProductCard > DSYS-114 opens the product with a click on the name 447ms
 ✓ |web| apps/web/test/product-card.int.test.ts > ProductCard > DSYS-114 opens the product with a click on the space beside the price 749ms
 ✓ |web| apps/web/test/loading.int.test.ts > Loading > DSYS-82 stays still when the person asks for less movement 982ms
 ✓ |web| apps/web/test/root.int.test.ts > / > AUTH-66 leads to /entrar 181ms
 ✓ |web| apps/web/test/product-card.int.test.ts > ProductCard > shows the photo in 4 by 5, whatever its size 464ms
 ✓ |web| apps/web/test/loading.int.test.ts > Loading > turns the icon for everyone else 391ms
 ✓ |web| apps/web/test/root.int.test.ts > / > AUTH-66 AUTH-67 ends in the orders when the person is signed in 483ms

 Test Files  63 passed (63)
      Tests  660 passed (660)
   Start at  08:37:44
   Duration  155.27s (tests 94%, import 5%)

$ pnpm build && vitest run --project integration --project web --reporter=verbose
$ pnpm -r --if-present run build
```

`Run unit` - exit 0

```
 ✓ |unit| apps/web/src/components/dashboard-menu/dashboard-menu.unit.test.tsx > DashboardMenu > DSYS-139 shows the role after the name, when the screen gives it 18ms
 ✓ |unit| apps/web/src/app/healthz/route.unit.test.ts > answers 200 without calling any other service 49ms
 ✓ |unit| apps/web/src/app/painel/owner-only-state.unit.test.tsx > AUTH-48 names any area, with the first name of the owner 17ms
 ✓ |unit| apps/web/test/dev-script.unit.test.ts > starts the development server only on the loopback address 2ms
 ✓ |unit| apps/api/test/postgres-image.unit.test.ts > tests with the same PostgreSQL image as the local environment 3ms

 Test Files  50 passed (50)
      Tests  565 passed (565)
   Start at  08:40:20
   Duration  6.36s (tests 46%, import 40%, transform 12%, worker 2%)

    Isolate  50 workers spawned · ~179ms startup each (spawn + environment, per file)
             at least ~2.05s faster with isolate: false — reuses workers across files instead of one per file

$ vitest run --project unit --reporter=verbose
```

`Run stack` - exit 0

```
 ✓ |stack| scripts/test/environment.stack.test.ts > local environment > FUND-08 fails and names the api when it is the one 21603ms
 ✓ |stack| scripts/test/environment.stack.test.ts > local environment > FUND-08 fails and names the worker when it is the one 21593ms
 ✓ |stack| scripts/test/environment.stack.test.ts > local environment > FUND-08 fails and names a service that Docker already gave up on 9238ms
 ✓ |stack| scripts/test/environment.stack.test.ts > local environment > the way into the dashboard > AUTH-03 signs up through the containers, and writes in the database 1794ms
 ✓ |stack| scripts/test/environment.stack.test.ts > local environment > the way into the dashboard > AUTH-15 signs in through the containers 844ms
 ✓ |stack| scripts/test/environment.stack.test.ts > local environment > the way into the dashboard > AUTH-32 refuses the same sign up from another origin 354ms
 ✓ |stack| scripts/test/environment.stack.test.ts > local environment > the way into the dashboard > AUTH-15 still signs in after the environment restarts 15509ms
 ✓ |stack| scripts/test/environment.stack.test.ts > local environment > FUND-09 fails and names the migration that failed, also when repeated 7842ms

 Test Files  2 passed (2)
      Tests  25 passed (25)
   Start at  08:40:27
   Duration  293.98s (tests 100%)

$ vitest run --project stack --no-file-parallelism --reporter=verbose
```
