# STATE

## Decisions

### AD-001 (superseded by AD-002)
- **Decision**: A loja não tem logo própria, cor própria nem telefone na v1.0. A vitrine usa a marca e a cor do Florize, com o nome da loja em texto.
- **Reason**: Os três campos aparecem nas telas, mas não estão nos requisitos nem no banco. Pergunta: "As telas deixam a loja editar logo, cor e telefone [...]. O que fazemos na v1.0?" Opção escolhida pelo usuário: "C) Nenhum" ("c. vamos de tlc").
- **Trade-off**: `painel-07b-configuracoes` perde o campo Telefone e o cartão "Aparência da vitrine", e o cliente não tem um canal de contato vindo do cadastro da loja.
- **Scope**: configuracao-da-loja, vitrine-e-carrinho, acompanhamento e toda tela que mostre contato, logo ou cor da loja
- **Date**: 2026-12-24
- **Status**: superseded by AD-002

### AD-002 (superseded by AD-064)
- **Decision**: A loja tem telefone na v1.0, editável em Configurações e usado pelo botão "Falar com a loja". Logo própria e cor própria continuam fora: a vitrine usa a marca e a cor do Florize, com o nome da loja em texto.
- **Reason**: Sem telefone, o botão "Falar com a loja" ficaria sem destino em `vitrine-07-acompanhamento`, `estado-vitrine-pago-com-atraso` e `estado-vitrine-erro`. Pergunta: "o que fazer com esse botão?" Opção escolhida pelo usuário: "B) Voltar só com o telefone" ("b").
- **Trade-off**: Um campo novo em `tenants` e nos requisitos. `painel-07b-configuracoes` perde só o cartão "Aparência da vitrine".
- **Scope**: configuracao-da-loja, vitrine-e-carrinho, escolha-de-horario, pagamento-asaas, acompanhamento
- **Date**: 2026-12-24
- **Status**: superseded by AD-064

### AD-003 (active)
- **Decision**: "Falar com a loja" abre uma conversa no WhatsApp com o telefone da loja, com o número do pedido já escrito quando houver um. O telefone é obrigatório para publicar a loja.
- **Reason**: Funciona no celular e no computador com um link comum, sem API nem custo, e o botão nunca fica sem destino. Pergunta: "o que o botão 'Falar com a loja' abre?" Resposta do usuário: "whatsapp, e telefone obrigatório para publicar".
- **Trade-off**: A loja precisa de um número com WhatsApp; um fixo sem WhatsApp não serve.
- **Scope**: configuracao-da-loja, vitrine-e-carrinho, escolha-de-horario, pagamento-asaas, acompanhamento
- **Date**: 2026-12-24
- **Status**: active

### AD-004 (active)
- **Decision**: Uma loja não pode ter horários ativos que se cruzam no mesmo dia da semana; horários encostados são aceitos. Um horário novo não é oferecido nas datas em que cruza com um horário antigo que já tenha registro próprio.
- **Reason**: O número que a loja define precisa ser o limite real de produção. A segunda parte evita vender em dobro quando a agenda semanal muda e a data mantém os horários antigos (RN-09). Pergunta: "uma loja pode ter horários sobrepostos no mesmo dia?" Resposta do usuário: "proibir horários sobrepostos, com essa regra junto".
- **Trade-off**: Uma loja com duas equipes no mesmo período precisa somar as vagas em um horário só.
- **Scope**: agenda-e-capacidade, escolha-de-horario, checkout-e-reserva
- **Date**: 2026-12-24
- **Status**: active

### AD-005 (active)
- **Decision**: A Agenda tem duas abas. "Semana padrão" mostra a grade sem números de reservas, mais a antecedência mínima. "Por data" mostra os horários de um dia com vagas e reservas, e é onde se ajusta a capacidade, bloqueia horário e fecha a data. Ao salvar a semana padrão, a tela avisa quantas datas mantêm a agenda atual por já terem registro próprio.
- **Reason**: Pela RN-09 a grade é só o modelo e as reservas pertencem a uma data; a tela desenhada mistura os dois. Pergunta: "como separar a agenda semanal das datas?" Resposta do usuário: "duas abas na mesma tela, com esse aviso".
- **Trade-off**: `painel-05-agenda` e `estado-painel-capacidade-menor` mudam, e a aba "Por data" não tem imagem de referência.
- **Scope**: agenda-e-capacidade
- **Date**: 2026-12-24
- **Status**: active

### AD-006 (active)
- **Decision**: Na v1.0, uma conta tem no máximo um vínculo ativo. Convite para e-mail com conta sem loja ativa é aceito entrando com a senha existente. Convite para e-mail com vínculo ativo em outra loja não pode ser aceito, e o motivo aparece só para a pessoa convidada, nunca para quem convidou.
- **Reason**: As telas não preveem escolher nem trocar de loja, e a sessão acessa uma loja só. Pergunta: "a mesma conta pode participar de mais de uma loja?" Resposta do usuário: "uma loja ativa por conta na v1.0".
- **Trade-off**: Quem trabalha em duas floriculturas precisa de dois e-mails.
- **Scope**: cadastro-e-login, equipe-e-senha
- **Date**: 2026-12-24
- **Status**: active

### AD-007 (active)
- **Decision**: Limites da v1.0. Senha: mínimo de 10 caracteres. Mensagem do cartão: até 200 caracteres. Foto: JPG ou PNG, até 10 MB, até 6 por produto. Produtos: 20 por página. Aviso temporário: 8 segundos. Avisos do prazo para pagar: aos 5 minutos e a 1 minuto do fim. Arranjos por pedido: até 20. Convite: 7 dias. Link de recuperar senha: 1 hora. Login: 5 erros em 15 minutos, por e-mail e IP. Criação de pedido: 10 tentativas por hora, por IP. Pedidos do dia: a API entrega blocos de até 100 (RNF-03) e a tela carrega todos em sequência, sem botão de página.
- **Reason**: Parte dos números estava nas telas sem confirmação e parte não estava definida; a regra dos pedidos do dia concilia o RNF-03 com o design system. Pergunta: "os limites do sistema". Resposta do usuário: "aceitar o pacote inteiro".
- **Trade-off**: Um pedido com mais de 20 arranjos precisa ser dividido, e um IP compartilhado por muitos compradores pode atingir o limite de tentativas.
- **Scope**: todas as specs da v1.0
- **Date**: 2026-12-24
- **Status**: active

