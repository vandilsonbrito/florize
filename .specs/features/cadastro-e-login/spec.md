# Cadastro e login Specification

**Approved**: 2026-12-24 - user: "aprovo as três specs, com as 13 escolhas"

## Problem Statement

Hoje não existe como uma floricultura entrar no Florize. A dona ou o dono precisa criar a loja e a própria conta, entrar com segurança e ver só o que pertence à sua loja. Mostrar dados de uma loja para outra é a pior falha possível do produto (ADR 0003), então o mecanismo que separa as lojas nasce aqui e é usado por todas as outras specs.

## Goals

- [ ] Uma pessoa cria a loja e chega ao painel como `owner` em um único envio de formulário.
- [ ] Nenhuma requisição lê ou altera dados de outra loja, provado por testes de acesso cruzado.
- [ ] Sair, perder o vínculo ou mudar de papel vale na requisição seguinte.

## Out of Scope

| Feature | Reason |
| --- | --- |
| Convites, remoção de funcionário, "Esqueci a senha" depois do clique | São da spec `equipe-e-senha` |
| Editar dados da loja, publicar e despublicar | É da spec `configuracao-da-loja` |
| Conteúdo de Pedidos, Produtos, Agenda e Áreas de entrega | Cada área tem a sua spec; aqui só existem o menu e o controle de acesso |
| Confirmar o e-mail no cadastro | Fora da v1.0, com o risco aceito (AD-019). É obrigatório antes de qualquer uso com pessoas reais |
| Página de apresentação em `/` | O endereço raiz leva a `/entrar` (AD-024) |
| Apagar sessões vencidas do banco | O prazo é definido antes de qualquer uso real (AD-024) |
| Escolher ou trocar de loja | Uma conta tem no máximo um vínculo ativo na v1.0 (AD-006, RN-22) |
| Trocar senha, nome ou e-mail da conta dentro do painel | Nenhum requisito pede |
| Login social, segundo fator, conta de cliente | Fora da v1.0 (ADR 0006, PRD) |
| Limite de tentativas compartilhado entre instâncias da api | A v1.0 roda uma instância, com contador em memória (System Design, seção 10) |
| Usuários de banco separados e verificação de tabelas sem RLS no CI | São da spec `fundacao` |

---

## Assumptions & Open Questions

Linha com `y`: resposta do usuário, com a AD. Linha com `n`: padrão menor escolhido aqui, para o usuário corrigir ao revisar.

| Assumption / decision | Chosen default | Rationale | Confirmed? |
| --- | --- | --- | --- |
| Confirmar o e-mail no cadastro | Não confirma na v1.0. A confirmação é obrigatória antes de qualquer uso com pessoas reais | Risco aceito: alguém pode cadastrar o e-mail de outra pessoa e impedi-la de aceitar convites (RN-22) | y - AD-019 |
| Conta sem loja ativa | Entra e vê uma página que explica, com "Cadastrar minha loja" e "Sair" | A pessoa entende o que houve e tem um caminho | y - AD-024 (item 24) |
| Cadastro com e-mail que já tem conta | Erro no campo, sugerindo entrar ou recuperar a senha | É claro. Em troca, revela que o e-mail tem conta | y - AD-024 (item 25) |
| Palavras para o papel | "Dona ou dono" e "Funcionária ou funcionário" | O sistema não guarda gênero | y - AD-024 (item 1) |
| Controle para sair | Botão "Sair" no menu, junto do nome da loja e da pessoa | O RF-02 exige sair, e nenhuma tela desenhava o controle | y - AD-024 (item 2) |
| Endereço raiz `/` | Leva a `/entrar` | A v1.0 não tem página de apresentação | y - AD-024 (item 21) |
| Contagem do limite de login | Combinação de e-mail e IP | Um estranho não bloqueia a dona, e um erro não bloqueia a loja inteira | y - AD-024 (item 30) |
| Limites de entrada | Nomes até 80, e-mail até 254, senha até 128. Endereço da loja online de 3 a 50, com letras minúsculas de a a z, números e hífen | Todo campo tem um máximo testável | y - AD-024 (item 31) |
| Prazo para apagar do banco sessões, tokens, convites e mensagens concluídas | Nada é apagado por tempo nesta versão; o prazo é definido antes de qualquer uso real | A demonstração usa dados fictícios | y - AD-024 (item 32) |
| Loja nova de quem já tem conta | A pessoa já entrou, então informa só o nome e o endereço da loja; a conta é a mesma | Sem isso, "Cadastrar minha loja" esbarraria no erro de e-mail já usado | y - aprovado com a spec |
| Abrir `/entrar` já conectado | Leva a `/painel/pedidos` | Evita pedir login a quem já entrou | y - aprovado com a spec |
| Frases que nenhuma captura mostra | As frases entre aspas fora das capturas e das ADs são propostas, no tom do design system | Os documentos definem o tom, não o texto | y - aprovado com a spec |
| Página de uma área cuja spec ainda não foi entregue | Mostra o menu e o título da área, sem conteúdo | A etapa 2 vem antes de Pedidos, Produtos e Agenda | y - aprovado com a spec |
| `estado-painel-sem-permissao` não mostra o menu | A captura é o recorte do conteúdo; o menu continua na página | Todas as imagens `estado-painel-*` são recortes assim | y - aprovado com a spec |

