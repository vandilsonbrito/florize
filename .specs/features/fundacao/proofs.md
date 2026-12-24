# fundacao proofs

**HEAD**: f1cd881
**Tree**: clean
**Shell**: /bin/sh
**Result**: 59 pass, 0 fail

| Check | Proof | Result |
| --- | --- | --- |
| C1 | `run stack / ✓ FUND-01` | pass |
| C2 | `run stack / ✓ FUND-02` | pass |
| C3 | `run stack / ✓ FUND-03` | pass |
| C4 | `run stack / ✓ FUND-04` | pass |
| C5 | `run stack / ✓ FUND-05` | pass |
| C6 | `run stack / ✓ FUND-06` | pass |
| C7 | `run stack / ✓ FUND-07` | pass |
| C8 | `run stack / ✓ FUND-08` | pass |
| C8 | `run unit / ✓ FUND-08 waits 5 minutes` | pass |
| C9 | `run stack / ✓ FUND-09` | pass |
| C10 | `run stack / ✓ FUND-10` | pass |
| C11 | `run stack / ✓ FUND-11` | pass |
| C11 | `run stack / ✓ FUND-06 keeps the database, the files and the e-mails after a stop` | pass |
| C12 | `run unit / ✓ FUND-12` | pass |
| C13 | `run unit / ✓ FUND-13 applies every migration to an empty PostgreSQL` | pass |
| C14 | `node scripts/check-ci-run.ts stack` | pass |
| C15 | `walk - um pull request com erro de tipo aparece reprovado na etapa check` | pass (Walked) |
| C16 | `node scripts/check-branch-rules.ts required_status_checks` | pass |
| C17 | `run integration / ✓ FUND-18` | pass |
| C18 | `run unit / ✓ FUND-19` | pass |
| C19 | `run integration / ✓ FUND-20` | pass |
| C19 | `run stack / ✓ FUND-20` | pass |
| C19 | `run unit / ✓ FUND-20` | pass |
| C20 | `run integration / ✓ FUND-21` | pass |
| C21 | `run integration / ✓ FUND-22` | pass |
| C22 | `run integration / ✓ FUND-23` | pass |
| C23 | `node scripts/check-ci-run.ts database` | pass |
| C24 | `run integration / ✓ FUND-25` | pass |
| C25 | `run integration / ✓ FUND-26` | pass |
| C26 | `run integration / ✓ FUND-27` | pass |
| C27 | `run integration / ✓ FUND-28` | pass |
| C28 | `run integration / ✓ FUND-29` | pass |
| C29 | `run integration / ✓ FUND-30` | pass |
| C30 | `run integration / ✓ FUND-31` | pass |
| C31 | `run integration / ✓ FUND-32` | pass |
| C32 | `run stack / ✓ FUND-33` | pass |
| C33 | `run integration / ✓ FUND-34` | pass |
| C34 | `run integration / ✓ FUND-35` | pass |
| C35 | `run integration / ✓ FUND-36` | pass |
| C36 | `run stack / ✓ FUND-37` | pass |
| C37 | `run integration / ✓ FUND-38` | pass |
| C38 | `run integration / ✓ FUND-39` | pass |
| C39 | `run unit / ✓ FUND-40` | pass |
| C40 | `run integration / ✓ FUND-41` | pass |
| C41 | `run integration / ✓ FUND-42` | pass |
| C42 | `run integration / ✓ FUND-43` | pass |
| C43 | `run integration / ✓ FUND-44` | pass |
| C44 | `run integration / ✓ FUND-45` | pass |
| C45 | `run integration / ✓ FUND-46` | pass |
| C46 | `run integration / ✓ FUND-47` | pass |
| C47 | `run integration / ✓ FUND-48` | pass |
| C48 | `run integration / ✓ FUND-49` | pass |
| C49 | `run stack / ✓ FUND-130` | pass |
| C50 | `run unit / ✓ FUND-131` | pass |
| C51 | `run integration / ✓ FUND-132` | pass |
| C52 | `node scripts/check-branch-rules.ts pull_request` | pass |
| Build | `pnpm build` | pass |
| Build | `pnpm typecheck` | pass |
| Build | `pnpm lint` | pass |

## Output

`Run stack` - exit 0

