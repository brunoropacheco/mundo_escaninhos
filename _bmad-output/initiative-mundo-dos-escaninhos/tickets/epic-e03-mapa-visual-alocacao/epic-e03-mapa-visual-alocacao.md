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

Entrega o mapa visual interativo adaptado ao layout real de cada unidade escolar ativa (de 64 a 208 escaninhos, renderizados dinamicamente a partir de `locker_blocks` configuráveis — `4×4` por padrão e suporte a grades menores como `2×4 = 8`) em alto contraste diurno, com chips de setor com rolagem horizontal exibindo nome completo e contagem de vagas livres (`Setor Único` padronizado), filtro `Só livres` para setores extensos, pistas informativas de altura e marcador `!` de senha ausente (lido do campo `padlock_pin` de `E01`), recebendo o fluxo da fila *Pagos sem Armário* e do card do aluno (`E02`) para suportar alocação exclusiva para alunos pagos da mesma unidade, alocação fora do setor desejado quando lotado, troca atômica de armário, liberação (conectando o atalho da proteção B1 de `E02`) e marcação de manutenção com integridade transacional no PostgreSQL, além de expor os gatilhos pós-alocação/troca e no sheet do armário para `E04`.

## Outcome

A gerente navega pelos setores reais de qualquer unidade ativa no celular e aloca, troca, libera ou marca manutenção em qualquer escaninho sem nunca duplicar ocupação nem alocar aluno pendente, mantendo o fluxo rápido mesmo em setores extensos (até 9 blocos) e preparando os gatilhos para senhas e Cartão de Senha.

## OKRs

| ID | Measure | Baseline | Passable | Good | Excellent | How Measured | Owning Stories |
| --- | --- | --- | --- | --- | --- | --- | --- |
| OKR-1 | % das alocações ativas das unidades escolares gerenciadas exclusivamente no sistema | 0% (caderno) | 100% de 1 unidade piloto no início de 2027 | 100% das 6 unidades já instaladas durante o pico de matrículas 2027 | 100% das 7 unidades (incluindo Buritis e expansões) no ciclo completo 2027 sem retorno ao caderno | Contagem de alocações no sistema vs. cadastros pagos na planilha após 30 dias | A definir na inception |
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

- O mapa renderiza dinamicamente os setores reais e blocos configuráveis (`locker_blocks` `4×4` padrão e suporte a grades menores como `2×4 = 8`) das 6 unidades ativas (64 a 208 escaninhos, `Setor Único` padronizado), com chips de setor exibindo nome completo + contagem de vagas livres, chip `Só livres` (derivado no cliente), legenda de altura, marcador `!` para armário sem senha e cores Verde (`Livre`), Azul (`Ocupado`) e Amarelo (`Em manutenção`) em alto contraste (`DESIGN.md`, `AD-4`).
- Alocação e troca atômica executam em transação SQL única no PostgreSQL validando `INV-5` a `INV-8`, pertencimento à mesma `school_unit_id` e unicidade física `(school_unit_id, locker_number)`, com suíte Vitest comprovando `0` conflitos mesmo sob chamadas concorrentes (`OKR-3`, `AD-5`).
- A gerente consegue alocar um aluno pago em qualquer setor livre da sua unidade (mesmo fora do setor desejado) mantendo a navegação rápida em setores extensos (`OKR-2 <= 30s`) e cobrindo 100% das alocações da unidade piloto/6 unidades instaladas (`OKR-1`), liberar armário (conectando a mutação atrás do atalho da regra B1 de `E02`), marcar/desmarcar manutenção na camada física (`INV-10`) e acionar os pontos de entrada pós-alocação/troca e no sheet do armário para `E04`.

## Boundaries

- Non-goal: Restrição automática de alocação por altura ou bloqueio rígido por setor desejado (ambos são apenas apoio visual à gerente).
- Non-goal: Cadastro em lista rápida de senhas e geração/compartilhamento do Cartão de Senha (pertencem a `epic-e04-senhas-cartao-whatsapp`).
- Non-goal: Edição de cadastros originais do Google Forms (somente leitura conforme `INV-4`) ou edição de unidades/setores/blocos pela UI em 2027.

## References

- parent — _bmad-output/initiative-mundo-dos-escaninhos/initiative-mundo-dos-escaninhos.md, section Capabilities
- prd — _bmad-output/prd-mundo-dos-escaninhos/prd-mundo-dos-escaninhos.md, section Epic map (E03) & Shared nouns and seams
- design — _bmad-output/ux-system-mundo-dos-escaninhos/DESIGN.md, section Colors, Typography & Components
- design — _bmad-output/ux-system-mundo-dos-escaninhos/EXPERIENCE.md, section Key Flows & State Patterns
- design — _bmad-output/ux-system-mundo-dos-escaninhos/mockups/sistema-escaninhos.html
- architecture — _bmad-output/arch-spine-mundo-dos-escaninhos/arch-spine-mundo-dos-escaninhos.md, section Invariants and decisions (AD-1, AD-2, AD-4, AD-5, AD-7)

## Notes

- Decision (2026-12-30): Épico reconciliado com PRD `v1.5.0`, UX `v1.1.0` e Architecture Spine `v1.1.0` — renderização dinâmica por `locker_blocks` (`4×4` e `2×4`), setores reais das 6 unidades ativas (`Setor Único` padronizado), chips de setor com contagem de livres + filtro `Só livres` (decisão UX 3A) e validação transacional por `school_unit_id`.
- Open question: (OQ-1 / UX-OQ-1) Validar visualmente o encaixe de rótulos e grades menores (estimadas em 4 blocos de 8 = 32 em `Unidade Nova Lima Belvedere`) e dos futuros setores da `Unidade Buritis` quando saírem de implantação (owner: Gerente; entra via migration técnica posterior, não bloqueando as 6 unidades ativas).
