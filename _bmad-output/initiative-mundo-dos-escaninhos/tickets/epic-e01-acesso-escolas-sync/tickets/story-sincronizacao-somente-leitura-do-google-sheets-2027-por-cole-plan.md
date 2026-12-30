---
title: 'Sincronização somente leitura do Google Sheets 2027 por Colégio e Unidade'
type: feature
ticket: '2'
created: '2026-12-30'
status: built
baseline_revision: '5b80f7eb22a85f323966ef54289241c1f8b88da1'
route: full
route_source: pinned
risk: medium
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
  - 'scripts/google-forms/gerar-formulario-2027.gs'
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Traces:** E01-REQ-10, E01-REQ-11, E01-REQ-12, E01-REQ-13, E01-REQ-14, E01-REQ-15, INV-1, INV-2, INV-4, INV-10, OKR-1, OKR-3

**Problem:** O botão `Sincronizar` no shell PWA ainda exibe apenas um aviso provisório e o sistema não importa os cadastros de 2027 da planilha vinculada ao Google Forms.

**Approach:** Implementar o leitor somente leitura do Google Sheets via Service Account (`spreadsheets.readonly`), o módulo `modules/sheets-sync` para validar as 21 colunas oficiais, resolver `Colégio + Unidade`/setor/telefones e fazer upsert idempotente em `students` (incluindo pré-cadastros de `Unidade Buritis`), conectar o botão `Sincronizar` com horário em `America/Sao_Paulo` e banners âmbar/vermelho sem PII, e completar a suíte Vitest contra PostgreSQL.

## Boundaries & Constraints

**Always:**
- `INV-1` / `INV-2`: Proteger a sincronização (Server Action e `POST /api/sync/sheets`) com `requireActionManagerSession()` / `requireApiManagerSession()` fail-closed; jamais expor PII ou linhas brutas em logs, respostas de erro ou banners.
- `INV-4`: Usar exclusivamente escopo `https://www.googleapis.com/auth/spreadsheets.readonly` e Service Account Leitor; nenhuma operação de escrita, ordenação ou limpeza na planilha.
- `INV-10`: Nunca alterar `school_units`, `sectors`, `locker_blocks` ou `lockers` (nem `padlock_pin` / `in_maintenance`) durante a sincronização.
- `AD-3` / `AD-4` / `AD-7`: Preservar `payment_status`, `paid_at` e `allocations` no re-sync; persistir cadastros válidos de `Unidade Buritis` (`pending_setup`) mantendo-a oculta na UI; manter `Sincronizar` desabilitado offline.

