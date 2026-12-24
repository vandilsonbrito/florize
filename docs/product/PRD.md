# PRD: Florize v1.0

| | |
|---|---|
| **Status** | Em revisão |
| **Autor** | Vandilson Brito |
| **Atualizado em** | 24/12/2026 |

O PRD (Product Requirements Document) explica **o que** será construído e **por quê**. O **como** está no [System Design](../architecture/SYSTEM_DESIGN.md).

## 1. Problema

O limite de uma floricultura em dia de pico é o trabalho de montagem, e não só a quantidade de flores. Quando os pedidos chegam sem esse limite visível, a loja descobre tarde que vendeu mais do que consegue entregar. A consequência é atraso, cancelamento e perda de confiança justamente nas datas mais importantes.

## 2. Proposta de valor

> Para floriculturas que vendem por encomenda, o Florize é uma loja online que só oferece horários que a equipe consegue atender.

## 3. Públicos

| Perfil | O que precisa resolver |
|---|---|
| **Dona ou dono da loja** (`owner`) | Vender online sem prometer o que não consegue entregar |
| **Funcionário** (`staff`) | Saber o que preparar, para quando e em que ordem |
| **Cliente** | Comprar com a certeza de que o arranjo chega no horário escolhido |

Quem compra e quem recebe costumam ser pessoas diferentes, porque muitos pedidos são presentes. Por isso, o pedido separa **comprador** e **destinatário**.

## 4. Objetivos

1. O cliente compra um arranjo com data, horário e Pix sem falar com a loja.
2. A loja nunca tem mais arranjos confirmados do que a capacidade definida.
3. A equipe acompanha o pedido do pagamento à entrega.
4. Várias lojas usam a mesma plataforma sem acesso aos dados umas das outras.

## 5. Escopo da v1.0

| Área | Incluído |
|---|---|
| Loja | Cadastro, configuração, telefone de contato, equipe com dois papéis |
| Catálogo | Produtos com fotos, preço e disponibilidade ligada ou desligada |
| Agenda | Janelas semanais, capacidade, feriados, bloqueios e antecedência mínima |
| Entrega | Retirada na loja ou entrega por faixa de CEP com taxa fixa |
| Compra | Carrinho, mensagem do cartão, reserva de horário e Pix em sandbox |
| Pedidos | Agenda do dia, mudança de status, cancelamento com estorno |
| Cliente | Acompanhamento por link e avisos por e-mail |

### Fora da v1.0

| Item | Motivo | Quando |
|---|---|---|
| Mensageria com RabbitMQ | A fila no banco atende ao fluxo inicial | v1.1 |
| Atualização em tempo real | Depende do fluxo de pedidos e da mensageria | v1.2 |
| Assistente de IA | Precisa de dados da operação para consultar | v1.3 |
| Estoque de insumos e receitas | Aumenta muito o escopo e tira o foco da agenda | Depois |
| Assinatura e planos do SaaS | Não é necessária para provar o fluxo principal | Depois |
| Painel da plataforma e relatórios | Não bloqueiam a operação da loja | Depois |
| Conta e login do cliente | O link do pedido resolve o acompanhamento | Depois |
| Logo e cor próprias da loja | A vitrine usa a marca Florize e o nome da loja | Depois |
| Modo escuro | Não foi desenhado | Depois |
| Conta com várias lojas | Exige escolher e trocar de loja nas telas | Depois |
| Cartão de crédito | O Pix cobre o fluxo e os casos difíceis | Depois |
| Repasse para cada loja | Exige CNPJ e homologação ([ADR 0005](../architecture/ADR/0005-payments-asaas.md)) | Antes de operar de verdade |

## 6. Jornada principal

```mermaid
flowchart TD
    A[Loja publica produtos] --> B[Loja define capacidade por horário]
    B --> C[Cliente escolhe arranjo]
    C --> D[Cliente escolhe data e horário]
    D --> E[Horário fica reservado]
    E --> F[Cliente paga com Pix]
    F --> G[Loja prepara]
    G --> H[Entrega ou retirada]
```

## 7. Critérios de sucesso

Como a v1.0 é uma demonstração, os critérios são verificáveis por teste, sem depender de volume de vendas.

| Critério | Como verificar |
|---|---|
| Nenhuma venda acima da capacidade | Teste com 50 compras simultâneas para 10 vagas: exatamente 10 passam |
| Nenhum vazamento entre lojas | Testes de acesso cruzado em todos os recursos da loja |
| Nenhum pagamento sem destino | Todo Pix aprovado termina em pedido confirmado ou estorno solicitado |
| Fluxo completo demonstrável | Teste ponta a ponta, da vitrine até a entrega |

## 8. Riscos

| Risco | Impacto | Resposta |
|---|---|---|
| Escopo crescer e a v1.0 não sair | Alto | Só entra item novo se outro sair |
| Créditos da AWS acabarem | Médio | Infraestrutura recriável por código ([ADR 0010](../architecture/ADR/0010-ec2-hosting.md)) |
| Sandbox se comportar diferente da produção | Médio | Provedor isolado por uma interface; homologação antes de cobrar de verdade |
