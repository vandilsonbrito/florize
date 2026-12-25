# Cadastro e login verification

**Verdict**: FAIL
**Proofs**: `proofs.md` at 873ac25
**Verifier**: independent sub-agent (author != verifier)

Um achado, médio, no produto (F1), encontrado em `13f1862` e corrigido em `a623ac4`. As 78 provas passam em `873ac25`. Os 78 checks têm teste que sustenta o critério. Os achados P1 a P4 e T1 a T4 da primeira revisão estão corrigidos, com a ressalva de que o F1 é um segundo caminho para o que o P2 descrevia.

## Checks

"yes" quer dizer que o teste falharia se a afirmação fosse falsa.

| Check | Test | Holds |
| --- | --- | --- |
| C1 | `sign-up.int.test.ts` `AUTH-01 shows the five fields empty`; a imagem é julgada em `screens.md` | yes |
| C2 | `sign-up.int.test.ts` `AUTH-02 shows the end of the link of the store while the person types` | yes |
| C3 | `tenant-signup.int.test.ts` `AUTH-03 creates the store, the account and the active membership of its owner` | yes |
| C4 | `tenant-signup.int.test.ts` `AUTH-04 creates the store with the initial values, whatever the request says` | yes |
| C5 | `tenant-signup.int.test.ts` `AUTH-05 opens the session of the person, already in the new store`; `sign-up.int.test.ts` `AUTH-03 AUTH-05 sends the store and the person, and opens the schedule` | yes |
| C6 | `tenant-signup.int.test.ts` `AUTH-06 answers 422 with one error for each invalid field, and creates nothing` e os casos `AUTH-06`; `sign-up.int.test.ts` `AUTH-06 shows what is wrong below each field, all at once` | yes |
| C7 | `tenant-signup.int.test.ts` `AUTH-07 refuses the address of another store, and creates nothing`; `sign-up.int.test.ts` `AUTH-07 shows that the address is in use, and keeps the other fields` | yes |
| C8 | `tenant-signup.int.test.ts` `AUTH-08 stores the e-mail in lower case and without the spaces around it` | yes |
| C9 | `tenant-signup.int.test.ts` `AUTH-09 creates one store when several ask for the same address at the same time` | yes |
| C10 | `tenant-signup.int.test.ts` `AUTH-10 leaves nothing behind when writing to %s fails`, nas 4 tabelas | yes |
| C11 | `sign-up.int.test.ts` `AUTH-11 shows "Salvando" and ignores other clicks while it sends` | yes |
| C12 | `tenant-signup.int.test.ts` `AUTH-12 stores the password only as an Argon2id hash, and answers with neither` | yes |
| C13 | `sign-up.int.test.ts` `AUTH-13 opens /entrar with "Já tenho conta"` | yes |
| C14 | `tenant-signup.int.test.ts` `AUTH-59 refuses the e-mail of another account, and creates nothing`; `sign-up.int.test.ts` `AUTH-59 shows both errors, and leads from the e-mail to "%s"` | yes |
| C15 | `tenant-signup.int.test.ts` `AUTH-60 refuses / accepts a %s at the limit`, 80/81, 254/255 e 128/129 | yes |
| C16 | `tenant-signup.int.test.ts` `AUTH-61 refuses / accepts a %s at the limit`, 2/3, 50/51 e caracteres fora da regra | yes |
| C17 | `tenant-signup.int.test.ts` `AUTH-62 creates one store when several ask for the same e-mail at the same time` | yes |
| C18 | `sign-in.int.test.ts` `AUTH-14 shows the form with the fields empty, and says nothing about a session`; a imagem é julgada em `screens.md` | yes |
| C19 | `sign-in.int.test.ts` `AUTH-15 opens the orders after the right e-mail and password`; `store-access.int.test.ts` `AUTH-15 signs in to the orders with the password of the sign up` | yes |
| C20 | `identity-sign-in.int.test.ts` `AUTH-16 answers the same to a wrong password and to an unknown e-mail` | yes |
| C21 | `identity-sign-in.int.test.ts` `AUTH-17 refuses even the right password after five errors` e os outros dois `AUTH-17` | yes |
| C22 | `identity-sign-in.int.test.ts` `AUTH-18 accepts the right password when the oldest error completes 15 minutes` | yes |
| C23 | `identity-sign-in.int.test.ts` `AUTH-19 tells in how many seconds to try again`; `sign-in.int.test.ts` `AUTH-19 says how many minutes are left, and keeps the e-mail` | yes |
| C24 | `identity-sign-in.int.test.ts` `AUTH-20 limits an unknown e-mail in the same way, with the same answers` | yes |
| C25 | `sign-in.int.test.ts` `AUTH-21 opens the page of "Cadastrar minha loja"` | yes |
| C26 | `sign-in.int.test.ts` `AUTH-22 asks to try again and keeps the e-mail when the api is off` | yes |
| C27 | `sign-in.int.test.ts` `AUTH-23 opens the page of "Esqueci a senha"` | yes |
| C28 | `identity-sign-in.int.test.ts` `AUTH-70 limits neither the e-mail at another address nor another e-mail at this one` | yes |
| C29 | `without-store.int.test.ts` `AUTH-63 explains the account without a store after the sign in`; `store-access.int.test.ts` `AUTH-63 leads to /sem-loja on the next action after the link is revoked, and at sign in` | yes |
| C30 | `store-access.int.test.ts` `AUTH-64 creates a new store for the account that has none, asking only for the store`; `tenant-new-store.int.test.ts` `AUTH-64 creates the store for the account of the session, as its owner` | yes |
| C31 | `tenant-new-store.int.test.ts` `AUTH-65 refuses who already takes part in a store as %s, and creates nothing` | yes |
| C32 | `root.int.test.ts` `AUTH-66 leads to /entrar` | yes |
| C33 | `sign-in.int.test.ts` `AUTH-67 leads who is signed in to the orders` | yes |
| C34 | `identity-sign-in.int.test.ts` `AUTH-15 AUTH-24 opens a session and sends its token only in the cookie`; `identity-sessions.int.test.ts` `AUTH-24 gives a token of 256 bits and stores only its hash` | yes |
| C35 | `identity-sessions.int.test.ts` `AUTH-25 ends the session at 7 days without use, not one second before`; `access-guard.int.test.ts` `AUTH-25 answers 401 at 7 days without use` | yes |
| C36 | `identity-sessions.int.test.ts` `AUTH-26 ends the session at 30 days, even in use, not one second before` | yes |
| C37 | `identity-sessions.int.test.ts` `AUTH-27 records the last use at most once an hour` e `once for two requests at the same time` | yes |
| C38 | `identity-sign-out.int.test.ts` `AUTH-28 deletes the session and removes the cookie`; `dashboard-shell.int.test.ts` `AUTH-28 ends the session and opens /entrar` | yes |
| C39 | `access-guard.int.test.ts` `AUTH-29 answers 401 to the token of a session that was signed out` | yes |
| C40 | `identity-sign-out.int.test.ts` `AUTH-30 keeps the session of the same person on another device` | yes |
| C41 | `access.int.test.ts` `AUTH-31 leads who has no session / an ended session to /entrar` | yes |
| C42 | `origin-guard.int.test.ts` `AUTH-32 refuses a change with %s, without running the route`; `store-access.int.test.ts` `AUTH-32 refuses a write %s through the web` | yes |
| C43 | `dashboard-shell.int.test.ts` `AUTH-33 leads to /entrar with a notice, on the next action` e `checks again on back and forward` | yes para o critério como os testes o exercitam; o caminho do F1 não tem teste |
| C44 | `access-guard.int.test.ts` `AUTH-34 takes the store from the active membership of who has the session`; `access.int.test.ts` `AUTH-34 gives each person only their store, when two ask at the same time` | yes |
| C45 | `access-guard.int.test.ts` `AUTH-35 ignores the store named in the body, in the query and in a header` | yes |
| C46 | `tenant-access.int.test.ts` `AUTH-36 answers the same to a resource of another store, a missing and a malformed one` | yes |
| C47 | `tenant-access.int.test.ts` `AUTH-37 answers 404 to a change in another store` | yes |
| C48 | `tenant-isolation.int.test.ts` `AUTH-38 shows no rows without a store` (os dois) | yes |
| C49 | `tenant-isolation.int.test.ts` `AUTH-39 shows each store only its own rows, in the same connection` e as 50 transações | yes |
| C50 | `tenant-isolation.int.test.ts` `AUTH-40 refuses a new row of another store` e os outros dois `AUTH-40` | yes |
| C51 | `tenant-isolation.int.test.ts` `AUTH-41 refuses a row that points to a row of another store` | yes |
| C52 | `tenant-access.int.test.ts` `AUTH-42 takes the store from the address` e `answers the same to a store that is not published` | yes |
| C53 | `access-guard.int.test.ts` `AUTH-43 applies a new role from the next request on, in the same session` | yes |
| C54 | `access-guard.int.test.ts` `AUTH-44 answers 403 after the membership is revoked, and changes nothing` | yes |
| C55 | `tenant-isolation.int.test.ts` `AUTH-45 uses in the worker the store of the task` | yes - segura o mecanismo (`withTenant` no contexto do worker); o produto ainda não tem tarefa |
| C56 | `menu-items.unit.test.ts` `AUTH-46 gives the owner the six areas, in this order` | yes |
| C57 | `menu-items.unit.test.ts` `AUTH-47 gives the staff only the three areas of the day` | yes |
| C58 | `dashboard-areas.int.test.ts` `AUTH-48 tells the staff who can open the area`; `owner-only-state.unit.test.tsx` `AUTH-48 names any area`; a imagem é julgada em `screens.md` | yes - o formulário de produto ainda não existe; o texto com qualquer área é coberto pelo teste de unidade |
| C59 | `access-guard.int.test.ts` `AUTH-49 refuses the staff in the same way whether or not the resource exists` | yes - com rota de teste; o produto ainda não tem operação só de `owner` |
| C60 | `dashboard-areas.int.test.ts` `AUTH-50 goes back to the orders` | yes |
| C61 | `dashboard-shell.int.test.ts` `AUTH-51 shows the store, the person and the role, and marks the current page` e `names the role of the staff` | yes |
| C62 | `store-access-accessibility.int.test.ts` `AUTH-52 ...`, 320, 640 e 960 px | yes |
| C63 | `dashboard-areas.int.test.ts` `AUTH-51 AUTH-68 shows the menu and the title to the owner`; `dashboard-shell.int.test.ts` `AUTH-68 keeps the menu in an unknown address` | yes |
| C64 | `without-store.int.test.ts` `AUTH-69 opens in the place of the dashboard`, em 8 endereços | yes |
| C65 | `tenant-signup.int.test.ts` `AUTH-53 accepts a password at the limit` | yes |
| C66 | `tenant-signup.int.test.ts` `AUTH-54 keeps the spaces of the password, also the ones around it` | yes |
| C67 | `identity-sessions.int.test.ts` `AUTH-55 opens independent sessions for the same account at the same time` | yes |
| C68 | `database-outage.int.test.ts` `AUTH-56 ...`; `tenant-signup.int.test.ts` `AUTH-56 answers 503 while the database is down`; `identity-sign-in.int.test.ts` `AUTH-56 ...`; `sign-up.int.test.ts` `AUTH-56 asks to try again, without a technical text` | yes |
| C69 | `identity-sign-in.int.test.ts` `AUTH-57 records why the sign in was refused, with the correlation id` | yes |
| C70 | `identity-sign-in.int.test.ts` `AUTH-58 keeps the e-mail, the name, the password and the token out of the logs`; `tenant-signup.int.test.ts` `AUTH-58 records the new store with nothing personal` | yes |
| C71 | `tenant-new-store.int.test.ts` `AUTH-71 leaves one active membership when an invitation is accepted at the same time` e `halfway through` | yes |
| C72 | `dashboard-areas.int.test.ts` `AUTH-48 tells the staff who can open the area`, nas 3 áreas | yes |
| C73 | `api-process.int.test.ts` `answers only on this machine when no address is set` | yes |
| C74 | `dev-script.unit.test.ts` `starts the development server only on the loopback address` | yes |
| C75 | `module-boundaries.unit.test.ts`, o arquivo inteiro | yes |
| C76 | `error-format.int.test.ts` `answers every 404 with the same body` | yes |
| C77 | `environment.stack.test.ts` `AUTH-15 signs in through the containers`, depois de `AUTH-03 signs up through the containers` | yes |
| C78 | `identity-sign-in.int.test.ts` `AUTH-16 refuses a password changed during the sign in` | yes |

