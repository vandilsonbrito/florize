Mostra em que ponto o pedido ou o estorno está.

Cada situação tem ícone, texto e cor. Nunca use só a cor.

| Código | Texto | Ícone |
|---|---|---|
| `pending_payment` | Aguardando pagamento | clock |
| `confirmed` | Confirmado | check |
| `in_preparation` | Em preparo | scissors |
| `ready` | Pronto | package-check |
| `out_for_delivery` | Saiu para entrega | truck |
| `completed` | Concluído | check-check |
| `expired` | Expirado | hourglass |
| `cancelled` | Cancelado | x |
| `refund_pending` | Estorno solicitado | undo-2 |
| `refunded` | Estorno concluído | circle-check |
| `refund_failed` | Estorno falhou | triangle-alert |

Os códigos são os da especificação. Os de pedido vêm de `orders.status`; os três de estorno (`refund_pending`, `refunded`, `refund_failed`) vêm de `payments.status`. O estorno aparece ao lado da situação do pedido, nunca no lugar dela. `refund_failed` exige ação do dono, por isso tem fundo cheio.
