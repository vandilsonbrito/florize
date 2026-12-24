# Como contribuir

O projeto segue o Git Flow, com pull requests pequenos e commits no padrão Conventional Commits.

## Branches

| Branch | Sai de | Volta para | Uso |
|---|---|---|---|
| `main` | - | - | Só versões prontas. É dela que sai a publicação |
| `develop` | `main` | - | Reúne o trabalho aprovado para a próxima versão |
| `feat/*` | `develop` | `develop` | Funcionalidade nova |
| `fix/*`, `docs/*`, `chore/*`, `ci/*` | `develop` | `develop` | Outros trabalhos. O prefixo é o tipo principal dos commits |
| `release/*` | `develop` | `main` e `develop` | Últimos ajustes de uma versão, como `release/1.0.0` |
| `hotfix/*` | `main` | `main` e `develop` | Correção urgente do que está publicado |

Cada versão que chega à `main` recebe uma tag, como `v1.0.0`. O número segue o [Versionamento Semântico](https://semver.org/lang/pt-BR/).

## Commits

O formato é `tipo(escopo): descrição`, em inglês, no imperativo e sem ponto final. O escopo é opcional.

```
feat(api): add health endpoint
fix(db): reject overlapping delivery windows
docs: explain how to run the project
```

| Tipo | Quando usar |
|---|---|
| `feat` | Funcionalidade nova |
| `fix` | Correção de defeito |
| `docs` | Documentação |
| `test` | Só testes |
| `refactor` | Mudança de código sem mudar o comportamento |
| `perf` | Melhoria de desempenho |
| `build`, `ci`, `chore` | Imagens e dependências, CI, e manutenção |

- O formato é conferido a cada commit. O `pnpm install` ativa essa verificação.
- Cada commit traz uma única mudança, com os testes dela, e passa nas verificações.
- Mudança incompatível leva `!` depois do tipo e uma nota `BREAKING CHANGE:` no corpo.

## Pull requests

- São abertos contra a `develop`. Só `release/*` e `hotfix/*` vão para a `main`.
- Título e descrição em inglês. O título segue o formato dos commits.
- A descrição diz o que mudou, por quê, como foi validado e quais são os riscos.
- O merge usa merge commit, sem squash, para preservar os commits atômicos.
