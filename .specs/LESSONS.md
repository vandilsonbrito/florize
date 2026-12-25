# LESSONS - auto-maintained by scripts/lessons.py

> Machine-owned. Do NOT hand-edit. Changes are overwritten on the next `lessons.py` write.
> Canonical state lives in `.specs/lessons.json`. Edit lessons only via the script.
> promote_threshold=2 distinct features · window_days=45 · quarantine_threshold=2

## Confirmed (load these at Plan/Checks)

Corroborated across multiple features. Safe to apply as guidance.

_none_

## Candidates (under observation - do NOT load as guidance yet)

Seen once or not yet corroborated. Tracked, not trusted.

### L-001 - Teste todo limite de tempo com um valor logo abaixo dele, e não só com um valor folgado.
- signal: `ac_gap` · recurrence: 1 feature(s) · scope: `processos` · harmful: 0
- features: fundacao
- evidence: F1, C38, apps/api/src/shared/process/run-process.ts:8 (processos)
- last seen: 2026-12-24T20:10:32Z

### L-002 - Confira a credencial na configuração que o serviço realmente usa, e não em um endereço montado pelo teste.
- signal: `weak_test` · recurrence: 1 feature(s) · scope: `ambiente` · harmful: 0
- features: fundacao
- evidence: F2, C19, compose.yaml:13 (ambiente)
- last seen: 2026-12-24T20:10:33Z

### L-003 - Trate os sinais de parada antes de carregar os módulos e teste um sinal durante o carregamento.
- signal: `ac_gap` · recurrence: 1 feature(s) · scope: `processos` · harmful: 0
- features: fundacao
- evidence: F3, C37, apps/api/src/shared/process/run-process.ts:28 (processos)
- last seen: 2026-12-24T20:10:33Z

### L-004 - Todo serviço que guarda dados precisa de um volume e de um teste que confere os dados depois de parar e ligar.
- signal: `ac_gap` · recurrence: 1 feature(s) · scope: `ambiente` · harmful: 0
- features: fundacao
- evidence: F4, C11, compose.yaml:113 (ambiente)
- last seen: 2026-12-24T20:10:33Z

### L-005 - Teste os campos do log também nas requisições recusadas antes de chegar à rota.
- signal: `ac_gap` · recurrence: 1 feature(s) · scope: `logs` · harmful: 0
- features: fundacao
- evidence: F5, C44, apps/api/src/shared/http/request-log.ts:43 (logs)
- last seen: 2026-12-24T20:10:33Z

### L-006 - Valide cada parte obrigatória de um endereço de conexão, e não só o formato e o protocolo.
- signal: `ac_gap` · recurrence: 1 feature(s) · scope: `configuracao` · harmful: 0
- features: fundacao
- evidence: F6, C50, apps/api/src/shared/config/env.ts:4 (configuracao)
- last seen: 2026-12-24T20:10:33Z

### L-007 - Quando os testes trocam um valor padrão por variável, confira o valor padrão em um teste próprio.
- signal: `weak_test` · recurrence: 1 feature(s) · scope: `ambiente` · harmful: 0
- features: fundacao
- evidence: F7, C8, scripts/up.ts:16 (ambiente)
- last seen: 2026-12-24T20:10:33Z

### L-008 - Uma prova que consulta o CI não filtra por sucesso e confere o commit da execução.
- signal: `weak_test` · recurrence: 1 feature(s) · scope: `ci` · harmful: 0
- features: fundacao
- evidence: F8, C14, C23 (ci)
- last seen: 2026-12-24T20:10:33Z

### L-009 - Uma prova de regra do GitHub compara o conteúdo da regra e quem pode contorná-la, e não só o tipo.
- signal: `weak_test` · recurrence: 1 feature(s) · scope: `ci` · harmful: 0
- features: fundacao
- evidence: F9, C16, C52 (ci)
- last seen: 2026-12-24T20:10:33Z

### L-010 - Uma verificação de segurança do banco cobre todos os schemas que não são do sistema.
- signal: `ac_gap` · recurrence: 1 feature(s) · scope: `banco` · harmful: 0
- features: fundacao
- evidence: F10, C24, C25, apps/api/scripts/check-rls.ts:17 (banco)
- last seen: 2026-12-24T20:10:33Z

