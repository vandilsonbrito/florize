# Checkout e reserva verification

**Verdict**: PASS
**Proofs**: `proofs.md` at 0d4fe5e (124 pass, 0 fail)
**Verifier**: independent (author != verifier)

## Checks

| Check | Test | Holds |
| --- | --- | --- |
| C1 | `screens.md` `captures/vitrine-05-dados.running.png` | yes |
| C2 | `customer-data-step.int.test.ts` `CHEC-02 requires the name, the e-mail and the phone of who buys` | yes |
| C3 | `customer-data-step.int.test.ts` `CHEC-03 asks for who receives the gift, with the phone as optional` | yes |
| C4 | `orders-create.int.test.ts` `CHEC-04 writes the buyer as who receives` | yes |
| C5 | `customer-data-step.int.test.ts` `CHEC-05 requires the number of the address and takes an empty complement` | yes |
| C6 | `customer-data-step.int.test.ts` `CHEC-06 shows the address of the CEP ready, when its street is known` | yes |
| C7 | `customer-data-step.int.test.ts` `CHEC-07 asks for the street, neighborhood and city when the lookup %s` | yes |
| C8 | `customer-data-step.int.test.ts` `CHEC-08 goes back to the choice with "Trocar" and keeps what was typed` | yes |
| C9 | `orders-route.int.test.ts` `CHEC-09 answers 422 to an invalid field and keeps nothing` | yes |
| C10 | `customer-data-step.int.test.ts` `CHEC-10 refuses a wrong e-mail and a phone without 11 numbers` | yes |
| C11 | `customer-data-step.int.test.ts` `CHEC-11 asks for no CPF and no bank data` | yes |
| C12 | `customer-data-step.int.test.ts` `CHEC-12 goes back to the choice of the time with %s` | yes |
| C13 | `customer-data-step.int.test.ts` `CHEC-85 asks of who picks up only the name and the phone, this one optional` | yes |
| C14 | `customer-data-step.int.test.ts` `CHEC-86 shows no address and no delivery fee for a pickup` | yes |
| C15 | `create-order.schema.unit.test.ts` `CHEC-87 limits the size of %s` | yes |
| C16 | `customer-data-step.int.test.ts` `CHEC-88 takes a number with letters` | yes |
| C17 | `customer-data.unit.test.ts` `CHEC-89 gives back in the same tab what was typed in the store` | yes |
| C18 | `customer-data.unit.test.ts` `CHEC-90 keeps the data only in the storage that ends with the tab` | yes |
| C19 | `checkout-journey.int.test.ts` `CHEC-91 CHEC-102`, `CHEC-51 CHEC-52 CHEC-91` and `CHEC-64 CHEC-91`: data kept after creation, refusal and expiry (the `unit` line of `proofs.md` comes from `purchase-key.unit.test.ts`) | yes |
| C20 | `orders-create.int.test.ts` `CHEC-13 keeps a waiting order and takes one place for each arrangement` | yes |
| C21 | `orders-create.int.test.ts` `CHEC-14 leaves no order and no place taken when %s fails` | yes |
| C22 | `orders-dispute.int.test.ts` `CHEC-15 CHEC-16 gives 10 places to 10 of 50 purchases at once, round %i` | yes |
| C23 | `orders-dispute.int.test.ts` `CHEC-15 CHEC-16 gives 10 places to 10 of 50 purchases at once, round %i` | yes |
| C24 | `orders-create.int.test.ts` `CHEC-17 takes all the arrangements of a purchase, or none` | yes |
| C25 | `orders-expiry.int.test.ts` `CHEC-18 keeps the places taken equal to what the orders that hold them add up to` | yes |
| C26 | `schedule-reserve.int.test.ts` `CHEC-19 says unavailable, not full, for a full time that no longer sells` | yes |
| C27 | `schedule-reserve.int.test.ts` `CHEC-20 says unavailable for a time that crosses the record of an old one` | yes |
| C28 | `quote.unit.test.ts` `CHEC-21 charges the prices and the fee of the server` | yes |
| C29 | `orders-create.int.test.ts` `CHEC-22 keeps what was bought when the product changes later` | yes |
| C30 | `quote.unit.test.ts` `CHEC-23 charges no fee for a pickup, whatever the area asks` | yes |
| C31 | `orders-create.int.test.ts` `CHEC-24 CHEC-99 names the product out of sale and the total without it: %s` | yes |
| C32 | `orders-create.int.test.ts` `CHEC-25 a CEP of no area` | yes |
| C33 | `orders-create.int.test.ts` `CHEC-26 refuses a pickup that the store does not offer` | yes |
| C34 | `create-order.schema.unit.test.ts` `CHEC-27 accepts 20 arrangements in all, and not 21` | yes |
| C35 | `orders-create.int.test.ts` `CHEC-28 numbers the orders of each store from 1001` | yes |
| C36 | `schedule-reserve.int.test.ts` `CHEC-92 sells a removed time by the places of its record of the date` | yes |
| C37 | `schedule-reserve.int.test.ts` `CHEC-93 sells a time of the week in a date where another one has a record` | yes |
| C38 | `orders-create.int.test.ts` `CHEC-116 keeps who picks up, with no fee and no address` | yes |
| C39 | `create-order.schema.unit.test.ts` `CHEC-117 refuses a pickup without the name of who picks up` | yes |
| C40 | `orders-create.int.test.ts` `CHEC-94 refuses a price or a fee that the customer did not see` | yes |
| C41 | `purchase.int.test.ts` `CHEC-95 shows each old and new value and the new total` | yes |
| C42 | `purchase.int.test.ts` `CHEC-96 makes the order with the new values on another tap` | yes |
| C43 | `purchase.int.test.ts` `CHEC-97 makes no order with the new total before another tap` | yes |
| C44 | `quote.unit.test.ts` `CHEC-98 lists a price that rose and one that fell, with the same total` | yes |
| C45 | `orders-create.int.test.ts` `CHEC-99 names the product out of sale and the total without it: %s` | yes |
| C46 | `orders-route.int.test.ts` `CHEC-100 answers a repetition with the order of the old price` | yes |
| C47 | `orders-route.int.test.ts` `CHEC-101 answers 409 with the code %s` and `CHEC-79 CHEC-101 does not open an expired order again` | yes |
| C48 | `orders-payment.int.test.ts` `CHEC-29 gives the same page to a repeated purchase, without asking for another` | yes |
| C49 | `orders-route.int.test.ts` `CHEC-30 two equal purchases at once make one order` | yes |
| C50 | `orders-route.int.test.ts` `CHEC-31 a double click on the last places gives the order to both` | yes |
| C51 | `orders-route.int.test.ts` `CHEC-32 refuses a used key with other data, and keeps the order` | yes |
| C52 | `create-order.schema.unit.test.ts` `CHEC-33 refuses a purchase without a key that is a UUID` | yes |
| C53 | `purchase.int.test.ts` `CHEC-34 sends one purchase for two taps, and says that it is opening` | yes |
| C54 | `orders-route.int.test.ts` `CHEC-35 keeps the same key of two stores apart` | yes |
| C55 | `purchase-key.unit.test.ts` `CHEC-102 repeats the key of the same purchase in the tab` | yes |
| C56 | `purchase-key.unit.test.ts` `CHEC-103 makes another key when the %s changes` | yes |
| C57 | `orders-expiry.int.test.ts` `CHEC-104 CHEC-105 CHEC-107 CHEC-108 expires one order and not the other of a buyer` | yes |
| C58 | `orders-expiry.int.test.ts` `CHEC-104 CHEC-105 CHEC-107 CHEC-108 expires one order and not the other of a buyer` | yes |
| C59 | `orders-payment.int.test.ts` `CHEC-106 keeps the pages of two purchases of a buyer, both still to be paid` | yes |
| C60 | `orders-expiry.int.test.ts` `CHEC-104 CHEC-105 CHEC-107 CHEC-108 expires one order and not the other of a buyer` | yes |
| C61 | `orders-expiry.int.test.ts` `CHEC-104 CHEC-105 CHEC-107 CHEC-108 expires one order and not the other of a buyer` | yes |
| C62 | `orders-payment.int.test.ts` `CHEC-36 asks for the page only after the order and its places are saved` | yes |
| C63 | `orders-payment.int.test.ts` `CHEC-37 answers with the page, and keeps its address and its end` | yes |
| C64 | `orders-payment.int.test.ts` `CHEC-37 CHEC-38` and `CHEC-38 CHEC-39` | yes |
| C65 | `orders-payment.int.test.ts` `CHEC-39 gives 11 minutes to a page made 4 minutes after the order` | yes |
| C66 | `orders-payment.int.test.ts` `CHEC-40 answers 503 when the provider fails, and keeps the order and its places` | yes |
| C67 | `orders-payment.int.test.ts` `CHEC-41 still makes the page 5 minutes after the order` | yes |
| C68 | `orders-expiry.int.test.ts` `CHEC-42 expires a repeated purchase too late for a page, and answers 409` | yes |
| C69 | `lost-time.int.test.ts` `CHEC-109 says that the payment did not open, and buys again with a new key` | yes |
| C70 | `purchase-key.unit.test.ts` `CHEC-43 makes a new key after the order expired` | yes |
| C71 | `orders-payment.int.test.ts` `CHEC-44 keeps one of two pages made at once, and cancels the other` | yes |
| C72 | `orders-expiry.int.test.ts` `CHEC-45 gives no page for an order that expired while the page was made` | yes |
| C73 | `simulated-payment-provider.unit.test.ts` `CHEC-46 gives as the page of payment the address to come back to` | yes |
| C74 | `env.worker.unit.test.ts` `CHEC-47 asks %s which payment provider to use` | yes |
| C75 | `payment.int.test.ts` `CHEC-118 shows the deadline in the time of the store and that it is simulated` | yes |
| C76 | `screens.md` `captures/estado-vitrine-horario-esgotado.running.png` | yes |
| C77 | `storefront-availability.int.test.ts` `CHEC-49 gives the first time with room after the one that was refused` | yes |
| C78 | `storefront-availability.int.test.ts` `CHEC-50 gives no time when there is none after it` | yes |
| C79 | `checkout-journey.int.test.ts` `CHEC-51 buys the new time with what was typed` | yes |
| C80 | `purchase.int.test.ts` `CHEC-52 CHEC-67` and `checkout-journey.int.test.ts` `CHEC-51 CHEC-52 CHEC-91` (the `unit` line of `proofs.md` comes from `customer-data.unit.test.ts`) | yes |
| C81 | `lost-time.int.test.ts` `CHEC-110 says that the time is not available any more` | yes |
| C82 | `lost-time.int.test.ts` `CHEC-111 suggests no pickup when the store has none` | yes |
| C83 | `orders-expiry.int.test.ts` `CHEC-53 CHEC-81 expires an order that was not paid and gives its places back` | yes |
| C84 | `orders-expiry-worker.int.test.ts` `CHEC-54 CHEC-61 expires an order whose time ended while it was stopped` | yes |
| C85 | `orders-expiry.int.test.ts` `CHEC-55 keeps the places at 16 minutes, when the page has expired` | yes |
| C86 | `orders-expiry.int.test.ts` `CHEC-56 does not expire an order whose page was saved after the provider was asked` | yes |
| C87 | `orders-expiry.int.test.ts` `CHEC-57 keeps an order that the provider says was paid` | yes |
| C88 | `orders-expiry.int.test.ts` `CHEC-58 expires the order when the provider answers with %s` | yes |
| C89 | `orders-expiry.int.test.ts` `CHEC-59 gives the places back once when it runs 50 times at once` | yes |
| C90 | `orders-expiry.int.test.ts` `CHEC-60 changes nothing in an order confirmed while the provider was asked` | yes |
| C91 | `orders-expiry-worker.int.test.ts` `CHEC-54 CHEC-61 expires an order whose time ended while it was stopped` | yes |
| C92 | `screens.md` `captures/estado-vitrine-reserva-expirada.running.png` | yes |
| C93 | `payment.int.test.ts` `CHEC-63 does not show the end while the server waits, whatever the clock says` | yes |
| C94 | `checkout-journey.int.test.ts` `CHEC-64 chooses the freed time again, with the cart kept` | yes |
| C95 | `payment.int.test.ts` `CHEC-65 opens the cart with the same items` | yes |
| C96 | `payment.int.test.ts` `CHEC-112 does not say that the data are kept in a tab without them` | yes |
| C97 | `orders-limit.int.test.ts` `CHEC-66 answers 429 to the 11th purchase in an hour, and takes no place` | yes |
| C98 | `purchase.int.test.ts` `CHEC-67 says that there were too many attempts and when to try again` | yes |
| C99 | `orders-limit.int.test.ts` `CHEC-68 adds up the purchases of every store` | yes |
| C100 | `orders-limit.int.test.ts` `CHEC-113 does not count the repetition of an order, and answers it past the limit` | yes |
| C101 | `orders-limit.int.test.ts` `CHEC-114 counts a purchase refused for %s` | yes |
| C102 | `orders-route.int.test.ts` `CHEC-69 answers 404 to the product or the time of another store` | yes |
| C103 | `orders-link.int.test.ts` `CHEC-70 shows the payment of the order to who has its link` | yes |
| C104 | `orders-route.int.test.ts` `CHEC-71 answers 404 to a purchase of the store %s` | yes |
| C105 | `orders-route.int.test.ts` `CHEC-115 still answers the repetition after the store leaves the air` | yes |
| C106 | `orders-route.int.test.ts` `CHEC-72 takes the store from the address, never from the body` | yes |
| C107 | `orders-create.int.test.ts` `CHEC-73 accepts 20 arrangements in a time with 20 places` | yes |
| C108 | `create-order.schema.unit.test.ts` `CHEC-74 refuses a quantity that is not a whole number above zero` | yes |
| C109 | `create-order.schema.unit.test.ts` `CHEC-75 accepts a card message of 200 characters, and not 201` | yes |
| C110 | `schedule-reserve.int.test.ts` `CHEC-76 says unavailable for a date of another weekday` | yes |
| C111 | `customer-data-step.int.test.ts` `CHEC-77 shows the empty cart` | yes |
| C112 | `purchase.int.test.ts` `CHEC-78 tries again with the same key when the answer is lost` | yes |
| C113 | `orders-route.int.test.ts` `CHEC-79 does not open an expired order again` | yes |
| C114 | `orders-expiry.int.test.ts` `CHEC-80 keeps the order of a time that was blocked, and still expires it` | yes |
| C115 | `orders-expiry.int.test.ts` `CHEC-53 CHEC-81 expires an order that was not paid and gives its places back` | yes |
| C116 | `orders-create.int.test.ts` `CHEC-82 writes the first status in the history, by the system` | yes |
| C117 | `orders-expiry-worker.int.test.ts` `CHEC-83 gives up on an expiry that keeps failing, and writes it down` | yes |
| C118 | `checkout-accessibility.int.test.ts` `CHEC-84 the step of the data is usable at %i px` | yes |
| C119 | `customer-data-step.int.test.ts` `CHEC-119 says below the button, simulated %s, what happens next` | yes |
| C120 | `payment.int.test.ts` `CHEC-120 asks who expired, simulated %s, if they paid %i time(s)` | yes |
| C121 | `customer-data-step.int.test.ts` `CHEC-121 promises the e-mail of the order only when it can arrive, simulated %s` | yes |

