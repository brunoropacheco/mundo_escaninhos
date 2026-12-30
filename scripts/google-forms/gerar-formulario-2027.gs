/**
 * Gerador automático do Google Forms + Planilha vinculada — Mundo dos Escaninhos (Ciclo 2027)
 *
 * Alinhado ao catálogo oficial de 7 unidades (3 instituições) e aos campos esperados
 * pela sincronização do sistema (E01 / PRD v1.5.0).
 *
 * Como usar:
 * 1. Acesse https://script.google.com e abra seu projeto (ou crie um "Novo projeto").
 * 2. Apague o código anterior e cole todo o conteúdo deste arquivo.
 * 3. (Opcional) Ajuste CONFIG abaixo (ex.: incluirBuritis ou formasPagamento).
 * 4. Salve (Ctrl+S), selecione a função `criarFormularioMundoDosEscaninhos2027` e clique em "Executar".
 * 5. Copie os links e o ID da planilha exibidos no "Registro de execução".
 *
 * Nota sobre negrito: a API do Google Apps Script aceita apenas texto simples na descrição.
 * O telefone da gerente e as observações já estão destacados em CAIXA ALTA com marcadores;
 * se quiser aplicar negrito nativo (Ctrl+B), basta selecionar esses trechos no link de edição do Forms.
 */

const CONFIG = {
  tituloFormulario: 'Mundo dos Escaninhos — Cadastro de Aluguel 2027',
  descricaoFormulario: [
    'A saúde é, sem dúvida, uma palavra muito importante em nosso vocabulário e, por isso, torna-se necessária a criação de diferenciais que venham a satisfazer os desejos e as necessidades dos nossos estudantes.',
    '',
    'Procurando resguardar com muito carinho esse bem maior, o MUNDO DOS ESCANINHOS oferece uma parceria entre a sua escola e esta empresa com o intuito de facilitar e melhorar as condições de estudo de seu(sua) filho(a).',
    '',
    'COMO FUNCIONA E NORMAS DE USO:',
    'Na escola, encontram-se escaninhos de aço, individuais, numerados e com cadeados que utilizam sistema de tranca mediante segredo (senha de 4 dígitos), no qual somente o(a) aluno(a) que alugá-lo terá acesso a ele.',
    '',
    'A senha do cadeado será fornecida pela empresa pelo WhatsApp do aluno ou responsável.',
    '',
    'É de total responsabilidade do usuário a preservação do segredo e o manuseio do cadeado. A empresa não se responsabiliza pela perda do cadeado, nem pela perda ou por danos aos objetos e materiais guardados no escaninho. Caso ocorram danos ou perda do cadeado, o responsável ou usuário maior de idade terá que pagar pela reposição.',
    '',
    'A empresa prestará o serviço de manutenção do escaninho e do cadeado sempre que for solicitada, no prazo máximo de 3 (três) dias. Essa solicitação deverá ser feita pelo responsável através do telefone 📱 (31) 97178-9900.',
    '',
    'PAGAMENTO (ANO LETIVO DE 2027):',
    'À vista (Pix, transferência ou depósito).',
    '',
    '• Pix: Chave celular 📱 (31) 97178-9900 – Daniela Sales.',
    '• Transferência ou depósito (Caixa Econômica Federal – CEF): Agência: 0089 | Conta: 000770697204-7 | Op: 1288 – Daniela Sales.',
    '',
    '⚠️ OBSERVAÇÃO IMPORTANTE:',
    'Após preencher este formulário e efetuar o pagamento, o comprovante deverá ser enviado através do WhatsApp do(a) aluno(a) ou responsável para o número 📱 (31) 97178-9900, informando o nome do aluno e do responsável, a fim de facilitar a identificação e a liberação da senha. A senha será liberada pelo WhatsApp do aluno ou responsável em até 3 dias após a confirmação do pagamento.',
    '',
    'Para quaisquer esclarecimentos que se fizerem necessários, favor entrar em contato através do WhatsApp 📱 (31) 97178-9900.',
    '',
    'LGPD: A empresa Mundo dos Escaninhos, de acordo com a Lei Geral de Proteção de Dados Pessoais 13.853/19 (LGPD), compromete-se a proteger e manter em sigilo todos os dados pessoais fornecidos aqui. Esclarece, ainda, que os dados pessoais são usados unicamente para fins da locação dos escaninhos nesta escola durante a vigência do ano letivo.',
  ].join('\n'),
  mensagemConfirmacao:
    'Cadastro recebido com sucesso! ⚠️ OBSERVAÇÃO IMPORTANTE: envie o comprovante de pagamento pelo WhatsApp (31) 97178-9900 informando o nome do aluno e do responsável para a liberação da senha em até 3 dias. Obrigado — Mundo dos Escaninhos.',
  nomePlanilhaRespostas: 'Mundo dos Escaninhos — Cadastros 2027 (Respostas)',

  // Altere para `false` se ainda não quiser oferecer pré-cadastro da Unidade Buritis no formulário
  incluirBuritis: true,

  // Ajuste conforme as opções reais aceitas pela empresa
  turnos: ['Manhã', 'Tarde', 'Integral'],
  formasPagamento: ['Pix', 'Transferência', 'Depósito'],
};