**Open questions:** none - all resolved or logged above

### Implicit dimensions

| Dimension | Where it lands |
| --- | --- |
| Input validation & bounds | AUTH-06, AUTH-08, AUTH-53, AUTH-54, AUTH-60, AUTH-61 |
| Failure / partial-failure states | AUTH-10, AUTH-22, AUTH-56 |
| Idempotency / retry / duplicate handling | AUTH-09, AUTH-11, AUTH-62 |
| Auth boundaries & rate limits | AUTH-17 a AUTH-20, AUTH-32, AUTH-49, AUTH-65, AUTH-70. Limite no cadastro N/A because o RNF-05 cobre só login, recuperação de senha e checkout |
| Concurrency / ordering | AUTH-09, AUTH-55, AUTH-62, AUTH-71 |
| Data lifecycle / expiry | AUTH-25, AUTH-26; apagar do banco fica para antes de uso real (AD-024) |
| Observability | AUTH-57, AUTH-58 |
| External-dependency failure | N/A because esta feature só depende do PostgreSQL, coberto em AUTH-56 |
| State-transition integrity | AUTH-28, AUTH-43, AUTH-44, AUTH-69 |

---

## User Stories

### P1: Cadastrar minha loja ⭐ MVP

**User Story**: As a dona ou dono de floricultura, I want cadastrar minha loja so that eu comece a configurar a venda online.

**Why P1**: Sem loja e conta, nada mais funciona. Atende RF-01, US-01, RN-01, RN-22, RNF-04, AD-007, AD-010, AD-019 e AD-024.

