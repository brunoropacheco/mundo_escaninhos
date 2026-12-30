---
id: 1
type: story
title: "Acesso Google protegido, catálogo das 7 unidades e shell PWA no Railway"
parent: "epic-e01-acesso-escolas-sync"
covers: [E01-REQ-01, E01-REQ-02, E01-REQ-03, E01-REQ-04, E01-REQ-05, E01-REQ-06, E01-REQ-07, E01-REQ-08, E01-REQ-09]
okrs: [OKR-1, OKR-3]
invariants: [INV-1, INV-2, INV-10]
context:
  - "_bmad-output/ux-system-mundo-dos-escaninhos/DESIGN.md"
  - "_bmad-output/ux-system-mundo-dos-escaninhos/EXPERIENCE.md"
  - "_bmad-output/ux-system-mundo-dos-escaninhos/mockups/sistema-escaninhos.html"
  - "_bmad-output/arch-spine-mundo-dos-escaninhos/arch-spine-mundo-dos-escaninhos.md"
  - "_bmad-output/prd-mundo-dos-escaninhos/prd-mundo-dos-escaninhos.md"
after: []
refined: true
hitl: true
risk: high
---

# Acesso Google protegido, catálogo das 7 unidades e shell PWA no Railway

## Description

A gerente entra com sua conta Google autorizada no PWA publicado em HTTPS no Railway (`Dockerfile` + PostgreSQL), alterna entre as 6 unidades ativas no seletor em 2 linhas com valor anual de referência (ocultando `Unidade Buritis` em implantação) e conta com modo offline somente leitura, expondo o botão `Sincronizar` e o schema físico/anual base (incluindo `students` e `allocations`) para a story `2`. O usuário provisiona as credenciais Google OAuth e as variáveis de ambiente no Railway.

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

## Invariants & Boundaries

- Binding invariants: `INV-1` (Acesso por conta Google autorizada), `INV-2` (Proteção de dados pessoais — LGPD), `INV-10` (Senha vinculada ao Escaninho físico)
- Must not change: Nenhuma leitura ou escrita na planilha Google Sheets ainda (pertence à story `2`); nenhuma soma ou cálculo financeiro sobre `reference_annual_price_cents`; nenhuma interface de cadastro/edição de unidades, setores ou blocos; nenhuma ação de gravação permitida em modo offline (`AD-7`).

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| E01-REQ-01 | Login OAuth com e-mail presente em `AUTHORIZED_MANAGER_EMAILS` | Sessão criptografada criada e abertura da tela inicial autenticada | Teste automatizado + validação no Railway |
| E01-REQ-02 | Login OAuth com e-mail Google fora da allowlist | Acesso bloqueado com texto "Esta conta Google não tem permissão" e botão `Trocar conta` | Teste automatizado + validação manual |
| E01-REQ-03 | Requisição sem sessão (ou sessão expirada) a página protegida, Route Handler ou Server Action | Páginas redirecionam `307` ao login com aviso "Entre novamente para continuar"; APIs/Server Actions retornam `401`/erro negando dados pessoais | Teste automatizado + `curl` sem cookie |
| E01-REQ-04 | Build `Dockerfile` + execução repetida (2×) de migrations e seed no PostgreSQL | Exatamente 7 `school_units` (6 `active`, 1 `pending_setup`), 14 `sectors`, 41 `locker_blocks` e 656 `lockers` sem duplicidade | Teste automatizado contra PostgreSQL + deploy Railway |
| E01-REQ-05 | Violação de `(school_unit_id, locker_number)`, faixas de setor sobrepostas, 2 alocações ativas no mesmo `locker_id`/`student_id`, bloco `2×4`, e limpeza de `students`/`allocations` (`cycle_year = 2027`) | PostgreSQL rejeita duplicidades e sobreposições; `locker_blocks` aceita `rows=2, cols=4`; zerar `students`/`allocations` preserva `padlock_pin` e estado de manutenção em `lockers` (`INV-10`) | Teste automatizado (Vitest + PostgreSQL) |
| E01-REQ-06 | Chamada à consulta canônica de `modules/schools` para a UI | Retorna apenas as 6 unidades `active` com preços de referência (`13000`–`22000` centavos) e omite `Unidade Buritis` | Teste automatizado (Vitest) |
| E01-REQ-07 | Abertura do app autenticado em viewport mobile (`< 768px`) e desktop (`>= 768px`) | Seletor em 2 linhas abre bottom-sheet com as 6 unidades agrupadas (`Unidade Única` em Santo Antônio), `Valor ref.` em `pt-BR`, botão `Sincronizar` e 3 abas (`Alunos`, `Mapa`, `Senhas`) com alvos `>= 48px` | Inspeção visual + teste de componente |
| E01-REQ-08 | Manifest PWA + Service Worker ativos e simulação offline (`navigator.onLine = false`) | Shell e última leitura permanecem visíveis em modo consulta (`AD-7`), faixa superior offline aparece e botões de gravação/`Sincronizar` ficam desabilitados | Teste de componente / navegador offline |
| E01-REQ-09 | Execução de ações autenticadas e erros controlados | Logs JSON exibem apenas IDs internos, ação, duração e contadores — zero nomes, telefones, e-mails de responsáveis ou `padlock_pin` | Teste automatizado no logger |

