# ADR 0010: uma máquina EC2 com Docker Compose

| | |
|---|---|
| **Status** | Aceito |
| **Data** | 24/12/2026 |

Substitui o [ADR 0008](0008-aws-hosting.md).

## Contexto

O ADR 0008 previa ECS Fargate, ALB, NAT Gateway e RDS, a cerca de US$ 116 por mês. Com até US$ 200 em créditos, o ambiente ficaria ligado por menos de dois meses, e o link público passaria a maior parte do tempo fora do ar. A carga prevista é a de uma demonstração, e o ambiente local já roda inteiro com Docker Compose.

## Decisão

Rodar `web`, `api` e `worker` em contêineres em **uma máquina EC2** (servidor virtual Linux), com Docker Compose.

- **Terraform** cria a rede, a máquina, as regras de firewall e os demais recursos.
- Um **proxy reverso** é o único contêiner aberto à internet. Ele termina o HTTPS e entrega `/api/*` à api e o resto à web, no mesmo endereço.
- O **SSH** aceita conexões só do IP do responsável, com chave.
- As imagens são construídas no CI, e não na máquina, para não disputar memória com a aplicação.
- S3 para fotos, SES para e-mails e GitHub Actions com OIDC (credenciais temporárias, sem chave fixa) continuam como no ADR 0008.
- O ambiente fica **ligado de forma contínua** enquanto durarem os créditos e o plano gratuito.

Continuam valendo do ADR 0008: a ausência de domínio próprio, o alerta de orçamento antes do primeiro recurso, o backup fora da conta e o risco de a conta fechar em seis meses.

## Estimativa de custo

> Ordem de grandeza para `us-east-1` e 730 horas por mês, com o PostgreSQL na própria máquina. **Deve ser refeita na [calculadora da AWS](https://calculator.aws/)** antes de criar qualquer recurso.

| Item | US$/mês |
|---|---:|
| EC2 `t3.small` (2 vCPU, 2 GB) | ~15 |
| Disco de 20 GB | ~2 |
| Um endereço IPv4 público | ~4 |
| **Total** | **~21** |

S3, SES e tráfego não estão na tabela. Seis meses custariam cerca de US$ 126, dentro dos créditos se a conta receber os US$ 200.

## Em aberto

| Ponto | Opções |
|---|---|
| Onde fica o PostgreSQL | Na própria máquina, sem custo extra e com backup por nossa conta; ou no RDS, com backup automático e cerca de US$ 14 a mais por mês |
| Endereço gratuito com HTTPS | Um subdomínio gratuito com certificado no proxy, ou o endereço de uma CDN |
| Região | `us-east-1` ou `sa-east-1`, depois da calculadora |
| Tamanho da máquina | Medir a memória dos contêineres antes de escolher, e confirmar que o tipo está no plano gratuito |
| Segredos, registro de imagens e logs | Definir no design da publicação, com o custo de cada um |

## Alternativas avaliadas

- **ECS Fargate com ALB e RDS (ADR 0008).** Dispensa cuidar do servidor, isola cada processo e facilita ter mais instâncias. Custa mais de cinco vezes o valor desta opção para a mesma demonstração.
- **Fargate em subnets públicas.** Elimina o NAT Gateway, mas ainda paga ALB, RDS e três tarefas.
- **Hospedagem gerenciada.** Tem menos operação, mas não exercita rede, permissões e infraestrutura como código.

## Consequências

**Boas**
- O link público pode ficar no ar.
- O ambiente publicado fica parecido com o local.
- Há menos peças para criar, entender e destruir.

**Ruins**
- A máquina é um ponto único de falha: se ela cair, tudo cai.
- Atualizações do sistema, espaço em disco e reinício dos contêineres são responsabilidade nossa.
- Os processos disputam a mesma memória.
- Um deploy pode causar alguns segundos de indisponibilidade.
- A máquina tem IP público. A proteção depende das regras de firewall e de não publicar as portas da api e do banco.

## Quando rever

- Se for preciso mais de uma instância da api ou deploy sem indisponibilidade: Fargate volta a ser a primeira opção.
- Se a memória da máquina não bastar, em especial com o RabbitMQ na v1.1 ([ADR 0009](0009-rabbitmq-messaging.md)).
- Antes de os créditos acabarem ou de haver uma loja real.
