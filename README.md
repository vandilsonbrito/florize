# Florize

**Português** | [English](README.en.md)

Plataforma SaaS para floriculturas venderem online **sem aceitar mais pedidos do que conseguem produzir**. Cada loja define quantos arranjos prepara por horário, e o cliente só consegue comprar onde ainda há vaga.

> **Status:** v1.0 em construção. Já funcionam o cadastro e a equipe, os produtos, as áreas de entrega, a agenda, a loja, a compra com pagamento simulado, os pedidos do dia no painel e o acompanhamento pelo cliente, por um link secreto, com e-mail na confirmação e na saída para entrega. Cada loja mostra a própria logo e cor em toda a compra, as fotos têm uma cópia de até 480 px para carregar rápido, e no computador a compra usa duas colunas. Faltam o Pix pelo Asaas, o cancelamento com estorno (e os e-mails que o acompanham), a impressão e a publicação. Os documentos descrevem a v1.0 inteira.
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

## Como rodar

O que é preciso ter:

- **Docker ligado:** Docker Engine 25 ou mais novo, com Docker Compose 2.24 ou mais novo. O Docker Desktop 4.27 já traz o Engine 25. O projeto foi testado com Engine 27.3 e Compose 2.30.
- **Node.js 24.**
- **Espaço em disco:** cerca de 6 GB, entre imagens e cache de construção. Reserve 8 GB para ter folga.

Na pasta do projeto:

```bash
node scripts/up.ts
```

Não é preciso instalar dependências, criar arquivos nem ter conta em outro serviço. A primeira vez baixa e constrói as imagens, o que leva alguns minutos. No fim, o comando mostra os endereços:

| O que abre | Endereço | Variável que troca a porta |
|---|---|---|
| Web | http://localhost:3000 | `WEB_PORT` |
| Componentes da interface | http://localhost:3000/componentes | `WEB_PORT` |
| Api | http://localhost:3001/api/v1/health | `API_PORT` |
| Caixa de e-mails (Mailpit) | http://localhost:8025 | `MAILPIT_UI_PORT` |
| Envio de e-mails (SMTP) | porta 1025 | `MAILPIT_SMTP_PORT` |
| PostgreSQL | porta 5440 | `POSTGRES_PORT` |
| Fotos (SeaweedFS, compatível com S3) | porta 8333 | `S3_PORT` |

As portas dos contêineres só abrem na própria máquina. Se uma já estiver em uso, o comando avisa qual é. Para trocá-la: `WEB_PORT=3010 node scripts/up.ts`.

Outros comandos:

| Para | Comando |
|---|---|
| Atualizar depois de mudar o código | `node scripts/up.ts` |
| Ver o log de um serviço | `docker compose logs api` |
| Parar, sem perder os dados | `docker compose stop` |
| Remover os contêineres e **apagar os dados** | `docker compose down --volumes` |

### Editar o código

No modo de edição, a api e a web rodam direto na máquina e recarregam a cada mudança. O banco, o Mailpit e as fotos continuam em contêineres.

```bash
corepack enable
pnpm install
pnpm dev
```

- `corepack enable` só é preciso na primeira vez. Ele instala o pnpm na versão do projeto.
- `pnpm dev` para os contêineres da api, do worker e da web, porque usa as portas 3000 e 3001. Pare com `Ctrl+C`. Para voltar ao ambiente completo, rode `node scripts/up.ts`.
- Para criar uma migration: `pnpm --filter @florize/api migrate:dev --name nome_da_migration`.
- As conexões com o banco local estão em `infra/local.env`. Se trocar a `POSTGRES_PORT`, defina no terminal as três variáveis desse arquivo com a porta nova.

As verificações são `pnpm lint`, `pnpm typecheck`, `pnpm test:unit`, `pnpm test:integration` e `pnpm test:stack`. As duas últimas precisam do Docker ligado.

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
- [Guia de engenharia](docs/architecture/ENGINEERING_GUIDE.md): estrutura dos módulos, erros, validação e testes
- [ADRs](docs/architecture/ADR/README.md): decisões técnicas e alternativas

**Design**
- [Guia de telas](docs/design/COMECE-AQUI.md): telas, rotas, regras e pendências
- [Design system](docs/design/design-system/README.md): textos, cores, tipografia, componentes e acessibilidade
