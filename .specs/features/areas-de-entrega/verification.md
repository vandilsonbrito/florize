# Áreas de entrega verification

**Verdict**: PASS
**Round**: 2
**Proofs**: `proofs.md` at a56c359
**Verifier**: independent session (author != verifier)

Commit verificado: `a56c359` (topo de `feat/areas-web`), sobre a base `5981016`. A rodada 1 foi em `9916c59`.

Os três achados da rodada 1, todos de gravidade baixa, estão fechados. Não apareceu achado novo. Cadastro, cruzamento de faixas, publicação sob disputa, isolamento entre lojas, endereço de retirada e taxa não falharam em nenhum ataque.

## Como as provas rodaram

`check_proofs.py` com o escopo da feature (16 arquivos, 271 testes, mais build, typecheck, ESLint e Prettier, sem uma pasta local, fora do Git). A suíte inteira não rodou aqui: ela roda no CI.

## Checks

| Check | Test | Holds |
| --- | --- | --- |
| C1 | foto `painel-06-areas-de-entrega` (screens.md) | yes |
| C2 | `delivery-areas.int.test.ts` `AREA-02 AREA-04 AREA-63 creates an area in the store of the session, turned on`; `area-form.int.test.ts` `AREA-02 opens from "Nova área" with name, first and last CEP and fee` | yes |
| C3 | `area-form.int.test.ts` `AREA-03 opens "Editar" with the values of the area, and saves the change`; `area-form.int.test.ts` `AREA-03 has no form for an area that the store does not have` | yes |
| C4 | `delivery-areas.int.test.ts` `AREA-02 AREA-04 AREA-63 creates an area in the store of the session, turned on`; `delivery-areas.int.test.ts` `AREA-04 refuses %s with %s and saves nothing` | yes |
| C5 | `area-form.int.test.ts` `AREA-05 leaves %s without changing anything` | yes |
| C6 | `delivery-areas-switch.int.test.ts` `AREA-06 AREA-07 turns an area off and on again, and accepts the same state twice`; `delivery-areas-switch.int.test.ts` `AREA-06 turns an area of a published store off when it has %s` | yes |
| C7 | `delivery-areas-switch.int.test.ts` `AREA-06 AREA-07 turns an area off and on again, and accepts the same state twice`; `delivery-lookup.int.test.ts` `AREA-06 AREA-07 follows the switch of an area from the next question` | yes |
| C8 | `delivery-areas-switch.int.test.ts` `AREA-08 refuses to turn on a range that now crosses another, and says which one`; `delivery-areas-tables.int.test.ts` `AREA-08 refuses two ranges of a store that cross while both are on` | yes |
| C9 | `delivery-areas.int.test.ts` `AREA-09 accepts exactly one of two crossing areas sent at the same time` | yes |
| C10 | `delivery-areas-tables.int.test.ts` `AREA-10 accepts a range that starts right after the end of another`; `delivery-areas.int.test.ts` `AREA-10 accepts a range that starts right after the end of another` | yes |
| C11 | `delivery-areas-tables.int.test.ts` `AREA-11 accepts a range that crosses one turned off, or while turned off`; `delivery-areas.int.test.ts` `AREA-11 lets an area turned off cross the others, when saved or edited` | yes |
| C12 | `area-form.int.test.ts` `AREA-12 asks for the 8 numbers in "%s"` | yes |
| C13 | `delivery-areas-tables.int.test.ts` `AREA-48 accepts a range of one CEP, and AREA-13 refuses one that ends before it starts`; `area-form.int.test.ts` `AREA-13 asks for a last CEP that is not before the first` | yes |
| C14 | `area-form.int.test.ts` `AREA-14 asks for the name instead of "%s"` | yes |
| C15 | `delivery-areas-tables.int.test.ts` `AREA-15 keeps a fee from zero to 99999 cents`; `area-form.int.test.ts` `AREA-15 refuses the fee "%s" in its field` | yes |
| C16 | `area-form.int.test.ts` `AREA-04 AREA-16 saves the area, with the fee in cents, and shows it in the list` | yes |
| C17 | `delivery-areas-access.int.test.ts` `AREA-17 changes only the areas when an area is edited or turned off` | yes |
| C18 | `delivery-areas-switch.int.test.ts` `AREA-59 refuses to turn off the last way a published store has, and changes nothing`; `delivery-areas-switch.int.test.ts` `AREA-59 keeps one area on when the last two are turned off at the same time` | yes |
| C19 | `delivery-areas-tables.int.test.ts` `AREA-60 keeps a name of 1 to 60 characters`; `area-form.int.test.ts` `AREA-60 says that the limit of the name is 60` | yes |
| C20 | `delivery-areas.int.test.ts` `AREA-61 AREA-62 saves a name of 60 characters, the highest fee and no fee` | yes |
| C21 | `delivery-areas.int.test.ts` `AREA-61 AREA-62 saves a name of 60 characters, the highest fee and no fee` | yes |
| C22 | `delivery-areas.int.test.ts` `AREA-02 AREA-04 AREA-63 creates an area in the store of the session, turned on` | yes |
| C23 | `delivery-areas-tables.int.test.ts` `AREA-64 does not let the application run: %s`; `delivery-areas.int.test.ts` `AREA-01 AREA-64 lists every area in the order of registration, even after an edit` | yes |
| C24 | `delivery-areas.int.test.ts` `AREA-65 keeps all the data of the last of two edits` | yes |
| C25 | `delivery-areas.int.test.ts` `AREA-75 keeps an area turned off when its data is saved` | yes |
| C26 | `area-form.int.test.ts` `AREA-76 asks for a comma before the cents` | yes |
| C27 | `delivery-lookup.int.test.ts` `AREA-18 AREA-20 gives the panel and the storefront the same answer for each CEP` | yes |
| C28 | `delivery-lookup.int.test.ts` `AREA-19 does not offer a pickup that is turned off`; `delivery-lookup.int.test.ts` `AREA-19 does not offer a pickup without an address` | yes |
| C29 | `delivery-lookup.int.test.ts` `AREA-18 AREA-20 gives the panel and the storefront the same answer for each CEP`; `delivery-areas-journey.int.test.ts` `AREA-04 AREA-20 AREA-29 AREA-59 AREA-73 registers, tests, turns off and publishes with delivery only` | yes |
| C30 | `delivery-lookup.int.test.ts` `AREA-21 answers from the areas of the store, asking no other service` | yes |
| C31 | `delivery-lookup.int.test.ts` `AREA-22 AREA-38 answers each store by its own areas`; `delivery-pickup.int.test.ts` `AREA-22 reads and changes only the store of the session` | yes |
| C32 | `delivery-lookup.int.test.ts` `AREA-23 answers the same 404 for a store that is not published or does not exist` | yes |
| C33 | `delivery-lookup.int.test.ts` `AREA-24 AREA-25 refuses the CEP "%s" instead of saying it is not served` | yes |
| C34 | `delivery-lookup.int.test.ts` `AREA-24 AREA-25 refuses the CEP "%s" instead of saying it is not served`; `delivery-lookup.int.test.ts` `AREA-25 reads a CEP with a hyphen and spaces around` | yes |
| C35 | `delivery-lookup.int.test.ts` `AREA-26 tells the public only about the CEP it asked` | yes |
| C36 | `delivery-pickup.int.test.ts` `AREA-27 AREA-28 shows the saved address, and turns the pickup off and on`; `pickup-card.int.test.ts` `AREA-27 shows the saved address and the switch with its position` | yes |
| C37 | `delivery-lookup.int.test.ts` `AREA-28 AREA-29 follows the pickup switch from the next question`; `delivery-pickup.int.test.ts` `AREA-27 AREA-28 shows the saved address, and turns the pickup off and on` | yes |
| C38 | `delivery-lookup.int.test.ts` `AREA-28 AREA-29 follows the pickup switch from the next question`; `delivery-areas-journey.int.test.ts` `AREA-04 AREA-20 AREA-29 AREA-59 AREA-73 registers, tests, turns off and publishes with delivery only` | yes |
| C39 | `delivery-areas-publication.int.test.ts` `AREA-30 publishes a store that only delivers`; `delivery-areas-publication.int.test.ts` `AREA-30 saves the settings of a published store that only delivers` | yes |
| C40 | `delivery-areas-access.int.test.ts` `AREA-31 changes only the store when the pickup is turned off` | yes |
| C41 | `pickup-card.int.test.ts` `AREA-32 says that the address is missing, and leads to the settings`; `pickup-card.int.test.ts` `AREA-32 says nothing is missing when there is an address` | yes |
| C42 | `delivery-areas-tables.int.test.ts` `AREA-33 a new store offers pickup, and the application may turn it off`; `delivery-pickup.int.test.ts` `AREA-33 starts a new store with the pickup on and no address` | yes |
| C43 | `delivery-pickup.int.test.ts` `AREA-66 refuses to turn off the only way a published store has`; `pickup-card.int.test.ts` `AREA-66 keeps on the only way to receive of a published store, and says why` | yes |
| C44 | `delivery-pickup.int.test.ts` `AREA-67 refuses to turn on the pickup of a published store without an address`; `pickup-card.int.test.ts` `AREA-67 keeps off a pickup without address, and links to the settings` | yes |
| C45 | `delivery-pickup.int.test.ts` `AREA-68 turns the pickup on without an address in a store that is not published` | yes |
| C46 | `delivery-areas-access.int.test.ts` `AREA-69 turns off the pickup or the last area of a published store, never both`; `delivery-areas-access.int.test.ts` `AREA-69 refuses the pickup switch that waited for the last area to go off` | yes |
| C47 | `delivery-areas-access.int.test.ts` `AREA-70 turns the pickup on or erases its address, never both`; `delivery-areas-access.int.test.ts` `AREA-70 refuses to turn on the pickup that waited for the address to be erased` | yes |
| C48 | `delivery-areas-access.int.test.ts` `AREA-71 publishes the store or turns off %s, never both`; `delivery-areas-access.int.test.ts` `AREA-71 refuses to turn off the pickup that waited for the publication` | yes |
| C49 | `storefront-store.int.test.ts` `AREA-73 shows the address while the pickup is on`; `delivery-areas-journey.int.test.ts` `AREA-04 AREA-20 AREA-29 AREA-59 AREA-73 registers, tests, turns off and publishes with delivery only` | yes |
| C50 | `storefront-store.int.test.ts` `AREA-74 VITR-67 keeps the address to itself while the pickup is off`; `storefront-store.int.test.ts` `AREA-74 answers no address for a store that saved none` | yes |
| C51 | `pickup-card.int.test.ts` `AREA-77 says that the address appears on the page of the store` | yes |
| C52 | `area-form.int.test.ts` `AREA-34 closes %s to the staff`; `areas.int.test.ts` `AREA-34 closes the areas to the staff, without reading them` | yes |
| C53 | `delivery-areas-access.int.test.ts` `AREA-35 answers 403 to staff on every route, whatever the area` | yes |
| C54 | `delivery-areas-access.int.test.ts` `AREA-36 answers 401 to who is not signed in, on every route` | yes |
| C55 | `delivery-areas-access.int.test.ts` `AREA-37 answers 404 for an area of another store on every route with its id`; `delivery-areas-switch.int.test.ts` `AREA-37 answers 404 for the area of another store, like for none` | yes |
| C56 | `delivery-areas-tables.int.test.ts` `AREA-38 accepts the same range in two stores`; `delivery-areas.int.test.ts` `AREA-38 accepts the same range and the same id in two stores` | yes |
| C57 | `delivery-areas-access.int.test.ts` `AREA-72 answers 403 to a revoked owner before looking for the area` | yes |
| C58 | `cep-test.int.test.ts` `AREA-39 AREA-40 asks on the eighth number, and shows the area and the fee` | yes |
| C59 | `cep-test.int.test.ts` `AREA-39 AREA-40 asks on the eighth number, and shows the area and the fee` | yes |
| C60 | `cep-test.int.test.ts` `AREA-41 offers the pickup for a CEP that is not served` | yes |
| C61 | `cep-test.int.test.ts` `AREA-42 says nothing about a pickup that is %s` | yes |
| C62 | `cep-test.int.test.ts` `AREA-43 shows nothing, and asks nothing, with less than 8 numbers`; `cep-test.int.test.ts` `AREA-43 removes the result when a number is deleted` | yes |
| C63 | `cep-test.int.test.ts` `AREA-44 shows only the result of the last CEP, when the first answers later` | yes |
| C64 | `cep-test.int.test.ts` `AREA-45 says that the test %s, and tries again` | yes |
| C65 | `cep-test.int.test.ts` `AREA-46 announces the result without moving the focus`; `delivery-areas-accessibility.int.test.ts` `AREA-58 AREA-46 registers, turns on and tests with the keyboard at %i px` | yes |
| C66 | `cep-test.int.test.ts` `AREA-78 asks again when an area is turned off and on`; `cep-test.int.test.ts` `AREA-78 asks again when the pickup is turned off` | yes |
| C67 | `cep-test.int.test.ts` `AREA-79 shows no result of a CEP that lost a number on the way` | yes |
| C68 | `delivery-areas.int.test.ts` `AREA-47 keeps the zeros of a CEP, and reads it with a hyphen or spaces`; `areas.int.test.ts` `AREA-47 shows the 8 numbers of a CEP that begins with zero` | yes |
| C69 | `delivery-areas-tables.int.test.ts` `AREA-48 accepts a range of one CEP, and AREA-13 refuses one that ends before it starts` | yes |
| C70 | `areas.int.test.ts` `AREA-49 says that there is no area, and offers a new one`; `cep-test.int.test.ts` `AREA-49 stays, with the pickup, when the store has no area` | yes |
| C71 | `areas.int.test.ts` `AREA-50 shows the loading blocks, and no empty list, while the areas come` | yes |
| C72 | `areas.int.test.ts` `AREA-51 says that the areas did not load, and tries again` | yes |
| C73 | `areas.int.test.ts` `AREA-52 turns the switch back when the change %s`; `pickup-card.int.test.ts` `AREA-52 turns the switch back when the change %s` | yes |
| C74 | `area-form.int.test.ts` `AREA-53 keeps what was typed when the save fails, and says that nothing was saved` | yes |
| C75 | `delivery-areas.int.test.ts` `AREA-54 keeps one area, with the data of the last sending, when the id comes again`; `delivery-areas.int.test.ts` `AREA-54 keeps one area after a double click` | yes |
| C76 | `areas.int.test.ts` `AREA-55 scrolls the table in its own space, and never the page`; `areas.int.test.ts` `AREA-55 keeps each CEP in one line, with a name that has no space to break at` | yes |
| C77 | `delivery-areas.int.test.ts` `AREA-56 gives at most 100 areas in one answer`; `areas.int.test.ts` `AREA-56 shows all of more than 100 areas, read 100 at a time` | yes |
| C78 | `proxy.int.test.ts` `AREA-57 keeps the CEP %s out of the log with the api down`; `delivery-areas-access.int.test.ts` `AREA-57 logs who created or edited an area, with the id of the request` | yes |
| C79 | `cep-test.int.test.ts` `AREA-58 works by keyboard in a narrow window`; `delivery-areas-accessibility.int.test.ts` `AREA-58 has no axe violation in the list at %i px` | yes |
| C80 | `store-settings.int.test.ts` `AREA-80 tells who only delivers how to publish, also next to an error` | yes |

