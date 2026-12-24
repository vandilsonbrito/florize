# Design System Design

**Spec**: `.specs/features/design-system/spec.md`
**Contracts**: `.specs/features/design-system/contracts.md`
**Status**: Approved
**Approved**: 2026-12-24 - user: "aprovo o design e as 38 tarefas, com as recomendações"

---

## Architecture Overview

Os componentes ficam na web e só cuidam de aparência e interação. A tela entrega os dados prontos e recebe os avisos por funções. Uma página única, `/componentes`, mostra os 28 e é o lugar onde os testes no navegador acontecem.

```mermaid
graph TD
    TOK["Tokens, fonte e logo"] --> CMP["28 componentes<br/>um por pasta, com CSS Modules"]
    FN["Funções puras<br/>prazo, horário, CEP, fotos, status"] --> CMP
    CMP --> PAGE["/componentes<br/>só com COMPONENTS_PAGE=on"]
    CMP -.->|"specs seguintes"| APP["Vitrine e painel"]
    PAGE --> TEST["Vitest abre o Chromium<br/>teclado, foco, medidas e axe"]
    PAGE --> CAP["Imagem a 1280 px<br/>comparada com as capturas"]
```

### Como escrever os estilos

| Opção | Vantagem | Custo |
|---|---|---|
| **A. CSS Modules (escolhida pelo usuário)** | O CSS aprovado entra quase igual, e o estilo de um componente não afeta outro. Já vem no Next.js | Um arquivo a mais por componente |
| B. Um arquivo único | O mais rápido | Uma mudança pode afetar outra tela sem ninguém notar |
| C. Tailwind | Popular e rápido para telas novas | Reescrever o visual aprovado, com risco de diferenças |

### Como testar no navegador

Medido em um protótipo com Botao e Janela.

| Opção | Vantagem | Custo |
|---|---|---|
| **A. Vitest abre o Chromium pela biblioteca `playwright` (escolhida)** | Mesmo executor e comando de hoje, contra o mesmo servidor da imagem de produção. 4 pacotes novos | Sem as esperas automáticas do `@playwright/test`; usa `expect.poll` |
| B. `@playwright/test` | A forma recomendada pelo Playwright | Segundo executor e segunda configuração. Muda a instalação do Next no lockfile |
| C. Vitest em modo navegador | Monta um componente isolado | Não abre a página do Next, então não atende DSYS-15, 53, 118, 129 e 141. 18 pacotes novos |

---

## Code Reuse Analysis

### Existing Components to Leverage

| Component | Location | How to Use |
| --------- | -------- | ---------- |
| Estilo aprovado | `docs/design/design-system/componentes.css` | Cada bloco vai para o módulo do seu componente |
| Tokens e fonte | `docs/design/design-system/tokens.css`, `fonts/` | Copiados para `apps/web/src/styles/`, com teste de igualdade |
| Porta livre | `apps/api/test/free-port.ts` | Servidor dos testes no navegador |
| Processo de teste | `apps/api/test/processes.ts` | Liga o servidor standalone |
| Comando único | `scripts/up.ts` | Ganha mais um endereço |

### Integration Points

| System | Integration Method |
| ------ | ------------------ |
| Ambiente local | `COMPONENTS_PAGE: 'on'` no serviço `web` do `compose.yaml` e no comando `dev` da web |
| CI | Um passo no job `integration` instala o Chromium. Nenhum job novo, então a proteção das branches não muda |
| Api e banco | Nenhuma. A página funciona com os dois desligados |

---

## Components

As interfaces completas estão em `contracts.md`. Um componente por pasta, em `apps/web/src/components/<nome>/`, com o `.tsx`, o `.module.css`, as funções puras e os testes de unidade.

| Grupo | Componentes no código (nome no documento) |
|---|---|
| Base | `Button` (Botao), `IconButton` (BotaoDeIcone), `StatusBadge` (Situacao), `Logo` (Logo) |
| A. Formulários | `Field` (Campo), `CepField` (CampoCep), `Checkbox` e `RadioGroup` (Marcacao), `Switch` (Interruptor) |
| B. Navegação e dados | `Tabs` (Abas), `Pagination` (Paginacao), `FilterGroup` (Filtros), `Table` (Tabela), `ScheduleEditor` (EditorDaAgenda) |
| C. Avisos e estados | `Alert` (Alerta), `Toast` (AvisoTemporario), `ConfirmDialog` (Janela), `Loading` (Carregamento), `ScreenState` (EstadoDeTela) |
| D. Compra | `TimeSlotPicker` (SeletorDeHorario), `CapacityIndicator` (IndicadorDeCapacidade), `PaymentDeadline` (PrazoDaReserva), `CheckoutSteps` (Etapas), `ProductCard` (CartaoDeProduto) |
| E. Pedido e painel | `OrderCard` (CartaoDePedido), `Timeline` (LinhaDoTempo), `DashboardMenu` (MenuDoPainel), `PhotoUpload` (EnvioDeFotos), `Card` (Cartao) |

### Página de componentes

- **Purpose**: mostrar os 28 componentes e servir de alvo para os testes no navegador
- **Location**: `apps/web/src/app/componentes/`, com um arquivo de exemplo por componente em `examples/`
- **Interfaces**: `GET /componentes` responde 200 com `COMPONENTS_PAGE=on` e 404 em qualquer outro caso
- **Dependencies**: `connection()` do Next, para a resposta não ficar congelada no build
- **Reuses**: os 28 componentes

