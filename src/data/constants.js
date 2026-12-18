/**
 * ============================================
 * KRIOU DOCS - Application Constants
 * ============================================
 * Centralized data definitions for templates,
 * document types, steps, and static content.
 */

// ─── Resume Templates Configuration ───
export const RESUME_TEMPLATES = [
  {
    id: "executivo",
    name: "Executivo",
    desc: "Clean e sofisticado",
    color: "#304840",
    accent: "#A2B5A8",
    tag: "Popular",
    spec: {
      target: "Profissionais seniores e executivos",
      bestFor: ["Cargo de gerência", "Diretoria", "Área corporativa"],
      sections: ["Objetivo", "Experiência", "Formação", "Habilidades", "Idiomas"],
      tips: ["Foque em resultados mensuráveis", "Destaque liderança", "Use números"],
      colorMeaning: "Verde profundo transmite confiança e sobriedade",
    },
  },
  {
    id: "criativo",
    name: "Criativo",
    desc: "Moderno e ousado",
    color: "#515067",
    accent: "#B69B8B",
    tag: "Novo",
    spec: {
      target: "Profissionais criativos e designers",
      bestFor: ["Agência de publicidade", "Design", "Marketing criativo"],
      sections: ["Objetivo", "Portfólio", "Experiência", "Formação", "Habilidades"],
      tips: ["Use sua experiência criativa", "Inclua links de portfólio", "Seja visual"],
      colorMeaning: "Violeta acinzentado traz personalidade sem tirar a leitura do foco",
    },
  },
  {
    id: "classico",
    name: "Clássico",
    desc: "Formal e elegante",
    color: "#443F36",
    accent: "#B79C69",
    tag: null,
    spec: {
      target: "Áreas tradicionais e formais",
      bestFor: ["Advocacia", "Finanças", "Medicina", "Contabilidade"],
      sections: ["Objetivo", "Experiência", "Formação", "Idiomas", "Extras"],
      tips: ["Evite cores vibrantes", "Formato conservador", "Sem firulas"],
      colorMeaning: "Tons terrosos discretos reforçam tradição e clareza",
    },
  },
  {
    id: "tech",
    name: "Tech",
    desc: "Minimalista e moderno",
    color: "#315957",
    accent: "#8BB0A5",
    tag: "Novo",
    spec: {
      target: "Profissionais de TI e tecnologia",
      bestFor: ["Desenvolvimento", "DevOps", "Data Science", "Produto"],
      sections: ["Objetivo", "Experiência", "Formação", "Habilidades técnicas", "Idiomas"],
      tips: ["Liste tecnologias específicas", "GitHub/LinkedIn é essencial", "Seja técnico"],
      colorMeaning: "Verde mineral sugere inovação com leitura profissional",
    },
  },
  {
    id: "primeiro-emprego",
    name: "Primeiro Emprego",
    desc: "Destaca formação",
    color: "#754D48",
    accent: "#F4EDE6",
    tag: null,
    spec: {
      target: "Recém-formados e candidatos iniciantes",
      bestFor: ["Estágio", "Jovem aprendiz", "Primeiro emprego", "Trainee"],
      sections: ["Objetivo", "Formação", "Cursos extras", "Idiomas", "Experiência"],
      tips: ["Formação em destaque", "Inclua cursos livres", "Voluntariado conta"],
      colorMeaning: "Terracota suave transmite energia sem competir com o conteúdo",
    },
  },
  {
    id: "minimalista",
    name: "Minimalista",
    desc: "Simples e objetivo",
    color: "#4C5851",
    accent: "#ADB7B0",
    tag: null,
    spec: {
      target: "Profissionais que valorizam clareza",
      bestFor: ["Consultoria", "Freelance", "Qualquer área", "Mudança de carreira"],
      sections: ["Objetivo", "Experiência", "Formação", "Habilidades"],
      tips: ["Pouco texto, muito impacto", "Sem cores desnecessárias", "Foco no conteúdo"],
      colorMeaning: "Cinza sálvia mantém o currículo objetivo e legível",
    },
  },
  {
    id: "corporativo",
    name: "Corporativo",
    desc: "Profissional e tradicional",
    color: "#34495A",
    accent: "#92AFC0",
    tag: "Popular",
    spec: {
      target: "Empresas grande porte e multinacionais",
      bestFor: ["Bancos", "Consultorias", "Big 4", "Corporações"],
      sections: ["Objetivo", "Experiência", "Formação", "Habilidades", "Idiomas", "Extras"],
      tips: ["Formato ATS-friendly", "Palavras-chave da área", "Seja conciso"],
      colorMeaning: "Azul ardósia mantém um tom corporativo e estável",
    },
  },
  {
    id: "moderno",
    name: "Moderno",
    desc: "Design contemporâneo",
    color: "#4D4658",
    accent: "#AB9EBB",
    tag: "Novo",
    spec: {
      target: "Profissionais modernas e startups",
      bestFor: [" Startups", "Tech", "Digital", "Produtos digitais"],
      sections: ["Objetivo", "Experiência", "Formação", "Habilidades", "Projetos"],
      tips: ["Acentos visuais funcionam", "Inclua projetos", "Mostre personalidade"],
      colorMeaning: "Violeta mineral traz um detalhe moderno e discreto",
    },
  },
  {
    id: "elegante",
    name: "Elegante",
    desc: "Sofisticado e refinado",
    color: "#292B28",
    accent: "#B9A77C",
    tag: null,
    spec: {
      target: "Posições de prestígio e requinte",
      bestFor: ["Alta gestão", "Fashion", "Luxo", "Eventos"],
      sections: ["Objetivo", "Experiência", "Formação", "Idiomas", "Extras"],
      tips: ["Minimalismo elegante", "Qualidade acima da quantidade", "Detalhes importam"],
      colorMeaning: "Grafite e bronze mantêm o acabamento discreto e refinado",
    },
  },
  {
    id: "startup",
    name: "Startup",
    desc: "Vibrante e inovador",
    color: "#79574A",
    accent: "#C9A77A",
    tag: "Novo",
    spec: {
      target: "Ambientes dinâmicos e inovadores",
      bestFor: [" Startups", "Vagas remotas", "Digital nomad", "Gig economy"],
      sections: ["Objetivo", "Projetos", "Experiência", "Habilidades", "Idiomas"],
      tips: ["Foque em adaptação", "Mostre iniciativa", "Flexibilidade é chave"],
      colorMeaning: "Barro e bronze trazem calor sem reduzir o contraste",
    },
  },
];

