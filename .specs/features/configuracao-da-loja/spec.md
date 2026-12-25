# Configuração da loja Specification

**Approved**: 2026-12-24 - user: "aprovo as três specs, com as 13 escolhas"

## Problem Statement

Uma loja recém-criada tem só nome e endereço online. Antes de vender, a dona ou o dono precisa informar telefone e endereço de retirada, ajustar o fuso e até quando aceita pedidos, e decidir a hora de abrir a vitrine. Publicar sem telefone ou sem forma de receber o pedido deixaria o cliente sem contato ou sem como comprar.

## Goals

- [ ] A pessoa `owner` deixa a loja pronta e a publica sem ajuda de quem opera a plataforma.
- [ ] Nenhuma loja é publicada, nem continua publicada, sem cumprir a RN-23.
- [ ] Salvar Configurações nunca altera o que é editado em Agenda ou em Áreas de entrega.

## Out of Scope

| Feature | Reason |
| --- | --- |
| Editar a antecedência mínima | Fica em `agenda-e-capacidade` (AD-005) |
| Ligar ou desligar a retirada e cadastrar áreas | Fica em `areas-de-entrega` (AD-009); aqui só se lê o resultado |
| Logo própria e cor própria | Fora da v1.0 (AD-002) |
| O que a vitrine mostra e o botão "Falar com a loja" | São de `vitrine-e-carrinho` e das specs que exibem o botão |
| Calcular horários com o fuso e o limite de dias | É de `escolha-de-horario` |
| Conferir se o telefone tem WhatsApp | Exigiria uma API externa; a AD-003 escolheu um link comum |
| Exigir produto ou agenda para publicar | A RN-23 lista só telefone e forma de receber |
| Redirecionar o endereço online antigo | O link antigo deixa de funcionar (AD-024) |
| Manter pedidos, pagamento e acompanhamento abertos em uma loja despublicada | São de `pagamento-asaas`, `acompanhamento` e `pedidos-do-dia` (RN-27); aqui só se garante que despublicar não os altera |
| Excluir a loja | Nenhum requisito pede |

---

## Assumptions & Open Questions

Linha com `y`: resposta do usuário, com a AD. Linha com `n`: padrão menor escolhido aqui, para o usuário corrigir ao revisar.

| Assumption / decision | Chosen default | Rationale | Confirmed? |
| --- | --- | --- | --- |
| Loja publicada que deixaria de cumprir a RN-23 | A mudança é recusada, com explicação | A vitrine nunca fica sem contato ou sem forma de receber, nem sai do ar sem a loja perceber | y - AD-013 |
| Retirada ligada sem endereço | Não deixa publicar, e uma loja publicada não pode apagar o endereço | O cliente sempre sabe onde retirar | y - AD-014 |
| Efeito de despublicar | Param só a vitrine e os pedidos novos | Quem já comprou não perde o pedido nem o link | y - AD-015 |
| Trocar o endereço da loja online | Permitido, com confirmação: o link antigo deixa de funcionar e pode ser usado por outra loja | Redirecionar exigiria guardar endereços antigos | y - AD-024 (item 23) |
| Cartão "Como o cliente vê", frase sobre a marca e palavra "aparência" | Saem da tela | Sem logo e cor próprias, perderam a função | y - AD-024 (item 3) |
| Limites de entrada | Nome até 80. Endereço online de 3 a 50, com letras minúsculas de a a z, números e hífen. Telefone com DDD, 10 ou 11 números. Endereço de retirada até 200. Dias futuros de 1 a 365. Fusos do Brasil | Todo campo tem um limite testável | y - AD-024 (item 31) |
| Lista de fusos do Brasil | Os fusos que a base IANA atribui ao país BR | É a lista padrão e já inclui `America/Sao_Paulo` | y - aprovado com a spec |
| Frases que nenhuma captura mostra | As frases entre aspas fora das capturas e das ADs são propostas, no tom do design system | Os documentos definem o tom, não o texto | y - aprovado com a spec |
| Publicar com mudanças ainda não salvas na tela | Vale o que está salvo no servidor | Publicar e salvar são ações separadas | y - aprovado com a spec |
| Confirmação ao despublicar | Não pede confirmação | `Janela.md` reserva a janela para o que não dá para desfazer, e publicar de novo desfaz | y - aprovado com a spec |
| Partes que chegam depois da etapa 2: a página da vitrine, o interruptor de retirada e as áreas de entrega | A publicação é conferida pela consulta pública da api. Os casos com retirada desligada ou área ativa são conferidos pela tela quando `areas-de-entrega` for entregue | A loja nova já nasce com a retirada ligada, então a etapa 2 consegue publicar | y - aprovado com a spec |

