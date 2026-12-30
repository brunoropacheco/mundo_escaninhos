---
type: initiative
title: "Sistema de Gestão — Mundo dos Escaninhos"
okrs: [OKR-1, OKR-2, OKR-3]
sources:
  - "_bmad-output/prd-mundo-dos-escaninhos/prd-mundo-dos-escaninhos.md"
companions:
  - "_bmad-output/prd-mundo-dos-escaninhos/prd-mundo-dos-escaninhos.md"
  - "_bmad-output/ux-system-mundo-dos-escaninhos/ux-system-mundo-dos-escaninhos.md"
  - "_bmad-output/ux-system-mundo-dos-escaninhos/DESIGN.md"
  - "_bmad-output/ux-system-mundo-dos-escaninhos/EXPERIENCE.md"
  - "_bmad-output/ux-system-mundo-dos-escaninhos/mockups/sistema-escaninhos.html"
  - "_bmad-output/arch-spine-mundo-dos-escaninhos/arch-spine-mundo-dos-escaninhos.md"
risk: medium
---

# Sistema de Gestão — Mundo dos Escaninhos

## Description

Sistema web responsivo (mobile-first / PWA) de uso exclusivo da gerente da **Mundo dos Escaninhos** para gerir o aluguel anual de escaninhos escolares em **7 unidades escolares distribuídas em 3 instituições** no ciclo **2027** (**6 unidades ativas = 656 escaninhos** instalados + `Unidade Buritis` em `Em implantação` oculta na interface), com setores reais (padronizando `Unidade Única` e `Setor Único`), blocos configuráveis (`4×4` padrão e grades menores como `2×4 = 8`) e valores anuais de referência somente visuais (R$ 130,00 a R$ 220,00), substituindo o controle manual em caderno e integrando em modo somente leitura a planilha do Google Forms/Sheets, com design visual Alto Contraste Diário e monolito Next.js + PostgreSQL hospedado no Railway.

## Outcome

A gerente substitui integralmente o caderno na operação anual de 2027 nas 7 unidades escolares (começando pelas 6 unidades já instaladas e absorvendo Buritis e expansões via configuração técnica), concluindo a alocação de alunos pagos e o envio do Cartão de Senha no celular em até 30 segundos, com zero conflitos e zero exposição indevida de dados.

## OKRs

| ID | Measure | Baseline | Passable | Good | Excellent | How Measured | Owning Children |
| --- | --- | --- | --- | --- | --- | --- | --- |
| OKR-1 | % das alocações ativas das unidades escolares gerenciadas exclusivamente no sistema | 0% (caderno) | 100% de 1 unidade piloto no início de 2027 | 100% das 6 unidades já instaladas durante o pico de matrículas 2027 | 100% das 7 unidades (incluindo Buritis e expansões) no ciclo completo 2027 sem retorno ao caderno | Contagem de alocações no sistema vs. cadastros pagos na planilha após 30 dias | E01, E02, E03 |
| OKR-2 | Tempo no celular entre abrir um aluno pago e compartilhar o Cartão de Senha no WhatsApp (contra-métrica: 0 erros de envio) | Manual (vários minutos + print) | <= 60 segundos | <= 30 segundos | <= 15 segundos | Teste cronometrado com a gerente em 5 alunos reais antes do lançamento | E02, E03, E04 |
| OKR-3 | Conflitos de armário duplicado ou linhas alteradas na aba do Google Forms | Ocorrências manuais no caderno | 0 conflitos e 0 linhas alteradas no Forms | 0 conflitos e 0 linhas alteradas durante o pico de 2027 | 0 ocorrências no ciclo inteiro | Verificação de integridade no banco e histórico de revisões do Google Sheets | E01, E03 |

## Capabilities

| ID | Capability / Workstream | Owning Children | OKRs Moved |
| --- | --- | --- | --- |
| CAP-1 | Acesso protegido via conta Google autorizada (LGPD), shell PWA offline somente leitura com seletor em 2 linhas das unidades ativas, catálogo técnico das 7 unidades/setores/blocos configuráveis (6 ativas = 656 escaninhos + `Unidade Buritis` `Em implantação` oculta na UI) com valores anuais de referência e sincronização somente leitura do Google Sheets 2027 (mapeando `Colégio + Unidade`, persistindo `pending_setup` e alertando divergências parciais) | E01 | OKR-1, OKR-3 |
| CAP-2 | Operação de alunos sobre o seletor das unidades ativas: mini-dashboard e valor anual de referência (somente visual: topo + card `Pendente`), filtros e busca de alunos, confirmação de pagamento (com proteção B1), atalho WhatsApp e relatório exportável/copiável por unidade | E02 | OKR-1, OKR-2 |
| CAP-3 | Mapa visual interativo configurável por unidade e setor (`locker_blocks` 4×4 e grades menores como 2×4, `Setor Único` padronizado, chips de setor com contagem de livres e filtro `Só livres`), alocação exclusiva para pagos, troca atômica de armário, liberação e manutenção | E03 | OKR-1, OKR-2, OKR-3 |
| CAP-4 | Cadastro em lista rápida e individual das senhas de 4 dígitos nos armários físicos por unidade e geração local do Cartão de Senha (com Instituição + Unidade Escolar incluindo `Unidade Única` e `Setor` incluindo `Setor Único`) para WhatsApp/download | E04 | OKR-2 |