## Findings

| Finding | Evidence | Fix | Closed |
| --- | --- | --- | --- |
| 1. Baixa (AREA-57). Com a api fora do ar, a web grava o CEP no log quando o endereço é escrito de outro jeito | `apps/web/src/proxy.ts:7-8` e `:40`. Passos: subir a web com `API_URL` numa porta sem ninguém; pedir `/api/v1/STORES/loja/delivery?cep=80420123`. Esperado: 503 e nenhum CEP na saída. Obtido: 500 e o CEP na saída. Também vazam `/stores/loja/Delivery`, `/api/V1/...`, `%64elivery`, `delivery%2F`, `stores%2Floja%2Fdelivery`, `areas/LOOKUP`, `areas%2Flookup` e `look%75p`. Com a api no ar, as formas em maiúsculas respondem 200, ou seja, são endereços que funcionam. A tela nunca os gera | Encaminhar também todo pedido com o parâmetro `cep` (`request.nextUrl.searchParams.has('cep')`), e testar uma forma em maiúsculas | `949f21c` - C78 (`proxy.int`, maiúsculas e letra codificada) |
| 2. Baixa (AREA-14). Nome só com caracteres invisíveis (como U+200B) passa na tela, a api recusa e a mensagem não aparece no campo | `apps/web/src/app/painel/areas/read-area-form.ts:35` usa só `trim`; `use-save-area.ts:54` não lê os campos da recusa. Passos: "Nova área", colar dois U+200B no nome, preencher o resto, salvar. Esperado: o campo diz o que falta. Obtido (pela leitura do código e pela resposta real da api, 422 `name REQUIRED`): aviso geral "Confira os dados e tente de novo." (`lib/error-messages.ts:9`). Nada é gravado | A mesma regra de caractere visível da api em `checkName` | `1569a79` - C14 (`read-area-form.unit.test.ts`) |
| 3. Baixa (teste instável, AREA-64). O teste da ordem de cadastro falhou uma vez | `apps/api/test/delivery-areas.int.test.ts`, `AREA-01 AREA-64 lists every area...`: falhou em 1 rodada (com uma quebra que não toca na ordem) e passou em todas as outras, inclusive 8 repetições seguidas. A mensagem do erro não foi guardada. Causa provável, não confirmada: duas áreas nascem pela rota e a terceira por SQL direto, e os dois `created_at` podem vir de relógios diferentes (processo e contêiner) | Criar a terceira também pela rota, ou gravar `created_at` explícito | `fba6283` - C23 (as três áreas nascem pela rota) |

