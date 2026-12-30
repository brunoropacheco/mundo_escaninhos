---
id: 2
type: story
title: "Confirmação de pagamento com guarda B1, WhatsApp, ganchos e Lista Escolar"
parent: "epic-e02-gestao-alunos-pagamentos"
covers: [E02-REQ-06, E02-REQ-07, E02-REQ-08, E02-REQ-09, E02-REQ-10]
okrs: [OKR-1, OKR-2]
invariants: [INV-1, INV-2, INV-5]
context:
  - "_bmad-output/ux-system-mundo-dos-escaninhos/DESIGN.md"
  - "_bmad-output/ux-system-mundo-dos-escaninhos/EXPERIENCE.md"
  - "_bmad-output/ux-system-mundo-dos-escaninhos/mockups/sistema-escaninhos.html"
  - "_bmad-output/arch-spine-mundo-dos-escaninhos/arch-spine-mundo-dos-escaninhos.md"
  - "_bmad-output/prd-mundo-dos-escaninhos/prd-mundo-dos-escaninhos.md"
after: [1]
refined: true
hitl: true
risk: medium
---

# Confirmação de pagamento com guarda B1, WhatsApp, ganchos e Lista Escolar

## Description

Sobre os KPIs, consultas e cards da story `1`, a gerente confirma ou reverte pagamentos no servidor (com guarda B1 impedindo desmarcar `Pago` quando há alocação ativa e bloqueio offline), abre conversa individual no WhatsApp do responsável ou do aluno, aciona os ganchos `Associar escaninho` (exclusivo para pagos) e `Cartão de Senha` (para alocados), e copia ou exporta a `Lista p/ escola` dos alunos alocados na unidade ativa. A usuária valida no celular a abertura do WhatsApp (`wa.me`) e a cópia/download do relatório escolar.

## Requirements

- **E02-REQ-06 (OKR-2) — Confirmação e reversão de pagamento:** QUANDO a gerente altera pagamento de aluno sem armário, o `modules/students` deve persistir `paid_at`, atualizar KPIs e registrar duração.
- **E02-REQ-07 — Guarda B1 contra desmarcar `Pago`:** SE houver tentativa de desmarcar `Pago` com alocação ativa, ENTÃO servidor e UI devem bloquear oferecendo `Liberar armário`.
- **E02-REQ-08 (OKR-2) — WhatsApp e ganchos para `E03`/`E04`:** O card de aluno deve abrir `wa.me` normalizado e expor `Associar escaninho` (só `Pago`) e `Cartão de Senha` (`Alocado`).
- **E02-REQ-09 (OKR-1) — Relatório escolar e cobertura `alocados/pagos`:** QUANDO a gerente abre `Lista p/ escola`, o sistema deve listar alocados da unidade com `Copiar lista`, `Exportar CSV` e cobertura.
- **E02-REQ-10 (OKR-1, OKR-2) — Verificação automatizada contra PostgreSQL:** QUANDO Vitest executa contra PostgreSQL, a suíte deve comprovar KPIs, filtros, duplicidades, pagamento, guarda B1, `wa.me`, lista e logs sem PII.

## Invariants & Boundaries

