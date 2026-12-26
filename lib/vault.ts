import {
  randomBytes,
  createCipheriv,
  createDecipheriv,
  createHmac,
} from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { folder, type Q } from "./db";
let loading: Promise<Buffer> | undefined;
async function readSecret(canCreate = true) {
  const name = path.join(folder, ".eprest-key");
  if (process.env.EPREST_DATA_KEY) {
    if (!/^[a-f0-9]{64}$/i.test(process.env.EPREST_DATA_KEY))
      throw Error("EPREST_DATA_KEY inválida");
    return Buffer.from(process.env.EPREST_DATA_KEY, "hex");
  }
  if (process.env.DATABASE_URL)
    throw Error("Defina EPREST_DATA_KEY para o banco externo");
  if (canCreate)
    try {
      await fs.writeFile(name, randomBytes(32), { flag: "wx", mode: 0o600 });
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code !== "EEXIST") throw e;
    }
  const key = await fs.readFile(name).catch(() => {
    throw Error(
      "Não foi possível ler a chave .eprest-key. Restaure a chave original do backup.",
    );
  });
  if (key.length !== 32) throw Error("Chave local inválida");
  return key;
}
const master = () => (loading ??= readSecret());
export async function checkDataKey(q: Q) {
  const [saved] = await q("select key from setup where key like 'vault:%'");
  const dataKey = await (loading ??= readSecret(!saved));
  const tag =
    "vault:" +
    createHmac("sha256", dataKey).update("eprest-v3-key-check").digest("hex");
  if (saved && saved.key !== tag)
    throw Error(
      "A chave não corresponde a esta base. Restaure a chave original.",
    );
  if (!saved)
    await q("insert into setup(key) values($1) on conflict do nothing", [tag]);
}
export async function lookupCpf(cpf: string) {
  return createHmac("sha256", await master())
    .update("cpf:" + cpf)
    .digest("hex");
}
export async function seal(value: unknown, usage: string) {
  const iv = randomBytes(12),
    cipher = createCipheriv("aes-256-gcm", await master(), iv);
  cipher.setAAD(Buffer.from(usage));
  const bytes = Buffer.concat([
    cipher.update(JSON.stringify(value), "utf8"),
    cipher.final(),
  ]);
  return Buffer.concat([iv, cipher.getAuthTag(), bytes]).toString("base64");
}
export async function unseal<T>(s: string, usage: string): Promise<T> {
  const b = Buffer.from(s, "base64"),
    dec = createDecipheriv("aes-256-gcm", await master(), b.subarray(0, 12));
  dec.setAAD(Buffer.from(usage));
  dec.setAuthTag(b.subarray(12, 28));
  return JSON.parse(
    Buffer.concat([dec.update(b.subarray(28)), dec.final()]).toString("utf8"),
  );
}

// O código curto vale para uma única caixa e uma única operação.
export async function codeTag(email: string, action: string, code: string) {
  return createHmac("sha256", await master())
    .update(JSON.stringify(["verification", email, action, code]))
    .digest("hex");
}
