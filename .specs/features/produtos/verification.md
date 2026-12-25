# Produtos verification

**Verdict**: PASS
**Proofs**: `proofs.md` at 112343d
**Verifier**: independent agent (author != verifier)

## Checks

"yes" quer dizer que o teste falharia se a afirmação fosse falsa. "api" e "banco" são `apps/api/test/`, "tela" é `apps/web/test/`, "unidade" é o teste ao lado do código, "ambiente" é `scripts/test/` e "foto" é a imagem em `captures/`, julgada em `screens.md`.

| Check | Test | Holds |
| --- | --- | --- |
| C1 | foto `painel-04b-produto-formulario.running.png`; tela `product-form` `PROD-01 opens the form filled with what is saved` | yes |
| C2 | tela `product-form` `PROD-02 PROD-67 opens the same form empty and on sale for a new product` | yes |
| C3 | api `products-create` `PROD-03 creates one product in the store of the session, on sale with its photo`; tela `product-form` `PROD-03 PROD-11 creates one product and shows it in the list` | yes |
| C4 | api `products-edit` `PROD-04 PROD-13 saves the new data, and changes no other row`; tela `product-form` `PROD-04 PROD-72 saves all the data of the form, and the list shows it` | yes |
| C5 | tela `product-form` `PROD-05 leaves with "Cancelar" without changing anything` | yes |
| C6 | api `products-edit` `PROD-06 applies the switch of the form with the save`; tela `product-form` `PROD-06 PROD-39 sends the switch only when saving, and only if it was touched` | yes |
| C7 | tela `product-form` `PROD-07 PROD-08 shows "Salvando" and sends once, however many clicks` | yes |
| C8 | api `products-create` `PROD-08 keeps one product when the same id is sent twice at the same time`; api `products-create` `PROD-08 keeps one product, with the last data, when the same id is sent twice`; tela `product-form` `PROD-08 PROD-12 keeps what was typed after a failure, and tries with the same id`; tela `product-form` `PROD-08 PROD-67 puts on sale a new product whose first answer was lost` | yes |
| C9 | unidade `product.schemas` `PROD-09 refuses a name that is missing, empty or only spaces`; tela `product-form` `%s does not save and says how to fix the %s "%s"` | yes |
| C10 | unidade `product.schemas` `PROD-10 refuses the price %s`; banco `products-tables` `PROD-10 refuses the values outside %s`; tela `product-form` `%s does not save and says how to fix the %s "%s"`; unidade `price` `PROD-10 refuses "%s"` | yes |
| C11 | api `products-create` `PROD-03 creates one product in the store of the session, on sale with its photo`; unidade `price` `PROD-11 reads "%s" as %i cents` | yes |
| C12 | api `products-create` `PROD-25 answers 503 and saves nothing while the storage does not answer`; tela `product-form` `PROD-12 says that nothing was saved after a %i` | yes |
| C13 | api `products-edit` `PROD-04 PROD-13 saves the new data, and changes no other row` | yes |
| C14 | api `products-create` `PROD-67 starts a new product as available, unless the switch was turned off`; tela `product-form` `PROD-02 PROD-67 opens the same form empty and on sale for a new product` | yes |
| C15 | unidade `product.schemas` `PROD-68 refuses a name of 81 characters`; tela `product-form` `%s does not save and says how to fix the %s "%s"` | yes |
| C16 | unidade `product.schemas` `PROD-69 refuses a description of 1001 characters`; tela `product-form` `%s does not save and says how to fix the %s "%s"` | yes |
| C17 | unidade `product.schemas` `PROD-70 accepts the limits of the name, the description and the price`; banco `products-tables` `PROD-70 accepts the values at the limit of %s` | yes |
| C18 | api `products-create` `PROD-71 accepts two products of the same name` | yes |
| C19 | api `products-edit` `PROD-72 keeps the data and the photos of the last save`; api `products-edit` `PROD-72 never mixes two saves made at the same time` | yes |
| C20 | api `products-create` `PROD-81 saves an empty description as none` | yes |
| C21 | tela `product-photos` `PROD-14 sends each chosen file, with its name and percentage`; arrastar: `photo-upload` `DSYS-107 takes, only once, a file dropped in any place of the component` | yes |
| C22 | tela `product-photos` `PROD-15 keeps the order of the choice, even when the last one arrives first` | yes |
| C23 | tela `product-photos` `PROD-16 PROD-17 PROD-18 marks the first one, and the next when it is removed` | yes |
| C24 | tela `product-photos` `PROD-16 PROD-17 PROD-18 marks the first one, and the next when it is removed` | yes |
| C25 | tela `product-photos` `PROD-16 PROD-17 PROD-18 marks the first one, and the next when it is removed` | yes |
| C26 | api `photos` `PROD-19 authorizes %s of 10 MB`; api `photo-storage` `PROD-19 accepts the authorized upload of a file of 10 MB`; tela `product-photos` `PROD-19 sends a file of exactly 10 MB` | yes |
| C27 | api `photos` `PROD-20 refuses a file of one byte more than 10 MB`; tela `product-photos` `PROD-20 refuses a file of more than 10 MB, and sends nothing of it` | yes |
| C28 | api `photos` `PROD-21 refuses the type "%s"`; tela `product-photos` `PROD-21 PROD-22 PROD-24 sends the others of a group with refused files` | yes |
| C29 | api `products-create` `PROD-22 refuses %s, saving nothing`; api `products-edit` `PROD-22 refuses %s on a saved product, changing nothing` | yes |
| C30 | unidade `product.schemas` `PROD-23 accepts 6 photos, and refuses 7`; tela `product-photos` `PROD-23 takes only up to 6, and names the files left out` | yes |
| C31 | tela `product-photos` `PROD-21 PROD-22 PROD-24 sends the others of a group with refused files` | yes |
| C32 | api `products-create` `PROD-25 answers 503 and saves nothing while the storage does not answer`; tela `product-photos` `PROD-25 says which file failed when %s, and sends it again`; tela `product-photos` `PROD-25 PROD-26 gives up an upload that stopped for one minute`; tela `product-photos` `PROD-25 PROD-26 keeps an upload that moves, however long it takes` | yes |
| C33 | tela `product-form` `PROD-26 does not save while a photo is on the way, and says so`; tela `product-photos` `PROD-25 PROD-26 gives up an upload that stopped for one minute`; tela `product-photos` `PROD-25 PROD-26 keeps an upload that moves, however long it takes` | yes |
| C34 | api `photos` `PROD-27 lets owner send one file, to the path of the store of the session`; api `photos` `PROD-27 gives no authorization without a session, to staff or to who was removed` | yes |
| C35 | api `photo-storage` `PROD-28 refuses %s`; api `photo-storage` `PROD-28 refuses an authorization after its five minutes` | yes |
| C36 | api `products-list` `PROD-29 PROD-84 shows nothing of a photo sent and not saved, and keeps its file` | yes |
| C37 | api `products-create` `PROD-73 saves a product without photos as unavailable, with the switch %s`; tela `product-form` `PROD-73 says that a new product without a photo needs one to be on sale` | yes |
| C38 | api `products-edit` `PROD-74 takes a product off sale when its last photo is removed`; tela `product-form` `PROD-74 says that a product that lost the last photo needs one to come back` | yes |
| C39 | api `products-edit` `PROD-75 keeps off a product that gets a photo without the switch` | yes |
| C40 | api `products-create` `PROD-76 keeps the photos in the order sent, JPG and PNG`; tela `product-form` `PROD-15 PROD-76 saves the photos in the order they came, the new ones last` | yes |
| C41 | tela `prepare-photo` `PROD-82 reduces a turned photo to 1600 pixels, the right side up`; tela `prepare-photo` `PROD-82 keeps the format of a %s` | yes |
| C42 | tela `prepare-photo` `PROD-83 sends a photo of %i by %i as it is` | yes |
| C43 | api `products-edit` `PROD-84 takes a removed photo out of the answer, and keeps its file`; api `products-list` `PROD-29 PROD-84 shows nothing of a photo sent and not saved, and keeps its file` | yes |
| C44 | foto `painel-04a-produtos.running.png`; tela `products` `PROD-30 shows each product with price, photos, sale and edit` | yes |
| C45 | api `products-list` `PROD-31 counts the whole store whatever the search and the page`; tela `products` `PROD-31 counts the products of the store and the ones on sale` | yes |
| C46 | tela `products` `%s turns a product off before the answer: %s` | yes |
| C47 | api `products-availability` `PROD-33 PROD-34 lets %s turn a product off and on`; tela `products` `PROD-33 turns a product on, for the %s` | yes |
| C48 | api `products-availability` `PROD-33 PROD-34 lets %s turn a product off and on`; tela `products` `%s turns a product off before the answer: %s` | yes |
| C49 | api `products-list` `PROD-35 counts on sale only with the switch on, a photo and not archived` | yes |
| C50 | api `products-availability` `PROD-36 changes only the switch of that product` | yes |
| C51 | tela `products` `PROD-37 goes back and says that nothing was saved: %s` | yes |
| C52 | api `products-availability` `PROD-38 accepts the same request twice: %s` | yes |
| C53 | api `products-edit` `PROD-39 keeps off a product turned off while a save without the switch was on the way`; tela `product-form` `PROD-39 keeps what another person set while the form was open` | yes |
| C54 | api `products-availability` `PROD-77 refuses to turn on a product without photos, which stays off`; tela `products` `PROD-77 keeps a product without a photo off, and says why` | yes |
| C55 | api `products-availability` `PROD-78 waits for a save that holds the product before counting its photos` | yes |
| C56 | api `products-list` `PROD-79 repeats and loses nothing between pages of products of the same date` | yes |
| C57 | tela `products` `PROD-40 gives the staff the list without a way to create or edit` | yes |
| C58 | tela `product-form` `PROD-41 denies the staff at %s, without asking the api` | yes |
| C59 | api `products-access` `PROD-42 answers 403 to staff, whatever the product: $name` | yes |
| C60 | api `products-access` `PROD-43 answers 401 without a session: $name` | yes |
| C61 | api `products-access` `PROD-44 answers a product of another store as a missing one: $name` | yes |
| C62 | api `products-access` `PROD-45 changes only the store of the session, whatever the body says`; api `products-create` `PROD-45 ignores a store sent in the body` | yes |
| C63 | api `products-access` `PROD-80 answers 403 to who was removed, before looking for the product: $name` | yes |
| C64 | tela `product-archive` `PROD-46 names the product and the three effects, before archiving` | yes |
| C65 | api `products-archive` `PROD-47 takes the product out of the list, the search, the form and the counts`; tela `product-archive` `PROD-47 archives and goes back to the list without the product` | yes |
| C66 | tela `product-archive` `PROD-48 closes without archiving, with %s` | yes |
| C67 | api `products-list` `PROD-49 leaves archived products out of the list, the search and the counts` | yes |
| C68 | api `products-archive` `PROD-50 keeps the name, the price and the photos, and changes nothing else` | yes |
| C69 | api `products-archive` `PROD-51 refuses to edit, to create again and to turn on an archived product`; api `products-edit` `PROD-51 refuses a save that was on the way when the product was archived`; tela `product-form` `PROD-51 says that the product was archived, and offers the list`; tela `products` `PROD-51 says that the product was archived, and takes it from the list` | yes |
| C70 | api `products-archive` `PROD-52 answers success twice, and keeps the date of the first` | yes |
| C71 | api `products-list` `PROD-53 finds a name by any part of it, ignoring accents and upper case`; tela `products` `PROD-53 searches once, after a pause, from the first page` | yes |
| C72 | tela `products` `PROD-54 shows the whole list again, from the first page`; tela `products` `PROD-54 goes to the first page when the search is cleared on the second one` | yes |
| C73 | tela `products` `PROD-55 says what was not found, and offers to clear the search` | yes |
| C74 | api `products-list` `PROD-56 gives 20 products a page, from the newest to the oldest`; tela `products` `PROD-56 shows 20 products by page, with the previous and the next one` | yes |
| C75 | tela `products` `PROD-57 shows no pages with 20 products or less` | yes |
| C76 | api `products-list` `PROD-58 gives at most 100 products when 500 are asked` | yes |
| C77 | tela `products` `PROD-59 says that there is no product yet: %s` | yes |
| C78 | tela `products` `PROD-60 shows blocks in the shape of the table while loading` | yes |
| C79 | tela `products` `PROD-61 offers to try again when the list does not load` | yes |
| C80 | tela `products` `PROD-62 scrolls only the table in a narrow window` | yes |
| C81 | tela `products` `PROD-63 shows markup in a name as text` | yes |
| C82 | api `products-list` `PROD-64 gives each product its number of photos and the first one, or none`; tela `products` `PROD-64 keeps a neutral space for a product without a photo` | yes |
| C83 | api `products-access` `PROD-65 records each change with the correlation id, and nothing of the product`; api `photos` `PROD-65 records a refused photo with the correlation id and nothing of the file` | yes |
| C84 | tela `products-accessibility` `PROD-66 works from 320 to 960 px, with the keyboard and without axe violations` | yes |
| C85 | tela `product-form` `PROD-01 opens the form filled with what is saved` | yes |
| C86 | unidade `price` `PROD-11 reads "%s" as %i cents` | yes |
| C87 | ambiente `environment` `PROD-14 uploads a photo through the containers, and opens it from the list` | yes (lido; não rodei o ambiente) |

