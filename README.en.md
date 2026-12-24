# Florize

[Português](README.md) | **English**

A SaaS platform that lets flower shops sell online **without accepting more orders than they can produce**. Each shop sets how many arrangements it can prepare per time window, and customers can only buy where there is room left.

> **Status:** planning. There is no code yet. The documents describe what will be built. Detailed documentation is in Portuguese.
>
> Florize is a portfolio project run like a real product. It has no customers, and the demo uses fictitious data and sandbox payments.

## The problem

On peak dates, a flower shop receives orders from several channels for the same time window. A regular e-commerce tracks product stock, not production capacity, so the shop ends up accepting 20 arrangements when it can only make 10.

## Engineering challenges

| Challenge | Approach |
|---|---|
| Two people compete for the last spot | Atomic reservation in PostgreSQL |
| One shop must never see another shop's data | Application-level filter plus Row-Level Security |
| A Pix payment arrives after the reservation expired | Try to take the spot back, otherwise refund |
| The process crashes between saving an order and sending the email | Transactional outbox |

## Releases

| Version | Scope |
|---|---|
| **v1.0** | Storefront, capacity-based schedule, sandbox Pix checkout and order management |
| **v1.1** | Messaging with RabbitMQ for emails, payments and events |
| **v1.2** | Real-time updates over WebSocket |
| **v1.3** | Read-only AI assistant for shop operations |

## Planned stack

Next.js, NestJS, TypeScript, PostgreSQL, Prisma, Docker, GitHub Actions, Terraform and AWS. Payments through Asaas, a Brazilian payment provider. RabbitMQ from v1.1 onwards.

## Design

In Portuguese:

- [Screen guide](docs/design/COMECE-AQUI.md): screens, routes, rules and open points
- [Design system](docs/design/design-system/README.md): copy, colors, typography, components and accessibility
