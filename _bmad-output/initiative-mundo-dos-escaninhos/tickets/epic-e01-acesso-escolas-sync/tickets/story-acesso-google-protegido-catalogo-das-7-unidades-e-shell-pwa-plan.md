---
title: 'Acesso Google protegido, catálogo das 7 unidades e shell PWA no Railway'
type: feature
ticket: '1'
created: '2026-12-30'
status: built
baseline_revision: 'fe15385bd3cd58abeb70166a18a4340da22ec2c7'
route: full
route_source: pinned
risk: high
review: thorough
review_source: pinned
lenses_ran:
  - blind-hunter
  - edge-case-hunter
  - verification-gap
  - intent-alignment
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

**Traces:** E01-REQ-01, E01-REQ-02, E01-REQ-03, E01-REQ-04, E01-REQ-05, E01-REQ-06, E01-REQ-07, E01-REQ-08, E01-REQ-09, INV-1, INV-2, INV-10, OKR-1, OKR-3

**Problem:** O repositório ainda não tem aplicação web, banco operacional nem proteção LGPD para a gerente operar o ciclo 2027 nas 7 unidades escolares.

**Approach:** Fundar o monolito Next.js 16 (`output: 'standalone'`, `Dockerfile` `node:24-alpine` no Railway) com login Google fail-closed por allowlist, schema Drizzle/PostgreSQL separando camada física permanente e tabelas anuais (`2027`) com seed idempotente das 7 unidades (6 ativas = 656 escaninhos + `Unidade Buritis` oculta em `pending_setup`), logger JSON sem PII e shell PWA Alto Contraste Diário com modo offline somente leitura.

## Boundaries & Constraints

**Always:**
- `INV-1`: Autenticar apenas contas Google cujo e-mail normalizado esteja em `AUTHORIZED_MANAGER_EMAILS`.
- `INV-2`: Exigir sessão validada no servidor em toda página, Route Handler e Server Action autenticados (apenas `/login`, `/api/auth/*` e `/api/health` sem PII são públicos).
- `INV-10`: Preservar `lockers.padlock_pin` e `lockers.in_maintenance` ao limpar `students` e `allocations` de um `cycle_year`.
- `AD-4` / `AD-5` / `AD-7`: Separar tabelas físicas (`school_units`, `sectors`, `locker_blocks` `4×4`/`2×4`, `lockers` sem coluna `occupied`) das anuais (`students`, `allocations` com índices únicos parciais); filtrar `status = 'active'` na UI; bloquear mutações offline; armazenar `reference_annual_price_cents` inteiro apenas visual; logar JSON sem PII ou `padlock_pin`.

