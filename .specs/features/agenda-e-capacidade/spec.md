# Agenda e capacidade Specification

**Approved**: 2026-12-26 - user: "aprovo as duas specs, pode seguir"
**Changed**: 2026-12-26 - AGEN-95, junto com o plano - user: "aprovo os dois planos com as três escolhas, pode seguir"

## Problem Statement

O limite de uma floricultura em dia de pico é o trabalho de montagem. A loja precisa dizer quantos arranjos prepara em cada horário e ajustar isso em datas especiais, sem que uma mudança na agenda bagunce as datas que já têm reservas. Esta feature entrega a tela Agenda e os dados de capacidade que a vitrine e o checkout usam para não vender acima do limite.

## Goals

- [ ] A pessoa `owner` monta a semana, com horários e vagas, e as reservas passam a usar esses números sem outra configuração.
- [ ] Nenhuma mudança na agenda deixa um horário com mais arranjos reservados do que vagas.
- [ ] Mudar a semana padrão nunca altera um horário que já tem registro próprio em uma data, e a loja fica sabendo quantas datas não mudaram.

## Out of Scope

| Feature | Reason |
| --- | --- |
| Calcular e mostrar disponibilidade ao cliente | É de `escolha-de-horario` |
| Criar, pagar e expirar pedidos | É de `checkout-e-reserva`. Aqui nascem as operações de ocupar e devolver vagas, que ele usa. Devolver uma única vez por pedido também é dele, que sabe se o pedido ainda segura vagas |
| Fuso, limite de dias futuros e publicação da loja | São de `configuracao-da-loja` |
| Ligar ou desligar a retirada | É de `areas-de-entrega` |
| Criar um horário extra em uma única data | O RF-08 prevê fechar datas, bloquear horários e ajustar a capacidade de um dia, e nada além disso |
| Fazer uma data com registro próprio voltar a seguir a semana padrão | A RN-09 diz que ela passa a ser editada individualmente |
| Limite por tipo de arranjo, equipe separada para entrega e retirada, estoque de flores | Fora da v1.0 (ADR 0004, RN-07) |
| Feriados preenchidos automaticamente | A loja fecha a data manualmente (RF-08) |

---

## Assumptions & Open Questions

Todas as linhas foram confirmadas pelo usuário. Os itens citados são os do pacote de detalhes aceito na AD-024.

| Assumption / decision | Chosen default | Rationale | Confirmed? |
| --- | --- | --- | --- |
| Horários cruzados e horário novo em data com registro antigo | Proibir o cruzamento no mesmo dia da semana e não oferecer o novo onde ele cruza com um registro | AD-004 | y |
| Divisão da tela | Duas abas, "Semana padrão" e "Por data", com aviso ao salvar | AD-005 | y |
| Aba "Por data" sem imagem | Descrita pelo comportamento e montada com o design system | AD-010 | y |
| Como criar, trocar e remover um horário na semana padrão | Botão "Novo horário", que pede início, fim, dias e vagas, com editar e remover na grade | AD-020 | y |
| O registro próprio é da data inteira ou de cada horário da data | De cada horário. Os outros horários da mesma data continuam seguindo a semana | AD-021 e RN-09 | y |
| O aviso ao salvar diz quais são as datas | Lista as datas, cada uma com link para a aba "Por data" | AD-024, item 46 | y |
| Vagas mínimas e máximas por horário | Número inteiro de 1 a 99. Para não vender, a loja bloqueia ou remove o horário | AD-024, item 47 | y |
| Motivo da data fechada | Opcional, até 100 caracteres, visível só no painel | AD-024, item 48 | y |
| Datas que já passaram | Só para leitura | AD-024, item 53 | y |
| Opções de antecedência mínima | 2 horas, 4 horas e 1 dia (24 horas) | São as três opções da tela aprovada | y |
| Frase sob a antecedência mínima | "Depois disso, o horário aparece como encerrado na vitrine." | A frase desenhada, "Depois disso, o horário some da vitrine.", deixou de ser verdadeira com o item 18 da AD-024 | y |
| Códigos de resposta da API | 401 sem sessão; 403 para papel insuficiente ou vínculo revogado, conferido antes de procurar o recurso; 404 para inexistente ou de outra loja | AD-024 e contrato comum com `cadastro-e-login` | y |
| Onde nasce a operação de ocupar e devolver vagas | Nesta feature, para testar a disputa por vagas com o código real | AD-047 | y |
| Reserva que não foi paga | As vagas voltam, e aquele horário naquela data continua com registro próprio, sem voltar a seguir a semana | AD-047 e RN-09 | y |
| Início e fim com minutos | Aceitos, como 8h30 | AD-047 | y |
| Duas pessoas salvam a semana ao mesmo tempo | Um salvamento de cada vez, cada um inteiro, e vale o último | AD-047 | y |
| Mudar o início ou o fim de um horário que já tem registro em uma data | O resultado é um horário novo. Nessa data o antigo continua, e o novo também é oferecido se não cruzar com ele | AD-049 e RN-25 | y |
| Bloquear e depois liberar | O registro próprio fica, e a tela avisa antes de bloquear | AD-049 e RN-09 | y |
| Fechar uma data que já tem pedidos | A tela diz quantos arranjos estão reservados e pede confirmação | AD-049 | y |

**Open questions:** none - all resolved or logged above

---

## User Stories

### P1: Montar a semana padrão ⭐ MVP

**User Story**: As a `owner`, I want informar os horários da semana e quantos arranjos preparo em cada um so that a vitrine ofereça só o que consigo produzir.

**Why P1**: Sem horários com capacidade não há o que vender. Atende RF-07, RN-02, RN-24 e US-04.

**Acceptance Criteria**:

1. WHEN a pessoa `owner` abre Agenda no menu do painel THEN the system SHALL mostrar a aba "Semana padrão" selecionada, com a grade e a antecedência mínima de `.specs/features/agenda-e-capacidade/captures/painel-05-agenda.png`, aplicadas as diferenças listadas nesta spec **AGEN-01** (RF-07, AD-005, AD-020)
2. WHEN a pessoa usa a aba "Por data" ou a aba "Semana padrão", com o mouse ou com as setas do teclado, THEN the system SHALL mostrar o conteúdo da aba escolhida sem descartar o que foi digitado na outra **AGEN-02** (AD-005, RNF-07)
3. The system SHALL mostrar na semana padrão uma linha por horário, em ordem de início, com as vagas de cada dia da semana e a palavra "Fechado" nos dias em que aquele horário não existe **AGEN-03** (RF-07)
4. The system SHALL omitir da semana padrão qualquer número de reservas **AGEN-04** (AD-005)
5. WHEN a pessoa `owner` preenche "Novo horário" com início, fim, um ou mais dias da semana e vagas, e usa "Salvar agenda", THEN the system SHALL gravar o horário em cada dia escolhido e mostrá-lo na grade **AGEN-05** (RF-07, AD-020)
6. WHEN a pessoa `owner` muda as vagas de um horário na grade e usa "Salvar agenda" THEN the system SHALL usar o número novo em todas as datas daquele dia da semana em que aquele horário não tem registro próprio **AGEN-06** (RF-07, RN-09, AD-021)
7. WHEN a pessoa `owner` usa a ação de remover na grade, tira um horário de um dia da semana e usa "Salvar agenda" THEN the system SHALL mostrar "Fechado" naquele dia e deixar de oferecer o horário nas datas em que ele não tem registro próprio **AGEN-07** (RF-07, RN-09, AD-020)
8. WHEN há um horário de sábado das 8h às 12h com 10 vagas e nenhuma reserva em um sábado, e a pessoa abre esse sábado na aba "Por data", THEN the system SHALL mostrar 10 vagas e 0 arranjos reservados **AGEN-08** (US-04)
9. IF a semana enviada tem dois horários que se cruzam no mesmo dia, como 8h às 12h e 10h às 14h, THEN the system SHALL recusar o salvamento inteiro, manter a agenda anterior e dizer qual dia e quais horários se cruzam **AGEN-09** (RN-24, US-04)
10. WHEN dois horários do mesmo dia são encostados, como 8h às 10h e 10h às 12h, THEN the system SHALL aceitar os dois **AGEN-10** (RN-24)
11. WHEN horários de dias da semana diferentes têm intervalos que se cruzam THEN the system SHALL aceitar os dois **AGEN-11** (RN-24)
12. IF o fim de um horário é igual ou anterior ao início THEN the system SHALL recusar o salvamento e mostrar o erro no campo do fim **AGEN-12** (RF-07)
13. IF as vagas de um horário da semana não são um número inteiro de 1 a 99 THEN the system SHALL recusar o salvamento e mostrar o erro no campo das vagas **AGEN-13** (RN-02, AD-024)
14. WHILE a loja não tem nenhum horário the system SHALL dizer que a semana está vazia e oferecer à pessoa `owner` a criação do primeiro horário **AGEN-14** (AD-010)
15. IF a gravação falha THEN the system SHALL manter a agenda anterior inteira, conservar na tela o que foi digitado e permitir tentar de novo **AGEN-15**
16. WHEN a pessoa `owner` usa "Novo horário" THEN the system SHALL pedir início, fim, um ou mais dias da semana e vagas **AGEN-67** (RF-07, AD-020)
17. WHEN a pessoa `owner` desiste de "Novo horário" ou de uma edição antes de confirmar THEN the system SHALL deixar a grade como estava **AGEN-68** (AD-020)
18. WHEN a pessoa `owner` usa a ação de editar um horário na grade THEN the system SHALL permitir mudar início, fim, dias e vagas dele, com os valores atuais já preenchidos **AGEN-69** (RF-07, AD-020)
19. IF "Novo horário" ou uma edição não tem nenhum dia da semana escolhido THEN the system SHALL recusar e mostrar o erro no campo dos dias **AGEN-70** (AD-020)
20. The system SHALL mostrar sob a antecedência mínima a frase "Depois disso, o horário aparece como encerrado na vitrine." **AGEN-71** (AD-024)
21. IF o fim informado é 00:00 THEN the system SHALL recusar o salvamento e mostrar o erro no campo do fim **AGEN-89** (RF-07)
22. The system SHALL aceitar início e fim em qualquer hora e minuto, como 8h30 às 10h15 **AGEN-91** (RF-07, AD-047)
23. WHEN dois salvamentos da semana chegam ao mesmo tempo THEN the system SHALL aplicar um de cada vez, cada um inteiro, e manter o último **AGEN-92** (AD-047)
24. IF a semana enviada é recusada THEN the system SHALL não gravar também a antecedência mínima enviada junto **AGEN-93** (AGEN-09)
25. WHEN a pessoa `owner` usa "Salvar agenda" com vagas digitadas e não salvas na aba "Por data" THEN the system SHALL gravar só a semana e a antecedência, e manter na tela o que foi digitado na outra aba **AGEN-94** (AD-005)
26. WHEN a semana enviada traz um horário com o mesmo dia, início e fim de um que a loja já teve THEN the system SHALL tratá-lo como o mesmo horário dela, sem ler nem mudar nada de outra loja **AGEN-95** (RN-01)

**Independent Test**: com uma loja nova, criar terça a sábado das 8h às 10h com 6 vagas, salvar, recarregar a página e ver a mesma grade. Tentar incluir 9h às 11h na terça e ver a recusa.

---

### P1: Trocar a semana sem mexer no que já foi reservado ⭐ MVP

