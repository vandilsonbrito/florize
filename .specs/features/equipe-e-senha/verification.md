# Equipe e senha verification

**Verdict**: PASS
**Proofs**: `proofs.md` at e25cde1
**Verifier**: independent agent (author != verifier)

Os achados de todas as rodadas estão fechados e os 98 checks têm teste que sustenta o critério. Cada correção de produto das rodadas anteriores foi conferida: desfeita no código, o teste dela falha. Os três últimos achados (F1 a F3), de teste, foram fechados em `e25cde1`. As imagens são julgadas em `screens.md`. Ficam fora da tabela uma correção separada e dois limites aceitos, descritos abaixo de "Findings".

## Checks

"yes" quer dizer que o teste falharia se a afirmação fosse falsa. "api" é `apps/api/test/`, "tela" é `apps/web/test/`, "unidade" é o teste ao lado do código e "ambiente" é `scripts/test/`.

| Check | Test | Holds |
| --- | --- | --- |
| C1 | api `outbox.repository` `keeps the task only when the transaction of the change ends well`; api `password-resets` `keeps the hash of a link of 1 hour, together with its e-mail task` | yes |
| C2 | api `outbox.repository` `keeps the task only when the transaction of the change ends well`; api `invitations` `leaves no invitation, and no record of one, when the transaction fails`; api `password-resets` `undoes the link when the task cannot be saved` | yes |
| C3 | api `outbox.repository` `claims a task at the instant it is available, and not one millisecond before`; api `outbox-runner` `gives the task to its handler, locked for 60 seconds, and completes it` | yes |
| C4 | api `outbox.repository` `skips, without waiting, the task that another worker is claiming`; api `outbox.repository` `gives each of 500 tasks to only one of 9 workers`; api `outbox.repository` `does not let %s change a task that another worker claimed` | yes |
| C5 | api `outbox.repository` `claims it again only when the lock ends`; api `worker-outbox` `leaves to the next worker the task of one that was killed`; tela `team-journey` `sends the e-mail in ten of ten runs that kill the worker` | yes |
| C6 | api `invitation-email` `sends the same link when it runs twice, and changes nothing`; api `password-reset-email` `sends the same link when it runs twice, and changes nothing` | yes |
| C7 | api `outbox-runner` `doubles the wait and gives up at the limit` | yes |
| C8 | api `outbox-runner` `doubles the wait and gives up at the limit`; api `outbox-runner` `gives up, without running it, a task that kept killing the worker`; api `worker-outbox` `gives up at the limit of the environment` | yes |
| C9 | api `outbox-runner` `does not hold the other tasks of the batch behind one that fails` | yes |
| C10 | api `outbox-team-tables` `has no room for an e-mail or a token in the record of a task`; api `outbox-runner` `never records the message of the error of a task` | yes |
| C11 | tela `team-journey` `accepts the invitation with the e-mail service down and sends when it is back` | yes |
| C12 | api `worker-outbox` `runs a task and records it with the correlation id of the request`; api `outbox-runner` `records and passes on the correlation id of the task` | yes |
| C13 | api `smtp-email-sender` `delivers the sender, the subject and the text with their accents` | yes |
| C14 | api `password-reset-email` `holds no transaction while it sends`; api `smtp-email-sender` `gives up after 8 seconds on a server that does not answer` | yes |
| C15 | api `invitation-email` `ends without sending for an invitation ended by %s`; api `invitation-email` `ends without sending for an expired invitation`; api `password-reset-email` `ends without sending for a used, expired or replaced link` | yes |
| C16 | imagem `captures/painel-07a-equipe.running.png`, julgada em `screens.md`; api `team` `lists only the active people of the own store, with the owner first`; tela `team` `shows the people and the open invitations of the store` | yes |
| C17 | tela `team` `counts %i people and %i invitations` | yes |
| C18 | tela `team` `asks only for the e-mail and says that the person joins as staff` | yes |
| C19 | api `invitations` `creates an invitation of 7 days, with its e-mail task, and no token`; tela `team` `shows the new invitation and the new count without loading the page again` | yes |
| C20 | api `invitation-email` `the worker sends who invited, the store, the deadline and a link that opens`; api `invitation-email` `keeps a line break of a name from creating a header or a line` | yes |
| C21 | api `invitations` `answers the same whether the e-mail has no account, no store or another store` | yes |
| C22 | api `invitations` `refuses the e-mail "%s"` | yes |
| C23 | api `invitations` `creates an invitation of 7 days, with its e-mail task, and no token` | yes |
| C24 | api `invitations` `resends as a new invitation of 7 days from now, with a task`; tela `team` `sends the invitation again, says so and keeps the row` | yes |
| C25 | api `team` `gives 100 of 101 people in the first page and one in the second`; api `team` `turns a page size of 500 into 100`; tela `team` `shows every person and invitation, beyond one page of the api` | yes |
| C26 | tela `team` `sends one invitation for a double click`; tela `team` `keeps the invitation form open while it is being sent` | yes |
| C27 | api `team` `gives nothing of the team to staff or to someone without a session`; api `team` `does not let staff remove anyone`; api `invitations` `does not let staff invite or list`; api `invitations` `does not let staff resend or cancel`; tela `team` `does not ask for the team of who works in the store` | yes |
| C28 | api `invitations` `answers the same 404 to an invitation of another store, to none and to a bad id` | yes |
| C29 | imagem `captures/painel-01c-convite.running.png`, julgada em `screens.md`; tela `invitation` `says who invited, to which store and as what`; api `invitation-links` `tells of the store of the link, whoever else invited the same e-mail` | yes |
| C30 | api `invitation-links` `joins as staff with a new account of the invited e-mail, whatever was sent`; api `invitation-links` `leaves nothing when %s fails` | yes |
| C31 | tela `invitation` `takes the person to the orders of the store`; tela `invitation` `does not show the form again with the back button`; tela `team-journey` `invites, accepts by the link of the e-mail and loses access when removed` | yes |
| C32 | api `invitation-links` `answers the same 404 to every link that does not work`; tela `invitation` `answers 404 with the same page for a link that is %s` | yes |
| C33 | api `invitation-links` `refuses %o and keeps the invitation open`; tela `invitation` `keeps what was typed when the api fails` | yes |
| C34 | api `invitation-links` `creates one account, membership and session for five acceptances at once`; api `invitation-links` `accepts once when the same invitation is sent twice together` | yes |
| C35 | api `invitation-links` `keeps the cancellation that comes before the acceptance`; api `invitation-links` `answers 409 and keeps the invitation when the account appeared meanwhile`; tela `invitation` `shows that the invitation is over when it ends before the form is sent` | yes |
| C36 | api `invitation-links` `joins as staff with a new account of the invited e-mail, whatever was sent` | yes |
| C37 | tela `invitation` `asks only for the password that the person already has`; tela `invitation` `asks for the current password when the account appears in the meantime` | yes |
| C38 | api `invitation-links` `joins as staff and signs in, keeping name and password`; api `invitation-links` `keeps the invitation open when %s fails`; api `identity-sign-in-also` `keeps nothing of the change when the session cannot be opened`; tela `invitation` `takes the person to the orders of the store, without a way back` | yes |
| C39 | api `invitation-links` `answers 401 to a wrong password and keeps the invitation open`; api `invitation-links` `counts the errors in the same limit as the sign in`; tela `invitation` `says that the password is wrong and keeps the page` | yes |
| C40 | tela `invitation` `explains who is in another store, without a way to accept`; tela `invitation` `changes the form for the explanation when the api refuses` | yes |
| C41 | api `invitation-links` `answers 409 to who is in another store, without checking the password` | yes |
| C42 | api `invitation-links` `answers 409 to who is in another store, without checking the password` | yes |
| C43 | api `invitation-links` `TEAM-43 accepts the refused invitation once the other store lets the person go`; api `invitation-links` `offers the same invitation again once the other store lets the person go`; tela `team-journey` `lets who has an account accept with the password it already has` | yes |
| C44 | api `invitation-links` `leaves one membership when two stores are accepted at once, 20 times` | yes |
| C45 | api `invitation-links` `gives back the access of who was removed from the same store` | yes |
| C46 | api `invitation-links` `joins as staff and signs in, keeping name and password` | yes |
| C47 | tela `team` `asks with the name and says that the access ends at once` | yes |
| C48 | tela `team` `removes the person, counts again and takes the focus to the title`; tela `team` `keeps the person out after going to another page and back`; tela `team` `keeps the person and says why when the api refuses` | yes |
| C49 | tela `team` `keeps the person and returns the focus with %s`; tela `team` `keeps the %s open while it is being sent` | yes |
| C50 | api `team` `answers 403 to the next read and write of the removed person`; tela `team-journey` `invites, accepts by the link of the e-mail and loses access when removed` | yes |
| C51 | api `team` `does not remove the owner` | yes |
| C52 | api `team` `answers the same 404 to a person of another store, to nobody and to a bad id`; api `team` `keeps the membership in another store when the removal is repeated` | yes |
| C53 | api `team` `answers the same when repeated and keeps the first date`; tela `team` `sends one %s for a double click` | yes |
| C54 | api `team` `keeps the account and the invitations that the person made` | yes |
| C55 | tela `team` `says which row is the person who is looking, without a way to remove` | yes |
| C56 | imagem `captures/painel-01d-recuperar-senha.running.png`, julgada em `screens.md`; tela `password` `opens with the form and without the notice` | yes |
| C57 | imagem `captures/painel-01d-recuperar-senha.running.png`, julgada em `screens.md`; tela `password` `shows the notice without saying whether the account exists`; api `password-resets` `answers the same with and without an account, and adds a task only for it` | yes |
| C58 | api `password-reset-email` `the worker sends a link that the api accepts`; api `password-reset-links` `is valid until one second before 1 hour, and not at the exact instant` | yes |
| C59 | api `password-resets` `answers the same with and without an account, and adds a task only for it` | yes |
| C60 | api `password-resets` `keeps one link per account, the last one`; api `password-resets` `keeps one link when five requests arrive together, 10 times` | yes |
| C61 | api `password-reset-links` `answers the same 404 to a used, expired, replaced, changed or invitation link`; tela `password` `answers 404 with the same page for a link that is %s`; tela `password` `shows that the link is over when it ends before the form is sent` | yes |
| C62 | api `password-reset-links` `refuses the password "%s" and keeps the link`; tela `password` `says on the field that the password is short, and keeps it` | yes |
| C63 | api `password-resets` `refuses the sixth request of an hour, the same with and without an account`; tela `password` `says how long to wait, without the notice` | yes |
| C64 | api `password-reset-links` `changes the password, ends every session and removes the cookie`; api `password-reset-links` `keeps the sessions of other accounts`; tela `password` `goes to the sign in with the confirmation, and not as an ended session` | yes |
| C65 | api `password-reset-links` `lets only one of two passwords sent at the same time in, 20 times` | yes |
| C66 | api `password-resets` `refuses a malformed e-mail and does not count it`; tela `password` `says on the field what is wrong with "%s"` | yes |
| C67 | tela `password` `goes back to the sign in` | yes |
| C68 | api `invitation-links` `changes nothing when opened ten times`; api `password-reset-links` `opening the link ten times does not use it`; tela `invitation` `only opening the page sends nothing` | yes |
| C69 | tela `team` `scrolls the table inside its space, without pushing the page`; tela `team-accessibility` `scrolls the table with the keyboard, and not the page, at %i px` | yes |
| C70 | api `password-resets` `writes neither the e-mail nor the link in the log`; api `invitation-links` `writes in the log the pattern of the route, and not the link`; tela `invitation` `keeps a link that %s out of the referrer of its files`; tela `password` `keeps a link that %s out of the referrer of its files`; tela `team-journey` `keeps e-mail, name, password and token out of every log` | yes |
| C71 | tela `team` `offers to try again when the list does not load` | yes |
| C72 | tela `team` `shows only the row of the owner in a new store` | yes |
| C73 | tela `team-accessibility` `works from 320 to 960 px, with the keyboard and without axe violations` | yes |
| C74 | api `invitations` `resends as a new invitation of 7 days from now, with a task`; api `invitation-email` `sends another link after a resend` | yes |
| C75 | api `invitation-links` `answers for the previous link of a resend as for any dead one`; tela `team-journey` `shows that the previous link does not work after a resend` | yes |
| C76 | api `invitations` `drops an invitation at 7 days and lets the e-mail be invited again` | yes |
| C77 | api `invitations` `refuses who is already in the team, and accepts who was removed` | yes |
| C78 | api `invitations` `refuses a second open invitation of the same store, not of another`; tela `team` `shows the invitation that another tab has sent` | yes |
| C79 | api `invitations` `creates one of two invitations sent at the same time, 20 times` | yes |
| C80 | api `invitations` `does not resend an invitation ended by %s`; tela `team` `warns and reads the list again when %s is refused` | yes |
| C81 | tela `team` `names the role of each row` | yes |
| C82 | tela `team` `asks with the e-mail and says that the link stops working` | yes |
| C83 | api `invitations` `cancels, takes out of the list and answers the same when repeated`; tela `team` `cancels, counts again and takes the focus to the title` | yes |
| C84 | api `invitation-links` `keeps the acceptance that comes before the cancellation`; api `invitation-links` `keeps the cancellation that comes before the acceptance` | yes |
| C85 | api `invitations` `cancels, takes out of the list and answers the same when repeated` | yes |
| C86 | tela `team` `keeps the invitation and returns the focus with %s` | yes |
| C87 | api `invitations` `drops an invitation at 7 days and lets the e-mail be invited again`; api `invitations` `leaves alone the expired invitation of the same e-mail in another store` | yes |
| C88 | api `invitations` `cancels the same way whatever account the e-mail has` | yes |
| C89 | api `password-resets` `keeps accepting other e-mails and other addresses` | yes |
| C90 | api `invitations` `lists only active people and open invitations of the own store`; api `team` `lists only the active people of the own store, with the owner first` | yes |
| C91 | api `password-resets` `answers the same with and without an account, and adds a task only for it` | yes |
| C92 | api `invitation-links` `returns only the first name of who invited, TEAM-37 TEAM-40 with %s` | yes |
| C93 | api `identity-sign-in-also` `leaves no session opened with the old password, asked while it changes, 20 times`; api `password-reset-links` `leaves no session opened with the old password, even one being opened` | yes |
| C94 | unidade `link-token` `derives a different token for each secret, purpose and id` | yes |
| C95 | api `worker-outbox` `finishes the running task on SIGTERM, and only then stops` | yes |
| C96 | ambiente `environment.stack` `TEAM-13 receives the e-mail through the containers` | yes |
| C97 | api `password-reset-links` `lets the person in at once after a new password`; api `password-reset-links` `keeps the errors when the link or the password is refused`; api `password-reset-links` `keeps the errors of other e-mails, also of one that ends the same` | yes |
| C98 | tela `invitation` `opens the password recovery from the invitation` | yes |

