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

## Quarantined (failed when applied - ignore)

A confirmed lesson that recurred alongside failure. Kept for the maintainer to review.

_none_