**User Story**: As a `owner`, I want mudar os horários da semana mesmo com reservas futuras so that eu reorganize a produção sem quebrar o que já vendi.

**Why P1**: É onde uma venda em dobro poderia nascer. Atende RN-09, RN-24, RN-25, AD-004, AD-005 e US-04.

**Acceptance Criteria**:

1. WHEN um horário recebe a primeira reserva, o primeiro ajuste de vagas ou o primeiro bloqueio em uma data THEN the system SHALL passar a manter, para aquele horário naquela data, um registro próprio com início, fim e vagas **AGEN-16** (RN-09)
2. WHEN a pessoa `owner` muda ou remove na semana padrão um horário que tem registro próprio em uma data THEN the system SHALL conservar, naquela data, o início, o fim, as vagas, o bloqueio e as reservas do registro **AGEN-17** (RN-09)
3. WHEN um sábado tem reservas das 8h às 12h e a pessoa `owner` troca esse horário por 8h às 10h e 10h às 12h THEN the system SHALL manter naquele sábado só o horário das 8h às 12h, ainda aberto a novas reservas até o limite de vagas dele **AGEN-18** (RN-25, US-04)
4. WHEN a mesma troca é salva e outro sábado não tem registro próprio THEN the system SHALL usar nesse outro sábado os horários 8h às 10h e 10h às 12h **AGEN-19** (RN-09, RN-25)
5. WHILE um horário novo cruza, em uma data, com um horário antigo que tem registro próprio the system SHALL deixar o novo fora daquela data na aba "Por data" e recusar reservas nele, mesmo que o antigo esteja bloqueado ou sem reservas **AGEN-20** (RN-25, AD-004)
6. WHEN um salvamento troca 8h às 12h por 8h às 10h e 10h às 12h de uma só vez THEN the system SHALL conferir o cruzamento só entre os horários que ficam ativos no fim, e aceitar a troca **AGEN-21** (RN-24)
7. WHEN a semana padrão é salva e, de hoje em diante, há datas em que uma mudança não valeu, porque o horário mudado ou removido tem registro próprio ou porque um horário novo cruza com um registro, THEN the system SHALL avisar quantas são essas datas, contando cada uma uma vez **AGEN-22** (RN-09, RN-25, AD-005, AD-021)
8. WHEN a semana padrão é salva e nenhuma data está nessa situação THEN the system SHALL confirmar o salvamento sem o aviso de datas **AGEN-23** (RN-09)
9. WHILE o aviso de datas não é dispensado nem a página trocada the system SHALL mantê-lo visível, sem sumir por tempo **AGEN-24** (AD-005)
10. WHEN a pessoa `owner` reduz de 10 para 5 as vagas da semana e uma data já tem 7 arranjos reservados naquele horário THEN the system SHALL aceitar a mudança da semana e manter 10 vagas naquela data **AGEN-25** (RN-08, RN-09)
11. WHEN um sábado tem reserva só das 8h às 10h e a pessoa `owner` muda na semana padrão as vagas do sábado das 10h às 12h THEN the system SHALL usar o número novo das 10h às 12h também naquele sábado **AGEN-72** (RN-09, AD-021)
12. WHEN a única mudança salva vale para todos os horários que ela atinge THEN the system SHALL não contar no aviso datas que só têm registro em outros horários **AGEN-73** (AD-021)
13. WHEN o aviso de datas aparece THEN the system SHALL listar cada uma das datas contadas **AGEN-74** (AD-024)
14. WHEN a pessoa usa uma data da lista do aviso THEN the system SHALL abrir a aba "Por data" naquela data **AGEN-75** (AD-024)
15. IF o salvamento que remove ou muda um horário e a primeira reserva dele em uma data disputam no mesmo instante THEN the system SHALL ou criar antes o registro com os dados anteriores, ou usar a semana nova, e nunca criar o registro de um horário já removido **AGEN-86** (RN-03, RN-09)
16. WHEN a pessoa `owner` muda o início ou o fim de um horário THEN the system SHALL tratar o resultado como um horário novo e, nas datas em que o antigo tem registro próprio, oferecer também o novo só se os dois não se cruzarem **AGEN-103** (RN-09, RN-25, AD-049)

**Independent Test**: criar sábado das 8h às 12h, reservar em um sábado, trocar por dois horários de duas horas e comparar esse sábado com o seguinte na aba "Por data". O aviso deve dizer 1 data, e o link dela deve abrir a aba "Por data" nesse sábado.

---

### P1: Ajustar as vagas de um dia ⭐ MVP

**User Story**: As a `owner`, I want ver e mudar as vagas de uma data so that eu aumente ou reduza a produção de um dia especial.

**Why P1**: Datas de pico raramente seguem a semana comum. Atende RF-08, RN-02, RN-08 e US-04.

**Acceptance Criteria**:

1. WHEN a pessoa abre a aba "Por data" sem uma data no endereço da página THEN the system SHALL mostrar os horários de hoje, no fuso da loja **AGEN-26** (RF-08, AD-010)
2. WHEN a pessoa escolhe outra data THEN the system SHALL mostrar os horários daquela data em ordem de início, cada um com vagas, arranjos reservados e se está bloqueado **AGEN-27** (RF-08, AD-005)
3. WHEN a data escolhida não tem nenhum horário THEN the system SHALL dizer que não há horários naquele dia **AGEN-28** (AD-010)
4. WHEN a pessoa `owner` muda as vagas de um horário na data e salva THEN the system SHALL gravar o número só naquela data, sem mudar a semana padrão nem outras datas **AGEN-29** (RF-08, RN-09)
5. IF a pessoa `owner` informa vagas abaixo do que já está reservado, como 5 em um horário com 7 arranjos, THEN the system SHALL recusar a mudança e manter as vagas anteriores **AGEN-30** (RN-08, US-04)
6. WHEN essa recusa acontece THEN the system SHALL mostrar o campo em erro e o alerta de `.specs/features/agenda-e-capacidade/captures/estado-painel-capacidade-menor.png`, com o dia, o horário e a quantidade reservada reais **AGEN-31** (RN-08, AD-005)
7. WHEN a pessoa usa "Bloquear horário" nesse alerta THEN the system SHALL bloquear o horário naquela data, manter as vagas anteriores e retirar o alerta **AGEN-32** (RN-08, US-04)
8. WHEN a pessoa `owner` informa vagas iguais ao que já está reservado THEN the system SHALL aceitar, e o horário fica com 0 vagas livres **AGEN-33** (RN-08)
9. IF uma redução de vagas e uma reserva disputam o mesmo horário no mesmo instante THEN the system SHALL aplicar uma de cada vez e recusar a que deixaria mais arranjos reservados do que vagas **AGEN-34** (RN-03, RN-08)
10. IF as vagas informadas para uma data não são um número inteiro de 1 a 99 THEN the system SHALL recusar a mudança e mostrar o erro no campo **AGEN-76** (AD-024)
11. WHILE a data aberta é anterior a hoje no fuso da loja the system SHALL mostrar horários, vagas e reservas sem nenhum controle de edição **AGEN-77** (AD-024)
12. IF a API recebe um ajuste de vagas, um bloqueio, uma liberação ou uma reabertura de data anterior a hoje no fuso da loja THEN the system SHALL recusar e não alterar nada **AGEN-78** (AD-024)
13. WHEN a página é aberta com uma data válida no endereço, como no "Ver agenda" de `pedidos-do-dia`, THEN the system SHALL abrir a aba "Por data" nessa data **AGEN-83** (RF-08, AD-005)
14. IF a data do endereço não existe ou não pode ser lida THEN the system SHALL abrir a aba "Por data" em hoje, no fuso da loja **AGEN-84**

**Independent Test**: com 7 arranjos reservados em uma sexta das 10h às 12h e 10 vagas, tentar 5 e ver o alerta; tentar 7 e ver a mudança aceita, com a semana padrão ainda em 10.

---

### P1: Ocupar e devolver vagas ⭐ MVP

**User Story**: As a `owner`, I want que cada reserva ocupe as vagas certas, mesmo com muita gente comprando junto so that eu nunca venda mais do que consigo montar.

**Why P1**: É a regra que protege a loja no dia de pico. A operação nasce aqui, e `checkout-e-reserva` a usa ao criar e expirar pedidos. Atende RN-02 a RN-07 e AD-047.

**Acceptance Criteria**:

1. WHEN uma reserva de N arranjos é pedida para um horário em uma data THEN the system SHALL ocupar as N vagas de uma vez, ou nenhuma **AGEN-87** (RN-02)
2. WHEN 50 reservas de 1 arranjo chegam ao mesmo tempo para um horário com 10 vagas e sem registro na data THEN the system SHALL aceitar exatamente 10 e criar um só registro **AGEN-97** (RN-03)
3. IF o horário está bloqueado, em data fechada, sem N vagas livres, dentro da antecedência mínima ou além do limite de dias futuros THEN the system SHALL recusar a reserva sem criar nem mudar registro **AGEN-88** (RN-03 a RN-06)
4. IF o horário não é oferecido na data, porque não existe naquele dia da semana, foi removido e não tem registro nela ou cruza com o registro de outro horário, THEN the system SHALL recusar a reserva sem criar nem mudar registro **AGEN-98** (RN-09, RN-25)
5. IF a data é anterior a hoje no fuso da loja ou o horário já começou THEN the system SHALL recusar a reserva sem criar nem mudar registro **AGEN-99** (RN-04)
6. IF o horário é de outra loja THEN the system SHALL recusar a reserva como a de um horário inexistente e não alterar nada **AGEN-100** (RN-01)
7. WHEN N vagas reservadas são devolvidas THEN the system SHALL diminuir os reservados em N e voltar a aceitar reservas nessas vagas **AGEN-101** (RN-03)
8. IF a devolução é maior do que o total reservado no registro THEN the system SHALL recusá-la e não alterar nada **AGEN-102** (RN-03)
9. WHEN todas as vagas reservadas de um registro são devolvidas THEN the system SHALL manter o registro, e aquele horário naquela data não volta a seguir a semana padrão **AGEN-90** (RN-09, AD-047)

**Independent Test**: com 10 vagas em um sábado, pedir 50 reservas de 1 arranjo ao mesmo tempo e conferir no banco 10 reservados e um registro. Devolver 3 e ver que só mais 3 são aceitas.

---

### P1: Bloquear e liberar um horário ⭐ MVP

**User Story**: As a `owner`, I want parar de vender um horário de uma data so that a equipe dê conta do que já entrou.

**Why P1**: É a saída segura quando a produção aperta. Atende RF-08, RN-06, RN-08 e US-04.

**Acceptance Criteria**:

1. WHEN a pessoa `owner` usa "Bloquear um horário" na aba "Por data" e escolhe a data e o horário THEN the system SHALL bloquear só aquele horário naquela data **AGEN-35** (RF-08)
2. WHILE um horário está bloqueado the system SHALL recusar reservas novas nele **AGEN-36** (RN-06, US-04)
3. WHEN um horário com pedidos é bloqueado THEN the system SHALL manter os pedidos, a situação deles e a contagem de reservados sem mudança **AGEN-37** (RN-06, US-04)
4. The system SHALL listar em "Horários bloqueados" os bloqueios de hoje em diante, em ordem de data, cada um com data, horário e quantos arranjos estão reservados **AGEN-38** (RF-08)
5. WHEN a pessoa `owner` usa "Liberar" em um horário bloqueado THEN the system SHALL retirá-lo da lista e voltar a aceitar reservas até o limite de vagas dele **AGEN-39** (RF-08)
6. IF um bloqueio e uma reserva disputam o mesmo horário no mesmo instante THEN the system SHALL aceitar a reserva só se ela for gravada antes do bloqueio, e nunca depois **AGEN-40** (RN-06)
7. WHEN a pessoa `owner` escolhe bloquear um horário que ainda não tem registro próprio na data THEN the system SHALL dizer, antes da confirmação, que aquele horário naquela data deixa de seguir a semana padrão **AGEN-104** (RN-09, AD-049)
8. WHEN um horário é liberado THEN the system SHALL manter o registro próprio dele naquela data, com as mesmas vagas **AGEN-105** (RN-09, AD-049)