### L-011 - Recuse no endereço de conexão os parâmetros que substituem os definidos pelo código.
- signal: `ac_gap` · recurrence: 1 feature(s) · scope: `banco` · harmful: 0
- features: fundacao
- evidence: F11, C26, apps/api/src/shared/database/database.service.ts:21 (banco)
- last seen: 2026-12-24T20:10:33Z

### L-012 - Teste o que acontece quando um item já escolhido deixa de estar disponível com a página aberta.
- signal: `ac_gap` · recurrence: 1 feature(s) · scope: `web` · harmful: 0
- features: design-system
- evidence: F1, C40, time-slot-picker.tsx:33 (web)
- last seen: 2026-12-25T01:57:06Z

### L-013 - Teste campos com um valor que chega sem foco, como o do preenchimento automático.
- signal: `ac_gap` · recurrence: 1 feature(s) · scope: `web` · harmful: 0
- features: design-system
- evidence: F2, C13, field.tsx:48 (web)
- last seen: 2026-12-25T01:57:07Z

### L-014 - Teste o arraste de arquivos sobre cada parte do componente, e não só sobre o botão.
- signal: `ac_gap` · recurrence: 1 feature(s) · scope: `web` · harmful: 0
- features: design-system
- evidence: F4, C59, photo-upload.tsx:108 (web)
- last seen: 2026-12-25T01:57:07Z

### L-015 - Teste colar um texto novo sobre um campo já preenchido, e não só com o campo vazio.
- signal: `ac_gap` · recurrence: 1 feature(s) · scope: `web` · harmful: 0
- features: design-system
- evidence: F5, C51, cep.ts:37 (web)
- last seen: 2026-12-25T01:57:07Z

### L-016 - Em campos com máscara, teste as teclas Backspace e Delete dos dois lados do separador.
- signal: `ac_gap` · recurrence: 1 feature(s) · scope: `web` · harmful: 0
- features: design-system
- evidence: F6, C51, cep.ts:21 (web)
- last seen: 2026-12-25T01:57:07Z

### L-017 - Teste a troca de um elemento por outro com o mouse já em cima dele.
- signal: `ac_gap` · recurrence: 1 feature(s) · scope: `web` · harmful: 0
- features: design-system
- evidence: F7, C27, toast.tsx:32 (web)
- last seen: 2026-12-25T01:57:07Z

### L-018 - Um teste que proíbe um valor no código procura em todos os tipos de arquivo que podem ter esse valor.
- signal: `weak_test` · recurrence: 1 feature(s) · scope: `web` · harmful: 0
- features: design-system
- evidence: F8, C2, component-styles.unit.test.ts:13 (web)
- last seen: 2026-12-25T01:57:07Z

### L-019 - A prova de um critério aponta para o teste que confere o critério inteiro.
- signal: `weak_test` · recurrence: 1 feature(s) · scope: `provas` · harmful: 0
- features: design-system
- evidence: F9, C68, C84, tasks.md (provas)
- last seen: 2026-12-25T01:57:08Z

### L-020 - Confira o que um comando do CI executa, e não só que o CI chama o comando.
- signal: `weak_test` · recurrence: 1 feature(s) · scope: `ci` · harmful: 0
- features: design-system
- evidence: F10, C87, ci.unit.test.ts:78 (ci)
- last seen: 2026-12-25T01:57:08Z

### L-021 - Todo texto livre entra no teste de palavra longa em 320 px.
- signal: `ac_gap` · recurrence: 1 feature(s) · scope: `web` · harmful: 0
- features: design-system
- evidence: F11, C89, time-slot-picker.module.css (web)
- last seen: 2026-12-25T01:57:08Z

### L-022 - Confira o foco pelo teclado também nos motores do Safari e do Firefox.
- signal: `ac_gap` · recurrence: 1 feature(s) · scope: `web` · harmful: 0
- features: design-system
- evidence: F12, C81, base.css (web)
- last seen: 2026-12-25T01:57:08Z

