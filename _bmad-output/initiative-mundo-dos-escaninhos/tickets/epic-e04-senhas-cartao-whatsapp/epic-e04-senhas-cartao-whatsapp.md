---
type: epic
title: "E04: Senhas dos Cadeados e Cartão de Senha para WhatsApp"
parent: "initiative-mundo-dos-escaninhos"
covers: [CAP-4]
okrs: [OKR-2]
invariants: [INV-1, INV-2, INV-3, INV-9, INV-10]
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

# E04: Senhas dos Cadeados e Cartão de Senha para WhatsApp

## Description

Entrega o cadastro e edição das senhas físicas de 4 dígitos vinculadas aos escaninhos por unidade escolar ativa e setor (em lista rápida respeitando as faixas contínuas de cada unidade e individualmente a partir do sheet do armário em `E03`) e o gerador local em Canvas 2D do Cartão de Senha (acionado nos fluxos pós-alocação/troca e sheet do armário de `E03`, bem como pelo atalho no card do aluno alocado de `E02`, exibindo Empresa, Instituição + Unidade Escolar incluindo `Unidade Única`, Setor incluindo `Setor Único`, Nome do Aluno, Nº do Escaninho, Senha de 4 dígitos e instrução curta), pronto para compartilhar no WhatsApp via Web Share API ou baixar como PNG sem gerar URL pública.

## Outcome

A gerente cadastra senhas de cadeados em sequência por unidade ativa e setor e, ao alocar ou trocar um armário (ou a partir do armário ocupado e do card do aluno), gera e compartilha no WhatsApp o Cartão de Senha em até 30 segundos no celular, sem prints, sem link público e com zero erros de armário ou senha.

## OKRs

| ID | Measure | Baseline | Passable | Good | Excellent | How Measured | Owning Stories |
| --- | --- | --- | --- | --- | --- | --- | --- |
| OKR-2 | Tempo no celular entre abrir um aluno pago e compartilhar o Cartão de Senha no WhatsApp (contra-métrica: 0 erros de envio) | Manual (vários minutos + print) | <= 60 segundos | <= 30 segundos | <= 15 segundos | Teste cronometrado com a gerente em 5 alunos reais antes do lançamento | A definir na inception |

## Invariants

- **INV-1 — Acesso por conta Google autorizada:** O sistema deve autenticar apenas contas Google presentes na lista autorizada da gerente.
- **INV-2 — Proteção de dados pessoais (LGPD):** O sistema deve exigir HTTPS e sessão autenticada em toda rota ou API com dados pessoais de Alunos ou responsáveis.
- **INV-3 — Cartão de Senha sem URL pública:** O sistema deve gerar o Cartão de Senha localmente no dispositivo da gerente, sem criar URL pública permanente.
- **INV-9 — Senha obrigatória no Cartão de Senha:** SE um Escaninho não tiver senha de 4 dígitos cadastrada, ENTÃO o sistema deve bloquear o Cartão de Senha e solicitar o cadastro.
- **INV-10 — Senha vinculada ao Escaninho físico:** O sistema deve preservar senhas de cadeados e estado de manutenção no Escaninho físico ao zerar Alunos e Alocações anuais.

## Done when

- A gerente cadastra e edita senhas de 4 dígitos (com teclado numérico) tanto na aba `Senhas` em lista rápida por unidade ativa e setor (respeitando faixas contínuas, `Setor Único` e filtro `Só sem senha`) quanto no sheet individual do armário, persistidas na camada física permanente (`INV-10`, `AD-4`).
- Tentar gerar Cartão de Senha para um armário sem senha de 4 dígitos bloqueia a geração e conduz ao cadastro imediato inline da senha (`INV-9`).
- O Cartão de Senha é renderizado localmente via Canvas 2D contendo Empresa (`Mundo dos Escaninhos`), Instituição + Unidade Escolar (incluindo `Unidade Única`), Setor (incluindo `Setor Único`), Nome do Aluno, Nº do Escaninho, Senha de 4 dígitos e instrução curta, sem criar URL pública nem armazenar imagem no servidor (`INV-3`, `AD-6`).
- O modal oferece compartilhamento nativo via Web Share API e botão alternativo de download PNG, cumprindo `OKR-2 <= 30s` com `0` erros de envio em teste cronometrado no celular real da gerente com 5 alunos em unidades reais.

## Boundaries

- Non-goal: Disparo automático ou em massa de mensagens pelo WhatsApp.
- Non-goal: Hospedagem de imagens de cartão em CDN, bucket ou links públicos compartilháveis (`INV-3`).
- Non-goal: Regras de pagamento ou alocação de escaninhos (pertencem a `epic-e02-gestao-alunos-pagamentos` e `epic-e03-mapa-visual-alocacao`).
- Touch point: WhatsApp (Web Share API + fallback de download PNG) — envio manual da imagem do Cartão de Senha no celular da gerente (`AD-6`); owner: epic-e04-senhas-cartao-whatsapp

## References

- parent — _bmad-output/initiative-mundo-dos-escaninhos/initiative-mundo-dos-escaninhos.md, section Capabilities
- prd — _bmad-output/prd-mundo-dos-escaninhos/prd-mundo-dos-escaninhos.md, section Epic map (E04)
- design — _bmad-output/ux-system-mundo-dos-escaninhos/DESIGN.md, section Colors, Typography & Components
- design — _bmad-output/ux-system-mundo-dos-escaninhos/EXPERIENCE.md, section Key Flows & State Patterns
- design — _bmad-output/ux-system-mundo-dos-escaninhos/mockups/sistema-escaninhos.html
- architecture — _bmad-output/arch-spine-mundo-dos-escaninhos/arch-spine-mundo-dos-escaninhos.md, section Invariants and decisions (AD-1, AD-2, AD-4, AD-6, AD-7)

## Notes

- Decision (2026-12-30): Épico reconciliado com PRD `v1.5.0`, UX `v1.1.0` e Architecture Spine `v1.1.0` — gestão rápida de senhas por unidade ativa e faixas reais de setor, e Cartão de Senha Canvas 2D padronizado com Instituição + Unidade Escolar (`Unidade Única`) e Setor (`Setor Único`).
- Open question: (UX-OQ-2) Confirmar frase curta final de uso/suporte exibida no rodapé do Cartão de Senha (owner: Gerente; necessário na inception de E04).
- Open question: (ARCH-OQ-2) Confirmar sistema do celular real da gerente (Android Chrome ou iOS Safari) para validar Web Share API e instalação PWA (owner: Gerente / Usuário; necessário em E04).
