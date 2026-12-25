# Configuração da loja verification

**Verdict**: FAIL
**Proofs**: `proofs.md` at 5d5671d
**Verifier**: independent agent (author != verifier)

O veredito registra o que as rodadas de verificação encontraram: A1 a A6, B1 e B2, todos corrigidos e fechados em `5d5671d`. O B2 apareceu no CI, depois da revisão independente, e foi corrigido só no teste. Não há achado aberto na tabela. Os 63 checks têm teste que sustenta o critério; C1 é a imagem, julgada em `screens.md`. Ficam fora da tabela uma correção separada e três limites conhecidos, descritos abaixo de "Findings".

## Checks

"yes" quer dizer que o teste falharia se a afirmação fosse falsa. "api" é `apps/api/test/`, "tela" é `apps/web/test/` e "unidade" é o teste ao lado do código.

| Check | Test | Holds |
| --- | --- | --- |
| C1 | imagem `captures/painel-07b-configuracoes.running.png`, julgada em `screens.md`; tela `store-settings.int.test.ts` `CONF-01 shows the title, the subtitle and the cards` | yes |
| C2 | tela `store-settings.int.test.ts` `CONF-02 fills the form with the saved values` e `CONF-02 leaves empty the phone and the address that the store did not give`; api `CONF-02 answers the saved values of the store of who asks` | yes |
| C3 | tela `CONF-03 saves the settings and confirms on the screen` e `CONF-03 keeps what is typed while saving, and normalizes what was not touched`; api `CONF-03 saves the settings and answers them as saved`; tela `store-settings-journey.int.test.ts` `CONF-03 keeps the saved values after the page is loaded again` | yes |
| C4 | tela `CONF-04 ignores clicks while saving` | yes |
| C5 | api `CONF-05 answers 422 for every invalid field and saves nothing` | yes |
| C6 | api `CONF-06 answers 409 for an address in use and saves nothing` | yes |
| C7 | unidade `store-settings.schema.unit.test.ts` `CONF-07 refuses an empty name or address` | yes |
| C8 | unidade `CONF-08 stores the same phone with or without punctuation`; tela `CONF-08 shows the saved phone in the format of the design` | yes |
| C9 | tela `CONF-09 says which data is public`, telefone e endereço | yes |
| C10 | api `CONF-10 keeps the lead time and the pickup switch`; api `store-settings-columns.int.test.ts` `CONF-10 the application may not change` | yes |
| C11 | tela `CONF-11 shows the new name in the menu`; jornada, mesmo nome | yes |
| C12 | tela `CONF-12 keeps what was typed when the api does not answer` | yes |
| C13 | tela `CONF-13 shows placeholders while loading` | yes |
| C14 | tela `CONF-14 offers to try again without empty fields` | yes |
| C15 | tela `CONF-15 shows the no permission state to staff`; jornada `CONF-15 CONF-16 closes the settings to a real staff, on the screen and in the api` | yes |
| C16 | api `CONF-16 answers 403 to staff and changes nothing` e `CONF-16 answers 403 to staff and 401 without a session` | yes |
| C17 | api `CONF-17 answers 404 for the settings of another store` e `CONF-17 answers 404 to a change at an address of another store` | yes |
| C18 | unidade `CONF-39 refuses a name or address outside the limits` | yes |
| C19 | unidade `CONF-40 refuses a phone without 10 or 11 digits` | yes |
| C20 | unidade `CONF-41 refuses a pickup address over 200 characters` | yes |
| C21 | tela `CONF-42 warns before changing the address`, `CONF-42 does not warn when the address stays` e `CONF-42 does not warn about an address that another tab changed` | yes |
| C22 | api `CONF-43 finds the store only by the new address`; jornada, mesmo nome | yes |
| C23 | tela `CONF-44 closes the warning without saving`, com o botão e com Esc | yes |
| C24 | api `CONF-45 gives an abandoned address to another store` | yes |
| C25 | tela `CONF-18 starts with the Sao Paulo time zone and 30 days`; api `CONF-18 starts a new store with the Sao Paulo time zone and 30 days` | yes |
| C26 | api `CONF-19 uses the new time zone in the next request`; jornada `CONF-19 accepts each of the 16 time zones of the screen` | yes |
| C27 | api `CONF-20 uses the new day limit in the next request` | yes |
| C28 | unidade `CONF-21 refuses a foreign time zone and a limit outside 1 to 365` | yes |
| C29 | api `CONF-22 changes only the store row when the limit goes down` | yes |
| C30 | api `CONF-23 changes only the store row when the time zone changes` | yes |
| C31 | tela `CONF-24 shows whether the store is published`, `CONF-24 shows the current status after going back, having published before`, `CONF-24 keeps publishing until the current status arrives`, `CONF-24 shows the status of another tab after saving` e `after a refusal, keeping what was typed`; jornada `CONF-24 shows the store as published after going back to the page` | yes |
| C32 | api `CONF-25 publishes a store with phone and pickup address`; tela `CONF-25 publishes and unpublishes the store from the screen` | yes |
| C33 | unidade `store-publication.unit.test.ts` `CONF-26 accepts a store with phone and an active delivery area` | yes |
| C34 | api `CONF-27 refuses to publish without a phone` | yes |
| C35 | api `CONF-28 refuses to publish without a way to receive the order` | yes |
| C36 | api `CONF-29 refuses to publish and lists everything that is missing` | yes |
| C37 | api `CONF-30 finds the store right after publishing` | yes |
| C38 | api `CONF-31 answers 404 right after unpublishing`; jornada `CONF-31 answers 404 right after unpublishing from the screen` | yes |
| C39 | api `CONF-32 accepts the same state twice and records it once` | yes |
| C40 | api `CONF-33 answers 403 to staff who publishes or unpublishes` | yes |
| C41 | api `CONF-52 refuses to publish with pickup on and no address` | yes |
| C42 | api `CONF-53 changes only the store row when unpublishing` | yes |
| C43 | api `CONF-54 keeps the dashboard working while unpublished` | yes |
| C44 | api `CONF-46 refuses to remove the phone of a published store` | yes |
| C45 | api `CONF-47 refuses to remove the pickup address of a published store` | yes |
| C46 | unidade `CONF-48 accepts no pickup address when a delivery area is active` | yes |
| C47 | api `CONF-49 lets an unpublished store remove phone and address` | yes |
| C48 | api `CONF-50 changes phone and address of a published store` | yes |
| C49 | api `CONF-51 never leaves a published store without a phone` | yes |
| C50 | api `CONF-34 keeps a store without products published` | yes |
| C51 | api `CONF-35 gives a disputed address to one store` e `CONF-35 gives an address to a new store or to an edit, never to both` | yes |
| C52 | api `CONF-36 logs who published or unpublished the store` | yes |
| C53 | api `CONF-37 keeps the phone and the address out of the logs` | yes |
| C54 | tela `store-settings-accessibility.int.test.ts` `CONF-38 works from 320 to 960 px, with the keyboard and without axe violations`, todos os casos | yes |
| C55 | tela `CONF-05 shows each error below its field` | yes |
| C56 | tela `CONF-06 shows that the address is in use` | yes |
| C57 | unidade `format-phone.unit.test.ts` `CONF-08 formats the phone` | yes |
| C58 | tela `CONF-28 points to the delivery areas` e `CONF-27 CONF-29 CONF-52 shows what is missing in the fields and in the card` | yes |
| C59 | tela `CONF-46 explains how to keep the store published` e `CONF-47 explains how to keep the store published` | yes |
| C60 | api `CONF-17 ignores a store id in the body and in the query` | yes |
| C61 | api `store-settings-columns.int.test.ts` `CONF-51 the database refuses a published store outside the rule` | yes |
| C62 | unidade `store-publication.unit.test.ts` `RN-23 covers every combination` | yes |
| C63 | jornada `a new store gets published using only the dashboard` | yes |

