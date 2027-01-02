# Checkout e reserva Specification

**Approved**: 2026-12-26 - user: "Sim, continue"

## Problem Statement

Duas pessoas podem disputar a última vaga no mesmo instante, e quem está pagando precisa de alguns minutos com o horário garantido. Se o sistema errar aqui, a loja vende mais do que consegue montar. Esta feature recebe os dados da compra, cria o pedido junto com a reserva das vagas e devolve as vagas quando o pagamento não acontece a tempo. O pagamento usa um provedor falso, para provar a concorrência sem depender de um serviço externo.

## Goals

- [ ] Com 50 compras simultâneas para 10 vagas, exatamente 10 são aceitas.
- [ ] Repetir a mesma compra, por clique duplo ou falha de rede, nunca cria dois pedidos nem ocupa vagas duas vezes.
- [ ] Todo pedido sem pagamento devolve as vagas uma única vez, ao fim dos 20 minutos.
- [ ] Quem perde o horário volta à escolha com carrinho e dados preservados.

## Out of Scope

| Feature | Reason |
| --- | --- |
| Asaas, webhook, confirmação do pedido, pagamento atrasado, valor divergente e estorno | São de `pagamento-asaas` |
| Telas "em confirmação", "confirmado" e "pago com atraso" | São de `pagamento-asaas` |
| Página de acompanhamento e e-mails | São de `acompanhamento` |
| Consultar horários, CEP e endereço | É de `escolha-de-horario` |
| Editar o carrinho, escrever a mensagem do cartão e avisar mudanças de preço no carrinho | São de `vitrine-e-carrinho`. Aqui se recusa a criação do pedido (RN-28) |
| Apagar o carrinho e os dados do comprador | É de `pagamento-asaas`, ao mostrar o pedido confirmado |
| Cancelar o primeiro pedido quando o cliente compra de novo | A AD-017 deixa o primeiro expirar sozinho |
| Avançar status e cancelar um pedido | É de `pedidos-do-dia` |
| Mecanismo da outbox e do worker | Nasce em `equipe-e-senha` (AD-011). Aqui se cria a tarefa de expiração |
| Conta de cliente, CPF e dados bancários | Fora da v1.0 (PRD) e proibidos pela RN-20 |
| Prazo de retenção de dados pessoais | Em aberto na seção 6 dos requisitos, a definir antes de uso com pessoas reais |

---

## Assumptions & Open Questions

Todas as linhas foram confirmadas pelo usuário. Os itens citados são os do pacote de detalhes aceito na AD-024.

| Assumption / decision | Chosen default | Rationale | Confirmed? |
| --- | --- | --- | --- |
| Limites de arranjos, mensagem e tentativas | 20 arranjos por pedido, 200 caracteres na mensagem, 10 tentativas por hora por IP | AD-007 | y |
| Endereço quando a consulta falha | O cliente digita rua, bairro e cidade, em campos sem imagem de referência | AD-008 e AD-010 | y |
| Preço, taxa ou item mudou antes do "Pagar com Pix" | Recusar sem reservar, mostrar o que mudou e o total novo, e só seguir com outro toque do cliente | AD-016 e RN-28 | y |
| Comprar de novo com um pedido ainda sem pagar | Cria outro pedido, e o primeiro expira sozinho. As vagas ficam ocupadas em dobro por até 20 minutos, e os dois Pix ficam pagáveis | AD-017 | y |
| O que separa repetir de comprar de novo | Tocar de novo sem mudar nada, na mesma aba, repete a mesma chave e devolve o mesmo pedido. Mudar carrinho, horário, forma de receber ou dados, ou recomeçar em outra aba, usa chave nova e cria outro | Concilia a RN-15 com a AD-017 | y |
| Loja despublicada | Compra nova responde 404. O pedido que já existe segue até pagar ou expirar | AD-015 e RN-27 | y |
| Dados pedidos na retirada | Só o nome de quem retira e o celular, opcional. As opções "Outra pessoa, é um presente" e "Eu mesmo" continuam, para não redigitar o nome | AD-024, item 50 | y |
| Texto quando o horário caiu por bloqueio, data fechada ou antecedência | "Este horário não está mais disponível" | AD-024, item 19 | y |
| Página de pagamento não aberta em 5 minutos | O cliente volta aos horários com "nada foi cobrado" e os dados salvos | AD-024, item 22 | y |
| O que conta como tentativa | Toda criação de pedido nos últimos 60 minutos, aceita ou recusada, somando todas as lojas, menos a repetição do mesmo pedido | AD-024, item 51 | y |
| Por quanto tempo os dados do comprador ficam no navegador | Só com a aba aberta. São apagados na confirmação, por `pagamento-asaas` | AD-024, item 52 | y |
| Celular do comprador | 11 números, contando o DDD | AD-024, item 53 | y |
| Tamanho dos campos | Nomes e rua até 120 caracteres, bairro e cidade 80, complemento 60, número 10 (aceita letras, como "s/n"), e-mail 254 | AD-024, itens 31 e 53 | y |
| Tempo limite do provedor de pagamento | 10 segundos | AD-024, item 53 | y |
| Atraso aceito na expiração | Até 60 segundos depois dos 20 minutos, com o worker ativo | AD-024, item 53 | y |
| Registro próprio | É de cada horário em uma data. A reserva usa a mesma regra de disponibilidade de `escolha-de-horario` | AD-021 | y |

**Open questions:** none - all resolved or logged above

---

## User Stories

### P1: Informar quem compra e quem recebe ⭐ MVP

**User Story**: As a cliente, I want informar meus dados e os de quem recebe so that a loja entregue o presente à pessoa certa.

**Why P1**: Sem esses dados não há pedido. Atende RF-14, RN-12, RN-20 e RN-26.

**Acceptance Criteria**:

1. WHEN o cliente usa "Usar este horário" na etapa anterior THEN the system SHALL mostrar a etapa de `.specs/features/checkout-e-reserva/captures/vitrine-05-dados.png`, com o horário, os arranjos, a entrega e o total escolhidos **CHEC-01** (RF-14) Composição da tela substituída por MARC-46 e MARC-47 (marca-da-loja).
2. The system SHALL exigir nome completo, e-mail e celular com DDD de quem compra **CHEC-02** (RF-14)
3. WHEN o cliente marca "Outra pessoa, é um presente" THEN the system SHALL pedir o nome de quem recebe e, como opcional, o celular **CHEC-03** (RF-14)
4. WHEN o cliente marca "Eu mesmo" THEN the system SHALL esconder nome e celular de quem recebe e gravar no pedido os do comprador como destinatário, com a indicação de que são a mesma pessoa **CHEC-04** (RF-14, AD-024)
5. WHILE a forma de receber é entrega the system SHALL exigir o número do endereço e aceitar o complemento vazio **CHEC-05** (RF-14)
6. WHEN a consulta do CEP devolveu rua, bairro e cidade THEN the system SHALL mostrar rua, bairro, cidade e CEP prontos, sem pedir que o cliente os digite **CHEC-06** (RN-26)
7. IF a consulta do CEP falhou ou não devolveu rua, bairro ou cidade THEN the system SHALL pedir rua, bairro e cidade em campos obrigatórios, já preenchidos com as partes que vieram **CHEC-07** (RN-26, AD-008)
8. WHEN o cliente usa "Trocar" ao lado do endereço THEN the system SHALL voltar à escolha de horário para mudar o CEP, com os dados já digitados preservados **CHEC-08** (RN-12)
9. IF um campo obrigatório está vazio ou inválido ao sair dele ou ao usar "Pagar com Pix" THEN the system SHALL mostrar o erro abaixo do campo e não criar pedido **CHEC-09** (RNF-07)
10. IF o e-mail não tem formato válido, o celular do comprador não tem 11 números, contando o DDD, ou o celular de quem recebe foi informado sem os 11 números THEN the system SHALL tratar o campo como inválido **CHEC-10** (AD-024)
11. The system SHALL não pedir CPF nem dados bancários em nenhuma etapa **CHEC-11** (RN-20)
12. IF o cliente abre a etapa de dados sem ter escolhido um horário THEN the system SHALL levá-lo à escolha de horário **CHEC-12**
13. WHILE a forma de receber é retirada the system SHALL pedir, de quem retira, só o nome e o celular, este opcional **CHEC-85** (AD-024)
14. WHILE a forma de receber é retirada the system SHALL não mostrar endereço, CEP, número, complemento, a frase "Só ligamos se não encontrarmos ninguém no endereço." nem a linha "Entrega" dos valores **CHEC-86** (AD-024)
15. IF nome ou rua passa de 120 caracteres, bairro ou cidade de 80, complemento de 60, número de 10 ou e-mail de 254 THEN the system SHALL tratar o campo como inválido **CHEC-87** (AD-024)
16. WHEN o cliente informa um número com letras, como "s/n", dentro de 10 caracteres THEN the system SHALL aceitá-lo **CHEC-88** (AD-024)
17. WHEN o cliente recarrega a etapa na mesma aba THEN the system SHALL recuperar os dados digitados **CHEC-89** (AD-024)
18. WHEN o cliente fecha a aba e abre a etapa em outra THEN the system SHALL mostrar os campos vazios **CHEC-90** (AD-024)
19. The system SHALL deixar para `pagamento-asaas` apagar o carrinho e os dados do comprador, e não apagá-los ao criar, recusar ou expirar um pedido **CHEC-91** (AD-024)

**Independent Test**: preencher a etapa com o ViaCEP funcionando e com ele fora do ar, e conseguir chegar a "Pagar com Pix" nos dois casos.

---

### P1: Criar o pedido e reservar as vagas de uma vez ⭐ MVP

**User Story**: As a cliente, I want que o horário fique garantido quando toco em pagar so that ninguém o leve durante o pagamento.

**Why P1**: É a regra central do produto. Atende RF-14, RN-02 a RN-07, RN-10, RN-11, RN-12, RN-16 e US-08.

**Acceptance Criteria**:

1. WHEN o cliente usa "Pagar com Pix" com dados válidos e há vagas THEN the system SHALL criar o pedido em `pending_payment` e ocupar uma vaga por arranjo, na mesma operação **CHEC-13** (RF-14, RN-02)
2. IF qualquer parte da criação falha antes de terminar THEN the system SHALL não deixar pedido nem vagas ocupadas **CHEC-14** (RF-14)
3. WHEN 50 compras de 1 arranjo, com chaves diferentes e vindas de 50 IPs diferentes, chegam ao mesmo tempo para um horário com 10 vagas THEN the system SHALL aceitar exatamente 10 **CHEC-15** (RN-03, US-08)
4. WHEN essa disputa termina THEN the system SHALL ter respondido 409 às outras 40 e registrado 10 pedidos e 10 arranjos reservados no horário **CHEC-16** (RN-03, US-08)
5. WHEN compras de quantidades diferentes disputam o mesmo horário THEN the system SHALL aceitar uma compra só se couberem todos os arranjos dela, sem reserva parcial **CHEC-17** (RN-02, RN-03)
6. The system SHALL manter os arranjos reservados de cada horário iguais à soma dos arranjos dos pedidos que ocupam vaga nele **CHEC-18** (RN-03)
7. IF o horário está cheio, bloqueado, em data fechada, com a antecedência mínima vencida ou além do limite de dias futuros no momento da criação THEN the system SHALL responder 409 e não criar pedido **CHEC-19** (RN-03 a RN-06)
8. IF o horário escolhido cruza, naquela data, com um horário antigo que tem registro próprio THEN the system SHALL responder 409 e não criar pedido **CHEC-20** (RN-25, AD-004)
9. The system SHALL calcular itens, taxa e total com os valores do servidor e usar os valores enviados pelo navegador só para saber o que o cliente viu, nunca para cobrar **CHEC-21** (RN-11, RN-28)
10. WHEN o pedido é criado THEN the system SHALL guardar nele o nome, o preço, a quantidade e a mensagem do cartão de cada item, e não mudá-los quando o produto mudar depois **CHEC-22** (RN-11, US-03)
11. WHILE a forma de receber é retirada the system SHALL criar o pedido com taxa de R$ 0,00 **CHEC-23**
12. IF um produto está indisponível ou arquivado no momento da criação THEN the system SHALL recusar o pedido e não ocupar vagas **CHEC-24** (RN-16, RN-28)
13. IF a entrega usa um CEP que não está em uma área ativa no momento da criação THEN the system SHALL recusar o pedido e não ocupar vagas **CHEC-25** (RN-12)
14. IF a forma de receber não é oferecida pela loja no momento da criação THEN the system SHALL recusar o pedido e não ocupar vagas **CHEC-26** (AD-009)
15. IF a soma dos arranjos passa de 20 THEN the system SHALL recusar o pedido e não ocupar vagas **CHEC-27** (AD-007)
16. WHEN o pedido é criado THEN the system SHALL dar a ele um número único na loja e um link secreto que não pode ser deduzido desse número **CHEC-28** (RNF-04)
17. WHEN a compra usa um horário que já saiu da semana padrão mas tem registro próprio na data THEN the system SHALL aceitá-la conforme as vagas do registro **CHEC-92** (RN-09, AD-021)
18. WHEN a compra usa um horário sem registro em uma data em que outro horário já tem registro, sem cruzar com ele, THEN the system SHALL aceitá-la conforme as vagas da semana padrão **CHEC-93** (RN-09, AD-021)
19. WHEN um pedido para retirada é criado THEN the system SHALL gravar nele o nome de quem retira e o celular, quando informado **CHEC-116** (RF-14, AD-024)
20. IF um pedido para retirada chega sem o nome de quem retira THEN the system SHALL recusá-lo e não ocupar vagas **CHEC-117** (AD-024)