**Acceptance Criteria**:
1. WHEN uma pessoa sem sessão abre `/cadastro` THEN o sistema SHALL mostrar o formulário de `captures/painel-01b-cadastro.png` com todos os campos vazios (AUTH-01)
2. WHEN a pessoa digita em "Endereço da loja online" THEN o sistema SHALL mostrar abaixo do campo "É o final do link da vitrine: /loja/" seguido do valor digitado (AUTH-02)
3. WHEN a pessoa usa "Criar loja" com dados válidos, endereço livre e e-mail sem conta THEN o sistema SHALL criar a loja, a conta e um vínculo ativo `owner` entre as duas (AUTH-03)
4. WHEN uma loja é criada THEN o sistema SHALL gravar fuso `America/Sao_Paulo`, antecedência mínima de 2 horas, limite de 30 dias futuros, retirada ligada, não publicada e sem telefone (AUTH-04)
5. WHEN a loja é criada THEN o sistema SHALL abrir a sessão da pessoa e levá-la a `/painel/agenda`, como na tela de origem, sem pedir login (AUTH-05)
6. IF um campo está vazio, o e-mail está malformado ou a senha tem menos de 10 caracteres THEN o sistema SHALL responder 422, mostrar o erro abaixo de cada campo inválido e não criar nada (AUTH-06)
7. IF o endereço da loja já está em uso THEN o sistema SHALL responder 409, mostrar o erro no campo "Endereço da loja online", manter os outros campos preenchidos e não criar nada (AUTH-07)
8. WHEN a pessoa informa o e-mail com letras maiúsculas ou espaços nas pontas THEN o sistema SHALL gravá-lo em minúsculas e sem esses espaços (AUTH-08)
9. WHEN dois cadastros com o mesmo endereço de loja chegam ao mesmo tempo THEN o sistema SHALL criar exatamente uma loja e responder ao outro com o erro de endereço em uso (AUTH-09)
10. IF a gravação falha antes de terminar THEN o sistema SHALL deixar o banco sem loja, conta nem vínculo desse cadastro (AUTH-10)
11. WHILE o cadastro está sendo enviado o sistema SHALL mostrar "Salvando" no botão e ignorar novos cliques nele (AUTH-11)
12. The system SHALL guardar a senha só como hash Argon2id e nunca devolvê-la, nem o hash, em uma resposta (AUTH-12)
13. WHEN a pessoa usa "Já tenho conta" THEN o sistema SHALL abrir `/entrar` (AUTH-13)
14. IF o e-mail já tem conta THEN o sistema SHALL responder 409, mostrar no campo "Já existe uma conta com este e-mail." com caminhos para entrar e para recuperar a senha, e não criar nada (AUTH-59)
15. IF o nome da loja ou da pessoa passa de 80 caracteres, o e-mail de 254 ou a senha de 128 THEN o sistema SHALL responder 422 com o erro no campo e não criar nada (AUTH-60)
16. IF o endereço da loja tem menos de 3 ou mais de 50 caracteres, ou algo além de letras minúsculas de a a z, números e hífen, THEN o sistema SHALL responder 422 com o erro no campo e não criar nada (AUTH-61)
17. WHEN dois cadastros com o mesmo e-mail chegam ao mesmo tempo THEN o sistema SHALL criar exatamente uma conta e uma loja, e responder ao outro com o erro de e-mail já usado (AUTH-62)

**Independent Test**: Em um banco vazio, criar uma loja pela tela, ver o painel como `owner` e conferir os valores iniciais no banco. Repetir com o mesmo endereço e ver o erro no campo.

---

### P1: Entrar no painel ⭐ MVP

**User Story**: As a pessoa da equipe, I want entrar com e-mail e senha so that eu acesse a minha loja.

**Why P1**: É a porta do painel. Atende RF-02, RN-22, RNF-04, RNF-05, AD-007 e AD-024.

