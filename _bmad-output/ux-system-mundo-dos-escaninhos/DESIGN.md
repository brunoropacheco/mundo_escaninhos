---
name: "Mundo dos Escaninhos"
description: "Sistema web mobile-first (PWA) de alto contraste diário para gestão anual de escaninhos escolares em 7 unidades (6 ativas + 1 em implantação oculta), estendendo Tailwind CSS + shadcn/ui."
status: final
updated: "2026-12-30"
sources:
  - "../prd-mundo-dos-escaninhos/prd-mundo-dos-escaninhos.md"
  - "../../mapa escaninhos.jpeg"
colors:
  surface-base: '#F4F4F6'
  surface-raised: '#FFFFFF'
  ink-primary: '#111318'
  ink-secondary: '#4B505C'
  ink-on-brand: '#FFFFFF'
  border-strong: '#C9CDD6'
  brand-primary: '#3730A3'
  brand-hover: '#312E81'
  brand-soft: '#EEF2FF'
  brand-border: '#C7D2FE'
  locker-free-bg: '#DCFCE7'
  locker-free-ink: '#14532D'
  locker-free-border: '#86EFAC'
  locker-occupied-bg: '#DBEAFE'
  locker-occupied-ink: '#1E3A8A'
  locker-occupied-border: '#60A5FA'
  locker-maintenance-bg: '#FEF08A'
  locker-maintenance-ink: '#713F12'
  locker-maintenance-border: '#EAB308'
  danger-bg: '#FEE2E2'
  danger-ink: '#991B1B'
  danger-border: '#FCA5A5'
  warning-pin-ink: '#92400E'
typography:
  page-title:
    fontFamily: 'Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif'
    fontSize: '18px'
    fontWeight: '700'
    lineHeight: '1.3'
  section-heading:
    fontFamily: 'Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif'
    fontSize: '16px'
    fontWeight: '700'
    lineHeight: '1.35'
  body:
    fontFamily: 'Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif'
    fontSize: '15px'
    fontWeight: '400'
    lineHeight: '1.45'
  meta:
    fontFamily: 'Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif'
    fontSize: '13px'
    fontWeight: '500'
    lineHeight: '1.35'
  locker-number:
    fontFamily: 'Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif'
    fontSize: '15px'
    fontWeight: '800'
    lineHeight: '1'
  kpi-value:
    fontFamily: 'Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif'
    fontSize: '22px'
    fontWeight: '800'
    lineHeight: '1.1'
  pin-code:
    fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace'
    fontSize: '28px'
    fontWeight: '800'
    lineHeight: '1.1'
    letterSpacing: '0.12em'
rounded:
  sm: '8px'
  md: '12px'
  lg: '16px'
  full: '9999px'
spacing:
  '1': '4px'
  '2': '8px'
  '3': '12px'
  '4': '16px'
  '5': '20px'
  '6': '24px'
  touch-min: '48px'
  page-gutter: '14px'
