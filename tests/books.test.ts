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
  const { db, enrolls, current, view, digest } = await import("../lib/db");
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
  const prepare = { action: "preparar", ...base };
  const start = (ticket: string) => ({ action: "iniciar", ticket });
  async function issue(token: string, args: object = prepare) {
    const r = await post(token, args);
    assert.equal(r.status, 200);
    assert.match(r.headers.get("cache-control")!, /no-store/);
    const data = await r.json();
    assert.deepEqual(Object.keys(data), ["ticket"]);
    return data.ticket as string;
  }
  async function open(token: string, args: object = prepare) {
    const ticket = await issue(token, args);
    const r = await post(token, start(ticket));
    assert.equal(r.status, 200);
    return r.json();
  }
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
            "select sum(jsonb_array_length(chapters))::int as total from booklets where id=any($1::text[])",
            [e.course.lessons.map((l) => l.book)],
          )
        )[0].total,
        8,
      );
      const options = (await view(["admin", "cursos", e.cid], admin.u)).books!;
      assert.equal(options.length, 4);
      assert.ok(
        e.course.lessons.every((l) => options.some((b) => b.id === l.book)),
      );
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
    "Sem sessão, sem matrícula, outro site, prévia indevida e formato antigo ficam bloqueados",
    async () => {
      assert.equal((await post("", prepare)).status, 401);
      assert.equal((await post(other.token, prepare)).status, 403);
      assert.equal(
        (await post(s.token, prepare, "https://example.org")).status,
        403,
      );
      assert.equal(
        (await post(s.token, { action: "preparar", preview: lesson.book }))
          .status,
        403,
      );
      assert.equal(
        (await post(s.token, { ...prepare, lesson: "nao-existe" })).status,
        403,
      );
      assert.equal(
        (await post(s.token, { ...prepare, book: lesson.book })).status,
        400,
      );
      assert.equal(
        (await post(s.token, { ...base, action: "pagina", page: 1 })).status,
        400,
      );
      assert.equal(
        (await post(s.token, { ...base, action: "capitulo", chapter: 1 }))
          .status,
        400,
      );
      assert.equal((await send(s.token, initial)).status, 403);
    },
  );
  const second = await login("aluno");
  await t.test(
    "A autorização de 30 segundos expira e só funciona uma vez na sessão que a solicitou",
    async () => {
      const first = await issue(s.token);
      const [row] = await q(
        "select code_hash, extract(epoch from (expires-now()))::int as seconds from reading_access",
      );
      assert.equal(row.code_hash, digest(first));
      assert.ok(row.seconds > 0 && row.seconds <= 30);
      await q("update reading_access set expires=now()-interval '1 second'");
      assert.equal((await post(s.token, start(first))).status, 403);
      const ticket = await issue(s.token);
      assert.equal((await post(second.token, start(ticket))).status, 403);
      assert.equal((await post(other.token, start(ticket))).status, 403);
      const responses = await Promise.all([
        post(s.token, start(ticket)),
        post(s.token, start(ticket)),
      ]);
      assert.deepEqual(responses.map((r) => r.status).sort(), [200, 403]);
      const { grant } = await responses.find((r) => r.ok)!.json();
      assert.notEqual(grant, ticket);
      const req = { action: "verificar", grant };
      assert.equal((await post(second.token, req)).status, 403);
      assert.equal((await post("", req)).status, 401);
      assert.equal(
        (await post(s.token, { ...req, grant: ticket })).status,
        403,
      );
      assert.equal((await post(s.token, req)).status, 200);
      assert.equal(
        (await post(s.token, { action: "fechar", grant })).status,
        200,
      );
      assert.equal((await post(s.token, req)).status, 403);
    },
  );
  await t.test(
    "Um capítulo por pedido, com marca individual, busca e retomada sem conclusão automática",
    async () => {
      const { grant, info, remaining } = await open(s.token);
      assert.ok(remaining > 0 && remaining <= 43200000);
      assert.equal(info.chapters.length, 2);
      assert.equal(info.last, 1);
      assert.equal(info.presentation.course, "Laboratório");
      assert.ok(info.cover.data && info.presentation.subtitle);
      assert.doesNotMatch(
        JSON.stringify(info),
        /Sequência reservada|<article|<script/,
      );
      const chapter = { action: "capitulo", grant, chapter: 1 };
      const res = await post(s.token, chapter);
      assert.equal(res.status, 200);
      assert.match(res.headers.get("cache-control")!, /no-store/);
      const { pages } = await res.json();
      assert.equal(pages.length, info.chapters[1].start - 1);
      assert.ok(
        pages.every((p: any) => p.chapter === 1 && !p.cover && p.blocks.length),
      );
      assert.match(JSON.stringify(pages), /Sequência reservada/);
      assert.equal(
        (await post(s.token, { ...chapter, chapter: 3 })).status,
        404,
      );
      assert.equal(
        (await post(s.token, { ...chapter, lesson: "ap-2" })).status,
        400,
      );
      await other.call("enroll", { id: e.cid });
      const e2 = (await enrolls(q, other.u.id)).find((x) => x.cid === e.cid)!;
      const otherRes = await open(other.token, {
        ...prepare,
        enrollment: e2.id,
      });
      assert.notEqual(otherRes.info.mark, info.mark);
      assert.equal((await post(other.token, chapter)).status, 403);
      assert.equal(
        (await post(s.token, { action: "posicao", grant, page: 600 })).status,
        400,
      );
      assert.equal(
        (await post(s.token, { action: "posicao", grant, page: 2 })).status,
        200,
      );
      assert.equal((await open(s.token)).info.last, 2);
      assert.equal(
        (await open(other.token, { ...prepare, enrollment: e2.id })).info.last,
        1,
      );
      const refreshed = (await enrolls(q, s.u.id, e.id))[0];
      assert.ok(!refreshed.progress[lesson.id]?.done);
      const { hits } = await (
        await post(s.token, { action: "buscar", search: "sequencia", grant })
      ).json();
      assert.ok(hits.includes(1) && hits.every(Number.isInteger));
    },
  );
  await t.test(
    "A suspensão revoga a abertura pendente e a leitura mesmo após a reativação",
    async () => {
      const { grant } = await open(s.token);
      const ticket = await issue(s.token);
      await admin.call("access", {
        status: "suspended",
        id: e.id,
        reason: "Teste de suspensão",
      });
      for (const req of [
        prepare,
        start(ticket),
        { action: "capitulo", chapter: 1, grant },
        { action: "buscar", search: "nr", grant },
        { action: "verificar", grant },
        { action: "posicao", grant, page: 3 },
      ])
        assert.equal((await post(s.token, req)).status, 403);
      await admin.call("access", {
        status: "active",
        id: e.id,
        reason: "Teste de retorno",
      });
      assert.equal((await post(s.token, start(ticket))).status, 403);
      assert.equal(
        (await post(s.token, { action: "verificar", grant })).status,
        403,
      );
      assert.equal((await open(s.token)).info.last, 2);
    },
  );
  await t.test(
    "Sessão expirada e logout removem o acesso mesmo com novo login do mesmo aluno",
    async () => {
      const { grant } = await open(second.token);
      const req = { action: "capitulo", grant, chapter: 1 };
      await q(
        "update sessions set expires=now()-interval '1 second' where token=$1",
        [digest(second.token)],
      );
      assert.equal((await post(second.token, req)).status, 401);
      const fresh = await login("aluno");
      const opened = await open(fresh.token);
      const ticket = await issue(fresh.token);
      await fresh.call("logout", {});
      assert.equal(
        (
          await q("select 1 from reading_access where session_hash=$1", [
            digest(fresh.token),
          ])
        ).length,
        0,
      );
      const next = await login("aluno");
      assert.equal(
        (await post(next.token, { ...req, grant: opened.grant })).status,
        403,
      );
      assert.equal((await post(next.token, start(ticket))).status, 403);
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
      const { grant, info } = await open(admin.token, {
        action: "preparar",
        preview: original,
      });
      assert.equal(info.preview, true);
      const preview = await post(admin.token, {
        action: "capitulo",
        chapter: 2,
        grant,
      });
      assert.equal(preview.status, 200);
      assert.match(JSON.stringify(await preview.json()), /Palavra de revisão/);
      assert.equal(
        (await post(admin.token, { action: "posicao", page: 2, grant })).status,
        403,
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
      const req = { action: "preparar", enrollment: pending.id, lesson: "abc" };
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
        (await open(other.token, { ...req, enrollment: enrolled.id })).info
          .title,
        "Leitura nova",
      );
      assert.equal((await open(s.token, req)).info.title, "Leitura de teste");
      await s.call("logout", {});
      assert.equal((await post(s.token, req)).status, 401);
    },
  );
});
