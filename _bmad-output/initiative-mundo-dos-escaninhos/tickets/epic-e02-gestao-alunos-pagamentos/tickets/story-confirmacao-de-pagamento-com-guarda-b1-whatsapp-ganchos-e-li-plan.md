---
title: 'Confirmação de pagamento com guarda B1, WhatsApp, ganchos e Lista Escolar'
type: feature
ticket: '2'
created: '2026-12-31'
status: built
baseline_revision: '60dad285027c6bd916aea9cf91ff8fa23146d664'
route: full
route_source: pinned
risk: medium
review: thorough
review_source: pinned
lenses_ran: [blind-hunter, edge-case-hunter, verification-gap, intent-alignment]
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

**Traces:** E02-REQ-06, E02-REQ-07, E02-REQ-08, E02-REQ-09, E02-REQ-10, OKR-1, OKR-2, INV-1, INV-2, INV-5

**Problem:** A tela `Alunos` já lista e filtra cadastros de 2027, mas ainda não confirma/reverte pagamentos com guarda B1, não abre WhatsApp (`wa.me`), não expõe os ganchos para alocação/cartão nem gera a `Lista p/ escola`.

**Approach:** Estender `src/modules/students` com pagamento transacional + guarda B1, normalização `wa.me` e geração/exportação da Lista Escolar (texto + CSV UTF-8 BOM `;` + log de cobertura sem PII), expor Server Actions e APIs fail-closed, acoplar ações e sheets exclusivos sobre `StudentCard`/`StudentsListView`/`AppShell`, e fechar a suíte de `E02` contra PostgreSQL/PGlite.

## Boundaries & Constraints

**Always:**
- `INV-1`, `INV-2`: validar allowlist Google no servidor (fail-closed); retornar `UNAUTHORIZED`/`401` (`Cache-Control: no-store`) sem PII; limpar caches offline e redirecionar para `/login?reason=expired` ao expirar; nunca logar nomes, telefones, WhatsApp, e-mails ou senhas.
- `INV-5`: exibir `Associar escaninho` exclusivamente em aluno `Pago` sem armário; nunca em `Pendente`.
- Guarda B1 (`AD-5`): bloquear `paid → pending` no servidor (transação SQL checando `allocations` ativa `2027`) e na UI, exibindo `"Libere o armário {numero} antes de remover o pagamento."` + `Liberar armário` → `/mapa?armario={numero}`.
- `AD-7` / UX: desabilitar mutações offline (mantendo leitura/cópia/export da `Lista p/ escola` funcional), alvos táteis `>= 48px`, alto contraste (`DESIGN.md`) e no máximo 1 sheet/modal aberto por vez (`EXPERIENCE.md`).