**Acceptance Criteria**:
1. WHEN uma pessoa sem sessão abre `/entrar` THEN o sistema SHALL mostrar a tela de `captures/painel-01a-login.png` com os campos vazios (AUTH-14)
2. WHEN a pessoa usa "Entrar" com e-mail e senha corretos de uma conta com vínculo ativo THEN o sistema SHALL abrir uma sessão e levá-la a `/painel/pedidos` (AUTH-15)
3. IF o e-mail não tem conta ou a senha está errada THEN o sistema SHALL responder 401 com a mesma mensagem nos dois casos, "E-mail ou senha incorretos.", sem abrir sessão (AUTH-16)
4. WHILE há 5 erros nos últimos 15 minutos para a mesma combinação de e-mail e IP, WHEN chega outra tentativa dela, mesmo com a senha certa, o sistema SHALL responder 429 sem abrir sessão (AUTH-17)
5. WHEN o erro mais antigo da contagem completa 15 minutos THEN o sistema SHALL voltar a aceitar a senha certa (AUTH-18)
6. WHEN o login é recusado pelo limite THEN o sistema SHALL informar em quantos minutos a pessoa pode tentar de novo (AUTH-19)
7. The system SHALL aplicar o mesmo limite e a mesma resposta a e-mails com e sem conta (AUTH-20)
8. WHEN a pessoa usa "Cadastrar minha loja" THEN o sistema SHALL abrir `/cadastro` (AUTH-21)
9. IF a api não responde THEN o sistema SHALL manter o e-mail digitado e mostrar um erro que convida a tentar de novo (AUTH-22)
10. WHEN a pessoa usa "Esqueci a senha" THEN o sistema SHALL abrir `/recuperar-senha`, da spec `equipe-e-senha` (AUTH-23)
11. WHILE uma combinação de e-mail e IP está no limite o sistema SHALL continuar aceitando o mesmo e-mail por outro IP e outros e-mails pelo mesmo IP (AUTH-70)
12. WHEN uma conta sem vínculo ativo entra com a senha certa THEN o sistema SHALL abrir a sessão e mostrar uma página que explica que a conta não participa de nenhuma loja, com "Cadastrar minha loja" e "Sair" (AUTH-63)
13. WHEN essa pessoa cadastra uma loja por essa página THEN o sistema SHALL pedir só o nome e o endereço da loja e criar o vínculo `owner` com a conta que ela já tem (AUTH-64)
14. IF uma conta com vínculo ativo pede à api para criar outra loja THEN o sistema SHALL responder 409 e não criar nada (AUTH-65)
15. WHEN alguém abre o endereço raiz `/` THEN o sistema SHALL levar a `/entrar` (AUTH-66)
16. WHEN uma pessoa com sessão válida e vínculo ativo abre `/entrar` THEN o sistema SHALL levá-la a `/painel/pedidos` (AUTH-67)

**Independent Test**: Entrar com uma conta existente, errar a senha 5 vezes e ver a sexta tentativa, com a senha certa, ser recusada; avançar o relógio 15 minutos e entrar.

---

### P1: Manter a sessão e sair ⭐ MVP

**User Story**: As a pessoa da equipe, I want continuar conectada enquanto trabalho e poder sair so that eu não digite a senha o dia todo nem deixe a conta aberta.

**Why P1**: O RF-02 inclui os três atos: entrar, manter e sair. Segue o ADR 0006.

**Acceptance Criteria**:
1. WHEN uma sessão é aberta THEN o sistema SHALL enviar um token aleatório de 256 bits em cookie `HttpOnly`, `Secure` e `SameSite=Lax`, e gravar no banco só o hash dele (AUTH-24)
2. IF a sessão passou 7 dias sem uso THEN o sistema SHALL tratá-la como encerrada e responder 401 (AUTH-25)
3. IF a sessão completou 30 dias desde o login THEN o sistema SHALL responder 401, mesmo que ela esteja em uso (AUTH-26)
4. WHILE a sessão está em uso o sistema SHALL atualizar o registro de último uso no máximo uma vez por hora (AUTH-27)
5. WHEN a pessoa usa "Sair" THEN o sistema SHALL apagar a sessão do banco, remover o cookie e abrir `/entrar` (AUTH-28)
6. IF uma requisição usa o token de uma sessão da qual a pessoa saiu THEN o sistema SHALL responder 401 (AUTH-29)
7. WHEN a pessoa sai em um aparelho THEN o sistema SHALL manter as sessões dela em outros aparelhos (AUTH-30)
8. IF alguém sem sessão válida abre um endereço que começa com `/painel` THEN o sistema SHALL levar a `/entrar` sem mostrar dado da loja (AUTH-31)
9. IF uma requisição de escrita chega sem `Origin` ou com `Origin` de outro domínio THEN o sistema SHALL responder 403 e não alterar nada (AUTH-32)
10. IF a sessão termina com uma página do painel aberta THEN o sistema SHALL, na próxima ação, levar a `/entrar` e avisar que a sessão terminou (AUTH-33)

