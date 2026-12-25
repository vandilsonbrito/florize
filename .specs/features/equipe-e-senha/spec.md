# Equipe e senha Specification

**Approved**: 2026-12-24 - user: "aprovo as três specs, com as 13 escolhas"

## Problem Statement

A dona ou o dono precisa dividir a operação sem entregar a própria senha, e tirar o acesso de quem saiu na mesma hora. Quem esquece a senha precisa voltar sozinho. Os dois casos dependem de e-mail, e um e-mail não pode se perder se um processo cair: por isso a outbox (tabela que funciona como fila de tarefas) e o worker (processo que as executa) nascem aqui (AD-011).

## Goals

- [ ] O convite e o link de senha chegam por e-mail no ambiente local, mesmo que o worker caia no meio do envio.
- [ ] Uma pessoa removida tem a ação seguinte recusada.
- [ ] Quem convida nunca descobre, pelo Florize, que a pessoa participa de outra loja.

## Out of Scope

| Feature | Reason |
| --- | --- |
| Convidar outro `owner` ou mudar o papel de alguém | Convites são só para `staff` (US-02, DATABASE_DESIGN seção 3) |
| Funcionário sair da loja por conta própria e transferir a loja | Nenhum requisito pede |
| Participar de duas lojas com a mesma conta | Fora da v1.0 (AD-006, RN-22) |
| Trocar a senha dentro do painel | Nenhum requisito pede; o caminho é recuperar a senha |
| E-mails do pedido (RF-22) | São de `acompanhamento` e `pedidos-do-dia`, que usam a outbox e o envio criados aqui |
| Tarefa `order.expire` | É de `checkout-e-reserva`; aqui só existe o agendamento |
| Envio real pela AWS e alarmes | São de `publicacao-aws`; aqui o destino é o Mailpit e o alerta é um log de erro |
| Confirmar o e-mail da conta | Fora da v1.0 (AD-019) |
| Apagar do banco convites, tokens e mensagens antigas | O prazo é definido antes de qualquer uso real (AD-024) |
| RabbitMQ | v1.1 (ADR 0009) |

---

## Assumptions & Open Questions

Linha com `y`: resposta do usuário, com a AD. Linha com `n`: padrão menor escolhido aqui, para o usuário corrigir ao revisar.

| Assumption / decision | Chosen default | Rationale | Confirmed? |
| --- | --- | --- | --- |
| Convite aberto enviado por engano | A dona ou o dono pode cancelá-lo; o link para de funcionar | Um e-mail digitado errado daria 7 dias para um estranho entrar | y - AD-018 |
| Reenviar convite | Cria um link novo, com mais 7 dias, e o anterior para de funcionar | Só um link válido por convite | y - AD-024 (item 26) |
| Convite vencido | Sai da lista | A loja convida de novo se quiser | y - AD-024 (item 27) |
| Convidar quem já está na equipe ou já tem convite aberto na loja | Recusado, com erro no campo | Só revela o que a loja já vê na própria lista | y - AD-024 (item 28) |
| Limite da recuperação de senha | 5 pedidos por hora, por e-mail e IP | Evita encher a caixa de alguém | y - AD-024 (item 29) |
| Entrar depois de criar a senha nova pelo link | Os erros de senha daquele e-mail são zerados, em qualquer IP: a entrada é liberada na hora | Só quem tem acesso ao e-mail abre o link, e a pessoa não acha que a senha nova falhou | y - AD-041 |
| Quem tem conta e esqueceu a senha ao aceitar um convite | A página do convite tem o link "Esqueci a senha" | Sem ele, a pessoa teria de achar sozinha a página de recuperação | y - resposta em 25/12/2026: "incluir o link" |
| Palavras para o papel | "Dona ou dono" e "Funcionária ou funcionário" | O sistema não guarda gênero | y - AD-024 (item 1) |
| Limites de nome, e-mail e senha | Nome até 80, e-mail até 254, senha de 10 a 128 | É a mesma conta de `cadastro-e-login` | y - AD-024 (item 31) |
| Prazo para apagar do banco sessões, tokens, convites e mensagens concluídas | Nada é apagado por tempo nesta versão; o prazo é definido antes de qualquer uso real | A demonstração usa dados fictícios | y - AD-024 (item 32) |
| E-mail não confirmado no cadastro | Risco aceito: quem teve o e-mail usado por outra pessoa em um cadastro não consegue aceitar convites | Segue a AD-019 e a RN-22 | y - AD-019 |
| Confirmação ao cancelar um convite | Pede confirmação, como em "Remover" | O link cancelado não volta a funcionar | y - aprovado com a spec |
| Número de tentativas da outbox e tempos de espera | Valores configuráveis, fixados no Design | É escolha técnica; os critérios testam o comportamento com qualquer valor | y - aprovado com a spec |
| Frases que nenhuma captura mostra, inclusive as dos e-mails | As frases entre aspas fora das capturas e das ADs são propostas, no tom do design system | Os documentos definem o tom, não o texto | y - aprovado com a spec |