## Invariants

- **INV-1 — Acesso por conta Google autorizada:** O sistema deve autenticar apenas contas Google presentes na lista autorizada da gerente.
- **INV-2 — Proteção de dados pessoais (LGPD):** O sistema deve exigir HTTPS e sessão autenticada em toda rota ou API com dados pessoais de Alunos ou responsáveis.
- **INV-3 — Cartão de Senha sem URL pública:** O sistema deve gerar o Cartão de Senha localmente no dispositivo da gerente, sem criar URL pública permanente.
- **INV-4 — Planilha do Google Forms somente leitura:** O sistema deve ler a aba original do Google Forms sem sobrescrever, reordenar ou apagar nenhuma linha.
- **INV-5 — Pagamento obrigatório antes da alocação:** SE um Aluno estiver com pagamento Pendente, ENTÃO o sistema deve impedir a Alocação de qualquer Escaninho para esse Aluno.
- **INV-6 — Ocupação única do Escaninho:** SE um Escaninho estiver Ocupado ou Em manutenção, ENTÃO o sistema deve impedir nova Alocação até que volte a Livre.
- **INV-7 — Proteção contra duplicidade por Aluno:** SE a gerente tentar alocar um Escaninho para Aluno já alocado, ENTÃO o sistema deve alertar e oferecer troca ou confirmação.
- **INV-8 — Troca atômica de Escaninho:** QUANDO a gerente trocar um Aluno para um Escaninho Livre, o sistema deve liberar o anterior e ocupar o novo atomicamente.
- **INV-9 — Senha obrigatória no Cartão de Senha:** SE um Escaninho não tiver senha de 4 dígitos cadastrada, ENTÃO o sistema deve bloquear o Cartão de Senha e solicitar o cadastro.
- **INV-10 — Senha vinculada ao Escaninho físico:** O sistema deve preservar senhas de cadeados e estado de manutenção no Escaninho físico ao zerar Alunos e Alocações anuais.

## Done when

- As 6 unidades escolares ativas (656 escaninhos físicos, com `Unidade Buritis` em `pending_setup` oculta na UI) operam no Railway em HTTPS com login Google restrito (`INV-1`, `INV-2`) e sincronização real da planilha 2027 (mapeando `Colégio + Unidade` sem perder cadastros antecipados e sem alterar nenhuma linha do Forms) (`INV-4`, `OKR-3`).
- A suíte automatizada (Vitest) valida `INV-1`, `INV-4` a `INV-10`, bloqueio B1, unicidade `(school_unit_id, locker_number)`, filtro canônico `status = 'active'` e sync parcial tolerante contra o PostgreSQL real, comprovando zero conflitos em alocações concorrentes e trocas atômicas (`OKR-3`).
- Em teste cronometrado no celular real da gerente com 5 alunos em unidades reais (incluindo setor extenso como `Saída da Rua Alagoas`), o fluxo completo de abrir aluno pago, alocar e compartilhar/baixar o Cartão de Senha fecha em `<= 30 segundos` com `0` erros de armário ou senha (`OKR-2`, `INV-3`, `INV-9`).
- A gerente gera e copia/exporta a lista escolar por unidade (`Nome`, `Série`, `Turno`, `Nº do Escaninho`) e gerencia 100% da unidade piloto no sistema sem retorno ao caderno (piso `OKR-1`), pronta para escalar às 6 unidades instaladas no pico 2027 e absorver Buritis/expansões via configuração técnica.

## Boundaries

- Non-goal: Portal ou login para pais, alunos ou secretarias de escolas.
- Non-goal: Cobrança/Pix integrado, cálculos financeiros, descontos/parcelas ou controle de fluxo de caixa (o sistema exibe apenas o valor anual de referência por unidade para conferência visual).
- Non-goal: Disparo automático de mensagens em massa pelo WhatsApp.
- Non-goal: Restrição automática de alocação por altura ou bloqueio rígido por setor desejado (ambos são apenas informativos).
- Non-goal: Escrita ou mutações offline no PWA (modo offline é estritamente somente leitura conforme `AD-7`).
- Non-goal (ciclo 2027): Migração do Google Forms para dentro do site, virada assistida de ano 2027→2028 e cadastro/edição dinâmica de unidades, setores e blocos pela UI (expansões de `Unidade Buritis` e Nova Lima Belvedere entram via configuração técnica em 2027).
- Touch point: Google Auth (OAuth) — autenticação da gerente contra allowlist (`INV-1`, `AD-2`); owner: epic-e01-acesso-escolas-sync
- Touch point: Google Sheets (aba original do Google Forms) — leitura somente leitura via Service Account Viewer mapeando `Colégio + Unidade` (`INV-4`, `AD-3`); owner: epic-e01-acesso-escolas-sync
- Touch point: Railway (app Next.js via Dockerfile + PostgreSQL gerenciado) — hospedagem, HTTPS e banco operacional (`AD-1`); owner: epic-e01-acesso-escolas-sync
- Touch point: WhatsApp (`wa.me` e Web Share API) — atalho de conversa com responsável/aluno e envio do Cartão de Senha local (`AD-6`); owner: epic-e02-gestao-alunos-pagamentos, epic-e04-senhas-cartao-whatsapp
- Touch point: Secretaria da Escola — entrega externa da lista exportada ou copiada filtrada por Unidade Escolar; owner: epic-e02-gestao-alunos-pagamentos