Verify: No Railway em HTTPS, o login com e-mail autorizado abre o shell PWA mostrando exatamente as 6 unidades ativas (656 escaninhos no banco, `Unidade Buritis` oculta), um e-mail fora da allowlist é bloqueado e ficar offline mantém a leitura visível desabilitando gravações.

## References

- parent — _bmad-output/initiative-mundo-dos-escaninhos/tickets/epic-e01-acesso-escolas-sync/epic-e01-acesso-escolas-sync.md, section Requirements
- design — _bmad-output/ux-system-mundo-dos-escaninhos/DESIGN.md, section Colors, Typography & Components
- design — _bmad-output/ux-system-mundo-dos-escaninhos/EXPERIENCE.md, section Information Architecture & State Patterns
- design — _bmad-output/ux-system-mundo-dos-escaninhos/mockups/sistema-escaninhos.html
- architecture — _bmad-output/arch-spine-mundo-dos-escaninhos/arch-spine-mundo-dos-escaninhos.md, section Invariants and decisions (AD-1, AD-2, AD-4, AD-5, AD-7)
- prd — _bmad-output/prd-mundo-dos-escaninhos/prd-mundo-dos-escaninhos.md, section Shared nouns and seams

## Notes

- Passos manuais (HITL) sob responsabilidade do usuário: criar o cliente OAuth no Google Cloud (com URIs de callback local e do Railway), provisionar o PostgreSQL no projeto Railway e configurar as variáveis de ambiente (`DATABASE_URL`, `AUTH_SECRET`, `AUTH_URL`, `AUTH_TRUST_HOST=true`, `AUTH_GOOGLE_ID`, `AUTH_GOOGLE_SECRET`, `AUTHORIZED_MANAGER_EMAILS`).
- Estado intermediário da UI nesta story (antes de `S2` e `E02`–`E04`): as 3 abas (`Alunos`, `Mapa`, `Senhas`) renderizam estados vazios autenticados limpos no padrão de `EXPERIENCE.md#state-patterns` e o botão `Sincronizar` expõe o gatilho pronto para conexão na story `2`.
- Verificação extra obrigatória (risco alto — LGPD/Auth): após subir no Railway em HTTPS, abrir janela anônima e executar requisição sem cookie contra rotas protegidas confirmando bloqueio `307`/`401`, testar login com uma segunda conta Google fora da allowlist confirmando recusa, e auditar uma amostra dos logs no Railway comprovando ausência de PII.