**Open questions:** none - all resolved or logged above

### Implicit dimensions

| Dimension | Where it lands |
| --- | --- |
| Input validation & bounds | TEAM-22, TEAM-33, TEAM-62, TEAM-66 |
| Failure / partial-failure states | TEAM-02, TEAM-07, TEAM-08, TEAM-11 |
| Idempotency / retry / duplicate handling | TEAM-05, TEAM-06, TEAM-26, TEAM-53, TEAM-78, TEAM-85 |
| Auth boundaries & rate limits | TEAM-27, TEAM-28, TEAM-39, TEAM-51, TEAM-52, TEAM-63, TEAM-89, TEAM-90 |
| Concurrency / ordering | TEAM-04, TEAM-34, TEAM-44, TEAM-65, TEAM-79, TEAM-84 |
| Data lifecycle / expiry | TEAM-32, TEAM-58, TEAM-61, TEAM-74 a TEAM-76; apagar do banco fica para antes de uso real (AD-024) |
| Observability | TEAM-08, TEAM-12, TEAM-70 |
| External-dependency failure | TEAM-07, TEAM-11, TEAM-14 |
| State-transition integrity | TEAM-15, TEAM-35, TEAM-43, TEAM-68, TEAM-80, TEAM-84 |

---

## User Stories

### P1: Executar tarefas sem perder nenhuma ⭐ MVP

**User Story**: As a dona ou dono, I want que os avisos do Florize saiam mesmo quando algo falha so that ninguém fique sem convite, senha nova ou notícia do pedido.

**Why P1**: Os requisitos obrigatórios RF-17 e RF-22 dependem deste mecanismo. Segue o ADR 0007, a AD-011, o RNF-04 e o RNF-06.

**Acceptance Criteria**:
1. WHEN uma mudança de negócio precisa de um e-mail THEN o sistema SHALL gravar a mudança e a mensagem em `outbox_messages` na mesma transação (TEAM-01)
2. IF essa transação é desfeita THEN o sistema SHALL deixar o banco sem a mudança e sem a mensagem (TEAM-02)
3. WHEN chega o instante `available_at` de uma mensagem THEN o worker SHALL executá-la, e nunca antes dele (TEAM-03)
4. WHILE o `locked_until` de uma mensagem não venceu o sistema SHALL impedir que outro worker a execute (TEAM-04)
5. IF o worker cai com uma mensagem em mãos THEN o sistema SHALL executá-la de novo depois que o `locked_until` vencer (TEAM-05)
6. WHEN a mesma mensagem é executada duas vezes THEN o sistema SHALL deixar o banco igual ao de uma execução, e um e-mail repetido SHALL levar o mesmo link (TEAM-06)
7. IF a execução falha THEN o sistema SHALL tentar de novo, com espera maior a cada tentativa (TEAM-07)
8. IF a mensagem atinge o limite de tentativas configurado THEN o sistema SHALL preencher `dead_at`, parar de executá-la e gerar um log de erro com o ID dela (TEAM-08)
9. IF uma mensagem falha THEN o worker SHALL continuar executando as outras (TEAM-09)
10. The system SHALL guardar na mensagem só IDs, sem e-mail, nome, link, token nem corpo da resposta do serviço de e-mail (TEAM-10)
11. IF o serviço de e-mail está fora do ar THEN o sistema SHALL concluir a ação da pessoa e enviar o e-mail quando o serviço voltar, dentro do limite de tentativas (TEAM-11)
12. WHEN o worker executa uma mensagem THEN o sistema SHALL registrar nos logs o mesmo ID de correlação da requisição que a criou (TEAM-12)
13. WHEN um e-mail é enviado no ambiente local THEN ele SHALL aparecer no Mailpit (TEAM-13)
14. The system SHALL chamar o serviço de e-mail fora de transação e com tempo limite menor que a duração do `locked_until` (TEAM-14)
15. IF o convite foi aceito, cancelado, trocado por um reenvio ou venceu, ou o link de senha foi usado, venceu ou foi trocado, antes do envio THEN o worker SHALL concluir a mensagem sem enviar o e-mail (TEAM-15)

**Independent Test**: Com um limite de 3 tentativas, derrubar o Mailpit, convidar alguém, religar e ver o e-mail chegar. Matar o worker no meio de uma mensagem e ver outra execução terminá-la.

---

### P2: Convidar uma pessoa para a equipe

**User Story**: As a `owner`, I want convidar funcionários por e-mail so that eu divida a operação sem compartilhar minha senha.

**Why P2**: O RF-04 é desejável (S), mas está na etapa 2 do roadmap. Atende US-02, RN-01, RN-22, AD-006 e AD-024.

