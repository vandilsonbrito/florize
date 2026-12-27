# Checkout e reserva screens

**Verifier**: independent (author != verifier)
**Round**: 2

| Screen | Compared with | Verdict | Finding |
| --- | --- | --- | --- |
| `captures/vitrine-05-dados.running.png` | `captures/vitrine-05-dados.png` | matches | 0 rows differ |
| `captures/estado-vitrine-horario-esgotado.running.png` | `captures/estado-vitrine-horario-esgotado.png` | matches | 0 rows differ |
| `captures/estado-vitrine-reserva-expirada.running.png` | `captures/estado-vitrine-reserva-expirada.png` | matches | 0 rows differ |

Pictures taken at 390 px wide, 2x, at the height of each capture, with a fake api and a payment
that is not simulated, as drawn.

### `captures/vitrine-05-dados.running.png`

| Element | Result | Picture draws |
| --- | --- | --- |
| header: back arrow, `Seus dados`, symbol | same |  |
| steps bar: two of three filled | same |  |
| time box: calendar, `sex., 7 de maio, 10h às 12h`, reservation sentence | same | line height a little larger |
| heading `Quem está comprando?` | same |  |
| name field and label | same |  |
| e-mail field, label and hint | same |  |
| phone field and label | same |  |
| pink region `Quem vai receber?` | same |  |
| radios one below the other, first chosen | same |  |
| recipient name field | same |  |
| recipient phone, `(opcional)`, placeholder | same |  |
| sentence `Só ligamos se não encontrarmos ninguém no endereço.` | same |  |
| address box with `Trocar` on the right | same |  |
| `Número` and `Complemento (opcional)` in one row | same | complement starts a few px to the right |
| values: 2 arranjos, Entrega, Total | same |  |
| button `Pagar com Pix` with external icon | same |  |
| footer about CPF, Pix and Asaas | same | breaks before `você`; the page scrolls 7 px more than the capture |

### `captures/estado-vitrine-horario-esgotado.running.png`

| Element | Result | Picture draws |
| --- | --- | --- |
| header: back arrow, `Entrega e horário`, symbol | same |  |
| steps bar: one of three filled | same |  |
| red alert: icon, title, two sentences with the next time | same |  |
| bag icon and cart line | same |  |
| day title `Sexta, 7 de maio` | same | smaller title, known |
| four times: two sold out, one chosen, one with 1 place | same |  |
| `Ou outro dia` | same | a little larger |
| grid of 7 days and `Outra data`, with their states | same | `Outra data` in one line |
| divider, chosen time and `Usar este horário` | same |  |

### `captures/estado-vitrine-reserva-expirada.running.png`

| Element | Result | Picture draws |
| --- | --- | --- |
| header: back arrow, `Pagamento`, symbol | same |  |
| hourglass in a circle | same | the block starts 20 px higher |
| title `Sua reserva de 20 minutos terminou` | same | smaller title, known |
| sentence with `13h32` | same |  |
| dashed chip `Expirado` | same |  |
| bag icon and sentence about saved data | same | indented 4 px more |
| blue notice `Já pagou?` | same |  |
| divider and `Escolher horário de novo` | same |  |
| outlined `Ver carrinho` | same |  |

## 320 px

Data step (each refusal), lost time (three notices), payment waiting and expired, with names of 120
characters without spaces and large values: no sideways scroll and nothing past the edge.