### AD-008 (active)
- **Decision**: Rua, bairro e cidade vêm do ViaCEP, consultado pela nossa API só com o CEP. Se ele demorar, falhar ou não souber a rua, o cliente digita o endereço e a compra continua. Taxa e atendimento vêm só das áreas de entrega da loja.
- **Reason**: A tela `vitrine-05-dados` mostra o endereço preenchido e o Florize só guarda faixas de CEP. O serviço é gratuito e sem cadastro. Pergunta: "de onde vem a rua do cliente?" Resposta do usuário: "consultar o ViaCEP, com preenchimento manual de reserva".
- **Trade-off**: Dependência externa sem garantia de disponibilidade; os campos manuais não têm imagem de referência.
- **Scope**: escolha-de-horario, checkout-e-reserva
- **Date**: 2026-12-24
- **Status**: active

### AD-009 (active)
- **Decision**: Itens das telas sem requisito. Mantidos: imprimir ficha e cartão pelo navegador; buscar produto pelo nome no painel; testar um CEP nas áreas de entrega; "Próxima vaga" na vitrine, a partir da etapa 4; ligar ou desligar a retirada na loja. Para publicar, a loja precisa ter a retirada ligada ou ao menos uma área de entrega ativa. Alterados: a seção "Mais pedidos" passa a se chamar "Nossos arranjos" e lista os produtos à venda, do mais novo ao mais antigo; o botão "Abrir o Asaas" sai de `estado-painel-estorno-com-falha`.
- **Reason**: Ficou o que é barato e útil. Um ranking exigiria contar vendas, e a dona da loja não tem acesso à conta Asaas única da plataforma. Pergunta: "o que as telas mostram e os requisitos não preveem". Resposta do usuário: "aceitar a tabela".
- **Trade-off**: O escopo cresce em itens pequenos, com um campo novo em `tenants` para a retirada e um ajuste na US-05, que supõe a retirada sempre disponível.
- **Scope**: configuracao-da-loja, produtos, vitrine-e-carrinho, areas-de-entrega, escolha-de-horario, pedidos-do-dia
- **Date**: 2026-12-24
- **Status**: active

### AD-010 (active)
- **Decision**: Telas sem imagem são especificadas pelo comportamento e montadas com os componentes do design system; o usuário avalia com a tela funcionando. Valores iniciais de uma loja nova, todos editáveis: fuso `America/Sao_Paulo`, antecedência mínima de 2 horas, limite de 30 dias futuros, retirada ligada, não publicada.
- **Reason**: São telas simples e parecidas com outras já aprovadas. Pergunta: "como tratar as telas que faltam desenhar?" Resposta do usuário: "a".
- **Trade-off**: O visual dessas telas só é visto depois de pronto e pode pedir ajustes.
- **Scope**: configuracao-da-loja, equipe-e-senha, produtos, agenda-e-capacidade, checkout-e-reserva, pagamento-asaas, acompanhamento
- **Date**: 2026-12-24
- **Status**: active

### AD-011 (active)
- **Decision**: Outbox, worker de tarefas e envio de e-mail nascem na spec `equipe-e-senha`. No ambiente local, os e-mails vão para o Mailpit e as fotos para um servidor compatível com S3, escolhido no design da fundação após conferir licença e manutenção. Teste de mutação só nas regras de reserva e de pagamento. Código e banco em inglês; telas e endereços das páginas em português. Modo escuro fora da v1.0.
- **Reason**: O convite é o primeiro e-mail do sistema; tudo roda em Docker, sem custo. Pergunta: "a parte técnica da fundação". Resposta do usuário: "pode atualizar os docs e iniciar os cinco agentes".
- **Trade-off**: A fundação entrega o processo worker sem tarefas de verdade até a etapa 2, e as regras fora de reserva e pagamento não têm a força dos testes medida por mutação.
- **Scope**: todas as specs da v1.0
- **Date**: 2026-12-24
- **Status**: active

### AD-012 (active)
- **Decision**: O repositório no GitHub é público, com `main` e `develop`. Os pull requests entram em `develop`; `main` guarda só versões prontas e é dela que sai a publicação na AWS.
- **Reason**: Serve de portfólio, segue a regra global do usuário e permite bloquear o merge quando os testes falham. Pergunta: "o repositório". Resposta do usuário: "público, com main e develop".
- **Trade-off**: Tudo o que for enviado fica visível, inclusive as specs.
- **Scope**: fundacao, publicacao-aws
- **Date**: 2026-12-24
- **Status**: active

### AD-013 (active)
- **Decision**: Uma loja publicada não pode deixar de cumprir a RN-23: apagar o telefone, desligar a última forma de entrega ou desativar a última área sem retirada é recusado, com explicação.
- **Reason**: A vitrine nunca fica publicada sem contato ou sem forma de receber, nem sai do ar sem a loja perceber. Pergunta: decisão 1 da tabela "decisões que mudam o produto". Resposta do usuário: "aceito as 11 recomendações".
- **Trade-off**: Para fazer a mudança, a loja precisa despublicar antes.
- **Scope**: configuracao-da-loja, areas-de-entrega
- **Date**: 2026-12-24
- **Status**: active

### AD-014 (active)
- **Decision**: Com a retirada ligada, publicar exige o endereço de retirada, e uma loja publicada não pode apagá-lo. Retirada sem endereço não conta como forma de entrega.
- **Reason**: O cliente sempre sabe onde retirar. Pergunta: decisão 2 da tabela "decisões que mudam o produto". Resposta do usuário: "aceito as 11 recomendações".
- **Trade-off**: Um campo a mais para publicar.
- **Scope**: configuracao-da-loja, areas-de-entrega, escolha-de-horario
- **Date**: 2026-12-24
- **Status**: active

### AD-015 (active)
- **Decision**: Despublicar tira do ar só a vitrine e os pedidos novos. Pedidos feitos, pagamento em andamento, acompanhamento e links de pedido continuam.
- **Reason**: Quem já comprou não perde o pedido nem o link. Pergunta: decisão 3 da tabela "decisões que mudam o produto". Resposta do usuário: "aceito as 11 recomendações".
- **Trade-off**: A loja despublicada ainda tem trabalho até concluir os pedidos abertos.
- **Scope**: configuracao-da-loja, vitrine-e-carrinho, checkout-e-reserva, pagamento-asaas, acompanhamento
- **Date**: 2026-12-24
- **Status**: active