**Acceptance Criteria**:
1. WHEN um `owner` abre "Equipe" THEN o sistema SHALL mostrar a tela de `captures/painel-07a-equipe.png` com as pessoas de vínculo ativo e os convites abertos da loja (TEAM-16)
2. The system SHALL mostrar no subtítulo o número de pessoas e o de convites abertos, no singular ou no plural, como em "3 pessoas, 1 convite aberto" (TEAM-17)
3. WHEN o `owner` usa "Convidar pessoa" THEN o sistema SHALL pedir só o e-mail e informar que a pessoa entra como `staff` (TEAM-18)
4. WHEN o `owner` envia um e-mail válido THEN o sistema SHALL criar um convite `staff` que vale 7 dias e mostrar a linha "Convite enviado" com esse e-mail (TEAM-19)
5. WHEN o convite é criado THEN o sistema SHALL enviar ao e-mail convidado o nome de quem convidou, o nome da loja, o link e o prazo de 7 dias (TEAM-20)
6. The system SHALL dar a quem convida a mesma resposta, a mesma linha e a mesma contagem se o e-mail não tem conta, tem conta sem loja ativa ou tem vínculo ativo em outra loja (TEAM-21)
7. IF o e-mail está vazio, malformado ou passa de 254 caracteres THEN o sistema SHALL responder 422 com o erro no campo e não criar convite (TEAM-22)
8. The system SHALL guardar só o hash do token do convite e nunca devolver o link ou o token a quem convidou (TEAM-23)
9. WHEN o `owner` usa "Reenviar convite" THEN o sistema SHALL enviar outro e-mail ao mesmo endereço e confirmar o envio na tela (TEAM-24)
10. The system SHALL devolver no máximo 100 itens por resposta da api na lista da equipe, e a tela SHALL mostrar todos (TEAM-25)
11. WHILE o convite está sendo enviado o sistema SHALL ignorar novos cliques, de modo que um clique duplo crie um só convite (TEAM-26)
12. IF um `staff` abre `/painel/equipe` ou chama uma operação da equipe na api THEN o sistema SHALL mostrar o estado sem permissão ou responder 403, sem devolver dados da equipe (TEAM-27)
13. IF o `owner` pede para reenviar ou cancelar um convite de outra loja THEN o sistema SHALL responder 404, não enviar e-mail e manter o convite igual (TEAM-28)
14. WHEN o convite é reenviado THEN o sistema SHALL criar um link novo, que vale 7 dias a partir do reenvio (TEAM-74)
15. WHEN o convite é reenviado THEN o link anterior SHALL passar a mostrar a página da TEAM-32 (TEAM-75)
16. WHEN um convite completa 7 dias sem ser aceito THEN o sistema SHALL tirá-lo da lista e da contagem (TEAM-76)
17. IF o e-mail já é de uma pessoa ativa na equipe THEN o sistema SHALL responder 409, mostrar no campo "Esta pessoa já está na equipe." e não criar convite (TEAM-77)
18. IF o e-mail já tem convite aberto na mesma loja THEN o sistema SHALL responder 409, mostrar no campo "Já existe um convite aberto para este e-mail." e não criar outro (TEAM-78)
19. WHEN dois convites para o mesmo e-mail chegam ao mesmo tempo na mesma loja THEN o sistema SHALL criar exatamente um (TEAM-79)
20. IF o `owner` reenvia um convite que acabou de ser aceito ou de vencer THEN o sistema SHALL responder 409, não enviar e-mail e atualizar a lista (TEAM-80)
21. The system SHALL mostrar na lista o papel como "Dona ou dono" ou "Funcionária ou funcionário" (TEAM-81)

**Independent Test**: Convidar três e-mails, um de cada situação da TEAM-21, comparar as respostas byte a byte, sem contar o e-mail e o ID, e ver os três e-mails no Mailpit.

---

### P2: Cancelar um convite aberto

**User Story**: As a `owner`, I want cancelar um convite que ainda não foi aceito so that ninguém entre na loja por um e-mail digitado errado.

**Why P2**: Parte do RF-04. Atende US-02 e AD-018. O botão não está desenhado na captura.