**Independent Test**: rodar pela API o teste de 50 compras simultâneas para 10 vagas e conferir no banco 10 pedidos e 10 arranjos reservados.

---

### P1: Mostrar o que mudou antes de cobrar ⭐ MVP

**User Story**: As a cliente, I want ver qualquer mudança de preço, taxa ou item antes de pagar so that eu nunca pague um valor que não vi.

**Why P1**: É a confiança no valor cobrado. Atende RN-11, RN-16, RN-28 e AD-016.

**Acceptance Criteria**:

1. IF o preço de um item ou a taxa no servidor é diferente do que o cliente viu ao usar "Pagar com Pix" THEN the system SHALL responder 409, sem criar pedido, ocupar vagas ou abrir pagamento **CHEC-94** (RN-28, AD-016)
2. WHEN essa recusa acontece THEN the system SHALL mostrar o que mudou, com o valor antigo e o novo, e o total novo **CHEC-95** (RN-28, AD-016)
3. WHEN o cliente usa "Pagar com Pix" de novo depois de ver o total novo THEN the system SHALL criar o pedido com esse total **CHEC-96** (RN-28)
4. WHILE o cliente não usa "Pagar com Pix" de novo the system SHALL não criar pedido com o total novo **CHEC-97** (RN-28)
5. IF um preço sobe e outro desce de modo que o total fica igual THEN the system SHALL recusar do mesmo jeito e mostrar os itens que mudaram **CHEC-98** (RN-28)
6. IF a recusa foi por produto indisponível ou arquivado THEN the system SHALL dizer qual é o produto, mostrar o total sem ele e levar ao carrinho para removê-lo **CHEC-99** (RN-16, RN-28, AD-016)
7. WHEN o preço muda depois de o pedido existir e a mesma chave é repetida THEN the system SHALL devolver o pedido original com o total original **CHEC-100** (RN-11, RN-15)
8. The system SHALL informar em cada resposta 409 um motivo próprio, que separe horário cheio, horário não mais disponível, valores alterados, produto fora de venda e pedido expirado **CHEC-101** (RN-28, AD-024)

**Independent Test**: abrir a etapa com um arranjo a R$ 100,00, mudar o preço para R$ 120,00 no painel e usar "Pagar com Pix": ver os dois valores e o total novo, conferir que nenhuma vaga foi ocupada, tocar de novo e criar o pedido por R$ 120,00.

---

### P1: Um só pedido por compra ⭐ MVP

**User Story**: As a cliente, I want poder tocar duas vezes ou tentar de novo so that uma falha de rede não vire dois pedidos.

**Why P1**: Clique duplo e nova tentativa são comuns no celular. Atende RN-15 e US-08.

**Acceptance Criteria**:

1. WHEN uma criação chega com os mesmos dados e a chave de um pedido daquela loja que não está `expired` THEN the system SHALL devolver o mesmo pedido e o mesmo link de pagamento, sem ocupar mais vagas **CHEC-29** (RN-15)
2. WHEN duas criações com a mesma chave e os mesmos dados chegam ao mesmo tempo THEN the system SHALL criar um só pedido e devolvê-lo às duas **CHEC-30** (RN-15, US-08)
3. WHEN um clique duplo disputa a última vaga e a segunda requisição encontra o horário cheio por causa da primeira THEN the system SHALL devolver à segunda o pedido da primeira, e não 409 **CHEC-31** (RN-15)
4. IF uma criação chega com uma chave já usada e dados diferentes THEN the system SHALL responder 422 e manter o pedido original sem mudança **CHEC-32** (RN-15)
5. IF uma criação chega sem chave de compra THEN the system SHALL recusá-la e não criar pedido **CHEC-33** (RN-15)
6. WHILE a criação está em andamento the system SHALL mostrar que "Pagar com Pix" está em processamento e não aceitar outro toque **CHEC-34** (US-08)
7. WHEN a mesma chave é usada em duas lojas diferentes THEN the system SHALL tratar as duas compras como independentes **CHEC-35** (RN-01)

**Independent Test**: com 1 vaga livre, enviar duas requisições simultâneas com a mesma chave e receber o mesmo pedido nas duas, com 1 arranjo reservado.

---

### P1: Comprar de novo com um pedido em aberto ⭐ MVP

**User Story**: As a cliente, I want mudar algo e comprar de novo mesmo sem ter pago o primeiro pedido so that eu não precise esperar o prazo acabar.

**Why P1**: É um caminho comum ao voltar da página de pagamento, e tem custo conhecido para a agenda. Atende RN-10, RN-15 e AD-017.

**Acceptance Criteria**:

1. WHEN o cliente volta da página de pagamento sem mudar nada e usa "Pagar com Pix" na mesma aba THEN the system SHALL repetir a mesma chave e levá-lo ao mesmo pedido **CHEC-102** (RN-15)
2. WHEN o cliente muda carrinho, horário, forma de receber ou dados e usa "Pagar com Pix" com um pedido ainda sem pagar THEN the system SHALL criar outro pedido, com chave nova **CHEC-103** (AD-017)
3. WHEN o segundo pedido é criado THEN the system SHALL manter o primeiro em `pending_payment`, com os mesmos dados, vagas e prazo **CHEC-104** (AD-017)
4. WHILE os dois pedidos aguardam pagamento the system SHALL contar as vagas dos dois, como 4 vagas ocupadas por dois pedidos de 2 arranjos no mesmo horário **CHEC-105** (AD-017, RN-03)
5. WHILE as duas páginas de pagamento não venceram the system SHALL manter as duas pagáveis **CHEC-106** (AD-017)
6. IF as vagas presas pelo primeiro pedido deixam o horário sem espaço para o segundo THEN the system SHALL recusar o segundo com 409, como em qualquer horário cheio **CHEC-107** (AD-017, RN-03)
7. WHEN o primeiro pedido completa 20 minutos sem pagamento THEN the system SHALL expirá-lo e devolver só as vagas dele, sem mudar o segundo **CHEC-108** (AD-017, RN-10)

**Independent Test**: criar um pedido de 2 arranjos sem pagar, voltar, trocar o nome de quem recebe e pagar de novo: ver dois pedidos, 4 vagas ocupadas e dois links abertos; aos 20 minutos do primeiro, ver 2 vagas de volta.

---

### P1: Abrir o pagamento dentro do prazo ⭐ MVP

**User Story**: As a cliente, I want ir para a página de pagamento com um prazo claro so that eu pague enquanto o horário é meu.

**Why P1**: O prazo do pagamento precisa caber dentro da reserva. Atende RN-10 e RF-14. O provedor é o falso.

**Acceptance Criteria**:

1. WHEN o pedido é criado THEN the system SHALL pedir a página de pagamento ao provedor só depois de o pedido e a reserva estarem gravados **CHEC-36** (RN-10)
2. WHEN a página é criada THEN the system SHALL levar o cliente a ela e guardar o link e o vencimento no pedido **CHEC-37** (RF-14)
3. The system SHALL dar à página de pagamento um vencimento de no máximo 15 minutos e pelo menos 5 minutos antes do fim da reserva **CHEC-38** (RN-10)
4. WHEN a página é criada 4 minutos depois do pedido THEN the system SHALL dar a ela 11 minutos de prazo **CHEC-39** (RN-10)
5. IF o provedor falha ou não responde em 10 segundos THEN the system SHALL manter o pedido e as vagas, dizer que o pagamento não abriu e permitir tentar de novo com a mesma chave **CHEC-40** (RN-10)
6. WHEN o cliente tenta de novo com a mesma chave nos primeiros 5 minutos do pedido THEN the system SHALL criar a página de pagamento para o mesmo pedido **CHEC-41** (RN-10, RN-15)
7. IF a chave é repetida depois dos primeiros 5 minutos e o pedido ainda não tem página de pagamento THEN the system SHALL marcar o pedido como `expired`, devolver as vagas e responder 409 **CHEC-42** (RN-10)
8. WHEN o cliente recebe esse 409 THEN the system SHALL levá-lo à escolha de horário, com o carrinho e os dados salvos, e dizer que o pagamento não abriu e que nada foi cobrado **CHEC-109** (AD-024)
9. WHEN o cliente recomeça depois de um pedido expirado por falta de página de pagamento THEN the system SHALL usar uma chave nova **CHEC-43** (RN-15)
10. IF duas requisições criam páginas de pagamento para o mesmo pedido THEN the system SHALL guardar só uma e cancelar a outra no provedor **CHEC-44** (RN-15)
11. IF o pedido não está mais em `pending_payment` quando a página fica pronta THEN the system SHALL cancelar a página e não a entregar ao cliente **CHEC-45** (RN-10)
12. WHERE o pagamento simulado está ligado na configuração the system SHALL usar o provedor falso, que nos testes é capaz de simular página criada, falha, falta de resposta, pagamento aprovado e pagamento ausente **CHEC-46** (Roadmap, etapa 5)
13. IF a configuração não diz qual provedor de pagamento usar THEN the system SHALL recusar a inicialização da API e do worker, sem ligar o simulado por conta própria **CHEC-47** (AD-053)
14. WHILE o pagamento simulado está ligado the system SHALL dizer na página de pagamento "Pagamento simulado. Nada será cobrado." **CHEC-118** (AD-053)
15. WHILE o pagamento simulado está ligado the system SHALL dizer no rodapé da etapa de dados "Pagamento simulado. Nada será cobrado.", no lugar de "O CPF e o Pix ficam na página do Asaas. Depois você volta para cá." **CHEC-119** (AD-055)
16. WHILE o pagamento simulado está ligado the system SHALL não mostrar, abaixo do e-mail na etapa de dados, a frase "Enviamos aqui o link para acompanhar o pedido." **CHEC-121** (AD-056)

**Independent Test**: com o provedor falso em falha, criar o pedido, religar o provedor aos 4 minutos e obter o link com 11 minutos de prazo; repetir a experiência aos 6 minutos e receber 409 com as vagas de volta.

---

### P1: Avisar quem perdeu o horário ⭐ MVP

**User Story**: As a cliente, I want saber que o horário acabou e escolher outro so that eu não recomece a compra.

**Why P1**: É o custo visível de nunca vender acima do limite. Atende RN-03 e US-08.

**Acceptance Criteria**:

1. WHEN o cliente usa "Pagar com Pix" e a última vaga já foi ocupada por outra compra THEN the system SHALL mostrar `.specs/features/checkout-e-reserva/captures/estado-vitrine-horario-esgotado.png` com a disponibilidade atualizada **CHEC-48** (US-08)
2. WHEN essa tela aparece THEN the system SHALL deixar marcado o primeiro horário possível depois do recusado, em ordem de data e hora, e citá-lo no aviso **CHEC-49** (US-08)
3. IF não há horário possível depois do recusado THEN the system SHALL não marcar nenhum, retirar do aviso a frase "Já marcamos o próximo com vaga" e permitir escolher outro dia **CHEC-50**
4. WHEN o cliente usa "Usar este horário" nessa tela THEN the system SHALL abrir a etapa de dados com o novo horário e tudo o que ele já tinha digitado **CHEC-51** (US-08)
5. The system SHALL manter o carrinho e os dados digitados depois de qualquer recusa da criação do pedido **CHEC-52** (US-08)
6. IF o horário caiu por bloqueio, data fechada ou antecedência vencida THEN the system SHALL mostrar a mesma tela com o título "Este horário não está mais disponível" **CHEC-110** (AD-024)
7. WHILE a loja não oferece retirada the system SHALL não sugerir retirar na loja em nenhum aviso de recusa **CHEC-111** (AD-009)

**Independent Test**: ocupar a última vaga em outra aba, usar "Pagar com Pix", ver o aviso com outro horário marcado e concluir a compra sem digitar nada de novo.

---

### P1: Devolver as vagas quando o prazo termina ⭐ MVP

**User Story**: As a `owner`, I want que a reserva sem pagamento caia sozinha so that o horário volte a vender.

**Why P1**: Sem isso, quem desiste trava a agenda. Atende RF-17, RN-10 e US-08.

**Acceptance Criteria**:

1. WHEN o pedido completa 20 minutos em `pending_payment` e o provedor informa que não houve pagamento THEN the system SHALL marcá-lo como `expired` e devolver todas as vagas dele ao horário **CHEC-53** (RF-17, RN-10)
2. WHILE o worker está ativo the system SHALL concluir essa expiração até 60 segundos depois dos 20 minutos **CHEC-54** (RN-10)
3. WHILE o pedido tem menos de 20 minutos e já tem página de pagamento the system SHALL manter as vagas ocupadas, mesmo que a página tenha vencido **CHEC-55** (RN-10)
4. The system SHALL consultar o provedor antes de expirar um pedido que tem página de pagamento **CHEC-56** (RN-13)
5. IF o provedor informa que o pedido foi pago THEN the system SHALL não expirá-lo e entregá-lo ao fluxo de confirmação de `pagamento-asaas` **CHEC-57** (RN-13)
6. IF o provedor está fora do ar nessa consulta THEN the system SHALL expirar o pedido e devolver as vagas **CHEC-58** (RF-17)
7. WHEN a expiração do mesmo pedido é executada 50 vezes ao mesmo tempo THEN the system SHALL devolver as vagas uma única vez **CHEC-59** (RN-10)
8. WHEN expiração e confirmação disputam o mesmo pedido THEN the system SHALL aplicar só uma delas e deixar as vagas de acordo com o status final **CHEC-60** (RN-17)
9. IF o worker esteve parado quando o prazo venceu THEN the system SHALL expirar o pedido e devolver as vagas quando ele voltar **CHEC-61** (RF-17)
10. WHEN o cliente abre a página de pagamento de um pedido `expired` THEN the system SHALL mostrar `.specs/features/checkout-e-reserva/captures/estado-vitrine-reserva-expirada.png`, com a hora em que a reserva terminou, no fuso da loja **CHEC-62** (US-08)
11. WHILE o servidor não marcou o pedido como `expired` the system SHALL não mostrar essa tela, mesmo que o relógio do navegador já tenha passado do prazo **CHEC-63** (RN-13)
12. WHEN o cliente usa "Escolher horário de novo" THEN the system SHALL abrir a escolha de horário com carrinho, CEP e dados preservados e uma chave de compra nova **CHEC-64** (RN-15)
13. WHEN o cliente usa "Ver carrinho" THEN the system SHALL abrir o carrinho com os mesmos itens **CHEC-65**
14. WHILE os dados do comprador não estão na aba em que a tela de reserva expirada foi aberta the system SHALL não mostrar a frase "Seu carrinho e os dados de entrega continuam salvos." **CHEC-112** (AD-024)
15. WHILE o pagamento simulado está ligado the system SHALL não mostrar o aviso "Já pagou?" na tela de reserva expirada **CHEC-120** (AD-055)

**Independent Test**: criar um pedido, não pagar, avançar o relógio 20 minutos e ver o pedido `expired`, as vagas de volta e a tela de reserva expirada.

---

### P1: Impedir abuso e mistura entre lojas ⭐ MVP

**User Story**: As a `owner`, I want que ninguém prenda minha agenda nem misture meus dados com os de outra loja so that os horários fiquem para clientes de verdade.

**Why P1**: Reservar não custa nada a quem abusa. Atende RN-01, RNF-05 e AD-007.

**Acceptance Criteria**:

1. WHEN o mesmo IP faz a 11ª tentativa de criar pedido em 60 minutos THEN the system SHALL responder 429 e não ocupar vagas **CHEC-66** (RNF-05, AD-007)
2. WHEN esse limite é atingido THEN the system SHALL dizer ao cliente que houve muitas tentativas e quando ele pode tentar de novo **CHEC-67** (AD-010)
3. The system SHALL somar as tentativas do mesmo IP em todas as lojas **CHEC-68** (AD-007)
4. WHEN uma requisição repete a chave e os dados de um pedido que já existe THEN the system SHALL não contá-la como tentativa **CHEC-113** (AD-024)
5. WHEN uma criação é recusada, por qualquer motivo, THEN the system SHALL contá-la como tentativa **CHEC-114** (AD-024)
6. IF a compra cita um produto ou um horário de outra loja THEN the system SHALL responder 404 e não criar pedido **CHEC-69** (RN-01)
7. IF o link secreto de um pedido está alterado ou não existe THEN the system SHALL responder 404, qualquer que seja o endereço de loja usado **CHEC-70** (RN-01, PAGA-117)
8. IF a loja não existe ou não está publicada THEN the system SHALL responder 404 à criação de pedido novo **CHEC-71** (US-06, RN-27)
9. WHEN a loja é despublicada com um pedido em `pending_payment` THEN the system SHALL manter o pedido, a reserva, o prazo e a repetição da mesma chave funcionando **CHEC-115** (RN-27, AD-015)
10. The system SHALL descobrir a loja da compra pelo endereço acessado e ignorar qualquer loja enviada no corpo da requisição **CHEC-72** (RN-01)