### AD-016 (active)
- **Decision**: Se o preço ou a taxa mudou, ou um produto ficou indisponível, o sistema mostra a mudança e pede confirmação antes de cobrar. O carrinho mostra o preço antigo e o novo e exige remover o indisponível; o checkout recusa sem reservar e mostra o total novo.
- **Reason**: O cliente nunca paga um valor que não viu. Pergunta: decisão 4 da tabela "decisões que mudam o produto". Resposta do usuário: "aceito as 11 recomendações".
- **Trade-off**: Um toque a mais quando algo muda.
- **Scope**: vitrine-e-carrinho, checkout-e-reserva
- **Date**: 2026-12-24
- **Status**: active

### AD-017 (active)
- **Decision**: Comprar de novo com um pedido ainda sem pagar cria outro pedido; o primeiro expira sozinho.
- **Reason**: É simples e cabe no diagrama de status, sem cancelamento pelo cliente. Pergunta: decisão 5 da tabela "decisões que mudam o produto". Resposta do usuário: "aceito as 11 recomendações".
- **Trade-off**: Pode ocupar vagas em dobro por até 20 minutos, e os dois Pix ficam pagáveis.
- **Scope**: checkout-e-reserva, pagamento-asaas
- **Date**: 2026-12-24
- **Status**: active

### AD-018 (active)
- **Decision**: A dona ou o dono pode cancelar um convite aberto, com o botão "Cancelar convite". O link cancelado para de funcionar.
- **Reason**: Um e-mail digitado errado daria 7 dias para um estranho entrar. Pergunta: decisão 6 da tabela "decisões que mudam o produto". Resposta do usuário: "aceito as 11 recomendações".
- **Trade-off**: `painel-07a-equipe` ganha um controle que não está desenhado.
- **Scope**: equipe-e-senha
- **Date**: 2026-12-24
- **Status**: active

### AD-019 (active)
- **Decision**: O cadastro não confirma o e-mail na v1.0. A confirmação é obrigatória antes de qualquer uso com pessoas reais.
- **Reason**: A demonstração usa dados fictícios e a US-01 entra direto no painel. Pergunta: decisão 7 da tabela "decisões que mudam o produto". Resposta do usuário: "aceito as 11 recomendações".
- **Trade-off**: Alguém pode cadastrar o e-mail de outra pessoa e impedi-la de aceitar convites (RN-22).
- **Scope**: cadastro-e-login, equipe-e-senha
- **Date**: 2026-12-24
- **Status**: active

### AD-020 (active)
- **Decision**: A aba "Semana padrão" tem o botão "Novo horário" (início, fim, dias e vagas), com editar e remover na grade.
- **Reason**: A tela desenhada não tem como criar um horário, e o RF-07 exige. Pergunta: decisão 8 da tabela "decisões que mudam o produto". Resposta do usuário: "aceito as 11 recomendações".
- **Trade-off**: `painel-05-agenda` ganha controles que não estão desenhados.
- **Scope**: agenda-e-capacidade
- **Date**: 2026-12-24
- **Status**: active

### AD-021 (active)
- **Decision**: O registro próprio é de cada horário em uma data, não da data inteira. Em um sábado com reserva só das 8h às 10h, mudar as vagas das 10h às 12h na semana padrão vale também para aquele sábado.
- **Reason**: Segue a RN-25 e o modelo do banco, e aplica a mudança onde ela não afeta reservas. Pergunta: decisão 9 da tabela "decisões que mudam o produto". Resposta do usuário: "aceito as 11 recomendações".
- **Trade-off**: Uma mesma data pode ter horários antigos e novos.
- **Scope**: agenda-e-capacidade, escolha-de-horario, checkout-e-reserva
- **Date**: 2026-12-24
- **Status**: active

### AD-022 (active)
- **Decision**: Mudança de situação do pedido não tem "Desfazer". O aviso temporário só confirma a ação.
- **Reason**: A RN-17 não tem caminho de volta, e o cliente pode já ter sido avisado. Pergunta: decisão 10 da tabela "decisões que mudam o produto". Resposta do usuário: "aceito as 11 recomendações".
- **Trade-off**: Um toque errado não pode ser revertido.
- **Scope**: fundacao, pedidos-do-dia
- **Date**: 2026-12-24
- **Status**: active

### AD-023 (active)
- **Decision**: Pedidos do dia ganha o filtro "Cancelados", fora de "Todos", com cancelados e expirados. Um aviso no topo aparece quando há estorno com falha, de qualquer data.
- **Reason**: Dinheiro do cliente sem solução não pode ficar escondido em outra data. Pergunta: decisão 11 da tabela "decisões que mudam o produto". Resposta do usuário: "aceito as 11 recomendações".
- **Trade-off**: `painel-02-pedidos-do-dia` ganha dois elementos que não estão desenhados.
- **Scope**: pedidos-do-dia
- **Date**: 2026-12-24
- **Status**: active

### AD-024 (active)
- **Decision**: O pacote de detalhes foi aceito, menos dois itens: a localização (GPS) gravada na foto não é retirada (item 42), e não haverá domínio próprio (item 75, AD-025). Os itens de comportamento estão nas specs. Os que mudam telas são: (1) "Dona ou dono" e "Funcionária ou funcionário", porque o sistema não guarda gênero. (2) Botão "Sair" no menu do painel, junto do nome da loja e da pessoa. (3) Configurações perde o cartão "Como o cliente vê", a frase sobre a marca e a palavra "aparência". (4) Rodapé da vitrine sem horário de funcionamento, que não existe no sistema. (5) Endereço no rodapé só com a retirada ligada. (6) "Contato" no menu da vitrine abre o WhatsApp da loja. (7) Foto grande e frases do topo iguais em todas as lojas. (8) "Editar cartão" para mudar a mensagem de um item que já está no carrinho. (9) "As flores de Célia estão garantidas", e "Suas flores" quando a pessoa compra para si. (10) Pix pago com atraso: "O horário não estava mais disponível" em todos os casos. (11) Nome da loja em texto nas páginas de pagamento e acompanhamento. (12) "Algo mudou? Fale com a loja antes de sair para entrega." só em entrega ainda não despachada. O botão aparece sempre. (13) Resumo dos pedidos do dia com o nome completo do produto. (14) Dia vazio: pedidos aparecem "assim que são feitos". (15) Botão "Concluir" na linha do pedido que saiu para entrega. (16) Estorno com falha: "Tente de novo mais tarde.", sem pedir para conferir o saldo no Asaas. (17) Celular de quem recebe aparece no detalhe do pedido, quando informado. (18) Horário com a antecedência vencida aparece riscado, com "Prazo encerrado". (19) Horário que caiu por bloqueio, data fechada ou antecedência: "Este horário não está mais disponível". (20) Dia sem horário possível: "Fechado" se fechado ou bloqueado; "Esgotado" nos demais casos. (21) O endereço raiz `/` leva a `/entrar`. (22) Se o pagamento não abrir em 5 minutos, o cliente volta aos horários com "nada foi cobrado" e os dados salvos.
- **Reason**: Fecha textos, tamanhos de campo e comportamentos pequenos de uma vez. Pergunta: "Você aceita os 75 detalhes, ou quais números mudaria?" Resposta do usuário: "não precisa tirar a loc das imgs. o domínio não vai ser nada custom [...] restante tá ok".
- **Trade-off**: Várias telas diferem das imagens aprovadas. Uma foto tirada em casa pode revelar o endereço a quem baixar o arquivo.
- **Scope**: todas as specs da v1.0
- **Date**: 2026-12-24
- **Status**: active

