# Equipe e senha screens

**Verifier**: independent agent (author != verifier)
**Round**: 1

| Screen | Compared with | Verdict | Finding |
| --- | --- | --- | --- |
| `captures/painel-07a-equipe.running.png` | `captures/painel-07a-equipe.png` | matches | nenhuma linha difere, com as diferenças aprovadas da spec |
| `captures/painel-01c-convite.running.png` | `captures/painel-01c-convite.png` | matches | nenhuma linha difere, com as diferenças aprovadas da spec |
| `captures/painel-01d-recuperar-senha.running.png` | `captures/painel-01d-recuperar-senha.png` | matches | nenhuma linha difere, com as diferenças aprovadas da spec |

As fotos valem para `e25cde1`: foram tiradas em `31ef6a7`, e de lá até `e25cde1` só mudaram testes. São da aplicação compilada, com api e banco reais, no Chromium, com escala 1,5 e sem redimensionar: 1920×1080 (janela de 1280×720), 720×1028 (480 de largura) e 720×960 (480×640). tasks.md tem `**Walked:** none`; cheguei aos estados assim:

- Equipe: a `owner` Marina Lopes cria a loja Casa Jacinta pelo cadastro; Júlio Peres e Tainá Rocha entram como `staff`, gravados direto no banco; o convite de `andre@exemplo.com` sai pela api; abro `/painel/equipe`.
- Convite: abro o link desse convite e preencho "Seu nome" com `André Luz`.
- Recuperar a senha: em `/recuperar-senha`, envio `marina@exemplo.com`.

### `captures/painel-07a-equipe.running.png`

| Element | Result | Picture draws |
| --- | --- | --- |
| arranjo: menu lateral à esquerda; na coluna principal, cabeçalho, tabela e dois cartões lado a lado | same | |
| menu: logo `florize` | same | |
| menu: `Pedidos`, `Produtos`, `Agenda`, `Áreas de entrega`, `Equipe`, `Configurações`, cada um com ícone | same | |
| menu: `Equipe` destacado | same | |
| menu: linha separadora, loja `Casa Jacinta` e pessoa com o papel, no pé | same | `Marina Lopes, dona ou dono` em duas linhas e o botão `Sair`, diferenças aprovadas; o bloco sobe para dar lugar ao botão |
| título `Equipe` | same | |
| subtítulo `3 pessoas, 1 convite aberto` | same | |
| botão principal `Convidar pessoa`, com ícone, no alto à direita | same | |
| tabela: cabeçalhos `Nome`, `E-mail`, `Papel` e a coluna de ações sem título | same | medida: `E-mail` começa 184 px à esquerda e `Papel` 336 px à esquerda (px da foto, 1920 de largura), porque o texto de papel é mais longo e a linha do convite tem dois botões; a linha do cabeçalho fica 6 px abaixo |
| linha de Marina: ícone de chave, papel e `Você` | same | `Dona ou dono`, diferença aprovada |
| linha de Júlio: ícone de pessoa, papel e botão `Remover` | same | `Funcionária ou funcionário`, diferença aprovada |
| linha de Tainá: ícone de pessoa, papel e botão `Remover` | same | `Funcionária ou funcionário`, diferença aprovada |
| linha do convite: `Convite enviado`, e-mail, papel e `Reenviar convite` | same | também `Cancelar convite`, diferença aprovada |
| linhas separadoras da tabela | same | mesmas alturas de linha |
| cartão `O que a dona ou o dono pode fazer`, título e texto | same | 12 px da foto mais abaixo |
| cartão `O que funcionários podem fazer`, título e texto | same | 12 px da foto mais abaixo |

### `captures/painel-01c-convite.running.png`

| Element | Result | Picture draws |
| --- | --- | --- |
| arranjo: uma coluna com logo, título, texto, três campos e botão | same | |
| logo `florize` | same | |
| título `Marina convidou você para a Casa Jacinta`, em duas linhas | same | |
| texto sobre o papel | same | `funcionária ou funcionário`, diferença aprovada; as linhas quebram em outros pontos |
| campo `E-mail` com `andre@exemplo.com` | same | |
| campo `Seu nome` com `André Luz` | same | |
| campo `Crie uma senha`, vazio | same | |
| ajuda `Pelo menos 10 caracteres.` | same | |
| botão `Aceitar convite`, na largura toda | same | 54 px de altura, diferença aprovada |

### `captures/painel-01d-recuperar-senha.running.png`

| Element | Result | Picture draws |
| --- | --- | --- |
| arranjo: uma coluna com logo, título, texto, campo, botão, aviso e link | same | |
| logo `florize` | same | |
| título `Recuperar a senha` | same | |
| texto `Informe seu e-mail. Enviamos um link para criar uma senha nova.` | same | |
| campo `E-mail` com `marina@exemplo.com` | same | |
| botão `Enviar link`, na largura toda | same | 54 px de altura, diferença aprovada |
| aviso verde com ícone, `Confira seu e-mail` e o texto | same | 6 px da foto mais abaixo, pela altura do botão |
| link `Voltar para o login` | same | 6 px da foto mais abaixo, pela altura do botão |