**Independent Test**: Entrar em dois navegadores, sair em um e ver que o outro continua. Com o relógio controlado, conferir os limites de 7 e de 30 dias.

---

### P1: Separar os dados de cada loja ⭐ MVP

**User Story**: As a dona ou dono, I want que só a minha equipe veja os dados da minha loja so that eu confie meus pedidos e clientes ao Florize.

**Why P1**: É a RN-01 e o contrato que todas as outras specs usam. Segue o ADR 0003 e a seção 6 do System Design.

**Acceptance Criteria**:
1. WHEN chega uma requisição do painel THEN o sistema SHALL definir a loja só pelo vínculo ativo da pessoa da sessão (AUTH-34)
2. IF o corpo, a query ou um cabeçalho traz o identificador de uma loja THEN o sistema SHALL ignorá-lo e continuar na loja do vínculo (AUTH-35)
3. IF a requisição pede um recurso de outra loja THEN o sistema SHALL responder 404 com o mesmo corpo usado para um recurso que não existe (AUTH-36)
4. IF a requisição tenta alterar um recurso de outra loja THEN o sistema SHALL responder 404 e deixar o recurso igual (AUTH-37)
5. IF uma consulta a uma tabela da loja roda sem loja definida THEN o banco SHALL devolver zero linhas (AUTH-38)
6. WHEN a mesma conexão com o banco atende uma loja e depois outra THEN o sistema SHALL devolver à segunda só as linhas dela (AUTH-39)
7. IF uma escrita traz um `tenant_id` diferente da loja definida na transação THEN o banco SHALL recusá-la (AUTH-40)
8. IF um registro de uma loja tenta apontar para um registro de outra THEN o banco SHALL recusá-lo pela chave estrangeira composta (AUTH-41)
9. WHEN chega uma requisição pública com o endereço de uma loja THEN o sistema SHALL definir a loja por esse endereço, e responder 404 com o mesmo corpo se ele não existe ou se a loja não está publicada (AUTH-42)
10. WHEN o papel de uma pessoa muda THEN o sistema SHALL aplicar o papel novo na requisição seguinte, sem novo login (AUTH-43)
11. IF o vínculo da pessoa foi revogado THEN o sistema SHALL responder 403 à requisição seguinte, sem devolver nem alterar dados da loja (AUTH-44)
12. WHEN o worker executa uma tarefa de uma loja THEN o sistema SHALL definir a loja pelo registro da própria tarefa (AUTH-45)

**Independent Test**: Com duas lojas e uma tabela com RLS usada só nos testes, pedir e alterar pela loja A um recurso da loja B e receber 404; consultar sem loja definida e receber zero linhas.

---

### P1: Ver o painel conforme o papel ⭐ MVP

**User Story**: As a pessoa da equipe, I want ver no painel só o que posso usar so that eu não me perca nem mexa no que não devo.

**Why P1**: Todas as telas do painel usam esta estrutura. Atende RF-02, a tabela de permissões dos requisitos e a AD-024.

