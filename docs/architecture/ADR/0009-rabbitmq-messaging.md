# ADR 0009: RabbitMQ a partir da v1.1

| | |
|---|---|
| **Status** | Aceito |
| **Data** | 23/12/2026 |

## Contexto

Na v1.0, um único worker executa todas as tarefas da outbox ([ADR 0007](0007-postgres-outbox.md)). Duas necessidades mudam isso:

1. **Responsabilidades com ritmos diferentes.** Uma lentidão no serviço de e-mail não deve atrasar a confirmação de um pagamento ou um estorno.
2. **O mesmo evento para mais de um destino.** Quando um pedido muda de status, o e-mail e o painel em tempo real da v1.2 precisam saber. O painel fica conectado à api, que é um processo separado do worker.

O volume esperado, sozinho, **não** justifica a mudança.

## Decisão

Adotar o **RabbitMQ**, um intermediário que recebe mensagens e as entrega a consumidores.

```mermaid
flowchart LR
    db[("PostgreSQL<br/>outbox")] --> relay["worker<br/>publicador"]
    relay --> mq{{"RabbitMQ"}}
    mq --> pay["Fila de pagamentos"]
    mq --> mail["Fila de e-mails"]
    mq --> rt["Uma fila por instância da api<br/>v1.2"]
```

- **A outbox continua.** O pedido e a mensagem são salvos juntos. Sem ela, o sistema poderia salvar o pedido e cair antes de publicar.
- **Publicação:** a mensagem só é marcada como publicada após a [confirmação do RabbitMQ](https://www.rabbitmq.com/docs/confirms).
- **Consumo:** o consumidor confirma a mensagem depois de concluir o trabalho. Se cair antes, ela é entregue de novo.
- **Falhas:** após um número limitado de tentativas, a mensagem vai para uma **fila de falhas** (dead letter queue) e gera alerta.
- **Agendamentos** ficam no PostgreSQL. A expiração do pedido só é publicada quando vence.
- **Conteúdo:** a mensagem leva ID, tipo, versão, loja e ID do registro, sem dados pessoais.

A entrega continua sendo "ao menos uma vez". Os consumidores precisam aceitar mensagens repetidas e fora de ordem, conferindo o estado atual no banco.

## Alternativas avaliadas

- **Continuar só com a outbox.** É o **mais simples** e suportaria a carga prevista, até com workers separados por tipo de tarefa. Entregar o mesmo evento a vários destinos, inclusive à api, exigiria construir parte do que o RabbitMQ já oferece.
- **`LISTEN/NOTIFY` do PostgreSQL.** Avisa outros processos sem serviço novo, mas não guarda o aviso para quem estiver desconectado. Resolveria só o tempo real.
- **Kafka.** Guarda um histórico de eventos que vários sistemas podem reler. É forte em alto volume e análise de dados, necessidades que o Florize não tem.
- **Amazon SQS com SNS.** Cobre filas e distribuição sem servidor para operar. Prende a solução à AWS, que pode ser trocada após os créditos ([ADR 0008](0008-aws-hosting.md)). É a alternativa mais forte se a AWS for definitiva.
- **Redis com BullMQ.** Ótimo para tarefas em Node.js. Distribuir um evento a vários destinos não é o seu foco.

## Consequências

**Boas**
- Pagamentos, e-mails e tempo real falham e escalam separadamente.
- Um destino novo não exige mudar quem publica o evento.
- Se o RabbitMQ cair, a outbox acumula as mensagens e publica depois.

**Ruins**
- É mais um serviço para operar, monitorar e atualizar.
- Um problema passa a ter mais lugares para investigar. O ID de correlação precisa seguir na mensagem.
- Com um só servidor, perder o disco perde as mensagens já publicadas. Será preciso conferir pagamentos pendentes periodicamente.
- **O custo na AWS é relevante.** No [Amazon MQ](https://aws.amazon.com/amazon-mq/pricing/), o serviço gerenciado, um exemplo oficial usa US$ 0,2734 por hora por instância `mq.m7g.large` em `us-east-1`, cerca de US$ 200 por mês. O preço da menor opção não foi confirmado.

## A decidir na v1.1

- Onde rodar: Amazon MQ, container próprio ou outro serviço gerenciado. O ambiente local usará Docker.
- Limite de tentativas e tempo de espera entre elas.

## Quando rever

- Se o custo ou a operação pesarem mais que o isolamento entre filas.
- Se surgir a necessidade de reler o histórico de eventos.
