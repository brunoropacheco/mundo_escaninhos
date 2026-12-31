---
title: 'Mini-Dashboard, listagem de alunos, filtros, busca e alerta de duplicidades'
type: feature
ticket: '1'
created: '2026-12-31'
status: built
baseline_revision: 'd611231de776746829c14ed90d00c95e743ce084'
route: full
route_source: pinned
risk: low
review: quick
review_source: pinned
lenses_ran: [quick]
review_loop_iteration: 0
context:
  - '_bmad-output/ux-system-mundo-dos-escaninhos/DESIGN.md'
  - '_bmad-output/ux-system-mundo-dos-escaninhos/EXPERIENCE.md'
  - '_bmad-output/ux-system-mundo-dos-escaninhos/mockups/sistema-escaninhos.html'
  - '_bmad-output/arch-spine-mundo-dos-escaninhos/arch-spine-mundo-dos-escaninhos.md'
  - '_bmad-output/prd-mundo-dos-escaninhos/prd-mundo-dos-escaninhos.md'
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Traces:** E02-REQ-01, E02-REQ-02, E02-REQ-03, E02-REQ-04, E02-REQ-05, OKR-1, INV-1, INV-2, INV-5

**Problem:** Após `E01`, a gerente sincroniza alunos de 2027 no banco, mas ainda não visualiza os 3 indicadores prioritários por unidade ativa no topo nem consegue listar, filtrar, buscar ou identificar duplicidades entre os alunos cadastrados.

**Approach:** Criar `src/modules/students` para consultar KPIs e alunos de 2027 apenas das 6 unidades ativas (com detecção de homônimos por nome normalizado), renderizar o Mini-Dashboard global clicável em `AppShell`, disponibilizar a consulta autenticada em `GET /api/students` e substituir o placeholder de `/alunos` pela listagem interativa com filtros combinados, busca sem acentos e `StudentCard` aderente a `DESIGN.md`/`EXPERIENCE.md`.

## Boundaries & Constraints

**Always:**
- `INV-1` (Acesso por conta Google autorizada): toda página e API de alunos valida a allowlist no servidor (fail-closed).
- `INV-2` (Proteção de dados pessoais — LGPD): negar acesso sem sessão (`401` com `Cache-Control: no-store` na API, `307` para `/login?reason=expired` na página) sem expor PII; nunca logar nomes, telefones, e-mails ou senhas.
- `INV-5` (Pagamento obrigatório antes da alocação): cards `Pendente` nunca exibem ação `Associar escaninho`.
- Filtrar estritamente `school_units.status = 'active'` em KPIs, API, listagem e filtros (`AD-4`).
- Manter alvos táteis `>= 48px`, paleta Alto Contraste Diário (`DESIGN.md`) e funcionamento somente leitura quando `navigator.onLine = false` (`AD-7`).

**Never:**
- Nunca exibir `Unidade Buritis` (`pending_setup`) em listagens, contagens, KPIs ou filtros, mesmo se seu `id`/`slug` for passado na query.
- Nunca somar valores financeiros ou calcular receita sobre `reference_annual_price_cents`; `Valor ref.` aparece somente em tom neutro no topo e em cards `Pendente`.
- Nunca excluir ou mesclar registros duplicados automaticamente (apenas selo visual `"Possível duplicidade"`).
- Não implementar escopo de `2.2` (mutação de pagamento, guarda B1, links `wa.me`, botões de ação `Associar escaninho`/`Cartão de Senha`, sheet `Lista p/ escola`) nem escopo de `E03` (mapa interativo/alocação).

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|---|---|---|---|---|
| E02-REQ-01 | KPIs globais por unidade ativa | Unidade ativa com 64 escaninhos (2 com `allocation.status = 'active'`, 1 `in_maintenance = true`), 3 `paid` sem armário e 4 `pending` em `/alunos`, `/mapa` ou `/senhas` | Mini-Dashboard exibe `61` (`Escaninhos livres` → `/mapa`), `3` (`Pagos sem armário`, destaque índigo `2px` `--brand-primary`/`--brand-soft` → `/alunos` filtrado `paid` + `unallocated`) e `4` (`Aguardando pagto` → `/alunos` filtrado `pending`) | Unidade sem alunos/alocações exibe `totalLockers - manutenção`, `0`, `0` |
| E02-REQ-02 | Filtros combinados, busca sem acentos e isolamento de Buritis | Alunos em unidade ativa + aluno em `Unidade Buritis`; filtro `payment` + `allocation` + busca `"joao"` sobre `"João Pedro"` | Retorna apenas correspondentes da unidade ativa; `"joao"` casa `"João Pedro"`; `Unidade Buritis` nunca aparece em KPIs, API ou UI | Parâmetros de query inválidos em `GET /api/students` retornam `400` sem PII |
| E02-REQ-03 | Card do aluno, `Valor ref.` e duplicidades | Cards `Pendente`, `Pago`, `Alocado` (`Armário 42`) e 2 homônimos normalizados na mesma unidade (ex.: `"João Pedro"` e `"Joao  Pedro"`) + homônimo em outra unidade | Exibe nome, série, turno, responsável, `Setor Desejado` (quando preenchido), `Altura`, status (`Pendente`/`Pago`/`Armário 42`); `Valor ref.` só no `Pendente`; sem `Associar escaninho` no `Pendente` (`INV-5`); selo `"Possível duplicidade"` só nos homônimos da mesma unidade, mesmo sob filtro | `desiredSectorName = null` omite o chip de setor sem quebrar layout |
| E02-REQ-04 | Estados vazios de `/alunos` | (a) Filtro/busca retorna 0 alunos em unidade populada; (b) unidade ativa com 0 alunos sincronizados | (a) `"Nenhum aluno encontrado para este filtro"` + botão `Limpar filtros` (restaura todos os filtros e busca); (b) `"Nenhum aluno sincronizado nesta unidade"` + botão `Sincronizar agora` | Sem erro; `Sincronizar agora` desabilitado offline |
| E02-REQ-05 | Guarda fail-closed e modo offline | (a) `GET /api/students` ou `/alunos` sem sessão ou fora da allowlist; (b) `navigator.onLine = false` | (a) `401` (`Cache-Control: no-store`) na API e redirect `307` `/login?reason=expired` na página sem PII; (b) faixa offline visível, consulta/filtros/busca continuam ativos e botões de gravação/sync desabilitados | Sessão inválida nunca consulta `students` no banco |

