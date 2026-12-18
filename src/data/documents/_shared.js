/**
 * Helpers compartilhados entre todos os módulos de documentos legais.
 *
 * Este arquivo centraliza:
 * - A factory function `field()` para criar definições de campo
 * - A função `pessoaFisicaFields()` que gera os campos padrão de pessoa física
 * - A função `parteQualificacaoText()` para qualificação formal das partes
 *
 * Todos os módulos de documentos importam daqui.
 */

/**
 * Cria uma definição de campo com padrões inteligentes.
 *
 * Campos extras para ajuda ao usuário leigo:
 *   - hint:               Explicação curta do campo
 *   - example:            Exemplo de preenchimento
 *   - whereFind:          Onde o usuário encontra essa informação
 *   - whyImportant:       Por que este dado é importante no documento
 *   - whatHappensIfEmpty:  O que acontece se o campo opcional não for preenchido
 */
export const field = (key, label, type, opts = {}) => ({
  key,
  label,
  type,
  required: opts.required ?? false,
  placeholder: opts.placeholder || "",
  example: opts.example || "",
  hint: opts.hint || "",
  whereFind: opts.whereFind || "",
  whyImportant: opts.whyImportant || "",
  whatHappensIfEmpty: opts.whatHappensIfEmpty || "",
  mask: opts.mask || null,
  options: opts.options || null,
  disableable: opts.disableable ?? !opts.required,
  visibleInVariants: opts.visibleInVariants || null, // null = todas as variantes
  dependsOn: opts.dependsOn || null,
  showIf: opts.showIf || null,
  personName: opts.personName || undefined,
});

/**
 * Gera os campos padrão para uma pessoa física (parte de contrato).
 *
 * @param {string} prefix - Prefixo dos campos (ex: "vendedor", "locador")
 * @param {string} papel  - Nome do papel para labels (ex: "Vendedor", "Locador")
 * @returns {Array} - Array de definições de campo
 */
