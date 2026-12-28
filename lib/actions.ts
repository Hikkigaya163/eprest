import { syncDrive } from "./books/sync";
import { driveAction } from "./books/manage";
import { deliver, notify, alertTeam, mailAction } from "./mail";
import {
  googleAction,
  manageAccount,
  requestCertificate,
  reveal,
  savePerson,
  tagAction,
  validatePerson,
} from "./people";
import { phoneValid, phoneMask } from "./shared";
import { roleLabels } from "./model";
import { examAction } from "./exams";
import { z } from "zod";
import { codeTag } from "./vault";
import { randomInt } from "node:crypto";
import { authenticator, matchMfa, confirmManager, throttle } from "./guards";
import QRCode from "qrcode";
import {
  db,
  ensure,
  Issue,
  digest,
  uid,
  key,
  demoMode,
  verify,
  password,
  enrolls,
  events,
  type Q,
} from "./db";
import {
  courseSchema,
  checkCourse,
  ready,
  examLink,
  examsPassed,
  canFinish,
  tally,
  type User,
  type Content,
} from "./model";
const mail = z.string().trim().toLowerCase().email().max(190);
const title = z.string().trim().min(2).max(130);
const message = z.string().trim().min(2).max(3000);
const pw = z.string().min(8).max(128);
const keyId = z.string().regex(/^[a-z0-9-]{1,100}$/);
async function sign(q: Q, u: User) {
  const token = key();
  await q("DELETE FROM sessions WHERE expires<=now()");
  await q("INSERT INTO sessions VALUES ($1,$2, now()+interval '12 hours')", [
    digest(token),
    u.id,
  ]);
  await events(q, u, "Entrou no portal");
  return { token, go: u.role === "student" ? "/portal" : "/admin" };
}
async function auth(q: Q, a: string, b: any) {
  const email = mail.parse(b.email);

  const [u] = await q("select * from people where email=$1 for update", [
    email,
  ]);
  if (a === "login") {
    ensure(
      u &&
        !u.blocked &&
        !u.demo &&
        verify(z.string().max(128).parse(b.password), u.password),
      "E-mail ou senha inválidos.",
      401,
    );
    if (u.role !== "student") {
      const { secret, totp } = await authenticator(q, u);
      if (!b.code)
        return {
          mfa: true,
          qr: u.enabled ? "" : await QRCode.toDataURL(totp.toString()),
          secret: u.enabled ? "" : secret,
        };
      await matchMfa(q, u, totp, b.code);
    }
    return sign(q, u);
  }
  if (a === "register")
    ensure(!u, "Já existe uma conta com esse e-mail. Tente entrar.", 409);
  if (a === "register") {
    validatePerson(b, true);
    pw.parse(b.password);
  }
  if (a === "recover" && (!u || u.demo || u.blocked)) return { pending: true };
  if (!b.code) {
    await q("delete from codes where expires<=now()");
    const val = randomInt(100000, 1000000).toString();
    await q(
      "INSERT INTO codes VALUES($1,$2,$3,now()+interval '15 minutes') ON CONFLICT(email) DO UPDATE SET token=excluded.token,kind=excluded.kind,expires=excluded.expires",
      [email, await codeTag(email, a, val), a],
    );
    return {
      pending: true,
      sendCode: val,
      to: email,
      recipientName: a === "register" ? b.name : u.name,
    };
  }
  const newPassword = pw.parse(b.password);
  const code = await q(
    "delete from codes where email=$1 AND token=$2 AND expires>now() AND kind=$3 returning email",
    [email, await codeTag(email, a, String(b.code)), a],
  );
  ensure(code.length, "Código incorreto ou expirado.", 400);
  const hash = password(newPassword);
  if (a === "register") {
    const [p] = await q(
      "INSERT INTO people(id,name,email,password) VALUES($1,$2,$3,$4) returning *",
      [uid(), title.parse(b.name), email, hash],
    );
    await savePerson(q, p.id, validatePerson(b, true), true);
    return sign(q, p);
  }
  await q("update people set password=$1 where email=$2", [hash, email]);
  await q("delete from sessions where uid=$1", [u.id]);
  await notify(q, "password", email, { nome: u.name });
  return { reset: true };
}
export async function updateProgress(q: Q, user: User, b: any) {
  const [e] = await enrolls(q, user.id, keyId.parse(b.id), true);
  ensure(e?.status === "active");
  const lesson = e.course.lessons.find((l) => l.id === b.lesson);
  ensure(lesson, "Esta aula não faz parte da sua matrícula.", 404);
  const last = e.progress[lesson.id];
  const position = z.number().min(0).max(86400).optional().parse(b.position);
  const stamp = z
    .number()
    .int()
    .min(0)
    .max(Date.now() + 300000)
    .parse(b.stamp);
  const newer = stamp >= (last?.stamp || 0);
  const done = last?.done || b.done === true;
  if (!newer && (!b.done || last.done)) return { saved: true, old: true };
  e.progress[lesson.id] = {
    position: newer ? (position ?? last?.position ?? 0) : last.position,
    done,
    stamp: Math.max(stamp, last?.stamp || 0),
  };
  const latest = Math.max(...Object.values(e.progress).map((l) => l.stamp));
  const complete = canFinish(e);
  await q(
    "update enrollments set progress=$1, last=$2,updated=now(),completed=case when $3 then coalesce(completed,now()) else completed end where id=$4",
    [
      JSON.stringify(e.progress),
      stamp >= latest ? lesson.id : e.last,
      complete,
      e.id,
    ],
  );
  if (b.visit || (done && !last?.done))
    await events(
      q,
      user,
      (done && !last?.done ? "Aula concluída • " : "Acesso à aula • ") +
        e.course.title +
        " v" +
        e.version +
        " / " +
        lesson.title,
    );
  const x =
    done &&
    !last?.done &&
    e.course.exams.find(
      (x) => (!x.module || x.module === lesson.module) && ready(e, x),
    );
  return { saved: true, complete, go: x ? examLink(e, x) : undefined };
}
async function filesOk(q: Q, c: Content) {
  const books = [
    ...new Set(c.lessons.flatMap((l) => (l.book ? [l.book] : []))),
  ];
  if (books.length) {
    const list = await q(
      "select id from booklets where id=any($1::text[]) for share",
      [books],
    );
    ensure(
      list.length === books.length,
      "Apostila indisponível. Revise o conteúdo das aulas.",
      400,
    );
  }
  for (const [id, mime] of c.lessons
    .flatMap((l) => [
      [l.video, "video/"],
      [l.pdf, "application/pdf"],
      [l.vtt, "text/vtt"],
    ])
    .concat([
      [c.cover.startsWith("/arquivo/") ? c.cover.slice(9) : "", "image/"],
    ])) {
    if (!id || (demoMode && ["intro", "sub", "guia"].includes(id))) continue;
    const [row] = await q("select mime from assets where id=$1", [id]);
    ensure(
      row?.mime.startsWith(mime),
      "Confira o tipo e o envio dos arquivos.",
      400,
    );
  }
}
export async function perform(
  a: string,
  b: any,
  user: User | null,
  token: string,
): Promise<any> {
  const { q, tx } = await db();
  if (a === "logout") {
    await q("delete from sessions where token=$1", [digest(token)]);
    return { logout: true, go: "/" };
  }
  if (a === "demo") {
    ensure(demoMode && ["aluno", "aluno2", "admin", "owner"].includes(b.id));
    const [p] = await q(
      "select * from people where id=$1 and demo=true and not blocked",
      [b.id],
    );
    ensure(p, "Contas de exemplo indisponíveis.", 404);
    return sign(q, p);
  }
  if (["register", "login", "recover"].includes(a)) {
    const email = mail.parse(b.email);
    await throttle("auth-" + email, 12);
    if (a === "register") {
      validatePerson(b, true);
      pw.parse(b.password);
    }
    if (a !== "login" && !b.code) await throttle("mail-" + email, 4);
    if (b.code) await throttle("otp:" + a + ":" + email, 6, 300);
    const result = await tx((q) => auth(q, a, b));
    if (!("sendCode" in result) || !result.sendCode) return result;
    // O registro de falha precisa persistir mesmo se o provedor rejeitar o código.
    const { sendCode, to, recipientName } = result;
    try {
      const sent = await deliver(
        q,
        a === "register" ? "register" : "recover",
        to,
        { codigo: sendCode, nome: recipientName },
      );
      return { pending: true, local: !sent && demoMode ? sendCode : undefined };
    } catch (err) {
      await q("delete from codes where email=$1 and token=$2", [
        to,
        await codeTag(to, a, sendCode),
      ]);
      throw err;
    }
  }
  if (["googleStart", "googleVerify", "googleComplete"].includes(a))
    return googleAction(a, b, sign);
  if (a === "group") {
    ensure(
      typeof b.phone === "string" && phoneValid(b.phone),
      "Informe o telefone com DDD.",
      400,
    );
    const email = mail.parse(b.email);
    await throttle("group-" + email, 4, 300);
    ensure(
      b.readPrivacy === "on",
      "Confirme a leitura da política de privacidade.",
      400,
    );
    await q(
      "INSERT INTO tickets(id,kind,name,email,subject,message) VALUES ($1,'Turma gratuita',$2,$3,$4,$5)",
      [
        uid(),
        title.parse(b.name),
        email,
        title.parse(b.subject),
        "Telefone • " + phoneMask(b.phone) + "\n" + message.parse(b.message),
      ],
    );
    await alertTeam(q, "turma");
    return { ok: true };
  }
  ensure(user, "Entre novamente para continuar.", 401);
  if (["role", "block", "deleteAccount", "config"].includes(a) && !demoMode) {
    ensure(user.role === "admin" || user.role === "owner");
    await throttle("manager:" + user.id, 8, 300);
    await tx((q) => confirmManager(q, user, b.mfa));
  }
  if (a === "profile") {
    await tx((q) => savePerson(q, user.id, validatePerson(b)));
    return { ok: true };
  }
  if (a === "certificate") return requestCertificate(user, b);
  if (a === "reveal") return reveal(user, b.id);
  if (a === "tag") return tagAction(user, b);
  if (a === "deleteAccount" || a === "block") return manageAccount(user, a, b);
  if (["config", "mailTest", "mailInbox", "mailReply", "mailState"].includes(a))
    return mailAction(a, b, user);
  if (user.role === "student") {
    if (a === "favorite") {
      const id = keyId.parse(b.id);
      if (b.value === true)
        await q(
          "insert into favorites select $1,id from courses where id=$2 and version>0 and not archived on conflict do nothing",
          [user.id, id],
        );
      else
        await q("delete from favorites where uid=$1 and cid=$2", [user.id, id]);
      return { ok: true };
    }
    if (a === "enroll") {
      return tx(async (q) => {
        const [c] = await q(
          "SELECT c.*,v.content FROM courses c JOIN versions v ON v.cid=c.id AND v.version=c.version WHERE c.id=$1 and not c.archived FOR UPDATE OF c",
          [keyId.parse(b.id)],
        );
        ensure(
          c &&
            c.content.lessons.some(
              (l: Content["lessons"][number]) => l.required,
            ),
          "Curso indisponível para matrícula.",
          400,
        );
        const status = c.content.access === "open" ? "active" : "pending";
        await q(
          "INSERT INTO enrollments(id,uid,cid,version,status) VALUES ($1,$2,$3,$4,$5) on conflict(uid,cid) do nothing",
          [uid(), user.id, c.id, c.version, status],
        );
        const [e] = await q(
          "select id,status from enrollments where uid=$1 and cid=$2",
          [user.id, c.id],
        );
        await events(q, user, "Matrícula • " + c.content.title);
        return {
          go: e.status === "active" ? "/portal/aula/" + e.id : "/portal",
        };
      });
    }
    if (a === "submitExam") return tx((q) => examAction(q, user, b, false));
    if (a === "progress") return tx((q) => updateProgress(q, user, b));
    if (a === "ticket") {
      await throttle("doubt:" + user.id, 8, 300);
      const [e] = await enrolls(q, user.id, keyId.parse(b.id));
      ensure(e && e.status === "active");
      ensure(
        b.kind !== "Certificado",
        "Use a página Certificados para enviar e confirmar seus dados.",
        400,
      );
      await q(
        "insert into tickets (id,uid,kind,name,email,subject,message,enrollment) values($1,$2,'Dúvida',$3,$4,$5,$6,$7)",
        [
          uid(),
          user.id,
          user.name,
          user.email,
          e.course.title,
          message.parse(b.message),
          e.id,
        ],
      );
      await alertTeam(q, "dúvida");
      return { ok: true };
    }
    throw new Issue("Sem permissão.", 403);
  }
  ensure(user.role === "owner" || user.role === "admin");
  if (a === "syncDrive") {
    await throttle("sync:" + user.id, 60);
    return tx((q) => syncDrive(q, user, b));
  }
  if (a === "drive") {
    await throttle("drive:" + user.id, 120);
    return tx((q) => driveAction(q, user, b));
  }
  if (a === "gradeExam") {
    const r = await tx((q) => examAction(q, user, b, true));
    const [p] = await q(
      "select name,email from people p join enrollments e on p.id=e.uid where e.id=$1",
      [b.id],
    );
    if (p) await notify(q, "grade", p.email, { nome: p.name });
    return r;
  }
  if (a === "access" || a === "evidence") {
    const data = await tx(async (q) => {
      const [e] = await enrolls(q, undefined, keyId.parse(b.id), true);
      ensure(e);
      const reason = message.parse(b.reason);
      if (a === "access") {
        const status = z
          .enum(["active", "declined", "suspended"])
          .parse(b.status);
        await q(
          "update enrollments set status=$1,reason=$2,updated=now() where id=$3",
          [status, reason, e.id],
        );
        if (status !== "active")
          await q("delete from reading_access where enrollment=$1", [e.id]);
        await events(
          q,
          user,
          { active: "Liberação", declined: "Recusa", suspended: "Suspensão" }[
            status
          ] +
            " • " +
            e.person!.email +
            " / " +
            e.course.title +
            " • " +
            reason,
        );
        return {
          email: e.person!.email,
          name: e.person!.name,
          course: e.course.title,
          text:
            e.course.title +
            " • " +
            {
              active: "Acesso liberado",
              declined: "Pedido recusado",
              suspended: "Acesso suspenso",
            }[status] +
            " • " +
            reason,
        };
      }
      ensure(
        e.status === "active" &&
          tally(e).pct === 100 &&
          examsPassed(e) &&
          !e.completed &&
          (e.course.practical || e.course.review),
      );
      await q(
        "update enrollments set evidence=$1,completed=now(),updated=now() where id=$2",
        [reason, e.id],
      );
      await events(q, user, "Requisitos validados • " + e.id + " • " + reason);
    });
    if (data)
      try {
        await deliver(q, "access", data.email, {
          nome: data.name,
          curso: data.course,
          mensagem: data.text,
        });
      } catch {
        return {
          warning: "Matrícula atualizada. Falha ao enviar a notificação.",
        };
      }
    return { ok: true };
  }
  if (a === "answer") {
    const answer = message.parse(b.answer),
      status = z
        .enum([
          "Respondido",
          "Em análise",
          "Encerrado",
          "Aguardando correção",
          "Encaminhado para emissão",
          "Entregue externamente",
          "Indeferido",
        ])
        .parse(b.status);
    const [t] = await q(
      "update tickets set answer=$1,status=$2 where id=$3 returning *",
      [answer, status, keyId.parse(b.id)],
    );
    ensure(t);
    await events(q, user, "Resposta • " + t.kind + " / " + t.subject);
    try {
      await deliver(q, "answer", t.email, {
        nome: t.name,
        curso: t.subject,
        mensagem: status + " • " + answer,
      });
    } catch {
      return { warning: "Resposta registrada. Falha ao enviar o e-mail." };
    }
    return { ok: true };
  }
  if (a === "export") {
    ensure(user.role === "owner");
    await events(q, user, "Exportação de matrículas solicitada");
    return { ok: true };
  }
  if (a === "resetDemoRoles") {
    ensure(demoMode && user.role === "owner" && user.id === "owner");
    return tx(async (q) => {
      await q(
        "update people set role=case id when 'owner' then 'owner' when 'admin' then 'admin' else 'student' end where demo",
      );
      await q(
        "delete from sessions where uid in (select id from people where demo and id<>'owner')",
      );
      await events(q, user, "Cargos de demonstração restaurados");
      return { ok: true };
    });
  }
  if (a === "role") {
    ensure(user.role === "owner" && user.id !== b.id);
    const role = z.enum(["student", "admin", "owner"]).parse(b.role);
    return tx(async (q) => {
      const [p] = await q("select * from people where id=$1 for update", [
        keyId.parse(b.id),
      ]);
      ensure(
        p && !p.blocked && (!p.demo || (demoMode && p.id !== "owner")),
        "Esta conta está protegida ou bloqueada.",
        403,
      );
      ensure(
        !b.previous || p.role === b.previous,
        "O cargo mudou em outra aba. Recarregue a página.",
        409,
      );
      const [actor] = await q(
        "select role from people where id=$1 and not blocked for update",
        [user.id],
      );
      ensure(actor?.role === "owner");
      if (p.role === role) return { ok: true };
      await q("update people set role=$1 where id=$2", [role, p.id]);
      await q("delete from codes where email=$1", [p.email]);
      await q("delete from google_steps where email=$1", [p.email]);
      await q("delete from sessions where uid=$1", [p.id]);
      await events(
        q,
        user,
        "Perfil de " + p.email + " modificado para " + role,
      );
      if (!p.demo)
        await notify(q, "role", p.email, {
          nome: p.name,
          mensagem: roleLabels[role],
        });
      return { ok: true };
    });
  }
  if (a === "archive") {
    const [r] = await q(
      "update courses set archived=not archived,revision=revision+1 where id=$1 returning slug,archived",
      [keyId.parse(b.id)],
    );
    ensure(r);
    await events(q, user, (r.archived ? "Arquivou " : "Restaurou ") + r.slug);
    return { ok: true };
  }
  if (a === "save") {
    const c = courseSchema.parse(b.content),
      id = b.id ? keyId.parse(b.id) : uid(),
      publish = b.publish === true;
    ensure(c.title, "Informe o título do curso.", 400);
    if (publish) {
      const err = checkCourse(c);
      ensure(!err, err, 400);
    }
    return tx(async (q) => {
      await filesOk(q, c);
      if (c.tags.length) {
        c.tags = [...new Set(c.tags)];
        ensure(
          (
            await q("select id from tags where id=any($1::text[]) for share", [
              c.tags,
            ])
          ).length === c.tags.length,
          "Uma tag foi removida. Reabra o editor.",
          409,
        );
      }
      let slug =
        c.title
          .normalize("NFD")
          .replace(/[\u0300-\u036f]/g, "")
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/^-|-$/g, "")
          .slice(0, 70) || "curso";
      if (!b.id) {
        if ((await q("select id from courses where slug=$1", [slug])).length)
          slug += "-" + id.slice(0, 6);
        await q("INSERT INTO courses(id,slug) values($1,$2)", [id, slug]);
      }
      const [old] = await q("SELECT * from courses where id=$1 FOR UPDATE", [
        id,
      ]);
      ensure(
        old && old.revision === (b.revision ?? 0),
        "O curso mudou em outra janela. Reabra antes de editar.",
        409,
      );
      let published = 0;
      if (publish) {
        const [{ next }] = await q(
          "select coalesce(max(version),0)+1 as next from versions where cid=$1",
          [id],
        );
        published = next;
        await q("insert into versions values($1,$2,$3)", [
          id,
          next,
          JSON.stringify(c),
        ]);
        await q(
          "update courses set version=$2,draft=null,archived=false,revision=revision+1 where id=$1",
          [id, next],
        );
      } else
        await q("update courses set draft=$1,revision=revision+1 where id=$2", [
          JSON.stringify(c),
          id,
        ]);
      await events(
        q,
        user,
        (publish ? "Publicou versão " + published : "Salvou rascunho") +
          " • " +
          c.title,
      );
      return { id, revision: old.revision + 1 };
    });
  }
  throw new Issue("Ação inválida.", 400);
}
