---
title: "Arquitetura — Mundo dos Escaninhos"
template: arch-spine
label: "Architecture Spine"
version: 1.1.0
status: final
created: "2026-12-19"
updated: "2026-12-30"
sources:
  - "../prd-mundo-dos-escaninhos/prd-mundo-dos-escaninhos.md"
  - "../ux-system-mundo-dos-escaninhos/DESIGN.md"
  - "../ux-system-mundo-dos-escaninhos/EXPERIENCE.md"
---

# Arquitetura — Mundo dos Escaninhos

## Table of Contents

- [Context and inherited invariants](#context-and-inherited-invariants) — documentos de origem, catálogo de 7 unidades, metas numéricas e invariantes herdados
- [Coupling radar](#coupling-radar) — sinais transversais extraídos dos 4 épicos do PRD
- [Design paradigm and boundaries](#design-paradigm-and-boundaries) — monolito modular, propriedade de entidades, LGPD e telemetria
- [Invariants and decisions](#invariants-and-decisions) — decisões vinculantes `AD-1` a `AD-7`
- [Consistency conventions](#consistency-conventions) — padrões obrigatórios de código, dados, preços de referência, erros e logs
- [Stack](#stack) — versões verificadas na web e no ambiente local
- [Structural seed and operations](#structural-seed-and-operations) — ambientes, custo zero, backups, portas de verificação, pastas e ERD
- [Contract index](#contract-index) — índice de contratos a detalhar nos épicos filhos
- [Capability map](#capability-map) — mapeamento entre épicos, módulos e `AD-n`s
- [Explicitly deferred decisions](#explicitly-deferred-decisions) — escolhas reservadas para o nível de épico ou expansão técnica
- [Open questions](#open-questions) — pendências técnicas operacionais não bloqueantes

## Context and inherited invariants

- **Fontes autoritativas:** [prd-mundo-dos-escaninhos.md](../prd-mundo-dos-escaninhos/prd-mundo-dos-escaninhos.md) (`v1.5.0`), [DESIGN.md](../ux-system-mundo-dos-escaninhos/DESIGN.md) e [EXPERIENCE.md](../ux-system-mundo-dos-escaninhos/EXPERIENCE.md) (`v1.1.0`).
- **Contexto do repositório:** monorepo greenfield (sem código de aplicação; Node `24.22.2` disponível localmente). Operação de 1 usuária atendendo **7 unidades escolares** de 3 instituições no ciclo **2027** (**6 unidades ativas** com **656 escaninhos** instalados + **1 unidade `Em implantação`** oculta na interface: `Unidade Buritis`), com valores anuais de referência entre R$ 130,00 e R$ 220,00 e poucas centenas de alunos.
- **Limites numéricos herdados (`OKR-1` a `OKR-3`):**
  - `OKR-1` (Operação sem caderno): Passável `100%` de 1 unidade piloto · Bom `100%` das 6 unidades já instaladas no pico 2027 (Excelente: 7 unidades incluindo Buritis e expansões).
  - `OKR-2` (Tempo de alocação e envio no celular): Passável `<= 60s` · Bom `<= 30s` · Contra-métrica: `0` cartões enviados com armário ou senha errados.
  - `OKR-3` (Confiabilidade): Passável e Bom `0` conflitos de alocação e `0` linhas alteradas na aba original do Google Forms.
- **Invariantes herdados:** `INV-1` (allowlist Google), `INV-2` (HTTPS + sessão em rotas/APIs com dados pessoais), `INV-3` (Cartão de Senha local sem URL pública), `INV-4` (Google Sheets somente leitura), `INV-5` (pagamento obrigatório antes da alocação), `INV-6` (ocupação única do escaninho), `INV-7` (proteção contra dupla alocação por aluno), `INV-8` (troca atômica de escaninho), `INV-9` (senha obrigatória para gerar cartão), `INV-10` (camada física/senhas preservada ao zerar ciclo anual) e proteção UX **B1** (impedir desmarcar `Pago` com alocação ativa).
- **Substantivos compartilhados:** `Unidade Escolar`, `Setor`, `Escaninho`, `Aluno`, `Alocação` e `Cartão de Senha`.

## Coupling radar

Varredura das notas `Saved for this epic` (`E01` a `E04`) para capturar apenas acoplamentos entre épicos:

| Sinal transversal | Épicos afetados | Motivo do acoplamento |
|---|---|---|
| **Sessão Google Allowlist (LGPD)** | `E01`–`E04` | Toda página, Server Action e API lê dados de menores e precisa da mesma barreira fail-closed (`AD-2`). |
| **Catálogo de 7 unidades, status e preço de referência** | `E01`–`E04` | `E01` configura `school_units` (incluindo `Unidade Única`, `status` ocultando `Em implantação` e `reference_annual_price_cents`), consumido no seletor em 2 linhas (`E02`–`E04`), cards `Pendente` (`E02`) e Cartão de Senha (`E04`) (`AD-4`). |
| **Camada física configurável vs. ciclo anual** | `E01`, `E03`, `E04` | `E01` cria `school_units` → `sectors` (`Setor Único` padronizado) → `locker_blocks` (`4×4` e grades menores como `2×4`) → `lockers`; `E03` renderiza o mapa e aloca alunos de 2027; `E04` vincula senhas ao armário físico (`AD-4`). |
| **Integridade pagamento ↔ alocação e unicidade por unidade** | `E02`, `E03` | `E02` altera `Pago`/`Pendente` (regra B1) e `E03` grava alocações/trocas atômicas respeitando numeração única por unidade (`AD-5`). |
| **Mapeamento `Colégio + Unidade` e sync parcial tolerante** | `E01`, `E02` | Re-sincronizações combinam `Colégio + Unidade`, persistem cadastros de unidades `Em implantação` sem perdê-los, preservam marcações manuais e reportam divergências de grafia no banner âmbar sem abortar o lote (`AD-3`). |
| **Modo offline somente leitura** | `E01`–`E04` | Todas as mutações exigem rede; UI bloqueia escrita offline uniformemente (`AD-7`). |

## Design paradigm and boundaries

**Paradigma:** **Monolito Modular Fullstack** em Next.js App Router (um único deploy TypeScript cobrindo UI PWA, rotas autenticadas, lógica de domínio e acesso ao banco), evitando complexidade distribuída para 1 usuária e 656 escaninhos ativos (7 unidades).

### Propriedade de entidades e fronteiras

| Entidade | Módulo dono | Persistência | Notas de fronteira |
|---|---|---|---|
| **Unidade Escolar / Setor / Bloco** | `modules/schools` | PostgreSQL (permanente) | Seed técnico das 7 unidades (6 ativas = 656 armários + `Unidade Buritis` em `pending_setup`), setores ordenados (`Setor Único` padronizado), `locker_blocks` (`rows`, `cols`) e `reference_annual_price_cents` (somente exibição) |
| **Escaninho / Senha** | `modules/passwords` & `modules/schools` | PostgreSQL (permanente) | Numeração única por unidade (`1..N`); `padlock_pin` e estado `Em manutenção` sobrevivem entre anos |
| **Aluno (ciclo 2027)** | `modules/students` | PostgreSQL (ciclo anual) | Importado somente leitura de `integrations/google-sheets` via mapeamento `Colégio + Unidade`; estado `Pago`/`Pendente` pertence ao banco |
| **Alocação** | `modules/allocations` | PostgreSQL (ciclo anual) | Transações SQL atômicas garantem ocupação única e troca atômica dentro da mesma unidade |
| **Cartão de Senha** | `modules/password-card` | Nenhuma (efêmero no cliente) | Renderizado em Canvas 2D no navegador com Instituição/Unidade e Setor; zero armazenamento em servidor ou CDN |

```mermaid
flowchart TD
    UI["PWA Mobile/Desktop (app/ + Tailwind/shadcn)"] --> Actions["Server Actions & Route Handlers (Auth Guard)"]
    UI --> Card["modules/password-card (Canvas 2D local)"]
    Actions --> Auth["modules/auth (Auth.js Google Allowlist)"]
    Actions --> Sync["modules/sheets-sync"]
    Actions --> Students["modules/students"]
    Actions --> Alloc["modules/allocations"]
    Actions --> Pass["modules/passwords"]
    Actions --> Schools["modules/schools"]
    Sync --> GSheets["integrations/google-sheets (Service Account Viewer)"]
    Sync --> DB["src/db (Drizzle + PostgreSQL Railway)"]
    Students --> DB
    Alloc --> DB
    Pass --> DB
    Schools --> DB
```

**Segurança, LGPD e Telemetria de OKRs:**
- **Barreira LGPD:** nenhuma rota de dados pessoais renderiza sem sessão validada no servidor; logs estruturados jamais imprimem nomes, telefones, linhas brutas da planilha ou senhas de cadeado.
- **Ganchos de medição dos OKRs:** consulta operacional de cobertura (`alocados / pagos` por unidade ativa) verifica `OKR-1`; logs de duração das Server Actions (alvo `< 500ms` p95) sustentam o teste cronometrado no celular (`OKR-2 <= 30s`); índices únicos no PostgreSQL + permissão Viewer na planilha sustentam `OKR-3 = 0`.

## Invariants and decisions

### AD-1 — Monolito Fullstack Next.js (Dockerfile) + PostgreSQL no Railway
- **Binds:** `all`
- **Prevents:** Separação desnecessária entre frontend SPA e múltiplos backends, cold starts serverless e necessidade de novas contas de banco/hospedagem.
- **Rule:** O sistema executa como monolito Next.js (App Router, TypeScript, `output: 'standalone'`) empacotado em `Dockerfile` multi-stage (`node:24-alpine`) no Railway, conectado ao serviço PostgreSQL do mesmo projeto Railway via Drizzle ORM e `pg`.
- **Why:** Reaproveita a conta Railway já disponível com deploy automático via GitHub, HTTPS nativo, rede privada com o banco e latência baixa dentro de `OKR-2 <= 30s`.

### AD-2 — Autenticação Google Allowlist Fail-Closed (LGPD)
- **Binds:** `all`
- **Prevents:** Acesso de contas Google não autorizadas ou exposição de rotas de API com dados pessoais de menores (`INV-1`, `INV-2`).
- **Rule:** `modules/auth` autentica via Auth.js (Google OAuth) e bloqueia e-mails fora de `AUTHORIZED_MANAGER_EMAILS`. Toda página, Route Handler e Server Action valida a sessão no servidor antes de ler ou gravar dados.
- **Why:** Cumpre `INV-1`, `INV-2` e a LGPD (Art. 14) sem depender de proteção apenas no cliente.

### AD-3 — Sincronização Google Sheets via Service Account Somente Leitura e Tolerância Parcial por Linha
- **Binds:** `E01`, `E02`
- **Prevents:** Alteração acidental da aba do Google Forms (`INV-4`, `OKR-3`), quebra por expiração de token OAuth, perda de cadastros antecipados de unidades em implantação, duplicação de alunos e interrupção total por erro de grafia em uma linha.
- **Rule:** `integrations/google-sheets` lê a planilha no servidor via `@googleapis/sheets` usando Service Account **Leitor (Viewer)** e escopo `spreadsheets.readonly`. `modules/sheets-sync` resolve `Colégio + Unidade` por tabela normalizada de aliases (aceitando `Unidade` vazia para `Colégio Santo Antônio — Unidade Única`). O sync faz upsert idempotente linha a linha sem sobrescrever `Pago` ou `Alocação`, persiste cadastros válidos de unidades `pending_setup` (como `Unidade Buritis`) e contabiliza linhas não reconhecidas sem PII para o aviso âmbar da interface.
- **Why:** Garante `INV-4` estruturalmente no Google, evita perda de inscrições antecipadas e mantém a operação ativa mesmo com divergências isoladas no Forms.

### AD-4 — Camada Física Configurável Permanente Separada do Ciclo Anual
- **Binds:** `E01`, `E03`, `E04`
- **Prevents:** Perda das senhas dos cadeados físicos ou manutenção na virada anual (`INV-10`), matemática fixa de 16 posições quebrando expansões menores (`2×4 = 8`), exposição prematura de unidades em implantação e cálculos financeiros acidentais.
- **Rule:** O banco separa tabelas físicas permanentes (`school_units`, `sectors`, `locker_blocks`, `lockers`) das tabelas escopadas por `cycle_year` (`students`, `allocations`, inicialmente `2027`). `school_units` guarda `institution_name`, `unit_name` (`Unidade Única` padronizado), `status` (`active` | `pending_setup`) e `reference_annual_price_cents` (inteiro apenas para conferência visual). `sectors` padroniza `Setor Único` com ordem e faixa contínua; `locker_blocks` guarda `rows`, `cols` e `display_order` (suportando `4×4` e grades menores como `2×4 = 8`); `lockers` preserva `padlock_pin` e manutenção. `modules/schools` expõe a consulta canônica filtrando `status = 'active'` para toda a interface, mantendo ativações e expansões via configuração técnica em 2027.
- **Why:** Permite zerar dados pessoais anuais (LGPD) mantendo 100% da infraestrutura física e absorver Nova Lima Belvedere (+4 blocos de 8) e Buritis sem refatorar o mapa.

### AD-5 — Integridade Transacional de Pagamento, Unicidade por Unidade, Alocação e Troca Atômica
- **Binds:** `E02`, `E03`
- **Prevents:** Armário alocado para dois alunos (`INV-6`), colisão de numeração entre unidades que começam no armário `1`, aluno com dois armários silenciosamente (`INV-7`), alocação de pendente (`INV-5`), perda de estado em troca (`INV-8`), drift entre status do armário e alocação, e desmarcação de `Pago` com armário ocupado (UX B1).
- **Rule:** O PostgreSQL impõe unicidade física por `(school_unit_id, locker_number)` e faixas contínuas sem sobreposição por setor na mesma unidade. O estado `Ocupado` deriva exclusivamente de uma linha ativa em `allocations` (nunca de coluna duplicada em `lockers`), com índices únicos parciais em `locker_id` e `student_id` ativos. `modules/allocations` executa alocação e troca em transação SQL única verificando `Pago`, pertencimento à mesma `school_unit_id` e ausência de manutenção. `modules/students` bloqueia desmarcar `Pago` enquanto existir `Alocação` ativa.
- **Why:** Garante `OKR-3 = 0` conflitos no nível do banco nas 7 unidades, mesmo em toques duplos no celular.

### AD-6 — Geração Local do Cartão de Senha em Canvas 2D
- **Binds:** `E04`
- **Prevents:** Exposição de imagem com dados pessoais e senha em URL pública (`INV-3`), distorção de screenshot DOM no Safari/iOS e geração sem senha (`INV-9`).
- **Rule:** `modules/password-card` renderiza o PNG do Cartão de Senha no navegador via Canvas 2D (Empresa, Instituição + Unidade Escolar incluindo `Unidade Única`, Setor incluindo `Setor Único`, Aluno, Nº do Escaninho, Senha de 4 dígitos e instrução curta) sem criar URL pública. O sistema bloqueia a geração sem senha de 4 dígitos e oferece Web Share API com fallback obrigatório de download PNG.
- **Why:** Zero exposição em servidor/CDN (`INV-3`) e visualização instantânea para cumprir `OKR-2 <= 30s` com `0` erros de envio.

### AD-7 — PWA Offline Somente Leitura
- **Binds:** `all`
- **Prevents:** Conflitos de fila offline e divergência de estado entre dispositivos sem ganho operacional.
- **Rule:** O service worker mantém shell e última leitura em cache apenas para consulta; quando `navigator.onLine` é falso, a interface desabilita gravações (pagamento, alocação, troca, senha, sync) e exige rede para qualquer mutação no servidor.
- **Why:** Alinha exatamente à decisão da usuária e mantém o PostgreSQL como única fonte de verdade.

## Consistency conventions

| Assunto | Convenção vinculante |
|---|---|
| **Nomenclatura de código e banco** | Tabelas/colunas PostgreSQL em inglês `snake_case`; código TypeScript em `camelCase`/`PascalCase`; textos e mensagens da UI em português (`pt-BR`) seguindo [EXPERIENCE.md#voice-and-tone](../ux-system-mundo-dos-escaninhos/EXPERIENCE.md#voice-and-tone). |
| **Identificadores** | Chaves primárias internas em `UUID` (`defaultRandom()`); linhas importadas do Forms usam `source_row_key` determinística por unidade/ciclo. |
| **Valores anuais de referência** | Persistir como inteiro em centavos (`reference_annual_price_cents`, ex.: `16000` para R$ 160,00 — nunca `FLOAT`/`DOUBLE`) e formatar na UI via `Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })`; proibido somar receitas ou criar colunas financeiras. |
| **Datas e fusos** | Persistir em `TIMESTAMPTZ` (UTC) no PostgreSQL; formatar sempre em `America/Sao_Paulo` na UI. |
| **Filtros visuais do mapa (`Só livres`)** | O alternador `Só livres` e a contagem de livres nos chips de setor são derivados no cliente a partir do payload da unidade ativa, sem criar endpoints redundantes. |
| **Envelope de resposta de mutações** | Toda Server Action / API retorna `{ ok: true, data }` ou `{ ok: false, code, message }` (com `message` já legível em `pt-BR` para a gerente). |
| **Validação de fronteira** | Todo input externo (Google Sheets, formulários, Server Actions, env vars) passa por schema `zod` antes de tocar o domínio ou banco. |
| **Logs e LGPD** | Logs de servidor em JSON estruturado contendo apenas IDs internos, contadores (ex.: `unmatchedCount`), ação, duração e código de erro — **proibido** logar nome, telefone, conteúdo bruto de linha do Forms, e-mail de responsável ou `padlock_pin`. |
| **Configuração e segredos** | Somente via variáveis de ambiente validadas na inicialização (`DATABASE_URL`, `AUTH_SECRET`, `AUTH_URL`, `AUTH_TRUST_HOST=true`, `AUTH_GOOGLE_ID`, `AUTH_GOOGLE_SECRET`, `AUTHORIZED_MANAGER_EMAILS`, `GOOGLE_SHEETS_SPREADSHEET_ID`, `GOOGLE_SERVICE_ACCOUNT_JSON`). |

## Stack

| Tecnologia | Versão | Papel | Verificação |
|---|---|---|---|
| **Node.js** | `24.22.2` | Runtime de desenvolvimento e build | Verificado localmente (`node -v`) |
| **Next.js** | `16.5.3` | Framework fullstack (App Router, Server Actions, PWA) | Verificado na web (npm) |
| **React** | `19.3.1` | Camada de interface | Verificado na web (npm) |
| **Tailwind CSS** | `4.3.5` | Tokens e utilitários CSS ([DESIGN.md](../ux-system-mundo-dos-escaninhos/DESIGN.md)) | Verificado na web (npm) |
| **shadcn/ui** | Primitivas copiadas no repo | Base de componentes acessíveis (Button, Sheet, Dialog, Toast, Input) | Delta confirmado no UX |
| **Auth.js (`next-auth`)** | `^5.0.0` (`@beta`) | Login Google OAuth + sessão criptografada (`AD-2`) | Verificado na web (npm) |
| **Drizzle ORM** | `0.45.4` | Schema tipado, migrations e transações SQL (`AD-1`, `AD-5`) | Verificado na web (npm) |
| **PostgreSQL driver (`pg`)** | `8.23.1` | Conexão TCP nativa com PostgreSQL gerenciado no Railway (`AD-1`) | Verificado na web (npm) |
| **Docker (`node:24-alpine`)** | Multi-stage (`output: 'standalone'`) | Build determinístico e auto-deploy no Railway via GitHub (`AD-1`) | Alinhado ao Node `24.22.2` local |
| **Google Sheets (`@googleapis/sheets`)** | `^18.1.3` | Cliente somente leitura da planilha do Forms (`AD-3`) | Verificado na web (npm) |
| **Zod** | `4.6.7` | Validação de fronteiras, planilhas e variáveis de ambiente | Verificado na web (npm) |
| **Vitest** | `5.1.2` | Testes automatizados de domínio e regras transacionais | Verificado na web (npm) |

## Structural seed and operations

- **Ambientes e deploy:** `local` (GitHub Codespace + `.env.local` + Postgres local ou serviço de dev) e `production` (**Railway** com deploy automático ao fazer push na branch `main` do GitHub). O Railway detecta automaticamente o `Dockerfile` multi-stage na raiz (Next.js `output: 'standalone'`), fornece HTTPS gerenciado no domínio público e aplica migrations Drizzle + seed idempotente das 7 unidades (6 ativas = **656 escaninhos** + `Unidade Buritis` em `pending_setup`) no `preDeployCommand` antes de trocar o container.
- **Envelope de custo e limites:** Hospedagem e PostgreSQL absorvidos dentro da conta **Railway** já existente com processamento disponível (zero novos provedores pagos; nenhuma dependência externa tarifada por requisição; cota gratuita do Google Sheets API é 300 req/min frente a ~10 sincronizações manuais/dia).
- **Backups e retenção LGPD:** backups/snapshots do serviço PostgreSQL no Railway + exportação lógica (`pg_dump`) antes do pico de matrículas 2027; dados pessoais de alunos do ciclo encerrado devem ser eliminados na virada anual mantendo apenas a camada física (`AD-4`).
- **Portas de verificação pré-lançamento:**
  1. Suíte automatizada (Vitest) validando `INV-1`, `INV-4`..`INV-10`, bloqueio UX **B1**, unicidade `(school_unit_id, locker_number)`, filtro de unidades `active` (ocultando Buritis) e sync parcial tolerante (`AD-3`) contra regras reais do PostgreSQL.
  2. Teste cronometrado no celular real da gerente (5 alunos em unidades reais, incluindo setor extenso como `Saída da Rua Alagoas`) confirmando `OKR-2 <= 30s`, `0` erros de cartão e funcionamento do compartilhamento WhatsApp + fallback de download PNG.

### Estrutura mínima de diretórios

```text
Dockerfile                  # Build multi-stage node:24-alpine (Next.js standalone) p/ Railway
app/                        # Rotas Next.js (login, alunos, mapa, senhas, api/auth)
src/
  components/ui/            # Primitivas shadcn/ui com tokens de DESIGN.md
  db/                       # Conexão Drizzle, schema físico/anual, migrations e seed 7 unidades
  integrations/
    google-sheets/          # Cliente Service Account somente leitura (AD-3)
  modules/
    auth/                   # Auth.js v5 + allowlist fail-closed (AD-2)
    schools/                # Unidades escolares (status/preço ref.), setores e locker_blocks (E01)
    sheets-sync/            # Parser Zod, aliases Colégio+Unidade e upsert parcial tolerante (E01)
    students/               # Filtros, pagamento (B1), WhatsApp e lista escolar por unidade (E02)
    allocations/            # Alocação, troca atômica, liberação e manutenção (E03)
    passwords/              # Gestão rápida e individual de senhas 4 dígitos por unidade (E04)
    password-card/          # Renderizador Canvas 2D local + Web Share/Download (E04)
```

### Modelo conceitual de entidades (ERD)

```mermaid
erDiagram
    SCHOOL_UNITS ||--o{ SECTORS : "organiza"
    SECTORS ||--o{ LOCKER_BLOCKS : "divide em grades (4x4 / 2x4)"
    LOCKER_BLOCKS ||--o{ LOCKERS : "posiciona"
    SCHOOL_UNITS ||--o{ STUDENTS : "recebe por cycle_year"
    STUDENTS ||--o| ALLOCATIONS : "possui ativa"
    LOCKERS ||--o| ALLOCATIONS : "ocupado por ativa"
```

## Contract index

Contratos detalhados (schemas concretos, payloads de Server Actions e mapeamentos de colunas) serão criados dentro das pastas dos respectivos épicos apenas quando houver complexidade que justifique design técnico próprio:

| Contrato | Status | Épico dono | Caminho canônico esperado |
|---|---|---|---|
| **Auth, Catálogo 7 Unidades, Blocos & Sync Sheets 2027** | Pendente (inception E01) | `E01` | `tickets/epic-e01-acesso-escolas-sync/arch-epic-...` (quando necessário) |
| **Gestão de Alunos, Pagamento B1 & Relatório por Unidade** | Pendente (inception E02) | `E02` | `tickets/epic-e02-gestao-alunos-pagamentos/arch-epic-...` (quando necessário) |
| **Transações de Alocação, Troca & Mapa Configurável** | Pendente (inception E03) | `E03` | `tickets/epic-e03-mapa-visual-alocacao/arch-epic-...` (quando necessário) |
| **Senhas 4 Dígitos & Gerador Canvas Local** | Pendente (inception E04) | `E04` | `tickets/epic-e04-senhas-cartao-whatsapp/arch-epic-...` (quando necessário) |

## Capability map

| Épico | Capacidade PRD | Módulos principais | Decisões vinculantes |
|---|---|---|---|
| **E01** | `CAP-1` — Acesso protegido, catálogo de unidades e sincronização Sheets | `modules/auth`, `modules/schools`, `modules/sheets-sync`, `integrations/google-sheets`, `src/db` | `AD-1`, `AD-2`, `AD-3`, `AD-4`, `AD-7` |
| **E02** | `CAP-2` — Gestão de alunos, pagamentos e relatório | `modules/students`, `modules/schools` | `AD-1`, `AD-2`, `AD-3`, `AD-4`, `AD-5`, `AD-7` |
| **E03** | `CAP-3` — Mapa visual por unidade/setor e gestão de alocações | `modules/allocations`, `modules/schools` | `AD-1`, `AD-2`, `AD-4`, `AD-5`, `AD-7` |
| **E04** | `CAP-4` — Senhas de cadeados e cartão para WhatsApp | `modules/passwords`, `modules/password-card`, `modules/schools` | `AD-1`, `AD-2`, `AD-4`, `AD-6`, `AD-7` |

## Explicitly deferred decisions

| Decisão adiada | Épico dono | Gatilho de revisão |
|---|---|---|
| **Definição exata de colunas SQL, tabela de aliases e migrations Drizzle** | `E01`–`E04` | Na inception técnica ou implementação de cada épico |
| **Mapeamento exato dos cabeçalhos da planilha 2027 e chave de deduplicação** | `E01` | Quando a gerente fornecer a planilha real de 2027 (`OQ-2` do PRD) |
| **Migration técnica de ativação da `Unidade Buritis` e dos +4 blocos em Nova Lima Belvedere** | `E01` / `E03` | Quando ocorrer a instalação física (`OQ-1` do PRD); `AD-4` já suporta grades menores (`2×4 = 8`) e mudança de status `pending_setup -> active` |
| **Formatação de link `wa.me` (normalização de DDD/DDI) e layout CSV/texto copiado** | `E02` | Na inception/implementação de `E02` |
| **Dimensões em px, posicionamento e frase exata de suporte no Canvas 2D** | `E04` | Na inception/implementação de `E04` (alinhado a `UX-OQ-2`) |
| **Fluxo assistido de limpeza anual (2027 → 2028) e tela de cadastro de unidades/setores** | Pós-2027 | Antes das matrículas de 2028 ou quando expansões ficarem frequentes (`AD-4` já garante a separação física) |

## Open questions

| ID | Questão | Responsável | Épico que precisa |
|---|---|---|---|
| **ARCH-OQ-1 — Credenciais Google Cloud** | Criar o projeto/credenciais no Google Cloud (OAuth Client ID para login da gerente + Service Account compartilhada como Leitor na planilha 2027) e cadastrar as variáveis no Railway | Usuário | `E01` (antes do primeiro deploy com login/sync reais) |
| **ARCH-OQ-2 — Modelo real do celular da gerente** | Confirmar se a gerente usa Android (Chrome) ou iOS (Safari) para testar antecipadamente o `navigator.share({ files })` e a instalação PWA | Gerente / Usuário | `E04` (antes da liberação em produção) |
