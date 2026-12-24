# User stories: v1.0

Cada história aponta para os [requisitos](REQUIREMENTS.md) que atende. Os critérios de aceite viram testes automatizados.

## Épico 1: preparar a loja

### US-01: criar minha loja
**Como** dona ou dono, **quero** cadastrar minha floricultura **para** começar a configurar a venda online.
*Atende: RF-01, RF-02, RN-01*

- **Dado** um endereço de loja livre, **quando** envio dados válidos, **então** a loja é criada como não publicada e eu entro como `owner`.
- **Dado** um endereço de loja em uso, **quando** tento usá-lo, **então** vejo o erro no campo e nada é criado.

### US-02: convidar a equipe
**Como** `owner`, **quero** convidar funcionários **para** dividir a operação sem compartilhar minha senha.
*Atende: RF-04, RN-01, RN-22*

- **Dado** um convite válido, **quando** a pessoa aceita, **então** ela entra como `staff` só na minha loja.
- **Dado** um convite usado ou vencido, **quando** alguém o abre, **então** o acesso é negado.
- **Quando** removo um funcionário, **então** a próxima ação dele na loja é recusada.
- **Dada** uma pessoa com conta e sem loja ativa, **quando** aceita o convite, **então** entra com a senha que já usa.
- **Dada** uma pessoa com vínculo ativo em outra loja, **quando** abre o convite, **então** não pode aceitá-lo, e só ela vê o motivo.
- **Quando** cancelo um convite aberto, **então** o link dele para de funcionar.

### US-03: cadastrar produtos
**Como** `owner`, **quero** publicar arranjos com foto e preço **para** o cliente escolher.
*Atende: RF-06, RN-11, RN-16*

- **Quando** marco um produto como indisponível, **então** ele não pode mais ser comprado.
- **Dado** um pedido antigo, **quando** mudo o preço do produto, **então** o valor do pedido continua igual.
- **Quando** envio um arquivo que não é imagem ou passa do limite, **então** ele é recusado.

### US-04: definir minha capacidade
**Como** `owner`, **quero** informar quantos arranjos preparo por horário **para** não vender mais do que consigo produzir.
*Atende: RF-07, RF-08, RN-02, RN-06, RN-08, RN-09, RN-24, RN-25*

- **Dado** sábado das 8h às 12h com capacidade 10, **quando** o cliente consulta um sábado sem reservas, **então** há 10 vagas.
- **Dado** um horário com 7 vagas ocupadas, **quando** tento reduzir a capacidade para 5, **então** a mudança é recusada e o sistema sugere bloquear o horário.
- **Dado** um horário com pedidos, **quando** eu o bloqueio, **então** ele some para novos clientes e os pedidos continuam ativos.
- **Dado** um horário das 8h às 12h, **quando** cadastro outro das 10h às 14h no mesmo dia da semana, **então** ele é recusado.
- **Dado** um sábado com reservas das 8h às 12h, **quando** troco esse horário por 8h às 10h e 10h às 12h, **então** aquele sábado continua só com o horário antigo.

### US-05: definir onde entrego
**Como** `owner`, **quero** configurar áreas e taxas **para** cobrar o frete correto.
*Atende: RF-09, RN-12*

- **Dado** um CEP em uma área ativa, **quando** o cliente o informa, **então** vê a taxa correspondente.
- **Dado** um CEP não atendido, **quando** o cliente o informa, **então** a entrega é recusada e, se a loja aceitar retirada, ela continua disponível.
- **Quando** cadastro uma faixa que cruza com outra ativa, **então** ela é recusada.

## Épico 2: comprar

### US-06: conhecer os arranjos
**Como** cliente, **quero** navegar pela vitrine **para** escolher um presente.
*Atende: RF-10, RF-11, RF-12*

- **Dada** uma loja não publicada, **quando** acesso o endereço, **então** recebo página não encontrada.
- **Dado** um carrinho com itens, **quando** recarrego a página, **então** eles continuam lá.