// ─── Document Types (Coming Soon) ───
export const DOC_TYPES = [
  { id: "compra-venda", name: "Compra e Venda", icon: "FileText", available: false },
  { id: "aluguel", name: "Contrato de Aluguel", icon: "Home", available: false },
  { id: "procuracao", name: "Procuração", icon: "Shield", available: false },
  { id: "doacao", name: "Doação", icon: "Award", available: false },
  { id: "declaracao-residencia", name: "Decl. Residência", icon: "Home", available: false },
  { id: "uniao-estavel", name: "União Estável", icon: "User", available: false },
  { id: "oficio", name: "Ofício", icon: "FileText", available: false },
  { id: "parceria", name: "Contrato Parceria", icon: "Briefcase", available: false },
];

// ─── Wizard Steps Definition ───
export const STEPS = [
  { label: "Dados Pessoais", icon: "User", key: "personal" },
  { label: "Objetivo", icon: "Star", key: "objective" },
  { label: "Experiência", icon: "Briefcase", key: "experience" },
  { label: "Formação", icon: "GraduationCap", key: "education" },
  { label: "Habilidades", icon: "Star", key: "skills" },
  { label: "Idiomas", icon: "Globe", key: "languages" },
  { label: "Extras", icon: "Award", key: "extras" },
];

// ─── Step Descriptions ───
export const STEP_DESCRIPTIONS = {
  0: "Informações básicas de identificação",
  1: "Descreva seu objetivo profissional",
  2: "Seu histórico profissional",
  3: "Formação acadêmica",
  4: "Competências técnicas e comportamentais",
  5: "Proficiência em idiomas",
  6: "Cursos, certificações e mais",
};

// ─── Pre-defined Skills Options ───
export const SKILLS_OPTIONS = [
  // Habilidades Básicas / Escritório
  "Pacote Office (Word, Excel, PowerPoint)", "Digitação", "Atendimento ao Cliente",
  "Organização de Arquivos", "Rotinas Administrativas", "Recepcionista",
  "Telemarketing", "Vendas", "Caixa", "Estoque",
  // Técnicas
  "JavaScript", "TypeScript", "React", "Node.js", "Python", "SQL", "Git",
  "Figma", "Tailwind CSS", "Docker", "AWS", "MongoDB", "GraphQL", "Next.js",
  "Excel Avançado", "Power BI",
  // Comportamentais
  "Comunicação", "Liderança", "Trabalho em Equipe", "Resolução de Problemas",
  "Gestão de Projetos", "Pró-atividade", "Pontualidade", "Responsabilidade",
  "Facilidade de Aprendizado", "Trabalho sob Pressão",
  // Idiomas / Gestão
  "Inglês", "Espanhol", "Scrum", "Design Thinking",
];

// ─── Language Levels ───
export const LANGUAGE_LEVELS = [
  "Básico",
  "Intermediário",
  "Avançado",
  "Fluente",
  "Nativo",
];

// ─── Education Status Options ───
export const EDUCATION_STATUS = [
  "Completo",
  "Cursando",
  "Trancado",
  "Incompleto",
];