**Acceptance Criteria**:
1. WHEN o `owner` usa "Cancelar convite" na linha de um convite aberto THEN o sistema SHALL abrir uma janela de confirmação com o e-mail convidado e o aviso de que o link para de funcionar (TEAM-82)
2. WHEN o `owner` confirma THEN o sistema SHALL cancelar o convite, tirar a linha da lista, atualizar a contagem e passar a mostrar a página da TEAM-32 a quem abrir o link (TEAM-83)
3. WHEN o cancelamento e o aceite do mesmo convite chegam ao mesmo tempo THEN o sistema SHALL aplicar exatamente um; se o aceite vencer, SHALL responder 409 ao cancelamento e mostrar a pessoa na equipe (TEAM-84)
4. WHEN o mesmo cancelamento chega duas vezes THEN o sistema SHALL responder com sucesso e manter o convite cancelado (TEAM-85)
5. WHEN o `owner` desiste ou aperta Esc THEN o sistema SHALL manter o convite aberto e devolver o foco ao botão "Cancelar convite" (TEAM-86)
6. WHEN o `owner` convida de novo um e-mail cujo convite foi cancelado ou venceu THEN o sistema SHALL criar um convite novo (TEAM-87)
7. The system SHALL dar a mesma resposta ao cancelamento se a pessoa convidada não tem conta, tem conta sem loja ativa ou tem vínculo ativo em outra loja (TEAM-88)

**Independent Test**: Convidar, copiar o link do Mailpit, cancelar e ver o link recusado; convidar o mesmo e-mail de novo e aceitar.

---

### P2: Aceitar o convite criando a conta

**User Story**: As a pessoa convidada sem conta, I want criar minha senha e entrar so that eu comece a trabalhar na loja.

**Why P2**: Completa o RF-04. Atende US-02, RNF-04 e AD-007.

**Acceptance Criteria**:
1. WHEN uma pessoa sem conta abre o link de um convite válido THEN o sistema SHALL mostrar o formulário de `captures/painel-01c-convite.png`, com o primeiro nome de quem convidou, o nome da loja, o e-mail convidado sem poder editá-lo e o texto "Você entra como funcionária ou funcionário: vê os pedidos e a agenda, avança o preparo e marca produtos como indisponíveis." (TEAM-29)
2. WHEN a pessoa usa "Aceitar convite" com nome e senha válidos THEN o sistema SHALL, em uma só transação, criar a conta, criar o vínculo `staff` e marcar o convite como aceito (TEAM-30)
3. WHEN o convite é aceito THEN o sistema SHALL abrir a sessão e levar a pessoa a `/painel/pedidos` da loja que convidou (TEAM-31)
4. IF o convite já foi usado, passou de 7 dias, foi cancelado, foi trocado por um reenvio, foi alterado ou não existe THEN o sistema SHALL responder 404 com a mesma página em todos os casos, dizendo que o convite não vale mais e que a pessoa pode pedir outro à loja (TEAM-32)
5. IF o nome está vazio ou passa de 80 caracteres, ou a senha não tem de 10 a 128, THEN o sistema SHALL responder 422 com o erro no campo e manter o convite aberto (TEAM-33)
6. WHEN o mesmo convite é aceito duas vezes ao mesmo tempo THEN o sistema SHALL criar exatamente uma conta e um vínculo (TEAM-34)
7. IF o convite deixou de valer entre abrir a página e enviar o formulário THEN o sistema SHALL recusar o aceite e mostrar a página de convite que não vale mais (TEAM-35)
8. IF o envio traz um e-mail diferente do convidado THEN o sistema SHALL ignorá-lo e usar o e-mail do convite (TEAM-36)

**Independent Test**: Abrir o link do Mailpit, criar a senha e chegar ao painel como `staff`. Abrir o mesmo link de novo e ser recusado.

---

### P2: Aceitar o convite com uma conta existente

**User Story**: As a pessoa que já tem conta, I want aceitar o convite com a senha que já uso, ou entender por que não posso, so that eu não crie outra conta sem necessidade.

**Why P2**: É a RN-22 e a AD-006 inteiras, incluindo a privacidade do motivo. Sem captura (AD-010).

**Acceptance Criteria**:
1. WHEN uma pessoa com conta e sem vínculo ativo abre um convite válido THEN o sistema SHALL mostrar quem convidou, a loja e o e-mail, e pedir a senha que ela já usa, sem pedir nome nem senha nova (TEAM-37)
2. WHEN ela aceita com a senha correta THEN o sistema SHALL criar o vínculo `staff`, marcar o convite como aceito, abrir a sessão e levá-la a `/painel/pedidos` (TEAM-38)
3. IF a senha está errada THEN o sistema SHALL responder 401, manter o convite aberto e contar o erro no limite de login de `cadastro-e-login` (TEAM-39)
4. WHEN uma pessoa com vínculo ativo em outra loja abre o convite THEN o sistema SHALL explicar que esse e-mail já participa de outra loja e que cada conta participa de uma só, sem mostrar o nome da outra loja nem um controle para aceitar (TEAM-40)
5. IF o aceite dessa pessoa chega direto à api THEN o sistema SHALL responder 409, sem criar vínculo nem marcar o convite como aceito (TEAM-41)
6. WHILE o convite está recusado por vínculo em outra loja o sistema SHALL mostrar a quem convidou a mesma linha "Convite enviado" e a mesma contagem, sem motivo, aviso ou e-mail sobre a recusa (TEAM-42)
7. WHEN o vínculo na outra loja é revogado antes de o convite vencer THEN o sistema SHALL permitir aceitar o mesmo convite (TEAM-43)
8. WHEN a mesma conta aceita ao mesmo tempo convites de duas lojas THEN o sistema SHALL deixar exatamente um vínculo ativo e mostrar o motivo da TEAM-40 no outro convite (TEAM-44)
9. WHEN uma pessoa removida da loja aceita um convite novo da mesma loja THEN o sistema SHALL reativar o acesso dela como `staff` (TEAM-45)
10. The system SHALL manter o nome e a senha da conta ao aceitar um convite (TEAM-46)
11. WHEN a pessoa usa "Esqueci a senha" na página do convite THEN o sistema SHALL abrir `/recuperar-senha`, sem mudar o convite (TEAM-91)

