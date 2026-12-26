import { z } from "zod";
export const certificateText =
  "Depois de concluir o curso, acesse Certificados no portal, confira seus dados e envie o pedido. A equipe da EPREST analisa a solicitação e informa os próximos passos pelo portal. A emissão e a entrega são feitas fora do site.";
export const revision = "4.0";
export const digits = (v: string) => v.replace(/\D/g, "");
export function cpfValid(s: string) {
  if (!/^(?:\d{11}|\d{3}\.\d{3}\.\d{3}-\d{2})$/.test(s)) return false;
  const n = digits(s);
  if (/^(\d)\1{10}$/.test(n)) return false;
  for (const count of [9, 10]) {
    let total = 0;
    for (let i = 0; i < count; i++) total += Number(n[i]) * (count + 1 - i);
    if (((total * 10) % 11) % 10 !== Number(n[count])) return false;
  }
  return true;
}
export function cpfMask(s: string) {
  return digits(s)
    .slice(0, 11)
    .replace(/(\d{3})(\d)/, "$1.$2")
    .replace(/(\d{3})(\d)/, "$1.$2")
    .replace(/(\d{3})(\d)/, "$1-$2");
}
export function phoneDigits(s: string) {
  const d = digits(s);
  return d.length >= 12 && d.startsWith("55") ? d.slice(2) : d;
}
export function phoneValid(s: string) {
  return (
    /^[0-9 +().-]+$/.test(s) &&
    /^[1-9][1-9](?:9\d{8}|[2-5]\d{7})$/.test(phoneDigits(s))
  );
}
export function phoneMask(s: string) {
  return phoneDigits(s)
    .slice(0, 11)
    .replace(/^(\d{2})(\d)/, "($1) $2")
    .replace(/(\d{4,5})(\d{4})$/, "$1-$2");
}
export const today = () =>
  new Intl.DateTimeFormat("sv-SE", { timeZone: "America/Sao_Paulo" }).format(
    new Date(),
  );