## Findings

| Finding | Evidence | Fix | Closed |
| --- | --- | --- | --- |
| High: a purchase that waits more than about 4 s on the database can keep places with no order, or save half of an order and answer 201 (CHEC-13, CHEC-14, CHEC-18) | `database.service.ts:30` (`query_timeout`, 2 s, client side only) and `place-order.ts:102`. See "The half saved purchase" below | give the server a `statement_timeout` or `lock_timeout` below the client one, or discard a connection that timed out; test with a row lock held for 6 s and compare reserved places with the orders | 3cce5c7 |
| Medium: the CHEC-63 test passes when the expired screen is decided by the browser clock | defect W3: 24 of 24 passed. The assertion runs before the next answer redraws the page; with a wait and one more 10 s turn after moving the clock, the same test fails with the defect and passes without it | move the clock past the end, let the page ask and redraw, then assert that the title is absent | e4a523a |
| Medium: three criteria have no proof line at HEAD (CHEC-101, CHEC-55, CHEC-38) | `proofs.md`: "no test ran" for C47, C85 and C64 | add the tests of CHEC-101 and CHEC-55 under their IDs; add an integration test for CHEC-38 or point its check to the unit run | e9bc734 |
| Medium: the tests named by CHEC-18, CHEC-24, CHEC-52, CHEC-65, CHEC-91 and CHEC-106 assert something else or less than the criterion | rows marked `no` above; for CHEC-91 and CHEC-65 the named tests stayed green with data or cart erased (W8, W9) | assert in each named test the value the criterion fixes | e9bc734 (CHEC-18, CHEC-24, CHEC-106), e4a523a (CHEC-52, CHEC-65, CHEC-91) |
| Low: no test holds the city in the ready address (CHEC-07) | defect W7: `isReadyAddress` without `city`, 18 unit and 64 browser tests passed | add the case of a CEP without a city | e4a523a |
| Low: when a product left the sale and another price or the fee changed, only the product is told, and the "total sem ele" already uses the new values (CHEC-95, RN-28) | `create-order.ts` `refuseChanges`; request: Buquê off sale, Cesta 89,90 seen and 99,90 now, fee 18,00 seen and 25,00 now: the 409 carries only `unavailable` and `totalCents` 12490. Nothing is charged: the next tap shows the changes | send and show the changes together with the products off sale, or decide that one refusal at a time is wanted | decided, no code change: one refusal at a time, as the contract of `design.md` says since 287ff2a (with both, the answer is `PRODUCT_UNAVAILABLE`) |
| Low: the guard against a late answer bringing the wait back has no test | defect W5 in `use-payment.ts`: 24 of 24 passed | answer `expired` and then an older `pending_payment`, and assert the screen stays | e4a523a |