components:
  button-primary:
    background: '{colors.brand-primary}'
    background-hover: '{colors.brand-hover}'
    color: '{colors.ink-on-brand}'
    radius: '{rounded.sm}'
    min-height: '{spacing.touch-min}'
  button-secondary:
    background: '{colors.surface-raised}'
    color: '{colors.ink-primary}'
    border: '{colors.border-strong}'
    radius: '{rounded.sm}'
    min-height: '{spacing.touch-min}'
  unit-selector:
    background: '{colors.surface-base}'
    color: '{colors.ink-primary}'
    subtitle-color: '{colors.ink-secondary}'
    border: '{colors.border-strong}'
    radius: '{rounded.sm}'
    min-height: '{spacing.touch-min}'
  price-ref-badge:
    background: '{colors.surface-base}'
    color: '{colors.ink-secondary}'
    border: '{colors.border-strong}'
    radius: '{rounded.full}'
  sector-chip:
    background: '{colors.surface-raised}'
    color: '{colors.ink-secondary}'
    border: '{colors.border-strong}'
    active-background: '{colors.brand-primary}'
    active-color: '{colors.ink-on-brand}'
    radius: '{rounded.full}'
    min-height: '{spacing.touch-min}'
  kpi-card:
    background: '{colors.surface-raised}'
    border: '{colors.border-strong}'
    priority-background: '{colors.brand-soft}'
    priority-border: '{colors.brand-primary}'
    priority-value: '{colors.brand-primary}'
    radius: '{rounded.md}'
  locker-cell-free:
    background: '{colors.locker-free-bg}'
    color: '{colors.locker-free-ink}'
    border: '{colors.locker-free-border}'
    radius: '{rounded.sm}'
    min-height: '{spacing.touch-min}'
  locker-cell-occupied:
    background: '{colors.locker-occupied-bg}'
    color: '{colors.locker-occupied-ink}'
    border: '{colors.locker-occupied-border}'
    radius: '{rounded.sm}'
    min-height: '{spacing.touch-min}'
  locker-cell-maintenance:
    background: '{colors.locker-maintenance-bg}'
    color: '{colors.locker-maintenance-ink}'
    border: '{colors.locker-maintenance-border}'
    radius: '{rounded.sm}'
    min-height: '{spacing.touch-min}'
  password-card:
    header-background: '{colors.brand-primary}'
    header-color: '{colors.ink-on-brand}'
    surface: '{colors.surface-raised}'
    border: '{colors.brand-primary}'
    pin-color: '{colors.brand-primary}'
    radius: '{rounded.lg}'
  student-card:
    surface: '{colors.surface-raised}'
    border: '{colors.border-strong}'
    hint-background: '{colors.surface-base}'
    radius: '{rounded.md}'
  pin-input:
    background: '{colors.surface-base}'
    color: '{colors.ink-primary}'
    border: '{colors.border-strong}'
    radius: '{rounded.sm}'
    min-height: '{spacing.touch-min}'
---

## Brand & Style

**Alto Contraste Diário** é uma interface utilitária clara, firme e à prova de pressa. Foi desenhada para uma gerente que opera no celular pelos corredores das **unidades escolares** sob luz forte — cada superfície usa bordas visíveis, texto escuro de leitura imediata e botões grandes que evitam toques acidentais.

O sistema estende **Tailwind CSS + shadcn/ui** como delta mínimo: herda estrutura de layout, inputs, modais/sheets e toasts da biblioteca, sobrescrevendo apenas a paleta semântica, o raio de borda e os alvos táteis ampliados definidos neste arquivo.

## Colors

Modo único **claro** (otimizado para uso diurno em corredores escolares; modo escuro fora de escopo). Todas as combinações de texto foram validadas acima de `6.4:1` de contraste.

- **Superfícies (`{colors.surface-base}`, `{colors.surface-raised}`, `{colors.border-strong}`):** fundo cinza claro neutro destaca cartões brancos com borda firme de `1px`, eliminando dependência de sombras suaves.
- **Tipografia (`{colors.ink-primary}` `16.9:1` sobre base, `{colors.ink-secondary}` `8.0:1` sobre cartão):** leitura imediata sem esforço visual.
- **Marca (`{colors.brand-primary}` `9.9:1` sobre branco, `{colors.brand-soft}`):** índigo profundo reservado exclusivamente para ação principal, aba ativa, indicador prioritário (`Pagos sem armário`), chip de setor ativo e cabeçalho do Cartão de Senha. Nunca usado para indicar status do escaninho nem valor financeiro.
- **Estados do Mapa de Escaninhos (Opção A confirmada):**
  - **Livre (`{colors.locker-free-bg}` / `{colors.locker-free-ink}` `8.3:1`):** verde suave para leitura imediata de vagas.
  - **Ocupado (`{colors.locker-occupied-bg}` / `{colors.locker-occupied-ink}` `8.4:1`):** azul claro/escuro, evitando conotação de erro.
  - **Em manutenção (`{colors.locker-maintenance-bg}` / `{colors.locker-maintenance-ink}` `7.4:1`):** amarelo vivo de atenção (usado também em avisos parciais e faixa offline).
- **Alertas e destrutivos (`{colors.danger-bg}` / `{colors.danger-ink}` `6.8:1` e `{colors.warning-pin-ink}` `6.4:1`):** vermelho exclusivo para ações destrutivas (`Liberar armário`) e falhas totais de sincronização; âmbar escuro para o indicador discreto `!` de armário sem senha.

