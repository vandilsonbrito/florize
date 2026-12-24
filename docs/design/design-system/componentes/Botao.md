Aciona uma ação ou leva à próxima etapa.

Você informa o texto, o tipo e, se ajudar, um ícone lucide de 18 px.

- `principal`: uma por tela. Usa `destaque`, que na v1.0 é sempre `rosa-antigo`.
- `secundario`: alternativa com o mesmo peso de leitura.
- `contorno`: segunda ação da página inicial.
- `discreto`: ação de menor importância, sublinhada.
- `perigo` e `perigo-contorno`: cancelar, excluir, estornar. `perigo` só dentro da janela de confirmação.

Altura mínima de 44 px no painel e 54 px (`fz-botao--grande`) na vitrine. O texto diz a ação: "Usar este horário", nunca "OK". Enquanto salva, mantenha a largura, troque o texto por "Salvando" e use `aria-busy`.