Comandos de Build (`pnpm build`; `pnpm typecheck`; `pnpm lint`) e o resultado de cada prova estão em `proofs.md`.

## Findings

| Finding | Evidence | Fix | Closed |
| --- | --- | --- | --- |
| A1, médio: a espera em linha reta passava (TEAM-07) | Com o limite 3 só se mediam duas esperas | O teste mede três esperas | `8e100f3`: api `outbox-runner` `TEAM-07 TEAM-08 doubles the wait and gives up at the limit` |
| A2, médio: nada provava que a mudança e a sessão são gravadas juntas (TEAM-38) | Em duas transações, os testes passavam | O teste faz a abertura da sessão falhar | `8e100f3`: api `identity-sign-in-also` `TEAM-38 keeps nothing of the change when the session cannot be opened` |
| A3, baixo: permissão de escrita a mais em colunas não era percebida | Com mais colunas liberadas, os testes passavam | O teste compara a lista inteira de colunas | `8e100f3`: api `outbox-team-tables` `TEAM-23 lets the application update only the columns that change` |
| A5, baixo: nenhum teste exigia o worker no `pnpm dev` | Apagar o script não derrubava teste | Teste do script | `8e100f3`: unidade `dev-script` `starts the worker together with the api in development` |
| A6, baixo: contagem de cobertura velha na spec | "0 mapped to tasks" | Contagem atualizada | `9a4e18a`: `spec.md`, "Coverage" |
| B1, médio: trocar a senha podia encerrar as sessões de todas as contas (TEAM-64) | Só havia uma conta no teste | O teste tem a sessão de outra conta | `927e95a`: api `password-reset-links` `TEAM-64 keeps the sessions of other accounts` |
| B2, médio: repetir a remoção podia tirar o acesso em outra loja (TEAM-52, TEAM-53) | Sem vínculo em outra loja no teste | Novo teste | `927e95a`: api `team` `TEAM-52 TEAM-53 keeps the membership in another store when the removal is repeated` |
| B3, baixo: convidar podia mexer no convite vencido de outra loja (TEAM-87) | Sem convite de outra loja no teste | Novo teste | `927e95a`: api `invitations` `TEAM-87 leaves alone the expired invitation of the same e-mail in another store` |
| C1, médio: a janela de confirmação fechava durante o envio, e a falha ficava escondida (TEAM-49, TEAM-86) | Esc e o botão de desistir fechavam | A janela fica aberta enquanto envia | `6879ee4`: tela `team` `TEAM-49 keeps the %s open while it is being sent` |
| C2, baixo: o aviso de recusa ficava na tela depois de outra ação | Aparecia após convidar ou remover | A ação seguinte limpa o aviso | `63cd49a`: tela `team` `TEAM-19 takes the old notice away when another person is invited` e `TEAM-48 takes the old notice away when someone is removed` |
| C3, baixo: "Fechar" durante o envio escondia a falha (TEAM-26) | O formulário fechava | "Fechar" não age enquanto envia | `6879ee4`: tela `team` `TEAM-26 keeps the invitation form open while it is being sent` |
| C4, baixo: faltava teste de clique duplo para remover e cancelar (TEAM-53) | Sem a guarda, os testes passavam | Novo teste | `6879ee4`: tela `team` `TEAM-53 sends one %s for a double click` |
| D1, médio: o endereço com token ia no `Referer` dos arquivos da página (TEAM-70) | A regra chegava depois dos arquivos | Cabeçalho `Referrer-Policy: no-referrer` | `2a9c029`: tela `invitation` e `password`, `TEAM-70 keeps a link that %s out of the referrer of its files` |
| D3, baixo: o encaminhamento respondia 503 a HEAD, `Expect` e `Upgrade` | Diferente da regra de encaminhamento do resto | Encaminha como o resto | `42a38ce`: tela `link-proxy` `TEAM-70 forwards %s, as a rewrite does` |
| D4, baixo: sem teste para o formato do token, o envio duplo e o limite de 10 s | Tirar as guardas não derrubava teste | Novos testes | `5e28b65`: tela `TEAM-32 does not ask the api about a malformed link`, `TEAM-31 sends one acceptance for a double submit: %s`, `TEAM-64 sends one new password for a double submit`, `TEAM-70 gives up on an api that takes more than 10 seconds` |
| E1, médio: o aceite com conta podia marcar o convite fora da transação (TEAM-38) | A quebra passava | O teste faz o vínculo e a sessão falharem | `7b6a012`: api `invitation-links` `TEAM-38 keeps the invitation open when %s fails` |
| F1, baixo: nada confere que a recusa por outra loja não manda e-mail (TEAM-42, C42) | `apps/api/test/invitation-links.int.test.ts`, `TEAM-41 TEAM-42 answers 409...`: olha a lista, o convite e os vínculos, e não lê a fila de mensagens (visto na leitura) | No mesmo teste, conferir que `outbox_messages` não mudou | `e25cde1`: api `invitation-links` `TEAM-41 TEAM-42 answers 409 to who is in another store, without checking the password` confere que a fila de mensagens não muda |
| F2, médio: nenhum teste aceita o convite depois que a outra loja libera a pessoa (TEAM-43, C43) | Fazendo o aceite recusar quem já saiu de outra loja, 166 de 166 testes de convite, equipe e cadastro passam. O teste da api só abre a página (`invitation-links.int.test.ts:112`); o da jornada é o de quem saiu da mesma loja (`team-journey.int.test.ts:311`). O código atual aceita | No teste da api, depois de revogar, enviar o aceite e esperar 204 | `e25cde1`: api `invitation-links` `TEAM-43 accepts the refused invitation once the other store lets the person go`; refiz a quebra e ele falha |
| F3, baixo: "sem mudar o convite" não é conferido (TEAM-91, C98) | `apps/web/test/invitation.int.test.ts:258` confere só o endereço aberto (visto na leitura) | Conferir que nenhum pedido de escrita saiu | `e25cde1`: tela `invitation` `TEAM-91 opens the password recovery from the invitation` confere que nenhum pedido de escrita sai |