## Typography

Família sem serifa do sistema com fallback em `Inter` (`{typography.body.fontFamily}`) para carregamento instantâneo em PWA; fonte monoespaçada (`{typography.pin-code.fontFamily}`) exclusiva para senhas de 4 dígitos, evitando ambiguidade entre números (`0`/`8`, `1`/`7`).

- Tamanho mínimo de leitura em texto de corpo: `15px` (`{typography.body.fontSize}`).
- Rótulos curtos de metadados (`{typography.meta}`, `13px`) usados para nome da instituição na linha 1 do seletor de unidade, selo de valor anual de referência e subtítulos de card.
- Números de escaninho (`{typography.locker-number}`) sempre em negrito `800`, centralizados na célula.
- Cartão de Senha destaca o número do armário e a senha em `{typography.pin-code}` (`28px`, espaçamento ampliado) para leitura imediata no WhatsApp.

## Layout & Spacing

Escala base de `4px` (`{spacing.1}` a `{spacing.6}`), com margem lateral móvel de `{spacing.page-gutter}` (`14px`) e altura mínima tátil de `{spacing.touch-min}` (`48px`) em botões, seletor de unidade, chips de setor, células de escaninho e entradas de formulário.

- **Celular (`< 768px`, primário):** coluna única; blocos de escaninhos empilhados um por linha com 4 células generosas por fileira; barra de setores com rolagem horizontal suave (evitando quebra ou corte de nomes longos); barra de abas fixa no rodapé.
- **Computador (`>= 768px`, apoio):** largura máxima contida (`1040px`), navegação horizontal no topo, lista de alunos em 2 colunas e blocos de escaninhos em **2 colunas lado a lado** (espelhando o layout físico do [mapa escaninhos.jpeg](../../mapa%20escaninhos.jpeg)).

## Elevation & Depth

Hierarquia construída por **contraste tonal + borda firme** (`{colors.border-strong}`), não por sombras decorativas. Sombras suaves aparecem apenas na sobreposição do bottom-sheet/modal (máximo 1 nível de profundidade) e no toast de confirmação.

## Shapes

- `{rounded.sm}` (`8px`) para células de escaninho, seletor de unidade, botões, inputs e avisos internos.
- `{rounded.md}` (`12px`) para cartões de aluno, blocos de escaninhos e indicadores do Mini-Dashboard.
- `{rounded.lg}` (`16px`) para o Cartão de Senha e cantos superiores do bottom-sheet.
- `{rounded.full}` (`9999px`) restrito a chips de setor, chips de filtro (`Só livres`, status), selo de valor anual de referência e badges de status (`Pago`, `Pendente`, `Armário N`).

## Components

