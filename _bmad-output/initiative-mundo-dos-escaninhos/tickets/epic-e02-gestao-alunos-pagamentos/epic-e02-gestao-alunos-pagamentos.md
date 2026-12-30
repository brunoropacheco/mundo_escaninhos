---
type: epic
title: "E02: Gestão de Alunos, Pagamentos e Relatório Escolar"
parent: "initiative-mundo-dos-escaninhos"
covers: [CAP-2]
okrs: [OKR-1, OKR-2]
invariants: [INV-1, INV-2, INV-5]
sources:
  - "_bmad-output/initiative-mundo-dos-escaninhos/initiative-mundo-dos-escaninhos.md"
  - "_bmad-output/prd-mundo-dos-escaninhos/prd-mundo-dos-escaninhos.md"
companions:
  - "_bmad-output/ux-system-mundo-dos-escaninhos/DESIGN.md"
  - "_bmad-output/ux-system-mundo-dos-escaninhos/EXPERIENCE.md"
  - "_bmad-output/ux-system-mundo-dos-escaninhos/mockups/sistema-escaninhos.html"
  - "_bmad-output/arch-spine-mundo-dos-escaninhos/arch-spine-mundo-dos-escaninhos.md"
after: []
refined: true
risk: medium
---

# E02: Gestão de Alunos, Pagamentos e Relatório Escolar

## Description

Entrega a operação diária de cadastros e pagamentos da gerente sobre o seletor em 2 linhas das 6 unidades ativas (recebido de `E01`): mini-dashboard clicável na cromia global por unidade (*Escaninhos Livres*, *Pagos sem Armário*, *Aguardando Pagamento*), listagem de alunos de 2027 com filtros e busca por nome (exibindo `Valor ref.` no card apenas enquanto `Pendente`, além de `Setor Desejado` e `Altura` informativos e alerta discreto de possíveis duplicidades), confirmação/reversão de pagamento com proteção B1 contra desmarcação quando há alocação ativa, atalho direto para WhatsApp (`wa.me`), ganchos no card do aluno para alocação (`Associar escaninho`, consumido por `E03`) e Cartão de Senha (consumido por `E04`), e relatório copiável/exportável filtrado por Unidade Escolar para as secretarias.

## Outcome

A gerente seleciona qualquer unidade escolar ativa no celular, confere visualmente o valor anual de referência, localiza qualquer aluno, confirma pagamentos com segurança, acompanha a fila prioritária *Pagos sem Armário*, contata responsáveis pelo WhatsApp e copia ou exporta a lista consolidada da unidade em segundos.

## OKRs

| ID | Measure | Baseline | Passable | Good | Excellent | How Measured | Owning Stories |
| --- | --- | --- | --- | --- | --- | --- | --- |
| OKR-1 | % das alocações ativas das unidades escolares gerenciadas exclusivamente no sistema | 0% (caderno) | 100% de 1 unidade piloto no início de 2027 | 100% das 6 unidades já instaladas durante o pico de matrículas 2027 | 100% das 7 unidades (incluindo Buritis e expansões) no ciclo completo 2027 sem retorno ao caderno | Contagem de alocações no sistema vs. cadastros pagos na planilha após 30 dias | S1, S2 |
| OKR-2 | Tempo no celular entre abrir um aluno pago e compartilhar o Cartão de Senha no WhatsApp (contra-métrica: 0 erros de envio) | Manual (vários minutos + print) | <= 60 segundos | <= 30 segundos | <= 15 segundos | Teste cronometrado com a gerente em 5 alunos reais antes do lançamento | S2 |

## Invariants

- **INV-1 — Acesso por conta Google autorizada:** O sistema deve autenticar apenas contas Google presentes na lista autorizada da gerente.
- **INV-2 — Proteção de dados pessoais (LGPD):** O sistema deve exigir HTTPS e sessão autenticada em toda rota ou API com dados pessoais de Alunos ou responsáveis.
- **INV-5 — Pagamento obrigatório antes da alocação:** SE um Aluno estiver com pagamento `Pendente`, ENTÃO o sistema deve impedir a Alocação de qualquer Escaninho para esse Aluno.

## Requirements

