# ADR 0005: pagamentos com Asaas

| | |
|---|---|
| **Status** | Aceito |
| **Data** | 23/12/2026 |

## Contexto

O cliente paga com Pix enquanto a vaga fica reservada por 20 minutos. O pagamento precisa expirar antes disso, e um pagamento atrasado não pode ficar sem destino.

A v1.0 usa **uma única conta sandbox** (ambiente de testes) para todas as lojas. Nenhum dinheiro real circula.

## Decisão 1: Asaas como provedor

O Asaas tem foco no Brasil, Pix, página de pagamento com expiração e sandbox que permite [confirmar pagamentos](https://docs.asaas.com/reference/confirm-payment).

O código dependerá de uma interface, `PaymentProvider`, com duas versões: a do Asaas e uma falsa, para testes.

**Alternativas**
- **Stripe.** Também permite simular Pix no modo de teste. Seria uma escolha igualmente defensável.
- **Mercado Pago.** Muito conhecido no Brasil. O Checkout Pro não envia webhook em pagamentos de teste, o que impediria testar a confirmação de ponta a ponta antes de operar.

## Decisão 2: Asaas Checkout em vez da cobrança comum

O **Checkout** é uma página hospedada pelo Asaas. A **cobrança comum** devolve o QR Code para exibirmos na nossa tela.

| | Checkout | Cobrança comum |
|---|---|---|
| Expiração | [10 a 1440 minutos](https://docs.asaas.com/docs/checkout-para-pix); usaremos até 15 | QR Code expira [12 meses após o vencimento](https://docs.asaas.com/docs/cobrancas-via-pix) |
| CPF | O pagador informa ao Asaas | Precisamos [enviar CPF ou CNPJ](https://docs.asaas.com/reference/criar-novo-cliente) |
| Tela | O cliente sai da loja | O cliente fica na loja |

O Checkout ganha porque expira dentro da reserva e evita que o CPF passe pelo Florize. A cobrança comum daria uma experiência melhor e já devolveria o ID do pagamento. O prazo de 12 meses tem exceção: sem chave Pix cadastrada na conta, o código vale só até o fim do dia. Ainda assim, passaria dos 20 minutos.

## Como o pagamento é confirmado

O **webhook** é a chamada que o Asaas faz para nos avisar. O aviso dispara o processo, mas o pedido só é confirmado após uma consulta à API do Asaas. A mesma consulta acontece antes de expirar um pedido, caso o aviso tenha atrasado. O retorno do navegador nunca confirma nada.

- O mesmo aviso pode chegar mais de uma vez. O ID do evento é único no banco.
- Os [eventos do Checkout](https://docs.asaas.com/docs/eventos-para-checkout) não documentam o ID do pagamento. O worker o consulta antes de confirmar.
- Pagamento após a expiração tenta ocupar a vaga de novo. Se o horário já começou, foi fechado ou está cheio, o pedido é cancelado e o estorno é solicitado.
- Valor diferente do total nunca confirma o pedido. Ele é cancelado, e o valor recebido é estornado.

## Consequências

**Boas**
- Trocar de provedor afeta um adaptador, e não as regras do pedido.
- O caso difícil, pagar tarde, tem um caminho definido.

**Ruins**
- O mínimo de 10 minutos impede recriar a página de pagamento depois dos primeiros 5 minutos do pedido. O cliente precisa recomeçar.
- Dependemos da aparência e da disponibilidade da página do Asaas.
- Após [15 falhas seguidas](https://docs.asaas.com/docs/penaliza%C3%A7%C3%A3o-de-filas), a fila de avisos para, e os eventos são guardados por 14 dias. Isso exige alerta.
- No [estorno](https://docs.asaas.com/reference/estornar-cobranca), as taxas não voltam, e saldo insuficiente gera erro 400. A página não documenta idempotência (repetir sem duplicar o efeito), então consultaremos os estornos antes de repetir.

## Limite: não serve para operar de verdade

Com uma só conta, o dinheiro de todas as lojas cairia no mesmo lugar. Operar exige repasse por loja, com subcontas ou divisão do pagamento. As subcontas pedem conta principal com CNPJ e homologação. A [avaliação](https://docs.asaas.com/docs/faq-periodo-de-avaliacao) permite 10 subcontas, R$ 2.000 em cada, por 60 dias.

## A confirmar na etapa 6

- Se o sandbox envia `CHECKOUT_PAID` ao confirmar a cobrança.
- Se `PAYMENT_REFUNDED` informa a sessão do Checkout.

## Quando rever

- Se uma dessas confirmações falhar.
- Se sair da loja para pagar causar desistência.
- Antes de aceitar dinheiro real.
