# configuracao-da-loja proofs

**HEAD**: 5d5671d
**Tree**: clean
**Shell**: /bin/sh
**Result**: 66 pass, 0 fail

| Check | Proof | Result |
| --- | --- | --- |
| C1 | `browser captures/painel-07b-configuracoes.running.png` | pass |
| C2 | `run integration / ✓ CONF-02 fills the form with the saved values` | pass |
| C3 | `run integration / ✓ CONF-03 saves the settings and confirms on the screen` | pass |
| C4 | `run integration / ✓ CONF-04 ignores clicks while saving` | pass |
| C5 | `run integration / ✓ CONF-05 answers 422 for every invalid field and saves nothing` | pass |
| C6 | `run integration / ✓ CONF-06 answers 409 for an address in use and saves nothing` | pass |
| C7 | `run unit / ✓ CONF-07 refuses an empty name or address` | pass |
| C8 | `run unit / ✓ CONF-08 stores the same phone with or without punctuation` | pass |
| C9 | `run integration / ✓ CONF-09 says which data is public` | pass |
| C10 | `run integration / ✓ CONF-10 keeps the lead time and the pickup switch` | pass |
| C11 | `run integration / ✓ CONF-11 shows the new name in the menu` | pass |
| C12 | `run integration / ✓ CONF-12 keeps what was typed when the api does not answer` | pass |
| C13 | `run integration / ✓ CONF-13 shows placeholders while loading` | pass |
| C14 | `run integration / ✓ CONF-14 offers to try again without empty fields` | pass |
| C15 | `run integration / ✓ CONF-15 shows the no permission state to staff` | pass |
| C16 | `run integration / ✓ CONF-16 answers 403 to staff and changes nothing` | pass |
| C17 | `run integration / ✓ CONF-17 answers 404 for the settings of another store` | pass |
| C18 | `run unit / ✓ CONF-39 refuses a name or address outside the limits` | pass |
| C19 | `run unit / ✓ CONF-40 refuses a phone without 10 or 11 digits` | pass |
| C20 | `run unit / ✓ CONF-41 refuses a pickup address over 200 characters` | pass |
| C21 | `run integration / ✓ CONF-42 warns before changing the address` | pass |
| C22 | `run integration / ✓ CONF-43 finds the store only by the new address` | pass |
| C23 | `run integration / ✓ CONF-44 closes the warning without saving` | pass |
| C24 | `run integration / ✓ CONF-45 gives an abandoned address to another store` | pass |
| C25 | `run integration / ✓ CONF-18 starts with the Sao Paulo time zone and 30 days` | pass |
| C26 | `run integration / ✓ CONF-19 uses the new time zone in the next request` | pass |
| C27 | `run integration / ✓ CONF-20 uses the new day limit in the next request` | pass |
| C28 | `run unit / ✓ CONF-21 refuses a foreign time zone and a limit outside 1 to 365` | pass |
| C29 | `run integration / ✓ CONF-22 changes only the store row when the limit goes down` | pass |
| C30 | `run integration / ✓ CONF-23 changes only the store row when the time zone changes` | pass |
| C31 | `run integration / ✓ CONF-24 shows whether the store is published` | pass |
| C32 | `run integration / ✓ CONF-25 publishes a store with phone and pickup address` | pass |
| C33 | `run unit / ✓ CONF-26 accepts a store with phone and an active delivery area` | pass |
| C34 | `run integration / ✓ CONF-27 refuses to publish without a phone` | pass |
| C35 | `run integration / ✓ CONF-28 refuses to publish without a way to receive the order` | pass |
| C36 | `run integration / ✓ CONF-29 lists everything that is missing` | pass |
| C37 | `run integration / ✓ CONF-30 finds the store right after publishing` | pass |
| C38 | `run integration / ✓ CONF-31 answers 404 right after unpublishing` | pass |
| C39 | `run integration / ✓ CONF-32 accepts the same state twice` | pass |
| C40 | `run integration / ✓ CONF-33 answers 403 to staff who publishes or unpublishes` | pass |
| C41 | `run integration / ✓ CONF-52 refuses to publish with pickup on and no address` | pass |
| C42 | `run integration / ✓ CONF-53 changes only the store row when unpublishing` | pass |
| C43 | `run integration / ✓ CONF-54 keeps the dashboard working while unpublished` | pass |
| C44 | `run integration / ✓ CONF-46 refuses to remove the phone of a published store` | pass |
| C45 | `run integration / ✓ CONF-47 refuses to remove the pickup address of a published store` | pass |
| C46 | `run unit / ✓ CONF-48 accepts no pickup address when a delivery area is active` | pass |
| C47 | `run integration / ✓ CONF-49 lets an unpublished store remove phone and address` | pass |
| C48 | `run integration / ✓ CONF-50 changes phone and address of a published store` | pass |
| C49 | `run integration / ✓ CONF-51 never leaves a published store without a phone` | pass |
| C50 | `run integration / ✓ CONF-34 keeps a store without products published` | pass |
| C51 | `run integration / ✓ CONF-35 gives a disputed address to one store` | pass |
| C52 | `run integration / ✓ CONF-36 logs who published or unpublished the store` | pass |
| C53 | `run integration / ✓ CONF-37 keeps the phone and the address out of the logs` | pass |
| C54 | `run integration / ✓ CONF-38 works from 320 to 960 px, with the keyboard and without axe violations` | pass |
| C55 | `run integration / ✓ CONF-05 shows each error below its field` | pass |
| C56 | `run integration / ✓ CONF-06 shows that the address is in use` | pass |
| C57 | `run unit / ✓ CONF-08 formats the phone` | pass |
| C58 | `run integration / ✓ CONF-28 points to the delivery areas` | pass |
| C59 | `run integration / ✓ CONF-46 explains how to keep the store published` | pass |
| C60 | `run integration / ✓ CONF-17 ignores a store id in the body and in the query` | pass |
| C61 | `run integration / ✓ CONF-51 the database refuses a published store outside the rule` | pass |
| C62 | `run unit / ✓ RN-23 covers every combination` | pass |
| C63 | `run integration / ✓ a new store gets published using only the dashboard` | pass |
| Build | `pnpm build` | pass |
| Build | `pnpm typecheck` | pass |
| Build | `pnpm lint` | pass |

