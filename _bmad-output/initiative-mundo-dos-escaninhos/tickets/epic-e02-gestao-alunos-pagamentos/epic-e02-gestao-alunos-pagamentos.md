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

Entrega a operação diária de cadastros e pagamentos da gerente: mini-dashboard clicável no topo por escola (*Escaninhos Livres*, *Pagos sem Armário*, *Aguardando Pagamento*), listagem com filtros e busca por nome, confirmação de pagamento com proteção B1 contra desmarcação quando há alocação ativa, atalho direto para WhatsApp e relatório copiável/exportável para as secretarias das escolas.

## Outcome

A gerente localiza qualquer aluno pelo celular, confirma pagamentos com segurança, acompanha a fila prioritária *Pagos sem Armário*, contata responsáveis pelo WhatsApp e copia ou exporta a lista consolidada da escola em segundos.

## OKRs

| ID | Measure | Baseline | Passable | Good | Excellent | How Measured | Owning Stories |
| --- | --- | --- | --- | --- | --- | --- | --- |
| OKR-1 | % das alocações ativas das 3 escolas gerenciadas exclusivamente no sistema | 0% (caderno) | 100% de 1 escola piloto no início de 2027 | 100% das 3 escolas durante o pico de matrículas 2027 | 100% das 3 escolas no ciclo completo 2027 sem retorno ao caderno | Contagem de alocações no sistema vs. cadastros pagos na planilha após 30 dias | A definir na inception |
| OKR-2 | Tempo no celular entre abrir um aluno pago e compartilhar o Cartão de Senha no WhatsApp (contra-métrica: 0 erros de envio) | Manual (vários minutos + print) | <= 60 segundos | <= 30 segundos | <= 15 segundos | Teste cronometrado com a gerente em 5 alunos reais antes do lançamento | A definir na inception |

## Invariants

- **INV-1 — Acesso por conta Google autorizada:** O sistema deve autenticar apenas contas Google presentes na lista autorizada da gerente.
- **INV-2 — Proteção de dados pessoais (LGPD):** O sistema deve exigir HTTPS e sessão autenticada em toda rota ou API com dados pessoais de Alunos ou responsáveis.
- **INV-5 — Pagamento obrigatório antes da alocação:** SE um Aluno estiver com pagamento Pendente, ENTÃO o sistema deve impedir a Alocação de qualquer Escaninho para esse Aluno.

## Done when

- O mini-dashboard no topo exibe contagens reais por escola (*Escaninhos Livres*, *Pagos sem Armário*, *Aguardando Pagamento*) e cada indicador filtra a lista com um toque.
- A gerente filtra alunos por escola, status de pagamento e status de alocação, busca por nome, visualiza setor desejado e altura informativa e abre conversa no WhatsApp do responsável/aluno.
- A confirmação de pagamento persiste no banco com feedback visual claro, disponibiliza a ação de associação apenas para alunos `Pago` (`INV-5`) e bloqueia no servidor e na UI desmarcar `Pago` quando existir alocação ativa (regra UX B1 / `AD-5`).
- A gerente gera, copia ou exporta a lista escolar filtrada por escola contendo Nome, Série, Turno e Nº do Escaninho, mantendo a métrica de cobertura `alocados / pagos` por escola (`OKR-1`).

## Boundaries

- Non-goal: Cobrança/Pix integrado ou controle financeiro e fluxo de caixa.
- Non-goal: Disparo automático de mensagens em massa pelo WhatsApp.
- Non-goal: Portal ou login para secretarias das escolas (a gerente continua enviando a lista exportada/copiada).
- Non-goal: Mapa visual 4×4 e mutações de alocação/troca/liberação (pertencem a `epic-e03-mapa-visual-alocacao`).
- Non-goal: Geração do Cartão de Senha (pertence a `epic-e04-senhas-cartao-whatsapp`, que consome o gancho no card do aluno alocado).
- Touch point: WhatsApp (`wa.me`) — abertura de conversa individual com responsável ou aluno; owner: epic-e02-gestao-alunos-pagamentos
- Touch point: Secretaria da Escola — entrega externa da lista exportada ou copiada por escola; owner: epic-e02-gestao-alunos-pagamentos

## References

- parent — _bmad-output/initiative-mundo-dos-escaninhos/initiative-mundo-dos-escaninhos.md, section Capabilities
- prd — _bmad-output/prd-mundo-dos-escaninhos/prd-mundo-dos-escaninhos.md, section Epic map (E02)
- design — _bmad-output/ux-system-mundo-dos-escaninhos/DESIGN.md, section Colors, Typography & Components
- design — _bmad-output/ux-system-mundo-dos-escaninhos/EXPERIENCE.md, section Key Flows & State Patterns
- architecture — _bmad-output/arch-spine-mundo-dos-escaninhos/arch-spine-mundo-dos-escaninhos.md, section Invariants and decisions (AD-1, AD-2, AD-3, AD-5, AD-7)
