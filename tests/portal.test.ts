import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { NextRequest } from "next/server";
import { TOTP } from "otpauth";
import {
  blank,
  checkCourse,
  emptyLesson,
  tally,
  normalize,
  type Enroll,
} from "../lib/model";
test("Busca com e sem hífen ou acento", () => {
  assert.equal(normalize("NR-10"), normalize("nr 10"));
  assert.equal(normalize("Prevenção"), normalize("prevencao"));
});
test("Progresso considera somente obrigatórias, inclusive antes de 100%", () => {
  const e = {
    course: {
      lessons: Array.from({ length: 8 }, (_, n) => emptyLesson("x" + n)),
    },
    progress: { x0: { done: true }, x1: { done: true }, x2: { done: true } },
  } as unknown as Enroll;
  assert.equal(tally(e).pct, 38);
  e.course.lessons[2].required = false;
  assert.equal(tally(e).pct, 29);
});
test("Bloqueio de publicação incompleta", () => {
  assert.match(
    checkCourse({
      ...blank,
      title: "Teste",
      duration: "1h",
      summary: "Exemplo",
    }),
    /obrigatória/,
  );
});
test("Ciclo de vida do portal com PostgreSQL local", async (t) => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "eprest-test-"));
  process.env.EPREST_DATA = dir;
  process.env.EPREST_DEMO = "1";
  delete process.env.DATABASE_URL;
  delete process.env.RESEND_API_KEY;
  delete process.env.MAIL_FROM;
  const { db, view, current, enrolls } = await import("../lib/db");
  const { perform } = await import("../lib/actions");
  const { POST } = await import("../app/upload/route");
  const { GET } = await import("../app/arquivo/[id]/route");
  const store = await db(),
    q = store.q;
  t.after(async () => {
    await store.close();
    await fs.rm(dir, { recursive: true, force: true });
  });
  const demo = async (id: string) => {
    const { token } = await perform("demo", { id }, null, "");
    const u = await current(token);
    assert.ok(u);
    return { u, token, call: (a: string, b: any) => perform(a, b, u, token) };
  };
  const a = await demo("aluno"),
    m = await demo("admin"),
    o = await demo("owner");
  const rows = await enrolls(q, a.u.id);
  const other = (await enrolls(q, "aluno2"))[0];
  const id = rows.find((l) => l.cid === "nr-06")!.id;
  const lesson = "aula-1",
    stamp = Date.now();
  await t.test(
    "Catálogo público sem corpos das aulas ou arquivos",
    async () => {
      const v = await view([], null);
      assert.equal(v.courses.length, 9);
      assert.ok(
        v.courses.every((c) =>
          c.lessons.every((l) => !l.body && !l.video && !l.pdf),
        ),
      );
      assert.equal(v.people.length, 0);
    },
  );
  await t.test(
    "Estudante não altera matrícula de terceiro nem publica cursos",
    async () => {
      await assert.rejects(
        a.call("progress", { id: other.id, lesson, done: true, stamp }),
      );
      await assert.rejects(a.call("save", { content: blank }));
      await assert.rejects(m.call("role", { id: a.u.id, role: "admin" }));
      await assert.rejects(o.call("role", { id: o.u.id, role: "student" }));
    },
  );
  await t.test("Matrículas simultâneas não duplicam", async () => {
    await Promise.all([
      a.call("enroll", { id: "nr-10" }),
      a.call("enroll", { id: "nr-10" }),
    ]);
    assert.equal(
      (await enrolls(q, a.u.id)).filter((e) => e.cid === "nr-10").length,
      1,
    );
  });
  await t.test(
    "Eventos antigos não apagam posição nem repetem conclusão",
    async () => {
      await a.call("progress", { id, lesson, done: true, stamp, position: 12 });
      await a.call("progress", {
        id,
        lesson,
        done: true,
        stamp: stamp - 1,
        position: 6,
      });
      const e = (await enrolls(q, a.u.id, id))[0];
      assert.equal(tally(e).pct, 25);
      assert.equal(e.progress[lesson].position, 12);
    },
  );
  await t.test(
    "Conclusão com quatro aulas e reedição sem perder histórico",
    async () => {
      for (let j = 2; j <= 4; j++)
        await a.call("progress", {
          id,
          lesson: "aula-" + j,
          stamp: stamp + j,
          done: true,
        });
      const old = (await enrolls(q, a.u.id, id))[0];
      assert.ok(old.completed);
      const c = (await view(["admin"], m.u)).courses.find(
        (c) => c.id === "nr-06",
      )!;
      const result = await m.call("save", {
        id: c.id,
        revision: c.revision,
        content: { ...c, title: "Nova versão" },
        publish: true,
      });
      await assert.rejects(
        m.call("save", { id: c.id, revision: 0, content: c, publish: true }),
      );
      assert.equal(result.revision, 1);
      assert.equal(
        (await view([], null)).courses.find((x) => x.id === c.id)?.version,
        2,
      );
      const now = (await enrolls(q, a.u.id, id))[0];
      assert.equal(now.version, 1);
      assert.equal(now.completed, old.completed);
    },
  );
  await t.test(
    "PDF privado em duas partes, leitura parcial e revogação",
    async () => {
      const upload = async (token: string, offset = 0, fid = "") =>
        POST(
          new NextRequest(
            "http://localhost:3000/upload?type=application%2Fpdf&total=12&offset=" +
              offset +
              "&id=" +
              fid,
            {
              method: "POST",
              headers: {
                host: "localhost:3000",
                origin: "http://localhost:3000",
                "x-eprest": "1",
                cookie: "eprest=" + token,
              },
              body: offset ? "123456" : "%PDF-1",
            },
          ),
        );
      assert.equal((await upload(a.token)).status, 403);
      const part = await (await upload(m.token)).json();
      assert.equal(part.done, false);
      const file = await (await upload(m.token, 6, part.id)).json();
      assert.equal(file.done, true);
      const get = (token: string) =>
        GET(
          new NextRequest("http://localhost:3000/arquivo/" + file.id, {
            headers: { cookie: "eprest=" + token, range: "bytes=0-3" },
          }),
          { params: Promise.resolve({ id: file.id }) },
        );
      assert.equal((await get(a.token)).status, 403);
      const content = {
        ...blank,
        title: "Curso piloto",
        duration: "1 h",
        summary: "Curso de teste",
        practical: true,
        requirements: "Prática",
        lessons: [{ ...emptyLesson("one"), title: "Aula", pdf: file.id }],
      };
      const draft = await m.call("save", { content });
      assert.equal(
        (await view([], null)).courses.some((c) => c.id === draft.id),
        false,
      );
      await m.call("save", {
        content,
        id: draft.id,
        publish: true,
        revision: 1,
      });
      await a.call("enroll", { id: draft.id });
      const media = await get(a.token);
      assert.equal(media.status, 206);
      assert.equal(await media.text(), "%PDF");
      const e = (await enrolls(q, a.u.id)).find((x) => x.cid === draft.id)!;
      await a.call("progress", { id: e.id, lesson: "one", stamp, done: true });
      assert.equal(
        tally((await enrolls(q, a.u.id, e.id))[0]).state,
        "Validação pendente",
      );
      await m.call("evidence", { id: e.id, reason: "Referência de teste" });
      assert.ok((await enrolls(q, a.u.id, e.id))[0].completed);
      await m.call("access", {
        status: "suspended",
        id: e.id,
        reason: "Teste",
      });
      assert.equal((await get(a.token)).status, 403);
      await assert.rejects(
        a.call("progress", { id: e.id, lesson: "one", stamp, done: true }),
      );
    },
  );
  await t.test(
    "Matrícula pendente exige aprovação e preserva a versão",
    async () => {
      await a.call("enroll", { id: "inspecoes" });
      const e = (await enrolls(q, a.u.id)).find((e) => e.cid === "inspecoes")!;
      assert.equal(e.status, "pending");
      await assert.rejects(a.call("progress", { id: e.id, lesson, stamp }));
      await m.call("access", {
        status: "active",
        id: e.id,
        reason: "Turma aprovada",
      });
      await m.call("archive", { id: "inspecoes" });
      assert.equal((await enrolls(q, a.u.id, e.id))[0].status, "active");
      assert.ok(
        !(await view([], null)).courses.some((c) => c.id === "inspecoes"),
      );
    },
  );
  await t.test("Dúvidas, respostas e pedidos de certificado", async () => {
    const e = rows.find((e) => e.cid === "comunicacao")!;
    await a.call("ticket", { id: e.id, kind: "Certificado" });
    await a.call("ticket", { id: e.id, kind: "Certificado" });
    await a.call("ticket", {
      id: e.id,
      kind: "Dúvida",
      message: "Onde fica o material?",
    });
    const v = await view(["admin"], m.u);
    assert.equal(v.tickets.length, 2);
    await m.call("answer", {
      id: v.tickets[0].id,
      status: "Respondido",
      answer: "Na segunda aula.",
    });
    assert.equal(
      (await view(["portal"], a.u)).tickets[0].answer,
      "Na segunda aula.",
    );
  });
  await t.test(
    "Cadastro, código único, recuperação e segundo fator de gestor",
    async () => {
      const data = {
        email: "local@teste.invalid",
        name: "Exemplo",
        password: "Senha-de-Fixtura-321",
      };
      const request = (a: string, b: any) => perform(a, b, null, "");
      const { local } = await request("register", data);
      const { token } = await request("register", { ...data, code: local });
      const u = (await current(token))!;
      assert.equal(u.role, "student");
      await assert.rejects(request("register", { ...data, code: local }));
      const recovery = await request("recover", data);
      const newData = { ...data, password: "Senha-de-Fixtura-123" };
      await request("recover", { ...newData, code: recovery.local });
      assert.equal(await current(token), null);
      await assert.rejects(request("login", data));
      await o.call("role", { id: u.id, role: "admin" });
      const setup = await request("login", newData);
      assert.ok(setup.mfa);
      assert.ok(setup.secret);
      const login = await request("login", {
        ...newData,
        code: new TOTP({ secret: setup.secret }).generate(),
      });
      assert.equal((await current(login.token))!.role, "admin");
    },
  );
});