### The half saved purchase

The client gives up on a query after 2 s, but the statement keeps running in PostgreSQL. When it
is still running 2 s later, the `ROLLBACK` also times out while waiting in the queue and is never
sent. The connection goes back to the pool inside the transaction, and the next work that uses it
commits what was left. Seen at HEAD:

1. Row lock on the record of the time (`SELECT 1 FROM capacity_slots FOR UPDATE`) held for 6 s
   while a purchase of 2 arrangements arrives. Expected: 503 and nothing kept. Got: 503, then 4
   reserved places for orders that add up to 2. The 2 extra places stay.
2. The same with the order counter of the store: the same result.
3. A lock on `order_items`, `order_links` or `outbox_messages` for 6 s. Got: **201** with a page of
   payment, and the order saved without what comes after the blocked statement: without history,
   link or expiry task, so its places never come back. The PostgreSQL log shows the `BEGIN` of the
   next query on the same session with "there is already a transaction in progress", followed by
   the `COMMIT` of the half order. The fallback that looks for an order already made
   (`place-order.ts`) reads it inside that open transaction and takes it as saved.
4. Locks of 3 s: 503 and nothing kept. Limiting the CPU of the database, 22 rounds of 50
   purchases, did not leave places behind.

The client timeout is older than this feature and serves every write of the api. Only the creation
of an order was exercised.

