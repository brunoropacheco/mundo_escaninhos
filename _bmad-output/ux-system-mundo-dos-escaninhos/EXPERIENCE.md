---
name: "Mundo dos Escaninhos"
status: final
sources:
  - "../prd-mundo-dos-escaninhos/prd-mundo-dos-escaninhos.md"
  - "../../mapa escaninhos.jpeg"
updated: "2026-12-30"
---

# Mundo dos Escaninhos — Experience Spine

## Foundation

Sistema web responsivo (**mobile-first / PWA**) operado individualmente pela gerente no celular (com suporte a computador) para o ciclo anual de **2027** nas **7 unidades escolares** (3 instituições: **6 unidades ativas** com **656 escaninhos** + **1 unidade `Em implantação` oculta** na interface até ativação técnica). Herda primitivas de **Tailwind CSS + shadcn/ui** com o delta visual de [DESIGN.md](DESIGN.md). Em caso de divergência entre qualquer protótipo visual e os contratos escritos, **DESIGN.md e EXPERIENCE.md prevalecem**.

## Information Architecture

| Superfície | Acesso | Finalidade |
|---|---|---|
| **Login Google** | Sessão não autenticada | Autenticar conta Google na allowlist da gerente (`INV-1`) |
| **Alunos** | Aba principal (abertura pós-login) | Listar, filtrar, conferir valor de referência, confirmar pagamento, acionar WhatsApp e copiar/exportar lista da unidade |
| **Mapa** | Aba `Mapa` ou botão `Associar escaninho` | Navegar setores e blocos configuráveis da unidade, filtrar `Só livres`, alocar aluno pago, trocar, liberar ou marcar manutenção |
| **Senhas** | Aba `Senhas` | Cadastrar e editar senhas de 4 dígitos em lista rápida por unidade e setor |
| **Sheet Seletor de Unidade** | Toque no botão-seletor no cabeçalho | Trocar diretamente entre as unidades escolares `Ativas`, agrupadas por instituição com valor anual de referência |
| **Sheet de Escaninho** | Toque em célula no `Mapa` | Alocar aluno pago, ver ocupante, editar senha, iniciar troca, liberar ou marcar manutenção |
| **Modal Cartão de Senha** | Pós-alocação/troca ou botão no Sheet/Card | Gerar imagem local do Cartão de Senha com compartilhamento WhatsApp e download (`INV-3`) |
| **Sheet Lista Escolar** | Botão `Lista p/ escola` na tela `Alunos` | Copiar ou exportar relação filtrada por Unidade Escolar (`Nome`, `Série`, `Turno`, `Nº do Escaninho`) |

**Cromia fixa global:** cabeçalho superior com botão-seletor em 2 linhas das **unidades ativas** (ocultando unidades `Em implantação`, como `Unidade Buritis`) + botão `Sincronizar`; logo abaixo, faixa compacta com **valor anual de referência** da unidade (somente visualização) e **Mini-Dashboard** clicável (`Escaninhos livres`, `Pagos sem armário`, `Aguardando pagto`). No celular (`< 768px`), barra fixa inferior com 3 abas (`Alunos`, `Mapa`, `Senhas`). No computador (`>= 768px`), abas sobem para faixa horizontal abaixo do cabeçalho e blocos de escaninhos exibem 2 colunas. **Limite rígido:** no máximo **1** sheet/modal aberto por vez (sem empilhamento duplo).

→ Referência interativa de composição, 6 unidades reais e estados: [mockups/sistema-escaninhos.html](mockups/sistema-escaninhos.html).

## Voice and Tone

Português brasileiro simples, direto e sem jargão técnico. Mensagens confirmam o objeto afetado em frase curta para evitar dúvida.

| Fazer | Evitar |
|---|---|
| "Pagamento salvo para João!" | "Status atualizado com sucesso (HTTP 200)" |
| "Armário 42 reservado para João!" | "Alocação persistida no banco operacional" |
| "Libere o armário 42 antes de remover o pagamento." | "Erro de integridade referencial" |
| "Cadastre a senha de 4 dígitos para liberar o cartão." | "Campo obrigatório ausente: padlock_pin" |
| "Não foi possível atualizar a planilha. Dados anteriores preservados." | "Sync failed: timeout" |
| "2 cadastros da planilha não reconhecem a unidade. Verifique Colégio e Unidade." | "Unmatched foreign key in sheet row" |