**Never:**
- Não implementar cards/lista detalhada de alunos, filtros, KPIs clicáveis, pagamento B1, WhatsApp ou relatório escolar (`epic-e02-gestao-alunos-pagamentos`).
- Não implementar mapa interativo/alocação (`epic-e03-mapa-visual-alocacao`) nem senhas/Cartão de Senha (`epic-e04-senhas-cartao-whatsapp`).
- Não adicionar migrations SQL desnecessárias (a tabela `students` já possui todas as colunas de 2027).

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|---|---|---|---|---|
| E01-REQ-10, INV-1, INV-2 | Sync sem sessão | Chamada a `syncGoogleSheetsAction` ou `POST /api/sync/sheets` sem sessão válida | Rejeita com `{ ok: false, code: 'UNAUTHORIZED' }` / HTTP `401` sem PII e sem chamar Google Sheets | Fail-closed no servidor |
| E01-REQ-10, INV-4 | Leitura readonly da planilha 2027 | Sessão válida + planilha de 21 colunas (`gerar-formulario-2027.gs`) | Lê com `spreadsheets.readonly`, retorna `syncedAt`, exibe horário `HH:mm` em `America/Sao_Paulo` e preserva revisão do Sheets | Sem métodos de escrita no cliente |
| E01-REQ-11 | Resolução de unidade, setor e telefones | Linhas de Santo Antônio (2 colunas `Unidade` vazias), Batista Floresta, Buritis (5 colunas `Setor` vazias), SESI ESNASP (`Setor Único`), telefones `(31) 99999-9999` e opções de WhatsApp | Mapeia `Unidade Única`, `Setor Único` (ESNASP), `null` (Buritis); normaliza dígitos (`>= 11`); resolve `guardian_whatsapp` e `student_whatsapp`; grava `height_label` (`m,cc`) e `terms_accepted` | Setor textual desconhecido grava `desired_sector_name` com `desired_sector_id = null` |
| E01-REQ-12, OKR-1, INV-4 | Re-sync idempotente + `pending_setup` | Re-executar sync sobre aluno já `paid` com `allocation` ativa + linha válida de `Unidade Buritis` | Zero duplicação; `payment_status = 'paid'`, `paid_at` e `allocations` intactos; aluno de Buritis gravado no banco e oculto na UI | `ON CONFLICT (cycle_year, source_row_key)` atualiza só campos do Forms |
| E01-REQ-13, INV-2 | Divergência parcial | Lote com 3 linhas válidas e 2 com `Colégio + Unidade` inválidos | Importa as 3 válidas; retorna `unmatchedCount: 2`; banner âmbar exibe `"2 cadastros da planilha não reconhecem a unidade. Verifique Colégio e Unidade."`; logs só trazem contadores | Não aborta linhas válidas; zero PII em logs/UI |
| E01-REQ-14, INV-4 | Falha total ou cabeçalhos incompatíveis | Timeout/erro Google API, credenciais ausentes ou cabeçalho obrigatório ausente/renomeado | Nenhum registro anterior em `students` é alterado/apagado; retorna `{ ok: false, code, message }`; faixa vermelha exibe `"Não foi possível atualizar a planilha. Dados anteriores preservados."` + `Tentar novamente` | Nenhuma escrita no banco antes de validar cabeçalhos |
| E01-REQ-15, OKR-3, INV-10 | Suíte PostgreSQL completa | `npm test` (Vitest contra PG/PGlite) | 100% verde provando allowlist, filtro `active`, unicidade por unidade, `INV-10`, sync idempotente e logs sem PII | Falha em qualquer invariante bloqueia conclusão |

</frozen-after-approval>

## Code Map

- `package.json` -- adicionar dependência `@googleapis/sheets` (`^18.1.3`).
- `src/lib/env.ts` -- reutilizar `getServerEnv()`; adicionar parser `parseGoogleSheetsEnv()` (exige `GOOGLE_SHEETS_SPREADSHEET_ID` e `GOOGLE_SERVICE_ACCOUNT_JSON` JSON válido com `client_email` e `private_key`, opcional `GOOGLE_SHEETS_TAB_NAME`) sem quebrar `next build`.
- `src/db/schema.ts` -- reutilizar `students`, `schoolUnits`, `sectors` (já possuem as 21 colunas mapeadas, `lastSyncedAt` e índice único `(cycle_year, source_row_key)`). Não alterar schema.
- `src/modules/auth/guard.ts` -- reutilizar `requireActionManagerSession()` e `requireApiManagerSession()`.
- `src/lib/logger.ts` e `src/lib/format.ts` -- reutilizar `logger`, `extractSafeErrorCode`, `formatTimeSp` e `formatDateTimeSp`.
- `src/modules/schools/queries.ts` -- manter `getActiveSchoolUnits()` filtrando `status = 'active'`; adicionar consulta leve de contagem de alunos sincronizados por unidade ativa e última data `max(last_synced_at)` do ciclo 2027 (sem expor PII nem `Unidade Buritis`).
- `src/integrations/google-sheets/client.ts` (novo) -- cliente readonly `@googleapis/sheets` com escopo `spreadsheets.readonly`, detecção da aba de respostas do Forms e leitura `FORMATTED_VALUE`.
- `src/modules/sheets-sync/{headers,normalizers,aliases,service}.ts` (novos) -- validação dos 21 cabeçalhos oficiais, normalização de texto/data/telefones/WhatsApp, tabela de aliases das 7 unidades e serviço transacional de upsert idempotente.
- `app/(app)/actions.ts` e `app/api/sync/sheets/route.ts` (novo) -- Server Action `syncGoogleSheetsAction()` e `POST /api/sync/sheets` autenticados delegando ao serviço.
- `app/(app)/layout.tsx`, `src/components/app-shell.tsx` e `app/(app)/alunos/page.tsx` -- ligar `Sincronizar` e `Sincronizar agora` à ação real, exibir estado de carregamento, horário em `America/Sao_Paulo`, banner âmbar (`E01-REQ-13`), faixa vermelha com `Tentar novamente` (`E01-REQ-14`) e contagem neutra de alunos sincronizados na unidade ativa.
- `tests/{sheets-sync-parser,sheets-sync-integration,sheets-sync-api}.test.ts` (novos) e `tests/app-shell.test.tsx` -- testes unitários, integração PostgreSQL e UI cobrindo toda a Matriz I/O.