function criarFormularioMundoDosEscaninhos2027() {
  // 1. Cria o formulário com minimização de dados (LGPD: não coleta e-mail extra automaticamente)
  const form = FormApp.create(CONFIG.tituloFormulario);
  form.setDescription(CONFIG.descricaoFormulario);
  form.setConfirmationMessage(CONFIG.mensagemConfirmacao);
  form.setCollectEmail(false);
  form.setAllowResponseEdits(false);
  form.setLimitOneResponsePerUser(false);
  form.setProgressBar(true);

  // Validações reutilizáveis
  const validacaoAltura = FormApp.createTextValidation()
    .setHelpText('Digite a altura no formato m,cc usando vírgula e dois dígitos (exemplo: 1,55).')
    .requireTextMatchesPattern('^[0-2],[0-9]{2}$')
    .build();

  const validacaoCelular = FormApp.createTextValidation()
    .setHelpText('Informe um celular válido com DDD e no mínimo 11 números (ex.: (31) 99999-9999 ou 31999999999).')
    .requireTextMatchesPattern('^[\\s()+-]*([0-9][\\s()+-]*){11,}$')
    .build();

  // =========================================================================
  // SEÇÃO 1 — Escolha do Colégio
  // =========================================================================
  const qColegio = form
    .addMultipleChoiceItem()
    .setTitle('Colégio')
    .setHelpText('Selecione a instituição de ensino do aluno.')
    .setRequired(true);

  // =========================================================================
  // SEÇÃO 2 — Colégio Santo Antônio (Unidade Única -> direto para Setor)
  // =========================================================================
  const secSantoAntonio = form
    .addPageBreakItem()
    .setTitle('Colégio Santo Antônio — Setor Desejado')
    .setHelpText('O setor desejado será atendido conforme disponibilidade.');

  const qSetorSantoAntonio = form
    .addMultipleChoiceItem()
    .setTitle('Setor desejado (Colégio Santo Antônio)')
    .setRequired(true);

  // =========================================================================
  // SEÇÃO 3 — Colégio Batista Mineiro (Escolha da Unidade)
  // =========================================================================
  const secBatistaUnidade = form
    .addPageBreakItem()
    .setTitle('Colégio Batista Mineiro — Unidade')
    .setHelpText('Selecione a unidade em que o aluno estuda.');

  const qUnidadeBatista = form
    .addMultipleChoiceItem()
    .setTitle('Unidade (Colégio Batista Mineiro)')
    .setHelpText(
      CONFIG.incluirBuritis
        ? 'Unidade Buritis em implantação (pré-cadastro).'
        : 'Selecione a unidade do Colégio Batista Mineiro.'
    )
    .setRequired(true);

  // --- Seção 3.1: Batista - Unidade Floresta ---
  const secBatistaFloresta = form
    .addPageBreakItem()
    .setTitle('Batista Mineiro — Unidade Floresta (Setor Desejado)')
    .setHelpText('O setor desejado será atendido conforme disponibilidade.');

  const qSetorBatistaFloresta = form
    .addMultipleChoiceItem()
    .setTitle('Setor desejado (Batista - Unidade Floresta)')
    .setRequired(true);

  // --- Seção 3.2: Batista - Unidade Castelo ---
  const secBatistaCastelo = form
    .addPageBreakItem()
    .setTitle('Batista Mineiro — Unidade Castelo (Setor Desejado)')
    .setHelpText('O setor desejado será atendido conforme disponibilidade.');

  const qSetorBatistaCastelo = form
    .addMultipleChoiceItem()
    .setTitle('Setor desejado (Batista - Unidade Castelo)')
    .setRequired(true);

  // --- Seção 3.3: Batista - Unidade Nova Lima Belvedere ---
  const secBatistaBelvedere = form
    .addPageBreakItem()
    .setTitle('Batista Mineiro — Unidade Nova Lima Belvedere (Setor Desejado)')
    .setHelpText('O setor desejado será atendido conforme disponibilidade.');

  const qSetorBatistaBelvedere = form
    .addMultipleChoiceItem()
    .setTitle('Setor desejado (Batista - Unidade Nova Lima Belvedere)')
    .setRequired(true);

  // =========================================================================
  // SEÇÃO 4 — SESI (Escolha da Unidade)
  // =========================================================================
  const secSesiUnidade = form
    .addPageBreakItem()
    .setTitle('SESI — Unidade')
    .setHelpText('Selecione a unidade em que o aluno estuda.');

  const qUnidadeSesi = form
    .addMultipleChoiceItem()
    .setTitle('Unidade (SESI)')
    .setRequired(true);

  // --- Seção 4.1: SESI - Unidade São João Batista ---
  const secSesiSjb = form
    .addPageBreakItem()
    .setTitle('SESI — Unidade São João Batista (Setor Desejado)')
    .setHelpText('O setor desejado será atendido conforme disponibilidade.');

  const qSetorSesiSjb = form
    .addMultipleChoiceItem()
    .setTitle('Setor desejado (SESI - Unidade São João Batista)')
    .setRequired(true);

  // =========================================================================
  // SEÇÃO 5 — Dados do Aluno, Responsável, Pagamento e Autorização (final)
  // =========================================================================
  const secDados = form
    .addPageBreakItem()
    .setTitle('Dados do Aluno e do Responsável')
    .setHelpText('Preencha com atenção os dados para contato e identificação do escaninho.');

  form
    .addTextItem()
    .setTitle('Nome do Aluno')
    .setHelpText('Nome completo do aluno.')
    .setRequired(true);

  form
    .addTextItem()
    .setTitle('Altura do Aluno')
    .setHelpText('Informe no formato m,cc (ex.: 1,55). Usada apenas para ajudar a escolher uma fileira confortável.')
    .setValidation(validacaoAltura)
    .setRequired(true);

  form
    .addTextItem()
    .setTitle('Série')
    .setHelpText('Ex.: 7º ano A, 1º ano EM.')
    .setRequired(true);

  form
    .addMultipleChoiceItem()
    .setTitle('Turno')
    .setChoiceValues(CONFIG.turnos)
    .setRequired(true);

  form
    .addTextItem()
    .setTitle('Nome do Responsável')
    .setHelpText('Nome completo do responsável financeiro.')
    .setRequired(true);

  form
    .addTextItem()
    .setTitle('Celular do Responsável')
    .setHelpText('Com DDD — mínimo de 11 números (pode usar parênteses, espaço ou traço, ex.: (31) 99999-9999).')
    .setValidation(validacaoCelular)
    .setRequired(true);

  form
    .addMultipleChoiceItem()
    .setTitle('WhatsApp do Responsável')
    .setHelpText('Informe se o WhatsApp do responsável é o mesmo número do celular acima.')
    .setChoiceValues([
      'Mesmo número do celular do responsável',
      'Outro número (informar abaixo)',
    ])
    .setRequired(true);

  form
    .addTextItem()
    .setTitle('Outro WhatsApp do Responsável')
    .setHelpText('Preencha apenas se marcou "Outro número" acima. Com DDD, mínimo de 11 números (ex.: (31) 99999-9999).')
    .setValidation(validacaoCelular)
    .setRequired(false);

  form
    .addMultipleChoiceItem()
    .setTitle('WhatsApp do Aluno')
    .setHelpText('Informe se o aluno usa o WhatsApp do responsável ou possui WhatsApp próprio.')
    .setChoiceValues([
      'Mesmo número do responsável',
      'Possui WhatsApp próprio (informar abaixo)',
    ])
    .setRequired(true);

  form
    .addTextItem()
    .setTitle('Número do WhatsApp do Aluno')
    .setHelpText('Preencha apenas se o aluno possui WhatsApp próprio. Com DDD, mínimo de 11 números (ex.: (31) 99999-9999).')
    .setValidation(validacaoCelular)
    .setRequired(false);

  form
    .addMultipleChoiceItem()
    .setTitle('Forma de Pagamento')
    .setChoiceValues(CONFIG.formasPagamento)
    .setRequired(true);

  form
    .addCheckboxItem()
    .setTitle('Termo de Ciência e Autorização')
    .setChoiceValues([
      'Estou ciente das normas para instalação do escaninho e autorizo que seja concedido ao meu(minha) filho(a) informado(a) acima a utilização do escaninho escolar.',
    ])
    .setRequired(true);

  // =========================================================================
  // CONFIGURAÇÃO DOS DESVIOS ENTRE SEÇÕES (após todas as seções existirem)
  // =========================================================================
  // Obs.: Em Google Forms, `pageBreak.setGoToPage()` configura o destino ao final
  // da seção ANTERIOR àquela quebra; além disso, cada escolha de setor aponta
  // diretamente para `secDados`, garantindo desvio exato em todos os caminhos.

  qColegio.setChoices([
    qColegio.createChoice('Colégio Santo Antônio', secSantoAntonio),
    qColegio.createChoice('Colégio Batista Mineiro', secBatistaUnidade),
    qColegio.createChoice('SESI', secSesiUnidade),
  ]);

  qSetorSantoAntonio.setChoices([
    qSetorSantoAntonio.createChoice('Acima da Prefeitura', secDados),
    qSetorSantoAntonio.createChoice('Saída da Rua Alagoas', secDados),
  ]);

  const opcoesBatista = [
    qUnidadeBatista.createChoice('Unidade Floresta', secBatistaFloresta),
    qUnidadeBatista.createChoice('Unidade Castelo', secBatistaCastelo),
    qUnidadeBatista.createChoice('Unidade Nova Lima Belvedere', secBatistaBelvedere),
  ];
  if (CONFIG.incluirBuritis) {
    // Buritis ainda sem setores definidos -> pula direto para Dados do Aluno
    opcoesBatista.splice(2, 0, qUnidadeBatista.createChoice('Unidade Buritis', secDados));
  }
  qUnidadeBatista.setChoices(opcoesBatista);

  qSetorBatistaFloresta.setChoices([
    qSetorBatistaFloresta.createChoice('2º piso', secDados),
    qSetorBatistaFloresta.createChoice('1º piso', secDados),
    qSetorBatistaFloresta.createChoice('Prédio 2', secDados),
    qSetorBatistaFloresta.createChoice('Prédio 3', secDados),
  ]);

  qSetorBatistaCastelo.setChoices([
    qSetorBatistaCastelo.createChoice('1º piso', secDados),
    qSetorBatistaCastelo.createChoice('2º piso', secDados),
  ]);

  qSetorBatistaBelvedere.setChoices([
    qSetorBatistaBelvedere.createChoice('3º andar', secDados),
    qSetorBatistaBelvedere.createChoice('2º andar - lado esquerdo', secDados),
    qSetorBatistaBelvedere.createChoice('2º andar - lado direito', secDados),
  ]);

  qUnidadeSesi.setChoices([
    // São Paulo / ESNASP possui Setor Único -> pula direto para Dados do Aluno
    qUnidadeSesi.createChoice('Unidade São Paulo / ESNASP', secDados),
    qUnidadeSesi.createChoice('Unidade São João Batista', secSesiSjb),
  ]);

  qSetorSesiSjb.setChoices([
    qSetorSesiSjb.createChoice('1º piso', secDados),
    qSetorSesiSjb.createChoice('2º piso', secDados),
  ]);

  // Reforço nos encerramentos das seções de setor (setGoToPage na quebra seguinte)
  secBatistaUnidade.setGoToPage(secDados);    // após Santo Antônio -> Dados
  secBatistaCastelo.setGoToPage(secDados);    // após Batista Floresta -> Dados
  secBatistaBelvedere.setGoToPage(secDados);  // após Batista Castelo -> Dados
  secSesiUnidade.setGoToPage(secDados);       // após Batista Belvedere -> Dados

  // =========================================================================
  // CRIA E VINCULA AUTOMATICAMENTE A PLANILHA DO GOOGLE SHEETS
  // =========================================================================
  const planilha = SpreadsheetApp.create(CONFIG.nomePlanilhaRespostas);
  form.setDestination(FormApp.DestinationType.SPREADSHEET, planilha.getId());

  Logger.log('=======================================================');
  Logger.log('FORMULÁRIO E PLANILHA CRIADOS COM SUCESSO!');
  Logger.log('-------------------------------------------------------');
  Logger.log('Link para EDITAR o formulário: ' + form.getEditUrl());
  Logger.log('Link para ENVIAR AOS PAIS:     ' + form.getPublishedUrl());
  Logger.log('Link da PLANILHA de respostas: ' + planilha.getUrl());
  Logger.log('ID da Planilha (GOOGLE_SHEETS_SPREADSHEET_ID): ' + planilha.getId());
  Logger.log('=======================================================');
}