**Independent Test**: fazer 11 criações do mesmo IP e ver a última receber 429; tentar comprar na loja A com um produto da loja B e receber 404.

---

## Edge Cases

- WHEN o carrinho tem exatamente 20 arranjos e o horário tem 20 vagas livres THEN the system SHALL aceitar o pedido **CHEC-73** (AD-007)
- IF um item tem quantidade zero, negativa ou não inteira THEN the system SHALL recusar o pedido e não ocupar vagas **CHEC-74** (RN-02)
- IF a mensagem do cartão tem mais de 200 caracteres THEN the system SHALL recusar o pedido e não ocupar vagas **CHEC-75** (AD-007)
- IF a data pedida não cai no dia da semana do horário escolhido e não há registro próprio dele nessa data THEN the system SHALL responder 409 e não criar pedido **CHEC-76**
- IF o carrinho está vazio ao abrir a etapa de dados THEN the system SHALL mostrar o estado de carrinho vazio de `vitrine-e-carrinho` **CHEC-77**
- WHEN a resposta da criação se perde por falha de rede THEN the system SHALL permitir que o cliente tente de novo com a mesma chave e receba o mesmo pedido **CHEC-78** (RN-15)
- WHEN a chave repetida é de um pedido `expired` THEN the system SHALL responder 409 e não reabrir o pedido **CHEC-79** (RN-15, RN-17)
- WHEN um pedido já criado tem o horário bloqueado ou a data fechada pela loja THEN the system SHALL manter o pedido, a reserva e o prazo dele **CHEC-80** (RN-06)
- WHEN o pedido é criado, expira ou é recusado THEN the system SHALL registrar um log estruturado com ID de correlação, ID da loja, resultado e motivo, sem nome, e-mail, telefone, endereço ou mensagem **CHEC-81** (RNF-06)
- WHEN o pedido muda de status THEN the system SHALL registrar no histórico o status anterior, o novo e o horário, com o sistema como autor **CHEC-82** (RN-17)
- IF a tarefa de expiração atinge o limite de tentativas THEN the system SHALL marcá-la como falha definitiva e gerar um alerta **CHEC-83**
- WHEN a tela tem 390 px de largura ou mais THEN the system SHALL mostrar a etapa de dados e os dois estados sem rolagem horizontal **CHEC-84** (RNF-07)

### Implicit-requirement dimensions

| Dimension | Coverage |
| --- | --- |
| Input validation & bounds | CHEC-09, CHEC-10, CHEC-87, CHEC-27, CHEC-74, CHEC-75 |
| Failure / partial-failure states | CHEC-14, CHEC-40, CHEC-42, CHEC-78 |
| Idempotency / retry / duplicate handling | CHEC-29, CHEC-30, CHEC-31, CHEC-32, CHEC-59, CHEC-102, CHEC-103 |
| Auth boundaries & rate limits | CHEC-66, CHEC-113, CHEC-114, CHEC-69, CHEC-70, CHEC-71. Login: N/A because o cliente compra sem conta |
| Concurrency / ordering | CHEC-15, CHEC-16, CHEC-17, CHEC-60, CHEC-44, CHEC-105 |
| Data lifecycle / expiry | CHEC-53, CHEC-55, CHEC-90, CHEC-91. Retenção de dados pessoais: N/A because o prazo está em aberto nos requisitos e a demonstração usa dados fictícios |
| Observability | CHEC-81, CHEC-82, CHEC-83 |
| External-dependency failure | CHEC-40, CHEC-58, CHEC-07 |
| State-transition integrity | CHEC-60, CHEC-45, CHEC-79 |

---

## Requirement Traceability