export const pessoaFisicaFields = (prefix, papel) => [
  field(`${prefix}_nome`, `Nome Completo do ${papel}`, "text", {
    personName: true,
    required: true,
    placeholder: "Nome completo como no documento",
    example: "Maria da Silva Santos",
    hint: "Digite o nome completo, exatamente como aparece no RG ou CNH. Não use apelidos.",
    whereFind: "RG, CPF, CNH ou Certidão de Nascimento",
    whyImportant: "Ajuda a identificar as partes com clareza. Use a mesma grafia do documento apresentado para evitar divergências nos dados.",
  }),
  field(`${prefix}_cpf`, `CPF do ${papel}`, "cpf", {
    required: true,
    placeholder: "000.000.000-00",
    example: "123.456.789-00",
    hint: "O CPF tem 11 dígitos e será formatado automaticamente. Confira os números no documento da pessoa.",
    whereFind: "Cartão do CPF, CNH, ou consulte gratuitamente no site da Receita Federal (receita.fazenda.gov.br)",
    whyImportant: "Ajuda a distinguir pessoas com nomes parecidos e a conferir a identificação informada. A necessidade desse dado pode variar conforme o documento e o caso.",
    mask: "cpf",
  }),
  field(`${prefix}_rg`, `RG do ${papel}`, "text", {
    required: true,
    placeholder: "Ex.: 12.345.678-9 SSP/SP (RG ou CIN)",
    example: "12.345.678-9 SSP/SP",
    hint: "Informe o RG. Se a pessoa usa a nova Carteira de Identidade Nacional (CIN) ou é estrangeira, informe esse documento de identidade e o órgão/país emissor.",
    whereFind: "Na frente do documento de identidade; confira também o órgão emissor e o estado ou país.",
    whyImportant: "Complementa o CPF na identificação da parte e reduz ambiguidades na qualificação do contrato.",
    disableable: false,
  }),
  field(`${prefix}_nacionalidade`, `Nacionalidade do ${papel}`, "text", {
    required: false,
    placeholder: "Brasileiro(a)",
    example: "Brasileiro(a)",
    hint: "Na maioria das vezes será 'Brasileiro(a)'. Se a pessoa for estrangeira, coloque a nacionalidade dela.",
    whyImportant: "A nacionalidade é uma informação de qualificação padrão em contratos brasileiros.",
    whatHappensIfEmpty: "O documento será gerado sem mencionar a nacionalidade. Isso é normal e não afeta a validade.",
    disableable: true,
  }),
  field(`${prefix}_estado_civil`, `Estado Civil do ${papel}`, "select", {
    required: true,
    options: ["Solteiro(a)", "Casado(a)", "Divorciado(a)", "Viúvo(a)", "União Estável"],
    hint: "Selecione o estado civil atual. Em contratos de imóveis, se for casado(a), o cônjuge pode precisar assinar também.",
    whereFind: "Certidão de Nascimento (se solteiro) ou Certidão de Casamento (se casado/divorciado/viúvo)",
    whyImportant: "Em transações de imóveis e bens de alto valor, o estado civil pode exigir a participação do cônjuge no contrato.",
    whatHappensIfEmpty: "Selecione o estado civil atual conforme os documentos da pessoa. Se houver dúvida ou divergência documental, confirme antes de concluir o contrato.",
    disableable: false,
  }),
  field(`${prefix}_profissao`, `Profissão do ${papel}`, "text", {
    required: false,
    placeholder: "Sua profissão",
    example: "Comerciante",
    hint: "Pode ser qualquer atividade: Comerciante, Auxiliar Administrativo, Do Lar, Estudante, Aposentado(a), Autônomo(a), etc.",
    whyImportant: "É uma informação de qualificação pessoal, comum em contratos jurídicos.",
    whatHappensIfEmpty: "O documento será gerado sem mencionar a profissão. Isso é normal e aceito.",
    disableable: true,
  }),
  field(`${prefix}_endereco`, `Endereço Completo do ${papel}`, "text", {
    required: false,
    placeholder: "Rua, número, bairro",
    example: "Rua das Flores, 123, Centro",
    hint: "Endereço residencial com rua, número e bairro. Deve ser o mesmo do comprovante de residência.",
    whereFind: "Comprovante de residência: conta de luz, água, telefone ou correspondência bancária (dos últimos 3 meses)",
    whyImportant: "O endereço permite localizar a pessoa e é necessário em caso de notificações judiciais.",
    whatHappensIfEmpty: "O documento será gerado sem o endereço. Para contratos de alto valor, é recomendável informar.",
    disableable: true,
  }),
  field(`${prefix}_cidade`, `Cidade / UF do ${papel}`, "text", {
    required: false,
    placeholder: "Cidade, UF",
    example: "São Paulo, SP",
    hint: "Cidade e estado onde reside. Use a sigla do estado (SP, RJ, MG, etc.).",
    whatHappensIfEmpty: "O documento será gerado sem mencionar a cidade de residência.",
    disableable: true,
  }),
];

/**
 * Gera o parágrafo de qualificação de uma parte (pessoa física) para o corpo do documento.
 *
 * Sintaxe de qualificação formal pt-BR:
 *   PAPEL: Nome, [nacionalidade], [estado civil], [de profissão Profissão],
 *          [portador(a) do RG n.º XX e] inscrito(a) no CPF sob n.º XX,
 *          [residente e domiciliado(a) em Endereço, Cidade]
 *
 * Usa sintaxe {?, ...} para remover condicionalmente campos opcionais sem deixar
 * palavras órfãs no texto. "de profissão" é prefixo formal padrão em contratos br.
 *
 * @param {string} prefix - Prefixo dos campos (ex: "vendedor")
 * @param {string} rotulo - Rótulo no documento (ex: "VENDEDOR")
 * @returns {string} - Template do parágrafo com placeholders
 */
export const parteQualificacaoText = (prefix, rotulo) =>
  `${rotulo}: {${prefix}_nome}{?, , {${prefix}_nacionalidade}}{?, , {${prefix}_estado_civil}}{?, , de profissão {${prefix}_profissao}}{?, portador(a) do RG n.º {${prefix}_rg} e }inscrito(a) no CPF sob n.º {${prefix}_cpf}{?any, , residente e domiciliado(a) em {${prefix}_endereco?}, {${prefix}_cidade?}}`;