</frozen-after-approval>

## Code Map

- `src/db/schema.ts` -- Tabelas prontas (`schoolUnits`, `lockers`, `students`, `allocations`); nenhuma migration SQL nova necessária.
- `src/modules/schools/queries.ts` -- Reutilizar `DEFAULT_CYCLE_YEAR = 2027` e `getActiveSchoolUnits()`. Não alterar contrato público existente.
- `src/modules/auth/guard.ts` -- Reutilizar `requireManagerSession()` (páginas) e `requireApiManagerSession()` (`GET /api/students`).
- `src/lib/format.ts` -- Reutilizar `formatPriceRefBrl()` e `formatTimeSp()`.
- `src/lib/logger.ts` -- Reutilizar `logger` / `extractSafeErrorCode` (allowlist anti-PII).
- `app/(app)/layout.tsx` -- Carrega `units`, `syncOverview` e passará `initialUnitKpis` (via `getActiveUnitsKpis()`) ao `AppShell`.
- `src/components/app-shell.tsx` -- Cromia global (`AppShellContext`, seletor 2 linhas, faixa `Valor ref.`, banners, abas); adicionar Mini-Dashboard global clicável, estado compartilhado de filtros de `Alunos` e `router.refresh()` após sync bem-sucedido. Preservar padrão de estado derivado React 19 (zero `setState` síncrono em `useEffect`).
- `app/(app)/alunos/page.tsx` -- Converter em Server Component protegido (`requireManagerSession()`), carregar `listActiveUnitStudents()` + `searchParams` iniciais e renderizar `StudentsListView`.
- `tests/app-shell.test.tsx` -- Atualizar testes que renderizam `<AlunosPage />` diretamente (passando a usar `StudentsListView` e adicionando cobertura de `AlunosPage` async) sem perder nenhum caso de `E01`.
- `tests/helpers/postgres-test-db.ts` -- Reutilizar `createTestPostgres()` (PostgreSQL real / PGlite) para testes de integração SQL.

## Tasks & Acceptance

