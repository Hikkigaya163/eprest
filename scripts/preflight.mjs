import path from "node:path";
import fs from "node:fs/promises";
import { execFileSync } from "node:child_process";
import { pathToFileURL } from "node:url";

export function problems(env) {
  const issues = [];
  const test = (ok, msg) => {
    if (!ok) issues.push(msg);
  };
  test(
    env.EPREST_ENV === "production" &&
      env.EPREST_DEMO === "0" &&
      !env.EPREST_LOCAL_ONLY,
    "Use EPREST_ENV=production e EPREST_DEMO=0. Remova EPREST_LOCAL_ONLY.",
  );
  let valid = false;
  try {
    const u = new URL(env.EPREST_URL);
    valid =
      u.origin === env.EPREST_URL &&
      u.protocol === "https:" &&
      !["localhost", "127.0.0.1"].includes(u.hostname) &&
      u.hostname.includes(".");
  } catch {}
  test(
    valid,
    "EPREST_URL precisa conter a origem HTTPS pública, sem barra final.",
  );
  let db;
  try {
    db = new URL(env.DATABASE_URL);
  } catch {}
  test(
    db &&
      ["postgresql:", "postgres:"].includes(db.protocol) &&
      db.username &&
      db.hostname &&
      db.pathname.length > 1,
    "Configure DATABASE_URL para PostgreSQL.",
  );
  test(
    /^[a-f\d]{64}$/i.test(env.EPREST_DATA_KEY || "") &&
      new Set(env.EPREST_DATA_KEY).size >= 8,
    "Use uma EPREST_DATA_KEY aleatória de 32 bytes em hexadecimal.",
  );
  test(
    env.EPREST_DATA &&
      path.isAbsolute(env.EPREST_DATA) &&
      !path.resolve(env.EPREST_DATA).startsWith(path.resolve("public")),
    "Defina EPREST_DATA como diretório absoluto, persistente e fora de public.",
  );
  if (env.OWNER_PASSWORD)
    test(
      /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(env.OWNER_EMAIL || "") &&
        env.OWNER_PASSWORD.length >= 16 &&
        env.OWNER_PASSWORD.length <= 128,
      "No primeiro acesso defina o e-mail do Owner e uma senha exclusiva de 16 a 128 caracteres.",
    );
  if (env.RESEND_API_KEY || env.MAIL_FROM)
    test(
      /^re_\S+$/.test(env.RESEND_API_KEY || "") && env.MAIL_FROM?.includes("@"),
      "Revise a chave e o remetente ou configure ambos no painel.",
    );
  return issues;
}
export async function preflight(env = process.env) {
  const list = problems(env);
  if (list.length) throw new Error(list.join("\n"));
  await fs.mkdir(path.join(env.EPREST_DATA, "files"), {
    recursive: true,
    mode: 0o700,
  });
  await fs.access(path.join(env.EPREST_DATA, "files"), fs.constants.W_OK);
  try {
    execFileSync("ffprobe", ["-version"], { timeout: 4000, stdio: "ignore" });
  } catch {
    throw Error("Instale ffprobe para validar vídeos.");
  }
}
if (
  process.argv[1] &&
  pathToFileURL(process.argv[1]).href === import.meta.url
) {
  try {
    if (process.argv[2]) process.loadEnvFile(process.argv[2]);
    await preflight();
    console.log(
      "Configuração, diretório e ffprobe disponíveis. Confira o banco em /health.",
    );
  } catch (e) {
    console.error(e.message);
    process.exitCode = 1;
  }
}
