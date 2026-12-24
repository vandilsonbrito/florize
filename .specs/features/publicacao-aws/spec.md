# Publicação na AWS Specification

## Problem Statement

O Florize precisa de um ambiente próximo ao de produção para validar rede, permissões, deploy e recuperação, e para fazer demonstrações. O orçamento são os créditos da AWS: quando eles acabam, ou depois de seis meses, a conta do plano gratuito fecha e o acesso aos dados é perdido. Por isso, o ambiente roda em uma única máquina EC2 (ADR 0010), com custo vigiado, pode ser destruído e recriado por código e tem uma cópia dos dados fora da conta.

## Goals

- [ ] Nenhum recurso pago nasce antes do alerta de orçamento, da estimativa oficial e da escolha do usuário.
- [ ] O ambiente pode ser destruído e recriado por código, com os dados de volta (definição de pronto da etapa 8).
- [ ] Nenhuma destruição começa sem um backup conferido e guardado fora da conta da AWS.
- [ ] Uma mudança aprovada chega ao ambiente ligado sem passo manual e sem chave fixa.
- [ ] RNF-01 e RNF-08 são medidos em staging, com resultado registrado.

## Out of Scope

| Feature | Reason |
| ------- | ------ |
| Domínio próprio e remetente de e-mail autenticado | A v1.0 usa um endereço gratuito (AD-025) |
| Liberação do SES para enviar a qualquer pessoa | A demonstração envia só a endereços verificados (AD-025) |
| ECS Fargate, ALB e NAT Gateway | O ADR 0010 usa uma máquina EC2; ficam como evolução |
| Migrar para o plano pago da AWS | Passa a gerar cobrança e exige decisão explícita do usuário (ADR 0008) |
| Hospedagem depois dos créditos | Nenhuma opção foi escolhida; será avaliada antes de os créditos acabarem |
| Mais de uma instância da api, réplica do banco e segunda zona | Limites aceitos da v1.0 (System Design, seção 10) |
| RabbitMQ | Entra na v1.1 (ADR 0009) |
| Asaas de produção e dinheiro real | A v1.0 usa só o sandbox (ADR 0005) |
| Regras que geram os sinais monitorados, como outbox, expiração e estorno | Pertencem a `equipe-e-senha`, `checkout-e-reserva`, `pagamento-asaas` e `pedidos-do-dia`. Aqui os sinais são coletados e alertados |
| Prazo de retenção de dados pessoais | Em aberto até qualquer uso real; a demonstração usa só dados fictícios |

---

## Assumptions & Open Questions

| Assumption / decision | Chosen default | Rationale | Confirmed? |
| --------------------- | -------------- | --------- | ---------- |
| Limites de gasto que disparam alerta | US$ 50, US$ 100 e US$ 150 acumulados desde a abertura da conta, antes do desconto dos créditos | US$ 200 é o máximo de créditos. Item 66 dos detalhes aceitos | y - AD-024 |
| Avisos antes do fim do plano gratuito | E-mail 30 dias e 7 dias antes do fim do plano | A conta fecha em seis meses mesmo com crédito sobrando. Item 67 dos detalhes aceitos | y - AD-024 |
| Lembrete de ambiente esquecido ligado | E-mail diário depois de 3 dias ligado, sem destruição automática | A estimativa é de cerca de US$ 116 por mês. Item 68 dos detalhes aceitos | y - AD-024 |
| Região da AWS: decisão adiada pelo usuário | Comparar `us-east-1` e `sa-east-1` na calculadora oficial; o usuário escolhe antes do primeiro recurso | Muda o custo e o tempo de resposta para quem acessa do Brasil. Item 69 dos detalhes aceitos | y - AD-024, adiada |
| Endereço público | Endereço gratuito com HTTPS, dado pela hospedagem, sem domínio próprio | Evita custo em uma demonstração | y - AD-025 |
| Hospedagem da web, na AWS ou na Vercel: decisão adiada pelo usuário | O usuário escolhe na etapa 8, antes do primeiro recurso. Os critérios valem para as duas. Se a web ficar fora da AWS, decidir junto o que ela mostra com o ambiente destruído | O usuário deixou a escolha para a etapa 8 | y - AD-025, adiada |
| Quantidade de ambientes | Um só, usado como staging e demonstração | Um segundo dobraria o custo. Item 70 dos detalhes aceitos | y - AD-024 |
| Local do backup fora da conta | Computador do usuário, com uma segunda cópia em um armazenamento privado dele | Item 71 dos detalhes aceitos | y - AD-024 |
| Dados de um ambiente criado sem backup | Uma loja fictícia pronta, criada por um comando separado | Item 72 dos detalhes aceitos | y - AD-024 |
| Senha e fotos da loja fictícia | A senha é informada por quem executa o comando. O crédito das fotos do Flickr fica na descrição do produto | O repositório é público (AD-012), e `docs/design/fotos/README.md` exige o crédito no uso público | y - técnico |
| Links de pedido, convite e senha depois de recriar o ambiente | Continuam valendo, com a chave que os gera guardada fora da conta e o mesmo endereço público | Item 73 dos detalhes aceitos. Sem domínio próprio, um endereço novo quebraria os links já enviados | y - AD-024 |
| E-mails na demonstração | Enviar só a endereços verificados, sem pedir a liberação do SES | Sem domínio não dá para autenticar o remetente | y - AD-025 |
| Branch que dispara o deploy | `main` | AD-012 | y |
| Para o Design: endereço interno da api para o servidor do Next.js | Decidir no `design.md` | Ponto técnico deixado para a etapa 8 (System Design, seção 12) | y - técnico |
| Para o Design: entrega das fotos por bucket público, CDN ou URL assinada | Decidir no `design.md`, medindo o efeito no RNF-08 | Ponto técnico deixado para a etapa 8 (C4 e System Design, seção 12) | y - técnico |
| Para o Design: procedimento de backup com `FORCE` | Confirmar no banco publicado. No RDS, o usuário principal não é superusuário | DATABASE_DESIGN.md, seções 8 e 10. No teste local, foi preciso desligar `FORCE` com a aplicação parada | y - técnico |
| Rede da máquina | Um IP público, com só o proxy HTTPS aberto à internet e SSH restrito ao IP do responsável | Dispensa ALB e NAT Gateway | y - ADR 0010 |
| Onde fica o PostgreSQL | Em aberto: na própria máquina ou no RDS | Muda custo, backup e recuperação | n - em aberto |
| Lembrete diário depois de 3 dias ligado (AWSP-93) | Em aberto: retirar ou trocar por outro aviso | Foi definido para um ambiente ligado por períodos; com ele sempre ligado, chegaria todo dia | n - em aberto |
| Para o Design: recursos que ficam após a destruição, guarda do estado do Terraform e prazo dos logs | Listar cada um com o custo mensal estimado | São escolhas técnicas, com efeito em custo | y - técnico |
| Limites iniciais dos alertas técnicos | Mensagem vencida há mais de 5 minutos e estorno em `refund_pending` há mais de 24 horas | O System Design deixa os números para quando o sistema estiver rodando; estes tornam o critério testável e serão revistos com medições | y - técnico |
| Forma de medir RNF-01 e RNF-08 | k6 por 5 minutos, com 50 usuários simultâneos; Lighthouse em perfil móvel, pela mediana de 5 execuções | Os requisitos definem a meta e a ferramenta, mas não a duração nem a repetição | y - técnico |