## Output

`Run integration` - exit 0

```
 ✓ |web| apps/web/test/timeline.int.test.ts > Timeline > breaks the line of a long text instead of leaving a narrow window 301ms
 ✓ |web| apps/web/test/root.int.test.ts > / > AUTH-66 leads to /entrar 36ms
 ✓ |web| apps/web/test/components-sheets.int.test.ts > sheets of the captures > DSYS-59 shows the base components in the places of the capture 545ms
 ✓ |web| apps/web/test/loading.int.test.ts > Loading > DSYS-82 stays still when the person asks for less movement 486ms
 ✓ |web| apps/web/test/root.int.test.ts > / > AUTH-66 AUTH-67 ends in the orders when the person is signed in 440ms
 ✓ |web| apps/web/test/components-sheets.int.test.ts > sheets of the captures > DSYS-83 shows the components of Florize in the places of the capture 305ms
 ✓ |web| apps/web/test/loading.int.test.ts > Loading > turns the icon for everyone else 340ms

 Test Files  68 passed (68)
      Tests  797 passed (797)
   Start at  11:34:20
   Duration  221.21s (tests 95%, import 5%)

$ pnpm build && vitest run --project integration --project web --reporter=verbose
$ pnpm -r --if-present run build
```

`Run unit` - exit 0

```
 ✓ |unit| apps/web/src/app/painel/menu-items.unit.test.ts > AUTH-47 gives the staff only the three areas of the day 0ms
 ✓ |unit| apps/web/src/app/painel/configuracoes/format-phone.unit.test.ts > formatPhone > CONF-08 formats the phone 2ms
 ✓ |unit| apps/web/src/app/painel/configuracoes/format-phone.unit.test.ts > formatPhone > CONF-02 leaves the field empty when the store has no phone 0ms
 ✓ |unit| apps/web/test/dev-script.unit.test.ts > starts the development server only on the loopback address 1ms
 ✓ |unit| apps/api/test/postgres-image.unit.test.ts > tests with the same PostgreSQL image as the local environment 2ms

 Test Files  55 passed (55)
      Tests  610 passed (610)
   Start at  11:38:01
   Duration  4.17s (import 48%, tests 44%, transform 5%, worker 2%)

    Isolate  55 workers spawned · ~115ms startup each (spawn + environment, per file)
             at least ~1.47s faster with isolate: false — reuses workers across files instead of one per file

$ vitest run --project unit --reporter=verbose
```