**Acceptance Criteria**:
1. WHILE a pessoa é `owner` o menu do painel SHALL mostrar, nesta ordem, "Pedidos", "Produtos", "Agenda", "Áreas de entrega", "Equipe" e "Configurações" (AUTH-46)
2. WHILE a pessoa é `staff` o menu do painel SHALL mostrar só "Pedidos", "Produtos" e "Agenda" (AUTH-47)
3. WHEN um `staff` abre `/painel/equipe`, `/painel/configuracoes`, `/painel/areas` ou o formulário de produto THEN o sistema SHALL mostrar o estado de `captures/estado-painel-sem-permissao.png` com o título "Só a dona ou o dono pode abrir" seguido do nome da área, e o texto "Você entrou como funcionária ou funcionário. Peça a" seguido do primeiro nome da pessoa `owner` e de "para fazer a mudança." (AUTH-48)
4. IF um `staff` chama na api uma operação só de `owner` THEN o sistema SHALL responder 403 sem alterar nada, com a mesma resposta quer o recurso exista ou não (AUTH-49)
5. WHEN a pessoa usa "Voltar aos pedidos" THEN o sistema SHALL abrir `/painel/pedidos` (AUTH-50)
6. The system SHALL mostrar no menu o nome da loja, o nome da pessoa e o papel dela, "dona ou dono" ou "funcionária ou funcionário", e marcar a página atual com `aria-current="page"` (AUTH-51)
7. The system SHALL manter as telas de entrar, de cadastro e o menu utilizáveis de 320 px a 960 px de largura, sem rolagem horizontal da página, só com o teclado e sem violação WCAG 2.2 AA no axe (AUTH-52)
8. The system SHALL mostrar o botão "Sair" no menu de todas as páginas do painel, junto do nome da loja e da pessoa (AUTH-68)
9. WHEN uma pessoa com sessão válida e sem vínculo ativo abre um endereço que começa com `/painel` THEN o sistema SHALL mostrar a página da AUTH-63, sem dados da loja (AUTH-69)

**Independent Test**: Entrar como `owner` e como `staff`, comparar os menus, abrir `/painel/equipe` como `staff` e chamar a operação direto na api.

---

## Edge Cases

- WHEN a senha tem exatamente 10 caracteres THEN o sistema SHALL aceitá-la (AUTH-53)
- WHEN a senha contém espaços, inclusive nas pontas THEN o sistema SHALL guardá-la e compará-la sem removê-los (AUTH-54)
- WHEN a mesma conta entra em dois aparelhos ao mesmo tempo THEN o sistema SHALL abrir duas sessões independentes (AUTH-55)
- IF o banco está fora do ar THEN o sistema SHALL responder 503 ao login e ao cadastro, sem mensagem técnica na tela (AUTH-56)
- WHEN um login é recusado por senha ou por limite THEN o sistema SHALL registrar o motivo em log com o ID de correlação (AUTH-57)
- The system SHALL manter e-mail, nome, senha e token de sessão fora dos logs (AUTH-58)
- WHEN a mesma conta sem loja ativa cria uma loja e aceita um convite ao mesmo tempo THEN o sistema SHALL deixar exatamente um vínculo ativo (AUTH-71)

---

## Contract for Other Specs

| O que as outras specs podem contar | Regra |
| --- | --- |
| De onde vem a loja | Painel: vínculo ativo. Vitrine: endereço da loja. Worker: registro da tarefa ou, no pagamento, mapa de checkouts. Nunca do corpo, da query ou de cabeçalho |
| Sem sessão válida | 401 |
| Vínculo revogado ou papel insuficiente | 403. O papel é conferido antes de procurar o recurso |
| Limite de tentativas atingido | 429 |
| Recurso de outra loja ou inexistente | 404, com corpo idêntico |
| Loja inexistente ou não publicada, na vitrine | 404, com corpo idêntico |
| Papel | Lido do banco a cada requisição; valores `owner` e `staff` |
| Autoria | O usuário atual fica disponível para registrar quem fez cada mudança (RN-17) |
| Obrigação de cada spec | Toda tabela de loja tem `tenant_id`, RLS com `FORCE` e chave composta; todo recurso de loja tem teste de acesso cruzado |

---

## Requirement Traceability