**Open questions:** local do PostgreSQL e lembrete diário (AWSP-93), registrados acima

---

## User Stories

### P1: Vigiar o custo antes do primeiro recurso ⭐ MVP

**User Story**: As a pessoa que paga a conta, I want ser avisada do gasto e do fim do plano so that a conta não feche nem gere cobrança de surpresa.

**Why P1**: Um erro aqui não tem conserto: a conta fecha e os dados ficam inacessíveis. *Atende: ADR 0008; AD-024; AD-025; PRD, risco "Créditos da AWS acabarem".*

**Acceptance Criteria**:

1. The alerta de orçamento SHALL existir e ter o e-mail de destino confirmado antes da criação de qualquer outro recurso do ambiente. (AWSP-01)
2. IF alguém tenta criar o ambiente sem o alerta de orçamento ativo THEN a criação SHALL parar antes do primeiro recurso e informar o que falta. (AWSP-02)
3. IF não há estimativas feitas na calculadora oficial da AWS para `us-east-1` e `sa-east-1`, com data e valor mensal, THEN a criação SHALL parar antes do primeiro recurso e informar o que falta. (AWSP-03)
4. WHEN o gasto acumulado alcança US$ 50, US$ 100 ou US$ 150 THEN a AWS SHALL enviar um e-mail com o valor gasto e o limite alcançado. (AWSP-04)
5. The alerta de orçamento SHALL calcular o gasto antes do desconto dos créditos. (AWSP-05)
6. The alerta de orçamento SHALL somar o gasto desde a abertura da conta, sem recomeçar a cada mês. (AWSP-06)
7. WHILE o ambiente está destruído, o alerta de orçamento SHALL continuar ativo. (AWSP-07)
8. WHEN o ambiente vai ser criado pela primeira vez THEN o responsável SHALL registrar o tipo de plano da conta, a data de fim, o saldo de créditos e se cada serviço da AWS que será criado está incluído no plano. (AWSP-08)
9. IF um serviço da AWS que será criado não está incluído no plano da conta THEN a criação SHALL parar até o usuário decidir. (AWSP-09)
10. The código de infraestrutura e o deploy SHALL não mudar o plano da conta nem usar recurso que a migre para o plano pago, como o AWS Organizations. (AWSP-10)
11. IF o usuário ainda não escolheu a região e a hospedagem da web THEN a criação SHALL parar antes do primeiro recurso e informar a escolha que falta. (AWSP-90)
12. WHEN faltam 30 dias para o fim do plano gratuito THEN o responsável SHALL receber um e-mail com a data de fim. (AWSP-91)
13. WHEN faltam 7 dias para o fim do plano gratuito THEN o responsável SHALL receber um e-mail com a data de fim. (AWSP-92)
14. WHILE o ambiente está ligado há mais de 3 dias, o responsável SHALL receber um lembrete por e-mail a cada dia. (AWSP-93)
15. The ambiente SHALL ser destruído só a pedido do responsável, nunca de forma automática. (AWSP-94)
16. The conta SHALL ter no máximo um ambiente do Florize ao mesmo tempo. (AWSP-95)

**Independent Test**: em uma conta sem alerta, tentar criar o ambiente e ver a recusa; criar o alerta com um limite baixo e receber o e-mail.

---

### P1: Criar o ambiente por código ⭐ MVP