**Never:**
- Nunca mutar/expor `Unidade Buritis` (`pending_setup`), escrever no Google Sheets (`INV-4`) nem somar valores financeiros/Pix.
- Não implementar mutações de alocação/liberação no mapa (`epic-e03-mapa-visual-alocacao`) nem renderização Canvas 2D do Cartão de Senha (`epic-e04-senhas-cartao-whatsapp`).

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|---|---|---|---|---|
| E02-REQ-06 | Pagamento sem armário (online vs. offline/sem sessão) | `Marcar como Pago` (`Pendente`) e `Desmarcar Pago` (`Pago` sem armário) | `Pago` grava `paid_at` (UTC), toast `"Pagamento salvo para {nome}!"`, remove `Valor ref.`, atualiza KPIs (`+1` fila / `-1` pendentes), libera `Associar escaninho` (`INV-5`), loga `durationMs` sem PII (`OKR-2`); reversão grava `pending` e `paid_at = null` | Offline desabilita botões; sem sessão retorna `UNAUTHORIZED`/`401` (`no-store`); inexistente/`pending_setup` retorna `NOT_FOUND`/`404` |
| E02-REQ-07 | Guarda B1 com alocação ativa | Reverter `Pago` em aluno no armário `42` (UI ou Action/`PATCH` direto) | Servidor rejeita com `ALLOCATION_ACTIVE_B1` (`409`), sem alterar `payment_status`; UI abre sheet `"Libere o armário 42 antes de remover o pagamento."` + `Liberar armário` → `/mapa?armario=42` | Log `warn` sem PII com IDs internos e `durationMs` |
| E02-REQ-08 | `wa.me` e ganchos `E03`/`E04` | `31999991111`, `5531999991111`, `141555501234`; `student_whatsapp` igual vs. distinto; estados `Pendente`/`Pago`/`Alocado` | 11 dígitos prefixa `55` (`https://wa.me/5531999991111`); 12–15 preservados; `student_whatsapp` distinto abre sheet Responsável/Aluno; `Associar escaninho` (`/mapa?aluno={id}`) só em `Pago` sem armário; `Cartão de Senha` só em `Alocado` (toast gancho `E04`) | Telefone ausente/inválido desabilita `WhatsApp` sem erro |
| E02-REQ-09 | `Lista p/ escola` (alocados vs. vazia) | Unidade ativa com 2 alocados (ex.: `Unidade Única`) vs. 0 alocados | Sheet exibe `Instituição + Unidade`, `Nome`, `Série`, `Turno`, `Nº do Escaninho`, `Copiar lista` (toast) e `Exportar CSV` (UTF-8 BOM `\uFEFF`, `;`, anti-fórmula); vazia exibe `"Nenhum aluno alocado nesta unidade ainda"`; log servidor emite `allocatedCount`/`paidCount` sem PII (`OKR-1`) | Falha de clipboard mostra aviso amigável; `pending_setup` retorna `404` na API |
| E02-REQ-10 | Suíte `E02` contra PostgreSQL/PGlite | `npm test` cobrindo `E02-REQ-01..09` | 100% dos testes de KPIs, filtros, duplicidades, pagamento, B1, `wa.me`, lista e logs sem PII passam | Falha B1 ou vazamento de PII quebra a suíte |

</frozen-after-approval>

## Code Map

- `src/db/schema.ts` -- Colunas prontas (`paymentStatus`, `paidAt`, telefones, `allocations`, `lockers`); zero migrations SQL.
- `src/modules/students/queries.ts` -- Projetar `whatsapp: StudentWhatsappLinks` em `StudentListItem` sem expor colunas cruas de telefone; reutilizar `getActiveUnitsKpis(tx)` sequencialmente.
- `src/modules/auth/guard.ts` e `src/lib/logger.ts` -- Reutilizar `requireActionManagerSession`, `requireApiManagerSession`, `logger` e `extractSafeErrorCode`.
- `app/(app)/actions.ts` e `app/(app)/alunos/page.tsx` -- Adicionar `updateStudentPaymentAction` e `recordSchoolReportCoverageAction`, conectando-as a `StudentsListView`.
- `src/components/app-shell.tsx` -- Expor `showToast`, `updateUnitKpis`, `unitSheetOpen` e `closeUnitSelector` no contexto (estado derivado React 19).
- `src/components/student-card.tsx` e `src/components/students-list-view.tsx` -- Usar slot `actions` já pronto em `StudentCard`; adicionar ações dos 3 estados, `Lista p/ escola`, `useRef` anti-duplo-toque e 1 único sheet local (`report` | `b1` | `whatsapp`).
- `tests/students-*.test.*` e `tests/helpers/postgres-test-db.ts` -- Base de testes `2.1` a preservar e estender.

## Tasks & Acceptance