// ─── Field Hints para o Currículo (ajudas para usuários leigos) ───
export const FIELD_HINTS = {
  // ETAPA 1: Dados Pessoais
  nome: {
    placeholder: "Seu nome completo",
    hint: "Use o nome que aparece nos seus documentos (RG, CPF)",
    example: "João da Silva",
    whereFind: "Nos seus documentos de identidade",
    optional: false,
  },
  email: {
    placeholder: "seu@email.com",
    hint: "Endereço de e-mail que você usa com frequência",
    example: "joao@email.com",
    whereFind: "Pode ser Gmail, Outlook, Yahoo, etc.",
    optional: false,
  },
  telefone: {
    placeholder: "(11) 99999-9999",
    hint: "Número de telefone com DDD para contato",
    example: "(11) 98765-4321",
    whereFind: "No seu celular",
    optional: false,
  },
  cidade: {
    placeholder: "São Paulo, SP",
    hint: "Cidade e estado onde você mora",
    example: "Rio de Janeiro, RJ",
    optional: true,
    skipLabel: "Não tenho / Prefiro não informar",
  },
  linkedin: {
    placeholder: "linkedin.com/in/seu-perfil",
    hint: "Link do seu perfil no LinkedIn (opcional)",
    example: "linkedin.com/in/joao-silva",
    whereFind: "LinkedIn > Perfil > URL do perfil",
    optional: true,
    skipLabel: "Não tenho LinkedIn",
    helpLink: "https://www.linkedin.com/help/linkedin/answer/63",
  },

  // ETAPA 2: Objetivo
  objetivo: {
    placeholder: "Busco minha primeira oportunidade de trabalho...",
    hint: "O que você quer fazer na sua carreira? Uma frase que mostre seus objetivos",
    whatIs: "Objetivo profissional é uma frase curta que mostra o que você busca e oferece",
    examples: {
      basic: "Busco minha primeira oportunidade de trabalho. Sou comunicativo e aprendo rápido.",
      medium: "Procuro uma posição na área de vendas onde posso desenvolver minhas habilidades de comunicação.",
      advanced: "Desenvolvedor Full Stack com 3 anos de experiência, buscando posição de liderança técnica em empresa de tecnologia.",
    },
    optional: false,
  },

  // ETAPA 3: Experiência
  experiencia_empresa: {
    placeholder: "Nome da empresa ou 'Freelancer'",
    hint: "Onde você trabalhou. Se nunca trabalhou formalmente, pode usar trabalho informal.",
    examples: [
      "Empresa XYZ (trabalho formal)",
      "Freelancer (trabalhos por conta própria)",
      "Bico / Serviços pontuais",
      "Trabalho voluntário",
      "Projeto pessoal",
    ],
    whatIfNeverWorked: "Se você nunca trabalhou formalmente, pode incluir: trabalhos informais, projetos pessoais, freelâncias, ou trabalho voluntário.",
    optional: true,
    skipLabel: "Não tenho experiência profissional",
  },
  experiencia_cargo: {
    placeholder: "Seu cargo ou função",
    hint: "Qual era o seu cargo ou o que você fazia?",
    examples: [
      "Auxiliar administrativo",
      "Atendente",
      "Desenvolvedor web",
      "Estagiário",
      "Autônomo",
    ],
    optional: false,
  },
  experiencia_periodo: {
    placeholder: "Jan 2022 - Atual",
    hint: "Quando você trabalhou lá (mês/ano início - fim)",
    example: "Mar 2023 - Dez 2023",
    whereFind: "Na carteira de trabalho ou contratos",
    optional: true,
    skipLabel: "Não lembro as datas",
  },
  experiencia_descricao: {
    placeholder: "O que você fazia no dia a dia?",
    hint: "Liste suas principais atividades e conquistas",
    examples: {
      basic: "Atendia clientes, organizava documentos, auxiliava no departamento",
      medium: "Realizava atendimento ao cliente, gerenciava agenda, organizava arquivos",
      advanced: "Desenvolvi API RESTful com Node.js, reduzi tempo de carregamento em 40%, liderei equipe de 3 desenvolvedores",
    },
    tip: "Use verbos de ação: realizei, coordenei, desenvolvi, etc.",
    optional: true,
  },

  // ETAPA 4: Formação
  formacao_curso: {
    placeholder: "Nome do curso",
    hint: "Graduação, técnico, curso livre...",
    examples: [
      "Administração - Universidade São Paulo",
      "Técnico em Informática - ETEC",
      "Curso de Python - Udemy (40h)",
      "Ensino Médio - Escola Estadual",
    ],
    whatIfStudying: "Se ainda está estudando, marque 'Cursando' no status",
    optional: true,
  },
  formacao_instituicao: {
    placeholder: "Universidade / Escola",
    hint: "Onde você estudou",
    example: "Universidade Federal de São Paulo",
    optional: true,
  },

  // ETAPA 5: Habilidades
  habilidades: {
    hint: "O que você sabe fazer bem?",
    whatIs: "Suas competências técnicas e comportamentais",
    categories: {
      tecnicas: "Habilidades técnicas (programação, idiomas, softwares)",
      comportamentais: "Habilidades comportamentais (comunicação, trabalho em equipe)",
      basic: "Se não tem experiência: Office, digitação, atendimento básico",
    },
    tip: "Selecione no máximo 10 habilidades mais relevantes",
  },

  // ETAPA 6: Idiomas
  idiomas: {
    nivel: {
      basic: "Básico - Sei o básico, preciso de dicionário",
      intermediario: "Intermediário - Me viro bem, mas não sou fluente",
      avançado: "Avançado - Falo com confiança",
      fluente: "Fluente - Falo perfeitamente",
      nativo: "Nativo - Minha língua mater",
    },
    tip: "Seja honesto ao avaliar seu nível. Empresas podem testar.",
  },

  // ETAPA 7: Extras
  extras: {
    placeholder: "Cursos, certificações, projetos...",
    hint: "O que mais agrega ao seu currículo?",
    examples: [
      "Curso de Excel Avançado - 40h (2024)",
      "Curso de Informática Básica (Windows, Word, Excel)",
      "Curso de Atendimento ao Cliente - 20h",
      "Curso de Administração e Rotinas de Escritório",
      "Certificação Google Analytics",
      "Curso de Vendas e Negociação",
      "Curso de Auxiliar Administrativo",
      "Projeto pessoal: App de tarefas (GitHub)",
      "Trabalho voluntário - ONG local",
      "Palestra sobre tecnologia (2023)",
    ],
    whatIsRelevant: "Qualquer curso, certificação ou atividade que mostre suas habilidades e interesses",
  },
};