## Tasks & Acceptance

**Execution:**
- [x] `package.json`, `src/lib/env.ts` -- instalar `@googleapis/sheets@^18.1.3` e adicionar `parseGoogleSheetsEnv()` com validação Zod da Service Account (normalizando `\\n` na `private_key`) e `GOOGLE_SHEETS_TAB_NAME` opcional -- sustenta `E01-REQ-10` sem quebrar build sem segredos.
- [x] `src/integrations/google-sheets/client.ts` -- implementar `readGoogleSheetRows()` usando `auth.GoogleAuth` estritamente com escopo `spreadsheets.readonly`, detecção automática da aba de respostas do Forms, timeout seguro e saída `{ sheetTitle, rows: string[][] }` sem métodos de escrita -- cumpre `E01-REQ-10` e `INV-4`.
- [x] `src/modules/sheets-sync/{headers,normalizers,aliases}.ts` -- implementar validação dos 21 cabeçalhos de `gerar-formulario-2027.gs`, normalização de texto/timestamp BR (`America/Sao_Paulo`)/telefones (`>= 11` dígitos)/WhatsApp/altura/termo e resolução por aliases `Colégio + Unidade` das 7 unidades (incluindo `Unidade Única`, `Setor Único` e `Unidade Buritis`) + `source_row_key` determinística -- cumpre `E01-REQ-11`.
- [x] `src/modules/sheets-sync/service.ts` -- implementar `syncStudentsFromGoogleSheets()` com validação prévia de cabeçalhos, upsert transacional idempotente em `students` preservando `payment_status`/`paid_at`/`allocations`, persistência silenciosa de `pending_setup`, contagem de `unmatchedCount` sem PII e logging estruturado via `logger` -- cumpre `E01-REQ-12`, `E01-REQ-13`, `E01-REQ-14`, `INV-4`, `INV-10`.
- [x] `src/modules/schools/queries.ts`, `app/(app)/actions.ts`, `app/api/sync/sheets/route.ts` -- adicionar `getSyncedStudentsOverview()` (contagem por unidade ativa + último `lastSyncedAt`, sem PII), `syncGoogleSheetsAction()` e `POST /api/sync/sheets` protegidos por `requireActionManagerSession()` / `requireApiManagerSession()` -- cumpre `E01-REQ-10`, `INV-1`, `INV-2`.
- [x] `app/(app)/layout.tsx`, `src/components/app-shell.tsx`, `app/(app)/alunos/page.tsx` -- substituir stub `triggerSyncFeedback` pela ação real com estado `Sincronizando...`, horário da última atualização em `America/Sao_Paulo`, faixa âmbar de divergência parcial (`E01-REQ-13`), faixa vermelha com `Tentar novamente` (`E01-REQ-14`) e feedback de contagem sincronizada por unidade ativa -- mantém `E01-REQ-08` (desabilitado offline).
- [x] `tests/{sheets-sync-parser,sheets-sync-integration,sheets-sync-api}.test.ts`, `tests/app-shell.test.tsx` -- testar 21 colunas, aliases das 7 unidades, telefones/WhatsApp, re-sync idempotente preservando `paid`/`allocations`, persistência oculta de Buritis, divergência parcial (`unmatchedCount`), falha total/cabeçalhos incompatíveis preservando dados, guarda `401`/`UNAUTHORIZED`, ausência de PII nos logs e banners na UI -- cumpre `E01-REQ-15`, `OKR-1`, `OKR-3`.