## Findings

| Finding | Evidence | Fix | Closed |
| --- | --- | --- | --- |
| F1 (média, código). Depois que um clique leva a `/entrar` (sessão encerrada) ou a `/sem-loja` (vínculo revogado), o botão voltar mostra o painel antigo, com o nome da loja e o menu, e ele fica na tela. AUTH-33; no vínculo revogado, a intenção da AUTH-44. | Executado com api, web e banco reais, no build de produção, Chromium: entrar, abrir "Pedidos", apagar a sessão no banco, clicar em "Produtos" (vai a `/entrar?sessao=encerrada`), voltar. Aparece `/painel/pedidos` com o nome da loja, ainda lá 2,5 s depois. Só o segundo voltar confere e redireciona. O mesmo com `revoked_at` preenchido. Com a api simulada, repetiu no Chromium e no Firefox; no WebKit, não apareceu em uma execução. Causa provável: `check-again-on-history.tsx` mora no layout de `/painel`, que sai da tela no redirecionamento; no voltar não há quem ouça o `popstate`. | Sugestão não testada: ouvir o `popstate` em um layout que não sai da tela (`app/layout.tsx`), ou fazer esses dois redirecionamentos carregarem a página inteira. Teste que falta: clicar, ser redirecionado e voltar, nos dois casos. | `a623ac4` |

