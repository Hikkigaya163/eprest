import { sample } from "./sample";
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
import os from "node:os";
import { randomUUID } from "node:crypto";
import { NextRequest } from "next/server";
import { blank, emptyLesson, checkCourse } from "../lib/model";
import { parseBook } from "../lib/books/parse";
import { indexPage } from "../lib/books/format";
import sharp from "sharp";
const initial = `<!doctype html><html><head><script>window.segredo="INATIVO"</script></head>
<body><span class="single">Módulo 07</span><span class="paper">Apostila 03</span>
<h1>Leitura <em>de teste</em></h1><article id="reader">
<section class="chapter"><h2>Primeiro capítulo</h2><p onclick="INATIVO()">Conteúdo exclusivo sem marcação.</p>
<aside class="note"><b>Resumo</b><p>Resumo do exemplo.</p></aside>
<script>INATIVO()</script><iframe src="https://example.com"></iframe>
<p><a href="javascript:INATIVO()">Exemplo</a></p>
</section><section class="chapter"><h2>Encerramento</h2><p>Palavra de revisão.</p></section>
<footer class="credit"><p>Autoria EPREST</p><div class="end screen"><a href="modelo.html">Navegação editorial</a></div></footer>
</article></body></html>`;
test("O importador extrai o conteúdo, preserva os créditos e descarta os controles do original", async () => {
  const b = await parseBook(Buffer.from(initial));
  assert.equal(b.title, "Leitura de teste");
  assert.equal(b.group, "Módulo 07");
  assert.equal(b.order, 3);
  assert.equal(b.pages.length, 2);
  assert.match(indexPage(b.pages[1]), /autoria eprest/);
  assert.doesNotMatch(
    JSON.stringify(b),
    /INATIVO|javascript:|\.html|<p>|Navegação editorial|example\.com/,
  );
  await assert.rejects(
    parseBook(Buffer.from("<html><h1>Índice</h1></html>")),
    /Modelo EPREST/,
  );
  await assert.rejects(
    parseBook(
      Buffer.from(
        initial.replace(
          "<p>Palavra",
          '<img src="https://example.org/a.jpg"><p>Palavra',
        ),
      ),
    ),
    /incorporadas/,
  );
});
test("Leitor de apostilas em base temporária", async (t) => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "eprest-books-"));
  for (const k of [
    "DATABASE_URL",
    "EPREST_ENV",
    "EPREST_DATA_KEY",
    "RESEND_API_KEY",
    "MAIL_FROM",
  ])
    delete process.env[k];
  Object.assign(process.env, {
    EPREST_DEMO: "1",
    EPREST_LOCAL_ONLY: "1",
    EPREST_DATA: dir,
  });
  const { db, enrolls, current, view } = await import("../lib/db");
  const { perform } = await import("../lib/actions");
  const { POST: read } = await import("../app/leitura/route");
  const { POST: upload } = await import("../app/apostilas/route");
  const { GET: file } = await import("../app/arquivo/[id]/route");
  const store = await db(),
    q = store.q;
  t.after(async () => {
    await store.close();
    await fs.rm(dir, { recursive: true, force: true });
  });
  async function login(id: string) {
    const { token } = await perform("demo", { id }, null, "");
    const u = await current(token);
    assert.ok(u);
    return { token, u, call: (a: string, b: any) => perform(a, b, u, token) };
  }
  const s = await login("aluno"),
    other = await login("aluno2"),
    admin = await login("admin");
  assert.deepEqual(await q("select id from booklets"), []);
  const lessons = [];
  for (let i = 1; i <= 4; i++) {
    const group = "Grupo " + Math.ceil(i / 2);
    const b = await sample(q, String(i), group, i);
    lessons.push({
      ...emptyLesson("ap-" + i, group),
      title: b.title,
      book: b.id,
    });
  }
  const saved = await admin.call("save", {
    content: {
      ...blank,
      title: "Teste do leitor",
      duration: "1 h",
      summary: "Teste",
      lessons,
    },
    publish: true,
  });
  await s.call("enroll", { id: saved.id });
  const e = (await enrolls(q, s.u.id)).find((entry) => entry.cid === saved.id)!;
  const lesson = e.course.lessons[0];
  const origin = "http://localhost:3000";
  function request(
    url: string,
    token: string,
    body: string,
    type = "application/json",
    site = origin,
  ) {
    return new NextRequest(origin + url, {
      method: "POST",
      headers: {
        origin: site,
        host: "localhost:3000",
        "x-eprest": "1",
        cookie: "eprest=" + token,
        "content-type": type,
      },
      body,
    });
  }
  const base = { enrollment: e.id, lesson: lesson.id };
  const post = (token: string, args: object, site?: string) =>
    read(
      request(
        "/leitura",
        token,
        JSON.stringify(args),
        "application/json",
        site,
      ),
    );
  const info = { action: "sumario", ...base },
    page = { action: "pagina", page: 1, ...base };
  const send = (token: string, body: string) =>
    upload(request("/apostilas", token, body, "text/html"));
  await t.test(
    "Conteúdo criado no teste permanece em armazenamento privado",
    async () => {
      assert.equal(e.course.lessons.length, 4);
      assert.equal(new Set(e.course.lessons.map((l) => l.module)).size, 2);
      assert.ok(e.course.lessons.every((l) => l.book && !l.pdf && !l.body));
      assert.equal(
        (
          await q(
            "select sum(jsonb_array_length(chapters))::int as total from booklets",
          )
        )[0].total,
        8,
      );
      const options = (await view(["admin", "cursos", e.cid], admin.u)).books!;
      assert.equal(options.length, 4);
      for (const path of [
        [],
        ["portal"],
        ["portal", "aula", e.id, lesson.id],
      ]) {
        const output = JSON.stringify(await view(path, s.u));
        assert.ok(!output.includes(lesson.book!));
        assert.doesNotMatch(output, /Sequência reservada|data:image|<article/);
      }
      assert.equal(
        (
          await file(
            new NextRequest(origin + "/arquivo/" + lesson.book, {
              headers: { cookie: "eprest=" + s.token },
            }),
            { params: Promise.resolve({ id: lesson.book! }) },
          )
        ).status,
        404,
      );
      assert.equal((await q("select * from assets")).length, 0);
      assert.deepEqual(await fs.readdir(path.join(dir, "files")), []);
    },
  );
  await t.test(
    "Visitante, outra matrícula, origem externa e prévia indevida ficam bloqueados",
    async () => {
      assert.equal((await post("", page)).status, 401);
      assert.equal((await post(other.token, page)).status, 403);
      assert.equal(
        (await post(s.token, page, "https://example.org")).status,
        403,
      );
      assert.equal(
        (await post(s.token, { ...page, preview: lesson.book })).status,
        403,
      );
      assert.equal(
        (await post(s.token, { ...page, lesson: "nao-existe" })).status,
        403,
      );
      assert.equal(
        (await post(s.token, { ...page, book: lesson.book })).status,
        400,
      );
      assert.equal((await post(s.token, { ...page, page: 600 })).status, 404);
      assert.equal((await post(s.token, { ...page, page: -1 })).status, 400);
      assert.equal((await send(s.token, initial)).status, 403);
    },
  );
  await t.test(
    "A página é WebP sem cache, inclui marca individual e salva a posição sem concluir a aula",
    async () => {
      const res = await post(s.token, { ...page, page: 2 });
      assert.equal(res.status, 200);
      assert.equal(res.headers.get("content-type"), "image/webp");
      assert.match(res.headers.get("cache-control")!, /no-store/);
      assert.equal(res.headers.get("content-disposition"), "inline");
      const bytes = Buffer.from(await res.arrayBuffer());
      assert.equal((await sharp(bytes).metadata()).width, 1440);
      await other.call("enroll", { id: e.cid });
      const e2 = (await enrolls(q, other.u.id)).find((x) => x.cid === e.cid)!;
      const otherRes = await post(other.token, {
        ...page,
        enrollment: e2.id,
        page: 2,
      });
      assert.equal(otherRes.status, 200);
      assert.notDeepEqual(Buffer.from(await otherRes.arrayBuffer()), bytes);
      const idx = await (await post(s.token, info)).json();
      assert.equal(idx.last, 2);
      assert.equal(idx.chapters.length, 2);
      assert.doesNotMatch(
        JSON.stringify(idx),
        /Sequência reservada|data:image|<article/,
      );
      const refreshed = (await enrolls(q, s.u.id, e.id))[0];
      assert.ok(!refreshed.progress[lesson.id]?.done);
      const hits = await (
        await post(s.token, {
          ...base,
          action: "buscar",
          search: "sequencia",
        })
      ).json();
      assert.ok(hits.includes(1));
      assert.ok(hits.every(Number.isInteger));
    },
  );
  await t.test(
    "A suspensão revoga também o sumário, a busca e a sessão de leitura em uso",
    async () => {
      await admin.call("access", {
        status: "suspended",
        id: e.id,
        reason: "Teste de suspensão",
      });
      for (const rq of [
        info,
        page,
        { action: "buscar", search: "nr", ...base },
        { action: "verificar", ...base },
      ]) {
        assert.equal((await post(s.token, rq)).status, 403);
      }
      await admin.call("access", {
        status: "active",
        id: e.id,
        reason: "Teste de retorno",
      });
      assert.equal((await (await post(s.token, info)).json()).last, 2);
    },
  );
  let original: string;
  await t.test(
    "Upload exclusivo da equipe, prévia, deduplicação e descarte do HTML",
    async () => {
      assert.equal((await send(admin.token, "índice")).status, 400);
      assert.equal(
        (await send(admin.token, "a".repeat(4 * 1024 * 1024 + 1))).status,
        413,
      );
      const result = await send(admin.token, initial);
      assert.equal(result.status, 200);
      const [item] = await result.json();
      original = item.id;
      assert.equal(
        (await (await send(admin.token, initial)).json())[0].id,
        original,
      );
      const preview = await post(admin.token, {
        preview: original,
        action: "pagina",
        page: 2,
        compact: true,
      });
      assert.equal(preview.status, 200);
      assert.equal(
        (await sharp(Buffer.from(await preview.arrayBuffer())).metadata())
          .width,
        736,
      );
      assert.doesNotMatch(
        JSON.stringify(
          await q("select * from book_pages where book=$1", [original]),
        ),
        /INATIVO|<article|\.html/,
      );
      assert.deepEqual(await fs.readdir(path.join(dir, "files")), []);
    },
  );
  await t.test(
    "Aula só com apostila, matrícula pendente, liberação e troca sem alterar a versão anterior",
    async () => {
      const content = {
        ...blank,
        title: "Curso de leitura",
        duration: "1 h",
        summary: "Teste",
        access: "request" as const,
        lessons: [{ ...emptyLesson("abc"), title: "Leitura", book: original }],
      };
      assert.equal(checkCourse(content), "");
      await assert.rejects(
        admin.call("save", {
          content: {
            ...content,
            lessons: [{ ...content.lessons[0], book: randomUUID() }],
          },
          publish: true,
        }),
        { status: 400 },
      );
      const saved = await admin.call("save", { content, publish: true });
      await s.call("enroll", { id: saved.id });
      const pending = (await enrolls(q, s.u.id)).find(
        (x) => x.cid === saved.id,
      )!;
      const req = { action: "sumario", enrollment: pending.id, lesson: "abc" };
      assert.equal((await post(s.token, req)).status, 403);
      await admin.call("access", {
        status: "active",
        id: pending.id,
        reason: "Acesso liberado",
      });
      const [changed] = await (
        await send(
          admin.token,
          initial.replace("Leitura <em>de teste", "Leitura <em>nova"),
        )
      ).json();
      assert.notEqual(changed.id, original);
      await admin.call("save", {
        id: saved.id,
        revision: saved.revision,
        publish: true,
        content: {
          ...content,
          access: "open",
          lessons: [{ ...content.lessons[0], book: changed.id }],
        },
      });
      await other.call("enroll", { id: saved.id });
      const enrolled = (await enrolls(q, other.u.id)).find(
        (x) => x.cid === saved.id,
      )!;
      assert.equal(
        (
          await (
            await post(other.token, { ...req, enrollment: enrolled.id })
          ).json()
        ).title,
        "Leitura nova",
      );
      assert.equal(
        (await (await post(s.token, req)).json()).title,
        "Leitura de teste",
      );
      await s.call("logout", {});
      assert.equal((await post(s.token, req)).status, 401);
    },
  );
});
