---
type: epic
title: "E03: Mapa Visual de Escaninhos e Alocação"
parent: "initiative-mundo-dos-escaninhos"
covers: [CAP-3]
okrs: [OKR-1, OKR-2, OKR-3]
invariants: [INV-1, INV-2, INV-5, INV-6, INV-7, INV-8, INV-10]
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
risk: medium
---

# E03: Mapa Visual de Escaninhos e Alocação

## Description

Entrega o mapa visual interativo dos 12 blocos 4×4 (192 armários por escola, organizados por setores configuráveis) em alto contraste diurno, com pistas informativas de altura e marcador `!` de senha ausente, suportando alocação exclusiva para alunos pagos, alocação fora do setor desejado quando lotado, troca atômica de armário, liberação (incluindo atalho da proteção B1) e marcação de manutenção com integridade transacional no PostgreSQL.

## Outcome

A gerente aloca, troca, libera ou marca manutenção em qualquer escaninho pelo mapa 4×4 no celular sem nunca duplicar ocupação nem alocar aluno pendente, mantendo o fluxo rápido e preparando os gatilhos para senhas e Cartão de Senha.

## OKRs

| ID | Measure | Baseline | Passable | Good | Excellent | How Measured | Owning Stories |
| --- | --- | --- | --- | --- | --- | --- | --- |
| OKR-1 | % das alocações ativas das 3 escolas gerenciadas exclusivamente no sistema | 0% (caderno) | 100% de 1 escola piloto no início de 2027 | 100% das 3 escolas durante o pico de matrículas 2027 | 100% das 3 escolas no ciclo completo 2027 sem retorno ao caderno | Contagem de alocações no sistema vs. cadastros pagos na planilha após 30 dias | A definir na inception |
| OKR-2 | Tempo no celular entre abrir um aluno pago e compartilhar o Cartão de Senha no WhatsApp (contra-métrica: 0 erros de envio) | Manual (vários minutos + print) | <= 60 segundos | <= 30 segundos | <= 15 segundos | Teste cronometrado com a gerente em 5 alunos reais antes do lançamento | A definir na inception |
| OKR-3 | Conflitos de armário duplicado ou linhas alteradas na aba do Google Forms | Ocorrências manuais no caderno | 0 conflitos e 0 linhas alteradas no Forms | 0 conflitos e 0 linhas alteradas durante o pico de 2027 | 0 ocorrências no ciclo inteiro | Verificação de integridade no banco e histórico de revisões do Google Sheets | A definir na inception |

## Invariants

- **INV-1 — Acesso por conta Google autorizada:** O sistema deve autenticar apenas contas Google presentes na lista autorizada da gerente.
- **INV-2 — Proteção de dados pessoais (LGPD):** O sistema deve exigir HTTPS e sessão autenticada em toda rota ou API com dados pessoais de Alunos ou responsáveis.
- **INV-5 — Pagamento obrigatório antes da alocação:** SE um Aluno estiver com pagamento Pendente, ENTÃO o sistema deve impedir a Alocação de qualquer Escaninho para esse Aluno.
- **INV-6 — Ocupação única do Escaninho:** SE um Escaninho estiver Ocupado ou Em manutenção, ENTÃO o sistema deve impedir nova Alocação até que volte a Livre.
- **INV-7 — Proteção contra duplicidade por Aluno:** SE a gerente tentar alocar um Escaninho para Aluno já alocado, ENTÃO o sistema deve alertar e oferecer troca ou confirmação.
- **INV-8 — Troca atômica de Escaninho:** QUANDO a gerente trocar um Aluno para um Escaninho Livre, o sistema deve liberar o anterior e ocupar o novo atomicamente.
- **INV-10 — Senha vinculada ao Escaninho físico:** O sistema deve preservar senhas de cadeados e estado de manutenção no Escaninho físico ao zerar Alunos e Alocações anuais.

## Done when

- O mapa 4×4 renderiza os 12 blocos por escola (agrupados por setor, legenda de altura e marcador `!` para armário sem senha) com cores Verde (`Livre`), Azul (`Ocupado`) e Amarelo (`Em manutenção`) em alto contraste (`DESIGN.md`).
- Alocação e troca atômica executam em transação SQL única no PostgreSQL validando `INV-5` a `INV-8` com suíte Vitest comprovando `0` conflitos mesmo sob chamadas concorrentes (`OKR-3`, `AD-5`).
- A gerente consegue alocar um aluno pago em qualquer setor livre (mesmo fora do setor desejado), liberar armário (incluindo pelo atalho da regra B1), marcar/desmarcar manutenção na camada física (`INV-10`) e acionar os pontos de entrada pós-alocação e no sheet do armário para `E04`.

## Boundaries

- Non-goal: Restrição automática de alocação por altura ou bloqueio rígido por setor desejado (ambos são apenas apoio visual à gerente).
- Non-goal: Cadastro em lista rápida de senhas e geração/compartilhamento do Cartão de Senha (pertencem a `epic-e04-senhas-cartao-whatsapp`).
- Non-goal: Edição de cadastros originais do Google Forms (somente leitura conforme `INV-4`).

## References

- parent — _bmad-output/initiative-mundo-dos-escaninhos/initiative-mundo-dos-escaninhos.md, section Capabilities
- prd — _bmad-output/prd-mundo-dos-escaninhos/prd-mundo-dos-escaninhos.md, section Epic map (E03)
- design — _bmad-output/ux-system-mundo-dos-escaninhos/DESIGN.md, section Colors, Typography & Components
- design — _bmad-output/ux-system-mundo-dos-escaninhos/EXPERIENCE.md, section Key Flows & State Patterns
- architecture — _bmad-output/arch-spine-mundo-dos-escaninhos/arch-spine-mundo-dos-escaninhos.md, section Invariants and decisions (AD-1, AD-2, AD-4, AD-5, AD-7)

## Notes

- Open question: (OQ-1 / UX-OQ-1) Confirmar nomes reais das 3 escolas, nomes dos setores e disposição exata dos blocos 4×4 por setor (owner: Gerente; verificar ajuste de rótulos longos nas abas de setor antes da carga real de 2027).
