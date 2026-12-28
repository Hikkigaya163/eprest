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
  delete process.env.EPREST_ENV;
  process.env.EPREST_LOCAL_ONLY = "1";
  process.env.EPREST_DATA = dir;
  process.env.EPREST_DEMO = "1";
  delete process.env.EPREST_DATA_KEY;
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
    "Provas por etapa, tentativas, gabarito privado, correção e conclusão",
    async () => {
      const id = rows.find((e) => e.cid === "nr-35")!.id;
      const run = (exam: string, answers: unknown[], seq = 1) =>
        a.call("submitExam", { id, exam, seq, answers, score: 100 });
      const see = async (...path: string[]) =>
        (await view(["portal", ...path], a.u)).mine.find((e) => e.id === id)!;
      const initial = await see("provas", id, "intro");
      assert.equal(initial.course.exams[0].questions.length, 1);
      assert.equal(initial.course.exams[1].questions.length, 0);
      for (const obj of [
        initial,
        await see("aula", id),
        await view([], null),
      ]) {
        assert.doesNotMatch(JSON.stringify(obj), /"(correct|rubric)":/);
      }
      await assert.rejects(run("final", [1, "Texto"]));
      await assert.rejects(run("intro", [4]));
      assert.equal((await run("intro", [1])).score, 0);
      await assert.rejects(run("intro", [0]));
      assert.equal((await run("intro", [0], 2)).score, 100);
      await assert.rejects(run("intro", [0], 3));
      for (const lesson of ["aula-3", "aula-4"])
        await a.call("progress", { id, lesson, stamp, done: true });
      assert.equal(tally(await see()).state, "Prova pendente");
      await assert.rejects(run("final", [1, " "]));
      assert.equal(
        (await run("final", [0, "Organizaria a documentação."])).score,
        null,
      );
      await assert.rejects(run("final", [1, "Texto"], 2));
      const pending = await see("provas", id, "final");
      assert.equal(tally(pending).state, "Em correção");
      assert.doesNotMatch(JSON.stringify(pending), /"(correct|rubric)":/);
      const grade = {
        id,
        exam: "final",
        attempt: pending.attempts.find((t) => t.exam === "final")!.id,
        marks: [100, 80],
        feedback: "Reveja o item 1.",
      };
      await assert.rejects(a.call("gradeExam", grade));
      assert.equal((await m.call("gradeExam", grade)).score, 40);
      await assert.rejects(o.call("gradeExam", grade));
      assert.equal((await see()).completed, null);
      await run("final", [1, "Duas melhorias e explicações."], 2);
      const attempt = (await see()).attempts.find(
        (t) => t.exam === "final" && t.seq === 2,
      )!.id;
      const result = await o.call("gradeExam", {
        ...grade,
        attempt,
        feedback: "Ótimas ideias.",
      });
      assert.equal(result.score, 90);
      assert.ok(result.complete);
      assert.ok((await see()).completed);
    },
  );
  await t.test(
    "Catálogo público sem corpos das aulas ou arquivos",
    async () => {
      const v = await view([], null);
      assert.equal(v.courses.length, 9);
      assert.ok(
        v.courses.every((c) =>
          c.lessons.every((l) => !l.body && !l.video && !l.pdf && !l.book),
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
    "Capa WebP enviada por gestor, gravada em curso e lida sem sessão",
    async () => {
      const buf = await fs.readFile("public/fotos/1.webp");
      const out = await POST(
        new NextRequest(
          "http://localhost:3000/upload?type=image%2Fwebp&total=" +
            buf.length +
            "&offset=0",
          {
            method: "POST",
            headers: {
              host: "localhost:3000",
              origin: "http://localhost:3000",
              "x-eprest": "1",
              cookie: "eprest=" + m.token,
            },
            body: new Uint8Array(buf),
          },
        ),
      );
      assert.equal(out.status, 200);
      const { id, done } = await out.json();
      assert.equal(done, true);
      const cover = "/arquivo/" + id;
      const draft = await m.call("save", {
        content: { ...blank, title: "Rascunho com capa", cover },
      });
      const [course] = await q("select draft from courses where id=$1", [
        draft.id,
      ]);
      assert.equal(course.draft.cover, cover);
      const response = await GET(
        new NextRequest("http://localhost:3000" + cover),
        { params: Promise.resolve({ id }) },
      );
      assert.equal(response.status, 200);
      assert.equal(response.headers.get("Content-Type"), "image/webp");
      const { default: sharp } = await import("sharp");
      const photo = await sharp(
        Buffer.from(await response.arrayBuffer()),
      ).metadata();
      assert.equal(photo.format, "webp");
      assert.ok(photo.width);
      assert.ok(!photo.exif);
    },
  );
  await t.test(
    "PDF privado em duas partes, leitura parcial e revogação",
    async () => {
      const pdfBytes = await fs.readFile("exemplos/guia.pdf");
      const upload = async (token: string, offset = 0, fid = "") =>
        POST(
          new NextRequest(
            "http://localhost:3000/upload?type=application%2Fpdf&total=" +
              pdfBytes.length +
              "&offset=" +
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
              body: new Uint8Array(
                offset ? pdfBytes.subarray(6) : pdfBytes.subarray(0, 6),
              ),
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
    await a.call("certificate", {
      id: e.id,
      name: "Marina Santos",
      cpf: "52998224725",
      birth: "1990-08-10",
      phone: "11999990002",
      confirm: "on",
    });
    await a.call("certificate", {
      id: e.id,
      name: "Marina Santos",
      cpf: "52998224725",
      birth: "1990-08-10",
      phone: "11999990002",
      confirm: "on",
    });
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
        name: "Exemplo Local",
        cpf: "12345678909",
        phone: "11999990001",
        accept: "on",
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
  await t.test(
    "Turma gratuita aparece para a equipe e guarda o assunto",
    async () => {
      const record = {
        email: "empresa@exemplo.test",
        readPrivacy: "on",
        phone: "11999990003",
        name: "Equipe local",
        subject: "Leitura de projetos",
        message: "São Paulo • 6 participantes",
      };
      await perform("group", record, null, "");
      assert.ok(
        (await view(["admin", "solicitacoes"], m.u)).tickets.some(
          (t) =>
            t.kind === "Turma gratuita" && t.message.endsWith(record.message),
        ),
      );
      assert.equal((await view([], null)).tickets.length, 0);
    },
  );
  await t.test(
    "Editor valida gabarito e módulo. A prática exige aprovação na prova da versão matriculada",
    async () => {
      const course = {
        ...blank,
        title: "Treinamento presencial",
        mode: "Presencial",
        access: "group" as const,
        duration: "1h",
        summary: "Teste com uma etapa prática.",
        practical: true,
        requirements: "Encontro da turma",
        lessons: [
          {
            ...emptyLesson("unica"),
            title: "Atividade",
            body: "Registro de acompanhamento.",
          },
        ],
      };
      const x = {
        id: "revisao",
        title: "Revisão",
        module: "Módulo 1",
        limit: 1,
        pass: 70,
        questions: [
          {
            id: "p",
            kind: "choice" as const,
            prompt: "Qual a opção correta?",
            options: ["Primeira", "Segunda"],
            correct: 0,
          },
        ],
      };
      const publish = (exam: typeof x) =>
        m.call("save", {
          content: { ...course, exams: [exam] },
          publish: true,
        });
      await assert.rejects(publish({ ...x, module: "Ausente" }));
      await assert.rejects(
        publish({ ...x, questions: [{ ...x.questions[0], correct: 3 }] }),
      );
      const saved = await publish(x);
      await a.call("enroll", { id: saved.id });
      const e = (await enrolls(q, a.u.id)).find((e) => e.cid === saved.id)!;
      assert.equal(e.status, "pending");
      const b = { id: e.id, exam: x.id, answers: [0], seq: 1 };
      await assert.rejects(a.call("submitExam", b));
      await m.call("access", {
        id: e.id,
        status: "active",
        reason: "Turma de teste",
      });
      await assert.rejects(a.call("submitExam", b));
      await a.call("progress", {
        id: e.id,
        lesson: "unica",
        done: true,
        stamp,
      });
      const validate = () =>
        o.call("evidence", {
          id: e.id,
          reason: "Atividade presencial concluída.",
        });
      await assert.rejects(validate());
      const update = {
        ...course,
        exams: [{ ...x, questions: [{ ...x.questions[0], correct: 1 }] }],
      };
      await m.call("save", {
        id: saved.id,
        revision: saved.revision,
        content: update,
        publish: true,
      });
      const res = await a.call("submitExam", b);
      assert.equal(res.score, 100);
      assert.equal(res.complete, false);
      await validate();
      assert.ok((await enrolls(q, a.u.id, e.id))[0].completed);
    },
  );
  await t.test(
    "Limite de tentativas e envio duplicado são verificados no servidor",
    async () => {
      const x = {
        id: "escrita",
        title: "Avaliação escrita",
        module: "",
        pass: 70,
        limit: 1,
        questions: [
          {
            id: "dissertativa",
            kind: "essay",
            prompt: "Escreva um exemplo.",
            options: [],
          },
        ],
      };
      const { id } = await m.call("save", {
        publish: true,
        content: {
          ...blank,
          title: "Curso com prova",
          duration: "1h",
          summary: "Exemplo",
          lessons: [
            {
              ...emptyLesson("l1"),
              title: "Início",
              body: "Material de estudo",
            },
          ],
          exams: [x],
        },
      });
      await a.call("enroll", { id });
      const e = (await enrolls(q, a.u.id)).find((t) => t.cid === id)!;
      await a.call("progress", { id: e.id, lesson: "l1", done: true, stamp });
      const submit = (seq: number) =>
        a.call("submitExam", {
          id: e.id,
          exam: x.id,
          seq,
          answers: ["Meu exemplo"],
        });
      const results = await Promise.allSettled([submit(1), submit(1)]);
      assert.equal(results.filter((r) => r.status === "fulfilled").length, 1);
      const now = (await enrolls(q, a.u.id, e.id))[0];
      assert.equal(now.attempts.length, 1);
      await m.call("gradeExam", {
        id: e.id,
        exam: x.id,
        attempt: now.attempts[0].id,
        marks: [20],
        feedback: "Reveja o tema.",
      });
      await assert.rejects(submit(2));
      assert.equal((await enrolls(q, a.u.id, e.id))[0].completed, null);
    },
  );
  await t.test(
    "Certificado usa matrícula, rejeita adulteração e permite correção pelo próprio aluno",
    async () => {
      const v = await view(["admin", "certificados"], m.u);
      const t = v.tickets.find((t) => t.kind === "Certificado")!;
      assert.ok(t.hasdata);
      assert.ok(!JSON.stringify(v).includes("52998224725"));
      const { data } = await m.call("reveal", { id: t.id });
      assert.equal(data.cpf, "52998224725");
      assert.equal(data.course, "Comunicação de riscos");
      assert.equal(
        data.completed,
        rows.find((r) => r.cid === "comunicacao")!.completed,
      );
      const otherUser = (
        await q("select id,name,email,role from people where id='aluno2'")
      )[0];
      await assert.rejects(perform("reveal", { id: t.id }, otherUser, ""));
      await assert.rejects(a.call("certificate", { id: other.id }));
      await assert.rejects(
        a.call("ticket", { id: t.enrollment, kind: "Certificado" }),
      );
      await o.call("answer", {
        id: t.id,
        status: "Aguardando correção",
        answer: "Confira o nome.",
      });
      const b = {
        ...data,
        name: "Marina Santos Silva",
        course: "Falso",
        completed: "2001-01-01",
        id: t.enrollment,
        confirm: "on",
      };
      await assert.rejects(
        a.call("certificate", { ...b, birth: "2024-02-31" }),
      );
      await a.call("certificate", b);
      const updated = (await o.call("reveal", { id: t.id })).data;
      assert.equal(updated.name, b.name);
      assert.equal(updated.course, data.course);
      assert.equal(updated.completed, data.completed);
      assert.equal(
        (await q("select * from tickets where kind='Certificado'")).length,
        1,
      );
    },
  );
  await t.test(
    "Tags globais editáveis pelo Owner, seleção e remoção sem alterar matrículas",
    async () => {
      await assert.rejects(m.call("tag", { name: "Altura" }));
      await o.call("tag", { name: "Altura" });
      await assert.rejects(o.call("tag", { name: "ALTURA" }));
      const tag = (await view([], null)).tags[0];
      const c = (await view(["admin"], m.u)).courses.find(
        (c) => c.id === "nr-35",
      )!;
      await m.call("save", {
        id: c.id,
        revision: c.revision,
        content: { ...c, tags: [tag.id] },
        publish: true,
      });
      await o.call("tag", { id: tag.id, name: "Trabalho em altura" });
      const v = await view([], null);
      assert.equal(v.tags[0].name, "Trabalho em altura");
      assert.deepEqual(v.courses.find((c) => c.slug === "nr-35")?.tags, [
        tag.id,
      ]);
      await o.call("tag", { id: tag.id, remove: true });
      assert.deepEqual(
        (await view([], null)).courses.find((c) => c.slug === "nr-35")?.tags,
        [],
      );
    },
  );
  await t.test(
    "Painel do Owner, contatos públicos, WhatsApp e envio simulado",
    async () => {
      for (const action of [
        "mailTest",
        "config",
        "mailInbox",
        "mailState",
        "mailReply",
      ])
        await assert.rejects(m.call(action, {}));
      const settings = (await view(["admin", "configuracoes"], o.u)).settings!;
      assert.equal((await view(["admin", "emails"], m.u)).settings, undefined);
      assert.equal((await view([], null)).school.whatsapp, "");
      await o.call("config", {
        revision: 0,
        settings: {
          ...settings.settings,
          whatsapp: "+55 11 91234-5678",
          footer: "Rodapé alterado.",
        },
      });
      const v = await view([], null);
      assert.equal(v.school.whatsapp, "11912345678");
      assert.equal(v.school.footer, "Rodapé alterado.");
      assert.equal((await o.call("mailTest", { to: o.u.email })).live, false);
      assert.equal((await o.call("mailInbox", {})).list[0].id, "simulacao");
    },
  );
  await t.test(
    "Bloqueio, troca de função, expiração da sessão e exclusão com proteção de gestores",
    async () => {
      const [p] = await q(
        "select * from people where email='local@teste.invalid'",
      );
      await assert.rejects(
        m.call("deleteAccount", { id: p.id, confirm: p.email }),
      );
      await assert.rejects(
        o.call("deleteAccount", { id: o.u.id, confirm: o.u.email }),
      );
      await o.call("role", { id: p.id, role: "owner" });
      assert.equal(
        (await q("select role from people where id=$1", [p.id]))[0].role,
        "owner",
      );
      await o.call("role", { id: p.id, role: "student" });
      const { token } = await perform(
        "login",
        { email: p.email, password: "Senha-de-Fixtura-123" },
        null,
        "",
      );
      await perform("enroll", { id: "nr-35" }, await current(token), token);
      await m.call("block", { id: p.id });
      assert.equal(await current(token), null);
      await m.call("block", { id: p.id });
      await assert.rejects(
        m.call("deleteAccount", { id: p.id, confirm: "errado" }),
      );
      await m.call("deleteAccount", { id: p.id, confirm: p.email });
      assert.equal(
        (await q("select id from people where id=$1", [p.id])).length,
        0,
      );
      assert.equal((await enrolls(q, p.id)).length, 0);
    },
  );
});
