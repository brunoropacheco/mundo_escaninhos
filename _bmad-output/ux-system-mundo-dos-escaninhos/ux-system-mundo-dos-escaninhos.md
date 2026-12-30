---
title: "Sistema de UX — Mundo dos Escaninhos"
template: ux-system
label: "System UX Design"
version: 1.1.0
status: final
created: "2026-12-19"
updated: "2026-12-30"
sources:
  - "../prd-mundo-dos-escaninhos/prd-mundo-dos-escaninhos.md"
  - "../../mapa escaninhos.jpeg"
---

# Sistema de UX — Mundo dos Escaninhos

## Table of Contents

- [Design brief and foundation](#design-brief-and-foundation) — contratos pares, 7 unidades escolares, escopo mobile-first e herança de UI
- [Visual identity and tokens](#visual-identity-and-tokens) — direção Alto Contraste Diário, selo neutro de valor de referência e paleta de estados do mapa
- [Information architecture](#information-architecture) — superfícies, seletor em 2 linhas com bottom-sheet, cromia global e limites de navegação
- [Component and state patterns](#component-and-state-patterns) — padrões de componentes, blocos configuráveis, filtro Só livres e estados de erro/sincronização
- [Interaction and accessibility](#interaction-and-accessibility) — primitivas de toque, voz do sistema e conforto visual
- [Key system flows](#key-system-flows) — fluxos ponta a ponta da gerente (`UJ-1` a `UJ-4`)
- [Artifacts and handoffs](#artifacts-and-handoffs) — protótipo promovido com as 6 unidades reais e regra de precedência dos contratos
- [Open questions](#open-questions) — pendências não bloqueantes de UX para expansões futuras e rodapé do Cartão de Senha

## Design brief and foundation

Este índice amarra os dois contratos autoritativos do sistema de UX do **Mundo dos Escaninhos** (ciclo **2027**, **7 unidades escolares** distribuídas em **3 instituições** — **6 unidades ativas** com **656 escaninhos** + `Unidade Buritis` `Em implantação` oculta na interface até ativação técnica):

- **Tokens e linguagem visual:** [DESIGN.md](DESIGN.md)
- **Experiência, navegação, estados e fluxos:** [EXPERIENCE.md](EXPERIENCE.md)
- **Fontes:** [prd-mundo-dos-escaninhos.md](../prd-mundo-dos-escaninhos/prd-mundo-dos-escaninhos.md) e [mapa escaninhos.jpeg](../../mapa%20escaninhos.jpeg)

**Postura de sistema:** aplicação web responsiva **mobile-first / PWA** (celular primário, computador como apoio), estabelecendo identidade visual própria como **delta leve sobre Tailwind CSS + shadcn/ui**.

## Visual identity and tokens

Direção aprovada: **Alto Contraste Diário** (modo claro único, otimizado para corredores escolares sob luz forte), com todos os contrastes validados `>= 6.4:1` em [DESIGN.md](DESIGN.md):

- **Marca:** Índigo Profundo (`#3730A3`) exclusivo para ações primárias, aba ativa, setor selecionado, indicador `Pagos sem armário` e cabeçalho do Cartão de Senha.
- **Mapa de Escaninhos (Opção A):** Verde suave (`#DCFCE7`/`#14532D`) = `Livre`, Azul (`#DBEAFE`/`#1E3A8A`) = `Ocupado`, Amarelo (`#FEF08A`/`#713F12`) = `Em manutenção`.
- **Valor anual de referência (somente visual):** selo neutro em `{colors.surface-base}` com texto `{colors.ink-secondary}`, sem destaque financeiro nem totalizadores.
- **Tipografia e toque:** `Inter` / sistema (`15px` corpo mínimo), monoespaçada (`28px`) para senhas de 4 dígitos, bordas firmes (`#C9CDD6`) e alvos táteis `>= 48px`.

## Information architecture

Estrutura completa definida em [EXPERIENCE.md#information-architecture](EXPERIENCE.md#information-architecture):

- **Topo fixo global:** botão-seletor em **2 linhas** (Instituição + Unidade Escolar, padronizando `Unidade Única`) abrindo bottom-sheet com as **6 unidades ativas** agrupadas + botão `Sincronizar`; logo abaixo, faixa com **valor anual de referência** e **Mini-Dashboard** clicável (`Escaninhos livres`, `Pagos sem armário`, `Aguardando pagto`).
- **3 abas principais:** `Alunos`, `Mapa` e `Senhas` (barra inferior no celular; faixa horizontal no computador com 2 colunas de blocos).
- **Overlays:** limite estrito de **1** bottom-sheet/modal por vez (`Sheet Seletor de Unidade`, `Sheet de Escaninho`, `Modal Cartão de Senha`, `Sheet Lista Escolar`).

## Component and state patterns

Regras visuais em [DESIGN.md#components](DESIGN.md#components) e comportamentais em [EXPERIENCE.md#component-patterns](EXPERIENCE.md#component-patterns) e [EXPERIENCE.md#state-patterns](EXPERIENCE.md#state-patterns):

- **Valor anual de referência (decisão 2A):** exibido no topo da unidade ativa e repetido discretamente no card de aluno **apenas enquanto `Pendente`**, sumindo após confirmação de `Pago`.
- **Proteção contra erro em pagamento (decisão B1):** impede desmarcar `Pago` enquanto houver `Alocação` ativa, oferecendo atalho direto para liberar o armário antes.
- **Setores longos, volumes variáveis e `Só livres` (decisão 3A):** chips de setor com rolagem horizontal mostrando nome real completo + contagem de vagas livres (rótulo fixo `Setor Único` quando houver apenas um setor), chip `Só livres` para setores extensos (até 9 blocos em `Saída da Rua Alagoas`) e blocos configuráveis (4×4 padrão + suporte a grades menores como 2×4 = 8 posições), preservando pistas de altura e marcador `!`.
- **Cartão de Senha completo:** inclui `Mundo dos Escaninhos`, `Instituição + Unidade Escolar` (incluindo `Unidade Única`), **`Setor`** (incluindo `Setor Único`), `Nome do Aluno`, `Nº do Escaninho`, `Senha` (4 dígitos) e instrução curta; bloqueia geração quando falta senha (`INV-9`).
- **Estados cobertos:** carregamento (skeleton), unidade sem alunos, busca/filtro vazio, `Só livres` sem vagas no setor, unidade `Em implantação` oculta, offline, erro total de sincronização, **divergência parcial de `Colégio + Unidade` na sincronização**, conta Google não autorizada, sessão expirada e conflito de alocação.

## Interaction and accessibility

Definido em [EXPERIENCE.md#interaction-primitives](EXPERIENCE.md#interaction-primitives), [EXPERIENCE.md#voice-and-tone](EXPERIENCE.md#voice-and-tone) e [EXPERIENCE.md#legibility-and-comfort](EXPERIENCE.md#legibility-and-comfort):

- Toque único explícito (sem gestos ocultos), confirmação explícita em ações destrutivas, toasts claros em português simples e teclado numérico automático em senhas.
- Postura de **leitura e navegação confortáveis** (`>= 48px` de alvo tátil, alto contraste diurno, sem cerimônia formal WCAG).

## Key system flows

Todos os 4 fluxos do PRD estão fechados em [EXPERIENCE.md#key-flows](EXPERIENCE.md#key-flows) com protagonista (Gerente), clímax e caminhos de falha:

- `UJ-1` — Sincronizar cadastros e confirmar pagamento
- `UJ-2` — Alocar escaninho e enviar Cartão de Senha
- `UJ-3` — Trocar armário, liberar ou colocar em manutenção
- `UJ-4` — Cadastrar senhas iniciais e enviar lista para a escola

## Artifacts and handoffs

- **Protótipo interativo promovido:** [mockups/sistema-escaninhos.html](mockups/sistema-escaninhos.html) — atualizado com as **6 unidades ativas reais** (656 escaninhos), seletor em 2 linhas com bottom-sheet agrupado, selo de valor anual de referência (topo + card `Pendente`), setores reais com contagem de livres (`Setor Único` padronizado), filtro `Só livres`, bloqueio B1 ao desmarcar `Pago`, `Cartão de Senha` completo, alternância `Celular / Computador` e estados (`Populado`, `Vazio`, `Carregando`, `Erro`, `Divergência parcial`, `Offline`).
- **Rascunhos descartáveis mantidos em `.working/`:** [color-themes-1.html](.working/color-themes-1.html) (comparativo das 4 direções visuais) e [key-screens-flow.html](.working/key-screens-flow.html) (versão inicial multi-tema).
- **Precedência:** em qualquer divergência entre protótipos HTML e os contratos escritos, **[DESIGN.md](DESIGN.md) e [EXPERIENCE.md](EXPERIENCE.md) prevalecem**.

## Open questions

| ID | Questão | Responsável | Gatilho de revisão |
|---|---|---|---|
| **UX-OQ-1 — Expansão física de Buritis e Nova Lima Belvedere** | Validar visualmente o encaixe de rótulos e grades menores (ex.: 4 blocos de 8 posições em Nova Lima Belvedere) e os setores futuros da `Unidade Buritis` quando saírem de implantação (alinhado a `OQ-1` do PRD) | Gerente / E01 e E03 | Quando ocorrer a instalação física (entra via configuração técnica; não bloqueia o lançamento das 6 unidades ativas) |
| **UX-OQ-2 — Texto exato de suporte no Cartão de Senha** | Confirmar a frase curta final de uso/suporte (e eventual número de WhatsApp de suporte) exibida no rodapé do Cartão de Senha | Gerente / E04 | Na inception de E04 antes de congelar o template da imagem |