### AD-025 (active)
- **Decision**: A v1.0 não tem domínio próprio. O ambiente usa um endereço gratuito com HTTPS, dado pela hospedagem. O front pode ir para a Vercel; a escolha entre AWS e Vercel para o front fica para a etapa 8.
- **Reason**: Evita custo em uma demonstração. Resposta do usuário: "o domínio não vai ser nada custom, qlqr coisa subo até na vercel o front".
- **Trade-off**: O endereço é menos memorável, e sem domínio não dá para autenticar o remetente dos e-mails: a demonstração envia só a endereços verificados.
- **Scope**: publicacao-aws
- **Date**: 2026-12-24
- **Status**: active

### AD-026 (active)
- **Decision**: A etapa 1 tem duas specs. `fundacao` cuida de ambiente local, CI, banco, saúde e logs. `design-system`, logo depois, cuida de tokens, fonte, logo, componentes e acessibilidade. Os critérios visuais trocaram o prefixo FUND por DSYS e mantiveram o número. Onde outra AD cita `fundacao` para componentes, vale `design-system`.
- **Reason**: Quase dois terços dos critérios eram visuais; separar entrega o ambiente antes e deixa os PRs menores. Pergunta: "prefere A (separar o design-system) ou B (manter junto)?" Resposta do usuário: "aprovo a fundacao, separa o design-system".
- **Trade-off**: Uma spec a mais para acompanhar.
- **Scope**: fundacao, design-system
- **Date**: 2026-12-24
- **Status**: active

### AD-027 (active)
- **Decision**: Versões principais da v1.0: Prisma 7, PostgreSQL 18, Node.js 24, Next.js 16, NestJS 12 e TypeScript 6. Monorepo com pnpm, em `apps/web` e `apps/api`; o worker usa o código e a imagem da api. As fotos no ambiente local usam o SeaweedFS, se passar no teste de envio direto pelo navegador.
- **Reason**: O Prisma 8 saiu em 22/12/2026, é uma reescrita com outro sistema de migrations, e os documentos foram escritos para o 7. O `typescript-eslint` ainda não aceita o TypeScript 7. O MinIO foi arquivado. Pergunta: "qual Prisma? E mudaria algo na tabela?" Resposta do usuário: "prisma 7, tabela tá ok".
- **Trade-off**: Haverá uma migração futura para o Prisma 8. A equipe do Prisma prometeu correções para o 7 por 12 meses.
- **Scope**: todas as specs da v1.0
- **Date**: 2026-12-24
- **Status**: active

### AD-028 (active)
- **Decision**: Convenções da fundação. `node scripts/up.ts` sobe tudo em contêineres e `pnpm dev` serve para editar código. O cabeçalho de correlação é `X-Correlation-Id`. Os logs registram tipo, código e pilha de um erro, nunca a mensagem. Testes com Vitest e PostgreSQL real via Testcontainers. Índice parcial em SQL manual na migration. Usuários do banco: `florize_migrator` e `florize_app`.
- **Reason**: Medido em protótipos e aprovado com o design da `fundacao`. Resposta do usuário: "sim, ja criei o repo https://github.com/vandilsonbrito/florize.git pode fazer o restante depois de proteção."
- **Trade-off**: Dois modos de execução, e investigar um erro exige olhar a pilha, sem o texto.
- **Scope**: todas as specs da v1.0
- **Date**: 2026-12-24
- **Status**: active

### AD-029 (active)
- **Decision**: Git Flow com `main`, `develop`, `release/*` e `hotfix/*`. Branches de trabalho usam o tipo do commit como prefixo, como `feat/*`. Conventional Commits em inglês, um pull request por lote de tarefas e merge commit, sem squash. As regras estão em `CONTRIBUTING.md`.
- **Reason**: Pedido do usuário: "quero colocar para o projeto seguir com git flow, feature branchs, conventional commits, commits semanticos, prs". Sobre o prefixo: "pode continuar com feat/, é abrevição".
- **Trade-off**: Mais passos por versão do que publicar direto da `develop`.
- **Scope**: todas as specs
- **Date**: 2026-12-24
- **Status**: active

### AD-030 (active)
- **Decision**: Convenções dos componentes. Um componente React por pasta, com CSS Modules e sem biblioteca de componentes. Nomes em inglês, conforme a tabela de `.specs/features/design-system/contracts.md`; textos de tela em português. Testes no navegador com Vitest e a biblioteca `playwright`, com axe. Página `/componentes` só com `COMPONENTS_PAGE=on`. Pedido de retirada pronto usa a ação "Concluir". Aba com largura mínima de 44 px. Aviso temporário fixo embaixo, no centro; fundo da janela com transparência.
- **Reason**: Comparado em protótipo e aprovado com o design. Respostas do usuário: "vamos de css modules. use agents para ir mais rapido" e "aprovo o design e as 38 tarefas, com as recomendações".
- **Trade-off**: Foco preso na janela, abas e envio de fotos são código próprio, e os testes só rodam no Chromium. A spec `pedidos-do-dia` diz "Entregar" (PEDI-37) e muda para "Concluir" quando for aprovada.
- **Scope**: design-system, pedidos-do-dia e toda spec com tela
- **Date**: 2026-12-24
- **Status**: active

