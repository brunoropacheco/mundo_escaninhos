---
type: epic
title: "E01: Acesso, Unidades e Sincronização com Google Sheets"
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

# E01: Acesso, Unidades e Sincronização com Google Sheets

## Description

Funda a aplicação web PWA no Railway (`Dockerfile` multi-stage + PostgreSQL gerenciado), estabelecendo o login exclusivo da gerente via conta Google autorizada (LGPD), o shell de navegação com seletor em 2 linhas das 6 unidades ativas, aviso âmbar de divergência parcial e modo offline somente leitura, a camada física permanente configurável das **7 unidades escolares** de 3 instituições (**6 ativas = 656 escaninhos** + `Unidade Buritis` em `pending_setup` oculta na UI, padronização `Unidade Única`/`Setor Único`, `locker_blocks` 4×4 e 2×4, `reference_annual_price_cents` somente visual, `padlock_pin` e manutenção), a tabela base de alocações com unicidade por unidade e a sincronização idempotente em modo somente leitura dos cadastros de 2027 do Google Forms/Sheets via aliases `Colégio + Unidade`.

## Outcome

A gerente acessa o sistema publicado em HTTPS no celular com sua conta Google autorizada, contas não autorizadas são bloqueadas, as 6 unidades ativas (656 escaninhos) ficam disponíveis no seletor sem expor a `Unidade Buritis` em implantação e os cadastros reais da planilha de 2027 aparecem sincronizados na unidade correta (persistindo inscrições antecipadas de unidades em implantação e sinalizando linhas não reconhecidas sem interromper o lote) sem alterar nenhuma linha original do Google Forms.

## OKRs

| ID | Measure | Baseline | Passable | Good | Excellent | How Measured | Owning Stories |
| --- | --- | --- | --- | --- | --- | --- | --- |
| OKR-1 | % das alocações ativas das unidades escolares gerenciadas exclusivamente no sistema | 0% (caderno) | 100% de 1 unidade piloto no início de 2027 | 100% das 6 unidades já instaladas durante o pico de matrículas 2027 | 100% das 7 unidades (incluindo Buritis e expansões) no ciclo completo 2027 sem retorno ao caderno | Contagem de alocações no sistema vs. cadastros pagos na planilha após 30 dias | A definir na inception |
| OKR-3 | Conflitos de armário duplicado ou linhas alteradas na aba do Google Forms | Ocorrências manuais no caderno | 0 conflitos e 0 linhas alteradas no Forms | 0 conflitos e 0 linhas alteradas durante o pico de 2027 | 0 ocorrências no ciclo inteiro | Verificação de integridade no banco e histórico de revisões do Google Sheets | A definir na inception |

## Invariants

- **INV-1 — Acesso por conta Google autorizada:** O sistema deve autenticar apenas contas Google presentes na lista autorizada da gerente.
- **INV-2 — Proteção de dados pessoais (LGPD):** O sistema deve exigir HTTPS e sessão autenticada em toda rota ou API com dados pessoais de Alunos ou responsáveis.
- **INV-4 — Planilha do Google Forms somente leitura:** O sistema deve ler a aba original do Google Forms sem sobrescrever, reordenar ou apagar nenhuma linha.
- **INV-10 — Senha vinculada ao Escaninho físico:** O sistema deve preservar senhas de cadeados e estado de manutenção no Escaninho físico ao zerar Alunos e Alocações anuais.

## Done when

- O app Next.js (`Dockerfile` multi-stage `node:24-alpine`) sobe no Railway em HTTPS conectado ao PostgreSQL gerenciado com migrations Drizzle e seed idempotente das 7 unidades aplicados no `preDeployCommand` (`AD-1`).
- Apenas e-mails presentes na allowlist Google acessam páginas, Server Actions e APIs; contas não autorizadas recebem bloqueio fail-closed e nenhum dado pessoal, linha bruta da planilha ou `padlock_pin` aparece em logs (`INV-1`, `INV-2`, `AD-2`).
- O banco persiste a camada física permanente (`school_units` com `Unidade Única`, `status` `active`/`pending_setup` e `reference_annual_price_cents` inteiro; `sectors` com `Setor Único` e faixas contínuas sem sobreposição; `locker_blocks` suportando `4×4` e grades menores como `2×4 = 8`; 656 `lockers` ativos com unicidade `(school_unit_id, locker_number)`, `padlock_pin` e manutenção) separada do ciclo `2027`, além da tabela base de `allocations` com índices únicos parciais (`INV-10`, `AD-4`, `AD-5`).
- `modules/schools` expõe a consulta canônica filtrando `status = 'active'`, garantindo que `Unidade Buritis` (`pending_setup`) permaneça oculta em toda a interface até ativação técnica (`AD-4`).
- A sincronização via Service Account Viewer (`spreadsheets.readonly`) resolve `Colégio + Unidade` por tabela normalizada de aliases (aceitando `Unidade` vazia para `Colégio Santo Antônio — Unidade Única`), faz upsert idempotente linha a linha preservando `Pago`/alocação, salva silenciosamente cadastros válidos de `pending_setup`, contabiliza linhas não reconhecidas sem PII para o banner âmbar e nunca altera a aba original do Google Forms (`INV-4`, `OKR-3`, `AD-3`).
- O shell PWA (seletor em 2 linhas + bottom-sheet das 6 unidades ativas com valores de referência, botão `Sincronizar`, banner âmbar de sync parcial, 3 abas principais e banner offline) bloqueia mutações quando sem rede e deixa a base física e os cadastros de 2027 prontos para operar 100% da unidade piloto e escalar às 6 unidades instaladas (`OKR-1`, `AD-7`).

