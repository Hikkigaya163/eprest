import { randomBytes } from "node:crypto";
import { writeFile } from "node:fs/promises";
const [host, email] = process.argv.slice(2);
if (
  !/^(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}$/i.test(host || "") ||
  !/^[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}$/.test(email || "")
) {
  console.error(
    "Uso • node scripts/configure.mjs cursos.dominio.com.br gestor@dominio.com.br",
  );
  process.exit(1);
}
const secret = () => randomBytes(32).toString("hex");
const content = [
  "EPREST_HOST=" + host.toLowerCase(),
  "EPREST_INDEX=0",
  "OWNER_EMAIL=" + email.toLowerCase(),
  "OWNER_PASSWORD=" + randomBytes(24).toString("base64url"),
  "EPREST_DATA_KEY=" + secret(),
  "PG_ADMIN_PASSWORD=" + secret(),
  "PG_APP_PASSWORD=" + secret(),
  "",
].join("\n");
await writeFile(".env.docker", content, { flag: "wx", mode: 0o600 }).catch(
  (e) => {
    throw new Error(
      e.code === "EEXIST"
        ? "Já existe .env.docker. Guarde o arquivo original."
        : "Falha ao criar a configuração.",
    );
  },
);
console.log(
  "Configuração criada em .env.docker. Proteja o arquivo, preserve uma cópia segura da chave e remova OWNER_PASSWORD após a primeira entrada.",
);
