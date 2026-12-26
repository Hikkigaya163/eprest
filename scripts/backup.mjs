import path from "node:path";
import fs from "node:fs/promises";
if (process.loadEnvFile)
  try {
    process.loadEnvFile(".env.local");
  } catch (e) {
    if (e.code !== "ENOENT") throw e;
  }
if (process.env.DATABASE_URL)
  throw new Error(
    "Para PostgreSQL externo, use pg_dump e copie a pasta de anexos separadamente.",
  );
const dir = path.resolve(
  process.env.EPREST_DATA ||
    (process.env.EPREST_DEMO === "0" ? "dados-privados" : "dados"),
);
const target = path.resolve(
  "backups",
  new Date().toISOString().replace(/[:.]/g, "-"),
);
if (target.startsWith(dir + path.sep))
  throw new Error("Escolha uma pasta de dados separada dos backups.");
await fs.access(path.join(dir, "pg", "PG_VERSION")).catch(() => {
  throw new Error(
    "Banco ainda não inicializado. Abra o site antes de fazer o primeiro backup.",
  );
});
await fs.cp(dir, target, { recursive: true, force: false, errorOnExist: true });
console.log("Cópia local criada em " + target);
