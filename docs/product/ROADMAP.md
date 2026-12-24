# Roadmap

As etapas não têm data. Cada uma termina com algo funcionando, testado e integrado. **Testes, Docker e CI (verificação automática a cada mudança) começam na etapa 1**, e não no final.

## v1.0: fluxo completo de compra

| Etapa | Entrega | Pronta quando |
|---|---|---|
| **0. Planejamento** | Documentos deste repositório | Os ADRs propostos foram revisados |
| **1. Fundação** | Monorepo, Docker, CI, banco, endpoint de saúde e, em seguida, os componentes do design system | Um clone novo sobe com um comando, o CI passa e a página de componentes está acessível |
| **2. Loja e acesso** | Cadastro, login, papéis, isolamento, configuração da loja, outbox e e-mails da equipe (US-01, US-02, RF-03, RF-05) | Os testes de acesso cruzado passam e o convite chega por e-mail no ambiente local |
| **3. Catálogo** | Produtos, fotos e vitrine (US-03, US-06) | Um visitante vê a loja publicada |
| **4. Agenda** | Capacidade, bloqueios, áreas, disponibilidade e próxima vaga na vitrine (US-04, US-05, US-07) | O cliente vê apenas horários possíveis |
| **5. Pedido e reserva** | Checkout com pagamento falso, expiração (US-08) | O teste de 50 compras para 10 vagas passa |
| **5b. Primeira publicação** | Alerta de orçamento, máquina EC2 com Terraform, contêineres e HTTPS ([ADR 0010](../architecture/ADR/0010-ec2-hosting.md)) | A vitrine abre por HTTPS e a máquina pode ser recriada por código |
| **6. Pagamento** | Asaas em sandbox, webhook e pagamento atrasado (US-09, US-10) | O fluxo funciona com o sandbox real |
| **7. Operação** | Pedidos do dia, status e cancelamento (US-11 a US-13) | O teste ponta a ponta cobre a jornada inteira |
| **8. Publicação completa** | Deploy automático, monitoramento, backup e medições, sobre a base da etapa 5b | O ambiente pode ser destruído e recriado por código |

A **primeira publicação vem depois da reserva** porque o plano gratuito da AWS dura seis meses. Antes disso, o endereço público não teria o que mostrar.

A **agenda vem antes do checkout** porque o pedido precisa reservar um horário. A etapa 5 usa um provedor de pagamento falso para testar a concorrência sem depender de um serviço externo.

## v1.1: mensageria

E-mails, pagamentos e eventos do pedido passam a ter filas separadas. Assim, uma lentidão no e-mail não atrasa um estorno, e um mesmo evento pode chegar a mais de um consumidor.

- RabbitMQ recebe as mensagens a partir da outbox, que continua garantindo que nada se perca entre salvar e publicar ([ADR 0009](../architecture/ADR/0009-rabbitmq-messaging.md)).
- Filas separadas por responsabilidade, com tentativas limitadas e fila de falhas.
- **Pronta quando:** derrubar o RabbitMQ ou um consumidor não perde mensagens, uma mensagem repetida não duplica estorno e uma mensagem com defeito vai para a fila de falhas com alerta.

## v1.2: tempo real

O painel e a página do cliente recebem mudanças de status sem recarregar.

- Socket.IO no NestJS, alimentado pelos eventos do pedido no RabbitMQ.
- Salas `tenant:{id}:orders` para a equipe e `order:{id}` para o cliente com o link.
- Ao reconectar, a tela busca o estado atual pela API.
- **Pronta quando:** uma loja não recebe eventos de outra e uma queda de conexão não deixa a tela desatualizada.

## v1.3: assistente de IA

A equipe pergunta em linguagem natural e recebe respostas baseadas nos dados da loja.

- LangChain.js e LangGraph.js, só com ferramentas de leitura.
- Primeiras ferramentas: pedidos por data, agenda de entregas, vendas por período e disponibilidade de produtos.
- A loja vem da sessão no servidor. O modelo nunca escolhe a loja nem executa SQL.
- Limites de custo, tempo e número de chamadas.
- **Pronta quando:** os números batem com o banco e o assistente admite quando não há dados.

A consulta de "estoque baixo" fica fora enquanto não existir estoque de insumos.

## Depois

Sem ordem definida: estoque de insumos, repasse para cada loja, cartão de crédito, assinatura do SaaS, painel da plataforma, relatórios e ações de IA com aprovação humana.

## Próximas ondas de documentação

| Quando | Documentos |
|---|---|
| Etapa 1 | Padrões de código, fluxo de Git, estratégia de testes, guia de API, modelo de ameaças |
| Etapa 8 | Arquitetura AWS, deploy, monitoramento, runbook, incidentes e recuperação de desastre |

O contrato OpenAPI será gerado a partir do código, para não divergir da API.

## Definições

**Uma história está pronta para começar quando** tem critérios de aceite, dependências resolvidas e regras de negócio sem dúvidas.

**Uma história está concluída quando:**

- [ ] os critérios de aceite têm testes automatizados;
- [ ] recursos de loja têm teste de acesso cruzado;
- [ ] lint, tipos, testes e build passam no CI;
- [ ] a mudança entrou por pull request revisado;
- [ ] a documentação afetada foi atualizada.