## Exemplos próprios

Executados em `13f1862`, com api, web e PostgreSQL reais, em testes temporários que não foram guardados.

| Exemplo | Resultado |
| --- | --- |
| 40 cadastros iguais ao mesmo tempo | 1 com 201, 39 com 409; 1 conta e 1 loja |
| 30 cadastros cruzados (3 e-mails, 5 endereços) | 3 com 201, o resto 409, nenhum 500; 3 contas e 3 lojas |
| Mesmo e-mail em 4 grafias ao mesmo tempo | 1 com 201, 3 com `EMAIL_TAKEN` |
| 7 erros de login, e-mail com conta e sem conta | Status, corpo, `Retry-After` e nomes dos cabeçalhos iguais |
| Tempo mediano de 40 logins errados | 21,3 ms com conta, 21,2 ms sem conta |
| E-mail bloqueado digitado com maiúsculas, espaço, espaço não separável, tab | 429 em todos |
| 30 senhas erradas ao mesmo tempo | 5 com 401, 25 com 429 |
| Corpo quebrado, corpo grande, NUL, endereço com e-mail, `X-Correlation-Id` com e-mail, banco fora do ar | Nenhum e-mail, nome, senha, token, hash ou IP nos logs da api e da web |
| Banco fora do ar em `/entrar`, `/cadastro`, `/painel/pedidos`, `/sem-loja` | 503 na api; na tela, texto em português sem termo técnico |
| Sair em uma aba e voltar três vezes na outra | Nenhum dado da loja |