- **Botão primário (`components.button-primary`) e secundário (`components.button-secondary`):** altura mínima `{spacing.touch-min}`, rótulo em português direto (verbo + objeto), largura total em modais móveis.
- **Cabeçalho global e Seletor de Unidade Escolar (`components.unit-selector`):** faixa `{colors.surface-raised}` com borda inferior `{colors.border-strong}`; botão-seletor em **2 linhas** (`min-height: {spacing.touch-min}`, fundo `{colors.surface-base}`) exibindo o nome da instituição em `{typography.meta}` (`{colors.ink-secondary}`) na linha 1 e o nome da unidade em `{typography.section-heading}` (`{colors.ink-primary}`, incluindo `Unidade Única`) na linha 2, evitando truncamento de nomes longos; botão `Sincronizar` à direita em `{colors.brand-soft}` com texto `{colors.brand-primary}`. O toque no seletor abre bottom-sheet com as unidades ativas agrupadas por instituição e seus valores anuais de referência.
- **Selo de Valor Anual de Referência (`components.price-ref-badge`):** pílula neutra em `{colors.surface-base}` com borda `{colors.border-strong}` e texto `{colors.ink-secondary}` (`{typography.meta}`), exibida em faixa discreta logo abaixo do cabeçalho (ex.: `Valor ref.: R$ 150,00/ano`) e repetida apenas dentro de cards de alunos com pagamento `Pendente`. Nunca usa destaque primário ou somatório financeiro.
- **Cartão KPI (`components.kpi-card`):** 3 blocos iguais no topo; `Pagos sem armário` recebe borda `2px` em `{colors.brand-primary}` e fundo `{colors.brand-soft}` para guiar o olhar à fila prioritária.
- **Card de Aluno (`components.student-card`):** cartão `{colors.surface-raised}` com borda `{colors.border-strong}`, nome em `{typography.section-heading}`, badge de status arredondado (`Pago`, `Pendente`, `Armário N`), chips informativos de `Setor Desejado` (quando houver) e `Altura` em `{colors.surface-base}`, selo discreto `Valor ref.` somente quando `Pendente` e botões grandes de ação na base.
- **Barra de Setores e Filtro `Só livres` (`components.sector-chip`):** fileira com rolagem horizontal contendo chips de altura mínima `{spacing.touch-min}` com o nome completo do setor + contagem de vagas livres (ex.: `2º andar - lado esquerdo (14)`). Em unidades com um único setor, exibe rótulo fixo `Setor Único (N livres)` sem aparência de filtro quebrado. Ao lado, chip alternável `Só livres` em `{rounded.full}` para destacar ou filtrar rapidamente vagas em setores extensos (como 9 blocos).
- **Linha de Senha Rápida (`components.pin-input`):** linha em `{colors.surface-raised}` com número do armário/setor à esquerda e campo numérico monoespaçado de 4 dígitos à direita (`min-height: {spacing.touch-min}`).
- **Célula de Escaninho (`components.locker-cell-*`):** quadrado/retângulo mínimo `48px`, número em `{typography.locker-number}`, cor exclusiva pelo estado (`Livre`, `Ocupado`, `Em manutenção`) e marcador `!` no canto superior direito em `{colors.warning-pin-ink}` quando sem senha cadastrada.
- **Bloco de Escaninhos configurável:** cartão branco com cabeçalho (`Bloco N` · `X a Y`), grade sequencial de 4 colunas por padrão (**4×4 = 16 posições**, suportando grades menores configuráveis como **2×4 = 8 posições** para expansões futuras), numerada da esquerda para a direita e de cima para baixo, com rodapé discreto `↑ Fileira superior (mais altos)` / `↓ Inferior (mais baixos)`.
- **Cartão de Senha (`components.password-card`):** moldura `2px` em `{colors.brand-primary}`, cabeçalho índigo com `Mundo dos Escaninhos` e **Instituição + Unidade Escolar** (incluindo `Unidade Única`), corpo branco com `Nome do Aluno`, **`Setor`** (incluindo `Setor Único`), dois quadros grandes lado a lado (`Escaninho` e `Senha` em `{typography.pin-code}`) e faixa de instrução curta de uso/suporte.

## Do's and Don'ts

| Fazer | Evitar |
|---|---|
| Usar `{colors.brand-primary}` só para ações principais, aba ativa, setor selecionado e Cartão de Senha | Usar índigo ou vermelho para representar armários ocupados ou destacar valores financeiros |
| Usar botão-seletor em 2 linhas + bottom-sheet para as 6 unidades ativas | Usar `<select>` de 1 linha que corte nomes como `Unidade Nova Lima Belvedere` |
| Exibir `Valor ref.` em tom neutro só para conferência visual (topo + card `Pendente`) | Exibir totais arrecadados, saldo a receber ou gráficos financeiros |
| Manter bordas visíveis (`{colors.border-strong}`) e alvos táteis `>= 48px` | Cartões sem borda sobre fundo claro ou botões compactos `< 44px` |
| Exibir `Setor` (incluindo `Setor Único`) e `Altura` como pistas informativas discretas | Bloquear visualmente setores ou fileiras com cadeados/erros falsos |
| Destacar número do armário e senha em `{typography.pin-code}` no Cartão | Colocar textos longos, logos pesados ou QR codes no Cartão de Senha |
| Empilhar no máximo um bottom-sheet/modal por vez | Abrir um segundo modal sobreposto ao primeiro no celular |