// ─── Objective Suggestions ───
export const PRICING_PLANS = [
  {
    id: "avulso",
    name: "Avulso",
    price: "R$ 9,90",
    sub: "por documento",
    features: [
      "1 download PDF",
      "Edição por 30 dias",
      "Envio via WhatsApp",
      "Suporte por e-mail",
    ],
    highlight: false,
  },
  {
    id: "mensal",
    name: "Mensal",
    price: "R$ 19,90",
    sub: "/mês",
    features: [
      "Documentos ilimitados",
      "Todos os modelos",
      "Edição ilimitada",
      "Suporte prioritário",
    ],
    highlight: true,
  },
  {
    id: "empresarial",
    name: "Empresarial",
    price: "R$ 49,90",
    sub: "/mês",
    features: [
      "Múltiplos usuários",
      "Branding customizado",
      "API de geração",
      "Suporte dedicado",
    ],
    highlight: false,
  },
];

// ─── Payment Methods ───
export const PAYMENT_METHODS = [
  { id: "pix", label: "PIX", desc: "Pagamento instantâneo", badge: "Recomendado", icon: "⚡" },
  { id: "card", label: "Cartão de Crédito", desc: "Visa, Master, Elo", badge: null, icon: "💳" },
  { id: "boleto", label: "Boleto Bancário", desc: "Compensação em 1-2 dias", badge: null, icon: "📄" },
];

// ─── Initial Form Data ───
export const INITIAL_FORM_DATA = {
  nome: "",
  email: "",
  telefone: "",
  cidade: "",
  linkedin: "",
  objetivo: "",
  experiencias: [{ empresa: "", cargo: "", periodo: "", descricao: "" }],
  formacoes: [{ instituicao: "", curso: "", periodo: "", status: "Completo" }],
  habilidades: [],
  idiomas: [{ idioma: "Português", nivel: "Nativo" }],
  cursos: "",
};

export const INITIAL_LEGAL_FORM_DATA = {};

// ─── Document Types - Contratos Jurídicos ───
// Agora usa o sistema de legalDocuments.js para dados completos.
// Este array mantém compatibilidade com componentes que usam LEGAL_DOCUMENT_TYPES.
import { LEGAL_DOCUMENTS } from "./legalDocuments";

export const LEGAL_DOCUMENT_TYPES = LEGAL_DOCUMENTS.map((doc) => ({
  id: doc.id,
  name: doc.name,
  description: doc.description,
  icon: doc.icon,
  available: doc.available,
  variants: doc.variants,
  defaultVariant: doc.defaultVariant,
}));

// ─── Wizard Steps para Contratos ───
export const LEGAL_DOCUMENT_STEPS = [
  { label: "Tipo de Documento", key: "type" },
  { label: "Partes Envolvidas", key: "parties" },
  { label: "Detalhes", key: "details" },
  { label: "Revisão", key: "review" },
];