**Independent Test**: Com uma pessoa ativa na loja B, convidar pela loja A, abrir o link e ver o motivo; comparar a tela da loja A antes e depois. Remover a pessoa da loja B e aceitar o mesmo link.

---

### P2: Remover o acesso de um funcionário

**User Story**: As a `owner`, I want remover um funcionário so that ele deixe de ver e mexer na loja na mesma hora.

**Why P2**: Parte do RF-04. Atende US-02 e RN-01.

**Acceptance Criteria**:
1. WHEN o `owner` usa "Remover" THEN o sistema SHALL abrir uma janela de confirmação com o nome da pessoa e o aviso de que ela perde o acesso na hora (TEAM-47)
2. WHEN o `owner` confirma THEN o sistema SHALL revogar o vínculo, tirar a pessoa da lista e atualizar a contagem (TEAM-48)
3. WHEN o `owner` desiste ou aperta Esc THEN o sistema SHALL manter o vínculo e devolver o foco ao botão "Remover" (TEAM-49)
4. WHEN a pessoa removida faz a próxima ação com uma sessão que já estava aberta THEN o sistema SHALL responder 403 sem devolver nem alterar dados da loja (TEAM-50)
5. IF a api recebe a remoção de um `owner` THEN o sistema SHALL responder 409 e manter o vínculo (TEAM-51)
6. IF o `owner` pede para remover uma pessoa de outra loja THEN o sistema SHALL responder 404 e manter o vínculo dela (TEAM-52)
7. WHEN a mesma remoção chega duas vezes THEN o sistema SHALL responder com sucesso e manter a data da primeira (TEAM-53)
8. WHEN uma pessoa é removida THEN o sistema SHALL manter a conta dela e a autoria das mudanças que ela fez (TEAM-54)
9. The system SHALL mostrar "Você" na linha de quem está vendo a tela, sem o botão "Remover" (TEAM-55)

**Independent Test**: Com um `staff` conectado em outro navegador, removê-lo e ver a próxima ação dele receber 403.

---

### P2: Recuperar a senha

**User Story**: As a pessoa da equipe, I want criar uma senha nova por um link no e-mail so that eu volte a entrar sem pedir ajuda.

**Why P2**: O RF-03 é desejável (S), mas está na etapa 2 do roadmap. Atende RNF-04, RNF-05, AD-007 e AD-024. Criar a senha nova não tem captura (AD-010).

**Acceptance Criteria**:
1. WHEN a pessoa abre `/recuperar-senha` THEN o sistema SHALL mostrar o formulário de `captures/painel-01d-recuperar-senha.png` sem o aviso "Confira seu e-mail" (TEAM-56)
2. WHEN a pessoa usa "Enviar link" com um e-mail válido THEN o sistema SHALL mostrar o aviso "Confira seu e-mail" da mesma captura, com resposta idêntica para e-mail com e sem conta (TEAM-57)
3. WHEN o e-mail tem conta, com ou sem loja ativa, THEN o sistema SHALL enviar um link que vale 1 hora e um único uso (TEAM-58)
4. IF o e-mail não tem conta THEN o sistema SHALL não enviar e-mail (TEAM-59)
5. WHEN a mesma conta pede outro link THEN o sistema SHALL invalidar os links anteriores (TEAM-60)
6. IF o link foi usado, venceu, foi trocado ou alterado THEN o sistema SHALL responder 404 com a mesma página nos quatro casos e um caminho para pedir outro link (TEAM-61)
7. IF a senha nova não tem de 10 a 128 caracteres THEN o sistema SHALL mostrar o erro no campo e manter o link válido (TEAM-62)
8. WHILE há 5 pedidos na última hora para a mesma combinação de e-mail e IP, WHEN chega outro o sistema SHALL responder 429 sem enviar e-mail, da mesma forma para e-mail com e sem conta (TEAM-63)
9. WHEN a pessoa salva a senha nova por um link válido THEN o sistema SHALL trocar a senha, inutilizar o link, encerrar todas as sessões da conta e levar a `/entrar` com a confirmação (TEAM-64)
10. WHEN o mesmo link é enviado duas vezes ao mesmo tempo com senhas diferentes THEN o sistema SHALL aceitar exatamente uma (TEAM-65)
11. IF o e-mail está vazio ou malformado THEN o sistema SHALL mostrar o erro no campo e não registrar pedido (TEAM-66)
12. WHEN a pessoa usa "Voltar para o login" THEN o sistema SHALL abrir `/entrar` (TEAM-67)
13. WHILE uma combinação de e-mail e IP está no limite de pedidos o sistema SHALL continuar aceitando pedidos de outras combinações (TEAM-89)
14. WHEN a pessoa salva a senha nova por um link válido THEN o sistema SHALL zerar os erros de senha contados para o e-mail da conta, em qualquer IP, e aceitar a senha nova na hora (TEAM-90)