**Execution:**
- [x] `src/modules/students/filters.ts` -- Criar helpers puros `normalizeStudentName`, tipos de filtro (`PaymentFilter`, `AllocationFilter`, `StudentFilters`), `computeDuplicateStudentIds`, `filterStudents` e parser de query params (`parseStudentFilterParams`) -- Compartilhado entre queries SQL, `GET /api/students` e cliente React para garantir paridade exata de busca sem acentos e detecção de duplicidades.
- [x] `src/modules/students/queries.ts` -- Implementar `getActiveUnitsKpis(db, cycleYear)` e `listActiveUnitStudents(db, options)` filtrando `school_units.status = 'active'`, derivando `allocatedLockerNumber` via `LEFT JOIN allocations` (`status = 'active'`) + `lockers`, calculando `possibleDuplicate` por unidade antes de sub-filtros e sem expor telefones ou `Unidade Buritis` -- Fornece a camada de domínio `modules/students` para `2.1` e base para `2.2`.
- [x] `app/api/students/route.ts` -- Criar `GET /api/students` com `requireApiManagerSession()`, validação Zod de query params (`unitId`/`unitSlug`, `payment`, `allocation`, `q`), `Cache-Control: no-store` e logs estruturados sem PII -- Cumpre `E02-REQ-02` e `E02-REQ-05` (`INV-1`/`INV-2`).
- [x] `src/components/mini-dashboard.tsx` -- Criar componente do Mini-Dashboard (3 cards clicáveis com alvo tátil `>= 48px`, `Escaninhos livres` como `<Link href="/mapa">`, `Pagos sem armário` com destaque índigo `2px` `--brand-primary`/`--brand-soft` e `Aguardando pagto`) -- Implementa `E02-REQ-01` conforme `DESIGN.md` e `EXPERIENCE.md`.
- [x] `src/components/app-shell.tsx` e `app/(app)/layout.tsx` -- Carregar `initialUnitKpis` no layout autenticado, renderizar `<MiniDashboard />` na cromia global de `AppShell` (visível em `Alunos`, `Mapa` e `Senhas`), expor `studentFilters` / `setStudentFilters` / `applyKpiFilter` / `resetStudentFilters` no `AppShellContext` e disparar `router.refresh?.()` após sync bem-sucedido -- Conecta KPIs globais à navegação/filtragem entre abas sem regressão de `E01`.
- [x] `src/components/student-card.tsx` e `src/components/students-list-view.tsx` e `app/(app)/alunos/page.tsx` -- Criar `StudentCard` (nome, série, turno, responsável, `Setor Desejado`, `Altura`, badge `Pendente`/`Pago`/`Armário N`, `Valor ref.` só no `Pendente`, selo `"Possível duplicidade"`, slot opcional `actions` para `2.2`, sem `Associar escaninho` em `Pendente`), `StudentsListView` (busca por nome, chips de Pagamento e Alocação, grade responsiva 1/2 colunas, estados vazios com `Limpar filtros` e `Sincronizar agora`) e Server Component `app/(app)/alunos/page.tsx` com `requireManagerSession()` -- Entrega `E02-REQ-02`, `E02-REQ-03`, `E02-REQ-04` e `E02-REQ-05`.
- [x] `tests/students-queries.test.ts`, `tests/students-api-and-page.test.ts`, `tests/students-ui.test.tsx` e ajuste em `tests/app-shell.test.tsx` -- Cobrir toda a matriz I/O: KPIs reais em PostgreSQL/PGlite (ocupados + manutenção + pagos sem armário + pendentes + isolamento de Buritis), filtros/busca/duplicidades, guarda `401`/`307` sem PII, Mini-Dashboard clicável nas 3 abas, cards `Pendente`/`Pago`/`Alocado`, estados vazios e modo offline -- Garante verificação automatizada completa sem quebrar a suíte de `E01`.

**Acceptance Criteria:**
- E02-REQ-01 (OKR-1): WHEN the manager navigates between `/alunos`, `/mapa`, and `/senhas`, the global shell shall display the active unit's `Escaninhos livres`, priority `Pagos sem armário`, and `Aguardando pagto` counts and navigate/filter on one tap.
- E02-REQ-02: WHEN the manager combines payment filter, allocation filter, and accent-insensitive name search on an active unit, the system shall return only matching 2027 students of that active unit and never expose `Unidade Buritis`.
- E02-REQ-03 (INV-5): WHEN student cards render for `Pendente`, `Pago`, and `Alocado` states, each card shall display `Setor Desejado` (when present), `Altura`, neutral `Valor ref.` only while `Pendente`, `"Possível duplicidade"` on same-unit normalized-name homonyms, and never render `Associar escaninho` for `Pendente`.
- E02-REQ-04: WHEN filters or search return zero students in a populated unit, the `Alunos` screen shall display `"Nenhum aluno encontrado para este filtro"` with a `Limpar filtros` button; WHEN the unit has zero synced students, it shall keep `"Nenhum aluno sincronizado nesta unidade"` with `Sincronizar agora`.
- E02-REQ-05 (INV-1, INV-2): WHEN unauthenticated or unauthorized requests hit `GET /api/students` or `/alunos`, the server shall return `401` (`no-store`) or `307` (`/login?reason=expired`) with zero PII; WHEN `navigator.onLine` is false, read-only filtering and search shall remain usable while write/sync controls stay disabled.

## Implementation Notes

