# Cadastro e login screens

**Verifier**: independent sub-agent (author != verifier)
**Round**: 1

| Screen | Compared with | Verdict | Finding |
| --- | --- | --- | --- |
| `captures/painel-01a-login.running.png` | `captures/painel-01a-login.png` | matches | nenhuma linha difere; o botão de 54 px é nota de medida |
| `captures/painel-01b-cadastro.running.png` | `captures/painel-01b-cadastro.png` | matches | nenhuma linha difere; o botão de 54 px é nota de medida |
| `captures/estado-painel-sem-permissao.running.png` | `captures/estado-painel-sem-permissao.png` | matches | nenhuma linha difere, com as 2 diferenças aprovadas da spec |

As três fotos foram tiradas de novo em `13f1862`, da aplicação compilada, com api e banco reais, no Chromium, com escala 1,5 e sem redimensionar: login em 1280×760, cadastro em 480×839,3 e o recorte sem permissão de 760×600 dentro de uma janela de 976×600. tasks.md não tem linha `**Walked:**`; cheguei a cada estado assim: `/entrar` e `/cadastro` preenchidos sem enviar, e `/painel/equipe` como `staff` com o vínculo gravado direto no banco, porque ainda não há convite.

A foto do cadastro refeita em `13f1862` se perdeu antes do commit. A que está aqui foi tirada em `873ac25`, com o mesmo tamanho e a mesma escala, com os campos preenchidos sem enviar e a api desligada. O autor a comparou com a captura e não viu diferença além da altura do botão, descrita abaixo.

Sobre as três diferenças conhecidas:

- **Textos no feminino e masculino:** cobertos pelas duas linhas de "Differences from the source".
- **Título em duas linhas na tela sem permissão:** consequência do texto aprovado; coberto pela primeira linha.
- **Botão de 54 px:** **não** está em "Differences from the source". Vem de `docs/design/design-system/componentes/Botao.md` (botão grande). Não conta como diferença de tela por ser medida; para ficar registrado, caberia uma linha na tabela, com a confirmação do usuário.

### `captures/painel-01a-login.running.png`

| Element | Result | Picture draws |
| --- | --- | --- |
| arranjo: duas metades, formulário à esquerda em fundo branco e foto à direita em fundo rosado | same |  |
| logo `florize` acima do título, alinhado à esquerda | same |  |
| título `Entrar no painel` em uma linha | same |  |
| rótulo `E-mail` e campo com `marina@exemplo.com` | same |  |
| rótulo `Senha` e campo com 12 pontos | same |  |
| botão `Entrar`, na largura dos campos, rosa | same | Nota: 54 px de altura, contra 50 na captura; o que vem abaixo e o bloco centralizado deslocam 3 px |
| link `Esqueci a senha` à esquerda, sublinhado | same |  |
| link `Cadastrar minha loja` à direita, sublinhado, na mesma linha | same |  |
| foto do buquê de astromélias, centralizada | same |  |

### `captures/painel-01b-cadastro.running.png`

| Element | Result | Picture draws |
| --- | --- | --- |
| arranjo: uma coluna, alinhada à esquerda, com margens iguais | same |  |
| logo `florize` | same |  |
| título `Cadastrar minha loja` em uma linha | same |  |
| campo `Nome da loja` com `Casa Jacinta` | same |  |
| campo `Endereço da loja online` com `casa-jacinta` | same |  |
| ajuda `É o final do link da vitrine: /loja/casa-jacinta` | same |  |
| campo `Seu nome` com `Marina Lopes` | same |  |
| campo `E-mail` com `marina@exemplo.com` | same |  |
| campo `Senha` vazio | same |  |
| ajuda `Pelo menos 10 caracteres.` | same |  |
| botão `Criar loja`, na largura dos campos | same | Nota: 54 px de altura, contra 50 na captura; o link abaixo desce 4 px |
| link `Já tenho conta`, sublinhado, alinhado à esquerda | same |  |

### `captures/estado-painel-sem-permissao.running.png`

| Element | Result | Picture draws |
| --- | --- | --- |
| arranjo: coluna centralizada com ícone, título, texto e botão, nesta ordem | same | Nota: o bloco é mais alto (título em duas linhas) e, centralizado, começa 34 px de imagem acima |
| círculo cinza com o cadeado | same |  |
| título `Só a dona pode abrir a equipe`, coberto por "Differences from the source" | same | Desenha `Só a dona ou o dono pode abrir a equipe`, em duas linhas por causa do texto aprovado |
| texto `Você entrou como funcionário. Peça a Marina para fazer a mudança.`, coberto por "Differences from the source" | same | Desenha `funcionária ou funcionário`. Nota: a letra é cerca de 2 px maior que a da captura; são os 17 px do componente EstadoDeTela do design system |
| botão `Voltar aos pedidos`, centralizado | same |  |
