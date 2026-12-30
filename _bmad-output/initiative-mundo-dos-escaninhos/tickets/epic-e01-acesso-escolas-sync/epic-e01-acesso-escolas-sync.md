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
  - "scripts/google-forms/gerar-formulario-2027.gs"
companions:
  - "_bmad-output/ux-system-mundo-dos-escaninhos/DESIGN.md"
  - "_bmad-output/ux-system-mundo-dos-escaninhos/EXPERIENCE.md"
  - "_bmad-output/ux-system-mundo-dos-escaninhos/mockups/sistema-escaninhos.html"
  - "_bmad-output/arch-spine-mundo-dos-escaninhos/arch-spine-mundo-dos-escaninhos.md"
after: []
status: done
refined: true
risk: high
---

# E01: Acesso, Unidades e Sincronização com Google Sheets

## Description

Funda a aplicação web PWA no Railway (`Dockerfile` multi-stage + PostgreSQL gerenciado), estabelecendo o login exclusivo da gerente via conta Google autorizada (LGPD), o shell de navegação com seletor em 2 linhas das 6 unidades ativas, aviso âmbar de divergência parcial e modo offline somente leitura, a camada física permanente configurável das **7 unidades escolares** de 3 instituições (**6 ativas = 656 escaninhos** + `Unidade Buritis` em `pending_setup` oculta na UI, padronização `Unidade Única`/`Setor Único`, `locker_blocks` 4×4 e 2×4, `reference_annual_price_cents` somente visual, `padlock_pin` e manutenção), as tabelas base do ciclo anual (`students` e `allocations` com unicidade por unidade) e a sincronização idempotente em modo somente leitura das 21 colunas oficiais de 2027 do Google Forms/Sheets via aliases `Colégio + Unidade`.

## Outcome

A gerente acessa o sistema publicado em HTTPS no celular com sua conta Google autorizada, contas não autorizadas são bloqueadas, as 6 unidades ativas (656 escaninhos) ficam disponíveis no seletor sem expor a `Unidade Buritis` em implantação e os cadastros reais da planilha de 2027 aparecem sincronizados na unidade correta (persistindo inscrições antecipadas de unidades em implantação e sinalizando linhas não reconhecidas sem interromper o lote) sem alterar nenhuma linha original do Google Forms.

## OKRs

| ID | Measure | Baseline | Passable | Good | Excellent | How Measured | Owning Stories |
| --- | --- | --- | --- | --- | --- | --- | --- |
| OKR-1 | % das alocações ativas das unidades escolares gerenciadas exclusivamente no sistema | 0% (caderno) | 100% de 1 unidade piloto no início de 2027 | 100% das 6 unidades já instaladas durante o pico de matrículas 2027 | 100% das 7 unidades (incluindo Buritis e expansões) no ciclo completo 2027 sem retorno ao caderno | Contagem de alocações no sistema vs. cadastros pagos na planilha após 30 dias | S1, S2 |
| OKR-3 | Conflitos de armário duplicado ou linhas alteradas na aba do Google Forms | Ocorrências manuais no caderno | 0 conflitos e 0 linhas alteradas no Forms | 0 conflitos e 0 linhas alteradas durante o pico de 2027 | 0 ocorrências no ciclo inteiro | Verificação de integridade no banco e histórico de revisões do Google Sheets | S1, S2 |

## Invariants

- **INV-1 — Acesso por conta Google autorizada:** O sistema deve autenticar apenas contas Google presentes na lista autorizada da gerente.
- **INV-2 — Proteção de dados pessoais (LGPD):** O sistema deve exigir HTTPS e sessão autenticada em toda rota ou API com dados pessoais de Alunos ou responsáveis.
- **INV-4 — Planilha do Google Forms somente leitura:** O sistema deve ler a aba original do Google Forms sem sobrescrever, reordenar ou apagar nenhuma linha.
- **INV-10 — Senha vinculada ao Escaninho físico:** O sistema deve preservar senhas de cadeados e estado de manutenção no Escaninho físico ao zerar Alunos e Alocações anuais.

## Requirements