- **E02-REQ-01 (OKR-1) — Mini-Dashboard clicável na cromia global:** QUANDO a gerente navega no shell PWA, o `modules/students` deve exibir `Escaninhos livres`, `Pagos sem armário` e `Aguardando pagto`.
- **E02-REQ-02 — Filtros, busca e isolamento de unidades ativas:** O `modules/students` deve filtrar alunos 2027 por unidade ativa (ocultando `Unidade Buritis`), pagamento, alocação e busca sem acentos.
- **E02-REQ-03 — Card do aluno, `Valor ref.` e duplicidades:** O card de aluno deve exibir `Setor Desejado`, `Altura`, `Valor ref.` só se `Pendente` e selo de duplicidade.
- **E02-REQ-04 — Estados vazios da listagem de alunos:** SE filtro ou busca retornar zero alunos, ENTÃO a tela `Alunos` deve exibir aviso simples e `Limpar filtros`.
- **E02-REQ-05 — Guarda fail-closed e modo offline:** SE não houver sessão válida ou internet, ENTÃO o servidor deve negar PII e a UI deve bloquear gravações.
- **E02-REQ-06 (OKR-2) — Confirmação e reversão de pagamento:** QUANDO a gerente altera pagamento de aluno sem armário, o `modules/students` deve persistir `paid_at`, atualizar KPIs e registrar duração.
- **E02-REQ-07 — Guarda B1 contra desmarcar `Pago`:** SE houver tentativa de desmarcar `Pago` com alocação ativa, ENTÃO servidor e UI devem bloquear oferecendo `Liberar armário`.
- **E02-REQ-08 (OKR-2) — WhatsApp e ganchos para `E03`/`E04`:** O card de aluno deve abrir `wa.me` normalizado e expor `Associar escaninho` (só `Pago`) e `Cartão de Senha` (`Alocado`).
- **E02-REQ-09 (OKR-1) — Relatório escolar e cobertura `alocados/pagos`:** QUANDO a gerente abre `Lista p/ escola`, o sistema deve listar alocados da unidade com `Copiar lista`, `Exportar CSV` e cobertura.
- **E02-REQ-10 (OKR-1, OKR-2) — Verificação automatizada contra PostgreSQL:** QUANDO Vitest executa contra PostgreSQL, a suíte deve comprovar KPIs, filtros, duplicidades, pagamento, guarda B1, `wa.me`, lista e logs sem PII.

## Story Coverage Matrix

| Story | Chunky Vertical Slice | Requirements Covered | Binding Invariants | OKRs Moved |
| --- | --- | --- | --- | --- |
| **S1** | Mini-Dashboard, listagem de alunos, filtros, busca e alerta de duplicidades | E02-REQ-01, E02-REQ-02, E02-REQ-03, E02-REQ-04, E02-REQ-05 | INV-1, INV-2, INV-5 | OKR-1 |
| **S2** | Confirmação de pagamento com guarda B1, WhatsApp, ganchos e Lista Escolar | E02-REQ-06, E02-REQ-07, E02-REQ-08, E02-REQ-09, E02-REQ-10 | INV-1, INV-2, INV-5 | OKR-1, OKR-2 |

## Done when

- O mini-dashboard na cromia global exibe contagens reais da unidade ativa (*Escaninhos Livres*, *Pagos sem Armário* em destaque prioritário, *Aguardando Pagamento*) abaixo da faixa de `Valor ref.` (`pt-BR` sem totalizadores) e cada indicador filtra `Alunos` ou abre `Mapa` com um toque.
- A gerente filtra alunos por unidade escolar ativa (mantendo `Unidade Buritis` em `pending_setup` oculta), status de pagamento e status de alocação, busca por nome, visualiza `Setor Desejado` (quando houver), `Altura` informativa e `Valor ref.` (apenas em cards `Pendente`, sumindo ao virar `Pago`), identifica possíveis cadastros duplicados e abre conversa no WhatsApp do responsável/aluno.
- A confirmação de pagamento persiste no banco com feedback visual claro e log de duração sem PII, disponibiliza a ação `Associar escaninho` em um toque apenas para alunos `Pago` (reduzindo o tempo de abertura da alocação para `OKR-2 <= 30s`, `INV-5`), expõe o gancho de Cartão de Senha para alunos alocados (`E04`) e valida no servidor e na UI o bloqueio B1 sobre a tabela base de `allocations` (`E01`), exibindo o atalho/gancho para liberar o armário (cuja mutação é conectada em `E03`, `AD-5`).
- A gerente gera, copia ou exporta a lista escolar filtrada por Unidade Escolar (identificada por Instituição + Unidade, incluindo `Unidade Única`) contendo `Nome`, `Série`, `Turno` e `Nº do Escaninho` dos alunos alocados, mantendo a métrica de cobertura `alocados / pagos` por unidade ativa (`OKR-1`) sem PII em logs.