**Open questions:** none - all resolved or logged above

### Implicit dimensions

| Dimension | Where it lands |
| --- | --- |
| Input validation & bounds | CONF-05, CONF-07, CONF-08, CONF-21, CONF-39 a CONF-41 |
| Failure / partial-failure states | CONF-05, CONF-12, CONF-14 |
| Idempotency / retry / duplicate handling | CONF-04, CONF-32 |
| Auth boundaries & rate limits | CONF-15 a CONF-17, CONF-33. Limite de tentativas N/A because o RNF-05 cobre só login, recuperação de senha e checkout |
| Concurrency / ordering | CONF-10, CONF-35, CONF-51 |
| Data lifecycle / expiry | CONF-45 para o endereço antigo; no resto, N/A because a configuração vive enquanto a loja existir |
| Observability | CONF-36, CONF-37 |
| External-dependency failure | N/A because nenhum serviço externo é chamado |
| State-transition integrity | CONF-25 a CONF-32, CONF-46 a CONF-54 |

---

## User Stories

### P1: Editar os dados da loja ⭐ MVP

**User Story**: As a `owner`, I want editar nome, endereço online, telefone e endereço de retirada so that o cliente encontre a loja e consiga falar com ela.

**Why P1**: O telefone é exigido para publicar (RN-23, AD-003). Atende RF-05.

**Acceptance Criteria**:
1. WHEN um `owner` abre "Configurações" THEN o sistema SHALL mostrar a tela de `captures/painel-07b-configuracoes.png`, com as mudanças de "Differences from the source" e o subtítulo "Dados da loja online" (CONF-01)
2. WHEN a tela termina de carregar THEN o sistema SHALL preencher os campos com os valores salvos e deixar "Telefone" e "Endereço para retirada" vazios se a loja não os informou (CONF-02)
3. WHEN o `owner` usa "Salvar alterações" com dados válidos THEN o sistema SHALL gravar os campos e confirmar na tela que foram salvos (CONF-03)
4. WHILE as alterações estão sendo enviadas o sistema SHALL mostrar "Salvando" no botão e ignorar novos cliques nele (CONF-04)
5. IF um campo é inválido THEN o sistema SHALL responder 422, mostrar o erro abaixo dele e não gravar nenhum campo do envio (CONF-05)
6. IF o endereço da loja online já é de outra loja THEN o sistema SHALL responder 409, mostrar no campo que ele está em uso, sem dizer por quem, e não gravar nada (CONF-06)
7. IF o nome da loja ou o endereço da loja online está vazio THEN o sistema SHALL recusar o envio com erro no campo (CONF-07)
8. WHEN o `owner` salva um telefone com ou sem parênteses, espaço e hífen THEN o sistema SHALL gravar o mesmo valor normalizado e mostrá-lo no formato da captura, como "(41) 90000-0210" (CONF-08)
9. The system SHALL avisar na tela que o telefone e o endereço de retirada ficam públicos na vitrine (CONF-09)
10. WHEN o `owner` salva Configurações THEN o sistema SHALL deixar iguais a antecedência mínima e o interruptor de retirada, mesmo que tenham mudado depois de a tela abrir (CONF-10)
11. WHEN o nome da loja é salvo THEN o menu do painel SHALL mostrar o nome novo sem exigir novo login (CONF-11)
12. IF a api não responde ao salvar THEN o sistema SHALL manter o que foi digitado e mostrar um erro que convida a tentar de novo (CONF-12)
13. WHILE os dados carregam o sistema SHALL mostrar blocos no formato do conteúdo (CONF-13)
14. IF os dados não carregam THEN o sistema SHALL mostrar um erro com a opção de tentar de novo, sem campos vazios que possam ser salvos (CONF-14)
15. IF um `staff` abre `/painel/configuracoes` THEN o sistema SHALL mostrar o estado sem permissão da spec `cadastro-e-login` (CONF-15)
16. IF um `staff` chama a api para ler ou gravar as configurações THEN o sistema SHALL responder 403 sem alterar nada (CONF-16)
17. IF a requisição pede ou altera pelo endereço a configuração de outra loja THEN o sistema SHALL responder 404 e deixar aquela loja igual (CONF-17)
18. IF o nome da loja passa de 80 caracteres, ou o endereço da loja online tem menos de 3 ou mais de 50, ou algo além de letras minúsculas de a a z, números e hífen, THEN o sistema SHALL responder 422 com o erro no campo (CONF-39)
19. IF o telefone informado não tem 10 ou 11 números, contando o DDD, THEN o sistema SHALL responder 422 com o erro no campo (CONF-40)
20. IF o endereço para retirada passa de 200 caracteres THEN o sistema SHALL responder 422 com o erro no campo (CONF-41)
21. WHEN o `owner` usa "Salvar alterações" com outro endereço da loja online THEN o sistema SHALL abrir, antes de gravar, uma janela que avisa que o link antigo deixa de funcionar e pode ser usado por outra loja (CONF-42)
22. WHEN o `owner` confirma a troca THEN a consulta pública SHALL encontrar a loja publicada pelo endereço novo e responder 404 pelo antigo já na requisição seguinte (CONF-43)
23. WHEN o `owner` desiste da troca ou aperta Esc THEN o sistema SHALL fechar a janela sem gravar nada e manter o que foi digitado (CONF-44)
24. WHEN outra loja pede um endereço que foi abandonado THEN o sistema SHALL aceitá-lo (CONF-45)

