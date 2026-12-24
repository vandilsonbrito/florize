# Modelo C4: Florize v1.0

| | |
|---|---|
| **Status** | Proposto. Nada descrito aqui foi implementado ainda |
| **Atualizado em** | 24/12/2026 |

O C4 descreve um sistema em quatro níveis de zoom: contexto, containers, componentes e código. Cada nível responde a uma pergunta diferente, e por isso cada diagrama mostra só o que importa naquele nível.

Este documento mostra **as partes e quem chama quem**. A ordem dos passos e o tratamento de falhas estão no [System Design](SYSTEM_DESIGN.md).

**Como ler:** a seta sai de quem inicia a chamada. A resposta volta pelo mesmo caminho e não é desenhada.

## Nível 1: contexto

*Quem usa o Florize e de quais sistemas externos ele depende?*

```mermaid
flowchart TB
    customer(["Cliente"])
    staff(["Equipe da loja<br/>owner e staff"])

    subgraph scope["Plataforma"]
        florize["Florize<br/>Loja online com capacidade por horário"]
    end

    asaas["Asaas<br/>Provedor de pagamento"]
    email["Serviço de e-mail"]
    viacep["ViaCEP<br/>Endereço a partir do CEP"]

    customer -->|"Compra e acompanha o pedido"| florize
    staff -->|"Configura a loja e opera os pedidos"| florize
    customer -->|"Paga com Pix na página do provedor"| asaas
    florize -->|"Cria checkout, consulta e estorna"| asaas
    asaas -->|"Avisa mudanças por webhook"| florize
    florize -->|"Solicita o envio de mensagens"| email
    florize -->|"Consulta só o CEP"| viacep
    email -->|"Entrega avisos"| customer
    email -->|"Entrega convites e recuperação de senha"| staff
```

- **Webhook** é uma chamada HTTP que o provedor faz para o Florize quando algo acontece, como um pagamento aprovado.
- O cliente não tem login. Ele acompanha o pedido por um link secreto.
- O cliente informa CPF e dados de pagamento ao Asaas, nunca ao Florize (RN-20 dos [requisitos](../product/REQUIREMENTS.md)).
- O destinatário do presente não aparece porque não interage com o sistema.
- Na v1.0, todas as lojas usam uma única conta Asaas de sandbox (ambiente de testes). O repasse para cada loja está fora do escopo ([ADR 0005](ADR/0005-payments-asaas.md)).

## Nível 2: containers

*Quais partes rodam ou guardam dados, e como conversam?*

No C4, **container** é uma aplicação ou um armazenamento de dados, e não necessariamente um container Docker.

```mermaid
flowchart LR
    customer(["Cliente"])
    staff(["Equipe da loja"])

    subgraph florize["Florize"]
        web["web<br/>Next.js<br/>Vitrine e painel"]
        api["api<br/>NestJS<br/>API REST em /api/v1"]
        worker["worker<br/>NestJS, mesma imagem da api<br/>Tarefas em segundo plano"]
        db[("PostgreSQL<br/>Dados, outbox e eventos")]
        s3[("S3<br/>Fotos dos produtos")]
    end

    asaas["Asaas"]
    email["Serviço de e-mail"]
    viacep["ViaCEP"]

    customer -->|"HTTPS"| web
    staff -->|"HTTPS"| web
    web -->|"JSON sobre HTTP"| api
    web -->|"Envio de foto"| s3
    api -->|"SQL"| db
    worker -->|"SQL"| db
    api -->|"Cria checkout"| asaas
    api -->|"Consulta CEP"| viacep
    asaas -->|"Webhook"| api
    worker -->|"Consulta e estorna"| asaas
    worker -->|"Envia"| email
```

| Container | Responsabilidade | O que não faz |
|---|---|---|
| **web** | Páginas da vitrine (`/loja/{slug}`) e do painel, no servidor e no navegador | Não acessa o banco nem o Asaas |
| **api** | Valida entradas, autoriza e executa as operações pedidas por HTTP | Não processa a regra de negócio do webhook na requisição |
| **worker** | Processa pagamentos, expirações, estornos e e-mails | Não recebe tráfego público |
| **PostgreSQL** | Guarda os dados e também a fila de tarefas | Não é acessado pela web |
| **S3** | Guarda os arquivos das fotos | Não guarda dados de pedidos |