- Binding invariants: `INV-1` (Acesso por conta Google autorizada), `INV-2` (Proteção de dados pessoais — LGPD), `INV-5` (Pagamento obrigatório antes da alocação)
- Must not change: Nenhuma mutação permitida quando offline (`AD-7`) ou sem sessão autenticada (`INV-1`, `INV-2`); nenhum PII em logs de servidor; nenhuma cobrança/Pix ou somatório financeiro; nenhuma escrita na planilha Google Sheets (`INV-4`); a mutação efetiva de liberar armário e alocar no mapa fica em `epic-e03-mapa-visual-alocacao`, e a renderização do Cartão de Senha em Canvas 2D fica em `epic-e04-senhas-cartao-whatsapp`.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| E02-REQ-06 | `Marcar como Pago` em aluno `Pendente` e `Desmarcar Pago` em aluno `Sem armário` (online/sessão válida vs. offline/sem sessão) | `Pago` grava `paid_at`, exibe toast `"Pagamento salvo para {nome}!"`, remove `Valor ref.`, sobe `Pagos sem armário` em `+1`, habilita `Associar escaninho` (`INV-5`) e registra log com `durationMs` sem PII (`OKR-2`); reversão sem armário volta para `Pendente` (`paid_at = null`); offline desabilita botões e sem sessão retorna `UNAUTHORIZED`/`401` | Teste de integração + UI (Vitest) |
| E02-REQ-07 | Tentativa de desmarcar `Pago` em aluno com `allocation` ativa no armário `42` (via UI e via Server Action/API direta) | Servidor rejeita com erro B1 sem alterar `payment_status`; UI exibe `"Libere o armário 42 antes de remover o pagamento."` + botão `Liberar armário` navegando para `/mapa?armario=42` | Teste de integração PostgreSQL + UI (Vitest) |
| E02-REQ-08 | Campos normalizados de `E01` (`guardian_whatsapp`/`guardian_phone` e `student_whatsapp` distinto); estados `Pendente`, `Pago` sem armário e `Alocado` | Gera `https://wa.me/5531999991111` (e escolha de aluno quando `student_whatsapp` difere); `Associar escaninho` aparece só em `Pago` sem armário (`INV-5`, `/mapa?aluno={id}`); `Cartão de Senha` aparece só em `Alocado` | Teste unitário/UI + verificação HITL no celular |
| E02-REQ-09 | `Lista p/ escola` em unidade ativa com 2 alunos alocados vs. unidade sem alocados | Sheet exibe `Instituição + Unidade` (incluindo `Unidade Única`), lista `Nome`, `Série`, `Turno`, `Nº do Escaninho`, `Copiar lista` com toast e `Exportar CSV` (UTF-8 BOM, `;`); unidade sem alocados exibe `"Nenhum aluno alocado nesta unidade ainda"`; log registra cobertura `allocatedCount`/`paidCount` sem PII | Teste unitário/UI + verificação HITL |
| E02-REQ-10 | Execução completa `npm test` contra PostgreSQL | 100% dos testes de KPIs, filtros/busca, duplicidades, pagamento, guarda B1, `wa.me`, Lista Escolar e logs sem PII passam | `npm test` / Vitest contra PostgreSQL |

Verify: No celular/desktop autenticado, marcar um aluno como `Pago` atualiza os KPIs e libera `Associar escaninho`, tentar desmarcar `Pago` com alocação ativa é bloqueado pela regra B1, o botão `WhatsApp` abre o chat correto no `wa.me`, `Lista p/ escola` copia o texto e baixa o CSV da unidade ativa, e toda a suíte Vitest passa contra PostgreSQL.

## References

- parent — _bmad-output/initiative-mundo-dos-escaninhos/tickets/epic-e02-gestao-alunos-pagamentos/epic-e02-gestao-alunos-pagamentos.md, section Requirements
- design — _bmad-output/ux-system-mundo-dos-escaninhos/DESIGN.md, section Colors & Components
- design — _bmad-output/ux-system-mundo-dos-escaninhos/EXPERIENCE.md, section Key Flows & State Patterns
- design — _bmad-output/ux-system-mundo-dos-escaninhos/mockups/sistema-escaninhos.html
- architecture — _bmad-output/arch-spine-mundo-dos-escaninhos/arch-spine-mundo-dos-escaninhos.md, section Invariants and decisions (AD-2, AD-4, AD-5, AD-7)
- prd — _bmad-output/prd-mundo-dos-escaninhos/prd-mundo-dos-escaninhos.md, section Epic map (E02) & Journeys

## Notes

- Decision (2026-12-30): `wa.me` lê os dígitos já normalizados em `E01` (`guardian_whatsapp ?? guardian_phone` e `student_whatsapp`), prefixa DDI `55` em números brasileiros de 11 dígitos e preserva números que já começam com `55` (12–13 dígitos) ou DDI internacional (14–15 dígitos); `Exportar CSV` usa BOM UTF-8 e separador `;` (`Nome;Série;Turno;Nº do Escaninho`) para abertura limpa no Excel em `pt-BR`.
- Comportamento intermediário dos ganchos até `E03`/`E04`: `Associar escaninho` navega para `/mapa?aluno={id}`, `Liberar armário` (guarda B1) navega para `/mapa?armario={numero}` e `Cartão de Senha` exibe aviso curto informando que o cartão visual será ativado na etapa `E04` (ou navega para `/mapa?armario={numero}&acao=cartao` quando `E04` conectar).
- Passos manuais (HITL) sob responsabilidade da usuária: testar no celular a abertura do botão `WhatsApp` (`wa.me`) para responsável/aluno e conferir a cópia de texto + abertura do arquivo CSV da `Lista p/ escola`.