## Findings

| Finding | Evidence | Fix | Closed |
| --- | --- | --- | --- |
| F1, médio: nada provava que a edição recusa foto que não chegou ou não é imagem (PROD-22) | Conferir as fotos só na criação passava | Os três casos de recusa com `PUT` | `4811d94`: a quebra agora faz 4 testes falharem |
| F2, médio: nenhum teste cobria um salvamento que cruza com o arquivamento ou com o interruptor (PROD-51, PROD-39) | Tirar a segunda conferência de arquivado ou a trava passava | Segurar a linha, mudar e soltar | `252dad2`, `400fc85`: as duas quebras falham |
| F3, baixo: nada provava que a foto enviada e não salva fica fora da lista (PROD-29, PROD-84) | Os testes com PROD-29 afirmavam o endereço da foto | Enviar, não salvar, comparar a lista e o armazenamento | `e2df496` |
| F4, baixo: nenhuma prova da api juntava as três condições de "à venda" (PROD-35) | A linha citada era o teste do banco sobre arquivado | Um teste com os três casos | `dfa0ee9`: contar o desligado ou o sem foto faz o teste falhar |
| F5, baixo: o teste citado para a ordem passava com a lista invertida (PROD-79) | Com `createdAt` crescente, passava | Afirmar a ordem por data, com e sem busca | `4ad74b1`: a quebra faz o teste falhar |
| F6, baixo (produto): nova tentativa depois de a resposta se perder deixava o produto desligado (PROD-08, PROD-67) | Produto novo salvo sem foto, resposta perdida, foto enviada e novo salvamento | Produto novo sempre manda o interruptor | `dcb3110`: refeito pela tela, o produto fica à venda; desfazendo, 2 testes da tela falham |
| F7, baixo (produto): dois salvamentos que trocam fotos entre dois produtos respondem 500 | Só com pedido montado à mão; nada é gravado errado | Aceitar como limite | `880a1e1`: registrado nos riscos do design |
| F8, baixo: nada notava a conferência da foto dentro da transação | Mover a chamada passava | Provar que não há transação aberta com o armazenamento parado | `5b7d19f`: a quebra faz o teste falhar |
| F9, baixo: nenhum teste limpa a busca estando em outra página (PROD-54) | `apps/web/test/products.int.test.ts`, teste `PROD-54`, começa na única página da busca. Fazendo `apps/web/src/app/painel/produtos/product-search.tsx` manter a página ao limpar, os 34 testes passam. Hoje o produto está certo | Começar o teste na segunda página de um resultado com mais de 20 | `2bc2401`: mantendo a página ao limpar, o teste novo falha |
| F10, médio (produto): com o armazenamento sem responder, o envio fica em 0% por 5 minutos e não dá para desistir só da foto (PROD-25, PROD-26) | 1. "Novo produto"; preencher. 2. Parar o armazenamento sem fechar as conexões. 3. Enviar uma foto. Esperado: entender o que houve e poder tirar a foto. Obtido: "Enviando foto.jpg, 0%" e "Aguarde o envio das fotos para salvar.", sem botão para a foto (`apps/web/src/components/photo-upload/photo-upload.tsx:117`); a saída é "Cancelar", que perde o digitado, ou esperar o limite de `upload-photo.ts:6`. Depois dele a tela explica e oferece "Tentar de novo", e o salvamento é liberado | Decisão de produto: um botão para desistir do envio, um aviso quando a porcentagem não anda, ou um limite menor | `8eaf2eb`: com o armazenamento pausado, o envio desistiu aos 60,5 s, liberou o salvamento, e "Tentar de novo" concluiu. Sem a desistência, ou sem recontar o minuto a cada avanço, um teste falha |

## Observations

- Não confirmada: ao salvar ou cancelar, a lista apareceria, daria lugar ao carregamento e voltaria. Em 84 salvamentos e cancelamentos, com o processador mais lento e o servidor atrasado, não aconteceu: apareceu o carregamento por cerca de 300 ms e depois a lista ou, em parte dos casos com atraso, só a lista.
