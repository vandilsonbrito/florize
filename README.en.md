# Florize

[Português](README.md) | **English**

A SaaS platform that lets flower shops sell online **without accepting more orders than they can produce**. Each shop sets how many arrangements it can prepare per time window, and customers can only buy where there is room left.

> **Status:** v1.0 in progress. Sign-up and team, products, delivery areas, schedule, storefront, checkout with a simulated payment, the orders of the day in the dashboard and order tracking for the customer, through a secret link, with an e-mail on confirmation and when the order leaves for delivery, already work. Each shop shows its own logo and colour throughout the purchase, photos have a copy of up to 480 px so that they load fast, and on a computer the purchase uses two columns. Pix through Asaas, cancellation with refund (and its e-mails), printing and deployment are still to come. The documents describe the whole v1.0. Detailed documentation is in Portuguese.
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

## Running the project

What you need:

- **Docker running:** Docker Engine 25 or newer, with Docker Compose 2.24 or newer. Docker Desktop 4.27 already ships Engine 25. The project was tested with Engine 27.3 and Compose 2.30.
- **Node.js 24.**
- **Disk space:** about 6 GB for images and build cache. Keep 8 GB free to be comfortable.

In the project folder:

```bash
node scripts/up.ts
```

There is nothing to install, no file to create and no account to open. The first run downloads and builds the images, which takes a few minutes. At the end the command shows the addresses. Its messages are in Portuguese.

| What it opens | Address | Variable that changes the port |
|---|---|---|
| Web | http://localhost:3000 | `WEB_PORT` |
| Interface components | http://localhost:3000/componentes | `WEB_PORT` |
| Api | http://localhost:3001/api/v1/health | `API_PORT` |
| Mailbox (Mailpit) | http://localhost:8025 | `MAILPIT_UI_PORT` |
| Outgoing email (SMTP) | port 1025 | `MAILPIT_SMTP_PORT` |
| PostgreSQL | port 5440 | `POSTGRES_PORT` |
| Photos (SeaweedFS, S3 compatible) | port 8333 | `S3_PORT` |

The ports of the containers are open only on your own machine. If one is already in use, the command tells you which. To change it: `WEB_PORT=3010 node scripts/up.ts`.

Other commands:

| To | Command |
|---|---|
| Update after changing the code | `node scripts/up.ts` |
| See the log of a service | `docker compose logs api` |
| Stop, keeping the data | `docker compose stop` |
| Remove the containers and **erase the data** | `docker compose down --volumes` |

### Editing the code

In editing mode, the api and the web run directly on your machine and reload on every change. The database, Mailpit and the photos stay in containers.

```bash
corepack enable
pnpm install
pnpm dev
```

- `corepack enable` is only needed the first time. It installs the pnpm version set by the project.
- `pnpm dev` stops the api, worker and web containers, because it uses ports 3000 and 3001. Stop it with `Ctrl+C`. To go back to the full environment, run `node scripts/up.ts`.
- To create a migration: `pnpm --filter @florize/api migrate:dev --name migration_name`.
- The local database connections are in `infra/local.env`. If you change `POSTGRES_PORT`, set the three variables of that file in the terminal with the new port.

The checks are `pnpm lint`, `pnpm typecheck`, `pnpm test:unit`, `pnpm test:integration` and `pnpm test:stack`. The last two need Docker running.

## Design

In Portuguese:

- [Screen guide](docs/design/COMECE-AQUI.md): screens, routes, rules and open points
- [Design system](docs/design/design-system/README.md): copy, colors, typography, components and accessibility