## References

- prd — _bmad-output/prd-mundo-dos-escaninhos/prd-mundo-dos-escaninhos.md, section Capabilities Matrix & Epic map
- companion — _bmad-output/ux-system-mundo-dos-escaninhos/DESIGN.md, section Colors, Typography & Components
- companion — _bmad-output/ux-system-mundo-dos-escaninhos/EXPERIENCE.md, section Key Flows & State Patterns
- companion — _bmad-output/ux-system-mundo-dos-escaninhos/mockups/sistema-escaninhos.html
- companion — _bmad-output/arch-spine-mundo-dos-escaninhos/arch-spine-mundo-dos-escaninhos.md, section Invariants and decisions (AD-1..AD-7)

## Notes

- Decision (2026-12-19): Desmarcar `Pago` é bloqueado enquanto houver `Alocação` ativa, exibindo atalho direto para liberar o armário antes (decisão UX B1 + `AD-5`).
- Decision (2026-12-19): Cartão de Senha inclui o nome do `Setor` além de empresa, escola, aluno, nº do escaninho, senha de 4 dígitos e instrução curta (decisão UX + `AD-6`).
- Decision (2026-12-19): Modo offline do PWA é somente leitura, sem fila de gravação offline (`AD-7`), e hospedagem/banco rodam no Railway via Dockerfile (`AD-1`).
- Decision (2026-12-22): Aprovada a divisão verbatim do PRD nos 4 épicos (`E01 → E02 → E03 → E04`), mantendo em `E01` o schema base de alocações (`AD-5`) e o shell PWA offline somente leitura (`AD-7`) para destravar `E02` antes de `E03`.
- Decision (2026-12-22): Relatório de alunos por escola permanece no escopo aprovado de `E02` (`CAP-2`), sem abrir nova descoberta de PRD para página separada.
- Decision (2026-12-30): Iniciativa e épicos `E01`–`E04` reconciliados com PRD `v1.5.0`, UX `v1.1.0` e Architecture Spine `v1.1.0`: catálogo de 7 unidades em 3 instituições (6 ativas = 656 escaninhos + `Unidade Buritis` em `pending_setup` oculta na UI), padronização `Unidade Única`/`Setor Único`, valor anual de referência somente visual (R$ 130–220, topo + card `Pendente`), seletor em 2 linhas, filtro `Só livres`, tabela `locker_blocks` configurável (`4×4` e `2×4`), unicidade `(school_unit_id, locker_number)` e sync parcial tolerante por `Colégio + Unidade` persistindo `pending_setup`.
- Open question: (OQ-1 / UX-OQ-1) Definir os setores e blocos da `Unidade Buritis` (`Em implantação`) e confirmar o formato/localização dos +4 armários previstos em `Unidade Nova Lima Belvedere` (estimados em 4 blocos de 8 = 32 escaninhos) (owner: Gerente; entra via configuração técnica em E01/E03 quando ocorrer a instalação física, não bloqueando o lançamento das 6 unidades ativas).
- Open question: (OQ-2) Fornecer link/cabeçalhos exatos da planilha Google Sheets de 2027 (incluindo os nomes exatos de `Colégio`, `Unidade` e `Setor Desejado`) e e-mail Google autorizado da gerente (owner: Gerente; necessário na inception de E01).
- Open question: (OQ-3) Definir data-alvo de entrada em produção para as matrículas de 2027 nas unidades (owner: Usuário / Gerente).
- Open question: (UX-OQ-2) Confirmar frase curta final de uso/suporte exibida no rodapé do Cartão de Senha (owner: Gerente; necessário na inception de E04).
- Open question: (ARCH-OQ-1) Criar credenciais no Google Cloud (OAuth Client ID + Service Account compartilhada como Leitor na planilha 2027) e cadastrar variáveis no Railway (owner: Usuário; necessário em E01).
- Open question: (ARCH-OQ-2) Confirmar sistema do celular real da gerente (Android Chrome ou iOS Safari) para validar Web Share API e PWA (owner: Gerente / Usuário; necessário em E04).
