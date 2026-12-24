# ADR 0004: reserva por capacidade com `UPDATE` condicional

| | |
|---|---|
| **Status** | Aceito |
| **Data** | 23/12/2026 |

## Contexto

Em dia de pico, o limite da loja é o trabalho de montagem. Duas pessoas podem disputar a última vaga no mesmo instante. Se o sistema lê "resta 1" para as duas e depois grava, vende duas vezes. Isso é uma **condição de corrida**.

## Decisão

**Unidade.** A loja define quantos arranjos prepara por horário. Cada arranjo ocupa uma vaga. A v1.0 não controla flores nem receitas.

**Mecanismo.** Cada data e horário terá uma linha em `capacity_slots`, criada na primeira reserva ou no primeiro ajuste. Reservar é um único comando:

```sql
UPDATE capacity_slots
SET reserved_units = reserved_units + :qty
WHERE tenant_id = :tenant AND id = :slot
  AND NOT is_blocked
  AND reserved_units + :qty <= capacity_units;
```

O PostgreSQL trava a linha durante o `UPDATE`. A segunda compra espera a primeira e reavalia a condição com o valor novo. Zero linhas alteradas significa "sem vaga", e a API responde 409.

Um `CHECK` no banco impede passar da capacidade mesmo com um defeito no código. O campo `holds_capacity` no pedido garante que as vagas sejam devolvidas uma única vez.

## Alternativas avaliadas

- **`SELECT ... FOR UPDATE` e depois gravar.** Também é correto e talvez mais fácil de ler. Exige uma ida a mais ao banco com a linha travada.
- **Isolamento `SERIALIZABLE`.** O banco detecta o conflito sozinho, mas a aplicação precisa repetir transações recusadas.
- **Trava ou contador no Redis.** Adiciona um serviço e um segundo lugar para a verdade, que pode divergir do pedido salvo.
- **Estoque de insumos.** Mais fiel à floricultura. Exige receitas, perdas e compras, e tira o foco da agenda.

## Consequências

**Boas**
- Reserva e pedido são gravados na mesma transação.
- Um protótipo em SQL, no PostgreSQL 14 local, aceitou exatamente 10 de 50 reservas simultâneas, em três rodadas. O script ainda não está no repositório. O teste pela API ainda será escrito na etapa 5.

**Ruins**
- Compras para o mesmo horário formam fila na mesma linha. A transação precisa ser curta.
- Um buquê simples e um arranjo complexo ocupam a mesma vaga.
- A loja pode ter vaga e não ter flores. Ela precisa marcar o produto como indisponível.
- Vagas ficam presas por até 20 minutos quando o cliente desiste.

## Quando rever

- Se o limite passar a ser por tipo de arranjo ou se entrega e retirada passarem a usar equipes diferentes.
- Se a fila em um horário aparecer no teste de carga.