C29, C30, C42 e C43 são provados com o que existe hoje: não há pedidos, vagas nem pagamentos. C26, C27, C33 e C46 não têm consulta de datas nem área de entrega reais. O design já prevê que as specs seguintes repitam essas provas.

Os checks de isolamento entre lojas, 403, 401, publicação incompleta, linha travada, endereço disputado, loja não publicada na consulta pública e dado pessoal em log foram confirmados quebrando o código de propósito e vendo o teste falhar. Os demais foram julgados pela leitura do teste.

## Exemplos próprios

Executados em `65290a9`, na api real, com valores que a spec e os checks não citam.

| Regra | Valor | Resultado |
| --- | --- | --- |
| Limites de texto (CONF-39 e CONF-41): a contagem é por caractere, não por unidade interna | nome com 80 e 81 emojis; endereço de retirada com 200 e 201 | 80 e 200 aceitos; 81 e 201 recusados com `TOO_LONG` |
| Telefone normalizado (CONF-08 e CONF-40) | número com espaços que não quebram; número com travessão | o primeiro é gravado como `41900000210`; o segundo é recusado com `INVALID_PHONE` |

## Findings

| Finding | Evidence | Fix | Closed |
| --- | --- | --- | --- |
| A1, alto: publicar, ir a outra página e voltar mostrava a situação antiga (CONF-24) | A tela guardava uma cópia da situação | A situação vem sempre do servidor, e a página é pedida de novo depois de publicar | `1dc090c`: tela `CONF-24 shows the current status after going back, having published before` e jornada `CONF-24 shows the store as published after going back to the page`; falham sem a correção. Despublicar e voltar também conferido |
| A2, médio: o que era digitado durante "Salvando" se perdia, com a mensagem de sucesso (CONF-03) | A resposta sobrescrevia todos os campos | Só muda o campo que continua como foi enviado | `78bc2dc`: tela `CONF-03 keeps what is typed while saving, and normalizes what was not touched`; falha sem a correção |
| A3, médio: nenhum teste exigia o fuso e o limite salvos ao abrir (CONF-02) | Com valores fixos na tela, os testes passavam | O teste usa um fuso e um limite diferentes dos iniciais | `ca2f561`: tela `CONF-02 fills the form with the saved values`; falha com valores fixos |
| A4, médio: o teste de dado pessoal em log não passava pela publicação (CONF-37) | Um registro com o telefone na publicação não derrubava teste | O teste publica, despublica e tem a publicação recusada pela api | `2ee3004`: api `CONF-37 keeps the phone and the address out of the logs`; falha com o registro na publicação aceita e na recusada |
| A5, baixo: com duas abas, o cartão de publicação ficava desatualizado (CONF-24) | A aba ignorava a situação que o servidor passava | O cartão mostra a do servidor, pedida de novo também na recusa de loja publicada | `1dc090c`: tela `CONF-24 shows the status of another tab after saving` e `after a refusal, keeping what was typed`; falham sem a correção |
| A6, baixo: o teste dos blocos de carregamento passava sem bloco (CONF-13) | Só conferia o rótulo e a falta de campos | Confere os três blocos | `ca2f561`: tela `CONF-13 shows placeholders while loading`; falha sem os blocos |
| B1, baixo: o teste de acessibilidade não visitava todos os estados (CONF-38) | Faltavam salvando, salvo, erro geral, carregando, falha ao carregar, `staff` e despublicar pelo teclado | Um caso para cada um, nas três larguras | `65290a9`: `store-settings-accessibility.int.test.ts`, casos `saving, saved and a general error`, `loading`, `failed to load`, `staff` e `unpublishing with the keyboard` |
| B2, baixo: o teste de acessibilidade falhava às vezes por falta de título (CONF-38) | O Next.js manda o título separado do resto da página, e o axe podia olhar antes de ele chegar. Reproduzido com o título atrasado de propósito | O teste espera o título, e o axe confere as outras regras | `5d5671d`: `store-settings-accessibility.int.test.ts`; passa com o título atrasado e falha se ele nunca chega |