- **E01-REQ-01 — Login Google por allowlist:** QUANDO a gerente entra com e-mail Google listado em `AUTHORIZED_MANAGER_EMAILS`, o `modules/auth` deve abrir sessão autenticada.
- **E01-REQ-02 — Bloqueio de conta não autorizada:** SE uma conta Google fora de `AUTHORIZED_MANAGER_EMAILS` tentar entrar, ENTÃO o `modules/auth` deve negar acesso exibindo "Esta conta Google não tem permissão".
- **E01-REQ-03 — Proteção fail-closed e sessão expirada:** SE uma rota autenticada ou Server Action receber requisição sem sessão válida, ENTÃO o servidor deve negar dados pessoais e redirecionar ao login.
- **E01-REQ-04 (OKR-1) — Deploy containerizado com migrations e seed:** QUANDO o container Node 24 sobe no Railway, o `preDeployCommand` deve aplicar migrations Drizzle e seed idempotente das 7 unidades (656 escaninhos ativos).
- **E01-REQ-05 (OKR-3) — Camada física permanente e tabelas base anuais:** O PostgreSQL deve persistir `school_units`, `sectors`, `locker_blocks` (`4×4` e `2×4`), `lockers` (`padlock_pin`, manutenção, unicidade por unidade), `students` (`cycle_year`) e `allocations`.
- **E01-REQ-06 — Consulta canônica de unidades ativas:** QUANDO a interface consulta unidades escolares, o `modules/schools` deve retornar apenas registros `status = 'active'`, ocultando `Unidade Buritis` (`pending_setup`).
- **E01-REQ-07 — Shell PWA com seletor em 2 linhas e valor de referência:** O shell PWA deve exibir seletor em 2 linhas das 6 unidades ativas (com `Unidade Única` e valor de referência), botão `Sincronizar` e 3 abas.
- **E01-REQ-08 — Modo offline somente leitura:** SE o dispositivo ficar sem internet (`navigator.onLine = false`), ENTÃO o shell PWA deve exibir faixa offline e desabilitar gravações e sincronização.
- **E01-REQ-09 — Logs estruturados sem PII:** QUANDO qualquer ação de servidor executa, o logger deve registrar apenas IDs internos, ação, duração e contadores, sem PII nem `padlock_pin`.
- **E01-REQ-10 — Leitura somente leitura da planilha 2027:** QUANDO a gerente toca em `Sincronizar`, o `integrations/google-sheets` deve ler as 21 colunas oficiais via Service Account Leitor (`spreadsheets.readonly`) sem alterar o Forms.
- **E01-REQ-11 — Resolução de Colégio, Unidade, Setor e Telefones:** O `modules/sheets-sync` deve resolver `Colégio + Unidade` por aliases (vazio vira `Unidade Única` no Santo Antônio), consolidar `Setor Desejado` e normalizar telefones em dígitos.
- **E01-REQ-12 (OKR-1) — Upsert idempotente e `pending_setup`:** QUANDO o `modules/sheets-sync` reimporta linhas de 2027, o módulo deve fazer upsert idempotente preservando `Pago`/`Alocação` e salvando cadastros `pending_setup`.
- **E01-REQ-13 — Divergência parcial na sincronização:** SE linhas tiverem `Colégio + Unidade` não reconhecidos, ENTÃO o sistema deve importar as válidas e exibir banner âmbar com a contagem sem PII.
- **E01-REQ-14 — Recuperação em falha total do Sheets:** SE a leitura do Google Sheets falhar ou tiver cabeçalhos incompatíveis, ENTÃO o sistema deve preservar dados anteriores e exibir faixa vermelha com `Tentar novamente`.
- **E01-REQ-15 (OKR-3) — Verificação automatizada contra PostgreSQL:** QUANDO a suíte Vitest roda contra PostgreSQL, ela deve comprovar allowlist, filtro ativo, unicidade por unidade, `INV-10`, sync idempotente e logs sem PII.

## Story Coverage Matrix