**Independent Test**: bloquear um horário com 9 arranjos reservados, ver que uma reserva nova é recusada, que os 9 continuam e que "Liberar" volta a aceitar reservas.

---

### P1: Fechar e reabrir uma data ⭐ MVP

**User Story**: As a `owner`, I want fechar um dia inteiro so that ninguém compre para um dia em que a loja não funciona.

**Why P1**: Feriados e folgas fazem parte da v1.0 (PRD, seção 5). Atende RF-08 e RN-06.

**Acceptance Criteria**:

1. WHEN a pessoa `owner` usa "Fechar uma data" e escolhe uma data de hoje em diante THEN the system SHALL fechar a data e mostrá-la em "Datas fechadas" **AGEN-41** (RF-08)
2. WHILE uma data está fechada the system SHALL recusar reservas novas em todos os horários dela **AGEN-42** (RN-06)
3. WHEN uma data com pedidos é fechada THEN the system SHALL manter os pedidos ativos e mostrar, na aba "Por data", que a data está fechada e quantos arranjos continuam reservados **AGEN-43** (RN-06)
4. The system SHALL listar em "Datas fechadas" as datas de hoje em diante, em ordem de data, com o motivo quando houver **AGEN-44** (RF-08)
5. WHEN a pessoa `owner` usa "Reabrir" THEN the system SHALL retirar a data da lista e voltar a oferecer os horários dela, exceto os que estavam bloqueados **AGEN-45** (RF-08)
6. IF a pessoa `owner` tenta fechar uma data anterior a hoje no fuso da loja THEN the system SHALL recusar e mostrar o erro no campo da data **AGEN-46** (RF-08)
7. WHEN a mesma data é fechada duas vezes, como em um clique duplo, THEN the system SHALL manter uma só entrada em "Datas fechadas" **AGEN-47**
8. WHEN a pessoa `owner` fecha uma data sem informar motivo THEN the system SHALL aceitar e mostrar só a data na lista **AGEN-79** (AD-024)
9. IF o motivo tem mais de 100 caracteres THEN the system SHALL recusar e mostrar o erro no campo do motivo **AGEN-80** (AD-024)
10. The system SHALL deixar o motivo da data fechada fora de toda resposta pública da vitrine **AGEN-81** (AD-024)
11. IF o fechamento de uma data e uma reserva nela disputam no mesmo instante THEN the system SHALL aceitar a reserva só se ela for gravada antes do fechamento, e nunca depois **AGEN-85** (RN-06)
12. WHEN a data a fechar tem arranjos reservados THEN the system SHALL dizer quantos são e fechar a data só depois da confirmação **AGEN-106** (RN-06, AD-049)

**Independent Test**: fechar uma terça futura com um pedido, ver que ela fica indisponível para comprar e que o pedido continua; reabrir e ver os horários de volta.

---

### P1: Definir a antecedência mínima ⭐ MVP

**User Story**: As a `owner`, I want dizer com quanta antecedência aceito pedidos so that a equipe tenha tempo de preparar.

**Why P1**: Todo cálculo de disponibilidade depende dela. Atende RF-05 (só a antecedência) e RN-04.

**Acceptance Criteria**:

1. WHEN a pessoa `owner` abre "O cliente pode comprar até" THEN the system SHALL oferecer "2 horas antes do horário", "4 horas antes do horário" e "1 dia antes" **AGEN-48** (RF-05, RN-04)
2. WHILE a loja nunca mudou esse valor the system SHALL mostrar "2 horas antes do horário" **AGEN-49** (AD-010)
3. WHEN a pessoa `owner` escolhe outra opção e usa "Salvar agenda" THEN the system SHALL usar o novo valor em toda reserva feita depois disso **AGEN-50** (RN-04)
4. WHEN a antecedência aumenta e já existem pedidos dentro do novo prazo THEN the system SHALL manter esses pedidos sem mudança **AGEN-51** (RN-04)
5. IF a API recebe um valor diferente de 2, 4 ou 24 horas THEN the system SHALL recusar e manter o valor anterior **AGEN-52**
6. WHEN faltam para o início do horário exatamente as horas da antecedência THEN the system SHALL aceitar a reserva, e recusá-la com qualquer tempo a menos **AGEN-96** (RN-04, HORA-07)

**Independent Test**: mudar para 4 horas, salvar e conferir que um horário que começa em 3 horas deixa de aceitar reserva.

---

### P1: Funcionário vê a agenda, e só a da própria loja ⭐ MVP

**User Story**: As a `staff`, I want consultar a agenda so that eu saiba o ritmo do dia sem mudar a configuração.

**Why P1**: É a permissão definida na seção 3 dos requisitos, e o isolamento é critério de sucesso do PRD. Atende RN-01.

**Acceptance Criteria**:

1. WHEN uma pessoa `staff` abre Agenda THEN the system SHALL mostrar as duas abas com horários, vagas, reservas por data, datas fechadas, bloqueios e antecedência mínima **AGEN-53** (Permissões, AD-010)
2. WHILE a pessoa é `staff` the system SHALL esconder "Salvar agenda", "Novo horário", editar e remover horário, "Fechar uma data", "Reabrir", "Bloquear um horário", "Liberar" e a edição de vagas **AGEN-54** (Permissões)
3. IF uma pessoa `staff` envia à API uma mudança de agenda, vagas, bloqueio, data fechada ou antecedência THEN the system SHALL responder 403 e não alterar nada, com a mesma resposta quer o recurso exista ou não **AGEN-55** (Permissões)
4. IF alguém sem sessão válida chama a API da agenda THEN the system SHALL responder 401 e não devolver dado da loja **AGEN-56**
5. IF uma pessoa pede ou altera um horário, um registro de data ou uma data fechada de outra loja THEN the system SHALL responder 404 e não alterar nada **AGEN-57** (RN-01)
6. IF o vínculo da pessoa com a loja foi revogado THEN the system SHALL responder 403 a qualquer chamada da agenda e não devolver dado da loja **AGEN-82** (RN-01)

**Independent Test**: entrar como `staff`, ver as duas abas sem nenhum controle de edição e repetir uma chamada de escrita direto na API para receber 403. Com a pessoa `owner` da loja A, usar o ID de um horário da loja B e receber 404.

---

## Edge Cases

- WHEN o relógio marca 2h UTC de 7 de maio e a loja está em `America/Sao_Paulo` THEN the system SHALL tratar 6 de maio como hoje na aba "Por data" e nas duas listas **AGEN-58** (RNF-10)
- WHEN a loja muda de fuso em Configurações THEN the system SHALL manter os horários com a mesma hora local, como 8h às 10h **AGEN-59**
- WHEN a pessoa que usa o painel está em outro fuso THEN the system SHALL mostrar datas e horários no fuso da loja **AGEN-60**
- WHILE os dados da agenda carregam the system SHALL mostrar o componente de carregamento do design system, sem mostrar uma semana vazia **AGEN-61**
- IF a agenda não carrega THEN the system SHALL dizer que não foi possível carregar e permitir tentar de novo, sem mostrar uma semana vazia **AGEN-62**
- WHEN a janela é mais estreita que a grade THEN the system SHALL permitir rolar a grade na horizontal sem rolar a página inteira **AGEN-63**
- WHEN bloquear, liberar, fechar ou reabrir é repetido sobre algo que já está naquele estado THEN the system SHALL responder com sucesso e não mudar nada **AGEN-64**
- IF a pessoa `owner` ajusta ou bloqueia, em uma data, um horário que não existe naquele dia da semana nem tem registro nela THEN the system SHALL responder 404 e não criar registro **AGEN-65**
- WHEN uma mudança da agenda é gravada ou recusada THEN the system SHALL registrar um log estruturado com ID de correlação, ID da loja e tipo da ação, sem o motivo da data fechada **AGEN-66** (RNF-06)

### Implicit-requirement dimensions

| Dimension | Coverage |
| --- | --- |
| Input validation & bounds | AGEN-12, AGEN-13, AGEN-70, AGEN-76, AGEN-80, AGEN-78, AGEN-46, AGEN-52, AGEN-65, AGEN-88, AGEN-89, AGEN-98, AGEN-99, AGEN-102 |
| Failure / partial-failure states | AGEN-15, AGEN-09, AGEN-62, AGEN-87, AGEN-93 |
| Idempotency / retry / duplicate handling | AGEN-47, AGEN-64 |
| Auth boundaries & rate limits | AGEN-55, AGEN-56, AGEN-82, AGEN-57, AGEN-95, AGEN-100. Limite de tentativas: N/A because a RNF-05 só o exige em login, recuperação de senha e checkout |
| Concurrency / ordering | AGEN-34, AGEN-40, AGEN-85, AGEN-86, AGEN-92, AGEN-97 |
| Data lifecycle / expiry | AGEN-16, AGEN-17, AGEN-72, AGEN-90, AGEN-101, AGEN-105. Exclusão: N/A because pedidos apontam para os registros, que não são apagados |
| Observability | AGEN-66 |
| External-dependency failure | N/A because a agenda não usa serviço externo |
| State-transition integrity | AGEN-36, AGEN-39, AGEN-42, AGEN-45, AGEN-103, AGEN-106 |

---

## Requirement Traceability