**Never:**
- Não ler/escrever no Google Sheets nem implementar sync real (story `1.2`).
- Não implementar KPIs clicáveis, filtros/pagamento B1, WhatsApp ou relatório (`E02`), mapa interativo/alocação (`E03`) ou edição de senhas/Cartão de Senha (`E04`).
- Não somar/calcular valores financeiros, não criar UI de edição de unidades/setores/blocos, não permitir gravação offline nem logar PII/PIN.

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output | Error Handling |
|---|---|---|---|---|
| E01-REQ-01, INV-1 | Login autorizado | Google OAuth com e-mail em `AUTHORIZED_MANAGER_EMAILS` | Sessão criada; abre `/alunos` | — |
| E01-REQ-02, INV-1 | Conta não autorizada | E-mail ausente da allowlist (ou env vazia) | Bloqueia login; `/login` mostra `"Esta conta Google não tem permissão"` + `Trocar conta` | Fail-closed sem sessão |
| E01-REQ-03, INV-2 | Sem sessão / expirada | Requisição sem cookie válido a `/alunos`, `/mapa`, `/senhas`, `/api/schools` ou Action | Páginas `307` → `/login?reason=expired` (`"Entre novamente para continuar"`); APIs/Actions `401` / `{ ok: false, code: 'UNAUTHORIZED' }` | Guarda no servidor sem vazar PII |
| E01-REQ-04, OKR-1 | Deploy + seed 2× | `db:deploy` executado 2× no mesmo PostgreSQL | 7 `school_units` (6 `active`, 1 `pending_setup`), 14 `sectors`, 41 `locker_blocks`, 656 `lockers` | Idempotente sem duplicar |
| E01-REQ-05, OKR-3, INV-10 | Integridade e limpeza anual | `(school_unit_id, locker_number)` duplicado; setor sobreposto; 2 `allocations` ativas no mesmo `locker_id`/`student_id`; bloco `2×4`; delete de `2027` | PG rejeita duplicidades e sobreposições; aceita `2×4`; preserva `padlock_pin` e `in_maintenance` | Erro SQL de constraint/trigger |
| E01-REQ-06 | Consulta canônica | `getActiveSchoolUnits()` | Retorna 6 unidades `active` (`13000`–`22000` centavos); omite `Unidade Buritis` | Nunca expõe `pending_setup` |
| E01-REQ-07 | Shell PWA | Mobile (`<768px`) e desktop (`>=768px`) | Seletor 2 linhas + bottom-sheet agrupado (`Unidade Única`), `Valor ref.` em `BRL`, `Sincronizar`, 3 abas (`>=48px`) e estados vazios | Preserva aba ao trocar unidade |
| E01-REQ-08 | Offline | `navigator.onLine = false` + SW ativo | Mantém última leitura visível; faixa offline ativa; desabilita `Sincronizar` e gravações | Bloqueia mutações offline |
| E01-REQ-09, INV-2 | Log anti-PII | Payload com `email`, `phone`, `fullName`, `padlockPin` | JSON emite apenas `ts`, `level`, `action`, `entityIds`, `durationMs`, `counts`, `errorCode` | Redata/descarta PII e PIN |

</frozen-after-approval>

## Code Map

Repositório greenfield (só docs em `_bmad-output/` e `scripts/google-forms/gerar-formulario-2027.gs`). Todos os arquivos abaixo são novos:

- `package.json`, `tsconfig.json`, `next.config.ts`, `drizzle.config.ts`, `vitest.config.ts`, `.gitignore`, `.env.example` -- config Next.js 16.5.3 standalone, Tailwind 4, Drizzle 0.45.4, Vitest 5.1.2.
- `Dockerfile`, `.dockerignore`, `railway.json` -- build multi-stage `node:24-alpine`, `preDeployCommand` (`node dist/db-deploy.mjs`) e healthcheck.
- `src/lib/{env,logger,format}.ts` -- env Zod, logger JSON anti-PII e formatadores `BRL` / `America/Sao_Paulo`.
- `src/db/{schema,index,catalog-2027,seed,deploy}.ts`, `drizzle/0000_initial.sql` -- 6 tabelas, trigger SQL anti-sobreposição, catálogo 7 unidades / 656 armários e deploy runner.
- `src/modules/auth/{allowlist,auth,guard}.ts`, `src/proxy.ts` -- Auth.js v5 Google fail-closed + `requireManagerSession()`.
- `src/modules/schools/queries.ts` -- `getActiveSchoolUnits()` filtrando `status = 'active'`.
- `app/{globals.css,layout.tsx,manifest.ts}`, `app/login/page.tsx`, `app/api/{auth/[...nextauth],health,schools}/route.ts`, `public/sw.js` -- tokens `DESIGN.md`, auth/health/schools endpoints e SW somente leitura.
- `app/(app)/{layout,alunos/page,mapa/page,senhas/page}.tsx`, `src/components/{app-shell,unit-selector-sheet,offline-provider}.tsx` -- shell PWA autenticado e estados vazios.
- `tests/*.test.ts(x)` -- suíte Vitest cobrindo auth, logger, schema/seed/`INV-10` PostgreSQL, `schools` e shell/offline.

## Tasks & Acceptance