```
 ✓ |stack| scripts/test/environment.stack.test.ts > local environment > FUND-08 does not count the time to build the images 34917ms
 ✓ |stack| scripts/test/environment.stack.test.ts > local environment > FUND-08 fails and names the api when it is the one 21486ms
 ✓ |stack| scripts/test/environment.stack.test.ts > local environment > FUND-08 fails and names the worker when it is the one 22547ms
 ✓ |stack| scripts/test/environment.stack.test.ts > local environment > FUND-08 fails and names a service that Docker already gave up on 6118ms
 ✓ |stack| scripts/test/environment.stack.test.ts > local environment > FUND-09 fails and names the migration that failed, also when repeated 13012ms
 ✓ |stack| scripts/test/checks.stack.test.ts > checks made before starting > FUND-130 fails and says that Docker must be on when it is off 78ms
 ✓ |stack| scripts/test/checks.stack.test.ts > checks made before starting > FUND-130 fails and says that Docker must be on when it is not installed 68ms
 ✓ |stack| scripts/test/checks.stack.test.ts > checks made before starting > FUND-07 fails and shows each port in use with the variable that changes it 350ms

 Test Files  2 passed (2)
      Tests  20 passed (20)
   Start at  17:04:07
   Duration  165.30s (tests 100%)

$ vitest run --project stack --no-file-parallelism --reporter=verbose
```

`Run unit` - exit 0

```
 ✓ |unit| scripts/test/ci.unit.test.ts > continuous integration > FUND-17 requires every job, by its exact name, before a merge 1ms
 ✓ |unit| scripts/test/ci.unit.test.ts > continuous integration > FUND-24 looks for tables without isolation after the migrations 0ms
 ✓ |unit| scripts/test/ci.unit.test.ts > continuous integration > FUND-14 starts the environment from a clean copy and confirms the six services 0ms
 ✓ |unit| scripts/test/ci.unit.test.ts > continuous integration > FUND-19 uses no credential and can only read the repository 1ms
 ✓ |unit| scripts/test/ci.unit.test.ts > continuous integration > FUND-19 runs only actions pinned by commit, with the version in a comment 0ms
 ✓ |unit| scripts/test/ci.unit.test.ts > continuous integration > limits the time of every job 0ms
 ✓ |unit| scripts/test/ci.unit.test.ts > continuous integration > refuses commits outside the format 0ms
 ✓ |unit| scripts/test/ci.unit.test.ts > continuous integration > refuses a title outside the format and never runs what is written in it 1444ms

 Test Files  9 passed (9)
      Tests  64 passed (64)
   Start at  17:06:53
   Duration  1.89s (tests 59%, import 32%, transform 6%, worker 3%)

$ vitest run --project unit --reporter=verbose
```

`Run integration` - exit 0

```
 ✓ |integration| apps/api/test/check-rls.int.test.ts > check-rls > FUND-26 fails and names the tenant table with row-level security but without FORCE 1247ms
 ✓ |integration| apps/api/test/check-rls.int.test.ts > check-rls > FUND-26 names a tenant table of another schema without FORCE 825ms
 ✓ |integration| apps/api/test/check-rls.int.test.ts > check-rls > FUND-26 accepts the four exceptions without FORCE 1520ms
 ✓ |integration| apps/api/test/api-process.int.test.ts > api process > FUND-38 ends with code 0 within 10 seconds when a request takes longer than that 11784ms
 ✓ |integration| apps/api/test/api-process.int.test.ts > api process > FUND-38 ends with code 0 when the database is stopped 1759ms
 ✓ |integration| apps/api/test/api-process.int.test.ts > api process > FUND-38 ends with code 0 when the database is frozen 1162ms
 ✓ |integration| apps/api/test/migrations.int.test.ts > migrations > FUND-132 applies each migration once when two commands run at the same time 21169ms

 Test Files  10 passed (10)
      Tests  113 passed (113)
   Start at  17:06:59
   Duration  80.38s (tests 98%, import 2%)

$ pnpm build && vitest run --project integration --reporter=verbose
$ pnpm -r --if-present run build
```

`node scripts/check-ci-run.ts stack` - exit 0

```
develop: e8c7ec9f78a1b6684b715d99fd7978f5db09fd22
run 51651370040: e8c7ec9f78a1b6684b715d99fd7978f5db09fd22
stack: success
```

`node scripts/check-branch-rules.ts required_status_checks` - exit 0

```
develop: 1 required_status_checks without a bypass. check (15368), commits (15368), database (15368), integration (15368), stack (15368)
main: 1 required_status_checks without a bypass. check (15368), commits (15368), database (15368), integration (15368), stack (15368)
```

`node scripts/check-ci-run.ts database` - exit 0

```
develop: e8c7ec9f78a1b6684b715d99fd7978f5db09fd22
run 51651370040: e8c7ec9f78a1b6684b715d99fd7978f5db09fd22
database: success
```

`node scripts/check-branch-rules.ts pull_request` - exit 0

```
develop: 1 pull_request without a bypass.
main: 1 pull_request without a bypass.
```
