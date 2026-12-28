import type { PublicSettings, OwnerConfig, Tag, Identity } from "./shared";
import { z } from "zod";
export const categories = [
  "Normas regulamentadoras",
  "Segurança do trabalho",
  "Engenharia",
  "Profissionalizantes",
];
export const modes = ["Online", "Semipresencial", "Presencial"];
export const roleLabels = { student: "Aluno", admin: "Admin", owner: "Owner" };
export type Role = keyof typeof roleLabels;
export type User = {
  id: string;
  name: string;
  email: string;
  role: Role;
  blocked?: boolean;
  demo: boolean;
};
const asset = z.string().regex(/^(?:[a-zA-Z0-9_-]{1,80})?$/);
const lesson = z.object({
  id: asset.min(1),
  module: z.string().max(120),
  title: z.string().max(150),
  body: z.string().max(50000),
  video: asset,
  pdf: asset,
  book: z.string().uuid().optional(),
  origin: z
    .object({
      retired: z.boolean().optional(),
      local: z.boolean().optional(),
      collection: z.string().uuid(),
      slot: z.string().uuid(),
      moduleId: z.string().uuid(),
      revision: z.number().int().positive(),
      title: z.string().max(150),
      module: z.string().max(120),
    })
    .optional(),
  vtt: asset,
  required: z.boolean(),
});
const questionSchema = z.object({
  id: asset.min(1),
  prompt: z.string().max(2400),
  kind: z.enum(["choice", "essay"]),
  options: z.array(z.string().max(600)).max(8),
  correct: z.number().int().min(0).max(7).optional(),
  rubric: z.string().max(2000).optional(),
});
const examSchema = z.object({
  id: asset.min(1),
  title: z.string().max(150),
  module: z.string().max(120),
  pass: z.number().int().min(1).max(100),
  limit: z.number().int().min(0).max(30),
  questions: z.array(questionSchema).max(40),
});
export type Exam = z.infer<typeof examSchema>;
export type Question = z.infer<typeof questionSchema>;
export type Attempt = {
  id: string;
  enrollment: string;
  exam: string;
  seq: number;
  answers: (number | string)[];
  marks: (number | null)[];
  score: number | null;
  passed: boolean | null;
  feedback: string;
  created: string;
  reviewed: string | null;
};
export const courseSchema = z.object({
  title: z.string().trim().max(120),
  category: z.enum(categories as [string, ...string[]]),
  cover: z.string().regex(/^(?:\/fotos\/[0-8]\.webp|\/arquivo\/[a-z0-9-]+)$/),
  summary: z.string().max(1200),
  audience: z.string().max(600),
  requirements: z.string().max(500),
  duration: z.string().max(30),
  language: z.string().max(40),
  mode: z.enum(modes as [string, ...string[]]),
  access: z.enum(["open", "request", "group"]),
  exams: z.array(examSchema).max(60).default([]),
  tags: z.array(asset.min(1)).max(25).default([]),
  review: z.boolean(),
  practical: z.boolean(),
  lessons: z.array(lesson).max(240),
  demo: z.boolean(),
});
export type Lesson = z.infer<typeof lesson>;
export type Content = z.infer<typeof courseSchema>;
export type Course = Content & {
  id: string;
  slug: string;
  version: number;
  archived: boolean;
  editing?: boolean;
  revision?: number;
};
export type Tracking = { done: boolean; position: number; stamp: number };
export type Enroll = {
  id: string;
  uid: string;
  cid: string;
  version: number;
  status: "pending" | "active" | "suspended" | "declined";
  progress: Record<string, Tracking>;
  last: string;
  updated: string;
  completed: string | null;
  evidence: string;
  course: Course;
  attempts: Attempt[];
  person?: User;
  reason: string;
};
export type Ticket = {
  id: string;
  uid: string;
  name: string;
  email: string;
  kind: string;
  subject: string;
  message: string;
  answer: string;
  created: string;
  status: string;
  enrollment?: string;
  hasdata?: boolean;
};
export function historyFor(e: Enroll, x: Exam) {
  return (e.attempts ?? []).filter((a) => a.exam === x.id);
}
export function passed(e: Enroll, x: Exam) {
  return historyFor(e, x).some((a) => a.passed);
}
export function examsPassed(e: Enroll) {
  return (e.course.exams ?? []).every((x) => passed(e, x));
}
export function examState(e: Enroll, x: Exam) {
  const list = historyFor(e, x);
  if (passed(e, x)) return "Aprovado";
  if (list.some((a) => a.score === null)) return "Em correção";
  if (x.limit && list.length >= x.limit) return "Tentativas esgotadas";
  if (
    e.status !== "active" ||
    e.completed ||
    e.course.lessons.some(
      (l) =>
        l.required &&
        (!x.module || l.module === x.module) &&
        !e.progress[l.id]?.done,
    )
  )
    return "Aguardando aulas";
  if (!x.module && e.course.exams.some((t) => t.module && !passed(e, t)))
    return "Aguardando provas dos módulos";
  return list.length ? "Tentar novamente" : "Disponível";
}
export function ready(e: Enroll, x: Exam) {
  return ["Disponível", "Tentar novamente"].includes(examState(e, x));
}
export function examLink(e: Enroll, x: Exam) {
  return "/portal/provas/" + e.id + "/" + x.id;
}
export function tally(e: Enroll) {
  const main = e.course.lessons.filter((l) => l.required);
  const done = main.filter((l) => e.progress[l.id]?.done).length;
  const pct = !main.length
    ? 0
    : done === main.length
      ? 100
      : Math.min(99, Math.round((100 * done) / main.length));
  const state =
    e.status === "pending"
      ? "Aguardando liberação"
      : e.status === "declined"
        ? "Pedido recusado"
        : e.status === "suspended"
          ? "Suspenso"
          : e.completed
            ? "Concluído"
            : pct === 100
              ? examsPassed(e)
                ? "Validação pendente"
                : e.attempts?.some((a) => a.score === null)
                  ? "Em correção"
                  : "Prova pendente"
              : e.last || done
                ? "Em andamento"
                : "Não iniciado";
  return { done, total: main.length, pct, state };
}
export function canFinish(e: Enroll) {
  return (
    e.status === "active" &&
    tally(e).pct === 100 &&
    examsPassed(e) &&
    (!(e.course.review || e.course.practical) || Boolean(e.evidence))
  );
}
export function nextLesson(e: Enroll) {
  const ls = e.course.lessons;
  return (
    ls.find((l) => l.id === e.last && !e.progress[l.id]?.done) ||
    ls.find((l) => !e.progress[l.id]?.done && l.required) ||
    ls[0]
  );
}
export function openLesson(e: Enroll) {
  return "/portal/aula/" + e.id + "/" + nextLesson(e)?.id;
}
export const normalize = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]/g, "");
export function checkCourse(c: Content) {
  if (
    !c.title.trim() ||
    !c.summary.trim() ||
    !c.duration.trim() ||
    !c.language.trim()
  )
    return "Preencha título, resumo, duração e idioma em Dados.";

  if (
    (c.access !== "group" || c.exams.length) &&
    !c.lessons.some((l) => l.required)
  )
    return "Inclua ao menos uma aula obrigatória.";
  if (new Set(c.lessons.map((l) => l.id)).size !== c.lessons.length)
    return "Há aulas com identificadores repetidos.";
  const ix = c.lessons.findIndex(
    (l) =>
      !l.title.trim() ||
      !l.module.trim() ||
      (!l.body.trim() && !l.pdf && !l.video && !l.book && c.access !== "group"),
  );
  if (ix >= 0)
    return "Confira módulo, título e conteúdo da aula " + (ix + 1) + ".";
  if ((c.practical || c.review) && !c.requirements.trim())
    return "Descreva a avaliação ou a prática em Requisitos.";

  if (new Set(c.exams.map((x) => x.id)).size !== c.exams.length)
    return "Provas com identificadores repetidos.";
  for (const [n, x] of c.exams.entries()) {
    const hint = "Prova " + (n + 1) + " • ";
    if (!x.title.trim() || !x.questions.length)
      return hint + "Informe um título e inclua questões.";
    if (x.module && !c.lessons.some((l) => l.required && l.module === x.module))
      return hint + "Selecione um módulo que tenha aulas obrigatórias.";
    if (new Set(x.questions.map((q) => q.id)).size !== x.questions.length)
      return hint + "Há identificadores de questões repetidos.";
    for (const [i, q] of x.questions.entries()) {
      const ref = hint + "Questão " + (i + 1) + " • ";
      if (!q.prompt.trim()) return ref + "Preencha o enunciado.";
      if (
        q.kind === "choice" &&
        (q.options.length < 2 ||
          q.options.some((o) => !o.trim()) ||
          new Set(q.options.map((o) => o.trim().toLowerCase())).size !==
            q.options.length ||
          q.correct === undefined ||
          q.correct >= q.options.length)
      )
        return ref + "Inclua alternativas diferentes e indique a correta.";
    }
  }

  return "";
}
export const blank: Content = {
  title: "",
  category: categories[1],
  mode: modes[0],
  cover: "/fotos/2.webp",
  duration: "",
  summary: "",
  audience: "",
  requirements: "",
  language: "Português",
  access: "open",
  exams: [],
  tags: [],
  review: false,
  practical: false,
  lessons: [],
  demo: false,
};
export const emptyLesson = (id: string, module = "Módulo 1"): Lesson => ({
  id,
  module,
  title: "",
  body: "",
  video: "",
  pdf: "",
  vtt: "",
  required: true,
});
export type View = {
  collections?: import("./books/drive").Collection[];
  books?: import("./books/format").BookOption[];
  launch?: {
    count: number;
    email: boolean;
    delivered: boolean;
    alerts: boolean;
  };
  hosted: boolean;
  previews: Pick<User, "id" | "name" | "role">[];
  tags: Tag[];
  school: PublicSettings;
  settings?: OwnerConfig;
  identity?: Identity;
  path: string[];
  user: User | null;
  courses: Course[];
  mine: Enroll[];
  fav: string[];
  all: Enroll[];
  tickets: Ticket[];
  people: User[];
  events: { who: string; event: string; created: string }[];
  demo: boolean;
};