**User Story**: As a pessoa que opera o sistema, I want criar o ambiente com Terraform (infraestrutura descrita em código) so that ele possa nascer de novo igual.

**Why P1**: É a base da definição de pronto da etapa 8. *Atende: ROADMAP etapa 8; ADR 0008; AD-012; AD-024; AD-025.*

**Acceptance Criteria**:

1. WHEN o responsável executa o procedimento de criação THEN o Terraform SHALL criar os recursos do projeto na AWS: rede, entrada com HTTPS, api, worker, PostgreSQL, armazenamento de fotos, e-mail, segredos, registro de imagens e monitoramento. (AWSP-11)
2. The runbook (roteiro de operação) SHALL listar todo passo que o Terraform não faz, com o motivo. (AWSP-12)
3. WHEN a criação termina THEN o endereço público SHALL abrir a página de entrada do painel por HTTPS e responder 200 no endpoint de saúde da api. (AWSP-13)
4. WHEN o Terraform é executado de novo sem mudança no código THEN ele SHALL informar zero alterações. (AWSP-14)
5. IF a criação falha no meio THEN o responsável SHALL conseguir concluir ou destruir o que foi criado executando o procedimento de novo. (AWSP-15)
6. WHILE uma operação do Terraform está em andamento, uma segunda operação no mesmo ambiente SHALL ser recusada. (AWSP-16)
7. WHEN o banco é criado THEN as migrations SHALL ser aplicadas antes de a api e o worker iniciarem. (AWSP-17)
8. The ambiente SHALL manter exatamente uma instância da api fora dos momentos de deploy, porque o limite de tentativas fica na memória dela. (AWSP-18)
9. The ambiente SHALL usar um endereço gratuito com HTTPS, dado pela hospedagem, sem domínio próprio. (AWSP-96)
10. WHEN a criação termina THEN a web SHALL estar publicada na hospedagem escolhida pelo usuário. (AWSP-97)
11. WHEN o ambiente é criado sem backup THEN o banco SHALL ficar sem nenhuma loja até o responsável executar o comando de dados de demonstração. (AWSP-98)
12. WHEN o responsável executa o comando de dados de demonstração em um banco sem lojas THEN o comando SHALL criar uma loja fictícia publicada, com produtos, fotos, horários com vagas, retirada e uma área de entrega. (AWSP-99)
13. IF já existe uma loja no banco THEN o comando de dados de demonstração SHALL recusar a execução, sem alterar dados. (AWSP-100)
14. IF quem executa o comando de dados de demonstração não informa a senha da conta fictícia THEN o comando SHALL parar sem criar a loja. (AWSP-101)
15. WHERE a loja fictícia usa uma foto do Flickr, a descrição do produto SHALL citar o autor e a licença CC BY 2.0. (AWSP-102)
16. The serviço de e-mail SHALL enviar só a endereços verificados. (AWSP-103)
17. The runbook SHALL explicar como verificar um endereço de e-mail antes de uma demonstração. (AWSP-104)

**Independent Test**: criar o ambiente do zero seguindo só o runbook e abrir o site.

---

### P1: Proteger rede, segredos e dados ⭐ MVP

**User Story**: As a pessoa responsável pelo produto, I want que só o necessário fique exposto so that a demonstração não vire uma porta de entrada.

**Why P1**: O ambiente fica na internet, mesmo por pouco tempo. *Atende: RN-01, RNF-05, RNF-06; AD-025; System Design, seção 8.*

**Acceptance Criteria**:

1. The máquina SHALL aceitar da internet só conexões ao proxy, por HTTPS e por HTTP para redirecionar, e SSH vindo do IP do responsável. (AWSP-19)
2. The api, o worker e o banco SHALL não ter porta acessível pela internet. (AWSP-20)
3. IF alguém tenta conectar ao banco pela internet THEN a conexão SHALL ser recusada ou expirar. (AWSP-21)
4. WHEN alguém acessa o endereço público por HTTP THEN ele SHALL redirecionar para HTTPS. (AWSP-22)
5. WHEN uma requisição chega ao endereço público em `/api/*` THEN ela SHALL ser entregue à api. (AWSP-23)
6. WHEN uma requisição chega ao endereço público em outro caminho THEN ela SHALL ser entregue à web. (AWSP-24)
7. The senhas, chaves e tokens SHALL ficar no gerenciador de segredos, fora do repositório, das imagens e dos logs. (AWSP-25)
8. The estado do Terraform SHALL ficar fora do repositório, com leitura permitida só ao responsável e ao deploy. (AWSP-26)
9. The api e o worker SHALL acessar o banco com o usuário da aplicação, que não é dono de tabela nem tem `BYPASSRLS`. (AWSP-27)
10. The usuário de migrations SHALL ser usado só na etapa de migrations, no backup e na restauração. (AWSP-28)
11. WHEN a api aplica um limite de tentativas THEN ela SHALL contar o IP do visitante, e não o de um intermediário, como o balanceador, a rede de distribuição ou a web. (AWSP-29)
12. IF o visitante envia um cabeçalho com um IP falso THEN a api SHALL continuar contando o IP real do visitante. (AWSP-30)
13. IF alguém pede a lista de arquivos do armazenamento de fotos sem autenticação THEN o armazenamento SHALL recusar. (AWSP-31)
14. The armazenamento de fotos SHALL aceitar envio pelo navegador só a partir do endereço público do Florize. (AWSP-32)
15. WHEN um usuário de uma loja pede um recurso de outra loja no ambiente publicado THEN a api SHALL responder 404. (AWSP-33)
16. The web e a api SHALL ter o mesmo endereço para o navegador, sem CORS (liberação de acesso entre domínios). (AWSP-105)
17. WHEN uma pessoa com sessão usa o painel publicado THEN o navegador SHALL enviar o cookie de sessão à api. (AWSP-106)
18. IF uma requisição vinda da internet tenta chegar à api sem passar pelo endereço público THEN ela SHALL ser recusada. (AWSP-107)
19. WHERE a web fica na AWS, ela SHALL ser acessível só pelo proxy. (AWSP-108)

