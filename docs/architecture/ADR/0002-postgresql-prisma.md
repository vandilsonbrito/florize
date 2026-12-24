# ADR 0002: PostgreSQL com Prisma

| | |
|---|---|
| **Status** | Aceito |
| **Data** | 23/12/2026 |

## Contexto

Os dados são relacionais: loja, produto, horário, pedido e pagamento. As regras mais importantes são restrições: não passar da capacidade, não misturar lojas, não duplicar pedidos.

Se a regra existir só no código, um defeito ou uma disputa entre requisições pode quebrá-la. O banco precisa ser a última barreira.

## Decisão

**PostgreSQL** como único banco da v1.0. Ele oferece, no mesmo produto, o que o projeto precisa:

- transações e `UPDATE` condicional para a [reserva](0004-capacity-reservation.md);
- Row-Level Security para o [isolamento entre lojas](0003-multi-tenancy.md);
- `EXCLUDE`, que recusa intervalos sobrepostos, como faixas de CEP;
- `FOR UPDATE SKIP LOCKED` para a [fila de tarefas](0007-postgres-outbox.md).

**Prisma** para o acesso comum e as migrations. Ele gera tipos TypeScript a partir do schema. O que ele não expressa será SQL escrito à mão:

- políticas de RLS, `CHECK` e `EXCLUDE` ficam em migrations SQL;
- a reserva e a busca de tarefas usam SQL parametrizado.

**Versões:** PostgreSQL 18 e Prisma 7. O Prisma 8 saiu em 22/12/2026 e é uma reescrita com outro sistema de migrations. Ficar no 7 mantém o SQL manual nas migrations, com o custo de uma migração futura.

## Alternativas avaliadas

**Banco**
- **MySQL.** Atende bem a lojas online, mas não tem Row-Level Security nem `EXCLUDE` nativos. Perderíamos duas barreiras.
- **MongoDB.** Bom para documentos de formato variável. Aqui, as relações e restrições são o centro do problema.

**Acesso a dados**
- **Drizzle ou Kysely.** Ficam mais próximos do SQL e combinariam bem com as partes manuais. São a alternativa mais forte. O Prisma ganha pelo schema legível e pelo fluxo de migrations, mas a diferença é pequena.
- **TypeORM.** Tem integração conhecida com o NestJS. A tipagem das consultas é menos rigorosa que a do Prisma.
- **SQL puro.** Dá controle total, com mais código repetido em operações simples.

## Consequências

**Boas**
- Regras críticas continuam valendo mesmo com um defeito na aplicação.
- Um só banco para operar, copiar e restaurar.
- Erros de tipo em consultas comuns aparecem na compilação.

**Ruins**
- Existem dois lugares para entender o banco: o schema do Prisma e o SQL manual.
- O RLS exige transações interativas do Prisma, que seguram uma conexão até terminar. Elas precisam ser curtas e nunca chamar a rede.
- Os testes precisam de um PostgreSQL real, porque um banco simulado não prova as restrições.

As tabelas e os índices estão no [desenho do banco](../DATABASE_DESIGN.md).

## Quando rever

- Se a maior parte das consultas virar SQL manual, o Prisma deixa de se pagar.
- Se as transações interativas esgotarem as conexões em teste de carga.
