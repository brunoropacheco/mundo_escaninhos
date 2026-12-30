---
title: "Sistema de Gestão — Mundo dos Escaninhos"
template: prd
label: "Initiative PRD"
version: 1.5.0
status: final
created: "2026-12-19"
updated: "2026-12-30"
sources:
  - "../../mapa escaninhos.jpeg"
---

# Sistema de Gestão — Mundo dos Escaninhos

## Table of Contents

- [Problem and users](#problem-and-users) — contexto da operação nas 7 unidades, persona da gerente, LGPD e não-usuários
- [OKRs](#okrs) — metas operacionais para o ciclo 2027, faixas de avaliação e contra-métrica
- [Scope and non-goals](#scope-and-non-goals) — o que entra em 2027, o que fica para depois e o que nunca entra
- [Invariants](#invariants) — regras invioláveis de LGPD, integridade do Google Sheets, pagamento, alocação e senhas
- [Shared nouns and seams](#shared-nouns-and-seams) — modelo de domínio, catálogo das 7 unidades, ciclo de estados e integrações externas
- [Journeys](#journeys) — fluxos ponta a ponta da gerente do cadastro ao envio do cartão de senha
- [Capabilities Matrix](#capabilities-matrix) — mapeamento entre capacidades duráveis, épicos e OKRs
- [Epic map](#epic-map) — fatias verticais entregáveis (`E01` a `E04`) e detalhes reservados para cada épico
- [Deferred decisions and risks](#deferred-decisions-and-risks) — pendências com responsáveis e riscos transversais

## Problem and users

**Leitores e insumos:** Contrato de produto para design (Sally), arquitetura (Winston), fatiamento (Sofia) e implementação (`bmad-build`), construído a partir do Project Brief, do levantamento real de unidades/setores/valores de 2027 e do mapa físico de referência ([mapa escaninhos.jpeg](../../mapa%20escaninhos.jpeg)).

- **Produto:** Sistema web responsivo (**mobile-first / PWA**) para gerenciar o aluguel anual de escaninhos escolares da **Mundo dos Escaninhos** (ciclo inicial: ano letivo de **2027**), atendendo **3 instituições distribuídas em 7 unidades escolares** (6 unidades instaladas com **656 escaninhos** no total e 1 unidade em implantação), cada uma com seus próprios setores, quantidades de blocos e valor anual de referência (de R$ 130,00 a R$ 220,00).
- **Problema:** O controle operacional hoje é manual em caderno enquanto os cadastros chegam via Google Forms/Google Sheets (onde os pais escolhem o colégio e, quando aplicável, a unidade). A gerente confere pagamentos com valores diferentes por unidade, escolhe armários considerando setor desejado e altura do aluno, registra senhas físicas de cadeados, gerencia trocas e manutenção, envia orientações no WhatsApp e monta listas para as secretarias sem proteção sistêmica contra duplicidade ou erro manual.
- **Usuária principal:** Gerente/proprietária da empresa (uso individual, autenticada com conta Google autorizada), com baixo nível técnico e operação predominante pelo celular (com suporte a computador). Precisa de botões grandes, português simples e proteção contra erros acidentais.
- **Dados pessoais e LGPD:** O cadastro contém dados pessoais de crianças e adolescentes (nome, unidade escolar, série, turno, altura, WhatsApp do aluno) e de seus responsáveis (nome, celular, forma de pagamento), exigindo proteção reforçada conforme a LGPD (Lei nº 13.709/2018, Art. 14).
- **Não-usuários:** Alunos, responsáveis e secretarias das escolas não acessam o sistema. Pais e alunos continuam usando Google Forms e WhatsApp; secretarias recebem listas exportadas pela gerente.

## OKRs

**Objetivo:** Substituir integralmente o caderno na operação anual de 2027 nas 7 unidades escolares, concluindo alocação e envio no celular em até 30 segundos, com zero conflitos e zero exposição indevida de dados.

| ID | Medida | Hoje | Passável (piso para subir) | Bom (alvo 2027) | Excelente (horizonte) | Como medir e quando | Épicos |
|---|---|---|---|---|---|---|---|
| **OKR-1 — Operação sem caderno** | % das alocações ativas das unidades escolares gerenciadas exclusivamente no sistema | 0% (caderno) | 100% de 1 unidade piloto no início de 2027 | 100% das 6 unidades já instaladas durante o pico de matrículas 2027 | 100% das 7 unidades (incluindo Buritis e expansões) no ciclo completo 2027 sem retorno ao caderno | Contagem de alocações no sistema vs. cadastros pagos na planilha após 30 dias | E01, E02, E03 |
| **OKR-2 — Tempo de alocação e envio** | Tempo no celular entre abrir um aluno pago e compartilhar o Cartão de Senha no WhatsApp | Manual (vários minutos + print) | <= 60 segundos | <= 30 segundos | <= 15 segundos | Teste cronometrado com a gerente em 5 alunos reais antes do lançamento | E02, E03, E04 |
| **OKR-3 — Confiabilidade de alocação** | Conflitos de armário duplicado ou linhas alteradas na aba do Google Forms | Ocorrências manuais no caderno | 0 conflitos e 0 linhas alteradas no Forms | 0 conflitos e 0 linhas alteradas durante o pico de 2027 | 0 ocorrências no ciclo inteiro | Verificação de integridade no banco e histórico de revisões do Google Sheets | E01, E03 |

- **Contra-métrica (mantém `OKR-2` honesto):** Taxa de erros de envio (Cartão de Senha compartilhado com número de armário ou senha errados) = **0**, evitando que a velocidade no celular comprometa a conferência visual.

## Scope and non-goals

- **Dentro agora (ciclo 2027):**
  - Acesso exclusivo da gerente protegido por **login com conta Google autorizada** (allowlist explícita de e-mail para conformidade LGPD).
  - Catálogo das **7 unidades escolares** (3 instituições) configurado tecnicamente com seus setores reais (padronizando `Unidade Única` e `Setor Único` quando não houver subdivisões), faixas contínuas de numeração, estado (`Ativa` ou `Em implantação` — esta última oculta na interface até ativação técnica) e **valor anual de referência por unidade**, suportando grades 4×4 por padrão e blocos menores (como 8 posições) em expansões futuras.
  - Leitura/sincronização somente-leitura dos cadastros de alunos a partir da planilha Google Sheets vinculada ao Google Forms (combinando **Colégio + Unidade** quando houver, além de setor desejado e altura informativa), gravando dados operacionais separadamente sem alterar as linhas originais.
  - Mini-dashboard no topo por unidade (Escaninhos Livres, Pagos sem Armário, Aguardando Pagamento) e exibição do **valor anual de referência da unidade** apenas como apoio visual na conferência de pagamento.
  - Gestão de alunos (filtros por unidade, pagamento e alocação; busca por nome; marcação de pagamento; atalho WhatsApp; relatório exportável/copiável por unidade).
  - Mapa visual interativo de escaninhos por unidade e setor (conforme a disposição real de cada unidade, baseada em módulos 4×4 como em [mapa escaninhos.jpeg](../../mapa%20escaninhos.jpeg)), com estados `Livre`, `Ocupado` e `Em manutenção`, permitindo alocar fora do setor desejado quando lotado e realizar troca atômica de armário.
  - Cadastro e gestão das senhas de 4 dígitos dos cadeados por unidade (lista rápida + edição individual no mapa), vinculadas ao armário físico.
  - Gerador local de Cartão de Senha (imagem sem URL pública) com compartilhamento direto via Web Share API (WhatsApp) e download alternativo.
- **Depois (com gatilho de entrada):**
  - Cadastro/edição dinâmica de unidades, setores e blocos pela interface *(entra quando expansões ficarem frequentes; em 2027, a entrada da Unidade Buritis e os novos blocos de Nova Lima Belvedere entram via configuração técnica)*.
  - Migrar o formulário de cadastro de alunos para dentro do próprio site *(entra se os pais deixarem de depender da familiaridade do Google Forms ou se o Forms limitar a operação)*.
  - Virada assistida de ano letivo (2027 → 2028) *(entra antes das matrículas de 2028: limpa alunos, pagamentos e alocações para minimização LGPD, preservando unidades, setores, armários, valores de referência e senhas físicas dos cadeados)*.
- **Nunca (fora de propósito):**
  - Portal ou login para pais, alunos ou secretarias de escolas.
  - Cobrança/Pix integrado, cálculos financeiros, descontos/parcelas ou controle de fluxo de caixa *(o sistema exibe apenas o valor anual de referência da unidade para conferência visual)*.
  - Disparo automático de mensagens em massa pelo WhatsApp.
  - Restrição automática de alocação por altura ou bloqueio rígido por setor desejado (ambos são apenas informativos para apoiar a decisão da gerente).

## Invariants

- **INV-1 — Acesso por conta Google autorizada:** O sistema deve autenticar apenas contas Google presentes na lista autorizada da gerente.
- **INV-2 — Proteção de dados pessoais (LGPD):** O sistema deve exigir HTTPS e sessão autenticada em toda rota ou API com dados pessoais de Alunos ou responsáveis.
- **INV-3 — Cartão de Senha sem URL pública:** O sistema deve gerar o Cartão de Senha localmente no dispositivo da gerente, sem criar URL pública permanente.
- **INV-4 — Planilha do Google Forms somente leitura:** O sistema deve ler a aba original do Google Forms sem sobrescrever, reordenar ou apagar nenhuma linha.
- **INV-5 — Pagamento obrigatório antes da alocação:** SE um Aluno estiver com pagamento `Pendente`, ENTÃO o sistema deve impedir a Alocação de qualquer Escaninho para esse Aluno.
- **INV-6 — Ocupação única do Escaninho:** SE um Escaninho estiver `Ocupado` ou `Em manutenção`, ENTÃO o sistema deve impedir nova Alocação até que volte a `Livre`.
- **INV-7 — Proteção contra duplicidade por Aluno:** SE a gerente tentar alocar um Escaninho para Aluno já alocado, ENTÃO o sistema deve alertar e oferecer troca ou confirmação.
- **INV-8 — Troca atômica de Escaninho:** QUANDO a gerente trocar um Aluno para um Escaninho `Livre`, o sistema deve liberar o anterior e ocupar o novo atomicamente.
- **INV-9 — Senha obrigatória no Cartão de Senha:** SE um Escaninho não tiver senha de 4 dígitos cadastrada, ENTÃO o sistema deve bloquear o Cartão de Senha e solicitar o cadastro.
- **INV-10 — Senha vinculada ao Escaninho físico:** O sistema deve preservar senhas de cadeados e estado de manutenção no Escaninho físico ao zerar Alunos e Alocações anuais.

## Shared nouns and seams

### Substantivos compartilhados

| Substantivo | O que é | Estados principais | Sistema dono do registro |
|---|---|---|---|
| **Unidade Escolar** | Unidade operacional atendida (7 unidades de 3 instituições em 2027), com nome da instituição, nome da unidade (`Unidade Única` quando não houver subdivisão) e **valor anual de referência** (somente exibição) | `Ativa` (visível na interface), `Em implantação` (oculta na interface) | Banco operacional (configuração técnica) |
| **Setor** | Subdivisão física dos blocos em uma Unidade Escolar (vários setores nomeados ou `Setor Único` padronizado), com faixa contínua e sem sobreposição dentro da unidade | `Ativo` | Banco operacional (configuração técnica) |
| **Escaninho** | Armário físico com numeração única dentro da Unidade Escolar, organizado em blocos 4×4 (ou blocos menores configuráveis, ex.: 8 posições), com senha física de 4 dígitos | `Livre`, `Ocupado`, `Em manutenção` | Banco operacional (camada física preservada entre anos) |
| **Aluno** | Cadastro anual (ciclo 2027) importado do Google Forms (Colégio, Unidade quando houver, Setor Desejado quando houver, dados do aluno, altura informativa, responsável, contatos e forma de pagamento) | Pagamento: `Pendente`, `Pago`; Alocação: `Sem armário`, `Alocado` | Origem: Google Sheets (somente leitura) · Estado operacional: Banco operacional |
| **Alocação** | Vínculo ativo entre um Aluno pago e um Escaninho no ciclo anual (2027), podendo ocorrer fora do Setor Desejado | `Ativa`, `Trocada`, `Liberada` | Banco operacional |
| **Cartão de Senha** | Imagem gerada sob demanda com Empresa, Unidade Escolar (incluindo `Unidade Única`), Setor (incluindo `Setor Único`), Aluno, Nº do Escaninho, Senha de 4 dígitos e instrução curta | Efêmero (gerado na hora para compartilhar/baixar) | Gerado no cliente (sem URL pública) |

### Catálogo de Unidades Escolares, Setores e Valores de Referência (2027)

| Instituição | Unidade Escolar | Valor Anual (ref.) | Setores e Faixas de Numeração | Escaninhos Atuais | Status |
|---|---|---|---|---|---|
| **Colégio Santo Antônio** | Unidade Única | R$ 160,00 | `Acima da Prefeitura` (1–64); `Saída da Rua Alagoas` (65–208) | 208 (13 blocos 4×4) | `Ativa` |
| **Colégio Batista Mineiro** | Unidade Floresta | R$ 150,00 | `2º piso` (1–48); `1º piso` (49–96); `Prédio 2` (97–112); `Prédio 3` (113–128) | 128 (8 blocos 4×4) | `Ativa` |
| **Colégio Batista Mineiro** | Unidade Castelo | R$ 150,00 | `1º piso` (1–48); `2º piso` (49–96) | 96 (6 blocos 4×4) | `Ativa` |
| **Colégio Batista Mineiro** | Unidade Buritis | R$ 180,00 | A definir na instalação física (`OQ-1`) | 0 | `Em implantação` *(oculta na UI)* |
| **Colégio Batista Mineiro** | Unidade Nova Lima Belvedere | R$ 220,00 | `3º andar` (1–32); `2º andar - lado esquerdo` (33–64); `2º andar - lado direito` (65–96) *(+ expansão prevista em `OQ-1`)* | 96 (6 blocos 4×4) | `Ativa` |
| **SESI** | Unidade São Paulo / ESNASP | R$ 130,00 | `Setor Único` (1–64) | 64 (4 blocos 4×4) | `Ativa` |
| **SESI** | Unidade São João Batista | R$ 130,00 | `1º piso` (1–32); `2º piso` (33–64) | 64 (4 blocos 4×4) | `Ativa` |

```mermaid
erDiagram
    UNIDADE_ESCOLAR ||--o{ SETOR : "possui"
    SETOR ||--o{ ESCANINHO : "agrupa blocos"
    UNIDADE_ESCOLAR ||--o{ ALUNO : "recebe cadastros 2027"
    ALUNO ||--o| ALOCACAO : "possui ativa"
    ESCANINHO ||--o| ALOCACAO : "ocupado por"
```

```mermaid
stateDiagram-v2
    [*] --> Livre
    Livre --> Ocupado : Alocar aluno pago
    Livre --> EmManutencao : Marcar manutenção
    EmManutencao --> Livre : Concluir manutenção
    Ocupado --> Livre : Liberar armário ou trocar aluno para outro
```

### Fronteiras externas (Seams)

| Sistema externo | O que cruza a fronteira | Quem controla o outro lado |
|---|---|---|
| **Google Auth (OAuth)** | Identidade/e-mail Google da gerente para autenticação contra allowlist (`INV-1`) | Google |
| **Google Sheets (Google Forms)** | Leitura somente-leitura das linhas de cadastro 2027 (**Colégio**, **Unidade** quando houver, **Setor Desejado** quando houver, Aluno, Altura, Série, Turno, Responsável, Telefones, Forma de Pagamento, Carimbo de data/hora) (`INV-4`) | Gerente / Google Workspace |
| **WhatsApp (`wa.me` e Web Share API)** | Abertura de conversa com responsável/aluno e envio de imagem do Cartão de Senha pelo menu nativo do celular (com fallback de download) | Dispositivo da gerente / WhatsApp |
| **Secretaria da Escola** | Relatório exportado ou copiado pela gerente (Nome, Série, Turno, Nº do Escaninho) filtrado por Unidade Escolar | Escola (fora do sistema) |

```mermaid
flowchart LR
    Pais["Pais / Responsáveis"] -->|Preenchem Colégio + Unidade| Forms["Google Forms"]
    Forms -->|Grava linhas originais| Sheets["Google Sheets (somente leitura)"]
    Sheets -->|Sincroniza e mapeia para 7 unidades| App["Sistema Mundo dos Escaninhos (PWA)"]
    GoogleAuth["Google Auth (allowlist)"] -->|Autentica gerente| App
    App <-->|Persiste estado operacional e senhas| DB["Banco Operacional"]
    App -->|Compartilha imagem / abre chat| WhatsApp["WhatsApp (Web Share / wa.me)"]
    App -->|Copia ou exporta lista| Escola["Secretaria da Escola"]
```

## Journeys

- **UJ-1 — Sincronizar cadastros e confirmar pagamento:** A gerente entra com sua conta Google (**E01**), sincroniza os novos cadastros do Google Sheets mapeados para as 7 unidades (**E01**), seleciona uma unidade escolar, visualiza o valor anual de referência daquela unidade enquanto filtra alunos aguardando pagamento (**E02**), contata o responsável pelo WhatsApp se necessário e marca o pagamento como confirmado (**E02**), habilitando o aluno na fila "Pagos sem Armário".
- **UJ-2 — Alocar escaninho e enviar Cartão de Senha:** A partir da fila "Pagos sem Armário" (**E02**) ou do mapa da unidade (**E03**), a gerente consulta o setor desejado (quando houver) e a altura do aluno, seleciona um escaninho livre no bloco mais adequado daquela unidade (mesmo em outro setor, se lotado) (**E03**), confirma a alocação e gera automaticamente o Cartão de Senha com a senha cadastrada do cadeado para compartilhar no WhatsApp (**E04**).
- **UJ-3 — Trocar armário, liberar ou colocar em manutenção:** Ao receber um pedido de troca ou identificar defeito, a gerente toca no escaninho no mapa da unidade (**E03**), executa a troca atômica para outro armário livre (ou libera o armário / marca manutenção) (**E03**) e, no caso de troca, gera e envia o novo Cartão de Senha atualizado no WhatsApp (**E04**).
- **UJ-4 — Cadastrar senhas iniciais e enviar lista para a escola:** No início do ciclo ou na troca de cadeado, a gerente cadastra/atualiza as senhas de 4 dígitos dos armários por unidade (**E04**); sempre que uma secretaria solicita, seleciona a unidade na gestão de alunos e exporta ou copia a lista consolidada (Nome, Série, Turno e Nº do Escaninho) (**E02**).

```mermaid
flowchart LR
    A["Sincronizar Sheets -> 7 Unidades (E01)"] --> B["Conferir valor ref. e marcar Pago (E02)"]
    B --> C["Escolher escaninho livre no mapa da unidade (E03)"]
    C --> D["Gerar e enviar Cartão de Senha no WhatsApp (E04)"]
    C -.->|Troca de armário| E["Trocar para outro escaninho livre (E03)"]
    E --> D
```

## Capabilities Matrix

| ID | Capacidade | Épicos responsáveis | OKRs impactados |
|---|---|---|---|
| **CAP-1 — Acesso protegido, catálogo de unidades e sincronização Sheets** | Login exclusivo da gerente via Google Auth (LGPD), catálogo técnico das 7 unidades/setores/blocos/valores de referência e leitura não destrutiva da planilha do Google Forms (mapeando Colégio + Unidade) | E01 | OKR-1, OKR-3 |
| **CAP-2 — Gestão de alunos, pagamentos e relatório** | Mini-dashboard e valor de referência por unidade, filtros/busca de alunos, confirmação de pagamento, atalho WhatsApp e exportação/cópia da lista escolar | E02 | OKR-1, OKR-2 |
| **CAP-3 — Mapa visual por unidade/setor e gestão de alocações** | Mapa interativo de escaninhos adaptado ao layout real de cada unidade (blocos 4×4 e grades configuráveis), alocação (somente pagos, com setor desejado e altura informativos), troca atômica, liberação e manutenção | E03 | OKR-1, OKR-2, OKR-3 |
| **CAP-4 — Senhas de cadeados e cartão para WhatsApp** | Cadastro em lote e individual das senhas de 4 dígitos vinculadas ao armário físico por unidade + geração local e compartilhamento/download do Cartão de Senha | E04 | OKR-2 |

## Epic map

### E01: Acesso, Unidades e Sincronização com Google Sheets
- **Capacidades:** `CAP-1` | **OKRs:** `OKR-1`, `OKR-3` | **Depende de:** nenhum (primeiro épico).
- **Entrega:** Autenticação da gerente via conta Google autorizada (LGPD), catálogo técnico das 7 unidades escolares (com setores reais, faixas contínuas de numeração, estado `Ativa`/`Em implantação`, valor anual de referência e suporte a grades 4×4 ou blocos menores) e sincronização somente-leitura dos cadastros de 2027 do Google Forms/Sheets (mapeando Colégio + Unidade).
- **Resultado verificável:** A gerente entra com sua conta Google no celular, contas não autorizadas são bloqueadas e os alunos reais da planilha 2027 aparecem sincronizados na unidade escolar correta sem alterar nenhuma linha original do Sheets.
- **Saved for this epic:**
  - Login com conta Google apenas para a gerente (allowlist explícita de e-mail para LGPD).
  - Catálogo inicial configurado tecnicamente com as 7 unidades (Colégio Santo Antônio — `Unidade Única`; Batista Floresta, Castelo, Buritis `Em implantação` oculta na interface e Nova Lima Belvedere; SESI São Paulo/ESNASP com `Setor Único` e São João Batista), seus setores reais, faixas de numeração contínuas (656 escaninhos atuais) e valor anual de referência (R$ 130 a R$ 220).
  - Suporte técnico para adicionar/expandir setores e blocos (incluindo grades menores como blocos de 8 posições na expansão de Nova Lima Belvedere e a futura instalação de Buritis) sem interface de edição em 2027.
  - Ler cadastros da planilha vinculada ao Google Forms (botão "Atualizar/Sincronizar" ou atualização automática), combinando **Colégio + Unidade (quando houver)** para identificar a Unidade Escolar.
  - Campos do Forms: Colégio, Unidade (opcional), Setor Desejado (opcional), Nome do Aluno, Altura do Aluno (informativa), Série, Turno, Nome do Responsável, Celular do Responsável, WhatsApp do Aluno, Forma de Pagamento, Data/Hora do cadastro.
  - Salvar dados operacionais em banco próprio, nunca corrompendo ou sobrescrevendo as linhas originais do Google Forms.

### E02: Gestão de Alunos, Pagamentos e Relatório Escolar
- **Capacidades:** `CAP-2` | **OKRs:** `OKR-1`, `OKR-2` | **Depende de:** `E01`.
- **Entrega:** Seletor direto das unidades escolares ativas (ocultando unidades `Em implantação` até ativação técnica), mini-dashboard no topo com valor anual de referência (somente visualização), listagem/filtros de alunos, controle de pagamento, atalho para WhatsApp e relatório exportável/copiável para as secretarias das escolas.
- **Resultado verificável:** A gerente seleciona qualquer unidade ativa no celular, confere o valor anual de referência, encontra o aluno, marca como `Pago` com feedback claro, visualiza a fila "Pagos sem Armário" e copia/exporta a lista da unidade (Nome, Série, Turno e Nº do Escaninho).
- **Saved for this epic:**
  - Seletor direto das unidades escolares ativas (padronizando `Unidade Única` em Colégio Santo Antônio e mantendo unidades `Em implantação`, como Buritis, ocultas na interface até ativação técnica).
  - Exibir o **valor anual de referência da unidade** (ex.: R$ 150,00) no topo da unidade e/ou card do aluno apenas para conferência visual — sem somatórios financeiros, descontos ou fluxo de caixa.
  - Mini-dashboard por unidade no topo com 3 indicadores grandes e clicáveis: Escaninhos Livres, Pagos sem Armário (fila prioritária), Aguardando Pagamento.
  - Filtros essenciais: Unidade Escolar (unidades ativas), Status de Pagamento (Pendente/Pago), Status de Alocação (Sem armário/Alocado) e busca por nome.
  - Exibir setor desejado (quando houver) e altura do aluno como apoio visual no card/detalhe.
  - Ações rápidas no card: marcar/desmarcar como Pago (com confirmação visual clara; impedir desmarcar `Pago` enquanto houver armário alocado), botão Associar Escaninho (leva ao mapa ou seletor rápido; disponível apenas para alunos pagos), botão Abrir conversa no WhatsApp do responsável/aluno.
  - Relatório para escolas: botão simples para exportar ou copiar lista filtrada por unidade (Nome, Série, Turno e Nº do Escaninho).

### E03: Mapa Visual de Escaninhos e Alocação
- **Capacidades:** `CAP-3` | **OKRs:** `OKR-1`, `OKR-2`, `OKR-3` | **Depende de:** `E01`, `E02`.
- **Entrega:** Mapa visual interativo adaptado ao layout real de cada uma das 7 unidades e seus setores, com alocação (exclusiva para alunos pagos), troca atômica de armário, liberação e manutenção protegidas contra alocação dupla.
- **Resultado verificável:** A gerente navega pelos setores reais de qualquer unidade ativa no celular (de 64 a 208 escaninhos) e aloca, troca ou libera qualquer armário sem nunca duplicar ocupação nem alocar aluno pendente, podendo alocar fora do setor desejado quando o setor estiver lotado.
- **Saved for this epic:**
  - Seletor no topo para alternar diretamente entre as unidades escolares ativas (ocultando unidades `Em implantação` como Buritis até ativação técnica), exibindo sempre os setores padronizados da unidade (incluindo `Setor Único` em SESI São Paulo/ESNASP).
  - Renderização dinâmica dos blocos conforme configuração de cada unidade (blocos 4×4 por padrão, conforme [mapa escaninhos.jpeg](../../mapa%20escaninhos.jpeg), com suporte a grades menores como blocos de 8 posições para futuras expansões) e numeração sequencial única na unidade.
  - Setor desejado e altura do aluno são exibidos para apoiar a gerente na escolha, sem bloquear alocação em outro setor/fileira quando necessário.
  - Código de cores: Verde = Livre; Azul = Ocupado; Amarelo = Em manutenção.
  - Toque em Livre: modal para escolher aluno pago cadastrado daquela unidade e associar, editar senha do cadeado ou marcar "Em manutenção".
  - Toque em Ocupado: exibe dados do aluno, status de pagamento, senha do cadeado e botões para Gerar Cartão de Senha, Editar Senha, Trocar de Armário ou Liberar Armário.
  - Feedback visual claro ("Pagamento salvo!", "Armário 42 reservado para João", "Senha atualizada!").

### E04: Senhas dos Cadeados e Cartão de Senha para WhatsApp
- **Capacidades:** `CAP-4` | **OKRs:** `OKR-2` | **Depende de:** `E01`, `E02`, `E03`.
- **Entrega:** Cadastro em lista rápida e individual das senhas de 4 dígitos vinculadas ao armário físico por unidade (preservadas entre ciclos anuais) e geração local do Cartão de Senha (imagem) pronto para compartilhar no WhatsApp ou baixar.
- **Resultado verificável:** A gerente cadastra senhas em sequência para qualquer unidade ativa e, ao alocar ou trocar um armário com senha cadastrada, gera e compartilha no WhatsApp o cartão-imagem sem precisar tirar print e sem expor link público (sendo orientada a cadastrar a senha caso o armário ainda esteja sem senha).
- **Saved for this epic:**
  - Tela simples por unidade escolar para cadastrar/editar a senha física de 4 dígitos de cada número de armário (lista rápida respeitando os setores e faixas da unidade + edição individual no mapa).
  - Senha vinculada ao armário físico (sobrevive de um ano para o outro), puxada automaticamente ao gerar o cartão.
  - Se o armário estiver sem senha cadastrada, bloquear geração do cartão e pedir para cadastrar a senha antes.
  - Modal Gerador de Cartão de Senha (ao associar aluno ou a qualquer momento em armário ocupado): imagem gerada localmente contendo Mundo dos Escaninhos, Unidade Escolar (incluindo `Unidade Única`), Setor (incluindo `Setor Único`), Nome do aluno, Nº do escaninho, Senha de 4 dígitos e instrução curta de uso/suporte.
  - Compartilhamento facilitado: botão Compartilhar direto no WhatsApp (Web Share API no celular) + botão alternativo Baixar imagem.

**Primeiro épico escolhido:** **E01 (Acesso, Unidades e Sincronização com Google Sheets)**, pois destrava o acesso autenticado da gerente, estabelece o catálogo real das 7 unidades/setores/valores e traz os dados da planilha de 2027 dos quais todos os demais épicos dependem.

## Deferred decisions and risks

### Decisões em aberto

| ID | Decisão / Questão | Responsável / Épico | Quando é necessária |
|---|---|---|---|
| **OQ-1 — Instalação de Buritis e expansão de Nova Lima Belvedere** | Definir os setores e blocos da **Unidade Buritis** (`Em implantação`) e confirmar o formato/localização dos **+4 armários previstos em Nova Lima Belvedere** (estimados em 4 blocos de 8 = 32 escaninhos) | Gerente / E01 e E03 | Quando ocorrer a instalação física (entra via configuração técnica; não bloqueia o lançamento das 6 unidades ativas) |
| **OQ-2 — Planilha oficial de 2027 e cabeçalhos do Forms** | Fornecer o link/estrutura exata das colunas do Google Sheets de 2027 (incluindo os nomes exatos usados em **Colégio**, **Unidade** e **Setor Desejado**) e o e-mail Google autorizado da gerente | Gerente / E01 | Na inception de E01 (antes da integração real com a API do Sheets) |
| **OQ-3 — Prazo de entrada em produção (2027)** | Data-alvo de início das matrículas/alocações de 2027 nas unidades | Usuário / Gerente | Antes do fatiamento/sequenciamento final com a Sofia |

### Riscos transversais

| Risco | Impacto | Mitigação |
|---|---|---|
| **Alteração manual nos cabeçalhos ou colunas do Google Forms/Sheets** | Quebra da sincronização ou leitura de campos trocados | Tratar aba do Forms como somente leitura (`INV-4`), validar cabeçalhos esperados na sincronização e exibir aviso claro à gerente sem corromper registros já importados |
| **Divergência de grafia entre Colégio + Unidade no Google Forms e o catálogo das 7 unidades** | Cadastros não associados automaticamente à unidade correta durante a sincronização | Usar lista suspensa fechada no Google Forms + tabela de mapeamento normalizada na sincronização (`E01`), sinalizando linhas não reconhecidas sem interromper o restante da importação |
| **Exposição acidental de dados pessoais de menores (LGPD)** | Vazamento de nomes, unidades, telefones e senhas | Allowlist de e-mail Google (`INV-1`), HTTPS + sessão obrigatória (`INV-2`), geração local de cartão sem URL pública (`INV-3`) e limpeza no ciclo anual (`INV-10`) |
| **Limitação da Web Share API para imagens em alguns navegadores móveis** | Gerente não conseguir enviar direto pelo botão "Compartilhar no WhatsApp" | Oferecer sempre o botão alternativo "Baixar imagem" no mesmo modal e validar no celular real da gerente antes do lançamento |
| **Cadastros duplicados enviados duas vezes pelos pais no Google Forms** | Confusão na fila de alunos e risco de duas alocações | Identificar linhas por chave estável da planilha na sincronização e sinalizar possíveis duplicidades por nome/unidade na gestão de alunos (`E02`), mantendo proteção contra duas alocações ativas (`INV-7`) |