**Independent Test**: verificar de fora da AWS as portas do banco e dos processos, e repetir os testes de acesso cruzado contra o ambiente publicado.

---

### P1: Publicar uma mudança sem passo manual ⭐ MVP

**User Story**: As a pessoa desenvolvedora, I want que uma mudança aprovada chegue ao ambiente so that eu não publique à mão nem guarde chaves.

**Why P1**: O deploy automático faz parte da entrega da etapa 8. *Atende: ROADMAP etapa 8; ADR 0008; AD-012; DATABASE_DESIGN.md, seção 8.*

**Acceptance Criteria**:

1. WHILE o ambiente está ligado, WHEN uma mudança entra em `main` e o CI passa THEN o deploy SHALL publicar web, api e worker sem ação manual. (AWSP-34)
2. IF o CI falha THEN o deploy SHALL não começar. (AWSP-35)
3. The deploy SHALL obter credenciais temporárias da AWS por OIDC, sem chave fixa no repositório ou no GitHub. (AWSP-36)
4. IF outro repositório ou outra branch pede as credenciais de deploy THEN a AWS SHALL recusar. (AWSP-37)
5. WHEN um deploy inclui migrations THEN elas SHALL terminar antes de a versão nova receber requisições. (AWSP-38)
6. IF uma migration falha THEN o deploy SHALL parar, com a versão anterior ainda em uso. (AWSP-39)
7. IF a versão nova não fica saudável THEN o deploy SHALL voltar para a versão anterior e terminar como falha. (AWSP-40)
8. WHEN o deploy termina com sucesso THEN web, api e worker SHALL estar na versão do mesmo commit, informado no resultado. (AWSP-41)
9. WHILE um deploy está em andamento, um segundo deploy SHALL esperar o primeiro terminar. (AWSP-42)
10. WHILE o ambiente está destruído, WHEN uma mudança entra em `main` o deploy SHALL terminar sem criar recurso na AWS e informar que o ambiente está desligado. (AWSP-43)
11. WHEN uma mudança entra em `develop` THEN o ambiente SHALL continuar na versão publicada. (AWSP-109)

**Independent Test**: publicar uma mudança de texto; depois, publicar uma versão que não fica saudável e ver a anterior continuar no ar.

---

### P1: Guardar os dados antes de destruir ⭐ MVP

**User Story**: As a pessoa que opera o sistema, I want que o backup seja conferido antes da destruição so that eu desligue o ambiente sem perder nada.

**Why P1**: Destruir é rotina neste projeto, e um backup incompleto só seria percebido tarde demais. *Atende: ADR 0008; AD-024; DATABASE_DESIGN.md, seção 8.*

**Acceptance Criteria**:

1. WHEN o responsável pede a destruição THEN o procedimento SHALL gerar um backup do banco e das fotos antes de remover o primeiro recurso. (AWSP-44)
2. The backup SHALL conter os dados de todas as lojas, inclusive os das dez tabelas com `FORCE ROW LEVEL SECURITY`. (AWSP-45)
3. WHEN o backup do banco termina THEN o procedimento SHALL restaurá-lo em um PostgreSQL separado e comparar o número de linhas de cada tabela com o banco original. (AWSP-46)
4. WHEN o backup das fotos termina THEN o procedimento SHALL comparar a quantidade e o tamanho total dos arquivos com o armazenamento original. (AWSP-47)
5. IF o backup falha ou uma comparação diverge THEN o procedimento SHALL recusar a destruição e informar a tabela ou o conjunto de arquivos com diferença. (AWSP-48)
6. WHEN as comparações passam THEN o procedimento SHALL confirmar que há uma cópia no computador do usuário e outra em um armazenamento privado dele, fora da conta da AWS, antes de remover o primeiro recurso. (AWSP-49)
7. WHILE o backup está em andamento, a api e o worker SHALL ficar parados. (AWSP-50)
8. IF a destruição não prossegue depois do backup THEN as dez tabelas da loja SHALL estar com RLS e `FORCE` ativos antes de a api e o worker voltarem. (AWSP-51)
9. The backup SHALL não entrar no repositório, nas imagens nem nos arquivos do CI. (AWSP-52)
10. WHEN o backup está conferido THEN o procedimento SHALL exigir que o responsável digite o nome do ambiente para começar a destruição. (AWSP-53)
11. WHEN a destruição termina THEN a conta SHALL não ter recurso do ambiente, exceto os permanentes listados no runbook com o custo mensal estimado. (AWSP-54)
12. IF a destruição falha no meio THEN o procedimento SHALL terminar com código diferente de 0 e listar os recursos que restaram. (AWSP-55)
13. WHEN o procedimento é executado de novo após uma falha no meio THEN ele SHALL continuar a destruição usando o backup já conferido. (AWSP-56)
14. IF a chave que gera os links de pedido, convite e senha não está guardada fora da conta THEN o procedimento SHALL recusar a destruição e informar que ela falta. (AWSP-110)
15. The chave que gera os links SHALL ficar em um arquivo separado do backup do banco. (AWSP-111)