**Independent Test**: Conectado em dois navegadores, trocar a senha pelo link do Mailpit e ver as duas sessões encerradas, a senha antiga recusada e a nova aceita.

---

## Edge Cases

- WHEN alguém só abre o link do convite ou da senha, como fazem os antivírus de e-mail, THEN o sistema SHALL mantê-lo válido; só o envio do formulário o usa (TEAM-68)
- WHEN a tabela da equipe não cabe na largura da tela THEN ela SHALL rolar dentro do próprio espaço, sem empurrar a página (TEAM-69)
- The system SHALL manter e-mail, nome, senha, token e endereço com token fora dos logs (TEAM-70)
- IF a lista da equipe não carrega THEN o sistema SHALL mostrar um erro com a opção de tentar de novo (TEAM-71)
- WHILE a loja só tem a pessoa `owner` e nenhum convite o sistema SHALL mostrar só a linha dela e "Convidar pessoa" (TEAM-72)
- The system SHALL manter as telas desta spec utilizáveis de 320 px a 960 px de largura, só com o teclado e sem violação WCAG 2.2 AA no axe (TEAM-73)

---

## Contract for Other Specs

| O que as outras specs podem contar | Regra |
| --- | --- |
| Gravar uma tarefa | Na mesma transação da mudança, com loja (quando houver), tipo, ID do registro, ID de correlação e `available_at` opcional |
| Entrega | Ao menos uma vez e sem ordem garantida. Quem consome confere o estado atual antes de agir |
| Falha | Nova tentativa com espera crescente; no limite, `dead_at` e log de erro |
| E-mail | Uma porta de envio única. A mensagem leva só o ID; os dados e o link são montados no envio |
| Links por e-mail | Token calculado a partir da finalidade e do ID do registro; o banco guarda só o hash. Trocar o link, como no reenvio, exige um registro novo |

---

## Requirement Traceability

