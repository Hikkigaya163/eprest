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
  vtt: asset,
  required: z.boolean(),
});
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
  access: z.enum(["open", "request", "quote"]),
  price: z.string().max(60),
  cert: z.string().max(350),
  allowCert: z.boolean(),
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
};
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
              ? "Validação pendente"
              : e.last || done
                ? "Em andamento"
                : "Não iniciado";
  return { done, total: main.length, pct, state };
}
export function canFinish(e: Enroll) {
  return (
    e.status === "active" &&
    tally(e).pct === 100 &&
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
  if (c.mode === "Presencial" && c.access !== "quote")
    return "Para cursos presenciais, escolha acesso por orçamento.";
  if (c.access !== "quote" && !c.lessons.some((l) => l.required))
    return "Inclua ao menos uma aula obrigatória.";
  if (new Set(c.lessons.map((l) => l.id)).size !== c.lessons.length)
    return "Há aulas com identificadores repetidos.";
  const ix = c.lessons.findIndex(
    (l) =>
      !l.title.trim() ||
      !l.module.trim() ||
      (!l.body.trim() && !l.pdf && !l.video && c.access !== "quote"),
  );
  if (ix >= 0)
    return "Confira módulo, título e conteúdo da aula " + (ix + 1) + ".";
  if ((c.practical || c.review) && !c.requirements.trim())
    return "Descreva a avaliação ou a prática em Requisitos.";
  if (!c.price.trim() || !c.cert.trim())
    return "Informe preço e política de certificado em Regras.";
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
  price: "Gratuito",
  cert: "Sem emissão de certificado.",
  allowCert: false,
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
