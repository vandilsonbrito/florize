# Agenda e capacidade screens

**Verifier**: independent session (author != verifier)
**Round**: 2

Pictures: rodada 2, no commit `b68f9a4`. As correções desde a rodada 1 (`31d3bab`) não mudam desenho nem estilo, então o julgamento das linhas continua o mesmo. Só a foto do alerta foi refeita, em janela de 960x638 com escala 1,5 (1440x957, o tamanho do desenho), com a API falsa, e salva sobre a versionada. A foto `painel-05-agenda.running.png` é a versionada; o julgamento dela usou fotos próprias em 1280 px, também conferidas a 390 e 320 px na rodada 1.

| Screen | Compared with | Verdict | Finding |
| --- | --- | --- | --- |
| `captures/painel-05-agenda.running.png` | `captures/painel-05-agenda.png` | matches | 0 |
| `captures/estado-painel-capacidade-menor.running.png` | `captures/estado-painel-capacidade-menor.png` | matches | 0 |

### `captures/painel-05-agenda.running.png`

| Element | Result | Picture draws |
| --- | --- | --- |
| menu lateral: marca e seis itens, "Agenda" marcado | same |  |
| rodapé do menu: loja e pessoa | same | "dona ou dono" e "Sair" (diferença aprovada) |
| título "Agenda" e a frase abaixo | same |  |
| botão "Salvar agenda" à direita | same |  |
| cartão "Vagas por semana" | same | abaixo das abas "Semana padrão" e "Por data" (aprovado) |
| colunas Horário, seg. a dom. | same | mais a coluna de editar e remover (aprovado) |
| quatro linhas de horários, campos e "Fechado" | same |  |
| "N reserv." sob cada vaga | same | ausente na semana (aprovado) |
| cartão "Datas fechadas": data, motivo, "Reabrir", "Fechar uma data" | same | na aba "Por data" (aprovado) |
| cartão "Horários bloqueados": item, "Liberar", "Bloquear um horário" | same | na aba "Por data" (aprovado) |
| cartão "Antecedência mínima": rótulo e lista | same | sozinho sob a grade, na primeira coluna (aprovado: duas abas) |
| frase sob a antecedência | same | "aparece como encerrado na vitrine" (aprovado) |
| botão "Novo horário" | same | não está no desenho (aprovado) |

### `captures/estado-painel-capacidade-menor.running.png`

| Element | Result | Picture draws |
| --- | --- | --- |
| grade com o horário e o número de reservados | same | grade da data, uma coluna "sex." (aprovado) |
| campo "5" com fundo e borda de erro | same |  |
| "7 reserv." em vermelho | same |  |
| alerta: ícone e "A capacidade ficou menor que o já reservado" | same |  |
| texto do alerta com dia, horário e quantidade | same |  |
| botão "Bloquear horário" no alerta | same |  |
| como salvar | same | "Salvar" na linha alterada; a aba "Por data" não tem desenho e é montada pelo comportamento |