/**
 * Gera os campos padrão para uma pessoa física, repetidos para múltiplas partes.
 *
 * Os campos são indexados: {prefix}_0_nome, {prefix}_0_cpf, {prefix}_1_nome, etc.
 * A parte 0 exige nome, CPF, documento de identidade e estado civil. As partes
 * seguintes só são exigidas quando adicionadas ao formulário.
 *
 * @param {string} prefix - Prefixo dos campos (ex: "vendedor", "comprador")
 * @param {string} papel  - Nome do papel para labels (ex: "Vendedor", "Comprador")
 * @param {number} count  - Quantidade de partes (ex: 3)
 * @returns {Array} - Array de definições de campo
 */
export const pessoaFisicaFieldsRepeated = (prefix, papel, count) => {
  const result = [];
  for (let i = 0; i < count; i++) {
    const num = i + 1;
    const labelSuffix = count > 1 ? ` ${num}` : "";

    result.push(
      field(`${prefix}_${i}_nome`, `Nome Completo do ${papel}${labelSuffix}`, "text", {
        personName: true,
        required: i === 0,
        placeholder: "Nome completo como no documento",
        example: "Maria da Silva Santos",
        hint: "Digite o nome completo, exatamente como aparece no RG ou CNH. Não use apelidos.",
        whereFind: "RG, CPF, CNH ou Certidão de Nascimento",
        whyImportant:
          "Ajuda a identificar as partes com clareza. Use a mesma grafia do documento apresentado para evitar divergências nos dados.",
        disableable: i !== 0,
      }),
      field(`${prefix}_${i}_cpf`, `CPF do ${papel}${labelSuffix}`, "cpf", {
        required: i === 0,
        placeholder: "000.000.000-00",
        example: "123.456.789-00",
        hint: "O CPF tem 11 dígitos e será formatado automaticamente. Confira os números no documento da pessoa.",
        whereFind:
          "Cartão do CPF, CNH, ou consulte gratuitamente no site da Receita Federal (receita.fazenda.gov.br)",
        whyImportant:
          "Ajuda a distinguir pessoas com nomes parecidos e a conferir a identificação informada. A necessidade desse dado pode variar conforme o documento e o caso.",
        mask: "cpf",
        disableable: i !== 0,
        dependsOn: i === 0 ? null : `${prefix}_${i}_nome`,
      }),
      field(`${prefix}_${i}_rg`, `RG do ${papel}${labelSuffix}`, "text", {
        required: i === 0,
        placeholder: "Ex.: 12.345.678-9 SSP/SP (RG ou CIN)",
        example: "12.345.678-9 SSP/SP",
        hint: "Informe o RG. Se a pessoa usa a nova Carteira de Identidade Nacional (CIN) ou é estrangeira, informe esse documento de identidade e o órgão/país emissor.",
        whereFind:
          "Documento de identidade (carteira de identidade). O órgão emissor fica na frente do documento, geralmente 'SSP' seguido do estado.",
        whyImportant: "Complementa o CPF na identificação da parte e reduz ambiguidades na qualificação do contrato.",
        disableable: i !== 0,
        dependsOn: i === 0 ? null : `${prefix}_${i}_nome`,
      }),
      field(`${prefix}_${i}_nacionalidade`, `Nacionalidade do ${papel}${labelSuffix}`, "text", {
        required: false,
        placeholder: "Brasileiro(a)",
        example: "Brasileiro(a)",
        hint: "Na maioria das vezes será 'Brasileiro(a)'. Se a pessoa for estrangeira, coloque a nacionalidade dela.",
        whyImportant: "A nacionalidade é uma informação de qualificação padrão em contratos brasileiros.",
        whatHappensIfEmpty:
          "O documento será gerado sem mencionar a nacionalidade. Isso é normal e não afeta a validade.",
        disableable: true,
        dependsOn: i === 0 ? null : `${prefix}_${i}_nome`,
      }),
      field(`${prefix}_${i}_estado_civil`, `Estado Civil do ${papel}${labelSuffix}`, "select", {
        required: i === 0,
        options: ["Solteiro(a)", "Casado(a)", "Divorciado(a)", "Viúvo(a)", "União Estável"],
        hint: "Selecione o estado civil atual. Em contratos de imóveis, se for casado(a), o cônjuge pode precisar assinar também.",
        whereFind:
          "Certidão de Nascimento (se solteiro) ou Certidão de Casamento (se casado/divorciado/viúvo)",
        whyImportant:
          "Em transações de imóveis e bens de alto valor, o estado civil pode exigir a participação do cônjuge no contrato.",
        whatHappensIfEmpty:
          "Selecione o estado civil atual conforme os documentos da pessoa. Se houver dúvida ou divergência documental, confirme antes de concluir o contrato.",
        disableable: i !== 0,
        dependsOn: i === 0 ? null : `${prefix}_${i}_nome`,
      }),
      field(`${prefix}_${i}_profissao`, `Profissão do ${papel}${labelSuffix}`, "text", {
        required: false,
        placeholder: "Sua profissão",
        example: "Comerciante",
        hint: "Pode ser qualquer atividade: Comerciante, Auxiliar Administrativo, Do Lar, Estudante, Aposentado(a), Autônomo(a), etc.",
        whyImportant: "É uma informação de qualificação pessoal, comum em contratos jurídicos.",
        whatHappensIfEmpty:
          "O documento será gerado sem mencionar a profissão. Isso é normal e aceito.",
        disableable: true,
        dependsOn: i === 0 ? null : `${prefix}_${i}_nome`,
      }),
      field(`${prefix}_${i}_endereco`, `Endereço Completo do ${papel}${labelSuffix}`, "text", {
        required: false,
        placeholder: "Rua, número, bairro",
        example: "Rua das Flores, 123, Centro",
        hint: "Endereço residencial com rua, número e bairro. Deve ser o mesmo do comprovante de residência.",
        whereFind:
          "Comprovante de residência: conta de luz, água, telefone ou correspondência bancária (dos últimos 3 meses)",
        whyImportant: "O endereço permite localizar a pessoa e é necessário em caso de notificações judiciais.",
        whatHappensIfEmpty:
          "O documento será gerado sem o endereço. Para contratos de alto valor, é recomendável informar.",
        disableable: true,
        dependsOn: i === 0 ? null : `${prefix}_${i}_nome`,
      }),
      field(`${prefix}_${i}_cidade`, `Cidade / UF do ${papel}${labelSuffix}`, "text", {
        required: false,
        placeholder: "Cidade, UF",
        example: "São Paulo, SP",
        hint: "Cidade e estado onde reside. Use a sigla do estado (SP, RJ, MG, etc.).",
        whatHappensIfEmpty: "O documento será gerado sem mencionar a cidade de residência.",
        disableable: true,
        dependsOn: i === 0 ? null : `${prefix}_${i}_nome`,
      })
    );
  }
  return result;
};

