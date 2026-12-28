import { sampleDrive } from "./sample";
import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import os from "node:os";
import path from "node:path";
import fs from "node:fs/promises";
import { NextRequest } from "next/server";
import { blank, emptyLesson, checkCourse } from "../lib/model";
import {
  appendLessons,
  addToModules,
  countBooks,
  type Section,
  type Collection,
  type DriveData,
} from "../lib/books/drive";

test("Drive de apostilas em base descartável", async (t) => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "eprest-drive-"));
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
  const { db, current, view } = await import("../lib/db");
  const { perform } = await import("../lib/actions");
  const { POST } = await import("../app/api/route");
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
      user,
      token,
      run: (body: object) => perform("drive", body, user, token),
    };
  }
  const admin = await account("admin"),
    owner = await account("owner"),
    student = await account("aluno");
  function post(token: string, body: object, origin = "http://localhost:3000") {
    return POST(
      new NextRequest("http://localhost:3000/api", {
        method: "POST",
        headers: {
          host: "localhost:3000",
          origin,
          "x-eprest": "1",
          "content-type": "application/json",
          cookie: "eprest=" + token,
        },
        body: JSON.stringify({ action: "drive", ...body }),
      }),
    );
  }
  const initial: DriveData = await sampleDrive(q, admin.user);
  await t.test(
    "Apenas Owner e Admin consultam o Drive e seus vínculos",
    async () => {
      const ref = initial.collections[0];
      for (const op of ["list", "create", "save", "archive", "select"]) {
        assert.equal((await post("", { op })).status, 401);
        assert.equal(
          (await post(student.token, { op, id: ref.id })).status,
          403,
        );
      }
      assert.equal(
        (await post(admin.token, { op: "list" }, "https://example.org")).status,
        403,
      );
      for (const user of [null, student.user]) {
        for (const route of [
          [],
          ["portal"],
          ["admin", "drive"],
          ["admin", "drive", ref.id],
          ["admin", "cursos", "novo"],
        ]) {
          const state = await view(route, user);
          assert.equal(state.collections, undefined);
          assert.equal(state.books, undefined);
        }
      }
      for (const staff of [admin, owner]) {
        const state = await view(["admin", "drive"], staff.user);
        assert.equal(state.collections!.length, 3);
        const reply = await post(staff.token, { op: "list" });
        assert.equal(reply.status, 200);
        assert.match(reply.headers.get("cache-control")!, /no-store/);
        assert.doesNotMatch(
          await reply.text(),
          /data:image|Sequência reservada|<article|fingerprint|book_pages/,
        );
      }
    },
  );
  await t.test(
    "Coleções mantêm a ordem dos dados de teste sem publicar cursos",
    async () => {
      const all = [...initial.collections].sort((a, b) =>
        a.name.localeCompare(b.name),
      );
      assert.deepEqual(
        all.map((c) => c.modules.map((m) => m.items.length)),
        [[2, 1], [3], [2]],
      );
      assert.equal(initial.books.length, 8);
      assert.equal(
        (await q("select count(*)::int n from drive_items"))[0].n,
        8,
      );
      assert.equal(
        (
          await q(
            "select sum(jsonb_array_length(chapters))::int n from booklets",
          )
        )[0].n,
        16,
      );
      assert.equal((await q("select count(*)::int n from courses"))[0].n, 9);
      for (const c of all) {
        const lessons = appendLessons([], c.modules);
        assert.equal(
          checkCourse({
            ...blank,
            title: c.name,
            summary: "Curso",
            duration: "2 h",
            lessons,
          }),
          "",
        );
        assert.equal(lessons.length, countBooks(c));
        assert.deepEqual(appendLessons(lessons, c.modules), lessons);
      }
      assert.throws(
        () =>
          appendLessons(
            Array.from({ length: 240 }, () => emptyLesson(randomUUID())),
            all[0].modules,
          ),
        /240/,
      );
    },
  );
  const created: Collection = (
    await owner.run({ op: "create", name: "Prática", color: "green" })
  ).collection;
  const body = (c: Collection, modules: Section[] = c.modules) => ({
    op: "save",
    id: c.id,
    revision: c.revision,
    name: c.name,
    color: c.color,
    modules,
  });
  const ref = (c: Collection) => ({ id: c.id, revision: c.revision });
  const modules: Section[] = [
    { id: randomUUID(), name: "Abertura", items: [] },
    { id: randomUUID(), name: "Exercícios", items: [] },
  ];
  const a = addToModules(modules, initial.books.slice(0, 3), modules[0].id);
  const b = addToModules(a, initial.books.slice(2, 5), modules[1].id);
  let saved: Collection;
  await t.test(
    "Criação, proteção contra duplicidade e módulos com várias apostilas",
    async () => {
      assert.deepEqual(
        b.map((m) => m.items.length),
        [3, 2],
      );
      await assert.rejects(
        owner.run({ op: "create", name: " prática ", color: "amber" }),
        { status: 409 },
      );
      await assert.rejects(owner.run({ op: "select", ...ref(created) }), {
        status: 400,
      });
      saved = (await admin.run(body(created, b))).collection;
      assert.deepEqual(saved.modules, b);
      assert.equal(saved.revision, 2);
      await assert.rejects(admin.run(body(created, [])), { status: 409 });
      const invalid = structuredClone(b);
      invalid[1].items[0].book = randomUUID();
      await assert.rejects(
        owner.run({ ...body(saved, invalid), name: "Falha" }),
        { status: 400 },
      );
      const duplicate = structuredClone(b);
      duplicate[1].items.push(b[0].items[0]);
      await assert.rejects(owner.run(body(saved, duplicate)), { status: 400 });
      await assert.rejects(
        admin.run(body(saved, [b[0], { ...b[1], name: " abertura " }])),
        { status: 400 },
      );
      assert.deepEqual(
        (await owner.run({ op: "select", ...ref(saved) })).collection,
        saved,
      );
    },
  );
  await t.test(
    "Alterar, mover, arquivar e restaurar não modifica rascunhos nem publicações anteriores",
    async () => {
      const lessons = appendLessons([], saved.modules);
      const content = {
        ...blank,
        title: "Teste de curso",
        summary: "Teste",
        duration: "1h",
        lessons,
      };
      const save = (publish: boolean) =>
        perform("save", { content, publish }, admin.user, admin.token);
      const draft = await save(false),
        published = await save(true);
      const reordered = structuredClone(saved.modules).reverse();
      reordered[0].name = "Outro nome";
      reordered[0].items.unshift(reordered[1].items.pop()!);
      reordered[1].items.reverse();
      reordered[1].items[0].title = "Título na coleção";
      const next: Collection = (
        await admin.run({
          ...body(saved, reordered),
          name: "Formação atualizada",
        })
      ).collection;
      assert.deepEqual(next.modules, reordered);
      const archived: Collection = (
        await owner.run({ op: "archive", ...ref(next), archived: true })
      ).collection;
      assert.equal(archived.archived, true);
      assert.equal((await admin.run({ op: "list" })).collections.length, 3);
      await assert.rejects(admin.run({ op: "select", ...ref(archived) }), {
        status: 409,
      });
      await assert.rejects(admin.run(body(archived)), { status: 409 });
      const viewDrive = await view(["admin", "drive"], owner.user);
      assert.ok(
        viewDrive.collections!.some((c) => c.id === saved.id && c.archived),
      );
      assert.deepEqual(
        (await q("select draft from courses where id=$1", [draft.id]))[0].draft
          .lessons,
        lessons,
      );
      assert.deepEqual(
        (
          await q("select content from versions where cid=$1", [published.id])
        )[0].content.lessons,
        lessons,
      );
      const restored = (
        await admin.run({ op: "archive", ...ref(archived), archived: false })
      ).collection;
      assert.deepEqual(restored.modules, reordered);
      assert.equal((await q("select count(*)::int n from booklets"))[0].n, 8);
      assert.ok(
        (await q("select 1 from events where event like 'Restaurou coleção%'"))
          .length,
      );
    },
  );
  await t.test(
    "A saída da conta e a perda do cargo revogam o acesso pela API",
    async () => {
      await perform("logout", {}, admin.user, admin.token);
      assert.equal((await post(admin.token, { op: "list" })).status, 401);
      await q("update people set role='student' where id=$1", [owner.user.id]);
      assert.equal((await post(owner.token, { op: "list" })).status, 403);
    },
  );
});