**Execution:**
- [x] `package.json`, `tsconfig.json`, `next.config.ts`, `drizzle.config.ts`, `vitest.config.ts`, `.gitignore`, `.env.example` -- inicializar projeto Next.js 16.5.3 + React 19.3.1 + Tailwind 4.3.5 + Drizzle 0.45.4 + `pg` 8.23.1 + `next-auth@beta` + Zod 4.6.7 + Vitest 5.1.2 com `output: 'standalone'` -- base de `AD-1`.
- [x] `src/lib/{env,logger,format}.ts` -- implementar validação Zod de env, logger JSON com allowlist de campos (anti-PII/PIN) e formatação `BRL` / `America/Sao_Paulo` -- atende `E01-REQ-09`.
- [x] `src/db/{schema,index}.ts`, `drizzle/0000_initial.sql` -- criar `school_units`, `sectors` (trigger PL/pgSQL bloqueando sobreposição), `locker_blocks` (`rows`/`cols` suportando `4×4` e `2×4`), `lockers` (unique `(school_unit_id, locker_number)`, `padlock_pin`, `in_maintenance`), `students` (`cycle_year`, `source_row_key` e campos das 21 colunas de `1.2`) e `allocations` (índices únicos parciais ativos) -- atende `E01-REQ-05`, `INV-10`, `AD-4`, `AD-5`.
- [x] `src/db/{catalog-2027,seed,deploy}.ts` -- implementar catálogo oficial das 7 unidades (`prd-mundo-dos-escaninhos.md`), seed idempotente (656 escaninhos ativos + `Unidade Buritis` `pending_setup`) e runner `db:deploy` -- atende `E01-REQ-04`, `OKR-1`.
- [x] `src/modules/auth/{allowlist,auth,guard}.ts`, `src/proxy.ts`, `app/api/auth/[...nextauth]/route.ts`, `app/api/health/route.ts`, `app/login/page.tsx` -- implementar OAuth Google fail-closed, `requireManagerSession()`, `307`/`401` e `/login` com bloqueio (`Trocar conta`) e aviso de sessão expirada -- atende `E01-REQ-01..03`, `INV-1`, `INV-2`.
- [x] `src/modules/schools/queries.ts`, `app/api/schools/route.ts` -- implementar `getActiveSchoolUnits()` (`status = 'active'`) e rota autenticada `/api/schools` -- atende `E01-REQ-06`.
- [x] `app/{globals.css,layout.tsx,manifest.ts}`, `public/sw.js`, `src/components/{offline-provider,unit-selector-sheet,app-shell}.tsx`, `app/(app)/{layout,alunos/page,mapa/page,senhas/page}.tsx` -- implementar shell PWA Alto Contraste Diário (seletor 2 linhas + bottom-sheet agrupado, `Valor ref.`, gatilho `Sincronizar` pronto para `1.2`, 3 abas responsivas, estados vazios e faixa/bloqueio offline + limpeza de cache no logout) -- atende `E01-REQ-07`, `E01-REQ-08`.
- [x] `Dockerfile`, `.dockerignore`, `railway.json` -- empacotar standalone `node:24-alpine` + bundle `dist/db-deploy.mjs` (sem devDependencies) com `preDeployCommand` e healthcheck `/api/health` -- atende `E01-REQ-04`.
- [x] `tests/{allowlist-and-auth,logger,db-schema-and-seed,schools-query}.test.ts`, `tests/app-shell.test.tsx` -- testar todos os cenários da Matriz I/O contra PostgreSQL e UI.

**Acceptance Criteria:**
- E01-REQ-04 / OKR-1: WHEN `npm run build` e `db:deploy` executam 2× sobre o mesmo PostgreSQL, the system shall gerar standalone válido e manter exatamente 7 `school_units` (6 `active`, 1 `pending_setup`), 14 `sectors`, 41 `locker_blocks` e 656 `lockers`.
- E01-REQ-05 / OKR-3 / INV-10: WHEN `allocations` e `students` de `2027` são limpos após gravar `padlock_pin` e `in_maintenance`, the system shall preservar `lockers` intactos e rejeitar no PostgreSQL duplicidade de escaninho na unidade, sobreposição de setor e dupla alocação ativa.
- E01-REQ-07 / E01-REQ-08: WHEN o PWA autenticado abre em mobile (`390px`) e desktop (`1040px`) e entra offline, the system shall mostrar seletor em 2 linhas com 6 unidades ativas (`Unidade Única` visível, `Unidade Buritis` ausente), `Valor ref.` em `BRL`, alvos `>= 48px`, faixa offline e `Sincronizar` desabilitado.