## Round 2, at 0d4fe5e

- The row lock and table lock reproductions of the High finding, run again (9 cases): every late
  purchase that did not end in time answered 503, no connection stayed in a transaction, and places
  always equalled what the orders add up to.
- With the line `pool.on('release', ...)` removed, the 5 tests of
  `database-stuck-statement.int.test.ts` failed and the reproductions showed places kept with no
  order and half saved orders again. The line was put back.
- W3, W5 and W7 planted again: each one is now caught by 1 test.
- Expiry asked 5 minutes early: `CHEC-55` failed.
- The screens did not change (`git diff d334dfe --stat -- apps/web/src` is empty).

The sections below describe round 1, at d334dfe.

## Planted defects

One at a time, each file restored after the run.

| # | Defect | Result |
| --- | --- | --- |
| S1 | no check that the purchase fits | caught, 14 tests failed |
| S3 | check read apart from the write | caught, 4 failed |
| S8 | no minimum lead time | caught, 3 failed |
| S15 | gives back more than reserved | caught, 1 failed |
| E1 | expiry without locking the order | caught, 4 failed |
| E2 | expiry without reading the status | caught, 3 failed |
| E3 | provider not asked before expiring | caught, 4 failed |
| E4 | expires although a new page was saved | caught, 2 failed |
| E5 | places given back twice | caught, 2 failed |
| E7 | provider down counts as paid | caught, 2 failed |
| W1 | a new key on every tap | caught, 2 failed |
| W2 | second send without another tap | caught, 1 failed |
| W3 | expired screen by the browser clock | **survived** |
| W4 | key kept after `ORDER_EXPIRED` | caught, 1 failed |
| W5 | a late answer brings the wait back | **survived** |
| W6 | button not locked while sending | caught, 1 failed |
| W7 | a CEP without a city counts as ready | **survived** |
| W8 | data and cart erased when the order is made | passed the tests of the step, caught by the journey (3 failed) |
| W9 | cart erased on the expired screen | passed the tests of the payment page, caught by the journey (1 failed) |