**Independent Test**: com duas lojas fictícias no banco, corromper o backup e ver a recusa; repetir com um backup íntegro e conferir que a conta ficou sem recursos.

---

### P1: Recriar o ambiente com os dados ⭐ MVP

**User Story**: As a pessoa que faz a demonstração, I want recriar o ambiente a partir do backup so that a loja volte como estava.

**Why P1**: "O ambiente pode ser destruído e recriado por código" é a definição de pronto da etapa 8. *Atende: ROADMAP etapa 8; RN-01; ADR 0008; AD-024.*

**Acceptance Criteria**:

1. WHEN o responsável recria o ambiente a partir de um backup THEN cada tabela SHALL ter o mesmo número de linhas registrado no backup antes de a api e o worker iniciarem. (AWSP-57)
2. WHEN a restauração termina THEN a vitrine de uma loja publicada SHALL mostrar os mesmos produtos, preços e fotos de antes da destruição. (AWSP-58)
3. WHEN a restauração termina THEN a verificação de tabelas da loja sem RLS ou sem `FORCE` SHALL devolver zero linhas. (AWSP-59)
4. IF o backup é de uma versão anterior do banco THEN o procedimento SHALL aplicar as migrations que faltam depois de restaurar e antes de iniciar a api. (AWSP-60)
5. IF a restauração falha THEN o procedimento SHALL terminar com código diferente de 0, manter a api e o worker parados e preservar o arquivo do backup. (AWSP-61)
6. WHEN o worker inicia após a restauração THEN ele SHALL processar as tarefas vencidas sem ação manual. (AWSP-62)
7. WHEN o ambiente volta ao ar THEN o runbook SHALL orientar a conferência da fila de avisos do Asaas e a reativação dela, se estiver pausada. (AWSP-63)
8. WHEN o Asaas envia um aviso ao ambiente recriado THEN a api SHALL responder 200. (AWSP-64)
9. WHEN a recriação termina THEN o procedimento SHALL registrar quanto tempo ela levou. (AWSP-65)
10. WHEN o ambiente é recriado THEN o endereço público SHALL ser o mesmo de antes da destruição. (AWSP-112)
11. WHEN alguém abre um link de pedido enviado antes da destruição THEN a web SHALL mostrar o mesmo pedido. (AWSP-113)
12. WHEN alguém abre um link de convite ou de senha enviado antes da destruição e ainda válido THEN o link SHALL funcionar. (AWSP-114)
13. IF a chave que gera os links não é informada na recriação a partir de um backup THEN o procedimento SHALL parar antes de iniciar a api e informar que ela falta. (AWSP-115)

**Independent Test**: destruir e recriar o ambiente com duas lojas fictícias e comparar vitrine, login, pedidos e um link de pedido antigo com o estado anterior.

---

### P1: Perceber falhas antes do usuário ⭐ MVP

**User Story**: As a pessoa que opera o sistema, I want receber alertas dos problemas que exigem ação so that dinheiro e pedidos não fiquem parados.

**Why P1**: Com uma instância de cada processo, uma falha para o serviço, e um worker parado não aparece na vitrine. *Atende: RNF-01, RNF-02, RNF-06; AD-024; System Design, seções 7 e 9.*

**Acceptance Criteria**:

1. WHEN alguém pesquisa um ID de correlação THEN o monitoramento SHALL mostrar os registros da api e do worker com esse ID. (AWSP-66)
2. The monitoramento SHALL mostrar a idade da mensagem vencida mais antiga, as mensagens com `dead_at`, os pedidos pagos descobertos só na expiração, os estornos em `refund_failed` e `refund_pending`, e o tempo de resposta e os erros da api e do webhook. (AWSP-67)
3. IF web, api ou worker fica sem instância saudável por 5 minutos fora de um deploy THEN o monitoramento SHALL enviar um e-mail com o nome do processo. (AWSP-68)
4. IF uma mensagem da outbox está vencida há mais de 5 minutos THEN o monitoramento SHALL enviar um alerta por e-mail. (AWSP-69)
5. WHEN uma mensagem recebe `dead_at` THEN o monitoramento SHALL enviar um alerta por e-mail. (AWSP-70)
6. WHEN um pagamento só é descoberto na expiração do pedido THEN o monitoramento SHALL enviar um alerta por e-mail. (AWSP-71)
7. WHEN um estorno muda para `refund_failed` THEN o monitoramento SHALL enviar um alerta por e-mail. (AWSP-72)
8. IF um estorno está em `refund_pending` há mais de 24 horas THEN o monitoramento SHALL enviar um alerta por e-mail. (AWSP-73)
9. WHEN um `CHECKOUT_PAID` é marcado como não associado THEN o monitoramento SHALL enviar um alerta por e-mail. (AWSP-74)
10. WHEN um pedido é cancelado porque o valor pago é diferente do total THEN o monitoramento SHALL enviar um alerta por e-mail. (AWSP-75)
11. IF 95% das respostas ao webhook, em uma janela de 5 minutos, passam de 1 segundo THEN o monitoramento SHALL enviar um alerta por e-mail. (AWSP-76)
12. The alertas SHALL conter só o tipo do problema, o ambiente, o horário e IDs internos, sem dados pessoais. (AWSP-77)
13. The runbook SHALL ter, para cada alerta, o que ele significa e a primeira ação a tomar. (AWSP-78)
14. WHEN o sistema detecta um estorno feito direto na conta Asaas com o pedido ainda ativo THEN o monitoramento SHALL enviar um alerta por e-mail. (AWSP-116)