**Correção separada.** Um nome com o caractere U+202E (inverte o sentido do texto) é aceito e chega assim ao e-mail do convite. A correção está em andamento, fora desta verificação.

**Limites aceitos**, registrados em "Risks & Concerns" do `design.md`:

- Na última tentativa, com o banco fora na hora de marcar, a tarefa que executou é dada como perdida (A4).
- Um pedido de mais de 10 MB com o token no endereço faz o Next.js gravar o endereço no log (D2).

## Meus exemplos

Valores que nem a spec nem os checks citam, rodados pela api em `31ef6a7`; os dois passaram:

1. Nome de 80 emojis é aceito no aceite do convite, e de 81 é recusado com 422.
2. O convite abre e aparece na lista um milissegundo antes de completar 7 dias, e não no instante exato.

Também conferi o caso do F2: recusado com 409 enquanto a pessoa está na outra loja, aceito com 204 depois que ela sai.

## Testes das tarefas finais

- T31: a jornada usa api, worker, web, banco e Mailpit reais. A remoção (TEAM-50) foi quebrada (quem foi removido continuava na loja) e o teste falhou. Um registro do endereço no log da web também o derrubou.
- T32: tirar o acesso da tabela pelo teclado, a quebra de linha dos nomes longos (janelas e páginas de link) ou o contorno de foco derruba os testes.
- T33: li o teste; o resultado dele está em `proofs.md`.
- T34 e T35: os testes provam os itens.

## Testes renomeados

Os títulos novos dizem o que os testes provam.