**Acceptance Criteria:**
- E01-REQ-10 / INV-4: WHEN a gerente autenticada aciona `Sincronizar`, the system shall ler a planilha via escopo `spreadsheets.readonly`, atualizar `students` sem invocar APIs de escrita do Sheets e exibir o horário formatado em `America/Sao_Paulo`.
- E01-REQ-12 / OKR-1: WHEN `syncStudentsFromGoogleSheets()` roda duas vezes sobre a mesma planilha com um aluno já `paid` e alocado mais um cadastro da `Unidade Buritis`, the system shall manter contagem exata sem duplicação, preservar `paid`/`paid_at`/`allocations` e gravar Buritis mantendo-a ausente de `getActiveSchoolUnits()`.
- E01-REQ-13 / E01-REQ-14 / INV-2: WHEN ocorrem linhas com `Colégio + Unidade` inválidos ou erro/cabeçalho incompatível do Sheets, the system shall exibir respectivamente o banner âmbar com `unmatchedCount` ou a faixa vermelha com `Tentar novamente` preservando dados anteriores e sem registrar PII em logs.
- E01-REQ-15 / OKR-3: WHEN `npm test` executa a suíte completa contra PostgreSQL, the system shall aprovar 100% dos testes de allowlist, filtro `active`, unicidade por unidade, `INV-10`, sync idempotente e logs sem PII.

## Implementation Notes

- 2026-12-30: Implementação concluída e revisada (`thorough`, 4 lentes — 36 achados triados com todos os patches aplicados): `npm run lint` (0 erros), `npm run typecheck` (0 erros), `npm test` (9/9 arquivos, 47/47 testes passando contra PostgreSQL via PGlite + Node `vm` SW + jsdom) e `npm run build` (Next.js 16.5.3 standalone + `dist/db-deploy.mjs`). Verificações HITL no Railway HTTPS (Service Account Viewer na planilha real 2027, `401` sem cookie e auditoria do histórico de revisões do Sheets) prontas para validação pela usuária.

## Plan Change Log

## Review Triage Log

### Pass 1 (2026-12-30 — `thorough`: `blind-hunter`, `edge-case-hunter`, `verification-gap`, `intent-alignment`)

Verdict counts: **high: 9** | **medium: 19** | **low: 3** | **false: 5** | **maybe-false: 0** (36 findings triaged across 4 lenses)

