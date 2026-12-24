# ADR 0008: AWS ligada por períodos

| | |
|---|---|
| **Status** | Substituído pelo [ADR 0010](0010-ec2-hosting.md) |
| **Data** | 23/12/2026 |

## Contexto

O produto precisa de um ambiente próximo ao de produção para validar rede, permissões, deploy e recuperação. Também precisa de uma demonstração pública. O orçamento são os **créditos da AWS**. Não há receita para pagar a conta depois.

## Decisão

Usar uma arquitetura completa na AWS, criada com **Terraform** (infraestrutura descrita em código):

- ALB como entrada da rede privada, atrás de um endereço HTTPS gratuito (ver a atualização abaixo);
- ECS Fargate para `web`, `api` e `worker`, em subnets privadas;
- RDS PostgreSQL privado, em uma única zona;
- S3, SES, ECR, Secrets Manager e CloudWatch;
- GitHub Actions com OIDC, que gera credenciais temporárias, sem chave fixa.

O ambiente **não ficará ligado o tempo todo**. Ele será criado para demonstrações e destruído depois.

## Atualização de 24/12/2026: sem domínio próprio

A v1.0 não terá domínio próprio, então Route 53 e ACM, previstos na versão original desta decisão, saíram da lista. O ambiente usará um endereço gratuito com HTTPS, dado pela hospedagem. O HTTPS continua obrigatório, por causa do cookie de sessão e do webhook.

- O endereço padrão do ALB não aceita um certificado próprio, então a entrada HTTPS precisa de outra peça, como o CloudFront.
- O front pode ir para a Vercel. Web e api precisam continuar no mesmo endereço para o navegador, por causa do cookie. A escolha fica para a etapa 8.
- Sem domínio, não é possível autenticar o remetente. O SES enviará só a endereços verificados.

## Estimativa de custo

> Preços de **terceiros**, não da AWS, para `us-east-1` e 730 horas por mês. Servem só como ordem de grandeza e **devem ser refeitos na [calculadora da AWS](https://calculator.aws/)** antes de criar qualquer recurso.

| Item | US$/mês |
|---|---:|
| NAT Gateway | ~33 |
| ALB | ~22 |
| Fargate `api` (0,5 vCPU, 1 GB) | ~18 |
| Fargate `web` (0,25 vCPU, 0,5 GB) | ~9 |
| Fargate `worker` (0,25 vCPU, 0,5 GB) | ~9 |
| RDS `db.t4g.micro` | ~14 |
| Três endereços IPv4 públicos | ~11 |
| **Total** | **~116** |

A tabela não cobre todos os serviços. São Paulo costuma custar mais, com valor ainda não confirmado. Com US$ 200, o ambiente ficaria ligado por cerca de **1,7 mês**.

## Risco: a conta pode fechar

A AWS oferece US$ 100 no cadastro e até US$ 100 por atividades. O [plano gratuito](https://docs.aws.amazon.com/awsaccountbilling/latest/aboutv2/free-tier-plans.html) termina em **seis meses ou quando os créditos acabam**, o que vier primeiro. Então **a conta fecha** e o acesso aos dados é perdido. Há 90 dias para migrar para o plano pago antes da exclusão definitiva.

Ainda falta confirmar se a conta usada tem direito aos créditos e se o plano gratuito inclui todos os serviços da lista.

**Como reduzir o risco**
- Ativar alertas de orçamento antes do primeiro recurso.
- Destruir o ambiente após cada uso.
- Fazer backup lógico (exportação do banco) antes de destruir e guardá-lo **fora da conta**. O isolamento entre lojas exige um cuidado extra nessa cópia, descrito no [desenho do banco](../DATABASE_DESIGN.md).

## Depois dos créditos

1. Exportar banco e imagens e destruir o ambiente.
2. Avaliar opções gratuitas de hospedagem. Nenhuma foi escolhida.
3. Migrar os containers. PostgreSQL e S3 são usados sem recursos exclusivos da AWS para facilitar a troca.

Migrar para o plano pago só com decisão explícita, porque passa a gerar cobrança.

## Alternativas avaliadas

- **Hospedagem gerenciada ou gratuita desde o início.** Seria **mais simples e barata** e bastaria para uma demonstração. Não validaria a rede privada, as permissões e a recuperação que a operação real exigirá.
- **Uma máquina EC2 com Docker Compose.** Resolveria a carga prevista com menos peças. Atualização, recuperação e isolamento ficariam manuais.
- **Fargate em subnets públicas.** Dispensaria o NAT, o item mais caro. As tarefas teriam IP público, protegidas só por regras de firewall. É o primeiro corte se o custo pesar.
- **Lambda.** Cobra por uso, mas combina mal com o worker contínuo e o WebSocket da v1.2.
- **Kubernetes (EKS).** Complexidade sem necessidade para três processos.

## Consequências

**Boas**
- O ambiente pode ser recriado por código.
- Banco e aplicação não ficam expostos diretamente à internet.

**Ruins**
- O link público ficará fora do ar na maior parte do tempo. O repositório precisa se explicar sozinho.
- Uma única zona e uma instância de cada processo significam que falhas derrubam a demonstração.
- O SES fica em modo restrito: a demonstração envia só a endereços verificados.

## Quando rever

- Na v1.1, para decidir onde o RabbitMQ vai rodar e refazer a estimativa ([ADR 0009](0009-rabbitmq-messaging.md)).
- Quando a calculadora oficial divergir muito da tabela.
- Se um serviço não estiver no plano gratuito.
- Antes de os créditos acabarem ou de haver uma loja real.