### AD-031 (active)
- **Decision**: A AWS usa uma máquina EC2 com Docker Compose, criada com Terraform, no lugar de ECS Fargate, ALB e NAT Gateway (ADR 0010, que substitui o ADR 0008). A primeira publicação acontece depois da reserva de vaga (etapa 5b), antes do pagamento.
- **Reason**: O custo estimado cai de cerca de US$ 116 para US$ 21 por mês, o que permite manter o link no ar durante os seis meses do plano gratuito.
- **Trade-off**: A máquina é um ponto único de falha, e atualização e backup ficam por nossa conta. Continuam em aberto o local do PostgreSQL, o endereço com HTTPS, a região e o lembrete do item 68.
- **Scope**: publicacao-aws
- **Date**: 2026-12-24
- **Status**: active

### AD-032 (active)
- **Decision**: As specs de produto seguem `docs/architecture/ENGINEERING_GUIDE.md`. Três soluções acompanham o guia: (1) uma tabela técnica sem RLS liga o hash do link do pedido à loja e ao pedido, e entra nas exceções do `check-rls`; (2) `tenants` declara uma interface para saber se há área de entrega ativa, e `scheduling` a implementa, com as duas mudanças travando a linha da loja; (3) a web gera o `id` de um produto ou área nova, e a chave primária barra a criação repetida.
- **Reason**: O guia responde à lista de práticas pedida pelo usuário, e as três soluções fecham lacunas entre specs e banco: o link não informa a loja, `tenants` e `scheduling` dependiam um do outro, e só `orders` tinha chave de idempotência. Resposta do usuário: "aprovo o guia de engenharia e as três soluções".
- **Trade-off**: Mais uma tabela fora do RLS, uma interface com uma só implementação e um `id` vindo da tela, que o servidor precisa validar.
- **Scope**: toda spec com api ou worker; acompanhamento, configuracao-da-loja, produtos e areas-de-entrega
- **Date**: 2026-12-24
- **Status**: active

### AD-033 (active)
- **Decision**: Senha com `crypto.argon2` do Node (Argon2id, 19 MiB, 2 passagens), com `engines` em `>=24.7 <25`.
- **Reason**: Dispensa dependência e guarda no formato padrão, que outras bibliotecas leem. Resposta do usuário: "aprovo os três designs".
- **Trade-off**: Cerca de 40 linhas nossas montam o texto guardado.
- **Scope**: cadastro-e-login, equipe-e-senha
- **Date**: 2026-12-24
- **Status**: active

### AD-034 (active)
- **Decision**: A api escuta em `127.0.0.1` por padrão (`LISTEN_ADDRESS`), e o Docker abre o acesso. `WEB_ORIGIN` lista os endereços aceitos em escrita. Web e api usam o mesmo endereço.
- **Reason**: Sem configurar nada, a api de desenvolvimento não fica aberta na rede local, e o cookie vale sem liberar acesso entre domínios. Resposta do usuário: "aprovo os três designs".
- **Trade-off**: Todo ambiente em contêiner precisa definir as duas variáveis.
- **Scope**: ambiente local, Docker e publicacao-aws
- **Date**: 2026-12-24
- **Status**: active

### AD-035 (active)
- **Decision**: Guards globais no `AppModule`, com `@Access` por rota e `staff` como padrão. Ao abrir a sessão, o login confere de novo que a senha não mudou.
- **Reason**: Esquecer a marca fecha a rota, em vez de abri-la. A segunda conferência impede uma sessão com a senha antiga. Resposta do usuário: "aprovo os três designs".
- **Trade-off**: Toda rota pública precisa ser marcada.
- **Scope**: toda rota da api
- **Date**: 2026-12-24
- **Status**: active

### AD-036 (active)
- **Decision**: Toda mudança que possa quebrar a RN-23 trava a linha da loja antes de qualquer outra e usa `findPublicationGaps`. As rotas da própria loja ficam em `/store/...`, sem identificador.
- **Reason**: Uma regra em um lugar só, e nenhuma forma de pedir a loja de outra pessoa. Resposta do usuário: "aprovo os três designs".
- **Trade-off**: Mudanças simultâneas da mesma loja esperam uma pela outra por milissegundos.
- **Scope**: configuracao-da-loja, areas-de-entrega
- **Date**: 2026-12-24
- **Status**: active

### AD-037 (active)
- **Decision**: Outbox: consulta a cada segundo, lote de 10, reserva de 60 s e 10 tentativas, com espera que dobra a partir de 30 s. O tempo limite total de uma tarefa fica abaixo da reserva.
- **Reason**: É simples, e uma tarefa não se perde se a api, o worker ou o banco cair. Resposta do usuário: "aprovo os três designs".
- **Trade-off**: Uma tarefa pode repetir, e a que chega ao limite só é reaberta por SQL.
- **Scope**: toda tarefa do worker
- **Date**: 2026-12-24
- **Status**: active

### AD-038 (active)
- **Decision**: Links por e-mail: HMAC com `LINK_TOKEN_SECRET` sobre a finalidade e o ID. O banco guarda só o hash.
- **Reason**: Nenhum link fica legível na outbox, no banco ou no log, e a repetição leva o mesmo link. Resposta do usuário: "aprovo os três designs".
- **Trade-off**: Perder ou trocar o segredo invalida os links abertos; ele precisa ser guardado fora da máquina.
- **Scope**: equipe-e-senha, acompanhamento, publicacao-aws
- **Date**: 2026-12-24
- **Status**: active

### AD-039 (active)
- **Decision**: E-mails por SMTP com `nodemailer`, atrás da interface `EmailSender`, só com texto.
- **Reason**: Funciona com o Mailpit e com quase todo serviço real. Texto dispensa tratar HTML vindo do nome da loja. Resposta do usuário: "aprovo os três designs".
- **Trade-off**: Sem botão nem logo no e-mail.
- **Scope**: todos os e-mails
- **Date**: 2026-12-24
- **Status**: active

### AD-040 (active)
- **Decision**: Fotos de produto são reduzidas no navegador, antes do envio, até 1.600 pixels no maior lado, e a original não é guardada. O arquivo de uma foto removida ou não salva fica no armazenamento. A descrição do produto é opcional; sem ela, a página do produto não mostra esse trecho.
- **Reason**: A loja abre rápido sem gasto no servidor, nenhuma tarefa corre o risco de apagar foto em uso, e o cadastro é mais rápido. Resposta do usuário às opções 1A, 2A e 3A: "sim, pode criar os três terminais e aprovo a spec de produtos".
- **Trade-off**: Não dá para gerar uma foto maior depois, e quem tem o endereço de uma foto removida ainda a abre. A limpeza fica para antes do uso por lojas reais.
- **Scope**: produtos, vitrine-e-carrinho
- **Date**: 2026-12-25
- **Status**: active

