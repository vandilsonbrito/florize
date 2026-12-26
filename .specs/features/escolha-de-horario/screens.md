# escolha-de-horario screens

**Verifier**: independent (author != verifier), in a session of its own
**Round**: 2

| Screen | Compared with | Verdict | Finding |
| --- | --- | --- | --- |
| `captures/vitrine-04-entrega-e-horario.running.png` | `captures/vitrine-04-entrega-e-horario.png` | matches | none; 2 differences accepted by the user, noted below |
| `captures/estado-vitrine-erro.running.png` | `captures/estado-vitrine-erro.png` | matches | none; 1 difference accepted by the user, noted below |

The pictures were taken again at `5b5ae81`, with the compiled web against the fake api, in windows of
390 x 1105 and 390 x 844 at scale 2. Both came out equal, byte for byte, to the committed ones.

The differences come from components of the design system and were accepted by the user (AD-052).
They are type sizes and a line wrap, so they are notes on `same` rows.

### `captures/vitrine-04-entrega-e-horario.running.png`

| Element | Result | Picture draws |
| --- | --- | --- |
| header: back arrow, `Entrega e horário`, symbol on the right | same | |
| three step bars, the first one filled | same | |
| heading `Como quer receber?` | same | |
| `Entrega` chosen and `Retirada`, side by side, with icons | same | |
| label `CEP de quem vai receber` | same | accepted (AD-052): 15 px, the capture draws 16 px |
| field with `80420-000` | same | |
| check icon and `Batel, Curitiba. Entrega por R$ 18,00.` | same | |
| heading `Que dia?` | same | |
| grid of 4 by 2: 6, 7 chosen, 8, 9 `Esgotado`, 10 `Fechado`, 11, 12 | same | |
| eighth tile `Outra data` with the calendar icon | same | accepted (AD-052): text in 1 line, the capture breaks it in 2 |
| `Sexta, 7 de maio` and `Seus 2 arranjos ocupam 2 vagas.` | same | |
| `8h às 10h` crossed out, `Esgotado` | same | |
| `10h às 12h` chosen, `5 vagas, selecionado` | same | |
| `14h às 16h`, `5 vagas` | same | |
| `16h às 18h` crossed out, `Só 1 vaga, você precisa de 2` | same | |
| summary: date and time, `Entrega, total`, `R$ 326,00` | same | |
| button `Usar este horário` | same | |

### `captures/estado-vitrine-erro.running.png`

| Element | Result | Picture draws |
| --- | --- | --- |
| header: back arrow, `Entrega e horário`, symbol | same | |
| round mark with the crossed cloud | same | about 6 px lower |
| title `Não conseguimos carregar os horários` in 2 lines | same | accepted (AD-052): 28 px, the capture draws about 32 px |
| text `Pode ser a sua internet ou um problema nosso. Seu carrinho está salvo.` | same | lines 1 px closer |
| line above the actions | same | |
| button `Tentar de novo` with icon | same | |
| button `Falar com a loja` with icon and border | same | |

## Other widths

Nothing passes the window at 320 px: step with a choice, failure, carts of 0, 1 and 20, pickup only,
delivery only with a refused CEP, store page and temporary step of the data. At `5b5ae81`, also the
full week with carts of 0 and 5.