**Execution:**
- [x] `src/modules/students/whatsapp.ts` e `src/modules/students/queries.ts` -- Criar `normalizeWaMePhone`, `buildWaMeUrl` e `buildStudentWhatsappLinks` (DDI `55` em 11 dígitos, preservar 12–15) e projetar `whatsapp` em `StudentListItem` mantendo colunas cruas fora do DTO -- Entrega `E02-REQ-08` com minimização LGPD (`INV-2`).
- [x] `src/modules/students/payment.ts` -- Implementar `updateStudentPaymentSchema` (Zod) e `updateStudentPaymentStatus` em transação SQL (`FOR UPDATE` sequencial em aluno de unidade `active`, guarda B1 via `allocations` ativa `2027` retornando `ALLOCATION_ACTIVE_B1` + `lockerNumber`, atualização de `payment_status`/`paid_at`, recálculo de `unitKpis` e log `durationMs` sem PII) -- Entrega `E02-REQ-06`, `E02-REQ-07`, `AD-5`, `OKR-2`.
- [x] `src/modules/students/report.ts` -- Criar helpers puros (`buildSchoolReportRows`, `formatSchoolReportPlainText`, `formatSchoolReportCsv` UTF-8 BOM `\uFEFF` + `;` + anti-fórmula, `buildSchoolReportFilename`, `computeUnitCoverage`) e `generateUnitSchoolReport` no PostgreSQL com log de cobertura `allocatedCount`/`paidCount` sem PII -- Entrega `E02-REQ-09` e `OKR-1`.
- [x] `app/(app)/actions.ts`, `app/api/students/[studentId]/payment/route.ts` e `app/api/students/report/route.ts` -- Expor Server Actions e Route Handlers (`PATCH` pagamento e `GET` relatório) com guardas fail-closed, Zod, `Cache-Control: no-store`, códigos `200`/`400`/`401`/`404`/`409` e `revalidatePath('/(app)', 'layout')` -- Fecha fronteiras de servidor (`INV-1`, `INV-2`).
- [x] `src/components/app-shell.tsx` -- Expor `showToast`, `updateUnitKpis` (derivado de `initialUnitKpis`), `unitSheetOpen` e `closeUnitSelector` no `AppShellContext` -- Sincroniza Mini-Dashboard, toasts e exclusividade de sheets.
- [x] `src/components/school-report-sheet.tsx`, `src/components/students-list-view.tsx` e `app/(app)/alunos/page.tsx` -- Criar `SchoolReportSheet` (`Lista p/ escola`, cópia e CSV), acoplar botões dos 3 estados (`Marcar como Pago`, `Desmarcar Pago` + guarda B1, `WhatsApp` direto/escolha, `Associar escaninho` → `/mapa?aluno={id}`, `Cartão de Senha` toast `E04`), guarda `useRef`, modo offline (`AD-7`) e tratamento `UNAUTHORIZED` -- Conecta toda a UI de `/alunos`.
- [x] `tests/students-payment-and-report.test.ts`, `tests/students-ui.test.tsx` e `tests/students-api-and-page.test.ts` -- Cobrir toda a matriz I/O contra PostgreSQL/PGlite, Actions/APIs e jsdom, incluindo logs sem PII, B1 em UI/servidor/estado desatualizado, `wa.me`, CSV/cópia, offline e `UNAUTHORIZED` -- Fecha `E02-REQ-10`.

**Acceptance Criteria:**
- E02-REQ-06 (OKR-2, INV-1, INV-2, INV-5): WHEN payment is toggled online on an active-unit student without allocation, the server shall persist `payment_status`/`paid_at`, return updated KPIs, log `durationMs` without PII, update UI immediately, and block offline or unauthorized calls.
- E02-REQ-07 (AD-5): WHEN payment reversion is attempted on a student with an active 2027 allocation (UI or direct server call), both server and UI shall reject without mutating `payment_status` and present `"Libere o armário {numero} antes de remover o pagamento."` with `Liberar armário` → `/mapa?armario={numero}`.
- E02-REQ-08 (OKR-2, INV-5): WHEN cards render across `Pendente`, `Pago`, and `Alocado`, they shall generate normalized `wa.me` links (with choice sheet when `student_whatsapp` differs), show `Associar escaninho` (`/mapa?aluno={id}`) only on `Pago` without locker, and show `Cartão de Senha` only on `Alocado`.
- E02-REQ-09 (OKR-1): WHEN `Lista p/ escola` opens for the active unit, it shall show Institution + Unit (including `Unidade Única`), list allocated students or `"Nenhum aluno alocado nesta unidade ainda"`, support copy and UTF-8 BOM `;` CSV download, and log `allocatedCount`/`paidCount` without PII.
- E02-REQ-10 (OKR-1, OKR-2): WHEN `npm test` runs against PostgreSQL/PGlite, 100% of E02 tests (KPIs, filters, duplicates, payment, B1, `wa.me`, school report, guards, PII-free logs) shall pass.

## Implementation Notes

