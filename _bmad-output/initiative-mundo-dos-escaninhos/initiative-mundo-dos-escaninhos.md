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

Sistema web responsivo (mobile-first / PWA) de uso exclusivo da gerente da **Mundo dos Escaninhos** para gerir o aluguel anual de escaninhos escolares em **3 escolas** (ciclo **2027**, 12 blocos 4×4 = 192 armários por escola), substituindo o controle manual em caderno e integrando em modo somente leitura a planilha do Google Forms/Sheets, com design visual Alto Contraste Diário e monolito Next.js + PostgreSQL hospedado no Railway.

## Outcome

A gerente substitui integralmente o caderno na operação anual de 2027 das 3 escolas, concluindo a alocação de alunos pagos e o envio do Cartão de Senha no celular em até 30 segundos, com zero conflitos e zero exposição indevida de dados.

## OKRs

| ID | Measure | Baseline | Passable | Good | Excellent | How Measured | Owning Children |
| --- | --- | --- | --- | --- | --- | --- | --- |
| OKR-1 | % das alocações ativas das 3 escolas gerenciadas exclusivamente no sistema | 0% (caderno) | 100% de 1 escola piloto no início de 2027 | 100% das 3 escolas durante o pico de matrículas 2027 | 100% das 3 escolas no ciclo completo 2027 sem retorno ao caderno | Contagem de alocações no sistema vs. cadastros pagos na planilha após 30 dias | E01, E02, E03 |
| OKR-2 | Tempo no celular entre abrir um aluno pago e compartilhar o Cartão de Senha no WhatsApp (contra-métrica: 0 erros de envio) | Manual (vários minutos + print) | <= 60 segundos | <= 30 segundos | <= 15 segundos | Teste cronometrado com a gerente em 5 alunos reais antes do lançamento | E02, E03, E04 |
| OKR-3 | Conflitos de armário duplicado ou linhas alteradas na aba do Google Forms | Ocorrências manuais no caderno | 0 conflitos e 0 linhas alteradas no Forms | 0 conflitos e 0 linhas alteradas durante o pico de 2027 | 0 ocorrências no ciclo inteiro | Verificação de integridade no banco e histórico de revisões do Google Sheets | E01, E03 |

## Capabilities

| ID | Capability / Workstream | Owning Children | OKRs Moved |
| --- | --- | --- | --- |
| CAP-1 | Acesso protegido via conta Google autorizada (LGPD), base física das 3 escolas/setores e sincronização somente leitura do Google Sheets 2027 | E01 | OKR-1, OKR-3 |
| CAP-2 | Mini-dashboard por escola, filtros e busca de alunos, confirmação de pagamento (com proteção B1), atalho WhatsApp e relatório exportável/copiável | E02 | OKR-1, OKR-2 |
| CAP-3 | Mapa visual interativo 4×4 por escola e setor, alocação exclusiva para pagos, troca atômica de armário, liberação e manutenção | E03 | OKR-1, OKR-2, OKR-3 |
| CAP-4 | Cadastro em lista rápida e individual das senhas de 4 dígitos nos armários físicos e geração local do Cartão de Senha (com Setor) para WhatsApp/download | E04 | OKR-2 |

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

- As 3 escolas (576 escaninhos físicos) operam no Railway em HTTPS com login Google restrito (`INV-1`, `INV-2`) e sincronização real da planilha 2027 sem alterar nenhuma linha do Forms (`INV-4`, `OKR-3`).
- A suíte automatizada (Vitest) valida `INV-1`, `INV-4` a `INV-10` e o bloqueio B1 contra o PostgreSQL real, comprovando zero conflitos em alocações concorrentes e trocas atômicas (`OKR-3`).
- Em teste cronometrado no celular real da gerente com 5 alunos, o fluxo completo de abrir aluno pago, alocar e compartilhar/baixar o Cartão de Senha fecha em `<= 30 segundos` com `0` erros de armário ou senha (`OKR-2`, `INV-3`, `INV-9`).
- A gerente gera e copia/exporta a lista escolar (Nome, Série, Turno, Nº do Escaninho) e gerencia 100% da escola piloto no sistema sem retorno ao caderno (piso `OKR-1`), pronta para escalar às 3 escolas no pico 2027.

## Boundaries

- Non-goal: Portal ou login para pais, alunos ou secretarias de escolas.
- Non-goal: Cobrança/Pix integrado ou controle financeiro e fluxo de caixa.
- Non-goal: Disparo automático de mensagens em massa pelo WhatsApp.
- Non-goal: Restrição automática de alocação por altura ou bloqueio rígido por setor desejado (ambos são apenas informativos).
- Non-goal: Escrita ou mutações offline no PWA (modo offline é estritamente somente leitura conforme `AD-7`).
- Non-goal (ciclo 2027): Migração do Google Forms para dentro do site, virada assistida de ano 2027→2028 e cadastro dinâmico de novas escolas pela UI.
- Touch point: Google Auth (OAuth) — autenticação da gerente contra allowlist (`INV-1`, `AD-2`); owner: epic-e01-acesso-escolas-sync
- Touch point: Google Sheets (aba original do Google Forms) — leitura somente leitura via Service Account Viewer (`INV-4`, `AD-3`); owner: epic-e01-acesso-escolas-sync
- Touch point: Railway (app Next.js via Dockerfile + PostgreSQL gerenciado) — hospedagem, HTTPS e banco operacional (`AD-1`); owner: epic-e01-acesso-escolas-sync
- Touch point: WhatsApp (`wa.me` e Web Share API) — atalho de conversa com responsável/aluno e envio do Cartão de Senha local (`AD-6`); owner: epic-e02-gestao-alunos-pagamentos, epic-e04-senhas-cartao-whatsapp
- Touch point: Secretaria da Escola — entrega externa da lista exportada ou copiada por escola; owner: epic-e02-gestao-alunos-pagamentos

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
- Open question: (OQ-1 / UX-OQ-1) Confirmar nomes reais das 3 escolas, nomes dos setores e disposição exata dos blocos 4×4 por setor (owner: Gerente; necessário antes da carga real de 2027 em E01 e E03).
- Open question: (OQ-2) Fornecer link/cabeçalhos exatos da planilha Google Sheets de 2027 e e-mail Google autorizado da gerente (owner: Gerente; necessário na inception de E01).
- Open question: (OQ-3) Definir data-alvo de entrada em produção para as matrículas de 2027 (owner: Usuário / Gerente).
- Open question: (UX-OQ-2) Confirmar frase curta final de uso/suporte exibida no rodapé do Cartão de Senha (owner: Gerente; necessário na inception de E04).
- Open question: (ARCH-OQ-1) Criar credenciais no Google Cloud (OAuth Client ID + Service Account compartilhada como Leitor na planilha 2027) e cadastrar variáveis no Railway (owner: Usuário; necessário em E01).
- Open question: (ARCH-OQ-2) Confirmar sistema do celular real da gerente (Android Chrome ou iOS Safari) para validar Web Share API e PWA (owner: Gerente / Usuário; necessário em E04).
