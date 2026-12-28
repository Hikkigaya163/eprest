import { sampleDrive } from "./sample";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import os from "node:os";
import test from "node:test";
import { NextRequest } from "next/server";
import { blank, emptyLesson, tally, type Content } from "../lib/model";
import {
  appendLessons,
  addToModules,
  type Collection,
  type DriveData,
} from "../lib/books/drive";
import {
  assemble,
  blankBook,
  validate,
  type Manuscript,
} from "../lib/books/editor";
import type { Preview } from "../lib/books/sync";
test("Criador e sincronização seletiva em base descartável", async (t) => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "eprest-studio-"));
  for (const k of [
    "DATABASE_URL",
    "EPREST_ENV",
    "EPREST_DATA_KEY",
    "RESEND_API_KEY",
    "MAIL_FROM",
  ])
    delete process.env[k];
  Object.assign(process.env, {
    EPREST_DATA: dir,
    EPREST_LOCAL_ONLY: "1",
    EPREST_DEMO: "1",
  });
  const { db, current, enrolls, view, digest } = await import("../lib/db");
  const { perform } = await import("../lib/actions");
  const { POST } = await import("../app/estudio/route");
  const { mergeCollection, pageFor } = await import("../lib/books/sync");
  const store = await db(),
    q = store.q;
  t.after(async () => {
    await store.close();
    await fs.rm(dir, { recursive: true, force: true });
  });
  async function account(id: string) {
    const { token } = await perform("demo", { id }, null, "");
    const user = await current(token);
    assert.ok(user);
    return {
      token,
      user,
      run: (action: string, b: object) => perform(action, b, user, token),
    };
  }
  const owner = await account("owner"),
    admin = await account("admin"),
    student = await account("aluno"),
    other = await account("aluno2");
  const ref = (c: Collection) => ({ id: c.id, revision: c.revision });
  const initial: DriveData = await sampleDrive(q, owner.user);
  const folder = initial.collections.find((c) => c.name === "Beta")!;
  const legacyFolder = initial.collections.find((c) => c.name === "Alfa")!;
  function req(
    body: object,
    token = admin.token,
    origin = "http://localhost:3000",
  ) {
    return POST(
      new NextRequest("http://localhost:3000/estudio", {
        method: "POST",
        headers: {
          origin,
          host: "localhost:3000",
          "content-type": "application/json",
          "x-eprest": "1",
          cookie: "eprest=" + token,
        },
        body: JSON.stringify(body),
      }),
    );
  }
  async function post(body: object, token = admin.token) {
    const response = await req(body, token);
    const result = await response.json();
    assert.equal(response.status, 200, JSON.stringify(result.error));
    assert.match(response.headers.get("cache-control")!, /no-store/);
    return result;
  }
  const sync = (c: Collection, action: object = { op: "plan" }) =>
    admin.run("syncDrive", { ...ref(c), ...action });
  const apply = (c: Collection, plans: Preview[], includeEnrolled = true) =>
    sync(c, {
      op: "apply",
      includeEnrolled,
      targets: plans.map(({ stamp, id }) => ({ stamp, id })),
    });
  const read = (id: string) =>
    q(
      "select c.version,v.content,c.draft,c.revision from courses c left join versions v on v.cid=c.id and v.version=c.version where c.id=$1",
      [id],
    ).then((r) => r[0]);
  const data = blankBook();
  data.title = "Manual da equipe";
  data.parts[0].name = "Começo";
  data.parts[0].blocks = [
    { kind: "warning", title: "Cuidado", text: "Atenção ao exemplo." },
    {
      kind: "table",
      rows: [
        ["Título", "Outro"],
        ["A", "B"],
      ],
    },
  ];
  await t.test(
    "Sessão, perfil e origem verificados antes de entregar conteúdo ou aceitar alterações",
    async () => {
      for (const action of [
        "list",
        "templates",
        "open",
        "save",
        "delete",
        "publish",
        "book",
      ]) {
        const body = { action, id: initial.books[0].id };
        assert.equal((await req(body, "")).status, 401);
        assert.equal((await req(body, student.token)).status, 403);
        assert.equal(
          (await req(body, owner.token, "https://example.org")).status,
          403,
        );
      }
      for (const op of ["plan", "apply"])
        await assert.rejects(student.run("syncDrive", { op, ...ref(folder) }), {
          status: 403,
        });
      assert.equal(
        (await req({ action: "publish", data: { ...data, html: "<script>" } }))
          .status,
        400,
      );
      const broken = structuredClone(data);
      broken.parts[0].links = [{ name: "url", url: "javascript:alert(1)" }];
      assert.equal(
        (await req({ action: "publish", data: broken })).status,
        400,
      );
      assert.equal(
        (
          await req({
            action: "publish",
            data: { ...data, cover: { data: "Zm9v", width: 1, height: 1 } },
          })
        ).status,
        400,
      );
    },
  );
  await t.test(
    "As edições de teste abrem no criador e preservam todos os blocos, imagens, destaques e referências",
    async () => {
      let chapters = 0;
      for (const b of initial.books) {
        const { data: m }: { data: Manuscript } = await post({
          action: "book",
          id: b.id,
        });
        assert.equal(validate(m), "", b.title + " • " + validate(m));
        const book = assemble(m);
        const orig = await q(
          "select data from book_pages where book=$1 order by num",
          [b.id],
        );
        const [h] = await q(
          "select chapters,presentation from booklets where id=$1",
          [b.id],
        );
        assert.deepEqual(
          book.pages.map((p) => p.blocks),
          orig.map((x) => x.data.blocks),
          b.title,
        );
        assert.deepEqual(book.pages[0].cover, orig[0].data.cover);
        assert.deepEqual(book.chapters, h.chapters);
        assert.deepEqual(book.presentation, h.presentation);
        chapters += book.chapters.length;
      }
      assert.equal(chapters, 16);
    },
  );
  await t.test(
    "Rascunho compartilhado, controle de revisão e confirmação atômica com a coleção",
    async () => {
      const r = await post({ action: "save", data: blankBook() });
      const draft = await post({ action: "save", data, draft: r }, owner.token);
      assert.equal((await req({ action: "save", data, draft: r })).status, 409);
      assert.equal((await req({ action: "delete", draft: r })).status, 409);
      assert.equal(
        (
          await req({
            action: "publish",
            data,
            draft,
            dest: { ...ref(folder), revision: 404 },
          })
        ).status,
        409,
      );
      assert.equal(
        (await q("select id from booklets where title=$1", [data.title]))
          .length,
        0,
      );
      assert.deepEqual(
        (await post({ action: "open", id: draft.id })).data,
        data,
      );
      const result = await post(
        { action: "publish", draft, data },
        owner.token,
      );
      assert.ok(result.option.id);
      assert.equal((await post({ action: "list" })).drafts.length, 0);
      assert.deepEqual(
        (await post({ action: "book", id: result.option.id })).data,
        data,
      );
    },
  );
  await t.test(
    "Vínculo antigo exige confirmação e toda a coleção de origem",
    async () => {
      const legacy = await owner.run("save", {
        publish: true,
        content: {
          ...blank,
          title: "Teste da versão anterior",
          summary: "Teste",
          duration: "1 h",
          lessons: appendLessons([], legacyFolder.modules).map((l, i) => ({
            ...l,
            id: "ap-" + (i + 1),
          })),
        },
      });
      // Simula os registros capturados na migração de uma instalação da v5.2.
      await q(
        "insert into legacy_courses select id,version,revision from courses where id=$1",
        [legacy.id],
      );
      await q("insert into drive_baseline values($1,$2)", [
        legacyFolder.id,
        JSON.stringify(legacyFolder.modules),
      ]);
      const { courses } = await sync(legacyFolder);
      assert.equal(courses.length, 1);
      assert.equal(courses[0].legacy, true);
      assert.equal((await sync(folder)).courses.length, 0);
      const old = await read(legacy.id);
      assert.equal(old.version, 1);
      assert.equal(
        mergeCollection(
          { ...old.content, lessons: old.content.lessons.slice(1) },
          legacyFolder,
          legacyFolder.modules,
          false,
        ),
        undefined,
      );
      await apply(legacyFolder, courses);
      assert.equal((await sync(legacyFolder)).courses[0].pending, false);
      assert.equal((await read(legacy.id)).content.lessons[0].id, "ap-1");
    },
  );
  await t.test(
    "Vincular uma aula avulsa e selecionar de novo após trocar a edição não duplica a aula",
    () => {
      const local = appendLessons([], folder.modules);
      assert.ok(
        !appendLessons(local, folder.modules, undefined, folder)[0].origin,
      );
      const linked = appendLessons(
        local,
        folder.modules,
        undefined,
        folder,
        true,
      );
      assert.equal(linked[0].origin?.collection, folder.id);
      assert.equal(linked[0].id, local[0].id);
      const edited = structuredClone(folder);
      edited.modules[0].items[0].book = randomUUID();
      assert.deepEqual(
        appendLessons(linked, edited.modules, undefined, edited),
        linked,
      );
    },
  );
  const lessons = appendLessons([], folder.modules, undefined, folder);
  lessons[0].body = "Anotação local";
  lessons.splice(1, 0, {
    ...emptyLesson("aula-manual"),
    title: "Avulsa",
    body: "Aula extra",
  });
  const course: Content = {
    ...blank,
    title: "Curso de demonstração",
    summary: "Introdução",
    duration: "1 h",
    lessons,
    exams: [
      {
        id: "exam",
        title: "Avaliação",
        module: lessons[0].module,
        pass: 60,
        limit: 0,
        questions: [{ id: "q", kind: "essay", prompt: "Texto", options: [] }],
      },
    ],
  };
  const save = (
    content: Content,
    id?: string,
    revision?: number,
    publish = true,
  ) => owner.run("save", { id, revision, content, publish });
  const a = await save(course),
    b = await save({ ...course, title: "Segundo curso" }),
    d = await save(
      { ...course, title: "Rascunho independente" },
      undefined,
      undefined,
      false,
    );
  await student.run("enroll", { id: a.id });
  await other.run("enroll", { id: a.id });
  const get = async () =>
    (await enrolls(q, "aluno")).find((e) => e.cid === a.id)!;
  const sample = await get(),
    target = lessons[0];
  await q(
    "update enrollments set completed=now() where uid='aluno2' and cid=$1",
    [a.id],
  );
  await student.run("progress", {
    id: sample.id,
    lesson: target.id,
    done: true,
    position: 84,
    stamp: Date.now(),
  });
  await q("insert into reading_places values($1,$2,$3,2)", [
    sample.id,
    target.id,
    target.book,
  ]);
  await q(
    "insert into reading_access values($1,$2,$3,$4,$5,true,now()+interval '1 minute')",
    [
      digest("session"),
      digest(student.token),
      target.book,
      sample.id,
      target.id,
    ],
  );
  await q(
    "insert into exam_attempts(id,enrollment,exam,seq,answers,marks,passed,score) values($1,$2,'exam',1,'[]','[]',true,95)",
    [randomUUID(), sample.id],
  );
  const prior = await get();
  const published = await save(
    { ...course, summary: "Resumo da versão atual" },
    a.id,
    a.revision,
  );
  await save(
    { ...course, summary: "Rascunho privado" },
    a.id,
    published.revision,
    false,
  );
  let next: Collection;
  await t.test(
    "Mudança de edição mantém o item e o percentual, protege rascunho, curso não marcado e conclusão",
    async () => {
      const m = (await post({ action: "book", id: target.book })).data;
      m.subtitle = "Nova edição";
      m.title = "Material atualizado";
      m.accent = "";
      const { option, collection } = await post({
        action: "publish",
        data: m,
        dest: { ...ref(folder), replace: target.book },
      });
      assert.notEqual(option.id, target.book);
      assert.equal(
        collection.modules[0].items[0].slot,
        folder.modules[0].items[0].slot,
      );
      const mods = addToModules(
        collection.modules,
        [
          initial.books.find(
            (b) => b.id === legacyFolder.modules[0].items[0].book,
          )!,
        ],
        folder.modules[0].id,
      );
      mods[0].name = "Novo módulo";
      mods[0].items.reverse();
      mods[0].items.splice(1, 1);
      next = (
        await admin.run("drive", {
          op: "save",
          name: folder.name,
          color: folder.color,
          modules: mods,
          ...ref(collection),
        })
      ).collection;
      await assert.rejects(sync(collection), { status: 409 });
      const { courses }: { courses: Preview[] } = await sync(next);
      assert.equal(courses.length, 3);
      const one = courses.find((c) => c.id === a.id)!;
      assert.ok(one.published && one.draft);
      assert.equal(one.enrolled, 1);
      assert.equal(one.completed, 1);
      assert.equal(one.diff.added.length, 1);
      assert.equal(one.diff.removed.length, 1);
      assert.ok(one.diff.reordered);
      assert.equal(one.issue, "");
      assert.equal(one.studentIssue, "");
      assert.deepEqual(await apply(next, [one]), { count: 1, migrated: 1 });
      await assert.rejects(apply(next, [one]), { status: 409 });
      const after = await get();
      assert.deepEqual(after.progress, prior.progress);
      assert.deepEqual(after.attempts, prior.attempts);
      assert.deepEqual(tally(after), tally(prior));
      assert.equal(after.last, target.id);
      assert.equal(after.course.exams[0].module, mods[0].name);
      assert.equal(after.course.summary, course.summary);
      assert.equal(
        after.course.lessons.find((l) => l.id === target.id)?.book,
        option.id,
      );
      assert.equal(
        after.course.lessons.find((l) => l.id === target.id)?.body,
        "Anotação local",
      );
      assert.equal(
        after.course.lessons.find((l) => l.id === "aula-manual")?.body,
        "Aula extra",
      );
      assert.equal(after.course.lessons.filter((l) => !l.required).length, 1);
      const updated = await read(a.id);
      assert.equal(updated.draft.summary, "Rascunho privado");
      assert.equal(updated.content.summary, "Resumo da versão atual");
      assert.equal(updated.content.lessons.length, 4);
      assert.equal(updated.draft.lessons[0].book, mods[0].items[0].book);
      assert.equal((await read(b.id)).version, 1);
      assert.equal(
        (
          await q(
            "select version from enrollments where uid='aluno2' and cid=$1",
            [a.id],
          )
        )[0].version,
        1,
      );
      assert.equal(
        (
          await q(
            "select num from reading_places where enrollment=$1 and book=$2",
            [sample.id, option.id],
          )
        )[0].num,
        2,
      );
      assert.equal(
        (
          await q("select * from reading_access where enrollment=$1", [
            sample.id,
          ])
        ).length,
        0,
      );
      const state = await view(
        ["portal", "aula", sample.id, target.id],
        student.user,
      );
      assert.ok(!JSON.stringify(state).includes(folder.id));
      assert.ok(!JSON.stringify(state).includes(option.id));
      const again = await sync(next);
      assert.equal(
        again.courses.find((c: Preview) => c.id === a.id).pending,
        false,
      );
      const draft = courses.find((c) => c.id === d.id)!;
      assert.equal(draft.published, false);
      await apply(next, [draft]);
      assert.equal((await read(d.id)).version, 0);
      assert.equal(
        (await read(d.id)).draft.lessons[0].book,
        mods[0].items[0].book,
      );
    },
  );
  await t.test(
    "Matrículas podem receber a revisão em outro momento e um conflito cancela o lote",
    async () => {
      next = (
        await owner.run("drive", {
          op: "save",
          ...ref(next),
          name: next.name,
          color: next.color,
          modules: next.modules.map((m) => ({ ...m, name: "Módulo revisto" })),
        })
      ).collection;
      const { courses }: { courses: Preview[] } = await sync(next);
      const first = courses.find((c) => c.id === a.id)!,
        second = courses.find((c) => c.id === b.id)!;
      await save(
        { ...course, title: "Rascunho concorrente" },
        b.id,
        b.revision,
        false,
      );
      const old = await read(a.id);
      await assert.rejects(apply(next, [first, second]), { status: 409 });
      assert.deepEqual(await read(a.id), old);
      const original = await get();
      await apply(next, [first], false);
      assert.equal((await get()).version, original.version);
      const follow = (await sync(next)).courses.find(
        (c: Preview) => c.id === a.id,
      );
      assert.ok(!follow.published && !follow.draft && follow.enrolled === 1);
      await apply(next, [follow]);
      assert.notEqual((await get()).version, original.version);
      const final = await read(a.id);
      await save(final.draft, a.id, final.revision);
      assert.ok((await read(a.id)).version > (await get()).version);
    },
  );
  await t.test(
    "Retomada por nome de capítulo e limite da página disponível",
    () => {
      const a = [
        { name: "A", start: 1, links: [] },
        { name: "B", start: 5, links: [] },
      ];
      assert.equal(
        pageFor(
          a,
          [
            { ...a[1], start: 1 },
            { ...a[0], start: 3 },
          ],
          5,
          8,
        ),
        2,
      );
      assert.equal(pageFor(a, [a[0]], 1, 10), 1);
    },
  );
});
