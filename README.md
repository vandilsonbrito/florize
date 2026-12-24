# Florize

**Português** | [English](README.en.md)

Plataforma SaaS para floriculturas venderem online **sem aceitar mais pedidos do que conseguem produzir**. Cada loja define quantos arranjos prepara por horário, e o cliente só consegue comprar onde ainda há vaga.

> **Status:** planejamento. Ainda não há código. Os documentos descrevem o que será construído.
>
> O Florize é um projeto de portfólio conduzido como um produto real. Ele não tem clientes, e a demonstração usa dados fictícios e pagamentos em sandbox.

## O problema

Em datas de pico, a floricultura recebe pedidos por vários canais para o mesmo horário. Um e-commerce comum controla o estoque do produto, mas não a capacidade de produção. O resultado é aceitar 20 arranjos quando só dá para montar 10.

## Os desafios de engenharia

| Desafio | Abordagem | Decisão |
|---|---|---|
| Duas pessoas disputam a última vaga | Reserva atômica no PostgreSQL | [ADR 0004](docs/architecture/ADR/0004-capacity-reservation.md) |
| Uma loja não pode ver dados de outra | Filtro na aplicação e Row-Level Security no banco | [ADR 0003](docs/architecture/ADR/0003-multi-tenancy.md) |
| O Pix é pago depois que a reserva expirou | Tentar recuperar a vaga ou estornar | [ADR 0005](docs/architecture/ADR/0005-payments-asaas.md) |
| O processo cai entre salvar o pedido e enviar o e-mail | Transactional outbox | [ADR 0007](docs/architecture/ADR/0007-postgres-outbox.md) |

## Escopo por versão

| Versão | Entrega |
|---|---|
| **v1.0** | Loja, agenda com capacidade, checkout com Pix em sandbox e gestão de pedidos |
| **v1.1** | Mensageria com RabbitMQ para e-mails, pagamentos e eventos |
| **v1.2** | Atualização em tempo real com WebSocket |
| **v1.3** | Assistente de IA para consultar a operação |

## Stack planejada

Next.js, NestJS, TypeScript, PostgreSQL, Prisma, Docker, GitHub Actions, Terraform e AWS. Pagamentos com Asaas. A partir da v1.1, RabbitMQ.

## Documentação

**Produto**
- [PRD](docs/product/PRD.md): problema, público, escopo e riscos
- [Requisitos](docs/product/REQUIREMENTS.md): requisitos funcionais, não funcionais e regras de negócio
- [User stories](docs/product/USER_STORIES.md): histórias e critérios de aceite
- [Roadmap](docs/product/ROADMAP.md): etapas e definição de pronto

**Arquitetura**
- [System Design](docs/architecture/SYSTEM_DESIGN.md): módulos, fluxos críticos e falhas
- [Modelo C4](docs/architecture/C4_MODEL.md): diagramas de contexto, containers e componentes
- [Banco de dados](docs/architecture/DATABASE_DESIGN.md): entidades, restrições e índices
- [ADRs](docs/architecture/ADR/README.md): decisões técnicas e alternativas

**Design**
- [Guia de telas](docs/design/COMECE-AQUI.md): telas, rotas, regras e pendências
- [Design system](docs/design/design-system/README.md): textos, cores, tipografia, componentes e acessibilidade
