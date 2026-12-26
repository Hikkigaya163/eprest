import { z } from "zod";
import { OAuth2Client } from "google-auth-library";
import {
  db,
  demoMode,
  digest,
  ensure,
  events,
  Issue,
  key,
  uid,
  type Q,
} from "./db";
import { seal, unseal, lookupCpf } from "./vault";
import { config, notify, alertTeam } from "./mail";
import {
  personSchema,
  revision,
  birthSchema,
  normalizeLabel,
  type Identity,
  type Certificate,
} from "./shared";
import type { User } from "./model";

export async function identity(q: Q, user: User): Promise<Identity> {
  const [p] = await q("select identity_box from people where id=$1", [user.id]);
  const info = p?.identity_box
    ? await unseal<Identity>(p.identity_box, "person:" + user.id)
    : { cpf: "", phone: "" };
  return { ...info, name: user.name };
}
export function validatePerson(b: any, accept = false) {
  const r = personSchema.safeParse(b);
  if (!r.success) {
    const k = r.error.issues[0].path[0];
    throw new Issue(
      k === "cpf"
        ? "CPF inválido. Confira os dígitos."
        : k === "phone"
          ? "Informe um telefone brasileiro com DDD."
          : "Informe nome e sobrenome completos.",
    );
  }
  if (accept) ensure(b.accept === "on", "Leia e aceite os termos de uso.", 400);
  return r.data;
}
export async function savePerson(
  q: Q,
  id: string,
  info: Identity,
  accept = false,
) {
  const tag = await lookupCpf(info.cpf);
  const [me] = await q(
    "select identity_box,cpf_key from people where id=$1 for update",
    [id],
  );
  ensure(me);
  const prev = me.identity_box
    ? await unseal<Identity>(me.identity_box, "person:" + id)
    : undefined;
  if (me.cpf_key && me.cpf_key !== tag) {
    const [request] = await q(
      "select id from tickets where uid=$1 and certificate_box is not null and status<>'Aguardando correção' limit 1",
      [id],
    );
    ensure(
      !request,
      "Para corrigir o CPF após um pedido, solicite a revisão dos dados à escola.",
      409,
    );
  }
  const box = await seal({ ...prev, ...info }, "person:" + id);
  try {
    await q(
      "update people set name=$1,identity_box=$2,cpf_key=$3,accepted_at=case when $4 then now() else accepted_at end,accepted_version=case when $4 then $5 else accepted_version end where id=$6",
      [info.name, box, tag, accept, revision, id],
    );
  } catch (e) {
    if ((e as { code?: string }).code === "23505")
      throw new Issue(
        "Este CPF já está cadastrado. Recupere sua conta ou fale com a escola.",
        409,
      );
    throw e;
  }
}
export async function requestCertificate(user: User, b: any) {
  ensure(user.role === "student");
  const { q, tx } = await db();
  const record = await tx(async (q) => {
    const [person] = await q(
      "select * from people where id=$1 and not blocked for update",
      [user.id],
    );
    ensure(person);
    const [e] = await q(
      "select e.id,e.completed,v.content->>'title' as title from enrollments e join versions v on v.cid=e.cid and v.version=e.version where e.uid=$1 and e.status='active' and e.completed is not null and e.id=$2 for update of e",
      [user.id, z.uuid().parse(b.id)],
    );
    ensure(e, "Conclua o curso para solicitar o certificado.", 403);
    const [old] = await q(
      "select id,certificate_box,status from tickets where enrollment=$1 and kind='Certificado'",
      [e.id],
    );
    if (old?.certificate_box && old.status !== "Aguardando correção")
      return null;
    const info = validatePerson(b);
    const birth = birthSchema.parse(b.birth);
    const completed = e.completed.toISOString();
    ensure(
      birth <= completed.slice(0, 10),
      "Confira sua data de nascimento.",
      400,
    );
    ensure(b.confirm === "on", "Confirme os dados para continuar.", 400);
    await savePerson(q, user.id, { ...info, birth });
    const id = old?.id || uid(),
      details: Certificate = {
        ...info,
        birth,
        course: e.title,
        completed,
        email: person.email,
      };
    const box = await seal(details, "certificate:" + id);
    if (old)
      await q(
        "update tickets set name=$1,certificate_box=$2,status='Em aberto',answer='' where id=$3",
        [info.name, box, id],
      );
    else
      await q(
        "insert into tickets(id,uid,kind,name,email,subject,message,enrollment,certificate_box) values($1,$2,'Certificado',$3,$4,$5,$6,$7,$8)",
        [
          id,
          user.id,
          info.name,
          person.email,
          e.title,
          "Pedido de certificado recebido para análise pela escola.",
          e.id,
          box,
        ],
      );
    await events(q, user, "Solicitação de certificado • " + id);
    return details;
  });
  if (record) {
    await notify(q, "certificate", record.email, {
      nome: record.name,
      curso: record.course,
    });
    await alertTeam(q, "certificado");
  }
  return { go: "/portal/certificados" };
}
export async function reveal(user: User, id: string) {
  const { q } = await db();
  const [r] = await q(
    "select id,uid,certificate_box from tickets where id=$1 and kind='Certificado'",
    [z.uuid().parse(id)],
  );
  ensure(r?.certificate_box && (r.uid === user.id || user.role !== "student"));
  await events(q, user, "Consulta de dados do certificado • " + r.id);
  return {
    data: await unseal<Certificate>(r.certificate_box, "certificate:" + r.id),
  };
}
export async function manageAccount(user: User, a: string, b: any) {
  const { tx } = await db();
  ensure(user.role !== "student" && user.id !== b.id);
  return tx(async (q) => {
    const [actor] = await q(
      "select role from people where id=$1 and not blocked for update",
      [user.id],
    );
    const [p] = await q(
      "select * from people where id=$1 and not demo for update",
      [z.uuid().parse(b.id)],
    );
    ensure(
      actor &&
        p &&
        (actor.role === "owner" ||
          (actor.role === "admin" && p.role === "student")),
    );
    if (a === "block") {
      ensure(
        b.previous === undefined || p.blocked === b.previous,
        "A conta mudou. Atualize a página.",
        409,
      );
      await q("update people set blocked=not blocked where id=$1", [p.id]);
      await q("delete from sessions where uid=$1", [p.id]);
      await q("delete from codes where email=$1", [p.email]);
      await events(
        q,
        user,
        (p.blocked ? "Reativação" : "Bloqueio") + " da conta " + p.id,
      );
    } else {
      ensure(
        b.confirm === p.email,
        "Digite o e-mail da conta para confirmar.",
        400,
      );
      await q("delete from codes where email=$1", [p.email]);
      await q("delete from google_steps where email=$1", [p.email]);
      await q("delete from mail_log where recipient=$1", [p.email]);
      await q("delete from favorites where uid=$1", [p.id]);
      await q(
        "delete from tickets where uid=$1 or (uid is null and email=$2)",
        [p.id, p.email],
      );
      await q(
        "delete from exam_attempts where enrollment in (select id from enrollments where uid=$1)",
        [p.id],
      );
      await q("update exam_attempts set reviewer=null where reviewer=$1", [
        p.id,
      ]);
      await q("update assets set owner_id=null where owner_id=$1", [p.id]);
      await q("delete from enrollments where uid=$1", [p.id]);
      await q("delete from events where uid=$1", [p.id]);
      await q(
        "update events set event=replace(replace(event,$1,'[conta removida]'),$2,'[conta removida]') where strpos(event,$1)>0 or strpos(event,$2)>0",
        [p.email, p.name],
      );
      await q("delete from people where id=$1", [p.id]);
      await events(q, user, "Exclusão de conta • " + p.role);
    }
    return { ok: true };
  });
}
export async function tagAction(user: User, b: any) {
  ensure(user.role === "owner");
  const { tx } = await db();
  return tx(async (q) => {
    const id = b.id ? z.uuid().parse(b.id) : uid();
    if (b.remove === true) {
      const [old] = await q("delete from tags where id=$1 returning name", [
        id,
      ]);
      ensure(old);
      await events(q, user, "Tag removida • " + old.name);
    } else {
      const name = z.string().trim().min(1).max(45).parse(b.name);
      const label = normalizeLabel(name);
      ensure(label, "Informe uma tag válida.", 400);
      try {
        const [t] = await q(
          b.id
            ? "update tags set name=$2,label=$3 where id=$1 returning name"
            : "insert into tags(id,name,label) values($1,$2,$3) returning name",
          [id, name, label],
        );
        ensure(t);
      } catch (e) {
        if ((e as any)?.code === "23505")
          throw new Issue("Essa tag já existe.", 409);
        throw e;
      }
      await events(q, user, "Tag salva • " + name);
    }
    return { ok: true };
  });
}