### US-07: escolher um horário possível
**Como** cliente, **quero** ver só horários que a loja consegue atender **para** confiar na data.
*Atende: RF-13, RN-02, RN-04, RN-05, RN-06, RN-07*

- **Dado** um horário com 2 vagas, **quando** meu carrinho tem 3 arranjos, **então** ele aparece indisponível.
- **Dada** uma antecedência de 4 horas, **quando** faltam 3 horas para o horário, **então** ele aparece indisponível.

### US-08: garantir o horário enquanto pago
**Como** cliente, **quero** que o horário fique reservado **para** não perdê-lo durante o pagamento.
*Atende: RF-14, RF-17, RN-03, RN-10, RN-15*

- **Dadas** 10 vagas e 50 compras simultâneas de um arranjo, **quando** todas são enviadas, **então** exatamente 10 são aceitas.
- **Dado** que a última vaga acabou, **quando** finalizo, **então** sou avisado e posso escolher outro horário sem perder o carrinho.
- **Quando** clico duas vezes em finalizar, **então** existe um só pedido.
- **Dado** um pedido sem pagamento há 20 minutos, **quando** o prazo termina, **então** as vagas são liberadas.

### US-09: pagar com Pix
**Como** cliente, **quero** pagar com Pix **para** confirmar meu pedido.
*Atende: RF-15, RF-16, RN-13, RN-14, RN-20, RN-21*

- **Quando** pago, **então** informo CPF e dados bancários só na página do provedor, e o Florize não os guarda.
- **Dado** o aviso de pagamento, **quando** ele é processado, **então** o pedido fica confirmado.
- **Dado** o mesmo aviso recebido duas vezes, **quando** o segundo é processado, **então** nada muda.
- **Dado** que abri a página de sucesso sem pagar, **quando** consulto o pedido, **então** ele continua aguardando pagamento.
- **Dado** um pagamento após a expiração, **quando** o horário já começou, foi fechado ou está cheio, **então** o pedido é cancelado e o estorno é solicitado.
- **Dado** um pagamento com valor diferente do total, **quando** ele é processado, **então** o pedido não é confirmado e o valor recebido é estornado.

### US-10: acompanhar o pedido
**Como** cliente, **quero** abrir um link com o andamento **para** não precisar ligar para a loja.
*Atende: RF-18, RF-22*

- **Dado** o link recebido por e-mail, **quando** o abro, **então** vejo itens, horário e status sem fazer login.
- **Dado** um link alterado, **quando** o abro, **então** recebo página não encontrada.

## Épico 3: operar

### US-11: ver o que preparar
**Como** funcionário, **quero** ver os pedidos do dia por horário **para** organizar a produção.
*Atende: RF-19, RN-01*

- **Quando** abro uma data, **então** vejo os pedidos agrupados por horário, com itens e mensagem do cartão.
- **Dado** o link direto de um pedido de outra loja, **quando** o abro, **então** recebo não encontrado.

### US-12: atualizar o andamento
**Como** funcionário, **quero** avançar o status **para** a equipe e o cliente saberem a situação.
*Atende: RF-20, RF-22, RN-17*

- **Dado** um pedido para retirada, **quando** ele está pronto, **então** a opção "saiu para entrega" não aparece.
- **Dado** que outra pessoa já mudou o status, **quando** envio uma mudança baseada na tela antiga, **então** ela é recusada e a tela mostra a situação atual.

### US-13: cancelar e estornar
**Como** `owner`, **quero** cancelar um pedido pago **para** devolver o dinheiro quando não puder atender.
*Atende: RF-21, RF-22, RN-18, RN-19*

- **Dado** um pedido confirmado, **quando** o cancelo, **então** as vagas voltam e o estorno é solicitado.
- **Dado** um pedido em preparo, **quando** o cancelo, **então** o estorno é solicitado e as vagas não voltam.
- **Dado** que o provedor recusou o estorno, **quando** abro o pedido, **então** vejo a falha e posso tentar de novo.

## Sem história própria

RF-03 (recuperar senha) e RF-05 (configurar a loja) são detalhados nas specs da etapa 2, em `.specs/features/`.