**Independent Test**: parar o worker com uma tarefa vencida e forçar um estorno recusado no provedor falso; receber os dois e-mails.

---

### P1: Medir as metas em staging ⭐ MVP

**User Story**: As a pessoa responsável pelo produto, I want medir tempo de resposta e carregamento no ambiente publicado so that as metas sejam fatos, e não promessas.

**Why P1**: RNF-01 e RNF-08 só podem ser verificados em um ambiente próximo ao real. *Atende: RNF-01, RNF-08.*

**Acceptance Criteria**:

1. WHEN o k6 mantém 50 usuários simultâneos por 5 minutos nas leituras públicas da api THEN 95% das respostas SHALL chegar em até 300 ms. (AWSP-79)
2. WHEN o teste de carga termina THEN o relatório SHALL mostrar menos de 1% de respostas com erro. (AWSP-80)
3. The teste de carga SHALL usar só leituras públicas de vitrine, produto e disponibilidade, sem criar pedido e sem chamar o ViaCEP ou o Asaas. (AWSP-81)
4. WHEN o Lighthouse mede a vitrine de uma loja publicada com produtos e fotos, em perfil móvel, THEN a mediana de 5 medições do LCP SHALL ser de até 2,5 segundos. (AWSP-82)
5. WHEN uma medição termina THEN o resultado SHALL ser registrado com data, commit, região e valor medido. (AWSP-83)
6. IF uma meta não é alcançada THEN o resultado SHALL ser registrado como não atendido e levado ao usuário, sem mudar a meta por conta própria. (AWSP-84)

**Independent Test**: executar as duas medições com o ambiente ligado e conferir o registro.

---

## Edge Cases

- IF o alerta de orçamento chega com horas de atraso THEN o runbook SHALL indicar o painel de custos da AWS como conferência antes e depois de cada uso. (AWSP-85)
- IF o plano gratuito terminou e a conta fechou THEN o runbook SHALL informar o prazo de 90 dias e que a migração para o plano pago depende de decisão do usuário. (AWSP-86)
- IF o serviço de e-mail recusa um destinatário não verificado THEN o pedido SHALL continuar com o mesmo status. (AWSP-87)
- IF o endereço público não responde por HTTPS THEN a criação SHALL terminar como falha, sem publicar o site por HTTP. (AWSP-88)
- WHEN o ambiente é destruído com pedidos em `pending_payment` THEN, após a recriação, os pedidos com prazo vencido SHALL seguir o fluxo normal de expiração. (AWSP-89)

---

## Implicit-Requirement Dimensions

| Dimension | Resolution |
| --------- | ---------- |
| Input validation & bounds | Orçamento, estimativas, plano, região e hospedagem da web são conferidos antes de criar; a destruição exige o nome do ambiente. Dados de usuários: N/A because pertencem às outras specs |
| Failure / partial-failure states | Criação, deploy, backup, destruição e restauração interrompidos têm critério próprio |
| Idempotency / retry / duplicate handling | Terraform sem mudança informa zero alterações; destruição e criação podem ser repetidas |
| Auth boundaries & rate limits | Credenciais por OIDC restritas ao repositório e à branch `main`, usuário do banco sem privilégios e limite pelo IP real |
| Concurrency / ordering | Uma operação do Terraform e um deploy por vez; migrations antes do código novo; aplicação parada no backup |
| Data lifecycle / expiry | Backup conferido fora da conta e fim do plano gratuito. Retenção de dados pessoais: N/A because a demonstração usa só dados fictícios |
| Observability | História "Perceber falhas antes do usuário" |
| External-dependency failure | Asaas com a fila pausada, destinatário de e-mail não verificado e endereço sem HTTPS têm critério |
| State-transition integrity | O ambiente só passa de ligado a destruído com backup conferido, e só recebe deploy quando está ligado |

---

## Requirement Traceability

