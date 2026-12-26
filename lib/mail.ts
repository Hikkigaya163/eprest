import { z } from "zod";
import { hosted, db, demoMode, ensure, events, Issue, uid, type Q } from "./db";
import {
  initial,
  renderMail,
  defaults,
  settingsSchema,
  kinds,
  mandatory,
  type Settings,
  type MailKind,
  type MailItem,
  type OwnerConfig,
  type PublicSettings,
} from "./shared";
import type { User } from "./model";
import { seal, unseal } from "./vault";

export async function config(q: Q) {
  const [r] = await q("select * from config where id=1");
  const envFrom =
    process.env.MAIL_FROM?.match(/<([^>]+)>/)?.[1] ||
    process.env.MAIL_FROM ||
    "";
  const s: Settings = {
    ...initial,
    from: envFrom,
    live: !!(envFrom && process.env.RESEND_API_KEY && !demoMode),
    ...r.data,
    templates: { ...defaults, ...r.data?.templates },
  };
  return { s, rev: r.revision as number, box: r.api_box as string | null };
}
export async function configView(q: Q, adminSettings: boolean) {
  const { s, rev, box } = await config(q);
  const {
    publicEmail,
    publicPhone,
    footer,
    contactTitle,
    contactNote,
    school,
    cnpj,
    privacy,
    whatsapp,
    greeting,
    google,
  } = s;
  const pub: PublicSettings = {
    publicEmail,
    publicPhone,
    footer,
    contactTitle,
    contactNote,
    school,
    cnpj,
    privacy,
    whatsapp,
    greeting,
    google: demoMode ? "" : google,
  };
  let details: OwnerConfig | undefined;
  if (adminSettings) {
    const source = box
      ? "Painel"
      : process.env.RESEND_API_KEY
        ? "Ambiente"
        : "Não configurada";
    details = {
      settings: s,
      revision: rev,
      source,
      hasKey: !!(box || process.env.RESEND_API_KEY),
      logs: await q(
        "select id,kind,recipient,created::text,status,external from mail_log order by created desc limit 60",
      ),
    };
  }
  return { school: pub, settings: details };
}
async function provider(box: string | null, route: string, body?: object) {
  const token = box
    ? await unseal<string>(box, "resend")
    : process.env.RESEND_API_KEY;
  ensure(!demoMode && token, "Configure uma chave no ambiente privado.", 400);
  const r = await fetch("https://api.resend.com/emails" + route, {
    cache: "no-store",
    method: body ? "POST" : "GET",
    headers: {
      Authorization: "Bearer " + token,
      "Content-Type": "application/json",
    },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(10000),
  }).catch(() => {
    throw new Issue("Resend indisponível. Verifique a conexão.", 502);
  });
  ensure(
    r.ok,
    "Resend retornou " + r.status + ". Confira domínio, chave e permissões.",
    502,
  );
  return r.json();
}
const email = z.string().trim().email().max(190);
export async function deliver(
  q: Q,
  kind: MailKind,
  to: string,
  params: Record<string, string> = {},
) {
  const { s, box } = await config(q);
  const t = s.templates[kind];
  if (!t.enabled && !mandatory(kind)) return false;
  email.parse(to);
  const rendered = renderMail(t, params);
  const live = !demoMode && s.live;
  let external: string | null = null;
  let status = "Simulado";
  try {
    if (live) {
      ensure(!!s.from, "Defina o remetente em E-mails.", 400);
      const r = await provider(box, "", {
        from: s.sender + " <" + s.from + ">",
        to: [to],
        reply_to: s.replyTo || s.inbox || s.from,
        ...rendered,
      });
      external = z.string().min(1).parse(r.id);
      status = "Aceito pelo provedor";
    } else if (hosted) {
      throw new Issue(
        "O envio de e-mail ainda não está disponível. Fale com o atendimento da escola.",
        503,
      );
    } else if (!demoMode && params.codigo) {
      console.log("[EPREST privado • teste local]", to, params.codigo);
    }
  } catch (error) {
    status = "Falha no envio";
    throw error;
  } finally {
    await q(
      "insert into mail_log(id,kind,recipient,status,external) values($1,$2,$3,$4,$5)",
      [uid(), kind, to, status, external],
    );
    await q("delete from mail_log where created<now()-interval '90 days'");
  }
  return live;
}
export async function notify(
  q: Q,
  kind: MailKind,
  to: string,
  params: Record<string, string> = {},
) {
  try {
    await deliver(q, kind, to, params);
    return true;
  } catch {
    return false;
  }
}
export async function alertTeam(q: Q, assunto: string) {
  const { s } = await config(q);
  await Promise.all(
    [...new Set(s.alerts)].map((dest) => notify(q, "alert", dest, { assunto })),
  );
}
const sample: MailItem = {
  id: "simulacao",
  from: "teste@eprest.test",
  to: ["escola@eprest.test"],
  created_at: "2026-01-01T12:00:00Z",
  subject: "Mensagem de teste da escola",
  text: "Esta é uma simulação local. Envie uma resposta para conferir o registro em Envios.",
};
async function received(s: Settings, box: string | null, id?: string) {
  if (!s.live || demoMode) {
    ensure(!hosted, "Ative a conexão para consultar a entrada.", 400);
    ensure(!id || id === sample.id);
    return [sample];
  }
  ensure(s.inbox, "Informe a caixa de entrada.", 400);
  const payload = await provider(
    box,
    id
      ? "/receiving/" + encodeURIComponent(z.uuid().parse(id))
      : "/receiving?limit=30&to=" + encodeURIComponent(s.inbox),
  );
  const rows = (id ? [payload] : payload.data) as MailItem[];
  return rows
    .filter((m) => m.to?.some((t) => t.toLowerCase() === s.inbox.toLowerCase()))
    .map((m) => ({
      id: m.id,
      from: m.from,
      to: [s.inbox],
      created_at: m.created_at,
      subject: m.subject || "(sem assunto)",
      text: id
        ? (
            m.text ||
            "Esta mensagem não tem versão em texto. Consulte o provedor para ver o original."
          ).slice(0, 50000)
        : undefined,
    }));
}
export async function mailAction(a: string, b: any, user: User) {
  ensure(user.role === "owner");
  const { q, tx } = await db();
  if (a === "config") {
    const s = settingsSchema.parse(b.settings);
    for (const k of kinds) {
      const t = s.templates[k];
      if (mandatory(k)) t.enabled = true;
      if (["register", "recover"].includes(k))
        ensure(
          t.text.includes("{codigo}"),
          "Mantenha {codigo} no texto de confirmação e de recuperação.",
          400,
        );
      if (k === "reply")
        ensure(
          t.text.includes("{mensagem}"),
          "Mantenha {mensagem} no modelo de resposta.",
          400,
        );
      ensure(
        !t.subject.includes("{codigo}"),
        "O código deve ficar só no corpo da mensagem.",
        400,
      );
    }
    return tx(async (q) => {
      const [old] = await q(
        "select revision,api_box from config where id=1 for update",
      );
      ensure(
        old.revision === b.revision,
        "As configurações mudaram. Recarregue a página.",
        409,
      );
      let box = b.removeKey ? null : old.api_box;
      if (b.key) {
        ensure(
          !demoMode,
          "Use uma instalação privada para gravar credenciais.",
          400,
        );
        box = await seal(
          z
            .string()
            .trim()
            .regex(/^re_[A-Za-z0-9_-]{8,250}$/)
            .parse(b.key),
          "resend",
        );
      }
      if (s.live)
        ensure(
          !demoMode && s.from && (box || process.env.RESEND_API_KEY),
          "Ative o ambiente privado e configure a chave e o remetente.",
          400,
        );
      await q(
        "update config set revision=revision+1,data=$1,api_box=$2 where id=1",
        [JSON.stringify(s), box],
      );
      await events(
        q,
        user,
        "Configurações da escola e dos e-mails atualizadas",
      );
      return { revision: old.revision + 1 };
    });
  }
  const { s, box } = await config(q);
  if (a === "mailTest") {
    const live = await deliver(q, "test", email.parse(b.to));
    return { live };
  }
  if (a === "mailState") {
    const [row] = await q(
      "select id,external,status from mail_log where id=$1",
      [z.uuid().parse(b.id)],
    );
    ensure(row);
    if (!row.external) return { status: row.status };
    ensure(
      s.live && !demoMode,
      "Ative o envio real para consultar o provedor.",
      400,
    );
    const r = await provider(box, "/" + encodeURIComponent(row.external));
    const status = String(r.last_event || "Em processamento").slice(0, 60);
    await q("update mail_log set status=$1 where id=$2", [status, row.id]);
    return { status };
  }
  if (a === "mailInbox") return { list: await received(s, box, b.id) };
  if (a === "mailReply") {
    const [m] = await received(s, box, z.string().min(1).parse(b.id));
    ensure(m);
    const to = email.parse(m.from.match(/<([^>]+)>/)?.[1] || m.from);
    const live = await deliver(q, "reply", to, {
      assunto: m.subject,
      mensagem: z.string().trim().min(1).max(5000).parse(b.text),
    });
    await events(q, user, "Resposta enviada pela caixa de entrada");
    return { live };
  }
  throw new Issue("Ação indisponível.");
}