## Boundaries

- Non-goal: Mini-dashboard clicável de KPIs, selo `Valor ref.` em cards `Pendente`, filtros avançados de alunos, confirmação de pagamento (B1), atalho WhatsApp e relatório escolar (pertencem a `epic-e02-gestao-alunos-pagamentos`).
- Non-goal: Mapa visual interativo por setor/bloco, filtro `Só livres`, alocação, troca atômica e liberação (pertencem a `epic-e03-mapa-visual-alocacao`).
- Non-goal: Tela de cadastro de senhas e geração do Cartão de Senha (pertencem a `epic-e04-senhas-cartao-whatsapp`).
- Non-goal: Cadastro/edição dinâmica de unidades, setores e blocos pela UI ou virada assistida de ano 2027→2028 (expansões de Buritis e Nova Lima Belvedere entram via configuração técnica em 2027).
- Touch point: Google Auth (OAuth) — autenticação da gerente contra allowlist (`INV-1`, `AD-2`); owner: epic-e01-acesso-escolas-sync
- Touch point: Google Sheets (aba original do Google Forms) — leitura somente leitura via Service Account Viewer mapeando `Colégio + Unidade` (`INV-4`, `AD-3`); owner: epic-e01-acesso-escolas-sync
- Touch point: Railway (app Next.js via Dockerfile + PostgreSQL gerenciado) — hospedagem, HTTPS e banco operacional (`AD-1`); owner: epic-e01-acesso-escolas-sync

## References

- parent — _bmad-output/initiative-mundo-dos-escaninhos/initiative-mundo-dos-escaninhos.md, section Capabilities
- prd — _bmad-output/prd-mundo-dos-escaninhos/prd-mundo-dos-escaninhos.md, section Epic map (E01) & Shared nouns and seams
- design — _bmad-output/ux-system-mundo-dos-escaninhos/DESIGN.md, section Colors, Typography & Components
- design — _bmad-output/ux-system-mundo-dos-escaninhos/EXPERIENCE.md, section Information Architecture & State Patterns
- design — _bmad-output/ux-system-mundo-dos-escaninhos/mockups/sistema-escaninhos.html
- architecture — _bmad-output/arch-spine-mundo-dos-escaninhos/arch-spine-mundo-dos-escaninhos.md, section Invariants and decisions (AD-1, AD-2, AD-3, AD-4, AD-5, AD-7)

## Notes

- Decision (2026-12-22): `E01` antecipa o schema base de `allocations` (índices únicos parciais) e a unicidade física `(school_unit_id, locker_number)` de `AD-5` — embora `AD-5` no Architecture Spine vincule `E02` e `E03` nas regras de mutação — para destravar a guarda B1 e contagens de `E02` antes de `E03`.
- Decision (2026-12-30): Épico reconciliado com PRD `v1.5.0`, UX `v1.1.0` e Architecture Spine `v1.1.0` — seed das 7 unidades (6 ativas = 656 escaninhos + `Unidade Buritis` em `pending_setup` oculta na UI), tabela `locker_blocks` configurável (`4×4` e `2×4`), `reference_annual_price_cents` inteiro somente visual, seletor em 2 linhas e sync parcial tolerante por `Colégio + Unidade` com persistência silenciosa de `pending_setup`.
- Open question: (OQ-1 / UX-OQ-1) Definir os setores e blocos da `Unidade Buritis` (`Em implantação`) e confirmar o formato/localização dos +4 armários previstos em `Unidade Nova Lima Belvedere` (estimados em 4 blocos de 8 = 32 escaninhos) (owner: Gerente; entra via migration técnica posterior, não bloqueando o seed inicial das 6 unidades ativas).
- Open question: (OQ-2) Fornecer link/cabeçalhos exatos da planilha Google Sheets de 2027 (incluindo os nomes exatos de `Colégio`, `Unidade` e `Setor Desejado`) e e-mail Google autorizado da gerente (owner: Gerente; necessário na inception de E01).
- Open question: (ARCH-OQ-1) Criar credenciais no Google Cloud (OAuth Client ID + Service Account compartilhada como Leitor na planilha 2027) e cadastrar variáveis no Railway (owner: Usuário; necessário antes do deploy real em E01).
