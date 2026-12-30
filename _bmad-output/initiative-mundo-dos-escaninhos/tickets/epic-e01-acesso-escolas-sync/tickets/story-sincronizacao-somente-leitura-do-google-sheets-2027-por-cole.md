---
id: 2
type: story
title: "Sincronização somente leitura do Google Sheets 2027 por Colégio e Unidade"
parent: "epic-e01-acesso-escolas-sync"
covers: [E01-REQ-10, E01-REQ-11, E01-REQ-12, E01-REQ-13, E01-REQ-14, E01-REQ-15]
okrs: [OKR-1, OKR-3]
invariants: [INV-1, INV-2, INV-4, INV-10]
context:
  - "_bmad-output/ux-system-mundo-dos-escaninhos/DESIGN.md"
  - "_bmad-output/ux-system-mundo-dos-escaninhos/EXPERIENCE.md"
  - "_bmad-output/ux-system-mundo-dos-escaninhos/mockups/sistema-escaninhos.html"
  - "_bmad-output/arch-spine-mundo-dos-escaninhos/arch-spine-mundo-dos-escaninhos.md"
  - "_bmad-output/prd-mundo-dos-escaninhos/prd-mundo-dos-escaninhos.md"
  - "scripts/google-forms/gerar-formulario-2027.gs"
after: [1]
refined: true
hitl: true
risk: medium
---

# Sincronização somente leitura do Google Sheets 2027 por Colégio e Unidade

## Description

Autenticada no shell PWA da story `1`, a gerente toca em `Sincronizar` para importar e re-sincronizar idempotentemente as 21 colunas oficiais da planilha 2027 do Google Forms na tabela `students` via Service Account Leitor, resolvendo `Colégio + Unidade`, normalizando telefones, salvando pré-cadastros de `Unidade Buritis` silenciosamente e exibindo aviso âmbar sem PII para divergências parciais. O usuário cria a chave JSON da Service Account, compartilha a planilha como Leitor e cadastra as variáveis de ambiente.

## Requirements

- **E01-REQ-10 — Leitura somente leitura da planilha 2027:** QUANDO a gerente toca em `Sincronizar`, o `integrations/google-sheets` deve ler as 21 colunas oficiais via Service Account Leitor (`spreadsheets.readonly`) sem alterar o Forms.
- **E01-REQ-11 — Resolução de Colégio, Unidade, Setor e Telefones:** O `modules/sheets-sync` deve resolver `Colégio + Unidade` por aliases (vazio vira `Unidade Única` no Santo Antônio), consolidar `Setor Desejado` e normalizar telefones em dígitos.
- **E01-REQ-12 (OKR-1) — Upsert idempotente e `pending_setup`:** QUANDO o `modules/sheets-sync` reimporta linhas de 2027, o módulo deve fazer upsert idempotente preservando `Pago`/`Alocação` e salvando cadastros `pending_setup`.
- **E01-REQ-13 — Divergência parcial na sincronização:** SE linhas tiverem `Colégio + Unidade` não reconhecidos, ENTÃO o sistema deve importar as válidas e exibir banner âmbar com a contagem sem PII.
- **E01-REQ-14 — Recuperação em falha total do Sheets:** SE a leitura do Google Sheets falhar ou tiver cabeçalhos incompatíveis, ENTÃO o sistema deve preservar dados anteriores e exibir faixa vermelha com `Tentar novamente`.
- **E01-REQ-15 (OKR-3) — Verificação automatizada contra PostgreSQL:** QUANDO a suíte Vitest roda contra PostgreSQL, ela deve comprovar allowlist, filtro ativo, unicidade por unidade, `INV-10`, sync idempotente e logs sem PII.

## Invariants & Boundaries