const googleClient = new OAuth2Client();
export async function googleAction(
  a: string,
  b: any,
  sign: (q: Q, u: User) => Promise<any>,
) {
  const { q, tx } = await db(),
    { s } = await config(q);
  ensure(
    !demoMode && s.google,
    "O login Google precisa ser ativado pelo Owner.",
    400,
  );
  await q("delete from google_steps where expires<now()");
  if (a === "googleStart") {
    const nonce = key();
    await q(
      "insert into google_steps(token,phase,expires) values($1,'login',now()+interval '5 minutes')",
      [digest(nonce)],
    );
    return { nonce };
  }
  if (a === "googleVerify") {
    const credential = z.string().min(80).max(12000).parse(b.credential);
    const ticket = await googleClient
      .verifyIdToken({ idToken: credential, audience: s.google })
      .catch(() => {
        throw new Issue(
          "Não foi possível validar o login Google. Tente de novo.",
          401,
        );
      });
    const payload = ticket.getPayload();
    ensure(
      payload?.email_verified && payload.sub && payload.email && payload.nonce,
      "Confirme seu e-mail no Google e tente novamente.",
    );
    const email = z
      .string()
      .email()
      .max(190)
      .parse(payload.email.toLowerCase());
    const [state] = await q(
      "delete from google_steps where token=$1 and phase='login' and expires>now() returning token",
      [digest(payload.nonce)],
    );
    ensure(state, "Esta entrada expirou. Recarregue a página.", 401);
    const [u] = await q("select * from people where google_id=$1", [
      payload.sub,
    ]);
    if (u) {
      ensure(
        !u.blocked && u.role === "student",
        "Gestores devem entrar por senha e segundo fator. Se necessário, use Esqueci minha senha.",
      );
      return tx(async (q) => {
        const [account] = await q(
          "select * from people where id=$1 and role='student' and not blocked and google_id=$2 for update",
          [u.id, payload.sub],
        );
        ensure(account);
        return sign(q, account);
      });
    }
    ensure(
      !(await q("select id from people where email=$1", [email])).length,
      "Já existe uma conta com este e-mail. Entre com sua senha.",
      409,
    );
    const proof = key();
    await q(
      "insert into google_steps(token,phase,subject,email,expires) values($1,'profile',$2,$3,now()+interval '15 minutes')",
      [digest(proof), payload.sub, email],
    );
    return { proof, email, name: payload.name || "" };
  }
  const p = validatePerson(b, true);
  return tx(async (q) => {
    const [step] = await q(
      "delete from google_steps where token=$1 and phase='profile' and expires>now() returning *",
      [digest(z.string().length(64).parse(b.proof))],
    );
    ensure(step, "A sessão Google expirou. Tente novamente.");
    const [u] = await q(
      "insert into people(id,name,email,password,google_id) values($1,$2,$3,'',$4) on conflict do nothing returning *",
      [uid(), p.name, step.email, step.subject],
    );
    ensure(u, "Esta conta já existe.", 409);
    await savePerson(q, u.id, p, true);
    return sign(q, u);
  });
}