**Independent Test**: Como `owner`, preencher telefone e endereço, salvar, recarregar e ver os mesmos valores. Como `staff`, receber 403.

---

### P1: Definir fuso e limite de dias futuros ⭐ MVP

**User Story**: As a `owner`, I want definir o fuso e até quantos dias à frente aceito pedidos so that o cliente só veja datas que eu consigo planejar.

**Why P1**: A RN-05 e os cálculos de horário usam estes valores. Atende RF-05. Não há captura destes campos (AD-010).

**Acceptance Criteria**:
1. WHEN um `owner` abre "Configurações" de uma loja nova THEN o sistema SHALL mostrar o fuso `America/Sao_Paulo` e o limite de 30 dias (CONF-18)
2. WHEN o `owner` escolhe outro fuso da lista de fusos do Brasil e salva THEN o sistema SHALL gravá-lo e usá-lo na próxima consulta de datas (CONF-19)
3. WHEN o `owner` salva um limite de dias entre 1 e 365 THEN o sistema SHALL usá-lo na próxima consulta de datas (CONF-20)
4. IF o fuso não está na lista de fusos do Brasil ou o limite não é um inteiro de 1 a 365 THEN o sistema SHALL responder 422 com o erro no campo e manter o valor anterior (CONF-21)
5. WHEN o limite de dias diminui THEN o sistema SHALL manter iguais os pedidos já feitos para datas além do novo limite (CONF-22)
6. WHEN o fuso muda THEN o sistema SHALL manter a data e a hora local dos horários e pedidos existentes (CONF-23)

**Independent Test**: Salvar limite de 10 dias em uma loja com pedido para daqui a 20 dias; o pedido continua igual, e o valor lido por `escolha-de-horario` passa a ser 10.

---

### P1: Publicar e despublicar a loja ⭐ MVP

**User Story**: As a `owner`, I want decidir quando a vitrine fica no ar so that o cliente só a veja quando ela puder atender.

**Why P1**: Sem publicar, ninguém compra. Atende RF-05, RN-23, RN-27, US-06, AD-003, AD-009, AD-014 e AD-015. Não há captura desta parte (AD-010).