| Requirement ID | Story | Phase | Status |
| --- | --- | --- | --- |
| CHEC-01 | P1: Informar quem compra e quem recebe | T19 | Verified |
| CHEC-02 | P1: Informar quem compra e quem recebe | T19 | Verified |
| CHEC-03 | P1: Informar quem compra e quem recebe | T19 | Verified |
| CHEC-04 | P1: Informar quem compra e quem recebe | T6 | Verified |
| CHEC-05 | P1: Informar quem compra e quem recebe | T20 | Verified |
| CHEC-06 | P1: Informar quem compra e quem recebe | T20 | Verified |
| CHEC-07 | P1: Informar quem compra e quem recebe | T20 | Verified |
| CHEC-08 | P1: Informar quem compra e quem recebe | T20 | Verified |
| CHEC-09 | P1: Informar quem compra e quem recebe | T19 | Verified |
| CHEC-10 | P1: Informar quem compra e quem recebe | T19 | Verified |
| CHEC-11 | P1: Informar quem compra e quem recebe | T19 | Verified |
| CHEC-12 | P1: Informar quem compra e quem recebe | T19 | Verified |
| CHEC-13 | P1: Criar o pedido e reservar as vagas de uma vez | T6 | Verified |
| CHEC-14 | P1: Criar o pedido e reservar as vagas de uma vez | T6 | Verified |
| CHEC-15 | P1: Criar o pedido e reservar as vagas de uma vez | T9 | Verified |
| CHEC-16 | P1: Criar o pedido e reservar as vagas de uma vez | T9 | Verified |
| CHEC-17 | P1: Criar o pedido e reservar as vagas de uma vez | T6 | Verified |
| CHEC-18 | P1: Criar o pedido e reservar as vagas de uma vez | T1 | Verified |
| CHEC-19 | P1: Criar o pedido e reservar as vagas de uma vez | T2 | Verified |
| CHEC-20 | P1: Criar o pedido e reservar as vagas de uma vez | T2 | Verified |
| CHEC-21 | P1: Criar o pedido e reservar as vagas de uma vez | T4 | Verified |
| CHEC-22 | P1: Criar o pedido e reservar as vagas de uma vez | T6 | Verified |
| CHEC-23 | P1: Criar o pedido e reservar as vagas de uma vez | T4 | Verified |
| CHEC-24 | P1: Criar o pedido e reservar as vagas de uma vez | T3 | Verified |
| CHEC-25 | P1: Criar o pedido e reservar as vagas de uma vez | T6 | Verified |
| CHEC-26 | P1: Criar o pedido e reservar as vagas de uma vez | T6 | Verified |
| CHEC-27 | P1: Criar o pedido e reservar as vagas de uma vez | T5 | Verified |
| CHEC-28 | P1: Criar o pedido e reservar as vagas de uma vez | T6 | Verified |
| CHEC-29 | P1: Um só pedido por compra | T7 | Verified |
| CHEC-30 | P1: Um só pedido por compra | T7 | Verified |
| CHEC-31 | P1: Um só pedido por compra | T7 | Verified |
| CHEC-32 | P1: Um só pedido por compra | T7 | Verified |
| CHEC-33 | P1: Um só pedido por compra | T5 | Verified |
| CHEC-34 | P1: Um só pedido por compra | T21 | Verified |
| CHEC-35 | P1: Um só pedido por compra | T7 | Verified |
| CHEC-36 | P1: Abrir o pagamento dentro do prazo | T13 | Verified |
| CHEC-37 | P1: Abrir o pagamento dentro do prazo | T13 | Verified |
| CHEC-38 | P1: Abrir o pagamento dentro do prazo | T13 | Verified |
| CHEC-39 | P1: Abrir o pagamento dentro do prazo | T13 | Verified |
| CHEC-40 | P1: Abrir o pagamento dentro do prazo | T13 | Verified |
| CHEC-41 | P1: Abrir o pagamento dentro do prazo | T13 | Verified |
| CHEC-42 | P1: Abrir o pagamento dentro do prazo | T14 | Verified |
| CHEC-43 | P1: Abrir o pagamento dentro do prazo | T18 | Verified |
| CHEC-44 | P1: Abrir o pagamento dentro do prazo | T13 | Verified |
| CHEC-45 | P1: Abrir o pagamento dentro do prazo | T13 | Verified |
| CHEC-46 | P1: Abrir o pagamento dentro do prazo | T11 | Verified |
| CHEC-47 | P1: Abrir o pagamento dentro do prazo | T10 | Verified |
| CHEC-48 | P1: Avisar quem perdeu o horário | T23 | Verified |
| CHEC-49 | P1: Avisar quem perdeu o horário | T16 | Verified |
| CHEC-50 | P1: Avisar quem perdeu o horário | T16 | Verified |
| CHEC-51 | P1: Avisar quem perdeu o horário | T23 | Verified |
| CHEC-52 | P1: Avisar quem perdeu o horário | T17 | Verified |
| CHEC-53 | P1: Devolver as vagas quando o prazo termina | T14 | Verified |
| CHEC-54 | P1: Devolver as vagas quando o prazo termina | T14 | Verified |
| CHEC-55 | P1: Devolver as vagas quando o prazo termina | T14 | Verified |
| CHEC-56 | P1: Devolver as vagas quando o prazo termina | T14 | Verified |
| CHEC-57 | P1: Devolver as vagas quando o prazo termina | T14 | Verified |
| CHEC-58 | P1: Devolver as vagas quando o prazo termina | T14 | Verified |
| CHEC-59 | P1: Devolver as vagas quando o prazo termina | T14 | Verified |
| CHEC-60 | P1: Devolver as vagas quando o prazo termina | T14 | Verified |
| CHEC-61 | P1: Devolver as vagas quando o prazo termina | T14 | Verified |
| CHEC-62 | P1: Devolver as vagas quando o prazo termina | T24 | Verified |
| CHEC-63 | P1: Devolver as vagas quando o prazo termina | T24 | Verified |
| CHEC-64 | P1: Devolver as vagas quando o prazo termina | T24 | Verified |
| CHEC-65 | P1: Devolver as vagas quando o prazo termina | T24 | Verified |
| CHEC-66 | P1: Impedir abuso e mistura entre lojas | T8 | Verified |
| CHEC-67 | P1: Impedir abuso e mistura entre lojas | T21 | Verified |
| CHEC-68 | P1: Impedir abuso e mistura entre lojas | T8 | Verified |
| CHEC-69 | P1: Impedir abuso e mistura entre lojas | T7 | Verified |
| CHEC-70 | P1: Impedir abuso e mistura entre lojas | T15 | Verified |
| CHEC-71 | P1: Impedir abuso e mistura entre lojas | T7 | Verified |
| CHEC-72 | P1: Impedir abuso e mistura entre lojas | T7 | Verified |
| CHEC-73 | Edge Cases | T6 | Verified |
| CHEC-74 | Edge Cases | T5 | Verified |
| CHEC-75 | Edge Cases | T5 | Verified |
| CHEC-76 | Edge Cases | T2 | Verified |
| CHEC-77 | Edge Cases | T19 | Verified |
| CHEC-78 | Edge Cases | T13 | Verified |
| CHEC-79 | Edge Cases | T7 | Verified |
| CHEC-80 | Edge Cases | T14 | Verified |
| CHEC-81 | Edge Cases | T7 | Verified |
| CHEC-82 | Edge Cases | T6 | Verified |
| CHEC-83 | Edge Cases | T14 | Verified |
| CHEC-84 | Edge Cases | T26 | Verified |
| CHEC-85 | P1: Informar quem compra e quem recebe | T19 | Verified |
| CHEC-86 | P1: Informar quem compra e quem recebe | T20 | Verified |
| CHEC-87 | P1: Informar quem compra e quem recebe | T5 | Verified |
| CHEC-88 | P1: Informar quem compra e quem recebe | T20 | Verified |
| CHEC-89 | P1: Informar quem compra e quem recebe | T17 | Verified |
| CHEC-90 | P1: Informar quem compra e quem recebe | T17 | Verified |
| CHEC-91 | P1: Informar quem compra e quem recebe | T17 | Verified |
| CHEC-92 | P1: Criar o pedido e reservar as vagas de uma vez | T2 | Verified |
| CHEC-93 | P1: Criar o pedido e reservar as vagas de uma vez | T2 | Verified |
| CHEC-94 | P1: Mostrar o que mudou antes de cobrar | T6 | Verified |
| CHEC-95 | P1: Mostrar o que mudou antes de cobrar | T22 | Verified |
| CHEC-96 | P1: Mostrar o que mudou antes de cobrar | T22 | Verified |
| CHEC-97 | P1: Mostrar o que mudou antes de cobrar | T22 | Verified |
| CHEC-98 | P1: Mostrar o que mudou antes de cobrar | T4 | Verified |
| CHEC-99 | P1: Mostrar o que mudou antes de cobrar | T6 | Verified |
| CHEC-100 | P1: Mostrar o que mudou antes de cobrar | T7 | Verified |
| CHEC-101 | P1: Mostrar o que mudou antes de cobrar | T6 | Verified |
| CHEC-102 | P1: Comprar de novo com um pedido em aberto | T18 | Verified |
| CHEC-103 | P1: Comprar de novo com um pedido em aberto | T18 | Verified |
| CHEC-104 | P1: Comprar de novo com um pedido em aberto | T14 | Verified |
| CHEC-105 | P1: Comprar de novo com um pedido em aberto | T14 | Verified |
| CHEC-106 | P1: Comprar de novo com um pedido em aberto | T12 | Verified |
| CHEC-107 | P1: Comprar de novo com um pedido em aberto | T14 | Verified |
| CHEC-108 | P1: Comprar de novo com um pedido em aberto | T14 | Verified |
| CHEC-109 | P1: Abrir o pagamento dentro do prazo | T23 | Verified |
| CHEC-110 | P1: Avisar quem perdeu o horário | T23 | Verified |
| CHEC-111 | P1: Avisar quem perdeu o horário | T23 | Verified |
| CHEC-112 | P1: Devolver as vagas quando o prazo termina | T24 | Verified |
| CHEC-113 | P1: Impedir abuso e mistura entre lojas | T8 | Verified |
| CHEC-114 | P1: Impedir abuso e mistura entre lojas | T8 | Verified |
| CHEC-115 | P1: Impedir abuso e mistura entre lojas | T7 | Verified |
| CHEC-116 | P1: Criar o pedido e reservar as vagas de uma vez | T6 | Verified |
| CHEC-117 | P1: Criar o pedido e reservar as vagas de uma vez | T5 | Verified |
| CHEC-118 | P1: Abrir o pagamento dentro do prazo | T24 | Verified |
| CHEC-119 | P1: Abrir o pagamento dentro do prazo | T28 | Verified |
| CHEC-120 | P1: Devolver as vagas quando o prazo termina | T28 | Verified |
| CHEC-121 | P1: Abrir o pagamento dentro do prazo | T29 | Verified |

