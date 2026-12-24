# Decisões de arquitetura (ADRs)

Um **ADR** (Architecture Decision Record) registra uma decisão técnica difícil de reverter: o problema, a escolha, o que foi descartado e o preço a pagar. Ele serve para que alguém entenda, meses depois, **por que** o sistema é assim.

## Índice

| ADR | Decisão | Status |
|---|---|---|
| [0001](0001-modular-monolith.md) | Monólito modular com worker separado | Aceito |
| [0002](0002-postgresql-prisma.md) | PostgreSQL com Prisma | Aceito |
| [0003](0003-multi-tenancy.md) | Banco compartilhado, `tenant_id` e Row-Level Security | Aceito |
| [0004](0004-capacity-reservation.md) | Reserva por capacidade com `UPDATE` condicional | Aceito |
| [0005](0005-payments-asaas.md) | Pagamentos com Asaas | Aceito |
| [0006](0006-authentication.md) | Sessão no PostgreSQL, só para a equipe | Aceito |
| [0007](0007-postgres-outbox.md) | Outbox no PostgreSQL, sem Redis na v1.0 | Aceito |
| [0008](0008-aws-hosting.md) | AWS ligada por períodos | Substituído pelo 0010 |
| [0009](0009-rabbitmq-messaging.md) | RabbitMQ a partir da v1.1 | Aceito |
| [0010](0010-ec2-hosting.md) | Uma máquina EC2 com Docker Compose | Aceito |

## Status

- **Proposto:** recomendação escrita, ainda em revisão. Pode mudar sem um novo ADR.
- **Aceito:** decidido. Orienta a implementação.
- **Substituído:** trocado por outro ADR. O texto antigo fica, com um link para o novo.

## Quando escrever um

Quando a escolha afeta vários módulos, custa caro para desfazer ou gera a pergunta "por que não usaram X?". Escolhas locais ficam no pull request.

## Modelo

```markdown
# ADR 0000: título com a decisão

| | |
|---|---|
| **Status** | Proposto |
| **Data** | DD/MM/AAAA |

## Contexto
Qual problema existe e quais limites importam?

## Decisão
O que será feito?

## Alternativas avaliadas
O que mais resolveria e por que não foi escolhido?

## Consequências
O que melhora e o que piora?

## Quando rever
Qual fato mudaria a decisão?
```