**Acceptance Criteria**:
1. The system SHALL mostrar em "Configurações", com ícone e texto, se a loja está publicada ou não (CONF-24)
2. WHEN o `owner` publica uma loja com telefone, retirada ligada e endereço de retirada THEN o sistema SHALL marcá-la como publicada (CONF-25)
3. WHEN o `owner` publica uma loja com telefone, retirada desligada e ao menos uma área de entrega ativa THEN o sistema SHALL marcá-la como publicada (CONF-26)
4. IF a loja não tem telefone THEN o sistema SHALL recusar a publicação com 409, manter a loja não publicada e apontar o campo "Telefone" (CONF-27)
5. IF a retirada está desligada e não há área de entrega ativa THEN o sistema SHALL recusar a publicação com 409, manter a loja não publicada e levar a "Áreas de entrega" (CONF-28)
6. IF falta mais de uma exigência da RN-23 THEN o sistema SHALL informar todas as pendências na mesma resposta (CONF-29)
7. WHEN a loja é publicada THEN a consulta pública pelo endereço dela SHALL encontrá-la já na requisição seguinte (CONF-30)
8. WHEN o `owner` despublica a loja THEN a consulta pública pelo endereço dela SHALL responder 404 já na requisição seguinte (CONF-31)
9. WHEN chega um pedido para publicar uma loja já publicada, ou despublicar uma já despublicada, THEN o sistema SHALL responder com sucesso e manter o estado (CONF-32)
10. IF um `staff` tenta publicar ou despublicar THEN o sistema SHALL responder 403 e manter o estado (CONF-33)
11. IF a retirada está ligada e o endereço de retirada está vazio THEN o sistema SHALL recusar a publicação com 409, mesmo com uma área de entrega ativa, e apontar o campo "Endereço para retirada" (CONF-52)
12. WHEN a loja é despublicada THEN o sistema SHALL deixar iguais os pedidos, as vagas ocupadas, os pagamentos e os links de pedido que já existem (CONF-53)
13. WHILE a loja está despublicada o sistema SHALL manter o painel e as operações dos pedidos existentes disponíveis para a equipe (CONF-54)

**Independent Test**: Em uma loja nova, publicar e ver as pendências do telefone e do endereço de retirada; informar os dois, publicar e encontrar a loja na consulta pública da api; despublicar e receber 404.

---

### P1: Manter a loja publicada dentro da regra ⭐ MVP

**User Story**: As a `owner`, I want ser avisada ou avisado quando uma mudança deixaria a vitrine sem contato ou sem retirada so that o cliente nunca encontre uma loja incompleta.

**Why P1**: A RN-23 vale também depois de publicar. Atende RF-05, AD-013 e AD-014. As mudanças na retirada e nas áreas usam a mesma regra em `areas-de-entrega`.

**Acceptance Criteria**:
1. IF a loja está publicada e o `owner` salva com o telefone vazio THEN o sistema SHALL responder 409, não gravar nada e explicar que é preciso informar um telefone ou despublicar antes (CONF-46)
2. IF a loja está publicada com a retirada ligada e o `owner` salva com o endereço de retirada vazio THEN o sistema SHALL responder 409, não gravar nada e explicar que é preciso informar um endereço, desligar a retirada ou despublicar antes (CONF-47)
3. WHILE a loja está publicada com a retirada desligada e uma área ativa, WHEN o `owner` apaga o endereço de retirada o sistema SHALL gravar a mudança e manter a loja publicada (CONF-48)
4. WHILE a loja não está publicada, WHEN o `owner` apaga o telefone ou o endereço de retirada o sistema SHALL gravar a mudança (CONF-49)
5. WHEN o `owner` de uma loja publicada troca o telefone ou o endereço de retirada por outro válido THEN o sistema SHALL gravar a mudança e manter a loja publicada (CONF-50)
6. WHEN duas mudanças simultâneas, juntas, quebrariam a RN-23, como publicar e apagar o telefone, THEN o sistema SHALL recusar ao menos uma e nunca deixar uma loja publicada fora da regra (CONF-51)

**Independent Test**: Em uma loja publicada, apagar o telefone e depois o endereço, ver as duas recusas e conferir que os valores continuam; despublicar e repetir com sucesso.

---

## Edge Cases

- WHEN a loja publicada não tem nenhum produto THEN o sistema SHALL mantê-la publicada, porque a RN-23 não exige produto (CONF-34)
- WHEN dois cadastros ou edições disputam o mesmo endereço online ao mesmo tempo THEN o sistema SHALL dar o endereço a exatamente uma loja e responder 409 à outra (CONF-35)
- WHEN a loja é publicada ou despublicada THEN o sistema SHALL registrar em log a loja, o autor, por ID, e o ID de correlação (CONF-36)
- The system SHALL manter telefone e endereço de retirada fora dos logs (CONF-37)
- The system SHALL manter a tela utilizável de 320 px a 960 px de largura, sem rolagem horizontal da página, só com o teclado e sem violação WCAG 2.2 AA no axe (CONF-38)