| # | Lens | Location | Verdict | Route | Evidence |
|---|---|---|---|---|---|
| 1 | blind-hunter | `src/integrations/google-sheets/client.ts:178-236` | high | patch | Verified: `Promise.race` leaves `readOperation()` without `.catch()` after abort timeout (UnhandledPromiseRejection in Node 24) and does not track remaining timeout budget on `values.get`. |
| 2 | blind-hunter | `src/modules/sheets-sync/service.ts:386-419` | high | patch | Verified: `onConflictDoUpdate` overwrites `students.schoolUnitId` even when an `active` allocation exists in the original unit, risking cross-unit mismatch; guard with SQL `CASE WHEN EXISTS`. |
| 3 | blind-hunter | `src/modules/sheets-sync/service.ts:346-425` | medium | patch | Verified: pre-loop `existingKeys` snapshot races under concurrent syncs (`READ COMMITTED`); add `pg_advisory_xact_lock` + `RETURNING (xmax = 0)`. |
| 4 | blind-hunter | `src/components/app-shell.tsx:174-183` | high | patch | Verified: `UNAUTHORIZED` shows red retry banner instead of clearing caches + redirecting to `/login?reason=expired`, and `invalidRowCount > 0` is silently dropped from UI warnings. |
| 5 | blind-hunter | `src/components/app-shell.tsx`, `app/(app)/actions.ts`, `app/api/sync/sheets/route.ts` | medium | patch | Verified: `triggerSync` lacks synchronous ref guard, `initial*` props are ignored on refresh, revalidation skips layout/`POST` route, and `401` omits `Cache-Control: no-store`. |
| 6 | blind-hunter | `src/modules/schools/queries.ts:159-181`, `service.ts:425` | medium | patch | Verified: `max(last_synced_at)` lacks `status = 'active'` filter (leaks Buritis timestamp) and `Promise.all` runs two queries on one `tx`; consolidate into one active-unit `LEFT JOIN` query (zero-row reload persistence intentionally omitted per `Never: no new migrations`). |
| 7 | blind-hunter | `src/modules/sheets-sync/normalizers.ts`, `service.ts` | medium | patch | Verified: `155cm` stripped to `155c`, `Não autorizo` matches `autorizo`, and phone digits lack 15-digit E.164 cap; keeping advisory height fallback & `termsAccepted` boolean column avoids dropping valid rows. |
| 8 | blind-hunter | `src/modules/sheets-sync/normalizers.ts:119-122, 267` | medium | patch | Verified: ISO timestamp with TZ rolls invalid calendar dates (`2027-02-30`), `AM/PM` unhandled, and `buildSourceRowKey` uses `.trim()` instead of `cleanCellText`. |
| 9 | blind-hunter | `src/modules/sheets-sync/aliases.ts:281-290` | medium | patch | Verified: `santo-antonio` short-circuits `batistaText \|\| sesiText` skipping contradictory SESI units, and `/` / `-` spacing variants fail alias lookup. |
| 10 | blind-hunter | `src/lib/env.ts:31-36`, `src/modules/sheets-sync/service.ts:244-257` | low | patch | Verified: `private_key` lacks PEM delimiter check and non-`GoogleSheetsClientError` leaks raw error code to route `500` instead of `SHEETS_READ_FAILED` (`502`). |
| 11 | blind-hunter | `app/(app)/alunos/page.tsx`, `package.json`, `tests/` | low | patch | Verified: `AlunosPage` buttons omit `aria-busy={isSyncing}` and `package.json` uses caret `^18.3.0`; keeping header button enabled without `onSync` preserves Story 1.1 test contract. |
| 12 | edge-case-hunter | `src/modules/sheets-sync/normalizers.ts:221-233` | medium | patch | Same root cause as #7: trailing `m` stripped from `cm` before `cmMatch`. |
| 13 | edge-case-hunter | `src/modules/sheets-sync/normalizers.ts:119-122` | medium | patch | Same root cause as #8: invalid ISO date rollover in `new Date(cleaned)`. |
| 14 | edge-case-hunter | `src/modules/sheets-sync/normalizers.ts:251-263` | medium | patch | Same root cause as #7: `"Não autorizo"` matches `"autorizo"` substring. |
| 15 | edge-case-hunter | `src/modules/sheets-sync/service.ts:235` | high | patch | Verified: `options.db ?? getDb()` executes outside `try/catch`, crashing `POST /api/sync/sheets` and Server Action when `DATABASE_URL` is missing/invalid. |
| 16 | edge-case-hunter | `src/integrations/google-sheets/client.ts:176` | medium | patch | Verified: synchronous throw inside `createApi(...)` bypasses `GoogleSheetsClientError` wrapping. |
| 17 | edge-case-hunter | `src/integrations/google-sheets/client.ts:143-155` | medium | patch | Verified: `isTimeoutOrAbortError` misses Node `fetch` `error.cause.code` (`ETIMEDOUT`/`UND_ERR_CONNECT_TIMEOUT`), mapping timeouts to `502` instead of `504`. |
| 18 | edge-case-hunter | `src/modules/sheets-sync/aliases.ts:281-290` | medium | patch | Same root cause as #9: `batistaText \|\| sesiText` skips checking `sesiText`. |
| 19 | edge-case-hunter | `src/modules/sheets-sync/service.ts:349-364` | medium | patch | Same root cause as #3: concurrent `existingKeys` snapshot skews insert/update counts. |
| 20 | edge-case-hunter | `src/components/app-shell.tsx:163-188` | medium | patch | Same root cause as #5: double-tap race before React commits `isSyncing = true`. |
| 21 | edge-case-hunter | `src/components/app-shell.tsx:174-183` | high | patch | Same root cause as #4: `UNAUTHORIZED` stays on retry banner instead of redirecting to `/login?reason=expired`. |
| 22 | edge-case-hunter | `src/components/app-shell.tsx:174-180` | medium | patch | Same root cause as #4: `invalidRowCount > 0` silently omitted from UI feedback. |
| 23 | edge-case-hunter | `src/components/app-shell.tsx:133-134` | medium | patch | Same root cause as #5: `initialSyncedAt`/`initialStudentCounts` prop updates ignored while mounted. |
| 24 | verification-gap | `tests/allowlist-and-auth.test.ts:207-218` | high | patch | Pre-verified gap: unauthorized `AuthenticatedAppLayout` test omits `expect(getSyncedStudentsOverview).not.toHaveBeenCalled()` (`INV-2`). |
| 25 | verification-gap | `tests/allowlist-and-auth.test.ts` | high | patch | Pre-verified gap: authenticated `AuthenticatedAppLayout` wiring of `initialSyncedAt`, `initialStudentCounts`, and `onSync={syncGoogleSheetsAction}` into `AppShell` is untested (`E01-REQ-10`). |
| 26 | verification-gap | `tests/sheets-sync-integration.test.ts` | medium | patch | Pre-verified gap: malformed-row partial-failure path (`invalid_row`/`invalidRowCount`) + PII-free warn log is untested (`E01-REQ-11`, `INV-2`). |
| 27 | verification-gap | `tests/sheets-sync-integration.test.ts` | high | patch | Pre-verified gap: `SHEETS_SYNC_DB_ERROR` rollback and PII-free error log path is untested (`E01-REQ-14`, `INV-2`). |
| 28 | verification-gap | `tests/sheets-sync-parser.test.ts`, `tests/sheets-sync-api.test.ts` | medium | patch | Pre-verified gap: `SHEETS_API_ERROR`, `isTimeoutOrAbortError` (`ETIMEDOUT`/`AbortError`), and route status codes `502`/`503`/`500` are untested (`E01-REQ-14`). |
| 29 | verification-gap | `tests/app-shell.test.tsx` | medium | patch | Pre-verified gap: `AlunosPage` `Sincronizar agora` click path and rejected `onSync()` promise handling are untested (`E01-REQ-10`, `E01-REQ-14`). |
| 30 | intent-alignment | Live Google Sheets SDK & revision preservation | false | reject | Refuted: live Google Cloud Service Account + Sheets revision audit cannot run in offline CI and is explicitly planned as Railway HTTPS HITL verification; transport error/abort handling is patched via #1/#16/#17/#28. |
| 31 | intent-alignment | Vertical `AuthenticatedAppLayout` -> `AppShell` wiring | high | patch | Covered by #5 and #25 (authenticated layout test + layout revalidation). |
| 32 | intent-alignment | Expired session during UI sync & `401` `Cache-Control` | high | patch | Covered by #4, #5, and #21. |
| 33 | intent-alignment | Row validation (`invalidRowCount` UI visibility vs advisory fields) | false | reject | Refuted for rejecting advisory height / `termsAccepted` boolean (PRD states height is advisory only and schema stores boolean); `invalidRowCount` UI banner & tests are patched via #4 and #26. |
| 34 | intent-alignment | Zero-row sync & `unmatchedCount` persistence across reload | false | reject | Refuted: `<frozen-after-approval>` explicitly forbids adding new SQL migrations (`Never`); active-unit timestamp leak is patched via #6. |
| 35 | intent-alignment | Physical-layer `INV-10` assertions across all physical tables | low | patch | Verified: adding explicit assertions in `tests/sheets-sync-integration.test.ts` confirming `school_units`, `sectors`, and `locker_blocks` remain unchanged is trivial; PGlite local fallback is intentional (`false` for engine). |
| 36 | intent-alignment | `/alunos` neutral synced-student count summary | false | reject | Refuted: neutral count summary contains zero PII and zero E02 controls (no cards/list/filters/KPIs/payments/WhatsApp/report) and explicitly implements the approved plan's Tasks & Code Map. |

