# ADR 0006: sessão no PostgreSQL, só para a equipe

| | |
|---|---|
| **Status** | Aceito |
| **Data** | 23/12/2026 |

## Contexto

Só `owner` e `staff` entram no sistema. O cliente compra sem conta e acompanha o pedido por um link. Quando alguém é removido da equipe, a próxima ação já deve ser recusada.

Para isso, o vínculo e o papel precisam ser consultados no banco a cada requisição. Site e API ficam no mesmo domínio, o que permite usar cookies sem liberar acesso entre origens.

## Decisão

**Equipe**
- Login com e-mail e senha, guardada com Argon2id.
- O login cria uma linha em `sessions`. O navegador recebe um token aleatório de 256 bits, e o banco guarda só o hash.
- O cookie é `HttpOnly`, `Secure` e `SameSite=Lax`. Requisições de escrita também conferem o cabeçalho `Origin`.
- A sessão termina após 7 dias sem uso ou 30 dias no total.
- Sair apaga a sessão. Trocar a senha apaga todas as sessões da pessoa.

**Links enviados por e-mail** (pedido, convite e recuperação de senha)
- O token é calculado por HMAC (assinatura com chave secreta) sobre a finalidade e o ID do registro. Assim, o worker refaz o link sem que ele fique em claro no banco, que guarda só o hash.
- Convite e recuperação têm validade e uso único.

## Alternativas avaliadas

- **JWT com refresh token rotativo.** Foi a primeira proposta. O JWT (credencial assinada) permite validar o usuário sem consultar o banco, o que ajuda quando vários serviços precisam disso. Aqui há um só serviço, e o banco já é consultado a cada requisição. Sobrariam os custos: rotação, detecção de reuso, disputa entre abas e um token que continua válido após sair.
- **Cognito, Auth0 ou Clerk.** Entregam recuperação de senha e segundo fator prontos. Adicionam uma dependência externa crítica, e o vínculo com a loja continuaria no nosso banco. Para um login simples de equipe, o ganho é pequeno. Voltam a ser fortes candidatos se o segundo fator ou o login corporativo virarem requisito.
- **Token no `localStorage`.** Fácil de usar, mas legível por qualquer script malicioso na página.

## Consequências

**Boas**
- Sair, trocar a senha ou remover um funcionário vale na hora.
- Há menos código de segurança próprio para escrever e testar.
- A v1.2 poderá autenticar o WebSocket com o mesmo cookie.

**Ruins**
- Cada requisição da equipe consulta a sessão. Para reduzir escritas, o último uso é atualizado no máximo uma vez por hora.
- Se o banco cair, ninguém entra. Nesse caso, o sistema inteiro já estaria parado.
- Sessões vencidas precisam de limpeza periódica.
- Quem tiver o link do pedido vê o pedido.
- Se o segredo do HMAC vazar, os links ficam em risco. Trocá-lo invalida os antigos.

## Quando rever

- Se outros serviços ou um aplicativo móvel precisarem validar o usuário por conta própria.
- Se surgirem login social, segundo fator ou conta de cliente.