### AD-041 (active)
- **Decision**: Criar a senha nova pelo link do e-mail zera os erros de senha daquele e-mail, em qualquer IP, e libera a entrada na hora.
- **Reason**: Só quem tem acesso ao e-mail abre o link. Sem isso, a pessoa esperaria até 15 minutos e acharia que a senha nova falhou. Resposta do usuário: "pode liberar na hora sim".
- **Trade-off**: Quem tentava adivinhar a senha ganha mais cinco tentativas, contra uma senha que acabou de mudar.
- **Scope**: cadastro-e-login, equipe-e-senha
- **Date**: 2026-12-25
- **Status**: active

### AD-042 (active)
- **Decision**: O botão principal das páginas de entrada tem 54 px de altura, o tamanho grande do design system, e não os 50 px das capturas.
- **Reason**: O mesmo botão fica igual em todo o sistema e é mais fácil de tocar no celular. Resposta do usuário: "pode manter 54".
- **Trade-off**: As telas ficam alguns pixels mais altas que as capturas.
- **Scope**: cadastro-e-login, equipe-e-senha
- **Date**: 2026-12-25
- **Status**: active

### AD-043 (active)
- **Decision**: As fotos ficam em um armazenamento fechado, acessado com a biblioteca oficial da AWS. O envio usa um endereço assinado que vale 5 minutos e só para aquele arquivo (tipo, tamanho e SHA-256). A leitura usa um endereço assinado, válido por até 2 horas.
- **Reason**: Uma foto conferida não pode ser trocada depois, e o mesmo código serve no ambiente local e na AWS. Resposta do usuário: "aprovo o plano, pode seguir e mergear os três PRs".
- **Trade-off**: 19 MB a mais na api, e o navegador baixa as fotos de novo a cada hora.
- **Scope**: produtos, vitrine-e-carrinho, publicacao-aws
- **Date**: 2026-12-25
- **Status**: active

### AD-044 (superseded by AD-067)
- **Decision**: Cada foto tem também uma cópia JPG de até 800 pixels, criada no navegador ao enviar e usada nas listas da vitrine. A velocidade da página da loja é medida com o Lighthouse na suíte de testes.
- **Reason**: A lista de 24 arranjos cai de cerca de 9,6 MB para 1,7 MB sem gastar o servidor, e uma mudança que deixe a página lenta reprova o PR. Resposta do usuário: "aprovo o plano, pode seguir e mergear os três PRs".
- **Trade-off**: Dois arquivos por foto, e as fotos enviadas antes precisam ser enviadas de novo.
- **Scope**: produtos, vitrine-e-carrinho, publicacao-aws
- **Date**: 2026-12-25
- **Status**: superseded by AD-067

### AD-045 (active)
- **Decision**: O rodapé da página da loja tem o link "Falar com a loja", no celular e no computador. Ele abre o WhatsApp da loja, sem número de pedido.
- **Reason**: O design só põe "Contato" no menu do computador, e quem está no celular não teria como falar com a loja antes de comprar. Resposta do usuário: "pode incluir o link Falar com a loja, pode seguir".
- **Trade-off**: O rodapé ganha um item que não está desenhado.
- **Scope**: vitrine-e-carrinho
- **Date**: 2026-12-25
- **Status**: active

### AD-046 (active)
- **Decision**: Enquanto a página da loja carrega, o cabeçalho e a foto do topo já aparecem, e os blocos cinza ficam só no lugar da lista de arranjos.
- **Reason**: É o caminho mais simples para a página abrir em até 2,5 segundos. Resposta do usuário: "aceito as seis recomendações, pode seguir".
- **Trade-off**: A tela de carregamento fica diferente da captura aprovada antes.
- **Scope**: vitrine-e-carrinho
- **Date**: 2026-12-26
- **Status**: active

### AD-047 (active)
- **Decision**: Na agenda: as operações de ocupar e devolver vagas nascem em `agenda-e-capacidade`; uma reserva sem pagamento devolve as vagas e mantém o registro próprio daquele horário na data; início e fim aceitam minutos; e, em dois salvamentos da semana ao mesmo tempo, vale o último.
- **Reason**: A disputa por vagas é testada com o código real antes do checkout, e as outras três são as opções mais simples. Resposta do usuário: "aceito as seis recomendações, pode seguir".
- **Trade-off**: Depois de uma compra abandonada, a loja ajusta aquele horário da data à mão. Quem salva a semana por último apaga a mudança do outro sem aviso.
- **Scope**: agenda-e-capacidade, checkout-e-reserva
- **Date**: 2026-12-26
- **Status**: active

### AD-048 (active)
- **Decision**: Se a loja publicada liga a retirada sem ter endereço, o botão volta para desligado e aparece um link para Configurações.
- **Reason**: A pessoa entende o que falta e decide quando ir. Resposta do usuário: "aceito as seis recomendações, pode seguir".
- **Trade-off**: Um passo a mais para ligar a retirada.
- **Scope**: areas-de-entrega
- **Date**: 2026-12-26
- **Status**: active

### AD-049 (active)
- **Decision**: Mudar o início ou o fim de um horário cria um horário novo: nas datas em que o antigo já tem registro, os dois são oferecidos se não se cruzam. Bloquear separa aquele horário da semana padrão mesmo depois de liberar, e a tela avisa antes. Fechar uma data com pedidos mostra quantos arranjos estão reservados e pede confirmação. O cartão "Retirada na loja" avisa que o endereço fica público.
- **Reason**: As regras seguem a RN-09 e a RN-25 sem exceção, e os avisos evitam enganos. O usuário respondeu "sim" às quatro recomendações.
- **Trade-off**: Em uma data com registro do horário antigo, a loja pode receber mais pedidos do que planejou; para evitar, ela bloqueia um dos dois.
- **Scope**: agenda-e-capacidade, areas-de-entrega
- **Date**: 2026-12-26
- **Status**: active

### AD-050 (active)
- **Decision**: O campo "Endereço para retirada", em Configurações, diz que quem só faz entrega pode desligar a retirada em "Áreas de entrega".
- **Reason**: Sem isso a pessoa não sabe como publicar só com entrega. Resposta do usuário: "Sim".
- **Trade-off**: Um texto a mais no formulário.
- **Scope**: configuracao-da-loja, areas-de-entrega
- **Date**: 2026-12-26
- **Status**: active