## Implementation Notes

- 2026-12-30: Implementação concluída e revisada (`thorough`, 4 lentes) com patches aplicados: `npm run lint` (0 erros), `npm run typecheck` (0 erros), `npm test` (6/6 arquivos, 28/28 testes passando contra PostgreSQL via PGlite + Node `vm` SW + jsdom) e `npm run build` (Next.js 16.5.3 standalone + `dist/db-deploy.mjs`). Verificações HITL em HTTPS no Railway (OAuth Google + PostgreSQL gerenciado + auditoria de logs) pendentes de provisionamento pelo usuário.

## Plan Change Log

## Review Triage Log

### Pass 1 (2026-12-30 — `thorough`: `blind-hunter`, `edge-case-hunter`, `verification-gap`, `intent-alignment`)

Verdict counts: **high: 16** | **medium: 18** | **low: 15** | **false: 7** | **maybe-false: 0** (56 findings triaged across 4 lenses)

| # | Lens | Location | Verdict | Route | Evidence |
|---|---|---|---|---|---|
| 1 | blind-hunter | `src/modules/auth/auth.ts:22-28` | high | patch | Verified: `evaluateGoogleSignIn` only checks `emailVerified === false`, allowing `null` when OIDC `profile` omits `email_verified`; must require `=== true`. |
| 2 | blind-hunter | `src/lib/env.ts` & `src/modules/auth/auth.ts:46` | medium | patch | Partial: `trustHost: true` ignores `AUTH_TRUST_HOST=false` (real defect, patched); not calling `parseServerEnv()` at import is intentional so Docker `next build` succeeds without runtime secrets (false part). |
| 3 | blind-hunter | `src/proxy.ts` & `src/modules/auth/guard.ts` | false | reject | Refuted: frozen I/O Matrix row `E01-REQ-03` explicitly specifies `307 → /login?reason=expired` for unauthenticated requests to protected pages. |
| 4 | blind-hunter | `src/components/app-shell.tsx:137-142` | medium | patch | Verified: `handleSignOut` clears caches before awaiting `onSignOut()` with no `try/catch` and `Sair` remains enabled offline, trapping the button disabled and wiping caches on failure. |
| 5 | blind-hunter | `public/sw.js:52-74` | high | patch | Verified: `cache.put` is not wrapped in `event.waitUntil`/`.catch`, `Cache-Control: no-store` is ignored, and `401`/redirect to `/login` does not purge cached authenticated responses (LGPD). |
| 6 | blind-hunter | `drizzle/0000_initial.sql` (cross-table FKs & `DEFAULT 2027`) | low | reject | Rejected: no writer creates allocations in Story 1.1, `AD-5` assigns same-unit validation to `E03` `modules/allocations`, `AD-4` specifies `2027`, and composite FKs add cross-table DDL complexity. |
| 7 | blind-hunter | `drizzle/0000_initial.sql:38-53` & `drizzle/meta/` | medium | patch / defer | Split: concurrent trigger race under `READ COMMITTED` is real (patched with `SELECT 1 FROM school_units ... FOR UPDATE`); missing `0000_snapshot.json` for future `drizzle-kit generate` is deferred to `deferred-work.md`. |
| 8 | blind-hunter | `src/db/seed.ts:91-150` | low | reject | Rejected: `CATALOG_2027` is a compile-time constant verified by seed tests (exact 656 lockers); extra range-guard branches guard unreachable state in Story 1.1. |
| 9 | blind-hunter | `src/db/deploy.ts:42` & `app/api/schools/route.ts:39` | low | patch | Verified: logging `error.name` drops safe PG/network codes (`error.code` / `cause.code`); trivial 2-line fix improves Railway diagnostics without PII. |
| 10 | blind-hunter | `src/lib/logger.ts:28-76` | high | patch | Verified: anchored regexes miss embedded email/phone/PIN substrings, numeric PINs pass in `entityIds`, and `FORBIDDEN_KEY_PATTERN` (`row`/`raw`) silently drops legitimate counters like `rowsImported` in `counts`. |
| 11 | blind-hunter | `next.config.ts` | medium | patch | Verified: missing `Cache-Control: no-cache, no-store, must-revalidate` on `/sw.js` and baseline HTTP security headers (`nosniff`, `DENY`, `Referrer-Policy`) for an LGPD app. |
| 12 | blind-hunter | `app/manifest.ts` & `app/layout.tsx` | medium | patch | Verified: SVG-only icons and missing PNG `apple-touch-icon` break iOS Safari home-screen icon rendering and standard PWA PNG installability. |
| 13 | blind-hunter | `src/components/unit-selector-sheet.tsx` | low | reject | Rejected: `EXPERIENCE.md` specifies comfortable navigation without formal WCAG dialog focus-trap ceremony; Escape/backdrop close and 48px targets are present. |
| 14 | blind-hunter | `app/login/page.tsx:42-58` & `app/(app)/alunos/page.tsx:33` | low | patch | Verified: `reason=expired` stacks with generic `error` banner and `Sincronizar agora` stays enabled if `activeUnit` is null (trivial 2-line fix); missing `app/error.tsx` rejected as unrequested surface. |
| 15 | blind-hunter | `src/modules/schools/queries.ts:56-85` | low | patch | Verified: 3 independent queries after `activeIds` run sequentially on every `force-dynamic` render; trivial `Promise.all` cleanup. |
| 16 | blind-hunter | `tests/helpers/postgres-test-db.ts:84-95` | medium | patch | Verified: `getColumnNames` omits `AND table_schema = current_schema()`, leaking `public` columns on real PostgreSQL runs. |
| 17 | edge-case-hunter | `src/modules/auth/auth.ts:22-28` | high | patch | Same root cause as #1: `emailVerified !== true` must fail closed. |
| 18 | edge-case-hunter | `src/modules/auth/auth.ts:67-76` | medium | patch | Verified: empty `user.email` skips `profile.email` fallback and `Boolean("false")` coerces truthy; trivial fix using `.trim()` and `=== true`. |
| 19 | edge-case-hunter | `src/modules/auth/allowlist.ts:26-35` | false | reject | Refuted: `validateSession` (`src/modules/auth/guard.ts:29`) forwards optional `rawAllowlist` (`undefined`) expecting env fallback; blocking `undefined` with `arguments.length` would break all authenticated sessions. |
| 20 | edge-case-hunter | `src/modules/auth/auth.ts:46` | medium | patch | Same root cause as #2: respect `AUTH_TRUST_HOST !== 'false'`. |
| 21 | edge-case-hunter | `src/components/app-shell.tsx:137-142` | medium | patch | Same root cause as #4: wrap `handleSignOut` in `try/catch` and disable offline. |
| 22 | edge-case-hunter | `public/sw.js:59-62` | high | patch | Same root cause as #5: skip `206` responses and wrap `cache.put` in `event.waitUntil` + `.catch`. |
| 23 | edge-case-hunter | `src/db/index.ts:13-21` | high | patch | Verified: `pg.Pool` without an `'error'` listener crashes the Node.js process on idle PostgreSQL disconnects/restarts on Railway. |
| 24 | edge-case-hunter | `src/db/index.ts:37-43` | low | patch | Verified: `closeDb` clears globals only after `await pool.end()`, risking duplicate `end()` on concurrent calls; trivial reorder fix. |
| 25 | edge-case-hunter | `drizzle/0000_initial.sql:38-53` | medium | patch | Same root cause as #7: serialize trigger per unit with `PERFORM 1 FROM school_units ... FOR UPDATE`. |
| 26 | edge-case-hunter | `src/db/seed.ts:91-130` | low | reject | Same as #8: guards unreachable invalid custom catalog specs not present in `CATALOG_2027`. |
| 27 | edge-case-hunter | `src/db/deploy.ts:39-46` | low | patch | Verified: `await closeDb()` in CLI `catch` can throw before `process.exit(1)`; trivial `.catch(() => {})` fix. |
| 28 | edge-case-hunter | `src/db/seed.ts:212-218` | low | patch | Verified: same CLI `catch` issue as #27; trivial `.catch(() => {})` fix. |
| 29 | edge-case-hunter | `src/lib/logger.ts:65-68` | high | patch | Same root cause as #10: numeric 4-digit PINs/phones in `entityIds` bypass redaction. |
| 30 | edge-case-hunter | `src/lib/logger.ts:33-44` | high | patch | Same root cause as #10: anchored regexes miss embedded PII/PIN substrings in `entityIds` and `errorCode`. |
| 31 | edge-case-hunter | `src/lib/format.ts:32-40` | false | reject | Refuted: `Intl.DateTimeFormat.prototype.format(new Date('invalid'))` already throws `RangeError` loudly without returning silent bad output. |
| 32 | edge-case-hunter | `app/login/page.tsx:13-16` | low | patch | Verified: Next.js `searchParams` values can be `string | string[]`; trivial normalization prevents mismatched `AccessDenied`/`expired` banners. |
| 33 | edge-case-hunter | `src/components/app-shell.tsx:144-149` | low | patch | Verified: single non-`Setor Único` sector renders `"1 setores"`; trivial singular/plural fix. |
| 34 | edge-case-hunter | `src/components/unit-selector-sheet.tsx:98-101` | low | patch | Verified: same `"1 setores"` pluralization defect as #33; trivial fix. |
| 35 | edge-case-hunter | `src/components/app-shell.tsx:21-25` | low | patch | Verified: `localStorage.clear()` fires `StorageEvent` with `event.key === null`; trivial `|| event.key === null` fix. |
| 36 | edge-case-hunter | `src/proxy.ts:29-35` | low | patch | Verified: `/login/` runs through proxy before Next.js trailing-slash redirect, falsely redirecting to `/login?reason=expired`; trivial 1-line fix. |
| 37 | edge-case-hunter | `tests/helpers/postgres-test-db.ts:84-95` | medium | patch | Same root cause as #16: scope `information_schema.columns` to `current_schema()`. |
| 38 | verification-gap | `tests/db-schema-and-seed.test.ts:62-74` | high | patch | Pre-verified gap: duplicate `(school_unit_id, locker_number)` test collides on `(firstBlock, 3, 3)` (`lockers_block_position_uidx`), masking `lockers_unit_number_uidx`. |
| 39 | verification-gap | `public/sw.js` & `tests/app-shell.test.tsx:249-254` | high | patch | Pre-verified gap: SW offline cache fallback, auth/mutation exclusions, and `CLEAR_CACHES` are only checked via `fs.readFileSync` substrings; add behavioral `tests/service-worker.test.ts`. |
| 40 | verification-gap | `src/modules/auth/guard.ts:48-58`, `app/(app)/layout.tsx`, `app/page.tsx` | high | patch | Pre-verified gap: `requireManagerSession()`, `AuthenticatedAppLayout`, and `HomePage` have zero test coverage. |
| 41 | verification-gap | `src/modules/auth/auth.ts:65-103` | high | patch | Pre-verified gap: `authConfig.callbacks` (`signIn`, `jwt`, `session`) wiring is untested. |
| 42 | verification-gap | `src/components/app-shell.tsx`, `mapa/page.tsx`, `senhas/page.tsx` | medium | patch | Pre-verified gap: tab `href`/`aria-current`/`min-h-[48px]`, `MapaPage`, `SenhasPage`, and `localStorage` persistence/invalid-slug fallback are untested. |
| 43 | verification-gap | `src/db/deploy.ts:7-29` | medium | patch | Pre-verified gap: `runDbDeploy()` entrypoint is bypassed by DB tests. |
| 44 | verification-gap | `drizzle/0000_initial.sql:59,99` | medium | patch | Pre-verified gap: invalid `padlock_pin` (`23514`) and overlapping `UPDATE` on `sectors` (`23P01`) are untested. |
| 45 | verification-gap | `app/api/schools/route.ts:30-50` | medium | patch | Pre-verified gap: `GET /api/schools` `500` error path and `Cache-Control` headers are untested. |
| 46 | verification-gap (other) | `tests/helpers/postgres-test-db.ts:84-95` | medium | patch | Same root cause as #16. |
| 47 | verification-gap (other) | `src/modules/auth/auth.ts:22,73-76` | high | patch | Same root cause as #1 and #18. |
| 48 | verification-gap (other) | `src/lib/logger.ts:33-45,65-68` | high | patch | Same root cause as #10. |
| 49 | verification-gap (other) | `src/lib/env.ts:45-53` | false | reject | Same refutation as #2 (cannot validate runtime secrets at Next.js build-time module import). |
| 50 | intent-alignment | Divergence A (`db:deploy` / PGlite) | medium | patch | `runDbDeploy` gap patched via #43; PGlite local fallback + Railway PG manual check explicitly planned (`false` for fallback). |
| 51 | intent-alignment | Divergence B (public PWA paths, `signOutManagerAction`) | false | reject | Refuted: `/manifest.webmanifest`, `/sw.js`, `/icons/*`, `/_next/*` carry zero PII and are needed for `/login`/PWA; `signOutManagerAction` exposes no PII and safely clears cookies. |
| 52 | intent-alignment | Divergence C (DB → layout/API wiring in tests) | false | reject | Refuted: `getActiveSchoolUnits` is tested against PostgreSQL in `tests/schools-query.test.ts` and layout/API guards are covered via #40 and #45. |
| 53 | intent-alignment | Divergence D (jsdom vs real viewport layout) | false | reject | Refuted: tab attributes, `MapaPage`/`SenhasPage` covered via #42; live mobile/desktop browser check belongs to HITL verification (no Playwright harness in Story 1.1). |
| 54 | intent-alignment | Divergence E (SW/offline/cache expiry) | high | patch | Covered by #4, #5, and #39. |
| 55 | intent-alignment | Divergence F (logger redaction) | high | patch | Covered by #10. |
| 56 | intent-alignment | Divergence G (trigger concurrency & PIN check test) | medium | patch | Covered by #7 and #44. |