---

## Contract for Other Specs

| O que as outras specs podem contar | Regra |
| --- | --- |
| A loja cumpre a RN-23? | Uma única regra, desta spec, responde sim ou a lista do que falta. `areas-de-entrega` a usa ao ligar ou desligar a retirada e ao desativar uma área; em loja publicada, a mudança que a quebraria é recusada com 409 |
| Telefone | Guardado normalizado, pronto para o link do WhatsApp. Uma loja publicada sempre tem telefone |
| Endereço de retirada | Fornecido por esta spec. Em loja publicada com a retirada ligada, sempre existe. A situação da retirada vem de `areas-de-entrega` |
| Loja despublicada | A consulta pública para compra nova responde 404. Pagamento em andamento, acompanhamento e links de pedido continuam (RN-27) |
| Endereço online trocado | O antigo responde 404. Pagamento em andamento e links de pedido devem ser localizados pelo token, não pelo endereço da loja |
| Fuso e limite de dias | Lidos do banco a cada consulta; a mudança vale na consulta seguinte |
| Antecedência mínima e retirada | Gravadas por `agenda-e-capacidade` e `areas-de-entrega`; esta spec nunca as altera |

---

## Requirement Traceability

| Requirement ID | Story | Phase | Status |
| --- | --- | --- | --- |
| CONF-01 | P1: Editar os dados da loja | T11 | Implementing |
| CONF-02 | P1: Editar os dados da loja | T2, T11 | Implementing |
| CONF-03 | P1: Editar os dados da loja | T6, T12, T15 | Implementing |
| CONF-04 | P1: Editar os dados da loja | T12 | Implementing |
| CONF-05 | P1: Editar os dados da loja | T3, T6, T12 | Implementing |
| CONF-06 | P1: Editar os dados da loja | T6, T12 | Implementing |
| CONF-07 | P1: Editar os dados da loja | T5 | Implementing |
| CONF-08 | P1: Editar os dados da loja | T5, T6, T9, T12 | Implementing |
| CONF-09 | P1: Editar os dados da loja | T11 | Implementing |
| CONF-10 | P1: Editar os dados da loja | T6 | Implementing |
| CONF-11 | P1: Editar os dados da loja | T12, T15 | Implementing |
| CONF-12 | P1: Editar os dados da loja | T12 | Implementing |
| CONF-13 | P1: Editar os dados da loja | T11 | Implementing |
| CONF-14 | P1: Editar os dados da loja | T11 | Implementing |
| CONF-15 | P1: Editar os dados da loja | T11 | Implementing |
| CONF-16 | P1: Editar os dados da loja | T2, T6 | Implementing |
| CONF-17 | P1: Editar os dados da loja | T2, T6 | Implementing |
| CONF-18 | P1: Definir fuso e limite de dias futuros | T2, T10, T11 | Implementing |
| CONF-19 | P1: Definir fuso e limite de dias futuros | T5, T6, T10, T15 | Implementing |
| CONF-20 | P1: Definir fuso e limite de dias futuros | T1, T6 | Implementing |
| CONF-21 | P1: Definir fuso e limite de dias futuros | T3, T5, T6 | Implementing |
| CONF-22 | P1: Definir fuso e limite de dias futuros | T6 | Implementing |
| CONF-23 | P1: Definir fuso e limite de dias futuros | T6 | Implementing |
| CONF-24 | P1: Publicar e despublicar a loja | T14 | Implementing |
| CONF-25 | P1: Publicar e despublicar a loja | T7, T14, T15 | Implementing |
| CONF-26 | P1: Publicar e despublicar a loja | T4 | Implementing |
| CONF-27 | P1: Publicar e despublicar a loja | T4, T7, T14 | Implementing |
| CONF-28 | P1: Publicar e despublicar a loja | T4, T7, T14 | Implementing |
| CONF-29 | P1: Publicar e despublicar a loja | T4, T7, T14 | Implementing |
| CONF-30 | P1: Publicar e despublicar a loja | T8 | Implementing |
| CONF-31 | P1: Publicar e despublicar a loja | T8, T15 | Implementing |
| CONF-32 | P1: Publicar e despublicar a loja | T7 | Implementing |
| CONF-33 | P1: Publicar e despublicar a loja | T7 | Implementing |
| CONF-34 | Edge Cases | T4, T7 | Implementing |
| CONF-35 | Edge Cases | T6 | Implementing |
| CONF-36 | Edge Cases | T7 | Implementing |
| CONF-37 | Edge Cases | T1, T6 | Implementing |
| CONF-38 | Edge Cases | T16 | Implementing |
| CONF-39 | P1: Editar os dados da loja | T5, T6 | Implementing |
| CONF-40 | P1: Editar os dados da loja | T1, T3, T5, T6 | Implementing |
| CONF-41 | P1: Editar os dados da loja | T1, T5, T6 | Implementing |
| CONF-42 | P1: Editar os dados da loja | T13 | Implementing |
| CONF-43 | P1: Editar os dados da loja | T8, T15 | Implementing |
| CONF-44 | P1: Editar os dados da loja | T13 | Implementing |
| CONF-45 | P1: Editar os dados da loja | T6 | Implementing |
| CONF-46 | P1: Manter a loja publicada dentro da regra | T6, T12 | Implementing |
| CONF-47 | P1: Manter a loja publicada dentro da regra | T6, T12 | Implementing |
| CONF-48 | P1: Manter a loja publicada dentro da regra | T4 | Implementing |
| CONF-49 | P1: Manter a loja publicada dentro da regra | T6 | Implementing |
| CONF-50 | P1: Manter a loja publicada dentro da regra | T6 | Implementing |
| CONF-51 | P1: Manter a loja publicada dentro da regra | T1, T7 | Implementing |
| CONF-52 | P1: Publicar e despublicar a loja | T4, T7, T14 | Implementing |
| CONF-53 | P1: Publicar e despublicar a loja | T7 | Implementing |
| CONF-54 | P1: Publicar e despublicar a loja | T7 | Implementing |