### AD-051 (active)
- **Decision**: "Outra data" mostra os 7 dias seguintes na mesma grade, com "Semana anterior" e "Próxima semana". Até o checkout existir, "Usar este horário" abre uma página simples que diz que a etapa de dados ainda não está disponível e mantém o carrinho e a escolha.
- **Reason**: Reaproveita a grade que já existe e entrega a feature sem esperar a seguinte. Resposta do usuário às opções 1A e 2A: "Sim".
- **Trade-off**: Uma data distante exige mais toques do que em um calendário do mês, e a página simples será trocada em `checkout-e-reserva`.
- **Scope**: escolha-de-horario, checkout-e-reserva
- **Date**: 2026-12-26
- **Status**: active

### AD-052 (active)
- **Decision**: Quando os dias mostrados não têm horário possível, mas outra data tem, a etapa de horário diz "Não há horários para 2 arranjos nesta semana. Veja outra semana.", com a quantidade do carrinho. Três detalhes ficam como nos componentes, diferentes das capturas: título da falha com 28 px, rótulo do CEP com 15 px e "Outra data" em uma linha.
- **Reason**: Sem a frase, o cliente vê só dias sem vaga e pode desistir da compra. Os componentes são usados em outras telas e a diferença quase não se nota. Resposta do usuário às duas perguntas: "Sim".
- **Trade-off**: As telas não ficam idênticas às capturas nesses três pontos.
- **Scope**: escolha-de-horario
- **Date**: 2026-12-26
- **Status**: active

### AD-053 (active)
- **Decision**: O pagamento simulado pode rodar em um ambiente publicado de demonstração, só quando a configuração o liga, e a página avisa "Pagamento simulado. Nada será cobrado.". Sem a configuração, a api e o worker não iniciam.
- **Reason**: A primeira publicação vem antes do Asaas (AD-031), e a CHEC-47 original impediria a api de iniciar. Resposta do usuário às opções A e B: "A, pode ir".
- **Trade-off**: Alguém pode ligar a simulação em uma loja real; por isso ela não tem valor padrão. Até o Asaas, todo pedido da demonstração expira.
- **Scope**: checkout-e-reserva, pagamento-asaas, publicacao-aws
- **Date**: 2026-12-26
- **Status**: active

### AD-054 (active)
- **Decision**: O link secreto abre o pedido só pelo token, qualquer que seja o endereço de loja no link. O teste de mutação da reserva usa defeitos plantados à mão, sem ferramenta.
- **Reason**: O link continua valendo se a loja trocar de endereço, e o token já protege o pedido. A regra da reserva está em SQL, que as ferramentas comuns de mutação não alteram bem. Resposta do usuário ao plano com as duas mudanças: "Sim, continue".
- **Trade-off**: O alcance dos defeitos plantados é menor que o de uma ferramenta.
- **Scope**: checkout-e-reserva, pagamento-asaas, acompanhamento
- **Date**: 2026-12-26
- **Status**: active

### AD-055 (active)
- **Decision**: Enquanto o pagamento é simulado, o rodapé de "Seus dados" diz "Pagamento simulado. Nada será cobrado." no lugar de "O CPF e o Pix ficam na página do Asaas. Depois você volta para cá.", e a tela de reserva expirada esconde o aviso "Já pagou?". Sem simulação, os dois ficam como no desenho.
- **Reason**: A demonstração não passa pelo Asaas nem envia o e-mail que o aviso promete. Resposta do usuário: "Sim".
- **Trade-off**: A loja pública passa a informar se o pagamento é simulado, e as duas telas da demonstração diferem das capturas.
- **Scope**: checkout-e-reserva, pagamento-asaas
- **Date**: 2026-12-26
- **Status**: active

### AD-056 (superseded by AD-061)
- **Decision**: Enquanto o pagamento é simulado, "Seus dados" esconde a frase "Enviamos aqui o link para acompanhar o pedido." abaixo do e-mail. Sem simulação, fica como no desenho.
- **Reason**: Na simulação nenhum pedido é confirmado, então esse e-mail nunca chega. Resposta do usuário: "Sim".
- **Trade-off**: A etapa de dados da demonstração difere da captura em mais um texto.
- **Scope**: checkout-e-reserva, pagamento-asaas
- **Date**: 2026-12-26
- **Status**: superseded by AD-061

### AD-057 (active)
- **Decision**: Enquanto o pagamento é simulado, a página de pagamento tem o botão "Simular pagamento aprovado", que confirma o pedido. A rota responde 404 quando o provedor não é o simulado. A regra de confirmar fica separada do botão, para o Asaas usar a mesma.
- **Reason**: Sem isso, todo pedido da demonstração expira e a loja não tem o que preparar. Substitui, na AD-053, a parte "todo pedido da demonstração expira". Resposta do usuário à proposta: "sim".
- **Trade-off**: Quem visita a demonstração confirma pedidos sem pagar, o que só é aceitável com dados fictícios.
- **Scope**: pedidos-do-dia, checkout-e-reserva, pagamento-asaas
- **Date**: 2027-01-01
- **Status**: active

### AD-058 (active)
- **Decision**: `pedidos-do-dia` sai em entregas. A primeira tem a confirmação simulada, a lista do dia, o detalhe e o avanço da situação. Cancelar e estornar ficam com `pagamento-asaas`, e a impressão fica para depois.
- **Reason**: Devolver o dinheiro depende do Asaas, que o usuário deixou para outro dia. Resposta do usuário à proposta: "sim".
- **Trade-off**: Até lá, a loja não cancela um pedido pelo painel.
- **Scope**: pedidos-do-dia, pagamento-asaas
- **Date**: 2027-01-01
- **Status**: active

### AD-059 (active)
- **Decision**: No painel de pedidos, o dia sem pedidos mantém a data, as setas, "Hoje" e "Atualizar" acima do aviso. O pedido que outra pessoa já mudou mantém "Voltar aos pedidos" e o detalhe abaixo da linha do tempo.
- **Reason**: Sem as setas, a pessoa fica presa no dia vazio. Com o detalhe, ela continua trabalhando sem reabrir o pedido. Resposta do usuário: "sim, pode registrar as duas".
- **Trade-off**: As duas telas mostram mais do que as capturas.
- **Scope**: pedidos-do-dia
- **Date**: 2027-01-01
- **Status**: active

