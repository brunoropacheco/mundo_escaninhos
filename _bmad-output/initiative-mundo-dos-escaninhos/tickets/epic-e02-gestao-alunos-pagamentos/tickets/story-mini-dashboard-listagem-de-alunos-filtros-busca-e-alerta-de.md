---
id: 1
type: story
title: "Mini-Dashboard, listagem de alunos, filtros, busca e alerta de duplicidades"
parent: "epic-e02-gestao-alunos-pagamentos"
covers: [E02-REQ-01, E02-REQ-02, E02-REQ-03, E02-REQ-04, E02-REQ-05]
okrs: [OKR-1]
invariants: [INV-1, INV-2, INV-5]
context:
  - "_bmad-output/ux-system-mundo-dos-escaninhos/DESIGN.md"
  - "_bmad-output/ux-system-mundo-dos-escaninhos/EXPERIENCE.md"
  - "_bmad-output/ux-system-mundo-dos-escaninhos/mockups/sistema-escaninhos.html"
  - "_bmad-output/arch-spine-mundo-dos-escaninhos/arch-spine-mundo-dos-escaninhos.md"
  - "_bmad-output/prd-mundo-dos-escaninhos/prd-mundo-dos-escaninhos.md"
after: ["1.1", "1.2"]
refined: true
hitl: false
risk: low
---

# Mini-Dashboard, listagem de alunos, filtros, busca e alerta de duplicidades

## Description

Sobre o shell PWA e os cadastros de 2027 sincronizados em `E01`, a gerente acompanha o mini-dashboard clicável na cromia global por unidade ativa (*Escaninhos Livres*, *Pagos sem Armário* prioritário e *Aguardando Pagamento*), filtra e busca alunos sem expor `Unidade Buritis`, confere `Setor Desejado`, `Altura` e `Valor ref.` apenas nos cards `Pendente`, e identifica possíveis cadastros duplicados — disponibilizando consultas, KPIs e cards de `modules/students` para a story `2`.

## Requirements

- **E02-REQ-01 (OKR-1) — Mini-Dashboard clicável na cromia global:** QUANDO a gerente navega no shell PWA, o `modules/students` deve exibir `Escaninhos livres`, `Pagos sem armário` e `Aguardando pagto`.
- **E02-REQ-02 — Filtros, busca e isolamento de unidades ativas:** O `modules/students` deve filtrar alunos 2027 por unidade ativa (ocultando `Unidade Buritis`), pagamento, alocação e busca sem acentos.
- **E02-REQ-03 — Card do aluno, `Valor ref.` e duplicidades:** O card de aluno deve exibir `Setor Desejado`, `Altura`, `Valor ref.` só se `Pendente` e selo de duplicidade.
- **E02-REQ-04 — Estados vazios da listagem de alunos:** SE filtro ou busca retornar zero alunos, ENTÃO a tela `Alunos` deve exibir aviso simples e `Limpar filtros`.
- **E02-REQ-05 — Guarda fail-closed e modo offline:** SE não houver sessão válida ou internet, ENTÃO o servidor deve negar PII e a UI deve bloquear gravações.

## Invariants & Boundaries

