# Requisitos: v1.0

- **RF** (requisito funcional): o que o sistema faz.
- **RN** (regra de negócio): condição que precisa ser sempre respeitada.
- **RNF** (requisito não funcional): qualidade que o sistema precisa ter.

Prioridade: **M** (obrigatório na v1.0) ou **S** (desejável, pode sair se o prazo apertar).

## 1. Requisitos funcionais

### Loja e acesso

| ID | Requisito | Prior. |
|---|---|---|
| RF-01 | Cadastrar uma loja com sua primeira conta `owner` | M |
| RF-02 | Entrar, manter a sessão ativa durante o uso e sair | M |
| RF-03 | Recuperar a senha por e-mail | S |
| RF-04 | Convidar funcionários, cancelar convite e remover acesso | S |
| RF-05 | Configurar dados da loja, telefone, retirada, fuso horário, antecedência, limite de dias futuros e publicação | M |

### Catálogo e agenda

| ID | Requisito | Prior. |
|---|---|---|
| RF-06 | Criar, editar, arquivar, buscar por nome e marcar produtos como indisponíveis, com fotos | M |
| RF-07 | Definir janelas semanais com capacidade | M |
| RF-08 | Fechar datas, bloquear horários e ajustar a capacidade de um dia | M |
| RF-09 | Definir áreas de entrega por faixa de CEP e taxa, e testar um CEP | M |

### Compra

| ID | Requisito | Prior. |
|---|---|---|
| RF-10 | Exibir a vitrine pública da loja, com a próxima vaga disponível | M |
| RF-11 | Exibir a página do produto | M |
| RF-12 | Manter um carrinho por loja no navegador | M |
| RF-13 | Consultar datas e horários disponíveis para a quantidade desejada | M |
| RF-14 | Criar o pedido e reservar o horário | M |
| RF-15 | Pagar com Pix | M |
| RF-16 | Confirmar o pedido quando o pagamento for aprovado | M |
| RF-17 | Liberar o horário quando o pagamento não acontecer a tempo | M |
| RF-18 | Acompanhar o pedido por um link seguro e falar com a loja pelo WhatsApp | M |

### Operação

| ID | Requisito | Prior. |
|---|---|---|
| RF-19 | Listar pedidos por data, horário e status, e imprimir a ficha e o cartão | M |
| RF-20 | Avançar o status do pedido | M |
| RF-21 | Cancelar o pedido e solicitar o estorno | M |
| RF-22 | Avisar o cliente por e-mail na confirmação, na saída para entrega, no cancelamento e na conclusão do estorno | M |

## 2. Regras de negócio

### Isolamento

- **RN-01:** todo dado operacional pertence a uma única loja. Um usuário só acessa lojas em que tem vínculo ativo.
- **RN-22:** na v1.0, uma conta tem no máximo um vínculo ativo. Quem tem conta sem loja ativa aceita um convite com a senha que já usa. Quem tem vínculo ativo em outra loja não pode aceitar, e o motivo aparece só para a pessoa convidada.
- **RN-23:** para publicar, a loja precisa ter telefone e ao menos uma forma de receber o pedido: retirada ligada com endereço, ou uma área de entrega ativa. Se a retirada estiver ligada, o endereço é obrigatório. Uma loja publicada não pode deixar de cumprir esta regra: a mudança é recusada.
- **RN-27:** despublicar tira do ar só a vitrine e os pedidos novos. Pedidos feitos, pagamento em andamento e acompanhamento continuam.

### Agenda e capacidade

- **RN-02:** a capacidade é medida em **arranjos**. Um pedido com três buquês ocupa três vagas.
- **RN-03:** a soma de vagas ocupadas nunca passa da capacidade do horário, mesmo com compras simultâneas.
- **RN-04:** o horário só pode ser reservado se faltar pelo menos a antecedência mínima da loja para ele começar.
- **RN-05:** só é possível reservar até o limite de dias futuros definido pela loja.
- **RN-06:** datas fechadas e horários bloqueados não aceitam reservas novas. Os pedidos existentes continuam válidos.
- **RN-07:** entrega e retirada usam a mesma capacidade, porque a produção é o gargalo.
- **RN-08:** a capacidade de um dia não pode ficar abaixo do que já está ocupado. Para parar de vender, a loja bloqueia o horário.
- **RN-09:** alterar a agenda semanal vale só para os horários de cada data que ainda não têm registro próprio. Um horário em uma data ganha registro na primeira reserva ou no primeiro ajuste manual e, a partir daí, é editado individualmente. Os outros horários da mesma data continuam seguindo a semana. Ao salvar a agenda semanal, a loja vê quantas datas mantêm a agenda atual.
- **RN-24:** horários ativos do mesmo dia da semana não se cruzam. Horários encostados, como 8h às 10h e 10h às 12h, são aceitos.
- **RN-25:** um horário novo não é oferecido em uma data em que cruza com um horário antigo que já tenha registro próprio.

### Compra e pagamento