| Requirement ID | Story | Phase | Status |
| --- | --- | --- | --- |
| TEAM-01 | P1: Executar tarefas sem perder nenhuma | T4, T11, T17 | Implementing |
| TEAM-02 | P1: Executar tarefas sem perder nenhuma | T4, T11, T17 | Implementing |
| TEAM-03 | P1: Executar tarefas sem perder nenhuma | T4 | Implementing |
| TEAM-04 | P1: Executar tarefas sem perder nenhuma | T4 | Implementing |
| TEAM-05 | P1: Executar tarefas sem perder nenhuma | T5, T6, T31 | Implementing |
| TEAM-06 | P1: Executar tarefas sem perder nenhuma | T7, T14, T30, T31 | Implementing |
| TEAM-07 | P1: Executar tarefas sem perder nenhuma | T5 | Implementing |
| TEAM-08 | P1: Executar tarefas sem perder nenhuma | T5 | Implementing |
| TEAM-09 | P1: Executar tarefas sem perder nenhuma | T5 | Implementing |
| TEAM-10 | P1: Executar tarefas sem perder nenhuma | T2, T4 | Implementing |
| TEAM-11 | P1: Executar tarefas sem perder nenhuma | T31 | Implementing |
| TEAM-12 | P1: Executar tarefas sem perder nenhuma | T3, T5, T6 | Implementing |
| TEAM-13 | P1: Executar tarefas sem perder nenhuma | T1, T13, T31, T33 | Implementing |
| TEAM-14 | P1: Executar tarefas sem perder nenhuma | T13, T14, T30 | Implementing |
| TEAM-15 | P1: Executar tarefas sem perder nenhuma | T14, T30 | Implementing |
| TEAM-16 | P2: Convidar uma pessoa para a equipe | T9, T15, T22 | Implementing |
| TEAM-17 | P2: Convidar uma pessoa para a equipe | T22 | Implementing |
| TEAM-18 | P2: Convidar uma pessoa para a equipe | T23 | Implementing |
| TEAM-19 | P2: Convidar uma pessoa para a equipe | T17, T23 | Implementing |
| TEAM-20 | P2: Convidar uma pessoa para a equipe | T30 | Implementing |
| TEAM-21 | P2: Convidar uma pessoa para a equipe | T9, T17 | Implementing |
| TEAM-22 | P2: Convidar uma pessoa para a equipe | T17, T23 | Implementing |
| TEAM-23 | P2: Convidar uma pessoa para a equipe | T2, T7, T17 | Implementing |
| TEAM-24 | P2: Convidar uma pessoa para a equipe | T18, T25, T30 | Implementing |
| TEAM-25 | P2: Convidar uma pessoa para a equipe | T15, T17, T22 | Implementing |
| TEAM-26 | P2: Convidar uma pessoa para a equipe | T23 | Implementing |
| TEAM-27 | P2: Convidar uma pessoa para a equipe | T15, T16, T17, T18, T22 | Implementing |
| TEAM-28 | P2: Convidar uma pessoa para a equipe | T18 | Implementing |
| TEAM-29 | P2: Aceitar o convite criando a conta | T19, T26 | Implementing |
| TEAM-30 | P2: Aceitar o convite criando a conta | T20 | Implementing |
| TEAM-31 | P2: Aceitar o convite criando a conta | T20, T26, T31 | Implementing |
| TEAM-32 | P2: Aceitar o convite criando a conta | T7, T19, T26 | Implementing |
| TEAM-33 | P2: Aceitar o convite criando a conta | T20, T26 | Implementing |
| TEAM-34 | P2: Aceitar o convite criando a conta | T20 | Implementing |
| TEAM-35 | P2: Aceitar o convite criando a conta | T20, T26 | Implementing |
| TEAM-36 | P2: Aceitar o convite criando a conta | T20 | Implementing |
| TEAM-37 | P2: Aceitar o convite com uma conta existente | T19, T27 | Implementing |
| TEAM-38 | P2: Aceitar o convite com uma conta existente | T8, T21, T27 | Implementing |
| TEAM-39 | P2: Aceitar o convite com uma conta existente | T8, T21, T27 | Implementing |
| TEAM-40 | P2: Aceitar o convite com uma conta existente | T19, T27 | Implementing |
| TEAM-41 | P2: Aceitar o convite com uma conta existente | T21 | Implementing |
| TEAM-42 | P2: Aceitar o convite com uma conta existente | T21 | Implementing |
| TEAM-43 | P2: Aceitar o convite com uma conta existente | T21, T31 | Implementing |
| TEAM-44 | P2: Aceitar o convite com uma conta existente | T21 | Implementing |
| TEAM-45 | P2: Aceitar o convite com uma conta existente | T21 | Implementing |
| TEAM-46 | P2: Aceitar o convite com uma conta existente | T21 | Implementing |
| TEAM-47 | P2: Remover o acesso de um funcionário | T24 | Implementing |
| TEAM-48 | P2: Remover o acesso de um funcionário | T16, T24 | Implementing |
| TEAM-49 | P2: Remover o acesso de um funcionário | T24 | Implementing |
| TEAM-50 | P2: Remover o acesso de um funcionário | T16, T31 | Implementing |
| TEAM-51 | P2: Remover o acesso de um funcionário | T16 | Implementing |
| TEAM-52 | P2: Remover o acesso de um funcionário | T16 | Implementing |
| TEAM-53 | P2: Remover o acesso de um funcionário | T16 | Implementing |
| TEAM-54 | P2: Remover o acesso de um funcionário | T16 | Implementing |
| TEAM-55 | P2: Remover o acesso de um funcionário | T15, T22 | Implementing |
| TEAM-56 | P2: Recuperar a senha | T28 | Implementing |
| TEAM-57 | P2: Recuperar a senha | T11, T28 | Implementing |
| TEAM-58 | P2: Recuperar a senha | T11, T12, T14 | Implementing |
| TEAM-59 | P2: Recuperar a senha | T11 | Implementing |
| TEAM-60 | P2: Recuperar a senha | T11 | Implementing |
| TEAM-61 | P2: Recuperar a senha | T7, T12, T29 | Implementing |
| TEAM-62 | P2: Recuperar a senha | T12, T29 | Implementing |
| TEAM-63 | P2: Recuperar a senha | T11, T28 | Implementing |
| TEAM-64 | P2: Recuperar a senha | T8, T12, T29, T31 | Implementing |
| TEAM-65 | P2: Recuperar a senha | T12 | Implementing |
| TEAM-66 | P2: Recuperar a senha | T11, T28 | Implementing |
| TEAM-67 | P2: Recuperar a senha | T28 | Implementing |
| TEAM-68 | Edge Cases | T12, T19 | Implementing |
| TEAM-69 | Edge Cases | T22, T32 | Implementing |
| TEAM-70 | Edge Cases | T11, T12, T13, T19, T31 | Implementing |
| TEAM-71 | Edge Cases | T22 | Implementing |
| TEAM-72 | Edge Cases | T22 | Implementing |
| TEAM-73 | Edge Cases | T32 | Implementing |
| TEAM-74 | P2: Convidar uma pessoa para a equipe | T18, T30 | Implementing |
| TEAM-75 | P2: Convidar uma pessoa para a equipe | T18 | Implementing |
| TEAM-76 | P2: Convidar uma pessoa para a equipe | T17 | Implementing |
| TEAM-77 | P2: Convidar uma pessoa para a equipe | T10, T17, T23 | Implementing |
| TEAM-78 | P2: Convidar uma pessoa para a equipe | T10, T17, T23 | Implementing |
| TEAM-79 | P2: Convidar uma pessoa para a equipe | T2, T17 | Implementing |
| TEAM-80 | P2: Convidar uma pessoa para a equipe | T10, T18, T25 | Implementing |
| TEAM-81 | P2: Convidar uma pessoa para a equipe | T22 | Implementing |
| TEAM-82 | P2: Cancelar um convite aberto | T25 | Implementing |
| TEAM-83 | P2: Cancelar um convite aberto | T18, T25 | Implementing |
| TEAM-84 | P2: Cancelar um convite aberto | T20 | Implementing |
| TEAM-85 | P2: Cancelar um convite aberto | T18 | Implementing |
| TEAM-86 | P2: Cancelar um convite aberto | T25 | Implementing |
| TEAM-87 | P2: Cancelar um convite aberto | T17 | Implementing |
| TEAM-88 | P2: Cancelar um convite aberto | T18 | Implementing |
| TEAM-89 | P2: Recuperar a senha | T11 | Implementing |
| TEAM-90 | P2: Recuperar a senha | T34 | Implementing |
| TEAM-91 | P2: Aceitar o convite com uma conta existente | T35 | Implementing |