### Apoio aos testes no navegador

- **Purpose**: ligar o servidor standalone e abrir o Chromium uma vez por arquivo de teste
- **Location**: `apps/web/test/browser.ts`
- **Interfaces**: `startBrowser(): Promise<{ openPage(options?): Promise<Page>; stop(): Promise<void> }>`
- **Dependencies**: `playwright` 1.66.1 (Apache-2.0) e `@axe-core/playwright` 4.14.1 (MPL-2.0), só de desenvolvimento
- **Reuses**: `findFreePort` e `startProcess`

---

## Execution Model

O usuário pediu agentes em paralelo. Isso muda a regra padrão da skill, que executa os lotes em sequência:

1. **Base (fase 1), um agente.** Instala as dependências e cria a página já com um arquivo de exemplo vazio por componente. Depois disso, ninguém mais edita arquivos comuns.
2. **Componentes (fases 2 a 6), cinco agentes ao mesmo tempo.** Cada um trabalha em uma cópia separada do repositório (`git worktree`) e edita só as pastas e os exemplos do seu grupo.
3. **Testes pesados, um por vez.** Build e testes no navegador usam uma trava comum aos cinco agentes, porque a máquina já deu falhas falsas quando sobrecarregada.
4. **Fechamento (fase 7), um agente**, depois que o orquestrador junta os cinco grupos e roda todas as verificações.

Os agentes das fases 2 a 6 não editam `tasks.md` nem `spec.md`, para não haver conflito. O orquestrador marca as tarefas ao juntar cada grupo.

São três pull requests: base, componentes e fechamento.

---

## Error Handling Strategy

| Error Scenario | Handling | User Impact |
| -------------- | -------- | ----------- |
| `COMPONENTS_PAGE` ausente ou com outro valor | `notFound()` | 404, sem o conteúdo da página |
| A fonte não carrega | Fonte reserva de `font-sans` | Texto legível com outra letra |
| Arquivo recusado no envio de fotos | Validação antes de avisar a tela | Nome do arquivo e o motivo |
| Relógio do aparelho errado | Diferença calculada pela hora do servidor | O mesmo tempo restante |
| Código de situação novo sem texto | Tabela tipada por código | O build falha antes de chegar a alguém |

---

## Risks & Concerns

| Concern | Location (file:line) | Impact | Mitigation |
| ------- | -------------------- | ------ | ---------- |
| O `aria-label` dos dias não contém o texto visível | `docs/design/design-system/componentes/SeletorDeHorario.html:6` | Reprova no axe; quem usa comando de voz não aciona o botão | Texto oculto dentro do botão. Medido: passa, com o mesmo visual |
| O `<dialog>` nativo não prende o Tab e foca o botão perigoso | `docs/design/design-system/componentes/Janela.md:3` | DSYS-78 e DSYS-79 reprovam | Foco inicial explícito e poucas linhas para o Tab |
| `loading.tsx` ou `<Suspense>` acima da verificação da página | `apps/web/src/app/componentes/page.tsx` | O 404 vira 200 | O teste do DSYS-141 confere o código da resposta |
| O JavaScript dos exemplos fica nos arquivos públicos | `apps/web/src/app/componentes/examples/` | Alguém pode ler os exemplos | Só dados fictícios nos exemplos |
| O Dockerfile da web não copia `public/` | `apps/web/Dockerfile` | Logo ou fonte faltariam na imagem | Importar os arquivos pelo código |
| Letras desenhadas de outro jeito no Linux | `.github/workflows/ci.yml` | Comparar pixels reprovaria sem defeito | O teste confere medidas e gera a imagem; a comparação é visual |
| Tempo e memória do job `integration` com o navegador | `.github/workflows/ci.yml` | CI mais lento, talvez instável | Medir na primeira execução. Se faltar recurso, separar em outro job, com autorização para mudar a proteção |
| Testes só no Chromium | `apps/web/test/browser.ts` | Diferenças no Safari e no Firefox passam despercebidas | Conferir no Safari e no Firefox durante o walk |
| Página recuperada do cache traz hora do servidor antiga | `contracts.md`, PaymentDeadline | Contagem com tempo a mais | Registrado para `pagamento-asaas`: a tela busca a hora de novo, e o servidor decide o fim |

---

## Tech Decisions (only non-obvious ones)

| Decision | Choice | Rationale |
| -------- | ------ | --------- |
| Biblioteca de componentes | Nenhuma | `<dialog>`, `<input>` e pouco código próprio atendem aos 90 critérios |
| Ícones | `lucide-react` 1.96.0 (ISC) | Os desenhos dos exemplos são idênticos aos da biblioteca. Cerca de 1 a 4 KB para 25 ícones |
| Fonte | `@font-face` do próprio `tokens.css` | `next/font` troca o nome da família e quebra a igualdade dos tokens |
| Imagem para comparar | Janela de 1280 px com escala 1,5 | Dá exatamente as medidas das capturas |
| Conflito entre documentos | Critério, depois captura, depois `.md`, depois `.html` e `CSS` | A spec diz que a captura vale. Os 30 casos estão em `contracts.md` |