## Design Notes

- **Seleção da aba de respostas do Forms:** `FormApp.setDestination()` cria a aba `"Respostas ao formulário 1"` (ou `"Form Responses 1"`) ao lado da aba vazia `"Página1"`. O leitor usa `GOOGLE_SHEETS_TAB_NAME` se definido; senão prioriza abas cujo título normalizado comece por `respostas ao formulario` ou `form responses`, caindo para a primeira aba caso o usuário tenha renomeado/removido a inicial.
- **Chave determinística (`source_row_key`):** `${cycleYear}:${timestampCell.trim()}:row-${sheetRowNumber}` (1-indexed, linha 2+ da aba). Garante idempotência em re-syncs e preserva envios distintos duplicados pelo mesmo responsável (tratados em `E02`), ignorando linhas totalmente em branco.
- **Upsert sem perda operacional:** `onConflictDoUpdate` sobre `(cycle_year, source_row_key)` atualiza exclusivamente colunas vindas do Forms + `last_synced_at`/`updated_at`, nunca tocando `payment_status`, `paid_at` ou `allocations`.
- **Zero nova migration SQL:** `students` (criada em `drizzle/0000_initial.sql`) já contém todas as colunas mapeadas e `last_synced_at`; a última hora de sync ao recarregar a página vem de `max(students.last_synced_at)` sem criar tabela extra.