## Primeira revisão

- P1 a P4: corrigidos. Os testes de cada um passam no Chromium e no Firefox. P5 não será corrigido, e o erro que só aparece ao sair do campo é o aprovado.
- T1 a T4: corrigidos. Plantei de novo os quatro defeitos (resposta de `/me` compartilhada, `router.replace` no "Sair", senha com `type="text"` nas duas telas, login sem logo e sem foto) e rodei `sign-in`, `sign-up`, `dashboard-shell` e `access`: 4 testes falharam, um para cada achado (`AUTH-34`, `AUTH-28`, `AUTH-01` e `AUTH-14`), e 61 passaram. O código voltou ao original e foi compilado de novo.

## Outros motores

`store-access-accessibility`, `sign-in`, `sign-up` e `dashboard-shell`, do Playwright.

| Motor | Resultado | O que é |
| --- | --- | --- |
| Firefox, http | 61 de 61 | |
| WebKit, HTTPS | 54 de 61 | 7 falhas, todas limite do teste |

- 6 falhas do teclado (`AUTH-52 signs up` e `signs in ... with keys`, nas 3 larguras): no WebKit, `Tab` sozinho só para nos campos, e pula botões e links, como o Safari sem a opção de destacar cada item. Com `Option+Tab`, todos os controles de `/entrar`, `/cadastro` e do menu receberam foco visível de 3 px.
- 1 falha em `AUTH-28 does not show the dashboard with the back button`: `page.goBack: cancelled`, porque o teste volta antes de a página `/entrar` terminar de carregar. Esperando a rede parar, três voltas seguidas ficaram em `/entrar`, sem nome da loja.

## Observações

Não contam como achados.

- Limite de login: no computador, a web repassa o `X-Forwarded-For` recebido, então ele pode ser forjado. É o risco já aceito em `design.md`; em produção, o proxy precisa gravar o cabeçalho.
- AUTH-45 e AUTH-49 estão provados só com tarefa e rota de teste. A primeira spec que criar as reais precisa do teste dela.
- Sem teste automático no Safari instalado nem no Firefox instalado.

## O que não foi executado

`check_proofs.py` e a suíte inteira não foram rodados por mim; os checks foram julgados pela leitura dos testes.