## Design Notes

- **Trigger anti-sobreposição sem extensão:** `BEFORE INSERT OR UPDATE ON sectors` em PL/pgSQL puro rejeita intervalos sobrepostos na mesma `school_unit_id` sem exigir `btree_gist` no Railway ou PGlite.
- **Testes PostgreSQL no Codespace:** `tests/db-schema-and-seed.test.ts` usa `DATABASE_URL` via `pg` quando disponível e cai automaticamente para `@electric-sql/pglite` (PostgreSQL real em WASM aplicando a mesma `drizzle/0000_initial.sql`) quando não há daemon Postgres local.
- **Service Worker + LGPD (`public/sw.js`):** network-first apenas para GETs autenticados (exclui `/api/auth/*`, `/login` e toda mutação POST); logout limpa `caches` no navegador.
- **Tabela `students` pronta para `1.2`:** inclui desde já `cycle_year`, `source_row_key` (unique por ciclo) e colunas mapeadas das 21 colunas oficiais de `gerar-formulario-2027.gs`.

## Verification

**Commands:**
- `npm run lint && npm run typecheck` -- expected: 0 erros.
- `npm test` -- expected: 100% Vitest verdes (auth/allowlist, logger anti-PII, PostgreSQL constraints/seed/`INV-10`, `getActiveSchoolUnits`, shell PWA/offline).
- `npm run build` -- expected: Next.js standalone + `dist/db-deploy.mjs` gerados sem erro.

**Manual checks (HITL no Railway HTTPS — risco alto):**
- Provisionar Google Cloud OAuth + Railway PostgreSQL e cadastrar env vars (`DATABASE_URL`, `AUTH_SECRET`, `AUTH_URL`, `AUTH_TRUST_HOST=true`, `AUTH_GOOGLE_ID`, `AUTH_GOOGLE_SECRET`, `AUTHORIZED_MANAGER_EMAILS`).
- Em janela anônima / `curl` sem cookie: confirmar `307` em `/alunos` e `401` sem PII em `/api/schools`.
- Testar conta autorizada (6 unidades ativas, `Unidade Buritis` oculta, offline desabilita `Sincronizar`), conta fora da allowlist (bloqueio `"Esta conta Google não tem permissão"`) e amostra dos logs no Railway sem PII/PIN.