**Coverage:** 91 total, 91 mapped to tasks, 0 unmapped

---

## Differences from the source

| Source shows | Product shows | Confirmed |
| --- | --- | --- |
| `painel-01c-convite`: um só formulário, que cria nome e senha | Quem tem conta sem loja ativa informa a senha que já usa; quem tem vínculo ativo em outra loja vê só o motivo | y - AD-006 |
| `painel-01c-convite`: "Você entra como funcionário:" | "Você entra como funcionária ou funcionário:" | y - AD-024 (item 1) |
| `painel-07a-equipe`: papéis "Dona", "Funcionário" e "Funcionária" | "Dona ou dono" e "Funcionária ou funcionário" | y - AD-024 (item 1) |
| `painel-07a-equipe`: convite aberto só com "Reenviar convite" | Também "Cancelar convite" | y - AD-018 |
| `painel-07a-equipe`: menu com o papel "dona" | "dona ou dono" | y - AD-024 (item 1) |
| `painel-07a-equipe`: menu sem controle para sair | Botão "Sair" junto do nome da loja e da pessoa | y - AD-024 (item 2) |
| `painel-01c-convite` e `painel-01d-recuperar-senha`: botão principal com 50 px de altura | 54 px, o tamanho grande do design system | y - AD-042 |

## Sources

- `docs/product/REQUIREMENTS.md` - RF-03, RF-04, RN-01, RN-22, RNF-03 a RNF-07 e limites
- `docs/product/USER_STORIES.md` - US-02
- `docs/architecture/ADR/0006-authentication.md` - links por HMAC, uso único e fim das sessões
- `docs/architecture/ADR/0007-postgres-outbox.md` e `docs/architecture/SYSTEM_DESIGN.md`, seções 5 e 8 - outbox e worker
- `docs/architecture/DATABASE_DESIGN.md`, seções 3, 4 e 9 - vínculo único, convites e dados pessoais
- `docs/design/design-system/componentes/Janela.md` e `Tabela.md` - confirmação e rolagem da tabela
- `.specs/STATE.md` - AD-006, AD-007, AD-010, AD-011, AD-018, AD-019, AD-024
- ![Equipe](captures/painel-07a-equipe.png) - binding - lista da equipe e convites
- ![Convite](captures/painel-01c-convite.png) - binding - aceite de quem ainda não tem conta
- ![Recuperar a senha](captures/painel-01d-recuperar-senha.png) - binding - pedido do link, já com o aviso de envio

---

## Success Criteria

- [ ] O convite aparece no Mailpit em 100% das execuções do teste que derruba o worker no meio do envio.
- [ ] As respostas a quem convida são idênticas nas três situações de conta da TEAM-21.
- [ ] Depois da remoção ou da troca de senha, zero requisições com a sessão antiga leem dados da loja.