**Correção separada (A7).** Um nome de loja feito só de caracteres invisíveis, como o espaço de largura zero (U+200B), é aceito, e a loja fica com um nome que parece vazio. A mesma regra vale para o cadastro, por isso fica para uma correção separada. A pessoa usuária foi avisada.

**Limites conhecidos, não corrigidos.** Com a pessoa usuária avisada, os três pontos abaixo ficam como estão. Nenhum está fechado.

- Se a tela pede a página de novo, depois de publicar ou de uma recusa de loja publicada, e esse segundo pedido falha, o formulário dá lugar à página de erro. O que estava digitado se perde, e a explicação da recusa não aparece. A loja fica no estado certo, e recarregar resolve.
- Se esse segundo pedido nunca responde, o botão fica em "Publicando" ou "Despublicando" até a página ser recarregada.
- Com duas abas, quando a página é pedida de novo, os campos de texto não mexidos passam a mostrar o que a outra aba salvou, mas a lista de fuso horário continua com o valor antigo. Observado em `65290a9`: depois de publicar, o nome e o limite de dias mudaram, e o fuso ficou em São Paulo, e não em Manaus. Salvar a seguir grava o fuso antigo, o que o design aceita como "a última a salvar vence".

Os dois primeiros foram vistos com falhas simuladas em `2ee3004`, e o código dessas telas não mudou depois.