## Verification

**Commands:**
- `npm run lint && npm run typecheck` -- expected: 0 erros.
- `npm test` -- expected: 100% dos testes Vitest verdes (suíte de `1.1` + novos testes de parser, integração PostgreSQL, guarda API/Action e UI banners de `1.2`).
- `npm run build` -- expected: Next.js standalone + `dist/db-deploy.mjs` gerados sem erro.

**Manual checks (HITL no Railway HTTPS — risco médio):**
- Confirmar que a planilha real de 2027 (gerada por `gerar-formulario-2027.gs`) está compartilhada com o e-mail da Service Account exclusivamente como **Leitor (Viewer)** e que `GOOGLE_SHEETS_SPREADSHEET_ID` e `GOOGLE_SERVICE_ACCOUNT_JSON` estão ativos no Railway.
- Sem cookie (`curl -X POST https://<app>/api/sync/sheets`): confirmar HTTP `401` sem PII.
- Autenticada no celular/desktop: tocar em `Sincronizar`, verificar importação dos cadastros reais nas unidades certas, horário em `America/Sao_Paulo`, ausência da `Unidade Buritis` na UI, histórico de revisões do Google Sheets intacto (`0` alterações), banner âmbar ao testar uma linha com unidade inválida e re-sync sem duplicação.