## Rodada 2

- Commits lidos: `949f21c`, `1569a79`, `fba6283`, `b7c115f`.
- CEP no log, com a api fora do ar: 24 formas do caminho (maiúsculas, `%2F`, `%64`, `%75`, barra no fim, barras dobradas) e o nome do parâmetro codificado (`%63ep`): nenhum CEP na saída.
- Correções desfeitas de propósito: sem `searchParams.has('cep')`, 4 testes caem; nome conferido só com `trim`, 1 cai.
- Frase de Configurações a 320 e 1280 px: abaixo do campo "Endereço para retirada", inteira, sem rolagem horizontal. Aprovada.

Observação, sem contar no veredito: `?CEP=` (nome em maiúsculas) ainda vai para o log com a api fora do ar. A api recusa esse nome (lê só `cep`) e a tela nunca o gera.

## Ataques próprios (testes descartáveis, não commitados)

- Loja publicada com duas áreas: desligar as duas e a retirada ao mesmo tempo, 40 rodadas: sempre duas mudanças aceitas e uma recusada, nunca sem forma de receber. Publicar contra os dois desligamentos, 40 rodadas: idem.
- Criar, editar e ligar faixas que se cruzam ao mesmo tempo, 40 rodadas: sempre uma só com o CEP, sem 500.
- Faixas que se encostam, de um CEP só, `00000000`, `01001-000`, `99999999`: como na spec.
- Taxa `1e1`, `999,99`, `1.000,00`, `0,001`, `-1`, `18,`, `,5`, `18.00`, e por api `99999.0000001`, `1e300`, texto: recusas e aceites corretos. Nome com NUL, 60 e 61 emojis: sem 500.
- Loja B: ler, editar, ligar, desligar, id repetido, mensagem de cruzamento, teste de CEP e retirada não mostram nem mudam nada dela. Loja não publicada e inexistente: o mesmo 404, byte a byte.
- Retirada desligada: o endereço some do perfil, dos produtos e da consulta.
- Log da api com o CEP em dez formas de endereço: nenhum CEP.