### L-023 - Ligue o relógio falso antes do instante em que ele vai parar, para o teste não depender da velocidade da máquina.
- signal: `gate_fail` · recurrence: 1 feature(s) · scope: `testes` · harmful: 0
- features: design-system
- evidence: C49, apps/web/test/browser.ts:50 (testes)
- last seen: 2026-12-25T01:57:08Z

### L-024 - Teste o botão voltar também depois que a pessoa é levada para fora da área protegida.
- signal: `ac_gap` · recurrence: 1 feature(s) · scope: `web` · harmful: 0
- features: cadastro-e-login
- evidence: F1, C43, check-again-on-history.tsx (web)
- last seen: 2026-12-25T11:46:29Z

### L-025 - Com o relógio parado, espere a página tratar o mouse antes de avançar o tempo.
- signal: `gate_fail` · recurrence: 1 feature(s) · scope: `testes` · harmful: 0
- features: cadastro-e-login
- evidence: DSYS-76, apps/web/test/toast.int.test.ts (testes)
- last seen: 2026-12-25T11:46:29Z

### L-026 - Confira se o nome do teste citado na prova existe, antes de rodar todas as provas.
- signal: `gate_fail` · recurrence: 1 feature(s) · scope: `provas` · harmful: 0
- features: cadastro-e-login
- evidence: C73, C75, tasks.md (provas)
- last seen: 2026-12-25T11:46:29Z

### L-027 - A tela não guarda cópia do que é do servidor: depois de mudar, peça a página de novo e teste Voltar e duas abas.
- signal: `ac_gap` · recurrence: 1 feature(s) · scope: `apps/web, estado do servidor` · harmful: 0
- features: configuracao-da-loja
- evidence: CONF-24 (apps/web, estado do servidor)
- last seen: 2026-12-25T14:38:44Z

### L-028 - Quando a resposta de salvar chega, só troque o campo que ainda está como foi enviado.
- signal: `ac_gap` · recurrence: 1 feature(s) · scope: `apps/web, formulários` · harmful: 0
- features: configuracao-da-loja
- evidence: CONF-03 (apps/web, formulários)
- last seen: 2026-12-25T14:38:45Z

### L-029 - Teste de valores salvos usa valores diferentes dos iniciais, ou um valor fixo na tela passa.
- signal: `weak_test` · recurrence: 1 feature(s) · scope: `apps/web, testes de formulário` · harmful: 0
- features: configuracao-da-loja
- evidence: CONF-02 (apps/web, testes de formulário)
- last seen: 2026-12-25T14:38:45Z

### L-030 - O teste de dado pessoal em log passa por toda rota que muda o dado, aceita e recusada, e não por atalho no banco.
- signal: `weak_test` · recurrence: 1 feature(s) · scope: `apps/api, testes de log` · harmful: 0
- features: configuracao-da-loja
- evidence: CONF-37 (apps/api, testes de log)
- last seen: 2026-12-25T14:38:45Z

### L-031 - O Next.js manda o título separado da página: espere o título e tire document-title do axe quando a página é pedida de novo.
- signal: `gate_fail` · recurrence: 1 feature(s) · scope: `apps/web, testes com axe` · harmful: 0
- features: configuracao-da-loja
- evidence: CONF-38 (apps/web, testes com axe)
- last seen: 2026-12-25T14:38:45Z

### L-032 - Para provar que uma espera dobra, meça pelo menos três: nas duas primeiras, dobrar e somar dão o mesmo valor.
- signal: `weak_test` · recurrence: 1 feature(s) · scope: `testes de espera e repetição` · harmful: 0
- features: equipe-e-senha
- evidence: TEAM-07 (testes de espera e repetição)
- last seen: 2026-12-25T17:54:03Z

### L-033 - Prove que duas gravações são uma só fazendo falhar a última, e não só a primeira.
- signal: `weak_test` · recurrence: 1 feature(s) · scope: `apps/api, transações` · harmful: 0
- features: equipe-e-senha
- evidence: TEAM-38 (apps/api, transações)
- last seen: 2026-12-25T17:54:03Z

