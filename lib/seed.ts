import { blank, categories, emptyLesson, type Content } from "./model";
const list = [
  [
    "nr-35",
    "NR-35 – Trabalho em altura",
    0,
    "8 h",
    "Reconheça os temas que fazem parte do planejamento de atividades em altura e da gestão de riscos.",
    "Online",
    "open",
    "Planejamento da atividade",
    "Documentação da equipe",
  ],
  [
    "nr-10",
    "NR-10 – Segurança em eletricidade",
    0,
    "40 h",
    "Conheça a organização dos treinamentos sobre instalações e serviços em eletricidade.",
    "Online",
    "open",
    "Organização do treinamento",
    "Registro da capacitação",
  ],
  [
    "nr-06",
    "NR-06 – Equipamentos de proteção individual",
    0,
    "4 h",
    "Entenda como organizar os registros de entrega, uso e acompanhamento dos EPIs na empresa.",
    "Online",
    "open",
    "Identificação dos equipamentos",
    "Histórico de entregas",
  ],
  [
    "primeiros-socorros",
    "Primeiros socorros",
    1,
    "8 h",
    "Conheça a estrutura de um curso de primeiros socorros e a preparação para a etapa presencial.",
    "Semipresencial",
    "request",
    "Organização da turma",
    "Encontro presencial",
  ],
  [
    "brigada",
    "Prevenção e combate a incêndios",
    1,
    "8 h",
    "Formação para equipes de empresas com atividades práticas planejadas para o local de trabalho.",
    "Presencial",
    "group",
    "Organização da brigada",
    "Encontro da equipe",
  ],
  [
    "projetos",
    "Leitura de projetos de engenharia",
    2,
    "12 h",
    "Familiarize-se com as partes de um projeto técnico, suas legendas, escalas e revisões.",
    "Online",
    "open",
    "Leitura de legendas",
    "Controle de revisões",
  ],
  [
    "comunicacao",
    "Comunicação de riscos",
    1,
    "2 h",
    "Organize diálogos com a equipe e acompanhe as dúvidas sobre prevenção no ambiente de trabalho.",
    "Online",
    "open",
    "Diálogo com a equipe",
    "Registro de dúvidas",
  ],
  [
    "empilhadeiras",
    "Operação de empilhadeiras",
    3,
    "16 h",
    "Conheça a estrutura da formação para operadores e solicite uma turma prática na sua empresa.",
    "Presencial",
    "group",
    "Conhecendo a turma",
    "Prática supervisionada",
  ],
  [
    "inspecoes",
    "Rotinas de inspeção",
    3,
    "6 h",
    "Aprenda a organizar um roteiro de inspeção e registrar as ações acompanhadas pela equipe.",
    "Online",
    "request",
    "Roteiro de inspeção",
    "Controle de ações",
  ],
] as const;
export const seed = list.map(
  ([slug, title, cat, duration, summary, mode, access, a, b], i) => {
    const content: Content = {
      ...blank,
      title,
      category: categories[cat],
      cover: "/fotos/" + i + ".webp",
      duration,
      summary,
      mode,
      access,
      demo: true,
      exams:
        i === 0
          ? [
              {
                id: "intro",
                title: "Organizando o estudo",
                module: "Introdução",
                pass: 70,
                limit: 0,
                questions: [
                  {
                    id: "atividade",
                    kind: "choice",
                    prompt:
                      "Depois de abrir o guia de estudos, o que a aula de planejamento propõe?",
                    options: [
                      "Anotar uma dúvida para a equipe pedagógica.",
                      "Solicitar o certificado imediatamente.",
                      "Pular as atividades de reflexão.",
                    ],
                    correct: 0,
                  },
                ],
              },
              {
                id: "final",
                title: "Registros e acompanhamento",
                module: "",
                pass: 70,
                limit: 0,
                questions: [
                  {
                    id: "registro",
                    kind: "choice",
                    prompt:
                      "Qual informação ajuda a equipe a localizar os registros de treinamento?",
                    options: [
                      "A cor da capa do curso.",
                      "O local de armazenamento e o nome do responsável.",
                    ],
                    correct: 1,
                  },
                  {
                    id: "melhorias",
                    kind: "essay",
                    prompt:
                      "Pense na documentação da sua equipe. Proponha duas melhorias para organizar os registros e explique como elas ajudariam no dia a dia.",
                    options: [],
                    rubric:
                      "Considere a pertinência das duas propostas e a justificativa de cada uma. Atribua até 50 pontos por proposta justificada.",
                  },
                ],
              },
            ]
          : [],
      audience: "Profissionais e equipes que desejam conhecer o tema.",
      requirements:
        mode === "Online"
          ? "Sem pré-requisitos para a demonstração."
          : "Local e datas da prática a combinar com a escola.",
      practical: mode !== "Online",
      cert:
        i === 6
          ? "Permite testar a solicitação de certificado, sem valor oficial."
          : "Este exemplo não emite certificado.",
      allowCert: i === 6,
      lessons: ["Boas-vindas ao curso", a, b, "Revisão e próximos passos"].map(
        (s, j) => ({
          ...emptyLesson(
            "aula-" + (j + 1),
            j < 2 ? "Introdução" : "Acompanhamento",
          ),
          title: s,
          video: j === 0 ? "intro" : "",
          vtt: j === 0 ? "sub" : "",
          pdf: j === 1 ? "guia" : "",
          body: [
            "Nesta demonstração de “" +
              title +
              "”, você vai conhecer a sala de aula da EPREST. Assista à apresentação e percorra os módulos. Ao terminar cada etapa, selecione “Concluir aula”. O portal salva seu progresso na sua conta.",
            "Objetivo da atividade\n\nReúna o que você já sabe sobre " +
              a.toLowerCase() +
              ". Abra o guia de estudos e anote uma dúvida que você gostaria de esclarecer com a equipe pedagógica.\n\nEste é um material de teste do portal, sem orientações para executar atividades de risco.",
            "Atividade de reflexão\n\nPense em como sua equipe organiza o tema “" +
              b +
              "”. Quem é responsável pelo registro? Onde as informações ficam disponíveis? Liste duas melhorias e use o canal de dúvidas para compartilhar uma pergunta.",
            "Confira se você percorreu as aulas do curso. Se precisar revisar uma etapa, escolha a aula na lista de módulos. Ao finalizar, veja o resultado em Meus cursos.\n\nEsta demonstração testa o sistema de acompanhamento. Ela não habilita o aluno para atividades profissionais.",
          ][j],
        }),
      ),
    };
    return { slug, content };
  },
);
