---
type: epic
title: "E01: Acesso, Escolas e Sincronização com Google Sheets"
parent: "initiative-mundo-dos-escaninhos"
covers: [CAP-1]
okrs: [OKR-1, OKR-3]
invariants: [INV-1, INV-2, INV-4, INV-10]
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

# E01: Acesso, Escolas e Sincronização com Google Sheets

## Description

Funda a aplicação web PWA no Railway (`Dockerfile` multi-stage + PostgreSQL gerenciado), estabelecendo o login exclusivo da gerente via conta Google autorizada (LGPD), o shell de navegação com modo offline somente leitura, a camada física permanente das 3 escolas (setores e 192 escaninhos/escola com campos de senha/manutenção), a tabela base de alocações com restrições de unicidade e a sincronização idempotente em modo somente leitura dos cadastros de 2027 do Google Forms/Sheets.

## Outcome

A gerente acessa o sistema publicado em HTTPS no celular com sua conta Google autorizada, contas não autorizadas são bloqueadas e os cadastros reais da planilha de 2027 aparecem sincronizados sobre a estrutura física das 3 escolas sem alterar nenhuma linha original do Google Forms.

## OKRs

| ID | Measure | Baseline | Passable | Good | Excellent | How Measured | Owning Stories |
| --- | --- | --- | --- | --- | --- | --- | --- |
| OKR-1 | % das alocações ativas das 3 escolas gerenciadas exclusivamente no sistema | 0% (caderno) | 100% de 1 escola piloto no início de 2027 | 100% das 3 escolas durante o pico de matrículas 2027 | 100% das 3 escolas no ciclo completo 2027 sem retorno ao caderno | Contagem de alocações no sistema vs. cadastros pagos na planilha após 30 dias | A definir na inception |
| OKR-3 | Conflitos de armário duplicado ou linhas alteradas na aba do Google Forms | Ocorrências manuais no caderno | 0 conflitos e 0 linhas alteradas no Forms | 0 conflitos e 0 linhas alteradas durante o pico de 2027 | 0 ocorrências no ciclo inteiro | Verificação de integridade no banco e histórico de revisões do Google Sheets | A definir na inception |

## Invariants

- **INV-1 — Acesso por conta Google autorizada:** O sistema deve autenticar apenas contas Google presentes na lista autorizada da gerente.
- **INV-2 — Proteção de dados pessoais (LGPD):** O sistema deve exigir HTTPS e sessão autenticada em toda rota ou API com dados pessoais de Alunos ou responsáveis.
- **INV-4 — Planilha do Google Forms somente leitura:** O sistema deve ler a aba original do Google Forms sem sobrescrever, reordenar ou apagar nenhuma linha.
- **INV-10 — Senha vinculada ao Escaninho físico:** O sistema deve preservar senhas de cadeados e estado de manutenção no Escaninho físico ao zerar Alunos e Alocações anuais.

## Done when

- O app Next.js (Dockerfile) sobe no Railway em HTTPS conectado ao PostgreSQL gerenciado com migrations aplicadas no deploy (`AD-1`).
- Apenas e-mails presentes na allowlist Google acessam páginas, Server Actions e APIs; contas não autorizadas recebem bloqueio fail-closed e nenhum dado pessoal aparece em logs (`INV-1`, `INV-2`, `AD-2`).
- O banco persiste as 3 escolas, setores configuráveis (inicialmente 3 setores × 4 blocos), 576 escaninhos físicos (`3 × 192`, com `padlock_pin` e estado de manutenção) separados do ciclo anual `2027` e a tabela base de `allocations` com índices únicos parciais (`INV-10`, `AD-4`, `AD-5`).
- A sincronização via Service Account Viewer importa e re-sincroniza idempotentemente os cadastros de 2027 (incluindo setor desejado e altura) sem alterar nenhuma linha do Google Forms e preservando o estado operacional já salvo (`INV-4`, `OKR-3`, `AD-3`).
- O shell PWA (seletor de escolas, botão `Sincronizar`, 3 abas principais e banner offline) bloqueia mutações quando sem rede (`AD-7`).

## Boundaries

- Non-goal: Filtros avançados, confirmação de pagamento, atalho WhatsApp e relatório escolar (pertencem a `epic-e02-gestao-alunos-pagamentos`).
- Non-goal: Mapa visual 4×4 interativo, alocação, troca atômica e liberação (pertencem a `epic-e03-mapa-visual-alocacao`).
- Non-goal: Tela de cadastro de senhas e geração do Cartão de Senha (pertencem a `epic-e04-senhas-cartao-whatsapp`).
- Non-goal: Cadastro dinâmico de novas escolas pela UI ou virada assistida de ano 2027→2028 (pós-2027).
- Touch point: Google Auth (OAuth) — autenticação da gerente contra allowlist (`INV-1`, `AD-2`); owner: epic-e01-acesso-escolas-sync
- Touch point: Google Sheets (aba original do Google Forms) — leitura somente leitura via Service Account Viewer (`INV-4`, `AD-3`); owner: epic-e01-acesso-escolas-sync
- Touch point: Railway (app Next.js via Dockerfile + PostgreSQL gerenciado) — hospedagem, HTTPS e banco operacional (`AD-1`); owner: epic-e01-acesso-escolas-sync

## References

- parent — _bmad-output/initiative-mundo-dos-escaninhos/initiative-mundo-dos-escaninhos.md, section Capabilities
- prd — _bmad-output/prd-mundo-dos-escaninhos/prd-mundo-dos-escaninhos.md, section Epic map (E01)
- design — _bmad-output/ux-system-mundo-dos-escaninhos/DESIGN.md, section Colors, Typography & Components
- design — _bmad-output/ux-system-mundo-dos-escaninhos/EXPERIENCE.md, section Information Architecture & State Patterns
- architecture — _bmad-output/arch-spine-mundo-dos-escaninhos/arch-spine-mundo-dos-escaninhos.md, section Invariants and decisions (AD-1, AD-2, AD-3, AD-4, AD-7)

## Notes

- Open question: (OQ-1 / UX-OQ-1) Confirmar nomes reais das 3 escolas, nomes dos setores e disposição exata dos blocos 4×4 por setor (owner: Gerente; não bloqueia seed configurável inicial).
- Open question: (OQ-2) Fornecer link/cabeçalhos exatos da planilha Google Sheets de 2027 e e-mail Google autorizado da gerente (owner: Gerente; necessário na inception de E01).
- Open question: (ARCH-OQ-1) Criar credenciais no Google Cloud (OAuth Client ID + Service Account compartilhada como Leitor na planilha 2027) e cadastrar variáveis no Railway (owner: Usuário; necessário antes do deploy real em E01).