export const fullName = z
  .string()
  .trim()
  .max(120)
  .transform((s) => s.replace(/\s+/g, " "))
  .refine(
    (s) =>
      /^[\p{L}\p{M}.'’ -]+$/u.test(s) &&
      s.split(" ").filter((p) => /\p{L}/u.test(p)).length >= 2,
  );
export const personSchema = z.object({
  name: fullName,
  cpf: z.string().trim().refine(cpfValid).transform(digits),
  phone: z.string().trim().refine(phoneValid).transform(phoneDigits),
});
export const birthSchema = z.iso
  .date()
  .refine((v) => v >= "1900-01-01" && v < today());
export type Identity = z.infer<typeof personSchema> & { birth?: string };
export type Tag = { id: string; name: string };
export type Certificate = Identity & {
  birth: string;
  completed: string;
  course: string;
  email: string;
};
export const mailDefs = {
  register: [
    "Confirmação de cadastro",
    "Confirme seu cadastro na EPREST",
    "Seu código de confirmação é {codigo}. Ele vale por 15 minutos. Se você não iniciou este cadastro, ignore esta mensagem.",
  ],
  recover: [
    "Recuperação de senha",
    "Recuperação de senha da EPREST",
    "Use o código {codigo} para definir uma nova senha em até 15 minutos. Não compartilhe o código.",
  ],
  password: [
    "Senha alterada",
    "Sua senha foi atualizada",
    "Olá, {nome}. A senha da sua conta foi alterada. Se não reconhece essa alteração, entre em contato com a escola.",
  ],
  access: [
    "Acesso ao curso",
    "Matrícula • {curso}",
    "Olá, {nome}.\n\n{mensagem}\n\nConsulte Meus cursos no portal.",
  ],
  certificate: [
    "Pedido de certificado",
    "Recebemos seu pedido • {curso}",
    "Olá, {nome}. Registramos sua solicitação de certificado. Acompanhe a análise em Certificados no portal da EPREST. A emissão ocorre fora do site.",
  ],
  answer: [
    "Resposta da escola",
    "Resposta da EPREST • {curso}",
    "Olá, {nome}.\n\n{mensagem}\n\nAcompanhe em Solicitações no portal.",
  ],
  grade: [
    "Prova corrigida",
    "Sua prova foi corrigida",
    "Olá, {nome}. Consulte sua nota e os comentários em Provas no portal da EPREST.",
  ],
  alert: [
    "Avisos à equipe",
    "Novo item na EPREST • {assunto}",
    "Há uma nova solicitação de {assunto}. Acesse o painel da EPREST para consultar os detalhes.",
  ],
  role: [
    "Mudança de função",
    "Seu perfil na EPREST mudou",
    "Olá, {nome}. Seu acesso agora é de {mensagem}. Entre novamente. Gestores usam senha e aplicativo autenticador. Se você usava o Google, defina uma senha em Esqueci minha senha.",
  ],
  test: [
    "Teste de envio",
    "EPREST • teste de envio",
    "O envio da EPREST foi configurado. Responda a esta mensagem para testar a entrada.",
  ],
  reply: [
    "Resposta da caixa de entrada",
    "Re: {assunto}",
    "{mensagem}\n\nEquipe EPREST",
  ],
} as const;
export type MailKind = keyof typeof mailDefs;
export const kinds = Object.keys(mailDefs) as MailKind[];
export type Templates = Record<
  MailKind,
  { subject: string; text: string; enabled: boolean }
>;
export const defaults = Object.fromEntries(
  kinds.map((k) => [
    k,
    { subject: mailDefs[k][1], text: mailDefs[k][2], enabled: true },
  ]),
) as Templates;
export const mandatory = (k: MailKind) =>
  ["register", "recover", "test", "reply"].includes(k);
export const contactEmail = "contato@grupoamgbrasil.com";
const email = z.string().trim().email().max(190);
const address = z.union([email, z.literal("")]);
export const settingsSchema = z.object({
  publicEmail: email,
  publicPhone: z
    .string()
    .trim()
    .refine((s) => !s || phoneValid(s))
    .transform(phoneDigits),
  footer: z.string().trim().min(1).max(350),
  contactTitle: z.string().trim().min(1).max(60),
  contactNote: z.string().trim().max(240),
  school: z.string().trim().min(2).max(140),
  cnpj: z.string().trim().max(24),
  privacy: email,
  whatsapp: z
    .string()
    .trim()
    .refine((s) => !s || phoneValid(s))
    .transform(phoneDigits),
  greeting: z.string().trim().max(320),
  google: z.union([
    z.literal(""),
    z
      .string()
      .trim()
      .max(220)
      .regex(/^[\w-]+\.apps\.googleusercontent\.com$/),
  ]),
  from: address,
  sender: z
    .string()
    .trim()
    .min(1)
    .max(70)
    .regex(/^[^<>\r\n]+$/),
  replyTo: address,
  inbox: address,
  alerts: z.array(email).max(10),
  live: z.boolean(),
  templates: z.record(
    z.enum(kinds),
    z.object({
      subject: z
        .string()
        .trim()
        .min(1)
        .max(170)
        .regex(/^[^\r\n]+$/),
      text: z.string().trim().min(1).max(6000),
      enabled: z.boolean(),
    }),
  ),
});
export type Settings = z.infer<typeof settingsSchema>;
export const initial: Settings = {
  publicEmail: contactEmail,
  publicPhone: "1144731319",
  footer: "Segurança do trabalho, engenharia e formação profissional.",
  contactTitle: "Contato",
  contactNote: "",
  school: "EPREST • Escola da Prevenção",
  cnpj: "45.974.031/0001-81",
  privacy: contactEmail,
  whatsapp: "",
  greeting: "Olá! Gostaria de saber mais sobre os cursos gratuitos da EPREST.",
  google: "",
  from: "",
  sender: "EPREST",
  replyTo: "",
  inbox: "",
  alerts: [],
  live: false,
  templates: defaults,
};
export type PublicSettings = Pick<
  Settings,
  | "publicEmail"
  | "publicPhone"
  | "footer"
  | "contactTitle"
  | "contactNote"
  | "school"
  | "cnpj"
  | "privacy"
  | "whatsapp"
  | "greeting"
  | "google"
>;
export type MailLog = {
  id: string;
  kind: MailKind;
  recipient: string;
  created: string;
  status: string;
  external: string | null;
};
export type MailItem = {
  id: string;
  subject: string;
  from: string;
  to: string[];
  created_at: string;
  text?: string;
};
export type OwnerConfig = {
  settings: Settings;
  revision: number;
  hasKey: boolean;
  source: string;
  logs: MailLog[];
};
export function renderMail(
  t: Templates[MailKind],
  params: Record<string, string>,
) {
  const sub = (s: string) =>
    s.replace(
      /\{(nome|codigo|assunto|mensagem|curso)\}/g,
      (_, k) => params[k] || "",
    );
  return {
    subject: sub(t.subject)
      .replace(/[\r\n]/g, " ")
      .slice(0, 220),
    text: sub(t.text),
  };
}
export const normalizeLabel = (s: string) =>
  s
    .trim()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ");