**Coverage:** 54 total, 0 mapped to tasks, 54 unmapped (as tarefas ainda não existem)

---

## Differences from the source

| Source shows | Product shows | Confirmed |
| --- | --- | --- |
| Cartão "Aparência da vitrine", com logo da loja, cor de destaque e aviso de contraste | Nada: o cartão sai da tela | y - AD-002 |
| Cartão "Como o cliente vê", com a prévia de um produto | Nada: o cartão sai da tela | y - AD-024 (item 3) |
| "O painel continua sempre com a marca Florize." | Nada: a frase sai da tela | y - AD-024 (item 3) |
| Subtítulo "Dados e aparência da loja online" | "Dados da loja online" | y - AD-024 (item 3) |
| Menu com o papel "dona" | "dona ou dono" | y - AD-024 (item 1) |
| Menu sem controle para sair | Botão "Sair" junto do nome da loja e da pessoa | y - AD-024 (item 2) |
| Só os quatro campos do cartão "Loja" | Também fuso horário, limite de dias futuros e publicação da loja | y - AD-010 |

## Sources

- `docs/product/REQUIREMENTS.md` - RF-05, RN-05, RN-23, RN-27, valores iniciais e permissões
- `docs/product/USER_STORIES.md` - US-06, loja não publicada; RF-05 sem história própria
- `docs/architecture/DATABASE_DESIGN.md`, seções 1, 3 e 9 - campos de `tenants`, horário local e aviso de dados públicos
- `docs/design/COMECE-AQUI.md` - telas sem desenho
- `.specs/STATE.md` - AD-002, AD-003, AD-005, AD-009, AD-010, AD-013, AD-014, AD-015, AD-024
- ![Configurações](captures/painel-07b-configuracoes.png) - binding - dados da loja no painel

---

## Success Criteria

- [ ] Uma loja nova vai de "não publicada" a "publicada" só com as telas do painel.
- [ ] Zero lojas ficam publicadas fora da RN-23, em todas as combinações de telefone, retirada, endereço e área.
- [ ] Salvar Configurações com a Agenda aberta em outra aba não desfaz a mudança de antecedência.