### AD-060 (active)
- **Decision**: `acompanhamento` sai em entregas. A primeira tem a página do pedido, "Falar com a loja", os e-mails de confirmação e de saída para entrega e a tela completa de pedido confirmado, que era de `pagamento-asaas`. A situação "Cancelado" e os e-mails de cancelamento e de estorno ficam com `pagamento-asaas`.
- **Reason**: Completa a demonstração sem conta nem custo: o cliente compra, a loja prepara e o cliente acompanha. Resposta do usuário à proposta: "sim, aprovo a spec, pode montar o plano".
- **Trade-off**: A página ainda não mostra um pedido cancelado, que também ainda não pode existir.
- **Scope**: acompanhamento, pagamento-asaas, pedidos-do-dia
- **Date**: 2027-01-02
- **Status**: active

### AD-061 (active)
- **Decision**: A frase "Enviamos aqui o link para acompanhar o pedido." volta a aparecer em "Seus dados" na simulação.
- **Reason**: O e-mail de confirmação passa a existir, e o motivo da AD-056 acabou. Resposta do usuário à proposta: "sim, aprovo a spec, pode montar o plano".
- **Trade-off**: No ambiente local, o e-mail fica no Mailpit e não chega ao endereço digitado.
- **Scope**: acompanhamento, checkout-e-reserva
- **Date**: 2027-01-02
- **Status**: active

### AD-062 (active)
- **Decision**: As situações sem captura na página do pedido usam os títulos e as frases da tabela "Textos de cada situação" da spec `acompanhamento`.
- **Reason**: O desenho só traz "Em preparo". Resposta do usuário à proposta: "sim, aprovo a spec, pode montar o plano".
- **Trade-off**: Nenhum relevante.
- **Scope**: acompanhamento
- **Date**: 2027-01-02
- **Status**: active

### AD-063 (active)
- **Decision**: A rota do pagamento e a tela de pedido confirmado mostram só parte do e-mail do comprador, como "ra•••@exemplo.com".
- **Reason**: O link do pedido pode ser encaminhado, e com ele se chega a essa tela. Resposta do usuário às três opções (esconder parte, tirar, deixar como está): "1".
- **Trade-off**: O comprador não confere o endereço inteiro nessa tela.
- **Scope**: acompanhamento
- **Date**: 2027-01-02
- **Status**: active

### AD-064 (active)
- **Decision**: A loja define a própria logo e escolhe a cor em uma paleta pronta de 8 cores. As duas valem em todas as telas do cliente, da vitrine ao acompanhamento. Sem logo, aparece o nome da loja. O Florize aparece só como "Feito com Florize" no rodapé. A página da loja perde a frase grande e a foto do topo. O telefone continua como a AD-002 definiu. Mudam também os itens 3, 7 e 11 da AD-024.
- **Reason**: Depois de testar, o usuário disse: "sendo multitenant não tem como a loja ter sua vitrine dentro e mesmo assim ter logo da florize e cores, isso teria que ser personalizado". Entre paleta pronta e cor livre, e com o nome Florize só no rodapé, respondeu: "sim, pode preparar o desenho com a paleta pronta".
- **Trade-off**: Uma loja com cor fora da paleta usa a mais próxima.
- **Scope**: marca-da-loja, configuracao-da-loja, vitrine-e-carrinho, escolha-de-horario, checkout-e-reserva, pagamento-asaas, acompanhamento
- **Date**: 2027-01-02
- **Status**: active

### AD-065 (active)
- **Decision**: As telas do cliente seguem o desenho de `marca-da-loja`, com duas colunas a partir de 900 px. A tela de pagamento mostra também os arranjos, o dia e o horário do pedido.
- **Reason**: No computador, a compra ficava em uma coluna estreita com o resto da tela branco. Depois de ver o desenho, com a recomendação de incluir os arranjos no pagamento, o usuário respondeu: "sim, pode escrever a spec com os arranjos no pagamento".
- **Trade-off**: As capturas antigas dessas telas deixam de valer.
- **Scope**: marca-da-loja, vitrine-e-carrinho, escolha-de-horario, checkout-e-reserva, pagamento-asaas, acompanhamento
- **Date**: 2027-01-02
- **Status**: active

### AD-066 (active)
- **Decision**: O serviço de fotos passa de `catalog` para `shared/photos`, e as rotas da loja ficam em um módulo que só a api carrega. O banco guarda o nome da cor da loja, não o código dela. A página de pagamento lê os arranjos pela rota do acompanhamento.
- **Reason**: A logo usa o mesmo envio das fotos de produto, sem um segundo caminho e sem dar ao worker as variáveis do armazenamento. As três escolhas foram apresentadas com o plano de `marca-da-loja`. Resposta do usuário: "sim, aprovo o plano, pode passar aos agentes".
- **Trade-off**: Arquivos de fotos mudam de pasta, e `tenants` passa a ter dois módulos.
- **Scope**: marca-da-loja, produtos, acompanhamento
- **Date**: 2027-01-02
- **Status**: active

### AD-067 (active)
- **Decision**: A cópia pequena de cada foto passa de 800 para até 480 pixels, em JPG com qualidade 0,80. Ela continua sendo criada no navegador ao enviar e usada nas listas da vitrine e na logo. A velocidade da página da loja continua medida com o Lighthouse na suíte de testes, com as cópias que o painel gera.
- **Reason**: Sem a foto do topo, a maior imagem da página passou a ser a do primeiro arranjo. Com rede lenta aplicada no navegador, ela levou 3,8 s com 800 px, 2,3 s com 600 px e 1,9 s com 480 px. A meta é 2,5 s. Resposta do usuário à proposta: "sim, pode reduzir para 480 px e registrar".
- **Trade-off**: Em telas de altíssima definição, as fotos da lista ficam um pouco mais suaves. As fotos enviadas antes só ficam leves se forem enviadas de novo.
- **Scope**: produtos, vitrine-e-carrinho, marca-da-loja, publicacao-aws
- **Date**: 2027-01-02
- **Status**: active

### AD-068 (active)
- **Decision**: O teste de velocidade da página da loja mede com a rede e o processador freados durante a medição (`throttlingMethod: 'devtools'` do Lighthouse), em vez de estimar o tempo depois. A meta de 2,5 s, a mediana de três medições e o perfil de celular não mudam.
- **Reason**: Com a página igual, a forma estimada variou de 1,7 a 2,7 s e reprovava por sorte. Com os freios aplicados, quatro medições ficaram entre 1,77 e 1,81 s, e as fotos antigas de 800 pixels deram 3,8 s, acima da meta. Resposta do usuário à proposta: "Sim".
- **Trade-off**: O tempo medido depende mais da máquina que roda o teste.
- **Scope**: vitrine-e-carrinho, marca-da-loja
- **Date**: 2027-01-02
- **Status**: active

## Handoff