- 2026-12-31: Implementado `src/modules/students/{filters,queries}.ts`, `app/api/students/route.ts`, `src/components/{mini-dashboard,student-card,students-list-view}.tsx`, integração global em `src/components/app-shell.tsx` e `app/(app)/layout.tsx`, e `app/(app)/alunos/page.tsx` como Server Component protegido. Verificação completa passou (`lint`, `typecheck`, `vitest` 12/12 arquivos · 62/62 testes, `next build` + `dist/db-deploy.mjs`).
- 2026-12-31 (pós-revisão `quick`): Aplicados 2 patches (`Cache-Control: no-store` no `401` de `src/proxy.ts` e estado único de filtros via `useSearchParams()` + `window.history.replaceState` em `src/components/app-shell.tsx`/`students-list-view.tsx`). Re-verificação completa passou (`lint`, `typecheck`, `vitest` 12/12 arquivos · 63/63 testes, `next build` + `dist/db-deploy.mjs`).

## Plan Change Log

## Review Triage Log

### Pass 1 (`quick`) — Verdicts: 0 high, 2 medium, 0 low, 0 false, 0 maybe-false

| # | Lens | Location | Verdict | Route | Evidence & Action |
|---|---|---|---|---|---|
| 1 | `quick` | `src/proxy.ts:38-48` vs `app/api/students/route.ts` | `medium` | `patch` | Confirmado em `src/proxy.ts`: `evaluateProxyRequest` intercepta `/api/*` (incluindo `GET /api/students`) antes do Route Handler e retorna `401` sem header `Cache-Control: no-store`, violando `E02-REQ-05`/`INV-2`. Ação: adicionar `headers: { 'Cache-Control': 'no-store' }` no `401` de `src/proxy.ts` e cobrir em `tests/students-api-and-page.test.ts`. |
| 2 | `quick` | `src/components/app-shell.tsx:183-186,214-246` e `src/components/students-list-view.tsx:51` | `medium` | `patch` | Confirmado: estado de filtros dividido entre `shellFiltersState` (`AppShell`) e `initialFilters` (`AlunosPage` `searchParams`) deixa `MiniDashboard` (`aria-pressed`) dessincronizado em carga direta `/alunos?payment=...`, mantém querystring obsoleta após alterar/limpar filtros e faz `hasShellFilterOverride` ignorar navegações subsequentes com novos `searchParams`. Ação: derivar `studentFilters` em `AppShell` a partir de `useSearchParams()` com override vinculado à chave da URL atual + `window.history.replaceState` em `/alunos` (compatível com offline `AD-7`) e cobrir nos testes de UI. |

## Design Notes

- **Cálculo de KPIs sem `Promise.all` dentro de `tx` e isolado de `pending_setup`:** `getActiveUnitsKpis` consulta `school_units WHERE status = 'active'` e agrega `lockers` (livres = `in_maintenance = false` e `NOT EXISTS` alocação ativa no `cycleYear`) e `students` (`LEFT JOIN allocations` ativa no `cycleYear`) por `school_unit_id`, devolvendo um mapa indexado por `schoolUnitId` com fallback zerado para toda unidade ativa.
- **Detecção de duplicidades pré-filtro:** `listActiveUnitStudents` busca os alunos do ciclo `2027` das unidades ativas (ou da unidade ativa filtrada) e marca `possibleDuplicate = true` quando `normalizeStudentName(fullName)` ocorre `>= 2` vezes dentro da mesma `schoolUnitId` ANTES de aplicar `paymentStatus`, `allocationStatus` e `search`.
- **Estado de filtros entre `AppShell` e `StudentsListView`:** `AppShellContext` mantém `studentFilters` (inicializável via `searchParams` de `/alunos` sem `setState` síncrono em `useEffect`, usando estado derivado/inicialização limpa). Ao tocar `Pagos sem armário` ou `Aguardando pagto` no `MiniDashboard`, `AppShell` aplica o filtro no contexto e chama `router.push('/alunos?...')` quando fora de `/alunos`, garantindo funcionamento imediato tanto dentro quanto fora da aba `Alunos` e em modo offline.
- **Compatibilidade com `2.2`:** `StudentCard` aceita prop opcional `actions?: React.ReactNode` (não preenchida em `2.1`) para que `2.2` adicione pagamento, WhatsApp, `Associar escaninho` e `Cartão de Senha` sem refatorar layout ou testes base.

## Verification

**Commands:**
- `npm run lint` -- expected: exit 0, 0 erros/warnings ESLint (incluindo React 19 hooks).
- `npm run typecheck` -- expected: exit 0, 0 erros TypeScript.
- `npm test` -- expected: exit 0, todas as suítes antigas de `E01` e novas de `E02` (`students-queries`, `students-api-and-page`, `students-ui`, `app-shell`) verdes.
- `npm run build` -- expected: exit 0, build Next.js standalone e `dist/db-deploy.mjs` gerados sem erro.