| Requirement ID | Story | Phase | Status |
| -------------- | ----- | ----- | ------- |
| AWSP-01 | P1: Vigiar o custo antes do primeiro recurso | - | Pending |
| AWSP-02 | P1: Vigiar o custo antes do primeiro recurso | - | Pending |
| AWSP-03 | P1: Vigiar o custo antes do primeiro recurso | - | Pending |
| AWSP-04 | P1: Vigiar o custo antes do primeiro recurso | - | Pending |
| AWSP-05 | P1: Vigiar o custo antes do primeiro recurso | - | Pending |
| AWSP-06 | P1: Vigiar o custo antes do primeiro recurso | - | Pending |
| AWSP-07 | P1: Vigiar o custo antes do primeiro recurso | - | Pending |
| AWSP-08 | P1: Vigiar o custo antes do primeiro recurso | - | Pending |
| AWSP-09 | P1: Vigiar o custo antes do primeiro recurso | - | Pending |
| AWSP-10 | P1: Vigiar o custo antes do primeiro recurso | - | Pending |
| AWSP-11 | P1: Criar o ambiente por código | - | Pending |
| AWSP-12 | P1: Criar o ambiente por código | - | Pending |
| AWSP-13 | P1: Criar o ambiente por código | - | Pending |
| AWSP-14 | P1: Criar o ambiente por código | - | Pending |
| AWSP-15 | P1: Criar o ambiente por código | - | Pending |
| AWSP-16 | P1: Criar o ambiente por código | - | Pending |
| AWSP-17 | P1: Criar o ambiente por código | - | Pending |
| AWSP-18 | P1: Criar o ambiente por código | - | Pending |
| AWSP-19 | P1: Proteger rede, segredos e dados | - | Pending |
| AWSP-20 | P1: Proteger rede, segredos e dados | - | Pending |
| AWSP-21 | P1: Proteger rede, segredos e dados | - | Pending |
| AWSP-22 | P1: Proteger rede, segredos e dados | - | Pending |
| AWSP-23 | P1: Proteger rede, segredos e dados | - | Pending |
| AWSP-24 | P1: Proteger rede, segredos e dados | - | Pending |
| AWSP-25 | P1: Proteger rede, segredos e dados | - | Pending |
| AWSP-26 | P1: Proteger rede, segredos e dados | - | Pending |
| AWSP-27 | P1: Proteger rede, segredos e dados | - | Pending |
| AWSP-28 | P1: Proteger rede, segredos e dados | - | Pending |
| AWSP-29 | P1: Proteger rede, segredos e dados | - | Pending |
| AWSP-30 | P1: Proteger rede, segredos e dados | - | Pending |
| AWSP-31 | P1: Proteger rede, segredos e dados | - | Pending |
| AWSP-32 | P1: Proteger rede, segredos e dados | - | Pending |
| AWSP-33 | P1: Proteger rede, segredos e dados | - | Pending |
| AWSP-34 | P1: Publicar uma mudança sem passo manual | - | Pending |
| AWSP-35 | P1: Publicar uma mudança sem passo manual | - | Pending |
| AWSP-36 | P1: Publicar uma mudança sem passo manual | - | Pending |
| AWSP-37 | P1: Publicar uma mudança sem passo manual | - | Pending |
| AWSP-38 | P1: Publicar uma mudança sem passo manual | - | Pending |
| AWSP-39 | P1: Publicar uma mudança sem passo manual | - | Pending |
| AWSP-40 | P1: Publicar uma mudança sem passo manual | - | Pending |
| AWSP-41 | P1: Publicar uma mudança sem passo manual | - | Pending |
| AWSP-42 | P1: Publicar uma mudança sem passo manual | - | Pending |
| AWSP-43 | P1: Publicar uma mudança sem passo manual | - | Pending |
| AWSP-44 | P1: Guardar os dados antes de destruir | - | Pending |
| AWSP-45 | P1: Guardar os dados antes de destruir | - | Pending |
| AWSP-46 | P1: Guardar os dados antes de destruir | - | Pending |
| AWSP-47 | P1: Guardar os dados antes de destruir | - | Pending |
| AWSP-48 | P1: Guardar os dados antes de destruir | - | Pending |
| AWSP-49 | P1: Guardar os dados antes de destruir | - | Pending |
| AWSP-50 | P1: Guardar os dados antes de destruir | - | Pending |
| AWSP-51 | P1: Guardar os dados antes de destruir | - | Pending |
| AWSP-52 | P1: Guardar os dados antes de destruir | - | Pending |
| AWSP-53 | P1: Guardar os dados antes de destruir | - | Pending |
| AWSP-54 | P1: Guardar os dados antes de destruir | - | Pending |
| AWSP-55 | P1: Guardar os dados antes de destruir | - | Pending |
| AWSP-56 | P1: Guardar os dados antes de destruir | - | Pending |
| AWSP-57 | P1: Recriar o ambiente com os dados | - | Pending |
| AWSP-58 | P1: Recriar o ambiente com os dados | - | Pending |
| AWSP-59 | P1: Recriar o ambiente com os dados | - | Pending |
| AWSP-60 | P1: Recriar o ambiente com os dados | - | Pending |
| AWSP-61 | P1: Recriar o ambiente com os dados | - | Pending |
| AWSP-62 | P1: Recriar o ambiente com os dados | - | Pending |
| AWSP-63 | P1: Recriar o ambiente com os dados | - | Pending |
| AWSP-64 | P1: Recriar o ambiente com os dados | - | Pending |
| AWSP-65 | P1: Recriar o ambiente com os dados | - | Pending |
| AWSP-66 | P1: Perceber falhas antes do usuário | - | Pending |
| AWSP-67 | P1: Perceber falhas antes do usuário | - | Pending |
| AWSP-68 | P1: Perceber falhas antes do usuário | - | Pending |
| AWSP-69 | P1: Perceber falhas antes do usuário | - | Pending |
| AWSP-70 | P1: Perceber falhas antes do usuário | - | Pending |
| AWSP-71 | P1: Perceber falhas antes do usuário | - | Pending |
| AWSP-72 | P1: Perceber falhas antes do usuário | - | Pending |
| AWSP-73 | P1: Perceber falhas antes do usuário | - | Pending |
| AWSP-74 | P1: Perceber falhas antes do usuário | - | Pending |
| AWSP-75 | P1: Perceber falhas antes do usuário | - | Pending |
| AWSP-76 | P1: Perceber falhas antes do usuário | - | Pending |
| AWSP-77 | P1: Perceber falhas antes do usuário | - | Pending |
| AWSP-78 | P1: Perceber falhas antes do usuário | - | Pending |
| AWSP-79 | P1: Medir as metas em staging | - | Pending |
| AWSP-80 | P1: Medir as metas em staging | - | Pending |
| AWSP-81 | P1: Medir as metas em staging | - | Pending |
| AWSP-82 | P1: Medir as metas em staging | - | Pending |
| AWSP-83 | P1: Medir as metas em staging | - | Pending |
| AWSP-84 | P1: Medir as metas em staging | - | Pending |
| AWSP-85 | Edge Cases | - | Pending |
| AWSP-86 | Edge Cases | - | Pending |
| AWSP-87 | Edge Cases | - | Pending |
| AWSP-88 | Edge Cases | - | Pending |
| AWSP-89 | Edge Cases | - | Pending |
| AWSP-90 | P1: Vigiar o custo antes do primeiro recurso | - | Pending |
| AWSP-91 | P1: Vigiar o custo antes do primeiro recurso | - | Pending |
| AWSP-92 | P1: Vigiar o custo antes do primeiro recurso | - | Pending |
| AWSP-93 | P1: Vigiar o custo antes do primeiro recurso | - | Pending |
| AWSP-94 | P1: Vigiar o custo antes do primeiro recurso | - | Pending |
| AWSP-95 | P1: Vigiar o custo antes do primeiro recurso | - | Pending |
| AWSP-96 | P1: Criar o ambiente por código | - | Pending |
| AWSP-97 | P1: Criar o ambiente por código | - | Pending |
| AWSP-98 | P1: Criar o ambiente por código | - | Pending |
| AWSP-99 | P1: Criar o ambiente por código | - | Pending |
| AWSP-100 | P1: Criar o ambiente por código | - | Pending |
| AWSP-101 | P1: Criar o ambiente por código | - | Pending |
| AWSP-102 | P1: Criar o ambiente por código | - | Pending |
| AWSP-103 | P1: Criar o ambiente por código | - | Pending |
| AWSP-104 | P1: Criar o ambiente por código | - | Pending |
| AWSP-105 | P1: Proteger rede, segredos e dados | - | Pending |
| AWSP-106 | P1: Proteger rede, segredos e dados | - | Pending |
| AWSP-107 | P1: Proteger rede, segredos e dados | - | Pending |
| AWSP-108 | P1: Proteger rede, segredos e dados | - | Pending |
| AWSP-109 | P1: Publicar uma mudança sem passo manual | - | Pending |
| AWSP-110 | P1: Guardar os dados antes de destruir | - | Pending |
| AWSP-111 | P1: Guardar os dados antes de destruir | - | Pending |
| AWSP-112 | P1: Recriar o ambiente com os dados | - | Pending |
| AWSP-113 | P1: Recriar o ambiente com os dados | - | Pending |
| AWSP-114 | P1: Recriar o ambiente com os dados | - | Pending |
| AWSP-115 | P1: Recriar o ambiente com os dados | - | Pending |
| AWSP-116 | P1: Perceber falhas antes do usuário | - | Pending |