| Requirement ID | Story | Phase | Status |
| --- | --- | --- | --- |
| AGEN-01 | P1: Montar a semana padrão | T13, T19 | Verified |
| AGEN-02 | P1: Montar a semana padrão | T11, T16, T20 | Verified |
| AGEN-03 | P1: Montar a semana padrão | T12, T13 | Verified |
| AGEN-04 | P1: Montar a semana padrão | T13 | Verified |
| AGEN-05 | P1: Montar a semana padrão | T3, T12, T14 | Verified |
| AGEN-06 | P1: Montar a semana padrão | T3, T15 | Verified |
| AGEN-07 | P1: Montar a semana padrão | T3, T12, T14 | Verified |
| AGEN-08 | P1: Montar a semana padrão | T7, T16 | Verified |
| AGEN-09 | P1: Montar a semana padrão | T1, T2, T3, T15 | Verified |
| AGEN-10 | P1: Montar a semana padrão | T2, T3 | Verified |
| AGEN-11 | P1: Montar a semana padrão | T2, T3 | Verified |
| AGEN-12 | P1: Montar a semana padrão | T1, T2, T3 | Verified |
| AGEN-13 | P1: Montar a semana padrão | T1, T2, T3, T15 | Verified |
| AGEN-14 | P1: Montar a semana padrão | T13 | Verified |
| AGEN-15 | P1: Montar a semana padrão | T3, T15 | Verified |
| AGEN-16 | P1: Trocar a semana sem mexer no que já foi reservado | T3, T4 | Verified |
| AGEN-17 | P1: Trocar a semana sem mexer no que já foi reservado | T6 | Verified |
| AGEN-18 | P1: Trocar a semana sem mexer no que já foi reservado | T6, T19 | Verified |
| AGEN-19 | P1: Trocar a semana sem mexer no que já foi reservado | T6, T19 | Verified |
| AGEN-20 | P1: Trocar a semana sem mexer no que já foi reservado | T1, T4, T7 | Verified |
| AGEN-21 | P1: Trocar a semana sem mexer no que já foi reservado | T3 | Verified |
| AGEN-22 | P1: Trocar a semana sem mexer no que já foi reservado | T6, T15, T19 | Verified |
| AGEN-23 | P1: Trocar a semana sem mexer no que já foi reservado | T6, T15 | Verified |
| AGEN-24 | P1: Trocar a semana sem mexer no que já foi reservado | T15 | Verified |
| AGEN-25 | P1: Trocar a semana sem mexer no que já foi reservado | T6 | Verified |
| AGEN-26 | P1: Ajustar as vagas de um dia | T7, T16 | Verified |
| AGEN-27 | P1: Ajustar as vagas de um dia | T7, T16 | Verified |
| AGEN-28 | P1: Ajustar as vagas de um dia | T7, T16 | Verified |
| AGEN-29 | P1: Ajustar as vagas de um dia | T7, T16 | Verified |
| AGEN-30 | P1: Ajustar as vagas de um dia | T1, T7 | Verified |
| AGEN-31 | P1: Ajustar as vagas de um dia | T7, T16 | Verified |
| AGEN-32 | P1: Ajustar as vagas de um dia | T8, T16, T19 | Verified |
| AGEN-33 | P1: Ajustar as vagas de um dia | T4, T7 | Verified |
| AGEN-34 | P1: Ajustar as vagas de um dia | T7 | Verified |
| AGEN-35 | P1: Bloquear e liberar um horário | T8, T17 | Verified |
| AGEN-36 | P1: Bloquear e liberar um horário | T4, T8 | Verified |
| AGEN-37 | P1: Bloquear e liberar um horário | T8 | Verified |
| AGEN-38 | P1: Bloquear e liberar um horário | T8, T17 | Verified |
| AGEN-39 | P1: Bloquear e liberar um horário | T8, T17 | Verified |
| AGEN-40 | P1: Bloquear e liberar um horário | T8, T10 | Verified |
| AGEN-41 | P1: Fechar e reabrir uma data | T9, T17 | Verified |
| AGEN-42 | P1: Fechar e reabrir uma data | T4, T9 | Verified |
| AGEN-43 | P1: Fechar e reabrir uma data | T9, T16, T19 | Verified |
| AGEN-44 | P1: Fechar e reabrir uma data | T9, T17 | Verified |
| AGEN-45 | P1: Fechar e reabrir uma data | T9, T17, T19 | Verified |
| AGEN-46 | P1: Fechar e reabrir uma data | T2, T9, T17 | Verified |
| AGEN-47 | P1: Fechar e reabrir uma data | T9 | Verified |
| AGEN-48 | P1: Definir a antecedência mínima | T13 | Verified |
| AGEN-49 | P1: Definir a antecedência mínima | T3, T13 | Verified |
| AGEN-50 | P1: Definir a antecedência mínima | T3, T4, T15 | Verified |
| AGEN-51 | P1: Definir a antecedência mínima | T10 | Verified |
| AGEN-52 | P1: Definir a antecedência mínima | T1, T3 | Verified |
| AGEN-53 | P1: Funcionário vê a agenda, e só a da própria loja | T3, T7, T18 | Verified |
| AGEN-54 | P1: Funcionário vê a agenda, e só a da própria loja | T18 | Verified |
| AGEN-55 | P1: Funcionário vê a agenda, e só a da própria loja | T3, T7, T8, T9, T10 | Verified |
| AGEN-56 | P1: Funcionário vê a agenda, e só a da própria loja | T3, T10 | Verified |
| AGEN-57 | P1: Funcionário vê a agenda, e só a da própria loja | T1, T3, T7, T8, T9, T10 | Verified |
| AGEN-58 | Edge Cases | T2 | Verified |
| AGEN-59 | Edge Cases | T3 | Verified |
| AGEN-60 | Edge Cases | T7, T12, T16 | Verified |
| AGEN-61 | Edge Cases | T13 | Verified |
| AGEN-62 | Edge Cases | T13 | Verified |
| AGEN-63 | Edge Cases | T13, T20 | Verified |
| AGEN-64 | Edge Cases | T3, T8, T9 | Verified |
| AGEN-65 | Edge Cases | T7, T8, T16 | Verified |
| AGEN-66 | Edge Cases | T10 | Verified |
| AGEN-67 | P1: Montar a semana padrão | T14 | Verified |
| AGEN-68 | P1: Montar a semana padrão | T14 | Verified |
| AGEN-69 | P1: Montar a semana padrão | T3, T14 | Verified |
| AGEN-70 | P1: Montar a semana padrão | T14 | Verified |
| AGEN-71 | P1: Montar a semana padrão | T13 | Verified |
| AGEN-72 | P1: Trocar a semana sem mexer no que já foi reservado | T6 | Verified |
| AGEN-73 | P1: Trocar a semana sem mexer no que já foi reservado | T6 | Verified |
| AGEN-74 | P1: Trocar a semana sem mexer no que já foi reservado | T6, T15 | Verified |
| AGEN-75 | P1: Trocar a semana sem mexer no que já foi reservado | T16, T19 | Verified |
| AGEN-76 | P1: Ajustar as vagas de um dia | T7, T16 | Verified |
| AGEN-77 | P1: Ajustar as vagas de um dia | T7, T16 | Verified |
| AGEN-78 | P1: Ajustar as vagas de um dia | T7, T8, T9 | Verified |
| AGEN-79 | P1: Fechar e reabrir uma data | T9, T17 | Verified |
| AGEN-80 | P1: Fechar e reabrir uma data | T1, T9, T17 | Verified |
| AGEN-81 | P1: Fechar e reabrir uma data | T9 | Pending |
| AGEN-82 | P1: Funcionário vê a agenda, e só a da própria loja | T3, T7, T10 | Verified |
| AGEN-83 | P1: Ajustar as vagas de um dia | T16 | Verified |
| AGEN-84 | P1: Ajustar as vagas de um dia | T16 | Verified |
| AGEN-85 | P1: Fechar e reabrir uma data | T9 | Verified |
| AGEN-86 | P1: Trocar a semana sem mexer no que já foi reservado | T10 | Verified |
| AGEN-87 | P1: Ocupar e devolver vagas | T4 | Verified |
| AGEN-88 | P1: Ocupar e devolver vagas | T4 | Verified |
| AGEN-89 | P1: Montar a semana padrão | T2, T3, T14 | Verified |
| AGEN-90 | P1: Ocupar e devolver vagas | T5 | Verified |
| AGEN-91 | P1: Montar a semana padrão | T2, T3, T14 | Verified |
| AGEN-92 | P1: Montar a semana padrão | T3 | Verified |
| AGEN-93 | P1: Montar a semana padrão | T3 | Verified |
| AGEN-94 | P1: Montar a semana padrão | T16 | Verified |
| AGEN-95 | P1: Montar a semana padrão | T3 | Verified |
| AGEN-96 | P1: Definir a antecedência mínima | T4 | Verified |
| AGEN-97 | P1: Ocupar e devolver vagas | T4 | Verified |
| AGEN-98 | P1: Ocupar e devolver vagas | T4 | Verified |
| AGEN-99 | P1: Ocupar e devolver vagas | T4 | Verified |
| AGEN-100 | P1: Ocupar e devolver vagas | T4, T10 | Verified |
| AGEN-101 | P1: Ocupar e devolver vagas | T5 | Verified |
| AGEN-102 | P1: Ocupar e devolver vagas | T5 | Verified |
| AGEN-103 | P1: Trocar a semana sem mexer no que já foi reservado | T6 | Verified |
| AGEN-104 | P1: Bloquear e liberar um horário | T17 | Verified |
| AGEN-105 | P1: Bloquear e liberar um horário | T8 | Verified |
| AGEN-106 | P1: Fechar e reabrir uma data | T9, T17 | Verified |