| Story | Chunky Vertical Slice | Requirements Covered | Binding Invariants | OKRs Moved |
| --- | --- | --- | --- | --- |
| **S1** | Acesso Google protegido, catálogo das 7 unidades e shell PWA no Railway | E01-REQ-01, E01-REQ-02, E01-REQ-03, E01-REQ-04, E01-REQ-05, E01-REQ-06, E01-REQ-07, E01-REQ-08, E01-REQ-09 | INV-1, INV-2, INV-10 | OKR-1, OKR-3 |
| **S2** | Sincronização somente leitura do Google Sheets 2027 por Colégio e Unidade | E01-REQ-10, E01-REQ-11, E01-REQ-12, E01-REQ-13, E01-REQ-14, E01-REQ-15 | INV-1, INV-2, INV-4, INV-10 | OKR-1, OKR-3 |

## Done when

- O app Next.js (`Dockerfile` multi-stage `node:24-alpine`) sobe no Railway em HTTPS conectado ao PostgreSQL gerenciado com migrations Drizzle e seed idempotente das 7 unidades aplicados no `preDeployCommand` (`AD-1`).
- Apenas e-mails presentes na allowlist Google acessam páginas, Server Actions e APIs; contas não autorizadas recebem bloqueio fail-closed e nenhum dado pessoal, linha bruta da planilha ou `padlock_pin` aparece em logs (`INV-1`, `INV-2`, `AD-2`).
- O banco persiste a camada física permanente (`school_units` com `Unidade Única`, `status` `active`/`pending_setup` e `reference_annual_price_cents` inteiro; `sectors` com `Setor Único` e faixas contínuas sem sobreposição; `locker_blocks` suportando `4×4` e grades menores como `2×4 = 8`; 656 `lockers` ativos com unicidade `(school_unit_id, locker_number)`, `padlock_pin` e manutenção) separada das tabelas do ciclo `2027` (`students` e `allocations` com índices únicos parciais) (`INV-10`, `AD-4`, `AD-5`).
- `modules/schools` expõe a consulta canônica filtrando `status = 'active'`, garantindo que `Unidade Buritis` (`pending_setup`) permaneça oculta em toda a interface até ativação técnica (`AD-4`).
- A sincronização via Service Account Viewer (`spreadsheets.readonly`) lê as 21 colunas oficiais geradas por `scripts/google-forms/gerar-formulario-2027.gs`, resolve `Colégio + Unidade` por tabela normalizada de aliases (aceitando `Unidade` vazia para `Colégio Santo Antônio — Unidade Única`), faz upsert idempotente linha a linha preservando `Pago`/alocação, salva silenciosamente cadastros válidos de `pending_setup`, contabiliza linhas não reconhecidas sem PII para o banner âmbar e nunca altera a aba original do Google Forms (`INV-4`, `OKR-3`, `AD-3`).
- O shell PWA (seletor em 2 linhas + bottom-sheet das 6 unidades ativas com valores de referência, botão `Sincronizar`, banner âmbar de sync parcial, 3 abas principais e banner offline) bloqueia mutações quando sem rede e deixa a base física e os cadastros de 2027 prontos para operar 100% da unidade piloto e escalar às 6 unidades instaladas (`OKR-1`, `AD-7`).

## Boundaries

- Non-goal: Mini-dashboard clicável de KPIs, selo `Valor ref.` em cards `Pendente`, filtros avançados de alunos, confirmação de pagamento (B1), atalho WhatsApp e relatório escolar (pertencem a `epic-e02-gestao-alunos-pagamentos`).
- Non-goal: Mapa visual interativo por setor/bloco, filtro `Só livres`, alocação, troca atômica e liberação (pertencem a `epic-e03-mapa-visual-alocacao`).
- Non-goal: Tela de cadastro de senhas e geração do Cartão de Senha (pertencem a `epic-e04-senhas-cartao-whatsapp`).
- Non-goal: Cadastro/edição dinâmica de unidades, setores e blocos pela UI ou virada assistida de ano 2027→2028 (expansões de Buritis e Nova Lima Belvedere entram via configuração técnica em 2027).
- Touch point: Google Auth (OAuth) — autenticação da gerente contra allowlist (`INV-1`, `AD-2`); owner: epic-e01-acesso-escolas-sync
- Touch point: Google Sheets (aba original do Google Forms) — leitura somente leitura via Service Account Viewer mapeando as 21 colunas oficiais (`INV-4`, `AD-3`); owner: epic-e01-acesso-escolas-sync
- Touch point: Railway (app Next.js via Dockerfile + PostgreSQL gerenciado) — hospedagem, HTTPS e banco operacional (`AD-1`); owner: epic-e01-acesso-escolas-sync