Toda a comunicação externa usa HTTPS. O webhook chega em `POST /api/v1/webhooks/asaas`. O desenho não mostra quatro detalhes importantes:

1. **A api e o worker não se chamam.** A api grava uma tarefa na *outbox*, uma tabela que funciona como fila, na mesma transação dos dados. O worker busca as tarefas nessa tabela ([ADR 0007](ADR/0007-postgres-outbox.md)).
2. **O webhook só é registrado na requisição.** A api confere o token do Asaas, salva o evento e a tarefa, e responde 200. O worker confirma o pedido depois.
3. **A foto não passa pela api.** A api gera uma *URL pré-assinada*, um endereço temporário que autoriza um envio específico. O navegador envia o arquivo direto ao S3, que é outra origem. Por isso, o bucket precisará de uma regra de CORS (permissão para chamadas entre domínios), embora web e api dispensem isso por usarem o mesmo domínio.
4. **O navegador também chama a api.** A seta de `web` para `api` representa tanto o código no navegador quanto o servidor do Next.js.

## Nível 3: componentes da api

*Como a api é dividida por dentro, e quem pode depender de quem?*

A api será um **monólito modular**: uma única aplicação, dividida em módulos com fronteiras explícitas ([ADR 0001](ADR/0001-modular-monolith.md)). As setas entre módulos são as dependências de código permitidas, as mesmas do [System Design](SYSTEM_DESIGN.md).

```mermaid
flowchart TB
    subgraph api["api e worker: mesmo código"]
        notifications["notifications<br/>E-mails"]
        orders["orders<br/>Checkout e ciclo do pedido"]
        identity["identity<br/>Usuários, senhas e sessões"]
        catalog["catalog<br/>Produtos e fotos"]
        scheduling["scheduling<br/>Agenda, vagas e áreas de entrega"]
        payments["payments<br/>Cobrança, webhook e estorno"]
        tenants["tenants<br/>Loja, vínculos e convites"]
        shared["shared<br/>Banco, outbox e contexto da loja"]
    end

    s3[("S3")]
    asaas["Asaas"]
    email["Serviço de e-mail"]

    notifications --> orders
    notifications --> tenants
    notifications --> identity
    orders --> catalog
    orders --> scheduling
    orders --> payments
    orders --> tenants
    catalog --> tenants
    scheduling --> tenants
    tenants --> identity
    catalog -->|"URL pré-assinada"| s3
    payments -->|"porta PaymentProvider"| asaas
    notifications -->|"porta EmailSender"| email
```

Todos os módulos podem usar `shared`; essas setas foram omitidas para não poluir o desenho. `shared` não depende de nenhum módulo.

| Módulo | Pode chamar | Para quê |
|---|---|---|
| `orders` | `catalog`, `scheduling`, `payments`, `tenants` | Revalidar preços, reservar ou devolver vagas, cobrar, estornar e ler dados da loja |
| `scheduling` | `tenants` | Ler fuso horário, antecedência mínima e limite de dias |
| `catalog` | `tenants` | Ler a configuração da loja |
| `tenants` | `identity` | Ligar usuários à loja, no cadastro e nos convites |
| `notifications` | `orders`, `tenants`, `identity` | Buscar os dados do pedido, do convite ou da recuperação de senha no momento do envio |
| `identity`, `payments` | Nenhum módulo de negócio | |

**Regras de dependência**

- Um módulo nunca lê a tabela de outro. Ele chama o serviço de aplicação que o outro expõe.
- Não pode haver ciclos. `payments` registra o aviso do Asaas na outbox, e quem consome essa tarefa no worker é `orders`. Assim, `payments` não precisa conhecer `orders`. O mesmo vale para os avisos do pedido: `orders` grava a tarefa e `notifications` a consome.
- A autenticação será aplicada na montagem da aplicação. Os módulos leem o usuário e a loja atuais do contexto em `shared`.
- A tarefa de e-mail leva só o ID do registro. O link com token é recalculado no envio e nunca fica em claro no banco ([ADR 0006](ADR/0006-authentication.md)).
- **Porta** é uma interface que esconde um serviço externo. `PaymentProvider` terá duas implementações: `AsaasProvider` e `FakePaymentProvider`, usada nos testes.