**Coverage:** 121 total, 121 mapped to tasks, 0 unmapped.

---

## Differences from the source

| Source shows | Product shows | Confirmed |
| --- | --- | --- |
| Rua, bairro e cidade sempre prontos (`vitrine-05-dados`) | Campos para digitar o endereço quando a consulta do CEP falha ou não traz rua, bairro ou cidade | y - AD-008 |
| Etapa de dados só para entrega | Na retirada, só o nome de quem retira e o celular, opcional, sem endereço, sem a frase sobre o endereço e sem a linha "Entrega" | y - AD-024 (item 50) |
| "Pagar com Pix" sempre segue para o pagamento | Se preço, taxa ou item mudou, a etapa mostra a mudança e o total novo e espera outro toque | y - AD-016 |
| "Este horário acabou de ser preenchido" em qualquer caso (`estado-vitrine-horario-esgotado`) | "Este horário não está mais disponível" quando o horário caiu por bloqueio, data fechada ou antecedência | y - AD-024 (item 19) |
| "Seu carrinho e os dados de entrega continuam salvos." sempre (`estado-vitrine-reserva-expirada`) | A frase some quando a tela é aberta em outra aba, onde os dados não estão | y - AD-024 (item 52) |
| "O CPF e o Pix ficam na página do Asaas. Depois você volta para cá." (`vitrine-05-dados`) | Com o pagamento simulado, "Pagamento simulado. Nada será cobrado." | y - AD-055 |
| Aviso "Já pagou?" (`estado-vitrine-reserva-expirada`) | Com o pagamento simulado, o aviso não aparece | y - AD-055 |
| "Enviamos aqui o link para acompanhar o pedido." abaixo do e-mail (`vitrine-05-dados`) | Com o pagamento simulado, a frase não aparece | y - AD-056 |

## Sources

- `docs/product/REQUIREMENTS.md` - RF-14, RF-17, RN-01 a RN-07, RN-10 a RN-12, RN-15 a RN-17, RN-20, RN-25 a RN-28, RNF-04 a RNF-07 e limites
- `docs/product/USER_STORIES.md` - US-08
- `docs/architecture/SYSTEM_DESIGN.md`, seções 4.1, 4.3, 4.5 e 7 - ordem dos passos, prazos e falhas
- `docs/architecture/DATABASE_DESIGN.md`, seções 4, 5 e 7 - reserva, devolução e travas
- ADR 0004 e ADR 0007 - reserva atômica e tarefas agendadas
- `.specs/STATE.md` - AD-004, AD-007 a AD-011, AD-015, AD-016, AD-017, AD-021, AD-024
- ![vitrine-05-dados](captures/vitrine-05-dados.png) - binding - etapa de dados do comprador e do destinatário, em 390 px de largura
- ![estado-vitrine-horario-esgotado](captures/estado-vitrine-horario-esgotado.png) - binding - horário preenchido durante a compra, com outro já marcado
- ![estado-vitrine-reserva-expirada](captures/estado-vitrine-reserva-expirada.png) - binding - fim da reserva de 20 minutos sem pagamento

---

## Success Criteria

- [ ] O teste de 50 compras simultâneas para 10 vagas, feito pela API, aceita exatamente 10 em três rodadas seguidas.
- [ ] Depois de cada teste de concorrência, os arranjos reservados de cada horário são iguais à soma dos pedidos que ocupam vaga.
- [ ] Os quatro critérios da US-08 têm teste automatizado passando.
- [ ] Nenhum pedido é criado com um total diferente do último que o cliente viu.
- [ ] As regras de reserva passam por teste de mutação (AD-011).
- [ ] Todo recurso da compra tem teste de acesso cruzado que recebe 404.
- [ ] O axe não aponta falha de nível AA nas três telas (RNF-07).