- 2026-12-31: Implementado `src/modules/students/{whatsapp,payment,report-format,report}.ts`, extensão de `src/modules/students/queries.ts`, Server Actions em `app/(app)/actions.ts`, Route Handlers `PATCH /api/students/[studentId]/payment` e `GET /api/students/report`, `src/components/school-report-sheet.tsx`, integração completa em `AppShell`/`StudentsListView`/`AlunosPage` e suíte de testes (`tests/students-payment-and-report.test.ts`, `tests/students-api-and-page.test.ts`, `tests/students-ui.test.tsx`). Verificação completa aprovada (`lint`, `typecheck`, `vitest` 13/13 arquivos · 79/79 testes, `next build` + `dist/db-deploy.mjs`).
- 2026-12-31 (pós-revisão `thorough`): Aplicados ajustes cirúrgicos de 4 lentes (refs + sequência monotônica em mutações concorrentes, timer de toast com ID monotônico, reset de sheets na troca de unidade, simplificação `if (!isPaid)`, `revokeObjectURL` adiado p/ Safari mobile + `<textarea>` selecionável no fallback de clipboard + `cycleYear` dinâmico, normalização `0`/`00`/`+` em `wa.me`, hardening de CSV/texto plano + clamp `coveragePct`, `.strict()` nos schemas e `X-Content-Type-Options: nosniff` no CSV) e ampliação da suíte. Re-verificação completa aprovada (`lint`, `typecheck`, `vitest` 13/13 arquivos · 80/80 testes, `next build` + `dist/db-deploy.mjs`).

## Plan Change Log

## Review Triage Log

### Pass 1 (`thorough`: `blind-hunter`, `edge-case-hunter`, `verification-gap`, `intent-alignment`) — Verdicts: 0 high, 18 medium, 7 low, 4 false, 0 maybe-false