## References

- parent — _bmad-output/initiative-mundo-dos-escaninhos/initiative-mundo-dos-escaninhos.md, section Capabilities
- prd — _bmad-output/prd-mundo-dos-escaninhos/prd-mundo-dos-escaninhos.md, section Epic map (E01) & Shared nouns and seams
- forms — scripts/google-forms/gerar-formulario-2027.gs, section CONFIG & criarFormularioMundoDosEscaninhos2027 (21 colunas oficiais)
- design — _bmad-output/ux-system-mundo-dos-escaninhos/DESIGN.md, section Colors, Typography & Components
- design — _bmad-output/ux-system-mundo-dos-escaninhos/EXPERIENCE.md, section Information Architecture & State Patterns
- design — _bmad-output/ux-system-mundo-dos-escaninhos/mockups/sistema-escaninhos.html
- architecture — _bmad-output/arch-spine-mundo-dos-escaninhos/arch-spine-mundo-dos-escaninhos.md, section Invariants and decisions (AD-1, AD-2, AD-3, AD-4, AD-5, AD-7)

## Notes

- Decision (2026-12-22): `E01` antecipa o schema base de `allocations` (índices únicos parciais) e a unicidade física `(school_unit_id, locker_number)` de `AD-5` — embora `AD-5` no Architecture Spine vincule `E02` e `E03` nas regras de mutação — para destravar a guarda B1 e contagens de `E02` antes de `E03`.
- Decision (2026-12-30): Épico reconciliado com PRD `v1.5.0`, UX `v1.1.0` e Architecture Spine `v1.1.0` — seed das 7 unidades (6 ativas = 656 escaninhos + `Unidade Buritis` em `pending_setup` oculta na UI), tabela `locker_blocks` configurável (`4×4` e `2×4`), `reference_annual_price_cents` inteiro somente visual, seletor em 2 linhas e sync parcial tolerante por `Colégio + Unidade` com persistência silenciosa de `pending_setup`.
- Decision (2026-12-30): Usuário aprovou pular `prd-epic`, `ux-epic` e `arch-epic` para `E01` (opção 1A), usando diretamente os contratos de sistema `v1.5.0`/`v1.1.0` já fechados e as 21 colunas oficiais geradas por `scripts/google-forms/gerar-formulario-2027.gs`.
- Decision (2026-12-30): Os 21 cabeçalhos/opções de `OQ-2` ficaram fechados em `scripts/google-forms/gerar-formulario-2027.gs`; o provisionamento do ID real da planilha, do e-mail autorizado da gerente e das credenciais Google Cloud/Railway (`ARCH-OQ-1`) segue rastreado como passos `hitl: true` em `S1` e `S2`.
- Decision (2026-12-30): Sequenciamento `S1 → S2` — `S1` funda deploy Railway/Dockerfile, schema físico/anual (`school_units`, `sectors`, `locker_blocks`, `lockers`, `students`, `allocations`), allowlist Google e shell PWA (com gatilho `Sincronizar`); `S2` acopla a leitura somente leitura do Google Sheets 2027 e a suíte de validação de integridade sobre essa base.
- Decision (2026-12-30): Usuário aprovou fechar o épico `E01` sem retrospectiva (`1A`), marcando `1.1`, `1.2` e `E01` como `done` após validação das 15 exigências (`E01-REQ-01..15`), invariantes (`INV-1`, `INV-2`, `INV-4`, `INV-10`) e 47/47 testes Vitest.
- Open question: (OQ-1 / UX-OQ-1) Definir os setores e blocos da `Unidade Buritis` (`Em implantação`) e confirmar o formato/localização dos +4 armários previstos em `Unidade Nova Lima Belvedere` (estimados em 4 blocos de 8 = 32 escaninhos) (owner: Gerente; entra via migration técnica posterior, não bloqueando o lançamento das 6 unidades ativas).