### L-034 - Teste de isolamento precisa de um registro parecido em outra loja ou conta: com um só, tirar o filtro não faz nenhum teste falhar.
- signal: `weak_test` · recurrence: 1 feature(s) · scope: `apps/api, isolamento` · harmful: 0
- features: equipe-e-senha
- evidence: TEAM-52 (apps/api, isolamento)
- last seen: 2026-12-25T17:54:03Z

### L-035 - Enquanto o pedido é enviado, a janela de confirmação não fecha: desistir depois de enviar engana a pessoa e esconde a falha.
- signal: `ac_gap` · recurrence: 1 feature(s) · scope: `apps/web, janelas de confirmação` · harmful: 0
- features: equipe-e-senha
- evidence: TEAM-49 (apps/web, janelas de confirmação)
- last seen: 2026-12-25T17:54:03Z

### L-036 - Página com segredo no endereço manda Referrer-Policy por cabeçalho HTTP: a marca meta chega depois dos primeiros arquivos.
- signal: `ac_gap` · recurrence: 1 feature(s) · scope: `apps/web, links com segredo` · harmful: 0
- features: equipe-e-senha
- evidence: TEAM-70 (apps/web, links com segredo)
- last seen: 2026-12-25T17:54:03Z

### L-037 - Antes de cronometrar um processo recém-iniciado, faça uma requisição de aquecimento: a primeira é muito mais lenta.
- signal: `gate_fail` · recurrence: 1 feature(s) · scope: `testes com limite de tempo` · harmful: 0
- features: equipe-e-senha
- evidence: FUND-39 (testes com limite de tempo)
- last seen: 2026-12-25T17:54:03Z

### L-038 - Regra que vale ao criar e ao editar precisa de um teste em cada caminho: tirar a regra de um deles não faz falhar o teste do outro.
- signal: `weak_test` · recurrence: 1 feature(s) · scope: `apps/api, criar e editar` · harmful: 0
- features: produtos
- evidence: PROD-22 (apps/api, criar e editar)
- last seen: 2026-12-25T22:58:15Z

### L-039 - Para provar que uma situação é conferida depois da trava, segure a linha em outra transação, mude a linha, solte e veja a resposta.
- signal: `weak_test` · recurrence: 1 feature(s) · scope: `apps/api, concorrência` · harmful: 0
- features: produtos
- evidence: PROD-51 (apps/api, concorrência)
- last seen: 2026-12-25T22:58:15Z

### L-040 - Teste de limpar ou mudar a busca começa na segunda página: na primeira, manter a página não faz nada falhar.
- signal: `weak_test` · recurrence: 1 feature(s) · scope: `apps/web, listas com páginas` · harmful: 0
- features: produtos
- evidence: PROD-54 (apps/web, listas com páginas)
- last seen: 2026-12-25T22:58:15Z

### L-041 - Depois de uma resposta perdida, a nova tentativa manda tudo o que a tela mostra: o servidor pode ter gravado outra coisa.
- signal: `ac_gap` · recurrence: 1 feature(s) · scope: `apps/web, formulários com nova tentativa` · harmful: 0
- features: produtos
- evidence: PROD-67 (apps/web, formulários com nova tentativa)
- last seen: 2026-12-25T22:58:15Z

### L-042 - Todo envio tem um limite de tempo sem avanço, além do limite total: um serviço travado não fecha a conexão.
- signal: `ac_gap` · recurrence: 1 feature(s) · scope: `apps/web, envio de arquivos` · harmful: 0
- features: produtos
- evidence: PROD-25 (apps/web, envio de arquivos)
- last seen: 2026-12-25T22:58:15Z

### L-043 - O ID do critério fica no título do teste: em um comentário, a prova não aparece na saída.
- signal: `gate_fail` · recurrence: 1 feature(s) · scope: `títulos dos testes` · harmful: 0
- features: produtos
- evidence: PROD-13 (títulos dos testes)
- last seen: 2026-12-25T22:58:15Z

## Quarantined (failed when applied - ignore)

A confirmed lesson that recurred alongside failure. Kept for the maintainer to review.

_none_