### Lista completa da reserva (AD-054)

Plantados por quem implementou, um de cada vez, com o arquivo restaurado depois. Os 18 foram pegos.
S1, S3, S8 e S15, acima, repetem quatro deles de forma independente. Os de 1 a 15 e o 18 são no SQL
de `slot.repository.ts`.

| # | Defeito | Testes que pegaram (exemplo) | Falhas |
| --- | --- | --- | --- |
| 1 | Não confere se cabe | CHEC-15/16 (3 rodadas), AGEN-97 | 11 |
| 2 | `<` no lugar de `<=` nas vagas | CHEC-15/16, AGEN-87 | 13 |
| 3 | Confere em leitura separada da gravação | CHEC-15/16 (3 rodadas), AGEN-97 | 4 |
| 4 | Ocupa 1 vaga por compra, não por arranjo | CHEC-13, AGEN-87 | 10 |
| 5 | Não olha o horário pedido | AGEN-87, CHEC-93 | 2 |
| 6 | Não olha a data pedida | AGEN-87, AGEN-88 | 3 |
| 7 | Vende horário bloqueado | AGEN-36, CHEC-19 | 2 |
| 8 | Sem a antecedência mínima | AGEN-96, AGEN-50 | 3 |
| 9 | Antecedência exata recusada | AGEN-96, AGEN-50 | 3 |
| 10 | Sem o limite de dias futuros | AGEN-88 | 3 |
| 11 | Último dia do limite recusado | AGEN-88, CHEC-19 | 2 |
| 12 | Vende em data fechada | AGEN-42, CHEC-19 | 2 |
| 13 | Cria registro em outro dia da semana | AGEN-98, CHEC-76 | 2 |
| 14 | Cria registro de horário removido | AGEN-98 | 1 |
| 15 | Devolve mais do que está ocupado | AGEN-102 | 1 |
| 16 | `reservations.ts`: não entra na fila da semana | AGEN-40, AGEN-85, AGEN-86 (2) | 4 |
| 17 | `create-order.ts`: prazo da reserva de 30 min | CHEC-13 (2) | 2 |
| 18 | Ocupa vaga sem filtrar a loja | AGEN-100 (sem RLS) | 1 |