| Requirement ID | Story | Phase | Status |
| --- | --- | --- | --- |
| AUTH-01 | P1: Cadastrar minha loja | T23 | Implementing |
| AUTH-02 | P1: Cadastrar minha loja | T23 | Implementing |
| AUTH-03 | P1: Cadastrar minha loja | T16, T29, T32 | Implementing |
| AUTH-04 | P1: Cadastrar minha loja | T2, T16, T29 | Implementing |
| AUTH-05 | P1: Cadastrar minha loja | T23, T29, T32 | Implementing |
| AUTH-06 | P1: Cadastrar minha loja | T4, T23, T29 | Implementing |
| AUTH-07 | P1: Cadastrar minha loja | T23, T29 | Implementing |
| AUTH-08 | P1: Cadastrar minha loja | T11, T29 | Implementing |
| AUTH-09 | P1: Cadastrar minha loja | T29 | Implementing |
| AUTH-10 | P1: Cadastrar minha loja | T29 | Implementing |
| AUTH-11 | P1: Cadastrar minha loja | T23 | Implementing |
| AUTH-12 | P1: Cadastrar minha loja | T9, T11, T29 | Implementing |
| AUTH-13 | P1: Cadastrar minha loja | T23 | Implementing |
| AUTH-14 | P1: Entrar no painel | T21 | Implementing |
| AUTH-15 | P1: Entrar no painel | T13, T21, T32 | Implementing |
| AUTH-16 | P1: Entrar no painel | T13, T21 | Implementing |
| AUTH-17 | P1: Entrar no painel | T10, T13 | Implementing |
| AUTH-18 | P1: Entrar no painel | T10, T13 | Implementing |
| AUTH-19 | P1: Entrar no painel | T10, T13, T19, T21 | Implementing |
| AUTH-20 | P1: Entrar no painel | T13 | Implementing |
| AUTH-21 | P1: Entrar no painel | T21 | Implementing |
| AUTH-22 | P1: Entrar no painel | T19, T21 | Implementing |
| AUTH-23 | P1: Entrar no painel | T21 | Implementing |
| AUTH-24 | P1: Manter a sessão e sair | T2, T12, T18, T34 | Implementing |
| AUTH-25 | P1: Manter a sessão e sair | T12 | Implementing |
| AUTH-26 | P1: Manter a sessão e sair | T12 | Implementing |
| AUTH-27 | P1: Manter a sessão e sair | T12 | Implementing |
| AUTH-28 | P1: Manter a sessão e sair | T14, T24, T32 | Implementing |
| AUTH-29 | P1: Manter a sessão e sair | T12, T14 | Implementing |
| AUTH-30 | P1: Manter a sessão e sair | T12, T14 | Implementing |
| AUTH-31 | P1: Manter a sessão e sair | T20 | Implementing |
| AUTH-32 | P1: Manter a sessão e sair | T1, T6, T18, T34 | Implementing |
| AUTH-33 | P1: Manter a sessão e sair | T20, T21, T32 | Implementing |
| AUTH-34 | P1: Separar os dados de cada loja | T17, T27 | Implementing |
| AUTH-35 | P1: Separar os dados de cada loja | T4, T27 | Implementing |
| AUTH-36 | P1: Separar os dados de cada loja | T3, T28 | Implementing |
| AUTH-37 | P1: Separar os dados de cada loja | T28 | Implementing |
| AUTH-38 | P1: Separar os dados de cada loja | T5, T15 | Implementing |
| AUTH-39 | P1: Separar os dados de cada loja | T15 | Implementing |
| AUTH-40 | P1: Separar os dados de cada loja | T15 | Implementing |
| AUTH-41 | P1: Separar os dados de cada loja | T15 | Implementing |
| AUTH-42 | P1: Separar os dados de cada loja | T3, T16, T28 | Implementing |
| AUTH-43 | P1: Separar os dados de cada loja | T17, T27 | Implementing |
| AUTH-44 | P1: Separar os dados de cada loja | T17, T27 | Implementing |
| AUTH-45 | P1: Separar os dados de cada loja | T15 | Implementing |
| AUTH-46 | P1: Ver o painel conforme o papel | T24 | Implementing |
| AUTH-47 | P1: Ver o painel conforme o papel | T24 | Implementing |
| AUTH-48 | P1: Ver o painel conforme o papel | T25, T31 | Implementing |
| AUTH-49 | P1: Ver o painel conforme o papel | T27 | Implementing |
| AUTH-50 | P1: Ver o painel conforme o papel | T25 | Implementing |
| AUTH-51 | P1: Ver o painel conforme o papel | T24, T25, T31 | Implementing |
| AUTH-52 | P1: Ver o painel conforme o papel | T33 | Implementing |
| AUTH-53 | Edge Cases | T9, T29 | Implementing |
| AUTH-54 | Edge Cases | T9, T13, T29 | Implementing |
| AUTH-55 | Edge Cases | T12 | Implementing |
| AUTH-56 | Edge Cases | T5, T13, T19, T29 | Implementing |
| AUTH-57 | Edge Cases | T7, T13 | Implementing |
| AUTH-58 | Edge Cases | T7, T13, T29 | Implementing |
| AUTH-59 | P1: Cadastrar minha loja | T23, T29 | Implementing |
| AUTH-60 | P1: Cadastrar minha loja | T29 | Implementing |
| AUTH-61 | P1: Cadastrar minha loja | T29 | Implementing |
| AUTH-62 | P1: Cadastrar minha loja | T29 | Implementing |
| AUTH-63 | P1: Entrar no painel | T26, T31, T32 | Implementing |
| AUTH-64 | P1: Entrar no painel | T23, T30, T32 | Implementing |
| AUTH-65 | P1: Entrar no painel | T30 | Implementing |
| AUTH-66 | P1: Entrar no painel | T22 | Implementing |
| AUTH-67 | P1: Entrar no painel | T20, T21 | Implementing |
| AUTH-68 | P1: Ver o painel conforme o papel | T24 | Implementing |
| AUTH-69 | P1: Ver o painel conforme o papel | T20, T26 | Implementing |
| AUTH-70 | P1: Entrar no painel | T10, T13 | Implementing |
| AUTH-71 | Edge Cases | T2, T17, T30 | Implementing |