## Boundaries

- Non-goal: Cobrança/Pix integrado, somatórios financeiros, descontos/parcelas ou controle de fluxo de caixa (o valor anual é apenas referência visual).
- Non-goal: Disparo automático de mensagens em massa pelo WhatsApp.
- Non-goal: Portal ou login para secretarias das escolas (a gerente continua enviando a lista exportada/copiada).
- Non-goal: Shell global PWA e seletor em 2 linhas das unidades ativas (pertencem a `epic-e01-acesso-escolas-sync`, apenas consumidos por `E02`).
- Non-goal: Mapa visual configurável e mutações de alocação/troca/liberação (pertencem a `epic-e03-mapa-visual-alocacao`, que conecta a mutação de liberação atrás do atalho da guarda B1 e o destino de `Associar escaninho`).
- Non-goal: Geração do Cartão de Senha (pertence a `epic-e04-senhas-cartao-whatsapp`, que consome o gancho no card do aluno alocado).
- Touch point: WhatsApp (`wa.me`) — abertura de conversa individual com responsável ou aluno; owner: epic-e02-gestao-alunos-pagamentos
- Touch point: Secretaria da Escola — entrega externa da lista exportada ou copiada filtrada por Unidade Escolar; owner: epic-e02-gestao-alunos-pagamentos

## References

- parent — _bmad-output/initiative-mundo-dos-escaninhos/initiative-mundo-dos-escaninhos.md, section Capabilities
- prd — _bmad-output/prd-mundo-dos-escaninhos/prd-mundo-dos-escaninhos.md, section Epic map (E02)
- design — _bmad-output/ux-system-mundo-dos-escaninhos/DESIGN.md, section Colors, Typography & Components
- design — _bmad-output/ux-system-mundo-dos-escaninhos/EXPERIENCE.md, section Information Architecture, Key Flows & State Patterns
- design — _bmad-output/ux-system-mundo-dos-escaninhos/mockups/sistema-escaninhos.html
- architecture — _bmad-output/arch-spine-mundo-dos-escaninhos/arch-spine-mundo-dos-escaninhos.md, section Invariants and decisions (AD-1, AD-2, AD-3, AD-4, AD-5, AD-7)

## Notes

- Decision (2026-12-30): Épico reconciliado com PRD `v1.5.0`, UX `v1.1.0` e Architecture Spine `v1.1.0` — operação sobre as 6 unidades ativas (`Unidade Única` padronizada, `Unidade Buritis` oculta), exibição do valor anual de referência somente visual no topo e no card `Pendente` (decisão UX 2A) e relatório escolar identificado por Instituição + Unidade Escolar.
- Decision (2026-12-30): Usuário escolheu `2A` — pular `prd-epic`, `ux-epic` e `arch-epic` para `E02` (contratos de sistema já fecham telas, guarda B1, `Valor ref.` e schema `students`/`allocations`) e manter `Lista p/ escola` listando alunos alocados (`Nome`, `Série`, `Turno`, `Nº do Escaninho`).
- Decision (2026-12-30): Sequenciamento `S1 → S2` — `S1` (`after = ["1.1", "1.2"]`) entrega consultas de `modules/students`, mini-dashboard global clicável, listagem/filtros/busca e detecção de duplicidades; `S2` (`after = [1]`) acopla confirmação/reversão de pagamento com guarda B1, `wa.me`, ganchos `E03`/`E04`, Lista Escolar e suíte de integridade PostgreSQL sobre a mesma trilha de código.
- Decision (2026-12-30): Usuário aprovou o Mini-Dashboard na cromia global (`AppShell`, conforme `EXPERIENCE.md`), as premissas de duplicidades/WhatsApp `wa.me`/CSV UTF-8 BOM (`;`) e os riscos (`E02 = medium`, `2.1 = low`, `2.2 = medium`).
