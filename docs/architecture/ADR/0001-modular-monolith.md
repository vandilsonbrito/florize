# ADR 0001: monólito modular com worker separado

| | |
|---|---|
| **Status** | Aceito |
| **Data** | 23/12/2026 |

## Contexto

O Florize reúne áreas com regras próprias: catálogo, agenda, pedidos, pagamentos e avisos. A equipe é mínima e ainda não há usuários.

O fluxo mais delicado cruza duas áreas. Criar o pedido e ocupar a vaga precisam acontecer juntos ou não acontecer. Em um único banco, uma transação resolve isso.

## Decisão

A API será um **monólito modular**: uma única aplicação NestJS, dividida em módulos com fronteiras explícitas.

- Módulos: `identity`, `tenants`, `catalog`, `scheduling`, `orders`, `payments` e `notifications`, além de `shared`.
- Um módulo não lê a tabela de outro. Ele chama o serviço de aplicação que o outro expõe.
- `orders` coordena o checkout. `scheduling` reserva e libera vagas. `payments` fala com o provedor.
- As camadas completas (domínio, aplicação, infraestrutura e apresentação) ficam só em `scheduling`, `orders` e `payments`, onde há regra de negócio de verdade.
- O **worker**, processo que executa tarefas em segundo plano, usa a mesma imagem da API com outro ponto de entrada.

O front-end em Next.js fica no mesmo monorepo. O [System Design](../SYSTEM_DESIGN.md) mostra os fluxos.

## Alternativas avaliadas

- **Tudo no Next.js.** Seria o mais simples, com um só aplicativo. Foi descartado porque o worker, os webhooks e o WebSocket da v1.2 pedem processos de longa duração. O NestJS também oferece módulos e injeção de dependência, que ajudam a manter as fronteiras e a compartilhar regras entre api e worker.
- **Monólito sem fronteiras.** Rápido no início. O custo aparece depois, quando qualquer parte do código altera pedidos ou vagas.
- **Microsserviços.** Permitem escalar e publicar cada parte sozinha. Aqui, trocariam uma transação local por compensações entre serviços, sem equipe ou carga que justifique isso.

## Consequências

**Boas**
- Pedido e reserva usam a mesma transação.
- Há um só repositório, um só build e uma só depuração.
- Um módulo pode ser extraído no futuro com menos trabalho.

**Ruins**
- As fronteiras dependem de disciplina: nada no banco impede um módulo de ler a tabela de outro.
- Consultas que cruzam módulos exigem mais código do que um `JOIN`.
- Um defeito grave na API afeta todos os módulos.
- A transação compartilhada acopla `orders` e `scheduling`. Separá-los depois exigiria redesenhar o checkout.

## Quando rever

- Se um módulo precisar escalar ou ser publicado em ritmo muito diferente dos outros.
- Se equipes distintas passarem a disputar o mesmo código.