## Own examples that held

- Dispute of 50 purchases for 10 places: 60 rounds (30 idle, 30 with the CPU loaded), always 10
  accepted and 40 `SLOT_FULL`.
- With a slow database the same dispute answers 503 `SERVICE_UNAVAILABLE` to many, and a few 500
  `INTERNAL_ERROR` at the slowest, in place of 409: a likely cause of a failure of
  `orders-dispute` on a busy machine. Places stayed right in those rounds.
- 20 expiries and repetitions at once of a late order without a page: all 409, places given once.
  Four rounds of buying and expiring together never broke reserved = ordered.
- Page minutes at 0, 1 ms, 4 min, 5 min minus 1 ms, 5 min, 5 min plus 1 ms and 19 min: 15, 14,
  11, 10, 10, refused, refused.
- Other store: product, time, mixed cart and key. 404 or independent orders, nothing crossed.
- Key: store off the air, at the limit of attempts, double click on the 10th attempt, other data.
- No name, e-mail, phone, address or token in the api logs of these requests; no token in
  `Referer`; bodies with a null character, broken JSON or huge numbers never gave 500.
- Browser: clock years behind or ahead does not change the countdown; times follow the time zone of
  the store; an order without a page shows no timer; the second tap sends the values on screen,
  also after a reload; nothing escapes at 320 px with 120 character names.

## Observations, not findings

- The web log writes the token when the api is down and the address was altered by hand
  (`/api/v1/Order-links/...` or `order%2Dlinks`). The app never builds these.
- A provider that answers after the 10 s limit leaves a page that nobody cancels. For
  `pagamento-asaas`.
- Already known: smaller title on the expired screen and on the day of the time choice; `full`
  boxes open and status "Pending" in the spec; the countdown starts at 14 min by the formula of the
  design; the limit of purchases lives in memory.
