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
refined: false
risk: low
---

# E02: Gestão de Alunos, Pagamentos e Relatório Escolar

## Description

Entrega a operação diária de cadastros e pagamentos da gerente sobre o seletor em 2 linhas das 6 unidades ativas (recebido de `E01`): faixa com **valor anual de referência** (somente conferência visual, sem cálculos financeiros), mini-dashboard clicável no topo por unidade (*Escaninhos Livres*, *Pagos sem Armário*, *Aguardando Pagamento*), listagem com filtros e busca por nome (exibindo `Valor ref.` no card apenas enquanto `Pendente`, além de `Setor Desejado` e `Altura` informativos), confirmação de pagamento com proteção B1 contra desmarcação quando há alocação ativa, sinalização de possíveis duplicidades, atalho direto para WhatsApp, ganchos no card do aluno para alocação (`Associar escaninho`, consumido por `E03`) e Cartão de Senha (consumido por `E04`), e relatório copiável/exportável filtrado por Unidade Escolar para as secretarias.

## Outcome

A gerente seleciona qualquer unidade escolar ativa no celular, confere visualmente o valor anual de referência, localiza qualquer aluno, confirma pagamentos com segurança, acompanha a fila prioritária *Pagos sem Armário*, contata responsáveis pelo WhatsApp e copia ou exporta a lista consolidada da unidade em segundos.

## OKRs

| ID | Measure | Baseline | Passable | Good | Excellent | How Measured | Owning Stories |
| --- | --- | --- | --- | --- | --- | --- | --- |
| OKR-1 | % das alocações ativas das unidades escolares gerenciadas exclusivamente no sistema | 0% (caderno) | 100% de 1 unidade piloto no início de 2027 | 100% das 6 unidades já instaladas durante o pico de matrículas 2027 | 100% das 7 unidades (incluindo Buritis e expansões) no ciclo completo 2027 sem retorno ao caderno | Contagem de alocações no sistema vs. cadastros pagos na planilha após 30 dias | A definir na inception |
| OKR-2 | Tempo no celular entre abrir um aluno pago e compartilhar o Cartão de Senha no WhatsApp (contra-métrica: 0 erros de envio) | Manual (vários minutos + print) | <= 60 segundos | <= 30 segundos | <= 15 segundos | Teste cronometrado com a gerente em 5 alunos reais antes do lançamento | A definir na inception |

## Invariants

- **INV-1 — Acesso por conta Google autorizada:** O sistema deve autenticar apenas contas Google presentes na lista autorizada da gerente.
- **INV-2 — Proteção de dados pessoais (LGPD):** O sistema deve exigir HTTPS e sessão autenticada em toda rota ou API com dados pessoais de Alunos ou responsáveis.
- **INV-5 — Pagamento obrigatório antes da alocação:** SE um Aluno estiver com pagamento Pendente, ENTÃO o sistema deve impedir a Alocação de qualquer Escaninho para esse Aluno.

## Done when

- O mini-dashboard no topo exibe contagens reais da unidade ativa (*Escaninhos Livres*, *Pagos sem Armário*, *Aguardando Pagamento*) acompanhado do selo neutro de valor anual de referência (`Valor ref.: R$ X/ano`, formatado em `pt-BR` sem totalizadores) e cada indicador filtra a lista ou abre o `Mapa` com um toque.
- A gerente filtra alunos por unidade escolar ativa (mantendo `Unidade Buritis` em `pending_setup` oculta), status de pagamento e status de alocação, busca por nome, visualiza `Setor Desejado` (quando houver), `Altura` informativa e `Valor ref.` (apenas em cards `Pendente`, sumindo ao virar `Pago`), identifica possíveis cadastros duplicados e abre conversa no WhatsApp do responsável/aluno.
- A confirmação de pagamento persiste no banco com feedback visual claro, disponibiliza a ação `Associar escaninho` em um toque apenas para alunos `Pago` (reduzindo o tempo de abertura da alocação para `OKR-2 <= 30s`, `INV-5`), expõe o gancho de Cartão de Senha para alunos alocados (`E04`) e valida no servidor e na UI o bloqueio B1 sobre a tabela base de `allocations` (`E01`), exibindo o atalho/gancho para liberar o armário (cuja mutação é conectada em `E03`, `AD-5`).
- A gerente gera, copia ou exporta a lista escolar filtrada por Unidade Escolar (identificada por Instituição + Unidade, incluindo `Unidade Única`) contendo `Nome`, `Série`, `Turno` e `Nº do Escaninho`, mantendo a métrica de cobertura `alocados / pagos` por unidade ativa (`OKR-1`).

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
- design — _bmad-output/ux-system-mundo-dos-escaninhos/EXPERIENCE.md, section Key Flows & State Patterns
- design — _bmad-output/ux-system-mundo-dos-escaninhos/mockups/sistema-escaninhos.html
- architecture — _bmad-output/arch-spine-mundo-dos-escaninhos/arch-spine-mundo-dos-escaninhos.md, section Invariants and decisions (AD-1, AD-2, AD-3, AD-4, AD-5, AD-7)

## Notes

- Decision (2026-12-30): Épico reconciliado com PRD `v1.5.0`, UX `v1.1.0` e Architecture Spine `v1.1.0` — operação sobre as 6 unidades ativas (`Unidade Única` padronizada, `Unidade Buritis` oculta), exibição do valor anual de referência somente visual no topo e no card `Pendente` (decisão UX 2A) e relatório escolar identificado por Instituição + Unidade Escolar.