- Binding invariants: `INV-1` (Acesso por conta Google autorizada), `INV-2` (Proteção de dados pessoais — LGPD), `INV-5` (Pagamento obrigatório antes da alocação)
- Must not change: Nenhuma exibição da `Unidade Buritis` (`pending_setup`) em listagens, contadores ou filtros; nenhum somatório financeiro ou cálculo de receita sobre `Valor ref.`; nenhuma mutação de pagamento, guarda B1, atalho WhatsApp ou Lista Escolar (pertencem à story `2`); nenhuma alocação ou mapa interativo (`epic-e03-mapa-visual-alocacao`).

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| E02-REQ-01 | Unidade ativa com 64 escaninhos (2 ocupados, 1 manutenção), 3 `Pago` sem armário e 4 `Pendente` em qualquer aba (`Alunos`, `Mapa`, `Senhas`) | Mini-dashboard global exibe `61` em `Escaninhos livres` (abre `Mapa`), `3` em `Pagos sem armário` (destaque índigo, abre/filtra `Alunos` em `Pago` + `Sem armário`) e `4` em `Aguardando pagto` (abre/filtra `Alunos` em `Pendente`) | Teste de integração + UI (Vitest) |
| E02-REQ-02 | Filtros combinados (`Pago`/`Pendente`, `Sem armário`/`Alocado`) + busca `"joao"` sobre `"João Pedro"` + existência de alunos em `Unidade Buritis` | Retorna apenas os alunos correspondentes da unidade ativa selecionada; `Unidade Buritis` nunca aparece nem entra nas contagens da UI | Teste de integração + UI (Vitest) |
| E02-REQ-03 | Cards de aluno `Pendente`, `Pago`, `Alocado` (Armário 42) e dois cadastros com mesmo nome normalizado na mesma unidade | Card exibe nome, série, turno, responsável, `Setor Desejado` (quando houver), `Altura`, badge de status (`Pendente`/`Pago`/`Armário 42`), `Valor ref.` apenas no `Pendente` (ausente em `Pago`/`Alocado`), oculta `Associar escaninho` no `Pendente` (`INV-5`) e mostra selo discreto `"Possível duplicidade"` nos homônimos | Teste unitário/UI (Vitest) |
| E02-REQ-04 | Busca ou combinação de filtros sem resultados; unidade ativa sem alunos sincronizados | Filtro vazio exibe `"Nenhum aluno encontrado para este filtro"` + botão `Limpar filtros`; unidade sem alunos mantém `"Nenhum aluno sincronizado nesta unidade"` + `Sincronizar agora` | Teste de UI (Vitest) |
| E02-REQ-05 | Requisição sem sessão à API/página de alunos; dispositivo offline (`navigator.onLine = false`) | Sem sessão retorna `401`/`307` sem PII (`INV-1`/`INV-2`); offline mantém última consulta visível com faixa offline e bloqueia gravações (`AD-7`) | Teste de integração + UI (Vitest) |

Verify: Em qualquer aba de uma unidade ativa com cadastros sincronizados, os 3 KPIs globais clicáveis filtram `Alunos` ou abrem `Mapa`, a busca por nome e os filtros funcionam com `Limpar filtros` no vazio, `Valor ref.` aparece somente em cards `Pendente`, duplicidades ficam sinalizadas e `Unidade Buritis` permanece oculta.

## References

- parent — _bmad-output/initiative-mundo-dos-escaninhos/tickets/epic-e02-gestao-alunos-pagamentos/epic-e02-gestao-alunos-pagamentos.md, section Requirements
- design — _bmad-output/ux-system-mundo-dos-escaninhos/DESIGN.md, section Colors, Typography & Components
- design — _bmad-output/ux-system-mundo-dos-escaninhos/EXPERIENCE.md, section Information Architecture, Component Patterns & State Patterns
- design — _bmad-output/ux-system-mundo-dos-escaninhos/mockups/sistema-escaninhos.html
- architecture — _bmad-output/arch-spine-mundo-dos-escaninhos/arch-spine-mundo-dos-escaninhos.md, section Invariants and decisions (AD-1, AD-2, AD-4, AD-5, AD-7)
- prd — _bmad-output/prd-mundo-dos-escaninhos/prd-mundo-dos-escaninhos.md, section Epic map (E02) & Deferred decisions and risks

## Notes

- Decision (2026-12-30): Detecção de possível duplicidade agrupa alunos da mesma unidade ativa no ciclo 2027 com `full_name` normalizado (sem acentos, caixa baixa, espaços colapsados) ocorrendo 2 ou mais vezes, apenas como alerta visual sem excluir ou mesclar registros.