O ID aparece no fim de cada critério.

**Coverage:** 116 total, 0 mapped to tasks, 116 unmapped (a fase Tasks ainda não começou)

---

## Sources

- `docs/architecture/ADR/0010-ec2-hosting.md` - arquitetura e custo atuais
- `docs/architecture/ADR/0008-aws-hosting.md` - substituído; ainda vale para risco de fechamento da conta, backup e atualização de 24/12/2026, sem domínio próprio
- `docs/architecture/SYSTEM_DESIGN.md` - seções 7, 9, 10 e 12: falhas, sinais, limites e pontos em aberto
- `docs/architecture/C4_MODEL.md` - implantação planejada na AWS
- `docs/architecture/DATABASE_DESIGN.md` - seções 4, 8 e 10: RLS, migrations sem parada e backup lógico
- `docs/product/REQUIREMENTS.md` - RN-01, RNF-01, RNF-02, RNF-05, RNF-06 e RNF-08
- `docs/product/ROADMAP.md` - escopo e definição de pronto da etapa 8
- `.specs/STATE.md` - AD-012, AD-024, AD-025 e AD-031
- [Planos da AWS](https://docs.aws.amazon.com/awsaccountbilling/latest/aboutv2/free-tier-plans.html) - fim do plano gratuito e ações que migram a conta para o plano pago
- [Orçamentos da AWS](https://docs.aws.amazon.com/cost-management/latest/userguide/budgets-managing-costs.html) - os dados são atualizados até três vezes ao dia, com atraso
- [Tipos de custo do orçamento](https://docs.aws.amazon.com/aws-cost-management/latest/APIReference/API_budgets_CostTypes.html) - por padrão, os créditos entram no cálculo e podem esconder o gasto

---

## Success Criteria

- [ ] O ambiente foi destruído e recriado ao menos uma vez, com os dados de duas lojas fictícias intactos.
- [ ] Nenhum recurso foi criado antes do alerta de orçamento, das estimativas e da escolha da região e da hospedagem da web.
- [ ] Cada alerta da lista foi disparado de propósito uma vez e chegou por e-mail.
- [ ] RNF-01 e RNF-08 têm resultado registrado.