| # | Lens | Location | Verdict | Route | Evidence & Action |
|---|---|---|---|---|---|
| 1 | `blind-hunter` | `src/components/students-list-view.tsx:251-268`, `src/components/app-shell.tsx:264-279` | `medium` | `patch` | Confirmado: `handleTogglePayment` e `updateUnitKpis` capturam `initialStudents`/`initialUnitKpis` em closures; se `router.refresh()` atualizar props enquanto outra mutação está em voo, `forInitialStudents`/`forInitialKpis` fica obsoleto e descarta a atualização, além de respostas fora de ordem sobrescreverem KPIs. Ação: usar refs para props atuais e contador monotônico por unidade em `AppShell`. |
| 2 | `blind-hunter` | `src/components/school-report-sheet.tsx:88-107` | `medium` | `patch` | Confirmado: `URL.revokeObjectURL(objectUrl)` síncrono no `finally` pode cancelar download assíncrono no Safari/WebKit mobile, e `link.remove()` fica fora do `finally`. Ação: remover `link` no `finally`, adiar `revokeObjectURL` com `setTimeout(..., 1000)` e tratar erro com notificação amigável. |
| 3 | `blind-hunter` | `src/components/school-report-sheet.tsx:57-62`, `src/modules/students/report-format.ts:1` | `low` | `patch` | Confirmado: `SchoolReportSheet` omite `cycleYear` ao chamar `formatSchoolReportPlainText` e `buildSchoolReportFilename`, fixando `2027`. Ação: derivar `cycleYear = students[0]?.cycleYear` e repassar aos formatadores. |
| 4 | `blind-hunter` | `src/modules/students/whatsapp.ts:21-35` | `medium` | `patch` | Confirmado: `normalizeWaMePhone` não trata prefixo de tronco brasileiro `0` (`031999991111`), prefixo internacional `00` (`005531999991111`), `+` explícito de 11 dígitos (`+1 415 555 0123`) nem zeros à esquerda (`00000000001`). Ação: detectar `+`/`00` antes de limpar dígitos, remover tronco `0` antes de 11 dígitos BR, rejeitar números iniciados com `0` e só prefixar `55` em 11 dígitos sem `+`. |
| 5 | `blind-hunter` | `src/modules/students/report-format.ts:40-52,114-120` | `medium` | `patch` | Confirmado: `CSV_FORMULA_PREFIX_PATTERN` não cobre `\n` nem espaços precedendo `=`, `+`, `-`, `@`; `formatSchoolReportPlainText` não sanitiza `\r`/`\n`/`\|`. Ação: atualizar regex para `/^(?:[\t\r\n]|[ \t]*[=+\-@])/` e normalizar quebras/`\|` no texto plano. |
| 6 | `blind-hunter` | `app/(app)/actions.ts:66-87`, `src/components/students-list-view.tsx:211-220` | `low` | `reject` | Formatação extra em ~100 linhas tem custo desprezível (<2ms) e evita duplicar consulta SQL; redirecionar e fechar diálogo em `UNAUTHORIZED` é comportamento exigido por `INV-1`/`INV-2`. Rejeitado por não justificar nova consulta duplicada. |
| 7 | `blind-hunter` | `src/modules/students/payment.ts:199` | `low` | `reject` | Para 1 gerente e 656 escaninhos totais, reutilizar `getActiveUnitsKpis(tx)` garante fonte única de verdade dos KPIs com latência <2ms; duplicar SQL para 1 unidade aumentaria risco de divergência sem ganho prático. |
| 8 | `blind-hunter` | `src/modules/students/payment.ts:13-16`, `src/modules/students/report.ts:45-59` | `low` | `patch` | Confirmado: `updateStudentPaymentSchema` e `schoolReportQuerySchema` não usam `.strict()`, divergindo da validação estrita das rotas API. Ação: adicionar `.strict()` em ambos os schemas Zod. |
| 9 | `blind-hunter` | `src/components/students-list-view.tsx:96-105`, `src/components/school-report-sheet.tsx:31-39` | `medium` | `patch` | Confirmado: troca de unidade via evento `storage` entre abas mantém `activeSheet` (inclusive B1 com link `/mapa?armario=N` na unidade errada) e `clipboardWarning` abertos. Ação: resetar `activeSheet` quando `activeUnit?.id` mudar e `clipboardWarning` quando `unit.id` mudar (estado derivado React 19). |
| 10 | `blind-hunter` | `src/components/students-list-view.tsx`, `src/components/school-report-sheet.tsx` | `low` | `reject` | `EXPERIENCE.md` define postura de leitura/navegação confortável sem cerimônia formal WCAG e espelha `UnitSelectorSheet` de `E01`; focus trap e scroll lock adicionariam complexidade desproporcional para uso diário. |
| 11 | `blind-hunter` | `src/components/school-report-sheet.tsx:21-22,188-195` | `medium` | `patch` | Confirmado: quando clipboard falha, `CLIPBOARD_FALLBACK_WARNING` orienta selecionar "a lista acima", mas a `<ul>` acima exibe fragmentos estilizados em vez de `plainText`. Ação: renderizar `<textarea readOnly>` selecionável com `plainText` quando `clipboardWarning` estiver ativo. |
| 12 | `blind-hunter` | `src/components/students-list-view.tsx:356-425` | `low` | `patch` | Parte A (`!onUpdatePayment`) não ocorre em produção (`AlunosPage` sempre injeta a action); Parte B confirmada: `!isPaid && isAllocated` cairia em `Cartão de Senha`/`Desmarcar Pago`. Ação: simplificar o primeiro ramo para `if (!isPaid)` garantindo `INV-5` incondicionalmente. |
| 13 | `blind-hunter` | `app/api/students/report/route.ts:100-108`, `src/modules/students/report-format.ts:87-99` | `low` | `patch` | Confirmado: resposta CSV omite `X-Content-Type-Options: nosniff` e `computeUnitCoverage` não limita `coveragePct` a `100`. Ação: adicionar header `nosniff` e limitar `coveragePct` com `Math.min(100, ...)`. |
| 14 | `blind-hunter` | `src/components/app-shell.tsx:193,237-241,302-304` | `medium` | `patch` | Confirmado: `showToast` com a mesma string repetida não reinicia o `setTimeout(2500)` porque o efeito depende apenas de `toastMessage`, encerrando o segundo toast prematuramente. Ação: armazenar `{ id, message }` com contador monotônico em `useRef`. |
| 15 | `blind-hunter` | `tests/students-payment-and-report.test.ts`, `tests/students-api-and-page.test.ts`, `tests/students-ui.test.tsx` | `medium` | `patch` | Confirmado (coincide com `verification-gap`): faltam testes de idempotência `paid -> paid`, validação estrita/500 nas rotas, recuperação de erro/toast no pagamento, `UNAUTHORIZED` no relatório, fallback sem `navigator.clipboard` e fechamento por `Escape`/backdrop. Ação: adicionar cobertura completa na suíte. |
| 16 | `edge-case-hunter` | `src/components/students-list-view.tsx:251-268` | `medium` | `patch` | Mesmo defeito raiz de #1 (closure obsoleta de `initialStudents` em mutações concorrentes). Ação: corrigido com ref em #1. |
| 17 | `edge-case-hunter` | `src/components/app-shell.tsx:264-279` | `medium` | `patch` | Mesmo defeito raiz de #1 (closure obsoleta de `initialUnitKpis` em `updateUnitKpis`). Ação: corrigido com ref e sequência em #1. |
| 18 | `edge-case-hunter` | `src/components/students-list-view.tsx:356-425` | `low` | `patch` | Mesmo defeito raiz de #12 (`!isPaid && isAllocated` bloqueando confirmação de pagamento). Ação: corrigido simplificando ramo `if (!isPaid)` em #12. |
| 19 | `edge-case-hunter` | `src/modules/students/whatsapp.ts:26-35` | `medium` | `patch` | Mesmo defeito raiz de #4 (tronco `0` / prefixo `00` quebrando `wa.me` e detecção de duplicidade). Ação: corrigido em #4. |
| 20 | `edge-case-hunter` | `src/modules/students/whatsapp.ts:31-33` | `medium` | `patch` | Mesmo defeito raiz de #4 (`+1 415 555 0123` de 11 dígitos corrompido com prefixo `55`). Ação: corrigido em #4. |
| 21 | `edge-case-hunter` | `src/modules/students/report-format.ts:40-52` | `medium` | `patch` | Mesmo defeito raiz de #5 (bypass de formula injection com `\n` ou espaços). Ação: corrigido em #5. |
| 22 | `edge-case-hunter` | `src/components/school-report-sheet.tsx:88-107` | `medium` | `patch` | Mesmo defeito raiz de #2 (`revokeObjectURL` síncrono e `link.remove()` fora de `finally`). Ação: corrigido em #2. |
| 23 | `edge-case-hunter` | `src/components/school-report-sheet.tsx:57-62` | `low` | `patch` | Mesmo defeito raiz de #3 (`cycleYear` fixo em `2027`). Ação: corrigido em #3. |
| 24 | `verification-gap` | `src/modules/students/report.ts:133-160` (`tests/students-payment-and-report.test.ts:439-563`) | `medium` | `patch` | Pré-verificado: teste PGlite de `generateUnitSchoolReport` não inclui alocações históricas `'released'`/`'swapped'` para provar exclusão e não duplicação de `rows`/`coverage`. Ação: estender fixture em `tests/students-payment-and-report.test.ts`. |
| 25 | `verification-gap` | `src/components/students-list-view.tsx:201-221` (`tests/students-ui.test.tsx:741-822`) | `medium` | `patch` | Pré-verificado: `handleOpenReport` não tem asserção de `UNAUTHORIZED` (fechar dialog + limpar caches + redirect) nem de supressão offline de `onOpenSchoolReport`. Ação: adicionar ambos os testes em `tests/students-ui.test.tsx`. |
| 26 | `verification-gap` | `app/api/students/[studentId]/payment/route.ts`, `app/api/students/report/route.ts`, `app/(app)/actions.ts` (`tests/students-api-and-page.test.ts`) | `medium` | `patch` | Pré-verificado: mocks das rotas/actions não verificam argumentos encaminhados (`toHaveBeenCalledWith`), `.strict()` / `paymentStatus` inválido, query duplicada / `format` inválido, `500` nem propagação de erro nas Actions sem `revalidatePath`. Ação: completar asserções em `tests/students-api-and-page.test.ts`. |
| 27 | `verification-gap` | `src/components/students-list-view.tsx:284-292` (`tests/students-ui.test.tsx`) | `medium` | `patch` | Pré-verificado: fluxo de erro não-B1 e promise rejeitada em `handleTogglePayment` (toast de erro, status inalterado e desbloqueio do botão) não está coberto. Ação: adicionar teste em `tests/students-ui.test.tsx`. |
| 28 | `verification-gap` | `src/components/app-shell.tsx:247-279`, `src/components/students-list-view.tsx:137-159` (`tests/students-ui.test.tsx`) | `medium` | `patch` | Pré-verificado: invalidação de `kpiOverrides` e `paymentOverrideState` ao receber novas props de `initialUnitKpis`/`initialStudents` via `rerender` não está testada. Ação: adicionar asserção de `rerender` em `tests/students-ui.test.tsx`. |
| 29 | `verification-gap` | `src/modules/students/payment.ts:177-182` (`tests/students-payment-and-report.test.ts:236-337`) | `medium` | `patch` | Pré-verificado: idempotência `paid -> paid` preservando `paid_at` original não está testada contra PGlite. Ação: adicionar teste em `tests/students-payment-and-report.test.ts`. |
| 30 | `intent-alignment` | `src/components/students-list-view.tsx` (guarda B1 local vs. log servidor) | `false` | `reject` | Curto-circuito local na UI quando `allocatedLockerNumber !== null` evita ida desnecessária à rede no celular enquanto o servidor impõe B1 e loga `warn` em toda chamada direta ou estado desatualizado, conforme `E02-REQ-07` e `EXPERIENCE.md`. |
| 31 | `intent-alignment` | `tests/students-api-and-page.test.ts` (fronteira API/Action) | `medium` | `patch` | Coincide com #26: adicionar asserções de encaminhamento/estrito/erros nas rotas/actions e cobrir `evaluateProxyRequest` nas 2 novas rotas API. |
| 32 | `intent-alignment` | `src/components/school-report-sheet.tsx` (Lista local offline e 4 colunas CSV) | `false` | `reject` | Plano e notas da história 2.2 especificam explicitamente leitura/export local funcional offline (`AD-7`) e CSV com exatamente `Nome;Série;Turno;Nº do Escaninho`, com `Instituição + Unidade` no cabeçalho do sheet, texto copiado e nome do arquivo. |
| 33 | `intent-alignment` | `tests/students-ui.test.tsx` (jsdom vs. browser real/SW) | `false` | `reject` | Validação em browser móvel real é explicitamente coberta pelo checkpoint HITL da história `2.2` (`hitl: true`). |
| 34 | `intent-alignment` | `src/modules/students/queries.ts` (`whatsapp` URLs no DTO autenticado) | `false` | `reject` | Conforme Design Notes do plano, links `wa.me` derivados no servidor em rota autenticada (`INV-1`/`INV-2`) evitam expor colunas cruas de telefone e atendem diretamente `E02-REQ-08`. |
| 35 | `intent-alignment` | `tests/students-ui.test.tsx` (fechamento `Escape`/backdrop e exclusividade reversa de sheets) | `low` | `patch` | Adicionar asserções simples de `Escape`/backdrop e exclusividade reversa (`Lista p/ escola` fechando `UnitSelectorSheet`) em `tests/students-ui.test.tsx`. |