/**
 * Gera o parágrafo de qualificação para múltiplas partes, unidas por " — E — ".
 *
 * Exemplo de saída para 2 vendedores:
 *   VENDEDORES: {vendedor_0_nome}... — E — {vendedor_1_nome}...
 *
 * @param {string} prefix - Prefixo dos campos (ex: "vendedor")
 * @param {string} rotulo - Rótulo no documento (ex: "VENDEDORES")
 * @param {number} count  - Quantidade de partes (ex: 3)
 * @returns {string} - Template do parágrafo com placeholders
 */
export const parteQualificacaoTextRepeated = (prefix, rotulo, count) => {
  const parts = [];
  for (let i = 0; i < count; i++) {
    parts.push(
      `{${prefix}_${i}_nome}{?, , {${prefix}_${i}_nacionalidade}}{?, , {${prefix}_${i}_estado_civil}}{?, , de profissão {${prefix}_${i}_profissao}}{?, portador(a) do RG n.º {${prefix}_${i}_rg} e }inscrito(a) no CPF sob n.º {${prefix}_${i}_cpf}{?any, , residente e domiciliado(a) em {${prefix}_${i}_endereco?}, {${prefix}_${i}_cidade?}}`
    );
  }
  return `${rotulo}: ${parts.join(" \u2014 E \u2014 ")}`;
};