- **RN-10:** a reserva dura **20 minutos**. A página de pagamento expira em até **15**, sempre pelo menos 5 minutos antes da reserva, para dar tempo de o aviso do pagamento chegar.
- **RN-11:** o servidor calcula preços e taxas. O pedido guarda uma cópia do nome e do preço da compra.
- **RN-28:** se o preço, a taxa ou a disponibilidade de um item mudou, o sistema não reserva nem cobra até o cliente ver a mudança e confirmar.
- **RN-12:** a entrega só é aceita se o CEP estiver em uma área atendida.
- **RN-26:** rua, bairro e cidade são sugeridos a partir do CEP. Se a consulta falhar ou não souber a rua, o cliente digita o endereço e a compra continua. A consulta nunca decide a taxa nem o atendimento.
- **RN-13:** só a confirmação do provedor aprova um pagamento. O retorno do navegador nunca confirma um pedido.
- **RN-14:** se o pagamento for aprovado depois da expiração, o sistema tenta ocupar a vaga de novo. Só consegue se o horário ainda não começou, não foi fechado ou bloqueado e tem capacidade. Se não conseguir, cancela o pedido e solicita estorno integral.
- **RN-15:** repetir a mesma solicitação de compra não cria outro pedido.
- **RN-16:** produto indisponível ou arquivado não entra em pedidos novos.

### Pedido

- **RN-17:** o status só muda pelos caminhos do diagrama abaixo. Cada mudança registra autor e horário.
- **RN-18:** só `owner` cancela um pedido pago. O estorno é sempre integral.
- **RN-19:** cancelar em `confirmed` devolve as vagas. Depois do início do preparo, não devolve, porque o trabalho já foi consumido.
- **RN-20:** o Florize não armazena CPF nem dados bancários. O comprador os informa na página do provedor.
- **RN-21:** um pagamento com valor diferente do total não confirma o pedido. O pedido é cancelado, e o valor recebido é estornado.

```mermaid
stateDiagram-v2
    [*] --> pending_payment
    pending_payment --> confirmed: pagamento aprovado
    pending_payment --> expired: prazo sem pagamento
    pending_payment --> cancelled: valor pago divergente
    expired --> confirmed: pago com atraso, horário disponível
    expired --> cancelled: pago com atraso, horário indisponível ou valor divergente
    confirmed --> in_preparation
    in_preparation --> ready
    ready --> out_for_delivery: entrega
    ready --> completed: retirada
    out_for_delivery --> completed
    confirmed --> cancelled
    in_preparation --> cancelled
    ready --> cancelled
    completed --> [*]
    cancelled --> [*]
```

## 3. Permissões

| Ação | `owner` | `staff` |
|---|:---:|:---:|
| Ver pedidos e avançar status | ✅ | ✅ |
| Ver a agenda | ✅ | ✅ |
| Marcar produto como indisponível | ✅ | ✅ |
| Criar e editar produtos, agenda e áreas de entrega | ✅ | ❌ |
| Imprimir a ficha e o cartão do pedido | ✅ | ✅ |
| Cancelar pedido pago | ✅ | ❌ |
| Gerenciar equipe e configurações | ✅ | ❌ |

## 4. Requisitos não funcionais

Os números são **metas iniciais**, a serem medidas e revistas com o sistema rodando.

| ID | Requisito | Verificação |
|---|---|---|
| RNF-01 | 95% das leituras públicas da API respondem em até 300 ms, com 50 usuários simultâneos | Teste de carga com k6 em staging |
| RNF-02 | A API responde ao webhook em até 1 s, sem executar regra de negócio na requisição | Teste de integração e métrica |
| RNF-03 | Listagens são paginadas, com no máximo 100 itens | Teste de API |
| RNF-04 | Senhas usam Argon2id; tokens de sessão, convite e pedido são guardados como hash | Teste e revisão |
| RNF-05 | Login, recuperação de senha e checkout têm limite de tentativas | Teste de integração |
| RNF-06 | Logs são estruturados, com ID de correlação e sem dados pessoais ou segredos | Teste e revisão |
| RNF-07 | As telas principais seguem a WCAG 2.2 nível AA | axe no CI e revisão com teclado |
| RNF-08 | O LCP (tempo até o maior elemento aparecer) da vitrine fica em até 2,5 s em perfil móvel | Lighthouse |
| RNF-09 | O ambiente local sobe com um comando | Verificação no CI |
| RNF-10 | Valores são inteiros em centavos; instantes são salvos em UTC | Revisão e testes |

## 5. Limites

| Item | Valor |
|---|---|
| Senha | Mínimo de 10 caracteres |
| Mensagem do cartão | Até 200 caracteres |
| Foto de produto | JPG ou PNG, até 10 MB, até 6 por produto |
| Lista de produtos no painel | 20 por página |
| Arranjos por pedido | Até 20 |
| Convite para a equipe | Vale 7 dias |
| Link de recuperar senha | Vale 1 hora |
| Login | 5 erros em 15 minutos, por e-mail e IP |
| Recuperação de senha | 5 pedidos por hora, por e-mail e IP |
| Criação de pedido | 10 tentativas por hora, por IP |
| Aviso temporário na tela | Some em 8 segundos |
| Avisos do prazo para pagar | Aos 5 minutos e a 1 minuto do fim |

Nos pedidos do dia, a API entrega blocos de até 100 itens, e a tela carrega todos em sequência, sem botão de página.

**Valores iniciais de uma loja nova**, todos editáveis: fuso `America/Sao_Paulo`, antecedência mínima de 2 horas, limite de 30 dias futuros, retirada ligada e não publicada.

## 6. Privacidade

O sistema guarda nome, e-mail e telefone do comprador, além de nome, telefone e endereço do destinatário. O **prazo de retenção está em aberto** e precisa ser definido antes de qualquer uso com pessoas reais. A demonstração usa apenas dados fictícios.

A consulta de endereço envia ao ViaCEP somente o CEP.