## Design Notes

- **Links `wa.me` no DTO (LGPD):** `listActiveUnitStudents` deriva `whatsapp: { guardianUrl, studentUrl, hasDistinctStudent, primaryUrl }` no servidor mantendo `guardianPhone`/`guardianWhatsapp`/`studentWhatsapp`/`sourceRowKey` fora do DTO JSON.
- **Estado derivado React 19:** `AppShell` (`kpiOverrides` pareado com `initialUnitKpis`) e `StudentsListView` (`paymentOverrides` pareado com `initialStudents`) invalidam overrides ao receber props renovadas via `router.refresh()`, sem `setState` em `useEffect`.
- **Máximo 1 sheet aberto:** `StudentsListView` usa estado único `activeSheet` (`null | 'report' | 'b1' | 'whatsapp'`), fecha `UnitSelectorSheet` ao abrir e oculta-se se `unitSheetOpen` virar `true`.
- **CSV seguro (`pt-BR`):** `\uFEFF`, separador `;`, `\r\n`, escape de aspas e prefixo `'` em valores iniciados por `=`, `+`, `-`, `@`, `\t` ou `\r`.

## Verification

**Commands:**
- `npm run lint` -- expected: exit 0, 0 erros/warnings.
- `npm run typecheck` -- expected: exit 0, 0 erros TypeScript.
- `npm test` -- expected: exit 0, toda a suíte `E01` + `E02` (`E02-REQ-10`) verde.
- `npm run build` -- expected: exit 0, build Next.js standalone e `dist/db-deploy.mjs` gerados.

**Manual checks (if no CLI):**
- No celular real (HITL no Railway): confirmar/reverter pagamento, testar `WhatsApp` (`wa.me`) para responsável e aluno distinto, e validar `Lista p/ escola` (`Copiar lista` e abertura do `.csv`).
