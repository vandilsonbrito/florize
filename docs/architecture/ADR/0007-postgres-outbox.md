# ADR 0007: outbox no PostgreSQL, sem Redis na v1.0

| | |
|---|---|
| **Status** | Aceito |
| **Data** | 23/12/2026 |

## Contexto

Confirmar um pedido envolve salvar no banco e enviar um e-mail. São dois sistemas, e nenhuma transação cobre os dois. Se o processo cair no meio, o pedido fica confirmado e o cliente não é avisado. O mesmo vale para expirar reservas e pedir estornos.

## Decisão

Usaremos o padrão **transactional outbox**: a tarefa é gravada em `outbox_messages` **na mesma transação** que muda o pedido. Ou os dois são salvos, ou nenhum.

O worker executa as tarefas:

1. Busca um lote com `FOR UPDATE SKIP LOCKED`, que pula linhas já em uso por outro worker.
2. Marca `locked_until` e encerra a transação **antes** de chamar a rede.
3. Executa e marca como processada.
4. Em caso de erro, tenta de novo com espera crescente. Após o limite de tentativas, marca `dead_at` e gera alerta.

`available_at` permite agendar. A expiração do pedido é uma tarefa para daqui a 20 minutos.

A entrega é **"ao menos uma vez"**: uma tarefa pode repetir se o worker cair antes de marcá-la. Por isso, cada consumidor precisa ser **idempotente**, ou seja, repetir sem duplicar o efeito.

## Alternativas avaliadas

- **Chamar o serviço logo após salvar.** É o mais simples, mas perde a tarefa se o processo cair.
- **Redis com BullMQ.** Oferece repetição, agendamento e painel prontos. Porém, gravar no banco e no Redis recria o problema original, e a outbox continuaria necessária. Seria mais um serviço para pagar.
- **RabbitMQ já na v1.0.** Também depende da outbox para não perder mensagens. Com um só worker e poucas tarefas, adiaria a entrega sem resolver um problema da v1.0. Entra na v1.1 ([ADR 0009](0009-rabbitmq-messaging.md)).
- **Amazon SQS.** Tem a mesma limitação da gravação dupla e complica o ambiente local.
- **pg-boss ou Graphile Worker.** São filas prontas sobre PostgreSQL e exigiriam **menos código próprio**. A versão manual foi preferida porque o mecanismo é pequeno, a gravação junto com o pedido fica explícita e a mesma tabela servirá de origem para o RabbitMQ na v1.1. É a alternativa a adotar se a manutenção pesar antes disso.

## Consequências

**Boas**
- Nenhuma tarefa se perde entre salvar e executar.
- Não há serviço novo na v1.0.
- A v1.1 publicará no RabbitMQ a partir da mesma tabela, sem mudar a forma como os pedidos são gravados.

**Ruins**
- O worker consulta o banco em intervalos, o que adiciona carga e um pequeno atraso.
- Repetição, alerta e limpeza de registros antigos são responsabilidade nossa.
- Um e-mail pode chegar duplicado em uma falha rara. Aceitamos isso.
- A ordem entre tarefas não é garantida. Cada uma confere o estado atual do pedido.

## Quando rever

- Se a tabela virar gargalo medido no banco.
- Se a api passar a ter duas ou mais instâncias, o limite de tentativas exigirá um contador compartilhado, como o Redis. A outbox pode continuar.