## Component Patterns

Especificações visuais vivem em [DESIGN.md#components](DESIGN.md#components).

| Componente | Onde aparece | Regras comportamentais |
|---|---|---|
| **Seletor de Unidade Escolar** | Cabeçalho global | Exibe instituição e unidade em 2 linhas (incluindo `Unidade Única`); abre bottom-sheet com unidades `Ativas` agrupadas e preserva a aba atual. |
| **Selo de Valor Anual de Referência** | Faixa da unidade e Card `Pendente` | Exibe o valor anual configurado da unidade apenas para conferência visual; oculta-se no card assim que o aluno vira `Pago`. |
| **Botão Sincronizar** | Cabeçalho global | Dispara leitura somente-leitura do Google Sheets (`INV-4`), mapeia `Colégio + Unidade` e exibe horário da última atualização. |
| **Mini-Dashboard (3 KPIs)** | Topo abaixo da faixa da unidade | Toque em `Escaninhos livres` abre `Mapa`; toque em `Pagos sem armário` ou `Aguardando pagto` filtra `Alunos` na unidade ativa. |
| **Card de Aluno** | Tela `Alunos` | Exibe nome, série, turno, responsável, `Setor Desejado` (quando houver), `Altura` e `Valor ref.` (se `Pendente`); oculta `Associar escaninho` enquanto `Pendente` (`INV-5`). |
| **Ação Marcar/Desmarcar Pago** | Card de Aluno | Marca `Pago` em um toque com toast; bloqueia desmarcar se o Aluno tiver `Alocação` ativa, oferecendo atalho para liberar o armário primeiro. |
| **Barra de Setores e Filtro `Só livres`** | Tela `Mapa` | Chips horizontais mostram nome completo do setor e vagas livres; unidades de setor único exibem rótulo fixo `Setor Único`; chip `Só livres` oculta blocos lotados. |
| **Grade de Bloco Configurável** | Tela `Mapa` | Renderiza blocos 4×4 por padrão (e grades menores como 2×4 = 8 posições), legenda de altura superior/inferior e marcador `!` em armários sem senha. |
| **Modo Alocação / Troca** | Topo do `Mapa` | Fixa faixa com nome, setor desejado e altura do Aluno selecionado; permite trocar de setor livremente e confirmar em qualquer célula `Livre`. |
| **Linha de Senha Rápida** | Tela `Senhas` | Aceita apenas 4 dígitos numéricos (`inputmode="numeric"`) por unidade e setor; salva no foco perdido ou botão confirmar com toast (`INV-10`). |
| **Cartão de Senha** | Modal local | Bloqueia geração se armário estiver sem senha (`INV-9`), oferecendo cadastro inline; exibe Empresa, Unidade Escolar (`Unidade Única`), Setor (`Setor Único`), Aluno, Nº, Senha e instrução curta (`INV-3`). |

## State Patterns

| Estado | Superfície | Comportamento |
|---|---|---|
| **Carregamento inicial** | `Alunos`, `Mapa`, `Senhas` | Exibe placeholders estruturais (skeletons) sem deslocar cabeçalho ou barra inferior. |
| **Unidade sem alunos** | `Alunos` | Exibe "Nenhum aluno sincronizado nesta unidade" e botão `Sincronizar agora`. |
| **Busca ou filtro vazio** | `Alunos` | Exibe "Nenhum aluno encontrado para este filtro" e botão `Limpar filtros`. |
| **Filtro `Só livres` sem vagas no setor** | `Mapa` | Exibe "Nenhuma vaga livre neste setor" com botão `Mostrar todos` e mantém contagem de livres visível nos chips dos outros setores. |
| **Unidade `Em implantação`** | Global (seletor e filtros) | Permanece oculta na interface até ativação técnica (ex.: `Unidade Buritis`), sem aparecer vazia para a gerente. |
| **Sem internet (offline)** | Global (faixa superior) | Mantém última leitura visível em modo consulta e bloqueia gravações com aviso claro. |
| **Erro de sincronização** | Global (faixa superior) | Mantém dados anteriores intactos (`INV-4`), explica falha em linguagem simples e oferece botão `Tentar novamente`. |
| **Divergência parcial na sincronização** | Global (faixa superior âmbar) | Importa todas as linhas válidas e alerta quantos cadastros têm `Colégio + Unidade` não reconhecidos, sem interromper a operação. |
| **Conta Google não autorizada** | `Login Google` | Bloqueia acesso (`INV-1`), exibe "Esta conta Google não tem permissão" e botão `Trocar conta`. |
| **Sessão expirada** | Global | Redireciona para `Login Google` (`INV-2`) com aviso "Entre novamente para continuar". |
| **Desmarcar Pago com armário** | `Alunos` | Impede ação e abre alerta "Libere o armário `{numero}` antes de remover o pagamento" com botão `Liberar armário`. |
| **Armário sem senha ao gerar cartão** | `Modal Cartão de Senha` | Bloqueia geração (`INV-9`), exibe campo numérico de 4 dígitos e botão `Salvar senha e gerar cartão`. |
| **Conflito de alocação / duplicidade** | `Sheet de Escaninho` | Impede dupla ocupação (`INV-6`); para aluno já alocado, alerta e oferece `Trocar de armário` (`INV-7`, `INV-8`). |

## Interaction Primitives

- **Um toque para inspecionar ou agir**; sem gestos escondidos (sem swipe-to-delete, sem long-press obrigatório, sem duplo clique).
- **Confirmação explícita** apenas em ações destrutivas ou sensíveis (`Liberar armário`, `Trocar de armário`, `Marcar manutenção` em armário livre).
- **Feedback imediato:** toda gravação exibe toast de confirmação por `2,5s` citando o aluno ou número do armário.
- **Proibidos (anti-padrões banidos):** menus gaveta (hamburger), modais empilhados (2 níveis), dropdowns de 1 linha que cortam nomes de unidade, tabelas largas com rolagem horizontal no celular, cores de marca iguais às de status, validação silenciosa sem mensagem.

## Legibility and Comfort

Postura definida pela equipe: **leitura e navegação confortáveis** (sem cerimônia formal WCAG).

- Alvos táteis mínimos de `48px` em botões, seletor de unidade, chips de setor, filtros principais, abas e células do mapa.
- Contraste diurno forte (`>= 6.4:1` em todos os pares de texto e status) para leitura sob luz forte nos corredores escolares.
- Teclado numérico automático (`inputmode="numeric"`) em campos de senha de 4 dígitos.
- Foco visível claro no navegador desktop para uso eventual com teclado.

## Inspiration & Anti-patterns

- **Aproveitado do mapa físico ([mapa escaninhos.jpeg](../../mapa%20escaninhos.jpeg)):** blocos 4×4 sequenciais (e blocos menores configuráveis) numerados da esquerda para a direita e de cima para baixo, preservando o mapa mental da gerente sobre altura das fileiras.
- **Aproveitado de apps operacionais móveis (WhatsApp/bancos simples):** seletor de unidade em bottom-sheet agrupado, barra fixa inferior de 3 abas, cartões amplos e toasts curtos em português natural.
- **Rejeitado — Planilha editável na tela do celular:** células pequenas e rolagem bidirecional induzem erro manual em corredor escolar.
- **Rejeitado — Painel financeiro ou totalizadores de receita:** o valor anual aparece só como referência visual neutra para conferência do comprovante.
- **Rejeitado — Regras rígidas de bloqueio por setor ou altura:** setor desejado e altura apoiam a gerente como pistas visuais, sem impedir a decisão humana quando um setor lota.

## Key Flows

### UJ-1 — Sincronizar cadastros e confirmar pagamento (Gerente)

1. A gerente abre o app no celular e entra com sua conta Google autorizada (`INV-1`).
2. A tela `Alunos` abre na última Unidade Escolar ativa; ela toca em `Sincronizar`.
3. Novos cadastros da planilha de 2027 entram mapeados por `Colégio + Unidade` sem alterar a aba original (`INV-4`).
4. Se precisar trocar de unidade, toca no seletor em 2 linhas no topo e escolhe entre as 6 unidades ativas no bottom-sheet.
5. Ela toca em `Aguardando pagto` no Mini-Dashboard, confere o valor anual de referência exibido no topo e no card pendente, e aciona `WhatsApp` se precisar falar com o responsável.
6. Ela toca em `Marcar como Pago` no card do aluno.
7. **Clímax:** O toast `"Pagamento salvo para {nome}!"` aparece, o selo `Valor ref.` sai do card, `Pagos sem armário` sobe em `+1` e `Associar escaninho` fica habilitado.

**Caminho de falha:** falha total na API do Google Sheets → faixa vermelha mantém dados anteriores preservados com botão `Tentar novamente`. Divergência de grafia em `Colégio + Unidade` → faixa âmbar sinaliza apenas as linhas não reconhecidas sem bloquear os demais cadastros. Tentar desmarcar `Pago` de aluno já alocado → alerta bloqueia a ação e oferece atalho para liberar o armário primeiro.

### UJ-2 — Alocar escaninho e enviar Cartão de Senha (Gerente)

1. A gerente toca no indicador prioritário `Pagos sem armário` no Mini-Dashboard da unidade ativa.
2. No card de um aluno pago, observa `Setor Desejado` (quando houver) e `Altura` e toca em `Associar escaninho`.
3. O app abre `Mapa` no setor desejado (ou `Setor Único`) com faixa fixa no topo exibindo nome, setor desejado e altura do aluno.
4. Em setores extensos (como `Saída da Rua Alagoas`, com 9 blocos), ela pode ativar o chip `Só livres` ou alternar para outro setor vendo a contagem de vagas livres nos chips.
5. Ela escolhe uma célula `Livre` na fileira adequada (superior para mais altos, inferior para mais baixos) e confirma a alocação.
6. **Clímax:** O toast `"Armário {numero} reservado para {nome}!"` aparece e o `Modal Cartão de Senha` abre pronto com Empresa, Unidade Escolar (incluindo `Unidade Única`), Setor (incluindo `Setor Único`), Nome, Nº e Senha; ela toca em `Compartilhar no WhatsApp` (ou `Baixar imagem`), concluindo em até 30 segundos (`OKR-2`).

**Caminho de falha:** escaninho escolhido está sem senha cadastrada (`INV-9`) → modal bloqueia o cartão, exibe campo numérico de 4 dígitos inline (`Salvar senha e gerar cartão`) e continua sem perda de contexto. Se Web Share API não suportar imagem no aparelho → botão `Baixar imagem` permanece visível logo abaixo.

### UJ-3 — Trocar armário, liberar ou colocar em manutenção (Gerente)

1. A gerente abre `Mapa`, seleciona a Unidade Escolar e o setor, e toca no escaninho desejado.
2. Em um escaninho `Ocupado`, o sheet mostra ocupante, pagamento, senha e 4 ações: `Gerar Cartão de Senha`, `Editar senha`, `Trocar de armário` e `Liberar armário`.
3. Ao tocar em `Trocar de armário`, o mapa entra no modo de troca exibindo o aluno no topo (podendo ativar `Só livres` ou mudar de setor na mesma unidade); ela toca em um escaninho `Livre` e confirma.
4. **Clímax:** O escaninho antigo volta a `Livre` e o novo passa a `Ocupado` atomicamente (`INV-8`), abrindo o novo `Cartão de Senha` atualizado para reenvio no WhatsApp.

**Caminho de falha:** escaninho de destino está `Ocupado` ou `Em manutenção` (`INV-6`) → seleção para troca fica bloqueada com explicação visual. Para `Liberar armário`, o sheet exige confirmação explícita antes de desvincular o aluno.

### UJ-4 — Cadastrar senhas iniciais e enviar lista para a escola (Gerente)

1. No início de 2027, a gerente abre a aba `Senhas`, escolhe a Unidade Escolar ativa e filtra por setor (respeitando as faixas contínuas da unidade) ou `Só sem senha`.
2. Ela digita os 4 dígitos de cada cadeado em sequência usando o teclado numérico; cada senha salva no escaninho físico com confirmação visual (`INV-10`).
3. Quando uma secretaria escolar solicita a relação, a gerente vai à aba `Alunos`, seleciona a Unidade Escolar e toca em `Lista p/ escola`.
4. **Clímax:** O sheet exibe a relação pronta (`Nome`, `Série`, `Turno`, `Nº do Escaninho`) identificada pela Instituição e Unidade Escolar, e um toque em `Copiar lista` (ou `Exportar CSV`) conclui o atendimento.

**Caminho de falha:** senha digitada com menos de 4 números → campo recusa gravação com aviso `"A senha precisa ter exatamente 4 números"`. Unidade sem alunos alocados → sheet informa `"Nenhum aluno alocado nesta unidade ainda"`.