`scheduling`, `orders` e `payments` terão as quatro camadas: `domain`, `application`, `infrastructure` e `presentation`. Os demais serão mais enxutos, porque têm poucas regras.

## Implantação planejada na AWS

*Onde cada container vai rodar?*

```mermaid
flowchart TB
    browser(["Navegador"])
    asaas["Asaas"]
    viacep["ViaCEP"]

    entry["Entrada HTTPS<br/>Endereço gratuito da hospedagem"]

    subgraph aws["AWS"]
        subgraph vpc["VPC: rede privada do projeto"]
            subgraph public["Subnets públicas"]
                alb["ALB<br/>Balanceador"]
                nat["NAT Gateway<br/>Saída para a internet"]
            end
            subgraph private["Subnets privadas"]
                web["web<br/>ECS Fargate, 1 instância"]
                api["api<br/>ECS Fargate, 1 instância"]
                worker["worker<br/>ECS Fargate, 1 instância"]
                rds[("RDS PostgreSQL<br/>Single-AZ")]
            end
        end
        s3[("S3")]
        ses["SES<br/>E-mail"]
    end

    browser -->|"HTTPS"| entry
    asaas -->|"Webhook por HTTPS"| entry
    entry --> alb
    browser -->|"Upload pré-assinado"| s3
    alb -->|"/api/*"| api
    alb -->|"Demais rotas"| web
    api -->|"SQL"| rds
    worker -->|"SQL"| rds
    api -->|"Saída"| nat
    worker -->|"Saída"| nat
    nat -->|"HTTPS"| asaas
    nat -->|"HTTPS"| viacep
    nat -->|"HTTPS"| ses
```

| Serviço fora do desenho | Uso |
|---|---|
| ECR | Imagens Docker |
| Secrets Manager | Senhas e chaves |
| CloudWatch | Logs, métricas e alertas |
| Terraform e GitHub Actions | Criação do ambiente e deploy com credenciais temporárias (OIDC), sem chave fixa |

- **Só o ALB recebe tráfego de fora dentro da VPC.** Aplicações e banco ficam em subnets privadas.
- **Não há domínio próprio.** A entrada HTTPS usa um endereço gratuito. A peça exata e a hospedagem da `web`, na AWS ou na Vercel, serão escolhidas na etapa 8. O desenho mostra a opção com tudo na AWS.
- **Uma instância de cada aplicação** significa que uma falha ou um deploy pode causar indisponibilidade. O limite de tentativas em memória também só é correto com uma instância da api.
- **Single-AZ** significa que o banco fica em uma única zona de disponibilidade, sem réplica pronta para assumir. É uma troca aceita para reduzir custo na demonstração.
- **O SES ficará em modo restrito**, enviando só a endereços verificados, porque sem domínio não dá para autenticar o remetente.
- O ambiente será ligado por períodos. Custos, créditos e alternativas estão no [ADR 0008](ADR/0008-aws-hosting.md).

Dois pontos ficam em aberto até a etapa 8 do [roadmap](../product/ROADMAP.md): por qual endereço o servidor do Next.js chamará a api dentro da AWS, e como as fotos serão servidas aos visitantes (bucket público, CDN ou URL assinada).

## Por que não há nível 4

O nível 4 mostraria classes e funções. Um diagrama desses, mantido à mão, ficaria desatualizado a cada refatoração, e o próprio código responde melhor a essa pergunta. As tabelas, que mudam menos e têm regras importantes, estão no [Banco de dados](DATABASE_DESIGN.md).

## Quando atualizar

Atualize este documento no mesmo pull request que criar um container, um módulo, uma dependência entre módulos ou uma integração externa.