## Quebras de propósito (desfeitas)

| Quebra | Resultado |
| --- | --- |
| Trava da loja sem `FOR UPDATE` | 12 testes caem |
| Desligar área sem conferir a publicação | 5 caem |
| Filtro de loja fora das consultas, com o RLS no lugar | nenhum cai: o RLS segura sozinho (esperado) |
| RLS da tabela aberto | `AREA-37 separates the areas of two stores` cai |
| Endereço público com a retirada desligada | 1 cai (AREA-74) |
| Retirada oferecida sem endereço | 1 cai (AREA-19) |
| Último CEP fora da faixa | 1 cai (AREA-18) |
| Faixa aberta no fim, no banco | 6 caem |
| `PRIVATE_PATHS` sem a consulta pública | 1 cai (AREA-57) |
| `PRIVATE_PATHS` sem a consulta do painel | 1 cai (AREA-57) |
| Resposta atrasada do teste de CEP aparece | 2 caem (AREA-44, AREA-79) |

## Não contam como achado novo

- `AREA_OVERLAP` sem `details` quando a outra área muda no mesmo instante.
- Publicar só com entrega exige desligar a retirada, e Configurações não avisa.
- Caixas `full` abertas e status "Pending" na spec.

## Fora da feature

Um endereço de retirada feito só de caracteres invisíveis é salvo e conta como endereço (`apps/api/src/tenants/store-settings.schema.ts:27`, `optionalText`). Vem de `configuracao-da-loja`. O rodapé passa a mostrar o ícone sem texto.

## Não testado

Suíte inteira (CI); Safari, Firefox e aparelho real; leitor de tela de verdade; o proxy da AWS; a jornada manual com os serviços no ar (a jornada automática com tudo real passou).
