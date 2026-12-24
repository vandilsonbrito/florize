# ADR 0003: banco compartilhado com `tenant_id` e Row-Level Security

| | |
|---|---|
| **Status** | Aceito |
| **Data** | 23/12/2026 |

## Contexto

Várias lojas usam a mesma plataforma. Cada loja é um **tenant** (inquilino). Mostrar o pedido de uma loja para outra é a pior falha possível aqui, e basta esquecer um `WHERE` para causá-la.

## Decisão

Banco e schema compartilhados, com três barreiras:

1. **Filtro explícito** por `tenant_id` nos repositórios.
2. **Row-Level Security (RLS)**, recurso do PostgreSQL que esconde linhas conforme uma política. Usaremos `FORCE`, para valer também para o dono da tabela.
3. **Chave estrangeira composta** `(tenant_id, id)`. Ela é necessária porque o PostgreSQL ignora o RLS ao verificar chaves estrangeiras. Sem ela, um pedido poderia apontar para o produto de outra loja.

A loja atual é definida por transação, com `set_config('app.tenant_id', $1, true)`. O `true` faz o valor sumir no fim da transação e não vazar para a próxima requisição que usar a mesma conexão. Sem esse valor, a consulta devolve zero linhas.

- No painel, a loja vem do vínculo do usuário. Na vitrine, vem do endereço. **Nunca do corpo da requisição.**
- O usuário de banco da aplicação não é dono das tabelas nem ignora o RLS. As migrations usam outro usuário.

Tabelas globais e técnicas, como `users` e `outbox_messages`, ficam **sem RLS**, porque são lidas antes de saber qual é a loja. A lista está no [desenho do banco](../DATABASE_DESIGN.md).

## Alternativas avaliadas

- **Só o filtro na aplicação.** Bem mais simples e comum. Um único esquecimento vaza dados, e nada avisa.
- **Só o RLS.** Menos código. Porém, um erro de configuração desligaria a única proteção, e o filtro explícito deixa a intenção clara.
- **Um schema por loja.** Isola melhor, mas cada migration roda uma vez por loja.
- **Um banco por loja.** É o isolamento mais forte e o mais caro de operar. Faria sentido com exigência contratual.

## Consequências

**Boas**
- Um filtro esquecido devolve vazio, em vez de dados alheios.
- Há uma só migration para todas as lojas.

**Ruins**
- Toda consulta de loja roda em uma transação, com mais idas ao banco.
- Um resultado vazio inesperado pode ser contexto ausente, o que confunde a depuração.
- As tabelas sem RLS dependem só do código e pedem revisão cuidadosa.
- Uma loja muito movimentada pode afetar as outras.
- O RLS não separa `owner` de `staff`. Isso continua na aplicação.

## Quando rever

- Se um cliente exigir isolamento físico.
- Se o custo das transações impedir as metas de resposta dos [requisitos](../../product/REQUIREMENTS.md).