**Coverage:** 106 total, 106 mapped to tasks, 0 unmapped.

---

## Differences from the source

| Source shows | Product shows | Confirmed |
| --- | --- | --- |
| Nenhum aviso ao bloquear nem confirmação ao fechar uma data com pedidos | Aviso de que o horário deixa de seguir a semana, e confirmação com a quantidade reservada | y - AD-049 |
| Uma tela só, com grade, datas fechadas, bloqueios e antecedência (`painel-05-agenda`) | Duas abas: "Semana padrão", com a grade e a antecedência, e "Por data", com datas fechadas e bloqueios | y - AD-005 |
| Quantidade de reservados sob cada vaga da semana ("3 reserv.") nas duas capturas | Nenhum número de reservas na semana. As reservas aparecem na aba "Por data" | y - AD-005 |
| Nenhum aviso ao salvar | Aviso com quantas datas mantêm a agenda atual | y - AD-005 |
| Nenhuma lista de datas ao salvar | O aviso lista as datas, com link para "Por data" | y - AD-024 (item 46) |
| Grade sem controle para criar, editar ou remover horário | Botão "Novo horário", com editar e remover na grade | y - AD-020 |
| "Depois disso, o horário some da vitrine." | "Depois disso, o horário aparece como encerrado na vitrine.", porque o horário fica riscado com "Prazo encerrado" | y - AD-024 (item 18) |
| Menu com "Marina Lopes, dona" e sem saída | "Dona ou dono" ou "Funcionária ou funcionário", e o botão "Sair". O menu é de `cadastro-e-login` | y - AD-024 (itens 1 e 2) |
| Erro e alerta dentro da grade da semana (`estado-painel-capacidade-menor`) | O mesmo erro e o mesmo alerta no horário da data aberta em "Por data" | y - AD-005 |

## Sources

- `docs/product/REQUIREMENTS.md` - RF-05 (antecedência), RF-07, RF-08, RN-01 a RN-09, RN-24, RN-25, permissões e valores iniciais
- `docs/product/USER_STORIES.md` - US-04
- `docs/architecture/DATABASE_DESIGN.md`, seções 4, 5 e 7, e ADR 0004 - registro por data, restrições e ordem das travas
- `.specs/STATE.md` - AD-004, AD-005, AD-010, AD-020, AD-021, AD-024, AD-047, AD-049
- `docs/design/telas/painel-05-agenda.html` - as opções da antecedência mínima e a rolagem da grade
- ![painel-05-agenda](captures/painel-05-agenda.png) - binding - tela Agenda em 1280 px de largura, com grade, datas fechadas, bloqueios e antecedência
- ![estado-painel-capacidade-menor](captures/estado-painel-capacidade-menor.png) - binding - campo em erro e alerta quando as vagas ficam abaixo do reservado

---

## Success Criteria

- [ ] A pessoa `owner` monta uma semana de 5 dias com 4 horários e vê os números na aba "Por data" sem outra configuração.
- [ ] Em testes com reduções de vagas, bloqueios e reservas simultâneos, nenhum horário termina com mais arranjos reservados do que vagas.
- [ ] Os cinco critérios da US-04 têm teste automatizado passando.
- [ ] Todo recurso da agenda tem teste de acesso cruzado que recebe 404.
- [ ] O axe não aponta falha de nível AA nas duas abas (RNF-07).
