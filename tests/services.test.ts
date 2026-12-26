import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { OAuth2Client } from "google-auth-library";
import {
  cpfMask,
  phoneMask,
  phoneValid,
  cpfValid,
  initial,
  defaults,
  birthSchema,
} from "../lib/shared";
test("CPF, data e telefone são validados também no servidor", () => {
  assert.ok(cpfValid("529.982.247-25"));
  assert.equal(cpfMask("52998224725"), "529.982.247-25");
  for (const invalid of [
    "",
    "11111111111",
    "00000000000",
    "12345678900",
    "52998224726",
    "5299822472A",
  ])
    assert.ok(!cpfValid(invalid));
  assert.equal(phoneMask("+55 11 91234-5678"), "(11) 91234-5678");
  assert.ok(phoneValid("1144731319"));
  assert.ok(!phoneValid("00000000000"));
  assert.ok(!birthSchema.safeParse("2021-02-29").success);
  assert.ok(!birthSchema.safeParse("2099-01-01").success);
});
test("Serviços privados com Google e Resend simulados, sem tráfego externo", async (t) => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "eprest-services-"));
  delete process.env.EPREST_ENV;
  process.env.EPREST_LOCAL_ONLY = "1";
  Object.assign(process.env, {
    EPREST_DEMO: "0",
    EPREST_DATA: dir,
    OWNER_EMAIL: "admin@eprest.test",
    OWNER_PASSWORD: "teste-temporario-local",
  });
  for (const k of [
    "EPREST_DATA_KEY",
    "DATABASE_URL",
    "RESEND_API_KEY",
    "MAIL_FROM",
  ])
    delete process.env[k];
  const { db, current, view, enrolls } = await import("../lib/db");
  const { perform } = await import("../lib/actions");
  const store = await db(),
    q = store.q;
  t.after(async () => {
    await store.close();
    await fs.rm(dir, { recursive: true, force: true });
  });
  const [owner] = await q(
    "select id,name,email,role,demo from people where role='owner'",
  );
  const { TOTP } = await import("otpauth");
  const creds = { email: owner.email, password: process.env.OWNER_PASSWORD };
  const setup = await perform("login", creds, null, "");
  const auth = new TOTP({ secret: setup.secret });
  let now = Date.now();
  t.mock.method(Date, "now", () => now);
  const otp = () => auth.generate({ timestamp: now });
  await perform("login", { ...creds, code: otp() }, null, "");
  await t.test(
    "Gestor precisa confirmar mudanças com um código novo. Segredo protegido no banco",
    async () => {
      assert.ok(
        !(
          await q("select secret from people where id=$1", [owner.id])
        )[0].secret.includes(setup.secret),
      );
      await assert.rejects(
        perform(
          "config",
          { settings: initial, revision: 0, mfa: otp() },
          owner,
          "",
        ),
        /já foi usado/,
      );
      await assert.rejects(
        perform("config", { settings: initial, revision: 0 }, owner, ""),
        /autenticador/,
      );
    },
  );
  const admin = async (a: string, b: any = {}) => {
    now += 30000;
    return perform(a, { ...b, mfa: otp() }, owner, "");
  };
  const request = async (a: string, b: any = {}) => perform(a, b, null, "");
  const key = "re_fake_provider_for_tests";
  const s = {
    ...initial,
    from: "escola@eprest.test",
    inbox: "retorno@eprest.test",
    live: true,
    google: "testing.apps.googleusercontent.com",
    alerts: ["equipe@eprest.test"],
    templates: {
      ...defaults,
      register: {
        ...defaults.register,
        subject: "Olá, {nome}",
        text: "Código para teste {codigo}",
      },
    },
  };
  const captured: any[] = [];
  const msg = {
    from: "Usuário <aluno@eprest.test>",
    subject: "Minha dúvida",
    to: [s.inbox],
    id: "351452da-e289-4a77-bd85-742faca211ab",
    created_at: new Date().toISOString(),
    text: "Corpo da mensagem",
    html: "<img src='https://example.com' />",
  };
  let simulateError = false;
  t.mock.method(globalThis, "fetch", async (url: string, opt: any) => {
    assert.ok(url.startsWith("https://api.resend.com/emails"));
    assert.equal(opt.headers.Authorization, "Bearer " + key);
    if (simulateError) return Response.json({}, { status: 403 });
    if (opt.method === "POST") {
      captured.push(JSON.parse(opt.body));
      return Response.json({ id: msg.id });
    }
    if (url.includes("/receiving?"))
      return Response.json({
        data: [msg, { ...msg, id: "other", to: ["other@eprest.test"] }],
      });
    if (url.includes("/receiving/")) return Response.json(msg);
    return Response.json({ last_event: "delivered" });
  });
  await t.test(
    "Configuração privada, concorrência e proteção das credenciais",
    async () => {
      await assert.rejects(
        admin("config", {
          revision: 0,
          settings: {
            ...s,
            templates: {
              ...s.templates,
              register: { ...s.templates.register, text: "Sem variável" },
            },
          },
          key,
        }),
      );
      await admin("config", { revision: 0, settings: s, key });
      await assert.rejects(admin("config", { revision: 0, settings: initial }));
      const v = await view(["admin", "emails"], owner);
      assert.equal(v.settings?.hasKey, true);
      assert.ok(!JSON.stringify(v).includes(key));
      assert.ok(!JSON.stringify(await q("select * from config")).includes(key));
      assert.equal((await view([], null)).settings, undefined);
    },
  );
  await t.test(
    "Envio com resposta, consulta de entrega e leitura em texto sem HTML",
    async () => {
      assert.equal(
        (await admin("mailTest", { to: "teste@eprest.test" })).live,
        true,
      );
      assert.equal(captured[0].reply_to, s.inbox);
      const [log] = await q("select * from mail_log");
      assert.equal(
        (await admin("mailState", { id: log.id })).status,
        "delivered",
      );
      const list = (await admin("mailInbox")).list;
      assert.equal(list.length, 1);
      assert.ok(!list[0].text);
      const [m] = (await admin("mailInbox", { id: msg.id })).list;
      assert.equal(m.text, msg.text);
      assert.ok(!m.html);
      await admin("mailReply", { id: m.id, text: "Resposta da gestão." });
      assert.equal(captured.at(-1).to[0], "aluno@eprest.test");
      simulateError = true;
      await assert.rejects(admin("mailTest", { to: "teste@eprest.test" }));
      assert.ok(
        (await q("select id from mail_log where status='Falha no envio'"))
          .length,
      );
      simulateError = false;
    },
  );
  const person = {
    name: "Ana Exemplo",
    phone: "11987654321",
    cpf: "52998224725",
    accept: "on",
    password: "teste-aluno-local",
    email: "ana@eprest.test",
  };
  await t.test(
    "Falha de envio de confirmação fica visível ao Owner e invalida o código",
    async () => {
      simulateError = true;
      try {
        await assert.rejects(request("register", person));
        assert.equal(
          (await q("select email from codes where email=$1", [person.email]))
            .length,
          0,
        );
        const v = await view(["admin", "emails"], owner);
        assert.ok(
          v.settings?.logs.some(
            (l) =>
              l.kind === "register" &&
              l.recipient === person.email &&
              l.status === "Falha no envio",
          ),
        );
      } finally {
        simulateError = false;
      }
    },
  );
  let user: any;
  await t.test(
    "Cadastro obrigatório, mensagem personalizada e dados protegidos",
    async () => {
      for (const bad of [
        { cpf: "99999999999" },
        { name: "Ana" },
        { accept: "" },
        { phone: "" },
      ])
        await assert.rejects(request("register", { ...person, ...bad }));
      const res = await request("register", person);
      assert.ok(!res.local);
      const last = captured.at(-1);
      assert.equal(last.subject, "Olá, Ana Exemplo");
      const code = last.text.match(/\d{6}/)[0];
      const result = await request("register", { ...person, code });
      user = await current(result.token);
      assert.equal(user.name, person.name);
      assert.ok(
        !JSON.stringify(await q("select * from people")).includes(person.cpf),
      );
      assert.ok(!JSON.stringify(await view([], user)).includes(person.cpf));
      assert.equal((await view(["conta"], user)).identity?.phone, person.phone);
      await assert.rejects(perform("mailInbox", {}, user, ""));
    },
  );
  let nonce = "",
    sub = "google-1",
    googleEmail = "google@eprest.test",
    valid = true;
  t.mock.method(OAuth2Client.prototype, "verifyIdToken", async (opt: any) => {
    assert.equal(opt.audience, s.google);
    return {
      getPayload: () => ({
        nonce,
        sub,
        email_verified: valid,
        email: googleEmail,
        name: "Google Teste",
      }),
    };
  });
  const verify = () => request("googleVerify", { credential: "x".repeat(150) });
  await t.test(
    "Google exige e-mail verificado, nonce, CPF único e telefone, sem vincular por e-mail",
    async () => {
      nonce = (await request("googleStart")).nonce;
      valid = false;
      await assert.rejects(verify());
      valid = true;
      googleEmail = person.email;
      await assert.rejects(verify());
      googleEmail = "google@eprest.test";
      nonce = (await request("googleStart")).nonce;
      const { proof } = await verify();
      await assert.rejects(verify());
      const data = {
        proof,
        name: "Google Teste",
        accept: "on",
        cpf: "12345678909",
        phone: "11999999999",
      };
      await assert.rejects(request("googleComplete", { ...data, phone: "" }));
      await assert.rejects(
        request("googleComplete", { ...data, cpf: person.cpf }),
      );
      const { token } = await request("googleComplete", data);
      await assert.rejects(request("googleComplete", data));
      const g = await current(token);
      assert.ok(g);
      nonce = (await request("googleStart")).nonce;
      assert.equal((await current((await verify()).token))!.id, g.id);
      await admin("role", { role: "admin", id: g.id });
      nonce = (await request("googleStart")).nonce;
      await assert.rejects(verify());
      assert.equal(await current(token), null);
    },
  );
});
