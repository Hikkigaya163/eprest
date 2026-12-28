import { collections } from "./books/manage";
import { checkDataKey } from "./vault";
import { config, configView } from "./mail";
import { identity } from "./people";
import { PGlite } from "@electric-sql/pglite";
import { Pool } from "pg";
import fs from "node:fs/promises";
import path from "node:path";
import {
  randomBytes,
  createHash,
  scryptSync,
  timingSafeEqual,
  randomUUID,
} from "node:crypto";
import { options as bookOptions } from "./books/store";
import { seed } from "./seed";
import {
  ready,
  type Attempt,
  type Course,
  type Enroll,
  type User,
  type View,
} from "./model";
export const hosted =
  process.env.EPREST_ENV === "production" ||
  (process.env.NODE_ENV === "production" &&
    process.env.EPREST_LOCAL_ONLY !== "1");
export const demoMode =
  !hosted && process.env.EPREST_DEMO !== "0" && !process.env.DATABASE_URL;
export const folder = path.resolve(
  process.env.EPREST_DATA || (demoMode ? "dados" : "dados-privados"),
);
export class Issue extends Error {
  constructor(
    message: string,
    public status = 400,
  ) {
    super(message);
  }
}
export function ensure(
  c: unknown,
  m = "Acesso não autorizado.",
  s = 403,
): asserts c {
  if (!c) throw new Issue(m, s);
}
export const uid = () => randomUUID();
export const key = () => randomBytes(32).toString("hex");
export const digest = (s: string) =>
  createHash("sha256").update(s).digest("hex");