- Binding invariants: `INV-1` (Acesso por conta Google autorizada), `INV-2` (Proteção de dados pessoais — LGPD), `INV-4` (Planilha do Google Forms somente leitura), `INV-10` (Senha vinculada ao Escaninho físico)
- Must not change: Nenhuma escrita, reordenação ou exclusão na planilha Google Sheets; nenhuma exposição de linhas brutas da planilha, nomes ou telefones em logs ou no banner âmbar; nenhuma exibição da `Unidade Buritis` (`pending_setup`) na UI; filtros de alunos, marcação de pagamento e relatório escolar ficam para `epic-e02-gestao-alunos-pagamentos`.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| E01-REQ-10 | Toque em `Sincronizar` (sessão válida vs. chamada sem sessão) com planilha de 21 colunas do `gerar-formulario-2027.gs` | Chamada sem sessão é rejeitada (`INV-1`/`INV-2`); com sessão usa escopo `spreadsheets.readonly`, exibe horário formatado em `America/Sao_Paulo` e mantém histórico de revisões do Google Sheets intacto | Teste automatizado + teste real no Sheets |
| E01-REQ-11 | Linhas de Santo Antônio (2 colunas `Unidade` vazias), Batista Floresta, Batista Buritis (5 colunas `Setor desejado` vazias), SESI ESNASP (`Setor Único`), telefones `(31) 99999-9999` e opções de WhatsApp igual/próprio | Consolida as 2 colunas `Unidade` (vazio → `Unidade Única` no Santo Antônio) e as 5 colunas `Setor desejado` (`Setor Único` no SESI ESNASP; `null` em Buritis), normaliza dígitos (`>= 11`), resolve `guardian_whatsapp`/`student_whatsapp` e grava altura `m,cc` + aceite do termo | Teste unitário/integração (Vitest) |
| E01-REQ-12 | Re-execução de `Sincronizar` sobre aluno já marcado `Pago`/alocado + linha válida da `Unidade Buritis` (`pending_setup`) | Zero duplicação de alunos, estado operacional (`Pago`/alocação) preservado intacto e registro de Buritis persistido no banco mantendo-se oculto na UI | Teste de integração (Vitest + PostgreSQL) |
| E01-REQ-13 | Lote misto com 3 linhas válidas e 2 linhas com `Colégio + Unidade` inválidos | 3 linhas válidas gravadas, retorno com `unmatchedCount = 2`, faixa âmbar exibe aviso claro com a contagem e logs omitem qualquer PII das linhas recusadas | Teste de integração + inspeção da UI |
| E01-REQ-14 | Timeout/erro da API Google Sheets ou cabeçalho obrigatório ausente/renomeado | Nenhum aluno anteriormente sincronizado é apagado ou corrompido; faixa vermelha exibe mensagem simples em `pt-BR` com botão `Tentar novamente` | Teste de integração + inspeção da UI |
| E01-REQ-15 | Execução da suíte Vitest completa contra banco PostgreSQL real | 100% dos testes de allowlist (`INV-1`), filtro `status = 'active'`, unicidade `(school_unit_id, locker_number)`, preservação física `INV-10`, sync idempotente (`INV-4`) e logs sem PII passam | `npm test` / Vitest contra PostgreSQL |

Verify: Tocar em `Sincronizar` importa alunos reais da planilha 2027 sem alterar nenhuma linha no histórico de revisões do Google Sheets, preserva marcações já salvas ao re-sincronizar, mostra banner âmbar para uma linha com unidade inválida e passa toda a suíte Vitest contra PostgreSQL.

## References

- parent — _bmad-output/initiative-mundo-dos-escaninhos/tickets/epic-e01-acesso-escolas-sync/epic-e01-acesso-escolas-sync.md, section Requirements
- forms — scripts/google-forms/gerar-formulario-2027.gs, section CONFIG & criarFormularioMundoDosEscaninhos2027 (21 colunas oficiais)
- design — _bmad-output/ux-system-mundo-dos-escaninhos/DESIGN.md, section Colors & Components
- design — _bmad-output/ux-system-mundo-dos-escaninhos/EXPERIENCE.md, section State Patterns & Key Flows
- design — _bmad-output/ux-system-mundo-dos-escaninhos/mockups/sistema-escaninhos.html
- architecture — _bmad-output/arch-spine-mundo-dos-escaninhos/arch-spine-mundo-dos-escaninhos.md, section Invariants and decisions (AD-3, AD-4, AD-5, AD-7)
- prd — _bmad-output/prd-mundo-dos-escaninhos/prd-mundo-dos-escaninhos.md, section Shared nouns and seams & Deferred decisions and risks

## Notes

- Decision (2026-12-30): `source_row_key` determinística derivada de `cycle_year + carimbo de data/hora do Forms + índice da linha na aba` (garantindo re-sync 100% idempotente sem apagar envios duplicados distintos feitos pelos pais, que serão sinalizados na gestão de alunos em `E02` conforme risco transversal do PRD).
- Passos manuais (HITL) sob responsabilidade do usuário: gerar a chave JSON da Service Account no Google Cloud, compartilhar a planilha 2027 gerada pelo script com o e-mail da Service Account exclusivamente como **Leitor (Viewer)**, e cadastrar `GOOGLE_SHEETS_SPREADSHEET_ID` e `GOOGLE_SERVICE_ACCOUNT_JSON` no `.env.local` e no Railway.
- Contrato de colunas (21 colunas oficiais de `scripts/google-forms/gerar-formulario-2027.gs`): `Carimbo de data/hora`, `Colégio`, `Setor desejado (Colégio Santo Antônio)`, `Unidade (Colégio Batista Mineiro)`, `Setor desejado (Batista - Unidade Floresta)`, `Setor desejado (Batista - Unidade Castelo)`, `Setor desejado (Batista - Unidade Nova Lima Belvedere)`, `Unidade (SESI)`, `Setor desejado (SESI - Unidade São João Batista)`, `Nome do Aluno`, `Altura do Aluno`, `Série`, `Turno`, `Nome do Responsável`, `Celular do Responsável`, `WhatsApp do Responsável`, `Outro WhatsApp do Responsável`, `WhatsApp do Aluno`, `Número do WhatsApp do Aluno`, `Forma de Pagamento` e `Termo de Ciência e Autorização`.
- Regra de normalização de telefones/WhatsApp: remover caracteres não numéricos (`()`, espaço, `-`, `+`), preservar dígitos (`>= 11`); usar `Outro WhatsApp do Responsável` quando preenchido (senão `Celular do Responsável`) e usar `Número do WhatsApp do Aluno` quando preenchido (senão o WhatsApp do responsável quando marcado `Mesmo número do responsável`).
