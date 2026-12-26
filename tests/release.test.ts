import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { randomBytes } from "node:crypto";
import { NextRequest } from "next/server";

test("A produção exige HTTPS, PostgreSQL, chave e isolamento", async () => {
  const { problems } = await import("../scripts/preflight.mjs");
  const cfg = {
    EPREST_ENV: "production",
    EPREST_DEMO: "0",
    EPREST_URL: "https://cursos.eprest.test",
    EPREST_DATA_KEY: randomBytes(32).toString("hex"),
    EPREST_DATA: path.resolve("run-data"),
    DATABASE_URL: "postgresql://eprest_web@db:5432/eprest",
  };
  assert.deepEqual(problems(cfg), []);
  for (const override of [
    { EPREST_DEMO: "1" },
    { EPREST_LOCAL_ONLY: "1" },
    { EPREST_URL: "http://cursos.eprest.test" },
    { EPREST_DATA_KEY: "" },
    { EPREST_DATA: path.resolve("public", "files") },
    { DATABASE_URL: "" },
  ])
    assert.ok(problems({ ...cfg, ...override }).length);
});
test("Controles da v4 em base descartável", async (t) => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "eprest-roles-"));
  for (const k of [
    "EPREST_ENV",
    "DATABASE_URL",
    "EPREST_DATA_KEY",
    "RESEND_API_KEY",
    "MAIL_FROM",
  ])
    delete process.env[k];
  Object.assign(process.env, {
    EPREST_LOCAL_ONLY: "1",
    EPREST_DEMO: "1",
    EPREST_DATA: dir,
  });
  const { db, current, view } = await import("../lib/db");
  const { perform } = await import("../lib/actions");
  const store = await db();
  t.after(async () => {
    await store.close();
    await fs.rm(dir, { recursive: true, force: true });
  });
  async function login(id: string) {
    const { token } = await perform("demo", { id }, null, "");
    const person = await current(token);
    assert.ok(person);
    return {
      person,
      token,
      do: (action: string, body: any) => perform(action, body, person, token),
    };
  }
  const owner = await login("owner"),
    admin = await login("admin"),
    joao = await login("aluno2");
  const edit = { id: "aluno2", previous: "student", role: "admin" };
  await t.test("Apenas o Owner vê o diagnóstico de publicação", async () => {
    const path = ["admin", "publicacao"];
    assert.ok((await view(path, owner.person)).launch);
    for (const actor of [admin.person, joao.person, null])
      assert.ok(!(await view(path, actor)).launch);
  });
  await t.test(
    "Aluno e Admin não promovem usuários. O Owner não altera a si mesmo",
    async () => {
      for (const actor of [admin, joao])
        await assert.rejects(actor.do("role", edit), { status: 403 });
      await assert.rejects(owner.do("role", { id: "owner", role: "student" }), {
        status: 403,
      });
    },
  );
  await t.test(
    "A promoção encerra sessões, aparece na entrada e impede atualização desatualizada",
    async () => {
      await owner.do("role", edit);
      assert.equal(await current(joao.token), null);
      assert.equal(
        (await view(["entrar"], null)).previews?.find((p) => p.id === "aluno2")
          ?.role,
        "admin",
      );
      await assert.rejects(owner.do("role", { ...edit, role: "owner" }), {
        status: 409,
      });
    },
  );
  await t.test(
    "É possível testar outro Owner e restaurar cargos sem perder Carlos",
    async () => {
      await owner.do("role", { ...edit, previous: "admin", role: "owner" });
      const second = await login("aluno2");
      assert.equal(second.person.role, "owner");
      await assert.rejects(
        second.do("role", { id: "owner", role: "student" }),
        { status: 403 },
      );
      await owner.do("resetDemoRoles", {});
      assert.equal(await current(second.token), null);
      assert.equal((await login("aluno2")).person.role, "student");
      assert.equal((await current(owner.token))?.role, "owner");
    },
  );
  await t.test("A solicitação de turma exige ciência da política", async () => {
    await assert.rejects(
      perform(
        "group",
        { email: "teste@eprest.test", phone: "11999990000" },
        null,
        "",
      ),
      /privacidade/,
    );
  });
  await t.test("Limites por chave no banco não misturam usuários", async () => {
    const { throttle } = await import("../lib/guards");
    await throttle("A", 1);
    await throttle("B", 1);
    await assert.rejects(throttle("A", 1), { status: 429 });
  });
  const origin = "http://localhost:3000",
    headers = { origin, host: "localhost:3000", "x-eprest": "1" };
  await t.test(
    "Origem divergente e corpo maior que o limite são recusados",
    async () => {
      const { safe, readLimited } = await import("../lib/http");
      safe(new NextRequest(origin + "/api", { headers }));
      assert.throws(
        () =>
          safe(
            new NextRequest(origin + "/api", {
              headers: { ...headers, origin: "https://example.test" },
            }),
          ),
        { status: 403 },
      );
      await assert.rejects(
        readLimited(new Request(origin, { method: "POST", body: "12345" }), 4),
        { status: 413 },
      );
    },
  );
  await t.test(
    "Apenas o cabeçalho WebP não basta para a capa ser aceita",
    async () => {
      const { POST } = await import("../app/upload/route");
      const body = "RIFF0000WEBP00000000";
      const result = await POST(
        new NextRequest(
          origin + "/upload?type=image%2Fwebp&total=" + body.length,
          {
            method: "POST",
            headers: { ...headers, cookie: "eprest=" + owner.token },
            body,
          },
        ),
      );
      assert.equal(result.status, 400);
      assert.deepEqual(await fs.readdir(path.join(dir, "files")), []);
    },
  );
});