export function password(s: string, salt = key()) {
  return salt + "." + scryptSync(s, salt, 64).toString("hex");
}
export function verify(s: string, ph: string) {
  if (!ph.includes(".")) return false;
  return timingSafeEqual(
    Buffer.from(ph),
    Buffer.from(password(s, ph.split(".")[0])),
  );
}
export type Q = <T = any>(s: string, p?: any[]) => Promise<T[]>;
type Store = {
  q: Q;
  tx: <T>(work: (q: Q) => Promise<T>) => Promise<T>;
  close: () => Promise<void>;
};
const registry = globalThis as typeof globalThis & {
  __eprest?: Promise<Store>;
};
function execute(client: any): Q {
  return async (s, p = []) => (await client.query(s, p)).rows;
}
async function init(): Promise<Store> {
  if (process.env.VERCEL || process.env.CF_PAGES)
    throw new Error(
      "Versão local. Configure o armazenamento persistente antes de hospedar.",
    );
  if (hosted) {
    ensure(
      process.env.EPREST_ENV === "production" &&
        process.env.EPREST_DEMO === "0" &&
        process.env.DATABASE_URL &&
        process.env.EPREST_DATA &&
        process.env.EPREST_DATA_KEY &&
        process.env.EPREST_URL?.startsWith("https://"),
      "Configuração de produção incompleta. Execute npm run preflight.",
      503,
    );
  }
  await fs.mkdir(path.join(folder, "files"), { recursive: true, mode: 0o700 });
  const sql = await fs.readFile(
    path.join(process.cwd(), "lib", "schema.sql"),
    "utf8",
  );
  let db: Store;
  if (process.env.DATABASE_URL) {
    const pool = new Pool({
      connectionString: process.env.DATABASE_URL,
      options:
        "-c search_path=eprest -c statement_timeout=30000 -c lock_timeout=8000",
      connectionTimeoutMillis: 10000,
      max: 10,
    });
    pool.on("error", () => console.error("Conexão de banco interrompida."));
    if (!hosted) await pool.query("CREATE SCHEMA IF NOT EXISTS eprest");
    await pool.query(sql);
    db = {
      q: execute(pool),
      async tx(fn) {
        const client = await pool.connect();
        try {
          await client.query("BEGIN");
          const r = await fn(execute(client));
          await client.query("COMMIT");
          return r;
        } catch (e) {
          await client.query("ROLLBACK");
          throw e;
        } finally {
          client.release();
        }
      },
      close: () => pool.end(),
    };
  } else {
    const pg = new PGlite(path.join(folder, "pg"));
    await pg.exec(sql);
    db = {
      q: execute(pg),
      tx: (fn) => pg.transaction((t) => fn(execute(t))),
      close: () => pg.close(),
    };
  }
  try {
    await db.tx(async (q) => {
      await checkDataKey(q);
      const { authenticator } = await import("./guards");
      for (const row of await q(
        "select id,email,secret from people where secret is not null and secret not like 'box:%' for update",
      ))
        await authenticator(q, row);
      const added = await q(
        "INSERT INTO setup VALUES('initialized') ON CONFLICT DO NOTHING RETURNING key",
      );
      if (!added.length) {
        const [existing] = await q(
          "SELECT EXISTS(SELECT 1 FROM people WHERE demo) as seeded",
        );
        ensure(
          existing.seeded === demoMode,
          "Esta pasta usa outro modo. Use um EPREST_DATA separado para os dados privados.",
        );
        return;
      }
      if (!demoMode) {
        const email = process.env.OWNER_EMAIL?.trim().toLowerCase(),
          pw = process.env.OWNER_PASSWORD;
        ensure(
          email?.includes("@") && pw && pw.length >= 12 && pw.length <= 128,
          "Configure OWNER_EMAIL e OWNER_PASSWORD com 12 caracteres ou mais.",
        );
        await q(
          "insert into people(id,name,email,password,role) values ($1,'Gestor da EPREST',$2,$3,'owner')",
          [uid(), email, password(pw)],
        );
        return;
      }
      for (const [name, id, role] of [
        ["Marina Santos", "aluno", "student"],
        ["Rafael Silva", "admin", "admin"],
        ["Carlos", "owner", "owner"],
        ["João Lima", "aluno2", "student"],
      ]) {
        await q(
          "insert into people(id,name,email,password,role,demo) values ($1,$2,$3,$4,$5,true)",
          [id, name, id + "@eprest.test", "", role],
        );
      }
      for (const [n, { slug, content }] of seed.entries()) {
        await q(
          "INSERT INTO courses(id,slug,version,created) values ($1,$1,1,now()-$2::integer*interval '1 second')",
          [slug, n],
        );
        await q("INSERT INTO versions values ($1,1,$2)", [
          slug,
          JSON.stringify(content),
        ]);
      }
      for (const [i, c] of [
        "nr-35",
        "nr-06",
        "comunicacao",
        "primeiros-socorros",
      ].entries()) {
        const count = [2, 0, 4, 0][i],
          progress = Object.fromEntries(
            seed
              .find((z) => z.slug === c)!
              .content.lessons.slice(0, count)
              .map((l) => [l.id, { done: true, position: 0, stamp: 0 }]),
          );
        await q(
          "INSERT INTO enrollments(id,uid,cid,version,status,progress,last,completed,updated) VALUES ($1,$2,$3,1,$4,$5,$6,$7,now()-$8::integer*interval '1 hour')",
          [
            uid(),
            i === 3 ? "aluno2" : "aluno",
            c,
            i === 3 ? "pending" : "active",
            JSON.stringify(progress),
            count ? "aula-" + Math.min(4, count + 1) : "",
            count === 4 ? new Date().toISOString() : null,
            i,
          ],
        );
      }
    });
    await db.tx(async (q) => {
      if (
        !(
          await q(
            "insert into setup values('link-5.3') on conflict do nothing returning key",
          )
        ).length
      )
        return;
      await q(
        "insert into legacy_courses select id,version,revision from courses",
      );
      for (const c of await collections(q, true))
        await q("insert into drive_baseline values($1,$2)", [
          c.id,
          JSON.stringify(c.modules),
        ]);
    });
  } catch (e) {
    await db.close();
    throw e;
  }
  return db;
}
export function db() {
  return (registry.__eprest ??= init().catch((e) => {
    delete registry.__eprest;
    throw e;
  }));
}
export async function current(token?: string): Promise<User | null> {
  if (!token) return null;
  const { q } = await db();
  const [user] = await q<User>(
    "SELECT p.id,p.email,p.name,p.role,p.demo FROM sessions s JOIN people p ON p.id=s.uid WHERE s.token=$1 AND s.expires>now() and not p.blocked",
    [digest(token)],
  );
  return user && (demoMode || !user.demo) ? user : null;
}
export async function events(q: Q, user: User, s: string) {
  await q("insert into events(uid,event) values($1,$2)", [user.id, s]);
}
export async function enrolls(
  q: Q,
  person?: string,
  id?: string,
  lock = false,
): Promise<Enroll[]> {
  const rows = await q(
    `SELECT e.*,p.name,p.email,c.slug,v.content FROM enrollments e JOIN versions v ON (v.cid=e.cid and v.version=e.version) JOIN people p on p.id=e.uid JOIN courses c ON c.id=e.cid WHERE ($1::text is null OR e.uid=$1) and ($2::text is null OR e.id=$2) ORDER BY e.updated DESC ${lock ? "FOR UPDATE OF e" : ""}`,
    [person || null, id || null],
  );
  const attempts = new Map<string, Attempt[]>();
  if (rows.length)
    for (const a of await q(
      "select id,enrollment,exam,seq,answers,marks,score,passed,feedback,created::text,reviewed::text from exam_attempts where enrollment=any($1::text[]) order by seq desc",
      [rows.map((r) => r.id)],
    )) {
      const list = attempts.get(a.enrollment) ?? [];
      list.push(a);
      attempts.set(a.enrollment, list);
    }
  return rows.map(({ email, name, content, slug, ...e }) => ({
    ...e,
    attempts: attempts.get(e.id) ?? [],
    completed: e.completed?.toISOString() || null,
    updated: e.updated.toISOString(),
    course: { ...content, slug, id: e.cid, version: e.version },
    person: { email, name, id: e.uid },
  }));
}
export function publicInfo(c: Course): Course {
  return {
    ...c,
    exams: c.exams.map((x) => ({ ...x, questions: [] })),
    lessons: c.lessons.map(({ book, origin, ...l }) => ({
      ...l,
      body: "",
      pdf: "",
      video: "",
      vtt: "",
    })),
  };
}
export async function view(path: string[], user: User | null): Promise<View> {
  const { q } = await db();
  const admin =
    path[0] === "admin" && (user?.role === "owner" || user?.role === "admin");
  const owner = admin && user!.role === "owner";
  const area = path[1] || "cursos";
  let launch: View["launch"];
  if (owner && area === "publicacao") {
    const { s, box } = await config(q);
    const [status] = await q(
      "select count(*)::int as count,exists(select 1 from mail_log where kind='test' and status='delivered' and created>now()-interval '90 days') as delivered from courses where version>0 and not archived",
    );
    const email = !!(
      !demoMode &&
      s.live &&
      s.from &&
      (box || process.env.RESEND_API_KEY)
    );
    launch = {
      count: status.count,
      delivered: email && status.delivered,
      email,
      alerts: !!s.alerts.length && s.templates.alert.enabled,
    };
  }
  const rows =
    admin && !["cursos", "matriculas", "provas", "tags"].includes(area)
      ? []
      : await q(
          `select c.id,c.slug,c.version,c.archived,c.revision,${admin ? "coalesce(c.draft,v.content)" : "v.content"} as content,c.draft is not null as editing from courses c left join versions v on v.cid=c.id and v.version=c.version ${admin ? "" : "WHERE c.version>0 and not c.archived"} order by c.created desc`,
        );
  const courses = rows.map(({ content, ...info }) =>
    admin
      ? { ...content, ...info }
      : publicInfo({
          ...content,
          id: info.id,
          slug: info.slug,
          version: info.version,
          archived: false,
        }),
  );
  const tags = await q("select id,name from tags order by name");
  const allowed = new Set(tags.map((t) => t.id));
  for (const c of courses)
    c.tags = (c.tags || []).filter((t: string) => allowed.has(t));
  const isStudent = user?.role === "student";
  const mine = isStudent ? await enrolls(q, user.id) : [];
  for (const e of mine) {
    const exams = e.course.exams.map((x) => ({
      ...x,
      questions:
        path[0] === "portal" &&
        path[1] === "provas" &&
        e.status === "active" &&
        path[2] === e.id &&
        path[3] === x.id &&
        (ready(e, x) || e.attempts.some((t) => t.exam === x.id))
          ? x.questions.map(({ id, prompt, kind, options }) => ({
              id,
              prompt,
              kind,
              options: kind === "choice" ? options : [],
            }))
          : [],
    }));

    if (
      e.status !== "active" ||
      path[0] !== "portal" ||
      path[1] !== "aula" ||
      path[2] !== e.id
    )
      e.course = publicInfo(e.course);
    else
      e.course.lessons = e.course.lessons.map(({ book, origin, ...l }) =>
        book ? { ...l, book: "available" } : l,
      );
    e.course.exams = exams;
  }
  const fav = isStudent
    ? (await q("select cid from favorites where uid=$1", [user.id])).map(
        (x) => x.cid,
      )
    : [];
  const all =
    admin &&
    ["cursos", "alunos", "matriculas", "provas"].includes(area) &&
    !path[2]
      ? await enrolls(q)
      : [];
  for (const e of all) {
    const c = publicInfo(e.course);
    if (path[1] === "provas") c.exams = e.course.exams;
    e.course = c;
  }
  // Outras telas precisam da situação, mas não do texto das respostas.
  if (path[1] !== "provas" || !["portal", "admin"].includes(path[0]))
    for (const e of [...all, ...mine]) {
      e.attempts = e.attempts.map((a) => ({
        ...a,
        answers: [],
        marks: [],
        feedback: "",
      }));
    }
  const tickets =
    user &&
    ((admin &&
      ["cursos", "certificados", "solicitacoes"].includes(area) &&
      !path[2]) ||
      (isStudent && path[0] === "portal"))
      ? await q(
          "select id,uid,name,email,kind,subject,message,answer,status,enrollment,certificate_box is not null as hasdata,created::text AS created from tickets " +
            (admin
              ? area === "certificados"
                ? "WHERE kind='Certificado'"
                : area === "solicitacoes"
                  ? "WHERE kind<>'Certificado'"
                  : ""
              : "WHERE uid=$1") +
            " order by tickets.created desc",
          admin ? [] : [user.id],
        )
      : [];
  const people =
    admin && ["cursos", "alunos", "equipe"].includes(area) && !path[2]
      ? await q(
          "select id,name,email,role,demo,blocked from people " +
            (owner ? "" : "where role='student'") +
            " order by name",
        )
      : [];
  const audit =
    owner && path[1] === "auditoria"
      ? await q(
          "select p.name as who,e.event,e.created::text as created from events e join people p on e.uid=p.id order by e.created desc limit 300",
        )
      : [];
  return {
    ...(await configView(
      q,
      owner && ["configuracoes", "emails"].includes(path[1]),
    )),
    identity:
      user &&
      (path[0] === "conta" ||
        (isStudent &&
          path[0] === "portal" &&
          path[1] === "certificados" &&
          path[2]))
        ? await identity(q, user)
        : undefined,
    books:
      admin && ((area === "cursos" && path[2]) || area === "drive")
        ? await bookOptions(q)
        : undefined,
    collections:
      admin && (area === "drive" || (area === "cursos" && path[2] === "novo"))
        ? await collections(q, area === "drive")
        : undefined,
    tags,
    path,
    user,
    courses,
    mine,
    fav,
    all,
    tickets,
    people,
    events: audit,
    demo: demoMode,
    launch,
    hosted,
    previews:
      demoMode && path[0] === "entrar"
        ? await q(
            "select id,name,role from people where demo and not blocked order by case id when 'aluno' then 1 when 'admin' then 2 when 'owner' then 3 else 4 end",
          )
        : [],
  };
}
