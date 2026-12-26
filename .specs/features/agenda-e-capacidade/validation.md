# Agenda e capacidade: prova dos testes da reserva

**Data**: 2026-12-26. **Código**: `apps/api/src/scheduling/infrastructure/slot.repository.ts`. **Testes**: `apps/api/test/schedule-reserve.int.test.ts`.

Cada condição do comando de reserva foi retirada sozinha, e os testes da reserva rodaram. As 15 retiradas fizeram ao menos um teste falhar. O código voltou ao normal depois, conferido com `git diff`.

| Comando | Condição retirada | Teste que falhou |
| --- | --- | --- |
| Criar o registro | o horário é da loja | AGEN-100 keeps the stores apart even where row-level security does not apply |
| Criar o registro | só o horário pedido | AGEN-100 keeps the stores apart even where row-level security does not apply (e mais 2) |
| Criar o registro | o horário continua na semana | AGEN-98 refuses a removed time in a date without its record |
| Criar o registro | dia da semana da data | AGEN-98 refuses a date of another weekday |
| Criar o registro | ignorar registro existente ou cruzado (`ON CONFLICT`) | AGEN-16 keeps a record of the time in the date from the first reservation on (e mais 8) |
| Ocupar as vagas | o registro é da loja | AGEN-100 keeps the stores apart even where row-level security does not apply |
| Ocupar as vagas | o horário pedido | AGEN-87 changes only the record of the time and of the date asked for |
| Ocupar as vagas | a data pedida | AGEN-87 changes only the record of the time and of the date asked for (e mais 2) |
| Ocupar as vagas | não está bloqueado | AGEN-36 refuses a blocked time |
| Ocupar as vagas | há vagas livres | AGEN-87 takes all the places asked for, or none (e mais 2) |
| Ocupar as vagas | antecedência mínima | AGEN-50 uses the notice that the owner saved last (e mais 2) |
| Ocupar as vagas | limite de dias futuros | AGEN-88 counts the limit of days from today where the store is (e mais 1) |
| Ocupar as vagas | data não fechada | AGEN-42 refuses every time of a closed date, with and without a record |
| Ocupar as vagas | a data fechada é da mesma loja | AGEN-100 keeps the stores apart even where row-level security does not apply |
| Ocupar as vagas | a data fechada é a do registro | AGEN-42 refuses every time of a closed date, with and without a record |

Na primeira rodada duas retiradas passaram, as duas do filtro de loja: o RLS e o desfazer da transação as escondiam. O teste da AGEN-100 passou a conferir sem RLS, também quando quem chama continua a transação depois da recusa.

O roteiro foi executado de novo depois da T10, com o fechar e o bloquear feitos pelas rotas: as 15 retiradas continuam fazendo ao menos um teste falhar.

## A fila da loja

**Testes**: `apps/api/test/schedule-*.int.test.ts` (151). Cada trava de `week.repository.ts` foi desligada sozinha, e o arquivo voltou ao normal depois, conferido com `git diff`.

| Trava desligada | Testes que falharam |
| --- | --- |
| Exclusiva (`lockSchedule`) | AGEN-86 (as duas ordens), AGEN-85 e AGEN-40 (mudança durante uma reserva), AGEN-92 (dois salvamentos) |
| Compartilhada (`shareSchedule`) | AGEN-86 (as duas ordens), AGEN-85, AGEN-40 (mudança durante uma reserva) |

Na primeira rodada a AGEN-85 passou sem a trava compartilhada: ela esperava 300 ms para concluir que o fechamento estava parado, e com a máquina carregada ele demorava mais do que isso sem esperar ninguém. Agora o teste espera o banco mostrar a mudança parada na fila da loja (`pg_locks`).