**Coverage:** 71 total, 71 mapped to tasks, 0 unmapped

---

## Differences from the source

| Source shows | Product shows | Confirmed |
| --- | --- | --- |
| `estado-painel-sem-permissao`: "Só a dona pode abrir a equipe" | "Só a dona ou o dono pode abrir a equipe", com o nome da área pedida | y - AD-024 (item 1) |
| `estado-painel-sem-permissao`: "Você entrou como funcionário." | "Você entrou como funcionária ou funcionário." | y - AD-024 (item 1) |

## Sources

- `docs/product/REQUIREMENTS.md` - RF-01, RF-02, RN-01, RN-22, RNF-03 a RNF-07, permissões e limites
- `docs/product/USER_STORIES.md` - US-01
- `docs/architecture/ADR/0003-multi-tenancy.md` e `docs/architecture/SYSTEM_DESIGN.md`, seções 6 e 8 - isolamento
- `docs/architecture/ADR/0006-authentication.md` - sessão, cookie e `Origin`
- `docs/design/design-system/componentes/MenuDoPainel.md` - menu por papel
- `.specs/STATE.md` - AD-006, AD-007, AD-010, AD-019, AD-024
- ![Entrar no painel](captures/painel-01a-login.png) - binding - tela de login
- ![Cadastrar minha loja](captures/painel-01b-cadastro.png) - binding - formulário de cadastro da loja
- ![Sem permissão](captures/estado-painel-sem-permissao.png) - binding - funcionário em área de `owner`

---

## Success Criteria

- [ ] Uma pessoa sai de `/cadastro` e chega ao painel com um único envio de formulário.
- [ ] 100% dos testes de acesso cruzado respondem 404, sem dado da outra loja no corpo.
- [ ] Depois de sair ou de perder o vínculo, zero requisições com a sessão antiga são atendidas.
